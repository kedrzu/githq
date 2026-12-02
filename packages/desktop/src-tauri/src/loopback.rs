//! Receiving the OAuth redirect of a sign-in in the system browser over the loopback interface (RFC 8252, section
//! 7.3): the app listens on `127.0.0.1` on a port the system picks, gives GitHub
//! `http://127.0.0.1:<port>/auth/callback` as the `redirect_uri`, and waits for the browser to come back to it with
//! the code. The page holds the `state` and the PKCE verifier and trades the code for a token through githq.dev; this
//! side only takes the one callback that carries the `state` it was started with.
//!
//! The app drives it with three commands: `loopback_start` opens the port, `loopback_finish` waits for the code and
//! `loopback_cancel` closes the port. Any other local process can reach the port too, so a request that is not
//! `GET /auth/callback` with the attempt's `state` gets a `404` and leaves the attempt waiting: nothing but the real
//! callback ends it. The callback is answered with a redirect to the web page that tells the user to go back to the
//! app (`doneUrl`, with `result=received|denied|failed`), so the code stays out of the browser's address bar.
//! Only one attempt is live at a time: starting again closes the previous one's port, and a `loopback_finish` still
//! waiting on it answers `superseded`. Nothing of a request is ever logged: its query carries the code.

use std::sync::Arc;
use std::time::Duration;

use serde::{Serialize, Serializer};
use tauri::{AppHandle, State, Url};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{oneshot, Mutex};
use tokio::task::{JoinHandle, JoinSet};

use crate::deep_link;
use crate::device_flow::{Clock, SystemClock};

/// The path GitHub redirects back to, as the page builds the `redirect_uri`.
const CALLBACK_PATH: &str = "/auth/callback";

/// How long an attempt waits for the browser before closing its port.
const TIMEOUT: Duration = Duration::from_secs(10 * 60);

/// The most of a request's head that is read; a request line with GitHub's code and `state` is far shorter.
const MAX_HEAD: usize = 8 * 1024;

/// How the `state` the page passes must look: the same rule as `OAUTH_STATE_PATTERN` in
/// `packages/github/src/oauth.ts` (`^[\w-]{16,128}$`).
const STATE_LENGTH: std::ops::RangeInclusive<usize> = 16..=128;

const NOT_FOUND: &[u8] =
    b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";

/// Why a sign-in did not end with a code. Serialised for the app as the bare code (`"denied"`, …); the details of
/// `failed` only go to the log, and never carry anything of the request.
#[derive(Debug, PartialEq, Eq)]
pub enum LoopbackError {
    /// The user declined on GitHub (`error=access_denied`).
    Denied,
    /// The browser did not come back within `TIMEOUT`.
    TimedOut,
    /// A newer attempt or a cancel ended this one.
    Superseded,
    /// Anything else: a `state` or `doneUrl` the page should not have passed, a port that could not be opened, no
    /// attempt to finish, or a callback with another error or without a code; described for the log.
    Failed(String),
}

impl LoopbackError {
    /// The code the app receives.
    fn code(&self) -> &'static str {
        match self {
            Self::Denied => "denied",
            Self::TimedOut => "timedOut",
            Self::Superseded => "superseded",
            Self::Failed(_) => "failed",
        }
    }
}

impl std::fmt::Display for LoopbackError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Failed(reason) => write!(formatter, "failed: {reason}"),
            other => formatter.write_str(other.code()),
        }
    }
}

impl std::error::Error for LoopbackError {}

impl Serialize for LoopbackError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(self.code())
    }
}

/// What `loopback_start` answers: the port to put in the `redirect_uri`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct LoopbackStart {
    pub port: u16,
}

/// What `loopback_finish` answers on success: GitHub's code, for the page to trade with its PKCE verifier.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct LoopbackCode {
    pub code: String,
}

/// How an attempt ended: GitHub's code or why there is none.
type Outcome = Result<String, LoopbackError>;

/// A started attempt.
struct Attempt {
    /// The task listening on the port; aborting it closes the port and drops `outcome`'s sender.
    server: JoinHandle<()>,
    /// How the attempt ended, until a `loopback_finish` takes it.
    outcome: Option<oneshot::Receiver<Outcome>>,
}

