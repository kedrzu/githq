//! Signing in to GitHub with the OAuth device flow
//! (docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps#device-flow): the app asks GitHub
//! for a code, the user types it on github.com in their browser, and the app polls GitHub until the user has
//! approved it. Nothing but the app and GitHub takes part — no client secret, no server of ours, no redirect back.
//!
//! The app drives it with two commands: `device_start` gets the code to show, `device_finish` waits for the token.
//! `device_start` takes the client ID of the OAuth App to sign in through — an organization's own — or none for
//! githq's, compiled in; the attempt keeps it for polling.
//! Only one attempt is live at a time: starting again supersedes the previous one, and a `device_finish` still
//! waiting on it answers `superseded`.

use std::future::Future;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize, Serializer};
use tauri::State;
use tokio::sync::{oneshot, Mutex};

/// The scopes githq asks GitHub for. The same list as `OAUTH_SCOPES` in `packages/github/src/oauth.ts`, which the
/// web app's sign-in asks for; keep the two in step.
const SCOPES: &str = "repo project read:org";

/// The client ID of githq's OAuth App, compiled in by `build.rs`, which picks it by `GITHQ_ENV`. A build without it cannot sign in with the device flow.
const CLIENT_ID: Option<&str> = option_env!("GITHQ_GITHUB_CLIENT_ID");

/// Where GitHub's OAuth endpoints live.
const GITHUB_URL: &str = "https://github.com";

/// What GitHub's `grant_type` for polling the device flow is.
const DEVICE_GRANT_TYPE: &str = "urn:ietf:params:oauth:grant-type:device_code";

/// How much longer to wait between polls after each `slow_down`.
const SLOW_DOWN_STEP: Duration = Duration::from_secs(5);

/// Why a sign-in did not end with a token. Serialised for the app as the bare code (`"expired"`, …); the details
/// of `failed` only go to the log.
#[derive(Debug, PartialEq, Eq)]
pub enum SignInError {
    /// The code expired before the user approved it.
    Expired,
    /// The user declined on GitHub.
    Denied,
    /// GitHub could not be reached.
    Offline,
    /// A newer sign-in attempt replaced this one.
    Superseded,
    /// The client ID is not one of an OAuth App GitHub lets sign in with the device flow: not shaped like one, unknown
    /// to GitHub (its `404`), or the app's device flow is off (`device_flow_disabled`, `incorrect_client_credentials`).
    UnknownApp,
    /// Anything else: a build without a client ID, no attempt to finish, or an answer from GitHub the flow does not
    /// expect, described for the log.
    Failed(String),
}

impl SignInError {
    /// The code the app receives.
    fn code(&self) -> &'static str {
        match self {
            Self::Expired => "expired",
            Self::Denied => "denied",
            Self::Offline => "offline",
            Self::Superseded => "superseded",
            Self::UnknownApp => "unknownApp",
            Self::Failed(_) => "failed",
        }
    }
}

impl std::fmt::Display for SignInError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Failed(reason) => write!(formatter, "failed: {reason}"),
            other => formatter.write_str(other.code()),
        }
    }
}

impl std::error::Error for SignInError {}

impl Serialize for SignInError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(self.code())
    }
}

/// What `device_start` answers: what to show the user.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceCode {
    /// The code the user types on GitHub.
    pub user_code: String,
    /// The page they type it on.
    pub verification_uri: String,
    /// How many seconds the code is valid for, as GitHub said.
    pub expires_in: u64,
}

/// What `device_finish` answers on success.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Grant {
    pub token: String,
    /// The scopes GitHub granted, comma-separated as GitHub sends them.
    pub scope: String,
    /// The token that gets a new `token` once it expires; `None` when GitHub issued a token that never expires.
    pub refresh_token: Option<String>,
    /// How many seconds `token` is valid for, as GitHub said; `None` when it never expires.
    pub expires_in: Option<u64>,
}

