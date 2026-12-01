//! Uploading a file to GitHub's user attachments for the app: `POST https://uploads.github.com/user-attachments/assets`
//! with the raw bytes, as `uploadAttachment` in `packages/github/src/attachments.ts` does on the web. GitHub sends no
//! CORS for it, so the window cannot ask itself, and the desktop app talks to GitHub without githq.dev (D23 in
//! `docs/design/githq/DECISIONS.md`).
//!
//! The file comes as the invoke's raw body, what it is as headers (`x-githq-*`): a JSON array of numbers would be
//! several times the file. The token goes to that one address and nowhere else, and is never logged. Each upload runs
//! as a task of its own, kept by the id the app gave it until it ends, so `cancel_attachment` can stop it.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};
use std::time::Duration;

use percent_encoding::percent_decode_str;
use reqwest::header::{ACCEPT, AUTHORIZATION, CONTENT_TYPE};
use reqwest::{Client, Response, Url};
use serde::Serialize;
use tauri::http::HeaderMap;
use tauri::ipc::InvokeBody;
use tauri::State;
use tokio::task::AbortHandle;

/// GitHub's endpoint for user attachments.
const UPLOADS_URL: &str = "https://uploads.github.com/user-attachments/assets";

/// GitHub refuses a request without a user agent; the webview sends its own.
const USER_AGENT: &str = "githq-desktop";

/// How long to wait for a connection, and for the next bytes of an answer, before calling GitHub out of reach.
const CONNECT_TIMEOUT: Duration = Duration::from_secs(30);
const READ_TIMEOUT: Duration = Duration::from_secs(60);

/// The longest answer read: GitHub's is a line of JSON, so anything past it is not GitHub's answer.
const MAX_ANSWER_BYTES: usize = 64 * 1024;

/// The headers the app sends what it uploads in, beside the bytes.
const UPLOAD_ID_HEADER: &str = "x-githq-upload-id";
const NAME_HEADER: &str = "x-githq-name";
const CONTENT_TYPE_HEADER: &str = "x-githq-content-type";
const REPOSITORY_ID_HEADER: &str = "x-githq-repository-id";
const TOKEN_HEADER: &str = "x-githq-token";

/// The longest upload id, file name and content type taken.
const MAX_UPLOAD_ID_LENGTH: usize = 64;
const MAX_NAME_LENGTH: usize = 1024;
const MAX_CONTENT_TYPE_LENGTH: usize = 255;

/// Why there is no answer. Serialised for the app as the bare code.
#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum UploadError {
    /// A header is missing or malformed, or the body is not raw bytes: nothing was sent.
    Invalid,
    /// GitHub could not be reached, or stopped answering.
    Offline,
    /// `cancel_attachment` stopped the upload.
    Aborted,
    /// An answer too long to be GitHub's.
    Failed,
}

/// GitHub's answer, whatever its status, for the app to read as the web app reads it.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct UploadAnswer {
    pub status: u16,
    pub text: String,
}

/// One file to upload, as the app sent it.
#[derive(PartialEq, Eq)]
pub struct Upload {
    /// The app's id for it, which `cancel_attachment` names.
    id: String,
    name: String,
    content_type: String,
    repository_id: u64,
    token: String,
    bytes: Vec<u8>,
}

/// Hand-written so that no `{:?}` can put the token, or the file, in a log.
impl std::fmt::Debug for Upload {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter
            .debug_struct("Upload")
            .field("id", &self.id)
            .field("name", &self.name)
            .field("content_type", &self.content_type)
            .field("repository_id", &self.repository_id)
            .field("bytes", &self.bytes.len())
            .finish_non_exhaustive()
    }
}

/// Uploads attachments, managed by Tauri: the client, and the uploads under way by their id.
pub struct Uploads {
    http: Client,
    url: String,
    running: Mutex<HashMap<String, AbortHandle>>,
}

impl Uploads {
    /// Uploads to GitHub.
    pub fn github() -> Self {
        Self::new(UPLOADS_URL)
    }