/// The loopback sign-in's state, managed by Tauri.
pub struct Loopback<C: Clock = SystemClock> {
    clock: Arc<C>,
    attempt: Mutex<Option<Attempt>>,
}

impl Default for Loopback {
    fn default() -> Self {
        Self::with_clock(SystemClock)
    }
}

impl<C: Clock + 'static> Loopback<C> {
    fn with_clock(clock: C) -> Self {
        Self {
            clock: Arc::new(clock),
            attempt: Mutex::new(None),
        }
    }

    /// Opens a port on `127.0.0.1` for the callback carrying `state`, closing any attempt under way. The browser is
    /// sent on to `done_url` once the callback comes, and `on_callback` runs then, after the port is closed.
    pub async fn start(
        &self,
        state: &str,
        done_url: &str,
        on_callback: impl FnOnce() + Send + 'static,
    ) -> Result<LoopbackStart, LoopbackError> {
        if !is_state(state) {
            return Err(LoopbackError::Failed(
                "the state is not shaped like one".to_owned(),
            ));
        }
        let done_url = parse_done_url(done_url)?;

        let mut attempt = self.attempt.lock().await;
        close(attempt.take()).await;

        let listener = TcpListener::bind(("127.0.0.1", 0))
            .await
            .map_err(|error| LoopbackError::Failed(format!("could not open a port: {error}")))?;
        let port = listener
            .local_addr()
            .map_err(|error| LoopbackError::Failed(format!("could not read the port: {error}")))?
            .port();

        let (sender, outcome) = oneshot::channel();
        let callback = Callback {
            state: state.to_owned(),
            done_url,
        };
        let clock = Arc::clone(&self.clock);
        let server = tokio::spawn(async move {
            let ended = serve(listener, &callback, &*clock).await;
            if ended.is_ok() {
                on_callback();
            }
            let _ = sender.send(ended.and_then(|outcome| outcome));
        });

        *attempt = Some(Attempt {
            server,
            outcome: Some(outcome),
        });
        Ok(LoopbackStart { port })
    }

    /// Waits for the started attempt to end: GitHub's code, or why there is none.
    pub async fn finish(&self) -> Result<LoopbackCode, LoopbackError> {
        let outcome = self
            .attempt
            .lock()
            .await
            .as_mut()
            .and_then(|attempt| attempt.outcome.take());
        let Some(outcome) = outcome else {
            return Err(LoopbackError::Failed(
                "there is no started sign-in to finish".to_owned(),
            ));
        };

        // The sender goes without a word only when the attempt is closed.
        match outcome.await {
            Ok(result) => result.map(|code| LoopbackCode { code }),
            Err(_) => Err(LoopbackError::Superseded),
        }
    }

    /// Closes the port of the attempt under way, if any.
    pub async fn cancel(&self) {
        close(self.attempt.lock().await.take()).await;
    }
}

/// Stops `attempt`'s listening task and waits until it has let the port go.
async fn close(attempt: Option<Attempt>) {
    if let Some(attempt) = attempt {
        attempt.server.abort();
        let _ = attempt.server.await;
    }
}

/// What the attempt waits for.
struct Callback {
    state: String,
    done_url: Url,
}

/// A request's line: what it asks for.
struct Request {
    method: String,
    target: String,
}