/// GitHub's answer to `POST /login/device/code`; on failure it carries `error` instead.
#[derive(Debug, Deserialize)]
struct DeviceCodeResponse {
    device_code: Option<String>,
    user_code: Option<String>,
    verification_uri: Option<String>,
    expires_in: Option<u64>,
    interval: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
}

/// GitHub's answer to `POST /login/oauth/access_token`: the token, or an `error`.
#[derive(Debug, Default, Deserialize)]
struct TokenResponse {
    access_token: Option<String>,
    scope: Option<String>,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
    error: Option<String>,
    error_description: Option<String>,
    /// With `slow_down`: the interval to keep from now on.
    interval: Option<u64>,
}

/// A started sign-in waiting for the user.
#[derive(Debug, Clone)]
struct Authorization {
    /// The OAuth App it was started with, which polling must name too.
    client_id: String,
    device_code: String,
    /// How long to wait between polls.
    interval: Duration,
    /// When the code stops being valid.
    expires_at: Instant,
}

/// What to do after a poll.
#[derive(Debug, PartialEq, Eq)]
enum Step {
    /// Done: the user approved.
    Granted(Grant),
    /// Not yet: poll again after this long.
    Wait(Duration),
    /// Done: no token.
    Stop(SignInError),
}

/// The next step after GitHub answered a poll with `response`, polling every `interval` so far.
fn next_step(response: TokenResponse, interval: Duration) -> Step {
    if let Some(token) = response.access_token {
        return Step::Granted(Grant {
            token,
            scope: response.scope.unwrap_or_default(),
            refresh_token: response.refresh_token,
            expires_in: response.expires_in,
        });
    }

    match response.error.as_deref() {
        Some("authorization_pending") => Step::Wait(interval),
        // GitHub sends the new interval along; RFC 8628 says to add 5 s. Whichever is longer.
        Some("slow_down") => {
            let increased = interval + SLOW_DOWN_STEP;
            Step::Wait(
                response
                    .interval
                    .map(Duration::from_secs)
                    .map_or(increased, |sent| sent.max(increased)),
            )
        }
        Some("expired_token") => Step::Stop(SignInError::Expired),
        Some("access_denied") => Step::Stop(SignInError::Denied),
        Some(code) if is_unknown_app_error(code) => Step::Stop(SignInError::UnknownApp),
        Some(code) => Step::Stop(SignInError::Failed(describe_github_error(
            code,
            response.error_description,
        ))),
        None => Step::Stop(SignInError::Failed(
            "GitHub answered with neither a token nor an error".to_owned(),
        )),
    }
}

/// Whether GitHub's error `code` says the app cannot sign in with the device flow: its device flow is off, or (for a
/// client ID the user typed) GitHub does not take it.
fn is_unknown_app_error(code: &str) -> bool {
    matches!(
        code,
        "device_flow_disabled" | "incorrect_client_credentials"
    )
}

/// Whether `client_id` is shaped like an OAuth App's: `Ov23` and 16 letters or digits, or the 20 lowercase hex
/// characters of older apps. The same check as `OAUTH_APP_CLIENT_ID_PATTERN` in `packages/github/src/oauth.ts`; both
/// are tested against `packages/github/src/oauthClientIdExamples.json`.
fn is_oauth_app_client_id(client_id: &str) -> bool {
    match client_id.strip_prefix("Ov23") {
        Some(rest) => rest.len() == 16 && rest.bytes().all(|byte| byte.is_ascii_alphanumeric()),
        None => {
            client_id.len() == 20
                && client_id
                    .bytes()
                    .all(|byte| matches!(byte, b'0'..=b'9' | b'a'..=b'f'))
        }
    }
}

fn describe_github_error(code: &str, description: Option<String>) -> String {
    match description {
        Some(description) => format!("GitHub answered `{code}`: {description}"),
        None => format!("GitHub answered `{code}`"),
    }
}