    fn new(url: &str) -> Self {
        Self {
            http: Client::builder()
                // The token goes to this one address: a redirect is GitHub's answer, not a place to send it on to.
                .redirect(reqwest::redirect::Policy::none())
                .user_agent(USER_AGENT)
                .connect_timeout(CONNECT_TIMEOUT)
                .read_timeout(READ_TIMEOUT)
                .build()
                .expect("the HTTP client needs nothing that can fail here"),
            url: url.to_owned(),
            running: Mutex::new(HashMap::new()),
        }
    }

    /// Uploads the file and answers GitHub's answer; `Aborted` once [`Self::cancel`] stopped it.
    pub async fn upload(&self, upload: Upload) -> Result<UploadAnswer, UploadError> {
        let id = upload.id.clone();
        let task = tauri::async_runtime::spawn(send(self.http.clone(), self.url.clone(), upload));
        self.running()
            .insert(id.clone(), task.inner().abort_handle());

        let result = task.await;
        self.running().remove(&id);
        // The task fails to join only when it was aborted: it does not panic.
        result.unwrap_or(Err(UploadError::Aborted))
    }

    /// Stops the upload under way with this id; nothing if there is none.
    pub fn cancel(&self, id: &str) {
        if let Some(task) = self.running().remove(id) {
            task.abort();
        }
    }

    fn running(&self) -> std::sync::MutexGuard<'_, HashMap<String, AbortHandle>> {
        // A panic elsewhere while holding it leaves the map whole: one insert or remove at a time.
        self.running.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Uploads a file the app sends as the raw body, with what it is in the `x-githq-*` headers, to GitHub's user
/// attachments, the one place it can send it.
#[tauri::command]
pub async fn upload_attachment(
    request: tauri::ipc::Request<'_>,
    uploads: State<'_, Uploads>,
) -> Result<UploadAnswer, UploadError> {
    let upload = read_upload(request.headers(), request.body())?;
    uploads.upload(upload).await
}

/// Stops the upload the app gave this id; nothing if it has ended or never started.
#[tauri::command]
pub fn cancel_attachment(uploads: State<'_, Uploads>, id: String) {
    uploads.cancel(&id);
}

/// What the app asked to upload, read from the invoke; `Invalid` if anything is missing or is not what it should be.
fn read_upload(headers: &HeaderMap, body: &InvokeBody) -> Result<Upload, UploadError> {
    let InvokeBody::Raw(bytes) = body else {
        return Err(UploadError::Invalid);
    };

    let id = read_header(headers, UPLOAD_ID_HEADER).filter(|id| is_upload_id(id));
    let name = read_header(headers, NAME_HEADER)
        .and_then(|name| percent_decode_str(name).decode_utf8().ok())
        .filter(|name| is_name(name));
    let content_type =
        read_header(headers, CONTENT_TYPE_HEADER).filter(|value| is_content_type(value));
    let repository_id = read_header(headers, REPOSITORY_ID_HEADER)
        .filter(|id| id.bytes().all(|byte| byte.is_ascii_digit()))
        .and_then(|id| id.parse::<u64>().ok())
        .filter(|id| *id > 0);
    let token = read_header(headers, TOKEN_HEADER).filter(|token| is_token(token));

    match (id, name, content_type, repository_id, token) {
        (Some(id), Some(name), Some(content_type), Some(repository_id), Some(token)) => {
            Ok(Upload {
                id: id.to_owned(),
                name: name.into_owned(),
                content_type: content_type.to_owned(),
                repository_id,
                token: token.to_owned(),
                bytes: bytes.clone(),
            })
        }
        _ => Err(UploadError::Invalid),
    }
}

fn read_header<'a>(headers: &'a HeaderMap, name: &str) -> Option<&'a str> {
    headers.get(name)?.to_str().ok()
}