/// Answers the connections to `listener` until the callback comes (its outcome), or the attempt times out or the port
/// fails (the error). Returns having closed the port.
async fn serve(
    listener: TcpListener,
    callback: &Callback,
    clock: &impl Clock,
) -> Result<Outcome, LoopbackError> {
    // Each connection is read on its own, so one that never sends cannot hold the callback up; dropped with the
    // attempt.
    let mut connections = JoinSet::new();
    let timeout = clock.sleep(TIMEOUT);
    tokio::pin!(timeout);

    let (mut stream, outcome) = loop {
        tokio::select! {
            accepted = listener.accept() => match accepted {
                Ok((stream, _)) => {
                    connections.spawn(read_request(stream));
                }
                Err(error) => {
                    return Err(LoopbackError::Failed(format!(
                        "could not take a connection: {error}"
                    )));
                }
            },
            Some(Ok((mut stream, request))) = connections.join_next() => {
                match request.and_then(|request| callback_outcome(&request, &callback.state)) {
                    Some(outcome) => break (stream, outcome),
                    None => {
                        let _ = stream.write_all(NOT_FOUND).await;
                    }
                }
            }
            () = &mut timeout => return Err(LoopbackError::TimedOut),
        }
    };

    drop(listener);
    let location = done_location(&callback.done_url, &outcome);
    let response = format!(
        "HTTP/1.1 302 Found\r\nLocation: {location}\r\nReferrer-Policy: no-referrer\r\nCache-Control: no-store\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
    );
    let _ = stream.write_all(response.as_bytes()).await;
    let _ = stream.shutdown().await;
    Ok(outcome)
}

/// Reads the head of the request on `stream`, up to `MAX_HEAD`, and its request line; `None` for anything that is not
/// a whole, readable head.
async fn read_request(mut stream: TcpStream) -> (TcpStream, Option<Request>) {
    let mut head = Vec::new();
    let mut buffer = [0; 1024];

    let complete = loop {
        match stream.read(&mut buffer).await {
            Ok(0) | Err(_) => break false,
            Ok(read) => head.extend_from_slice(&buffer[..read]),
        }
        if head.windows(4).any(|window| window == b"\r\n\r\n") {
            break true;
        }
        if head.len() > MAX_HEAD {
            break false;
        }
    };

    let request = complete.then(|| parse_request_line(&head)).flatten();
    (stream, request)
}

fn parse_request_line(head: &[u8]) -> Option<Request> {
    let line = head.split(|&byte| byte == b'\r').next()?;
    let mut parts = std::str::from_utf8(line).ok()?.split(' ');
    let (method, target, _version) = (parts.next()?, parts.next()?, parts.next()?);
    Some(Request {
        method: method.to_owned(),
        target: target.to_owned(),
    })
}

/// How the attempt ends with `request`, or `None` when it is not the callback: another method or path, or not the
/// attempt's `state`.
fn callback_outcome(request: &Request, state: &str) -> Option<Outcome> {
    if request.method != "GET" || !request.target.starts_with('/') {
        return None;
    }
    let url = Url::parse(&format!("http://127.0.0.1{}", request.target)).ok()?;
    if url.path() != CALLBACK_PATH {
        return None;
    }

    let parameter = |name: &str| {
        url.query_pairs()
            .find(|(key, _)| key == name)
            .map(|(_, value)| value.into_owned())
    };
    if parameter("state").as_deref() != Some(state) {
        return None;
    }

    Some(match (parameter("error").as_deref(), parameter("code")) {
        (Some("access_denied"), _) => Err(LoopbackError::Denied),
        (Some(_), _) => Err(LoopbackError::Failed(
            "GitHub redirected back with an error".to_owned(),
        )),
        (None, Some(code)) if !code.is_empty() => Ok(code),
        (None, _) => Err(LoopbackError::Failed(
            "GitHub redirected back with neither a code nor an error".to_owned(),
        )),
    })
}

/// Where the browser goes after the callback: `done_url` with the outcome as `result`.
fn done_location(done_url: &Url, outcome: &Outcome) -> Url {
    let result = match outcome {
        Ok(_) => "received",
        Err(LoopbackError::Denied) => "denied",
        Err(_) => "failed",
    };
    let mut location = done_url.clone();
    location.query_pairs_mut().append_pair("result", result);
    location
}

/// Whether `state` passes `OAUTH_STATE_PATTERN`: 16 to 128 letters, digits, `_` or `-`.
fn is_state(state: &str) -> bool {
    STATE_LENGTH.contains(&state.len())
        && state
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_' || byte == b'-')
}