/// The time the poll loop waits in; tests replace it to make the waits instant.
pub trait Clock: Send + Sync {
    fn now(&self) -> Instant;
    fn sleep(&self, duration: Duration) -> impl Future<Output = ()> + Send;
}

/// The real time.
pub struct SystemClock;

impl Clock for SystemClock {
    fn now(&self) -> Instant {
        Instant::now()
    }

    fn sleep(&self, duration: Duration) -> impl Future<Output = ()> + Send {
        tokio::time::sleep(duration)
    }
}

/// GitHub's device flow endpoints.
struct GitHub {
    http: reqwest::Client,
    base_url: String,
    client_id: Option<String>,
}

impl GitHub {
    /// The client ID to sign in through: the one the app passed, which must be shaped like an OAuth App's, or this
    /// build's own.
    fn client_id(&self, requested: Option<String>) -> Result<String, SignInError> {
        match requested {
            Some(client_id) if is_oauth_app_client_id(&client_id) => Ok(client_id),
            Some(_) => Err(SignInError::UnknownApp),
            None => self.client_id.clone().ok_or_else(|| {
                SignInError::Failed("this build has no GitHub client ID".to_owned())
            }),
        }
    }

    /// `POST`s a form to one of GitHub's OAuth endpoints and reads its JSON answer.
    async fn post<T: for<'de> Deserialize<'de>>(
        &self,
        path: &str,
        form: &[(&str, &str)],
    ) -> Result<T, SignInError> {
        let response = self
            .http
            .post(format!("{}{path}", self.base_url))
            .header(reqwest::header::ACCEPT, "application/json")
            .form(form)
            .send()
            .await
            .map_err(|error| {
                eprintln!("Could not reach GitHub for {path}: {error}");
                SignInError::Offline
            })?;

        let status = response.status();
        // How GitHub answers a client ID it does not know, from either endpoint.
        if status == reqwest::StatusCode::NOT_FOUND {
            return Err(SignInError::UnknownApp);
        }
        response.json().await.map_err(|error| {
            if error.is_decode() {
                SignInError::Failed(format!(
                    "GitHub answered {path} with {status} and no usable JSON: {error}"
                ))
            } else {
                eprintln!("Could not read GitHub's answer to {path}: {error}");
                SignInError::Offline
            }
        })
    }

    /// Asks GitHub for a device code to show the user, signing in through `client_id`.
    async fn request_code(
        &self,
        client_id: String,
        clock: &impl Clock,
    ) -> Result<(DeviceCode, Authorization), SignInError> {
        let response: DeviceCodeResponse = self
            .post(
                "/login/device/code",
                &[("client_id", client_id.as_str()), ("scope", SCOPES)],
            )
            .await?;

        if let Some(code) = response.error {
            if is_unknown_app_error(&code) {
                return Err(SignInError::UnknownApp);
            }
            return Err(SignInError::Failed(describe_github_error(
                &code,
                response.error_description,
            )));
        }

        let (
            Some(device_code),
            Some(user_code),
            Some(verification_uri),
            Some(expires_in),
            Some(interval),
        ) = (
            response.device_code,
            response.user_code,
            response.verification_uri,
            response.expires_in,
            response.interval,
        )
        else {
            return Err(SignInError::Failed(
                "GitHub's device code answer is missing fields".to_owned(),
            ));
        };

        let authorization = Authorization {
            client_id,
            device_code,
            interval: Duration::from_secs(interval),
            expires_at: clock.now() + Duration::from_secs(expires_in),
        };
        Ok((
            DeviceCode {
                user_code,
                verification_uri,
                expires_in,
            },
            authorization,
        ))
    }