/// Sends the file to GitHub and reads its answer, whatever the status.
async fn send(http: Client, url: String, upload: Upload) -> Result<UploadAnswer, UploadError> {
    let repository_id = upload.repository_id.to_string();
    let url = Url::parse_with_params(
        &url,
        [
            ("name", upload.name.as_str()),
            ("content_type", upload.content_type.as_str()),
            ("repository_id", repository_id.as_str()),
        ],
    )
    .map_err(|_| UploadError::Invalid)?;

    let answer = http
        .post(url)
        // `token`, not `Bearer`: GitHub answers a bearer token with a 404 here.
        .header(AUTHORIZATION, format!("token {}", upload.token))
        .header(CONTENT_TYPE, "application/octet-stream")
        .header(ACCEPT, "application/json")
        .body(upload.bytes)
        .send()
        .await
        .map_err(offline)?;

    Ok(UploadAnswer {
        status: answer.status().as_u16(),
        text: read_text(answer).await?,
    })
}

/// The answer's body as text, invalid UTF-8 replaced as `fetch` does, counted as it comes.
async fn read_text(mut answer: Response) -> Result<String, UploadError> {
    let mut bytes = Vec::new();
    while let Some(chunk) = answer.chunk().await.map_err(offline)? {
        if bytes.len() + chunk.len() > MAX_ANSWER_BYTES {
            eprintln!("GitHub's answer to an attachment upload is too long: dropped");
            return Err(UploadError::Failed);
        }
        bytes.extend_from_slice(&chunk);
    }

    Ok(String::from_utf8(bytes)
        .unwrap_or_else(|error| String::from_utf8_lossy(error.as_bytes()).into_owned()))
}

/// A failure to talk to GitHub, logged without the address, which names the file.
fn offline(error: reqwest::Error) -> UploadError {
    eprintln!("Could not upload an attachment: {}", error.without_url());
    UploadError::Offline
}

/// Whether it can be an id the app gives an upload: a UUID, or anything as plain.
fn is_upload_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= MAX_UPLOAD_ID_LENGTH
        && id
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
}

/// Whether it can be a file's name: anything printable, macOS's narrow no-break space and Polish letters too.
fn is_name(name: &str) -> bool {
    !name.is_empty() && name.len() <= MAX_NAME_LENGTH && !name.chars().any(char::is_control)
}

/// Whether it can be a MIME type: `type/subtype`, of the characters a header token has.
fn is_content_type(value: &str) -> bool {
    let is_token = |part: &str| {
        !part.is_empty()
            && part
                .bytes()
                .all(|byte| byte.is_ascii_alphanumeric() || b"!#$&-^_.+".contains(&byte))
    };
    value.len() <= MAX_CONTENT_TYPE_LENGTH
        && value
            .split_once('/')
            .is_some_and(|(kind, subtype)| is_token(kind) && is_token(subtype))
}