/// `done_url` if it is an absolute http(s) address.
fn parse_done_url(done_url: &str) -> Result<Url, LoopbackError> {
    match Url::parse(done_url) {
        Ok(url) if matches!(url.scheme(), "http" | "https") && url.has_host() => Ok(url),
        _ => Err(LoopbackError::Failed(
            "the done URL is not an absolute http(s) address".to_owned(),
        )),
    }
}

/// Opens a port on `127.0.0.1` for the sign-in's callback carrying `state`, closing any attempt under way: the port to
/// put in the `redirect_uri`. The browser is sent on to `done_url` (`doneUrl` from the app) once the callback comes,
/// and the window is brought up.
#[tauri::command]
pub async fn loopback_start(
    app: AppHandle,
    loopback: State<'_, Loopback>,
    state: String,
    done_url: String,
) -> Result<LoopbackStart, LoopbackError> {
    loopback
        .start(&state, &done_url, move || deep_link::show_window(&app))
        .await
        .inspect_err(log_failure)
}

/// Waits for the browser to come back to the started attempt's port: GitHub's code.
#[tauri::command]
pub async fn loopback_finish(loopback: State<'_, Loopback>) -> Result<LoopbackCode, LoopbackError> {
    loopback.finish().await.inspect_err(log_failure)
}

/// Closes the port of the attempt under way; a `loopback_finish` waiting on it answers `superseded`.
#[tauri::command]
pub async fn loopback_cancel(loopback: State<'_, Loopback>) -> Result<(), LoopbackError> {
    loopback.cancel().await;
    Ok(())
}