    /// Polls GitHub until the user approves or declines, or the code expires.
    async fn poll(
        &self,
        authorization: &Authorization,
        clock: &impl Clock,
    ) -> Result<Grant, SignInError> {
        let form = [
            ("client_id", authorization.client_id.as_str()),
            ("device_code", authorization.device_code.as_str()),
            ("grant_type", DEVICE_GRANT_TYPE),
        ];
        let mut interval = authorization.interval;

        loop {
            clock.sleep(interval).await;
            // GitHub would answer `expired_token` by now; no need to ask.
            if clock.now() >= authorization.expires_at {
                return Err(SignInError::Expired);
            }

            let response: TokenResponse = self.post("/login/oauth/access_token", &form).await?;
            match next_step(response, interval) {
                Step::Granted(grant) => return Ok(grant),
                Step::Wait(next) => interval = next,
                Step::Stop(error) => return Err(error),
            }
        }
    }
}

/// The live sign-in attempt, if any.
#[derive(Default)]
struct Attempt {
    /// Counts the starts, so a start that finishes after a newer one does not install itself.
    generation: u64,
    /// The started sign-in, until a `device_finish` takes it, and the signal it is superseded by: the sender
    /// below being dropped.
    waiting: Option<(Authorization, oneshot::Receiver<()>)>,
    /// Dropped to supersede the attempt.
    supersede: Option<oneshot::Sender<()>>,
}

/// The device flow's state, managed by Tauri.
pub struct DeviceFlow<C: Clock = SystemClock> {
    github: GitHub,
    clock: C,
    attempt: Mutex<Attempt>,
}

impl DeviceFlow {
    /// The device flow against github.com with the client ID this build was given.
    pub fn github() -> Self {
        Self::new(GITHUB_URL, CLIENT_ID, SystemClock)
    }
}

impl<C: Clock> DeviceFlow<C> {
    fn new(base_url: &str, client_id: Option<&str>, clock: C) -> Self {
        Self {
            github: GitHub {
                http: reqwest::Client::new(),
                base_url: base_url.to_owned(),
                client_id: client_id.map(str::to_owned),
            },
            clock,
            attempt: Mutex::new(Attempt::default()),
        }
    }

    /// Starts a sign-in through the OAuth App `client_id`, or this build's own without one, superseding any live one.
    pub async fn start(&self, client_id: Option<String>) -> Result<DeviceCode, SignInError> {
        let client_id = self.github.client_id(client_id)?;
        let generation = {
            let mut attempt = self.attempt.lock().await;
            attempt.generation += 1;
            attempt.waiting = None;
            attempt.supersede = None;
            attempt.generation
        };

        let (code, authorization) = self.github.request_code(client_id, &self.clock).await?;

        let mut attempt = self.attempt.lock().await;
        if attempt.generation != generation {
            return Err(SignInError::Superseded);
        }
        let (supersede, superseded) = oneshot::channel();
        attempt.waiting = Some((authorization, superseded));
        attempt.supersede = Some(supersede);
        Ok(code)
    }

    /// Waits for the user to approve the started sign-in.
    pub async fn finish(&self) -> Result<Grant, SignInError> {
        let Some((authorization, superseded)) = self.attempt.lock().await.waiting.take() else {
            return Err(SignInError::Failed(
                "there is no started sign-in to finish".to_owned(),
            ));
        };

        tokio::select! {
            result = self.github.poll(&authorization, &self.clock) => result,
            _ = superseded => Err(SignInError::Superseded),
        }
    }
}

/// Starts signing in with the device flow: the code to show the user. Signs in through the organization's OAuth App
/// `client_id` (`clientId` from the app), or githq's own without one. Supersedes any sign-in already started.
#[tauri::command]
pub async fn device_start(
    flow: State<'_, DeviceFlow>,
    client_id: Option<String>,
) -> Result<DeviceCode, SignInError> {
    flow.start(client_id).await.inspect_err(log_failure)
}

/// Waits for the user to approve the started sign-in: the token and the scopes it was granted.
#[tauri::command]
pub async fn device_finish(flow: State<'_, DeviceFlow>) -> Result<Grant, SignInError> {
    flow.finish().await.inspect_err(log_failure)
}