/// Whether it can be an OAuth token: printable, with no space to break the `Authorization` header.
fn is_token(token: &str) -> bool {
    !token.is_empty() && token.bytes().all(|byte| byte.is_ascii_graphic())
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;

    use tauri::http::HeaderValue;
    use wiremock::matchers::{body_bytes, header, method, path, query_param};
    use wiremock::{Mock, MockServer, Request, ResponseTemplate};

    use super::*;

    const TOKEN: &str = "gho_secret";
    const UPLOAD_PATH: &str = "/user-attachments/assets";
    /// What macOS names a screenshot: a narrow no-break space (U+202F) before the "PM".
    const SCREENSHOT: &str = "Zrzut ekranu 2026-12-01 o 10.41.07\u{202f}PM.png";
    const POLISH: &str = "żółć gęślą.png";

    fn uploads(server: &MockServer) -> Uploads {
        Uploads::new(&format!("{}{UPLOAD_PATH}", server.uri()))
    }

    fn upload(id: &str, name: &str) -> Upload {
        Upload {
            id: id.to_owned(),
            name: name.to_owned(),
            content_type: "image/png".to_owned(),
            repository_id: 1_296_269,
            token: TOKEN.to_owned(),
            bytes: vec![0x89, b'P', b'N', b'G', 0xff, 0x00],
        }
    }

    /// The headers the app sends, the name percent-encoded as `encodeURIComponent` does.
    fn app_headers(name: &str) -> HeaderMap {
        let encoded =
            percent_encoding::utf8_percent_encode(name, percent_encoding::NON_ALPHANUMERIC)
                .to_string();
        let mut headers = HeaderMap::new();
        for (key, value) in [
            (UPLOAD_ID_HEADER, "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d"),
            (NAME_HEADER, encoded.as_str()),
            (CONTENT_TYPE_HEADER, "image/png"),
            (REPOSITORY_ID_HEADER, "1296269"),
            (TOKEN_HEADER, TOKEN),
        ] {
            headers.insert(key, HeaderValue::from_str(value).expect("a test header"));
        }
        headers
    }

    async fn requests(server: &MockServer) -> Vec<Request> {
        server.received_requests().await.unwrap_or_default()
    }

    #[tokio::test]
    async fn sends_the_raw_file_to_github_with_the_token_only_in_authorization() {
        let github = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path(UPLOAD_PATH))
            .and(query_param("name", SCREENSHOT))
            .and(query_param("content_type", "image/png"))
            .and(query_param("repository_id", "1296269"))
            .and(header("authorization", "token gho_secret"))
            .and(header("content-type", "application/octet-stream"))
            .and(header("accept", "application/json"))
            .and(header("user-agent", USER_AGENT))
            .and(body_bytes(vec![0x89, b'P', b'N', b'G', 0xff, 0x00]))
            .respond_with(ResponseTemplate::new(201).set_body_string(
                r#"{"url":"https://github.com/user-attachments/assets/0b1c2d3e"}"#,
            ))
            .mount(&github)
            .await;

        let answer = uploads(&github).upload(upload("a", SCREENSHOT)).await;

        assert_eq!(
            answer,
            Ok(UploadAnswer {
                status: 201,
                text: r#"{"url":"https://github.com/user-attachments/assets/0b1c2d3e"}"#.to_owned(),
            })
        );
        let sent = requests(&github).await;
        assert_eq!(sent.len(), 1);
        assert!(!sent[0].url.as_str().contains(TOKEN));
        for (name, value) in &sent[0].headers {
            let value = value.to_str().unwrap_or_default();
            assert_eq!(value.contains(TOKEN), name == "authorization", "{name}");
        }
    }

    #[tokio::test]
    async fn answers_a_refusal_with_githubs_status_and_words() {
        let github = MockServer::start().await;
        Mock::given(method("POST"))
            .respond_with(
                ResponseTemplate::new(422).set_body_string(r#"{"message":"Bad content type"}"#),
            )
            .mount(&github)
            .await;

        let answer = uploads(&github).upload(upload("a", POLISH)).await;

        assert_eq!(
            answer,
            Ok(UploadAnswer {
                status: 422,
                text: r#"{"message":"Bad content type"}"#.to_owned(),
            })
        );
        let sent = requests(&github).await;
        assert_eq!(
            sent[0]
                .url
                .query_pairs()
                .find(|(key, _)| key == "name")
                .map(|(_, name)| name.into_owned()),
            Some(POLISH.to_owned())
        );
    }

    #[tokio::test]
    async fn does_not_follow_a_redirect_with_the_token() {
        let github = MockServer::start().await;
        let elsewhere = MockServer::start().await;
        Mock::given(method("POST"))
            .respond_with(ResponseTemplate::new(307).insert_header("location", elsewhere.uri()))
            .mount(&github)
            .await;

        let answer = uploads(&github).upload(upload("a", POLISH)).await;

        assert_eq!(answer.map(|answer| answer.status), Ok(307));
        assert!(requests(&elsewhere).await.is_empty());
    }

    #[tokio::test]
    async fn cancelling_stops_the_request_and_answers_aborted() {
        let github = MockServer::start().await;
        Mock::given(method("POST"))
            .respond_with(ResponseTemplate::new(201).set_delay(Duration::from_secs(30)))
            .mount(&github)
            .await;
        let uploads = Arc::new(uploads(&github));

        let running = tokio::spawn({
            let uploads = Arc::clone(&uploads);
            async move { uploads.upload(upload("cancelled", POLISH)).await }
        });
        while requests(&github).await.is_empty() {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        uploads.cancel("cancelled");

        let answer = tokio::time::timeout(Duration::from_secs(5), running)
            .await
            .expect("the cancelled upload ends at once")
            .expect("the test's task");
        assert_eq!(answer, Err(UploadError::Aborted));
        assert!(uploads.running().is_empty());
    }

    #[tokio::test]
    async fn cancelling_an_unknown_upload_does_nothing() {
        let github = MockServer::start().await;
        Mock::given(method("POST"))
            .respond_with(ResponseTemplate::new(201).set_body_string("{}"))
            .mount(&github)
            .await;
        let uploads = uploads(&github);

        uploads.cancel("never-started");

        assert_eq!(
            uploads
                .upload(upload("a", POLISH))
                .await
                .map(|answer| answer.status),
            Ok(201)
        );
        assert!(uploads.running().is_empty());
    }

    #[tokio::test]
    async fn an_unreachable_github_is_offline() {
        // Not from the pool `start` takes servers from: another test would get this one's address.
        let github = MockServer::builder().start().await;
        let uploads = uploads(&github);
        drop(github);

        assert_eq!(
            uploads.upload(upload("a", POLISH)).await,
            Err(UploadError::Offline)
        );
    }

    #[test]
    fn reads_a_percent_encoded_name_back_to_what_the_file_is_called() {
        for name in [SCREENSHOT, POLISH, "shot 100%.png"] {
            let read = read_upload(&app_headers(name), &InvokeBody::Raw(vec![1, 2, 3]));

            assert_eq!(
                read,
                Ok(Upload {
                    id: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d".to_owned(),
                    name: name.to_owned(),
                    content_type: "image/png".to_owned(),
                    repository_id: 1_296_269,
                    token: TOKEN.to_owned(),
                    bytes: vec![1, 2, 3],
                })
            );
        }
    }

    #[test]
    fn refuses_anything_missing_or_malformed() {
        let body = InvokeBody::Raw(vec![1]);
        assert_eq!(
            read_upload(
                &app_headers(POLISH),
                &InvokeBody::Json(serde_json::json!({}))
            ),
            Err(UploadError::Invalid)
        );

        for (key, value) in [
            (UPLOAD_ID_HEADER, None),
            (UPLOAD_ID_HEADER, Some("a/b")),
            (NAME_HEADER, None),
            (NAME_HEADER, Some("")),
            (NAME_HEADER, Some("%FF.png")),
            (NAME_HEADER, Some("a%0Ab.png")),
            (CONTENT_TYPE_HEADER, None),
            (CONTENT_TYPE_HEADER, Some("image")),
            (CONTENT_TYPE_HEADER, Some("image/png; x=1")),
            (REPOSITORY_ID_HEADER, None),
            (REPOSITORY_ID_HEADER, Some("0")),
            (REPOSITORY_ID_HEADER, Some("-1")),
            (REPOSITORY_ID_HEADER, Some("+12")),
            (TOKEN_HEADER, None),
            (TOKEN_HEADER, Some("gho secret")),
        ] {
            let mut headers = app_headers(POLISH);
            match value {
                Some(value) => {
                    headers.insert(key, HeaderValue::from_static(value));
                }
                None => {
                    headers.remove(key);
                }
            }

            assert_eq!(
                read_upload(&headers, &body),
                Err(UploadError::Invalid),
                "{key}: {value:?}"
            );
        }
    }

    #[test]
    fn errors_reach_the_app_as_bare_codes() {
        let codes = [
            UploadError::Invalid,
            UploadError::Offline,
            UploadError::Aborted,
            UploadError::Failed,
        ]
        .map(|error| serde_json::to_string(&error).unwrap_or_default());

        assert_eq!(
            codes,
            ["\"invalid\"", "\"offline\"", "\"aborted\"", "\"failed\""]
        );
    }

    #[test]
    fn never_shows_the_token_or_the_file_in_a_log() {
        let shown = format!("{:?}", upload("a", POLISH));

        assert!(!shown.contains(TOKEN), "{shown}");
        assert!(shown.contains("bytes: 6"), "{shown}");
    }
}