fn log_failure(error: &LoopbackError) {
    if let LoopbackError::Failed(_) = error {
        eprintln!("Signing in in the browser {error}");
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::{Mutex as StdMutex, PoisonError};
    use std::time::Instant;

    use tokio::sync::Notify;

    use super::*;

    const STATE: &str = "state-0123456789abcdef";
    const DONE_URL: &str = "https://githq.dev/auth/desktop";
    const CODE: &str = "gh-code-4f2a";

    /// A clock whose sleeps end only when the test says the time has passed, noting how long each was.
    #[derive(Clone, Default)]
    struct ManualClock {
        elapsed: Arc<Notify>,
        sleeps: Arc<StdMutex<Vec<Duration>>>,
    }

    impl ManualClock {
        /// Ends the sleep under way, or the next one.
        fn elapse(&self) {
            self.elapsed.notify_one();
        }

        fn sleeps(&self) -> Vec<Duration> {
            self.sleeps
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .clone()
        }
    }

    impl Clock for ManualClock {
        fn now(&self) -> Instant {
            Instant::now()
        }

        fn sleep(&self, duration: Duration) -> impl std::future::Future<Output = ()> + Send {
            self.sleeps
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .push(duration);
            let elapsed = Arc::clone(&self.elapsed);
            async move { elapsed.notified().await }
        }
    }

    /// A loopback sign-in and how many times it brought the window up.
    struct Harness {
        loopback: Arc<Loopback<ManualClock>>,
        clock: ManualClock,
        shown: Arc<AtomicUsize>,
    }

    impl Harness {
        fn new() -> Self {
            let clock = ManualClock::default();
            Self {
                loopback: Arc::new(Loopback::with_clock(clock.clone())),
                clock,
                shown: Arc::default(),
            }
        }

        async fn start_with(&self, state: &str, done_url: &str) -> Result<u16, LoopbackError> {
            let shown = Arc::clone(&self.shown);
            self.loopback
                .start(state, done_url, move || {
                    shown.fetch_add(1, Ordering::SeqCst);
                })
                .await
                .map(|started| started.port)
        }

        async fn start(&self) -> u16 {
            self.start_with(STATE, DONE_URL)
                .await
                .expect("the attempt starts")
        }

        /// A `loopback_finish` waiting in the background, once it has taken the attempt's outcome.
        async fn finish(&self) -> JoinHandle<Result<LoopbackCode, LoopbackError>> {
            let loopback = Arc::clone(&self.loopback);
            let finish = tokio::spawn(async move { loopback.finish().await });
            while self
                .loopback
                .attempt
                .lock()
                .await
                .as_ref()
                .is_some_and(|attempt| attempt.outcome.is_some())
            {
                tokio::task::yield_now().await;
            }
            finish
        }

        fn shown(&self) -> usize {
            self.shown.load(Ordering::SeqCst)
        }
    }

    /// Sends `raw` to the port and reads the whole answer.
    async fn send(port: u16, raw: &[u8]) -> String {
        let mut stream = TcpStream::connect(("127.0.0.1", port))
            .await
            .expect("the port is open");
        stream.write_all(raw).await.expect("the request is sent");
        let mut response = Vec::new();
        stream
            .read_to_end(&mut response)
            .await
            .expect("the answer is read");
        String::from_utf8_lossy(&response).into_owned()
    }

    async fn request(port: u16, method: &str, target: &str) -> String {
        send(
            port,
            format!("{method} {target} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\n\r\n").as_bytes(),
        )
        .await
    }

    async fn get(port: u16, target: &str) -> String {
        request(port, "GET", target).await
    }

    fn is_not_found(response: &str) -> bool {
        response.starts_with("HTTP/1.1 404 ")
    }

    /// The `Location` of a `302`, if the answer is one.
    fn redirect(response: &str) -> Option<&str> {
        if !response.starts_with("HTTP/1.1 302 ") {
            return None;
        }
        response
            .split("\r\n")
            .find_map(|line| line.strip_prefix("Location: "))
    }

    async fn is_closed(port: u16) -> bool {
        TcpStream::connect(("127.0.0.1", port)).await.is_err()
    }

    async fn result(
        finish: JoinHandle<Result<LoopbackCode, LoopbackError>>,
    ) -> Result<LoopbackCode, LoopbackError> {
        finish.await.expect("the finish task does not panic")
    }

    fn callback(query: &str) -> String {
        format!("{CALLBACK_PATH}?{query}")
    }

    #[tokio::test]
    async fn listens_on_the_loopback_address_only() {
        let harness = Harness::new();
        let port = harness.start().await;

        assert!(TcpStream::connect(("127.0.0.1", port)).await.is_ok());
        assert!(TcpStream::connect(("::1", port)).await.is_err());
        // The address this machine reaches the network from, if it has one; no packet is sent.
        let outward = std::net::UdpSocket::bind(("0.0.0.0", 0))
            .and_then(|socket| socket.connect(("192.0.2.1", 80)).map(|()| socket))
            .and_then(|socket| socket.local_addr());
        if let Ok(address) = outward {
            assert!(
                TcpStream::connect((address.ip(), port)).await.is_err(),
                "{address}"
            );
        }
    }

    #[tokio::test]
    async fn answers_the_callback_with_a_redirect_to_the_done_page_and_closes_the_port() {
        let harness = Harness::new();
        let port = harness.start().await;
        let finish = harness.finish().await;

        // GitHub's real callback (checked 2026-12-02) also carries `iss`, which is ignored.
        let response = get(
            port,
            &callback(&format!(
                "code={CODE}&iss=https%3A%2F%2Fgithub.com%2Flogin%2Foauth&state={STATE}"
            )),
        )
        .await;

        assert_eq!(
            redirect(&response),
            Some("https://githq.dev/auth/desktop?result=received")
        );
        assert!(response.contains("\r\nConnection: close\r\n"), "{response}");
        assert_eq!(
            result(finish).await,
            Ok(LoopbackCode {
                code: CODE.to_owned()
            })
        );
        assert!(is_closed(port).await);
        assert_eq!(harness.shown(), 1);
    }

    #[tokio::test]
    async fn appends_the_result_to_a_done_url_with_a_query() {
        let harness = Harness::new();
        let port = harness
            .start_with(STATE, "https://githq.dev/auth/desktop?from=app#top")
            .await
            .expect("the attempt starts");

        let response = get(port, &callback(&format!("state={STATE}&code={CODE}"))).await;

        assert_eq!(
            redirect(&response),
            Some("https://githq.dev/auth/desktop?from=app&result=received#top")
        );
    }

    #[tokio::test]
    async fn refuses_a_wrong_or_missing_state_and_keeps_waiting() {
        let harness = Harness::new();
        let port = harness.start().await;
        let finish = harness.finish().await;

        for query in [
            format!("code={CODE}&state=other-0123456789abcdef"),
            format!("code={CODE}"),
            format!("code={CODE}&state="),
            format!("error=access_denied&state={STATE}x"),
        ] {
            let response = get(port, &callback(&query)).await;
            assert!(is_not_found(&response), "{query}: {response}");
        }
        assert!(!finish.is_finished());

        let response = get(port, &callback(&format!("code={CODE}&state={STATE}"))).await;
        assert!(redirect(&response).is_some(), "{response}");
        assert_eq!(
            result(finish).await,
            Ok(LoopbackCode {
                code: CODE.to_owned()
            })
        );
    }

    #[tokio::test]
    async fn refuses_other_paths_and_methods_and_keeps_waiting() {
        let harness = Harness::new();
        let port = harness.start().await;
        let finish = harness.finish().await;
        let query = format!("code={CODE}&state={STATE}");

        for (method, target) in [
            ("GET", format!("/?{query}")),
            ("GET", format!("/auth/callback/?{query}")),
            ("GET", format!("/auth/callbacks?{query}")),
            ("GET", "/favicon.ico".to_owned()),
            (
                "GET",
                format!("http://127.0.0.1:{port}{CALLBACK_PATH}?{query}"),
            ),
            ("POST", callback(&query)),
            ("HEAD", callback(&query)),
            ("PUT", callback(&query)),
        ] {
            let response = request(port, method, &target).await;
            assert!(is_not_found(&response), "{method} {target}: {response}");
        }
        assert!(is_not_found(&send(port, b"garbage\r\n\r\n").await));
        // Cut off past `MAX_HEAD`; the answer may be lost to the unread rest.
        let mut oversized = TcpStream::connect(("127.0.0.1", port))
            .await
            .expect("the port is open");
        let head = [
            b"GET /auth/callback?state=".as_slice(),
            &[b'a'; MAX_HEAD + 1],
        ]
        .concat();
        oversized
            .write_all(&head)
            .await
            .expect("the request is sent");
        let _ = oversized.read_to_end(&mut Vec::new()).await;
        assert!(!finish.is_finished());
        assert_eq!(harness.shown(), 0);

        let response = get(port, &callback(&query)).await;
        assert!(redirect(&response).is_some(), "{response}");
        assert!(result(finish).await.is_ok());
    }

    #[tokio::test]
    async fn answers_the_callback_while_another_connection_sends_nothing() {
        let harness = Harness::new();
        let port = harness.start().await;
        let finish = harness.finish().await;

        let _idle = TcpStream::connect(("127.0.0.1", port))
            .await
            .expect("the port is open");
        let response = get(port, &callback(&format!("code={CODE}&state={STATE}"))).await;

        assert!(redirect(&response).is_some(), "{response}");
        assert!(result(finish).await.is_ok());
    }

    #[tokio::test]
    async fn takes_only_one_callback() {
        let harness = Harness::new();
        let port = harness.start().await;

        get(port, &callback(&format!("code={CODE}&state={STATE}"))).await;

        assert!(harness.loopback.finish().await.is_ok());
        assert!(is_closed(port).await);
        assert!(matches!(
            harness.loopback.finish().await,
            Err(LoopbackError::Failed(_))
        ));
    }

    #[tokio::test]
    async fn a_declined_consent_is_denied() {
        let harness = Harness::new();
        let port = harness.start().await;
        let finish = harness.finish().await;

        let response = get(
            port,
            &callback(&format!(
                "error=access_denied&error_description=The+user+has+denied&state={STATE}"
            )),
        )
        .await;

        assert_eq!(
            redirect(&response),
            Some("https://githq.dev/auth/desktop?result=denied")
        );
        assert_eq!(result(finish).await, Err(LoopbackError::Denied));
        assert!(is_closed(port).await);
        assert_eq!(harness.shown(), 1);
    }

    #[tokio::test]
    async fn any_other_error_or_no_code_fails() {
        for query in [
            format!("error=redirect_uri_mismatch&state={STATE}"),
            format!("error=access_denied_not&code={CODE}&state={STATE}"),
            format!("state={STATE}"),
            format!("code=&state={STATE}"),
        ] {
            let harness = Harness::new();
            let port = harness.start().await;
            let finish = harness.finish().await;

            let response = get(port, &callback(&query)).await;

            assert_eq!(
                redirect(&response),
                Some("https://githq.dev/auth/desktop?result=failed"),
                "{query}"
            );
            let error = result(finish).await;
            assert!(matches!(error, Err(LoopbackError::Failed(_))), "{query}");
            // What is logged of a failure says nothing of the request.
            let logged = error
                .map(|_| String::new())
                .unwrap_or_else(|error| error.to_string());
            assert!(
                !logged.contains(CODE) && !logged.contains(STATE),
                "{logged}"
            );
            assert!(is_closed(port).await, "{query}");
        }
    }

    #[tokio::test]
    async fn a_new_start_supersedes_the_attempt_and_closes_its_port() {
        let harness = Harness::new();
        let first = harness.start().await;
        let finish = harness.finish().await;

        let second = harness.start().await;

        assert_eq!(result(finish).await, Err(LoopbackError::Superseded));
        assert!(is_closed(first).await);
        let finish = harness.finish().await;
        let response = get(second, &callback(&format!("code={CODE}&state={STATE}"))).await;
        assert!(redirect(&response).is_some(), "{response}");
        assert!(result(finish).await.is_ok());
    }

    #[tokio::test]
    async fn cancel_closes_the_port_and_supersedes_the_finish() {
        let harness = Harness::new();
        let port = harness.start().await;
        let finish = harness.finish().await;

        harness.loopback.cancel().await;

        assert_eq!(result(finish).await, Err(LoopbackError::Superseded));
        assert!(is_closed(port).await);
        assert_eq!(harness.shown(), 0);
    }

    #[tokio::test]
    async fn times_out_after_10_minutes_and_closes_the_port() {
        let harness = Harness::new();
        let port = harness.start().await;
        let finish = harness.finish().await;

        harness.clock.elapse();

        assert_eq!(result(finish).await, Err(LoopbackError::TimedOut));
        assert!(is_closed(port).await);
        assert_eq!(harness.clock.sleeps(), vec![Duration::from_secs(600)]);
        assert_eq!(harness.shown(), 0);
    }

    #[tokio::test]
    async fn refuses_a_state_or_done_url_the_page_should_not_pass() {
        let harness = Harness::new();

        for state in [
            "short".to_owned(),
            "a".repeat(129),
            "with spaces 0123456789".to_owned(),
            "with/slash-0123456789".to_owned(),
            "zażółć-0123456789abcdef".to_owned(),
        ] {
            assert!(
                matches!(
                    harness.start_with(&state, DONE_URL).await,
                    Err(LoopbackError::Failed(_))
                ),
                "{state}"
            );
        }
        for state in ["a".repeat(16), "A_b-9".repeat(25)] {
            assert!(
                harness.start_with(&state, DONE_URL).await.is_ok(),
                "{state}"
            );
        }
        for done_url in [
            "/auth/desktop",
            "githq.dev/auth/desktop",
            "ftp://githq.dev/auth/desktop",
            "javascript:alert(1)",
            "githq://auth/desktop",
            "",
        ] {
            assert!(
                matches!(
                    harness.start_with(STATE, done_url).await,
                    Err(LoopbackError::Failed(_))
                ),
                "{done_url}"
            );
        }
    }

    #[test]
    fn serialises_errors_as_bare_codes() {
        let codes = [
            LoopbackError::Denied,
            LoopbackError::TimedOut,
            LoopbackError::Superseded,
            LoopbackError::Failed("why".to_owned()),
        ]
        .map(|error| serde_json::to_string(&error).unwrap_or_default());

        assert_eq!(
            codes,
            ["\"denied\"", "\"timedOut\"", "\"superseded\"", "\"failed\""]
        );
    }
}