fn log_failure(error: &SignInError) {
    if let SignInError::Failed(_) = error {
        eprintln!("Signing in with GitHub {error}");
    }
}

#[cfg(test)]
mod tests {
    use std::sync::{Arc, Mutex as StdMutex, PoisonError};

    use wiremock::matchers::{body_string_contains, header, method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    use super::*;

    /// A clock whose sleeps return at once, moving its time on and noting how long each was.
    #[derive(Clone)]
    struct InstantClock {
        start: Instant,
        state: Arc<StdMutex<(Duration, Vec<Duration>)>>,
    }

    impl InstantClock {
        fn new() -> Self {
            Self {
                start: Instant::now(),
                state: Arc::default(),
            }
        }

        fn sleeps(&self) -> Vec<Duration> {
            self.state
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .1
                .clone()
        }
    }

    impl Clock for InstantClock {
        fn now(&self) -> Instant {
            self.start + self.state.lock().unwrap_or_else(PoisonError::into_inner).0
        }

        fn sleep(&self, duration: Duration) -> impl Future<Output = ()> + Send {
            let mut state = self.state.lock().unwrap_or_else(PoisonError::into_inner);
            state.0 += duration;
            state.1.push(duration);
            std::future::ready(())
        }
    }

    fn secs(seconds: u64) -> Duration {
        Duration::from_secs(seconds)
    }

    fn device_code_body(expires_in: u64, interval: u64) -> serde_json::Value {
        serde_json::json!({
            "device_code": "device-123",
            "user_code": "ABCD-1234",
            "verification_uri": "https://github.com/login/device",
            "expires_in": expires_in,
            "interval": interval,
        })
    }

    async fn github_with_code(expires_in: u64, interval: u64) -> MockServer {
        // Not from wiremock's pool: dropping this one stops it, which is how a test takes GitHub offline.
        let server = MockServer::builder().start().await;
        Mock::given(method("POST"))
            .and(path("/login/device/code"))
            .and(header("accept", "application/json"))
            .and(body_string_contains("client_id=client-1"))
            .and(body_string_contains("scope=repo+project+read%3Aorg"))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(device_code_body(expires_in, interval)),
            )
            .mount(&server)
            .await;
        server
    }

    /// Makes the token endpoint answer `bodies` in turn, the last one for good.
    async fn answer_polls(server: &MockServer, bodies: &[serde_json::Value]) {
        let (last, first) = bodies.split_last().expect("at least one answer");
        for body in first {
            Mock::given(method("POST"))
                .and(path("/login/oauth/access_token"))
                .and(body_string_contains("device_code=device-123"))
                .and(body_string_contains(
                    "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Adevice_code",
                ))
                .respond_with(ResponseTemplate::new(200).set_body_json(body))
                .up_to_n_times(1)
                .with_priority(1)
                .mount(server)
                .await;
        }
        Mock::given(method("POST"))
            .and(path("/login/oauth/access_token"))
            .respond_with(ResponseTemplate::new(200).set_body_json(last))
            .with_priority(2)
            .mount(server)
            .await;
    }

    fn flow(server: &MockServer, clock: &InstantClock) -> DeviceFlow<InstantClock> {
        DeviceFlow::new(&server.uri(), Some("client-1"), clock.clone())
    }

    fn pending() -> serde_json::Value {
        serde_json::json!({ "error": "authorization_pending" })
    }

    fn granted() -> serde_json::Value {
        serde_json::json!({ "access_token": "gho_token", "token_type": "bearer", "scope": "project,read:org,repo" })
    }

    #[tokio::test]
    async fn returns_the_token_and_its_scopes_after_waiting_the_interval() {
        let server = github_with_code(900, 5).await;
        answer_polls(&server, &[pending(), pending(), granted()]).await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);

        let code = flow.start(None).await;
        assert_eq!(
            code,
            Ok(DeviceCode {
                user_code: "ABCD-1234".to_owned(),
                verification_uri: "https://github.com/login/device".to_owned(),
                expires_in: 900,
            })
        );
        assert_eq!(
            flow.finish().await,
            Ok(Grant {
                token: "gho_token".to_owned(),
                scope: "project,read:org,repo".to_owned(),
                refresh_token: None,
                expires_in: None,
            })
        );
        assert_eq!(clock.sleeps(), vec![secs(5), secs(5), secs(5)]);
    }

    #[tokio::test]
    async fn returns_the_refresh_token_and_expiry_of_an_expiring_token() {
        let server = github_with_code(900, 5).await;
        let expiring = serde_json::json!({
            "access_token": "ghu_token",
            "expires_in": 28800,
            "refresh_token": "ghr_refresh",
            "refresh_token_expires_in": 15_724_800,
            "token_type": "bearer",
            "scope": "project,read:org,repo",
        });
        answer_polls(&server, &[expiring]).await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);

        assert!(flow.start(None).await.is_ok());
        assert_eq!(
            flow.finish().await,
            Ok(Grant {
                token: "ghu_token".to_owned(),
                scope: "project,read:org,repo".to_owned(),
                refresh_token: Some("ghr_refresh".to_owned()),
                expires_in: Some(28800),
            })
        );
    }

    #[test]
    fn serialises_a_grant_for_the_app_in_camel_case() {
        let expiring = Grant {
            token: "ghu_token".to_owned(),
            scope: "repo".to_owned(),
            refresh_token: Some("ghr_refresh".to_owned()),
            expires_in: Some(28800),
        };
        let lasting = Grant {
            refresh_token: None,
            expires_in: None,
            ..expiring.clone()
        };

        assert_eq!(
            serde_json::to_value(&expiring).unwrap_or_default(),
            serde_json::json!({ "token": "ghu_token", "scope": "repo", "refreshToken": "ghr_refresh", "expiresIn": 28800 })
        );
        assert_eq!(
            serde_json::to_value(&lasting).unwrap_or_default(),
            serde_json::json!({ "token": "ghu_token", "scope": "repo", "refreshToken": null, "expiresIn": null })
        );
    }

    #[tokio::test]
    async fn waits_5_s_longer_after_each_slow_down() {
        let server = github_with_code(900, 5).await;
        let slow_down = serde_json::json!({ "error": "slow_down", "interval": 10 });
        let slow_down_without_interval = serde_json::json!({ "error": "slow_down" });
        answer_polls(
            &server,
            &[slow_down, pending(), slow_down_without_interval, granted()],
        )
        .await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);

        assert!(flow.start(None).await.is_ok());
        assert!(flow.finish().await.is_ok());
        assert_eq!(clock.sleeps(), vec![secs(5), secs(10), secs(10), secs(15)]);
    }

    #[tokio::test]
    async fn stops_when_github_says_the_code_expired() {
        let server = github_with_code(900, 5).await;
        answer_polls(
            &server,
            &[pending(), serde_json::json!({ "error": "expired_token" })],
        )
        .await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);

        assert!(flow.start(None).await.is_ok());
        assert_eq!(flow.finish().await, Err(SignInError::Expired));
    }

    #[tokio::test]
    async fn stops_when_the_user_declines() {
        let server = github_with_code(900, 5).await;
        answer_polls(&server, &[serde_json::json!({ "error": "access_denied" })]).await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);

        assert!(flow.start(None).await.is_ok());
        assert_eq!(flow.finish().await, Err(SignInError::Denied));
    }

    #[tokio::test]
    async fn stops_at_the_expiry_without_github_saying_so() {
        let server = github_with_code(20, 5).await;
        answer_polls(&server, &[pending()]).await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);

        assert!(flow.start(None).await.is_ok());
        assert_eq!(flow.finish().await, Err(SignInError::Expired));
        // Polled at 5, 10 and 15 s; at 20 s the code is no longer valid.
        let polls = server.received_requests().await.unwrap_or_default();
        assert_eq!(
            polls
                .iter()
                .filter(|request| request.url.path() == "/login/oauth/access_token")
                .count(),
            3
        );
    }

    #[tokio::test]
    async fn is_offline_when_github_cannot_be_reached() {
        let server = github_with_code(900, 5).await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);
        assert!(flow.start(None).await.is_ok());

        // GitHub goes away while the user is approving.
        drop(server);
        assert_eq!(flow.finish().await, Err(SignInError::Offline));

        // And is not there when starting.
        assert_eq!(flow.start(None).await, Err(SignInError::Offline));
    }

    #[tokio::test]
    async fn a_new_start_supersedes_the_waiting_finish() {
        let server = github_with_code(900, 5).await;
        answer_polls(&server, &[granted()]).await;
        // Real time: the first finish is still in its first 5 s wait when the second start comes.
        let flow = DeviceFlow::new(&server.uri(), Some("client-1"), SystemClock);

        assert!(flow.start(None).await.is_ok());
        let first = flow.finish();
        tokio::pin!(first);
        // Lets the first finish take its attempt and begin waiting.
        tokio::select! {
            biased;
            result = &mut first => panic!("finished before being superseded: {result:?}"),
            () = std::future::ready(()) => {}
        }

        assert!(flow.start(None).await.is_ok());
        assert_eq!(first.await, Err(SignInError::Superseded));
    }

    #[tokio::test]
    async fn fails_without_a_client_id() {
        let server = github_with_code(900, 5).await;
        let flow = DeviceFlow::new(&server.uri(), None, InstantClock::new());

        assert!(matches!(
            flow.start(None).await,
            Err(SignInError::Failed(_))
        ));
        assert!(server
            .received_requests()
            .await
            .unwrap_or_default()
            .is_empty());
    }

    /// An organization's OAuth App, as the user types its client ID.
    const OWN_APP: &str = "Ov23lif2w5Bag9u6xwag";

    /// The form bodies GitHub received, oldest first.
    async fn received_bodies(server: &MockServer) -> Vec<String> {
        server
            .received_requests()
            .await
            .unwrap_or_default()
            .iter()
            .map(|request| String::from_utf8_lossy(&request.body).into_owned())
            .collect()
    }

    #[tokio::test]
    async fn signs_in_through_the_client_id_it_was_given() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/login/device/code"))
            .respond_with(ResponseTemplate::new(200).set_body_json(device_code_body(900, 5)))
            .mount(&server)
            .await;
        answer_polls(&server, &[pending(), granted()]).await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);

        assert!(flow.start(Some(OWN_APP.to_owned())).await.is_ok());
        assert!(flow.finish().await.is_ok());

        let bodies = received_bodies(&server).await;
        assert_eq!(bodies.len(), 3);
        for body in bodies {
            assert!(body.contains(&format!("client_id={OWN_APP}")), "{body}");
            assert!(!body.contains("client-1"), "{body}");
        }
    }

    #[tokio::test]
    async fn signs_in_through_the_builds_client_id_without_one() {
        let server = github_with_code(900, 5).await;
        answer_polls(&server, &[granted()]).await;
        let clock = InstantClock::new();
        let flow = flow(&server, &clock);

        assert!(flow.start(None).await.is_ok());
        assert!(flow.finish().await.is_ok());

        let bodies = received_bodies(&server).await;
        assert_eq!(bodies.len(), 2);
        for body in bodies {
            assert!(body.contains("client_id=client-1&"), "{body}");
        }
    }

    #[tokio::test]
    async fn rejects_a_client_id_not_shaped_like_an_oauth_apps_without_asking_github() {
        let server = github_with_code(900, 5).await;
        let flow = flow(&server, &InstantClock::new());

        for client_id in ["Iv1.0123456789abcdef", "", "client-1"] {
            assert_eq!(
                flow.start(Some(client_id.to_owned())).await,
                Err(SignInError::UnknownApp)
            );
        }
        assert!(received_bodies(&server).await.is_empty());
    }

    #[tokio::test]
    async fn an_app_github_does_not_know_is_unknown_when_starting() {
        let server = MockServer::start().await;
        Mock::given(method("POST"))
            .and(path("/login/device/code"))
            .respond_with(
                ResponseTemplate::new(404)
                    .set_body_json(serde_json::json!({ "error": "Not Found" })),
            )
            .mount(&server)
            .await;
        let flow = flow(&server, &InstantClock::new());

        assert_eq!(
            flow.start(Some(OWN_APP.to_owned())).await,
            Err(SignInError::UnknownApp)
        );
    }

    #[tokio::test]
    async fn an_app_github_does_not_know_is_unknown_when_polling() {
        let server = github_with_code(900, 5).await;
        Mock::given(method("POST"))
            .and(path("/login/oauth/access_token"))
            .respond_with(
                ResponseTemplate::new(404)
                    .set_body_json(serde_json::json!({ "error": "Not Found" })),
            )
            .mount(&server)
            .await;
        let flow = flow(&server, &InstantClock::new());

        assert!(flow.start(None).await.is_ok());
        assert_eq!(flow.finish().await, Err(SignInError::UnknownApp));
    }

    #[tokio::test]
    async fn an_app_with_its_device_flow_off_is_unknown() {
        for error in ["device_flow_disabled", "incorrect_client_credentials"] {
            let body = serde_json::json!({ "error": error, "error_description": "why" });

            let starting = MockServer::start().await;
            Mock::given(method("POST"))
                .and(path("/login/device/code"))
                .respond_with(ResponseTemplate::new(200).set_body_json(&body))
                .mount(&starting)
                .await;
            assert_eq!(
                flow(&starting, &InstantClock::new())
                    .start(Some(OWN_APP.to_owned()))
                    .await,
                Err(SignInError::UnknownApp),
                "{error} when starting"
            );

            let polling = github_with_code(900, 5).await;
            answer_polls(&polling, &[body]).await;
            let flow = flow(&polling, &InstantClock::new());
            assert!(flow.start(None).await.is_ok());
            assert_eq!(
                flow.finish().await,
                Err(SignInError::UnknownApp),
                "{error} when polling"
            );
        }
    }

    #[test]
    fn checks_client_ids_as_the_app_does() {
        let examples: serde_json::Value = serde_json::from_str(include_str!(
            "../../../github/src/oauthClientIdExamples.json"
        ))
        .unwrap_or_default();
        let list = |key: &str| -> Vec<String> {
            examples[key]
                .as_array()
                .into_iter()
                .flatten()
                .filter_map(|example| example.as_str().map(str::to_owned))
                .collect()
        };
        let (valid, invalid) = (list("valid"), list("invalid"));
        assert!(!valid.is_empty() && !invalid.is_empty());

        for client_id in valid {
            assert!(is_oauth_app_client_id(&client_id), "{client_id:?} is valid");
        }
        for client_id in invalid {
            assert!(
                !is_oauth_app_client_id(&client_id),
                "{client_id:?} is invalid"
            );
        }
    }

    #[test]
    fn serialises_errors_as_bare_codes() {
        let codes = [
            SignInError::Expired,
            SignInError::Denied,
            SignInError::Offline,
            SignInError::Superseded,
            SignInError::UnknownApp,
            SignInError::Failed("why".to_owned()),
        ]
        .map(|error| serde_json::to_string(&error).unwrap_or_default());

        assert_eq!(
            codes,
            [
                "\"expired\"",
                "\"denied\"",
                "\"offline\"",
                "\"superseded\"",
                "\"unknownApp\"",
                "\"failed\""
            ]
        );
    }
}
