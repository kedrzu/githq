//! Where the app keeps the user's GitHub token: the OS credential store (Keychain on macOS and iOS, Credential
//! Manager on Windows, the Secret Service on Linux) and nowhere else. When the store is unavailable — a Linux
//! desktop without a Secret Service, a locked or refused keychain — the token lives in this process's memory for
//! the rest of the run and the user signs in again next time. It is never written to a file.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, PoisonError};

use serde::Serialize;
use tauri::State;

/// The service the token is filed under in the credential store: the app's identifier (`tauri.conf.json`).
#[cfg(desktop)]
const SERVICE: &str = "dev.githq.desktop";

/// The service the token is filed under in the Keychain: the iPhone app's identifier (`tauri.ios.conf.json`).
#[cfg(target_os = "ios")]
const SERVICE: &str = "dev.githq.mobile";

/// The account the token is filed under in the credential store: `github-token` for a release build, with the
/// environment appended for any other (`github-token-dev`), so a dev build never touches the release app's token.
/// Picked by `build.rs` from `GITHQ_ENV`.
const ACCOUNT: &str = env!("GITHQ_CREDENTIAL_ACCOUNT");

/// Why a credential store could not do what was asked; only ever logged.
#[derive(Debug)]
pub struct StoreError(String);

impl std::fmt::Display for StoreError {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str(&self.0)
    }
}

/// A place that keeps one secret across runs of the app.
pub trait SecretStore: Send + Sync {
    /// The stored secret, or `None` when there is none.
    fn load(&self) -> Result<Option<String>, StoreError>;
    /// Stores the secret, replacing any earlier one.
    fn save(&self, secret: &str) -> Result<(), StoreError>;
    /// Removes the secret; removing one that is not there is not an error.
    fn delete(&self) -> Result<(), StoreError>;
}

/// The OS credential store, through `keyring`.
#[cfg(desktop)]
pub struct KeyringStore {
    service: &'static str,
    account: &'static str,
}

#[cfg(desktop)]
impl KeyringStore {
    fn entry(&self) -> Result<keyring::Entry, StoreError> {
        keyring::Entry::new(self.service, self.account).map_err(keyring_error)
    }
}

#[cfg(desktop)]
impl SecretStore for KeyringStore {
    fn load(&self) -> Result<Option<String>, StoreError> {
        match self.entry()?.get_password() {
            Ok(secret) => Ok(Some(secret)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(error) => Err(keyring_error(error)),
        }
    }

    fn save(&self, secret: &str) -> Result<(), StoreError> {
        self.entry()?.set_password(secret).map_err(keyring_error)
    }

    fn delete(&self) -> Result<(), StoreError> {
        match self.entry()?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(error) => Err(keyring_error(error)),
        }
    }
}

#[cfg(desktop)]
fn keyring_error(error: keyring::Error) -> StoreError {
    StoreError(error.to_string())
}

/// The iPhone's Keychain: a generic password item of the app's own, readable once the phone has been unlocked after a
/// restart and never moved to another device in a backup. `keyring` has no store for iOS (its default store is the
/// desktop's alone), so this talks to the Security framework itself.
#[cfg(target_os = "ios")]
pub struct KeychainStore {
    service: &'static str,
    account: &'static str,
}

#[cfg(target_os = "ios")]
impl KeychainStore {
    fn options(&self) -> security_framework::passwords::PasswordOptions {
        security_framework::passwords::PasswordOptions::new_generic_password(
            self.service,
            self.account,
        )
    }
}

#[cfg(target_os = "ios")]
impl SecretStore for KeychainStore {
    fn load(&self) -> Result<Option<String>, StoreError> {
        match security_framework::passwords::generic_password(self.options()) {
            Ok(secret) => String::from_utf8(secret)
                .map(Some)
                .map_err(|_| StoreError("the stored token is not text".to_owned())),
            Err(error) if is_not_found(&error) => Ok(None),
            Err(error) => Err(keychain_error(error)),
        }
    }

    fn save(&self, secret: &str) -> Result<(), StoreError> {
        use security_framework::access_control::{ProtectionMode, SecAccessControl};

        let access = SecAccessControl::create_with_protection(
            Some(ProtectionMode::AccessibleAfterFirstUnlockThisDeviceOnly),
            0,
        )
        .map_err(keychain_error)?;
        let mut options = self.options();
        options.set_access_control(access);
        security_framework::passwords::set_generic_password_options(secret.as_bytes(), options)
            .map_err(keychain_error)
    }

    fn delete(&self) -> Result<(), StoreError> {
        match security_framework::passwords::delete_generic_password_options(self.options()) {
            Ok(()) => Ok(()),
            Err(error) if is_not_found(&error) => Ok(()),
            Err(error) => Err(keychain_error(error)),
        }
    }
}

/// Whether the Keychain answered that there is no such item: `errSecItemNotFound`.
#[cfg(target_os = "ios")]
fn is_not_found(error: &security_framework::base::Error) -> bool {
    error.code() == -25300
}

#[cfg(target_os = "ios")]
fn keychain_error(error: security_framework::base::Error) -> StoreError {
    StoreError(error.to_string())
}

/// What `token_load` answers.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct LoadedToken {
    /// The token kept from an earlier sign-in, if any.
    pub token: Option<String>,
    /// Whether the credential store works; `false` means a token saved now is gone when the app quits.
    pub keychain: bool,
}

/// The token's keeper: the credential store while it works, this process's memory from its first failure on.
pub struct Credentials {
    store: Box<dyn SecretStore>,
    /// Whether the store has not failed yet. Once it has, it is not asked again this run, so the app does not keep
    /// a token in memory and a stale one in the store at the same time.
    store_works: AtomicBool,
    /// The token while the store does not work.
    memory: Mutex<Option<String>>,
}

impl Credentials {
    /// The token's keeper backed by the OS credential store.
    #[cfg(desktop)]
    pub fn os() -> Self {
        Self::new(Box::new(KeyringStore {
            service: SERVICE,
            account: ACCOUNT,
        }))
    }

    /// The token's keeper backed by the iPhone's Keychain.
    #[cfg(target_os = "ios")]
    pub fn os() -> Self {
        Self::new(Box::new(KeychainStore {
            service: SERVICE,
            account: ACCOUNT,
        }))
    }

    /// The token's keeper backed by `store`.
    pub fn new(store: Box<dyn SecretStore>) -> Self {
        Self {
            store,
            store_works: AtomicBool::new(true),
            memory: Mutex::new(None),
        }
    }

    /// The kept token and whether the credential store works.
    pub fn load(&self) -> LoadedToken {
        if self.store_works() {
            match self.store.load() {
                Ok(token) => {
                    return LoadedToken {
                        token,
                        keychain: true,
                    }
                }
                Err(error) => self.fall_back("read", &error),
            }
        }

        LoadedToken {
            token: self.memory().clone(),
            keychain: false,
        }
    }

    /// Keeps the token; `false` means the credential store does not work and the token is kept in memory only.
    pub fn save(&self, token: &str) -> bool {
        if self.store_works() {
            match self.store.save(token) {
                Ok(()) => return true,
                Err(error) => {
                    self.fall_back("write", &error);
                    // Whatever an earlier run stored must not come back as the user next time; if the store
                    // cannot even delete, there is nothing more to do about it.
                    if let Err(error) = self.store.delete() {
                        eprintln!("Could not clear the credential store either: {error}");
                    }
                }
            }
        }

        *self.memory() = Some(token.to_owned());
        false
    }

    /// Forgets the token, wherever it is kept; `false` means the credential store did not delete it, so a token an
    /// earlier run stored there may still be in it.
    pub fn delete(&self) -> bool {
        *self.memory() = None;

        if !self.store_works() {
            return false;
        }
        match self.store.delete() {
            Ok(()) => true,
            Err(error) => {
                self.fall_back("delete from", &error);
                false
            }
        }
    }

    fn store_works(&self) -> bool {
        self.store_works.load(Ordering::SeqCst)
    }

    fn fall_back(&self, action: &str, error: &StoreError) {
        eprintln!("Could not {action} the credential store, keeping the token in memory from now on: {error}");
        self.store_works.store(false, Ordering::SeqCst);
    }

    fn memory(&self) -> std::sync::MutexGuard<'_, Option<String>> {
        // The guarded value is a plain `Option`, whole at every point a panic could leave it.
        self.memory.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// The file in the app's data folder whose absence marks the first launch after an install (`forget_after_install`).
#[cfg(any(test, target_os = "ios"))]
const INSTALL_MARKER: &str = "installed";

/// Forgets the token an earlier install of the iPhone app left in the Keychain, which iOS keeps across an uninstall
/// while it removes the app's data folder: on the launch that finds no marker there, the token goes and the marker is
/// written. Run before the window asks for the token. A failure is only logged: the next launch tries again, and
/// forgets the token again until the marker is written.
#[cfg(target_os = "ios")]
pub fn forget_after_install(app: &tauri::AppHandle) {
    use tauri::Manager;

    let result = app
        .path()
        .app_data_dir()
        .map_err(|error| std::io::Error::other(error.to_string()))
        .and_then(|folder| forget_without_marker(&app.state::<Credentials>(), &folder));
    if let Err(error) = result {
        eprintln!("Could not mark the app as launched since its install: {error}");
    }
}

/// Forgets the token unless `folder` has the install marker, then writes the marker, but only once the credential
/// store has deleted the token: otherwise the next launch has to try again.
#[cfg(any(test, target_os = "ios"))]
fn forget_without_marker(
    credentials: &Credentials,
    folder: &std::path::Path,
) -> std::io::Result<()> {
    let marker = folder.join(INSTALL_MARKER);
    if marker.try_exists()? {
        return Ok(());
    }

    if !credentials.delete() {
        return Err(std::io::Error::other(
            "the credential store did not delete the token",
        ));
    }
    std::fs::create_dir_all(folder)?;
    std::fs::write(marker, b"")
}

// The commands run off the main thread (`async`): a credential store may block on a prompt to the user.

/// The token kept from an earlier sign-in, if any, and whether the credential store works.
#[tauri::command(async)]
pub fn token_load(credentials: State<'_, Credentials>) -> LoadedToken {
    credentials.load()
}

/// Keeps the token; `false` means the credential store does not work and it is kept in memory for this run only.
#[tauri::command(async)]
pub fn token_save(credentials: State<'_, Credentials>, token: String) -> bool {
    credentials.save(&token)
}

/// Forgets the token.
#[tauri::command(async)]
pub fn token_delete(credentials: State<'_, Credentials>) {
    // A store that cannot delete has been left for memory, where the token is gone; nothing more to do about it.
    credentials.delete();
}

#[cfg(test)]
mod tests {
    use std::sync::{Arc, Mutex};

    use super::*;

    /// A store that works, and whose contents a test can look at.
    #[derive(Clone, Default)]
    struct WorkingStore(Arc<Mutex<Option<String>>>);

    impl SecretStore for WorkingStore {
        fn load(&self) -> Result<Option<String>, StoreError> {
            Ok(self
                .0
                .lock()
                .unwrap_or_else(PoisonError::into_inner)
                .clone())
        }

        fn save(&self, secret: &str) -> Result<(), StoreError> {
            *self.0.lock().unwrap_or_else(PoisonError::into_inner) = Some(secret.to_owned());
            Ok(())
        }

        fn delete(&self) -> Result<(), StoreError> {
            *self.0.lock().unwrap_or_else(PoisonError::into_inner) = None;
            Ok(())
        }
    }

    /// A store that fails at everything, counting the attempts.
    #[derive(Clone, Default)]
    struct BrokenStore(Arc<Mutex<u32>>);

    impl BrokenStore {
        fn fail(&self) -> StoreError {
            *self.0.lock().unwrap_or_else(PoisonError::into_inner) += 1;
            StoreError("no keychain".to_owned())
        }

        fn attempts(&self) -> u32 {
            *self.0.lock().unwrap_or_else(PoisonError::into_inner)
        }
    }

    impl SecretStore for BrokenStore {
        fn load(&self) -> Result<Option<String>, StoreError> {
            Err(self.fail())
        }

        fn save(&self, _secret: &str) -> Result<(), StoreError> {
            Err(self.fail())
        }

        fn delete(&self) -> Result<(), StoreError> {
            Err(self.fail())
        }
    }

    #[test]
    fn keeps_the_token_in_the_store_when_it_works() {
        let store = WorkingStore::default();
        let credentials = Credentials::new(Box::new(store.clone()));

        assert_eq!(
            credentials.load(),
            LoadedToken {
                token: None,
                keychain: true
            }
        );
        assert!(credentials.save("gho_secret"));
        assert_eq!(store.load().ok().flatten().as_deref(), Some("gho_secret"));
        assert!(
            credentials.memory().is_none(),
            "the token must not be kept in memory as well"
        );

        // A new run reads it back from the store.
        let next_run = Credentials::new(Box::new(store.clone()));
        assert_eq!(
            next_run.load(),
            LoadedToken {
                token: Some("gho_secret".to_owned()),
                keychain: true
            }
        );

        next_run.delete();
        assert_eq!(store.load().ok().flatten(), None);
    }

    #[test]
    fn keeps_the_token_in_memory_only_when_the_store_fails() {
        let store = BrokenStore::default();
        let credentials = Credentials::new(Box::new(store.clone()));

        assert!(!credentials.save("gho_secret"));
        assert_eq!(
            credentials.load(),
            LoadedToken {
                token: Some("gho_secret".to_owned()),
                keychain: false
            }
        );

        credentials.delete();
        assert_eq!(
            credentials.load(),
            LoadedToken {
                token: None,
                keychain: false
            }
        );

        // The failed write and the clean-up after it; the store is not asked again this run.
        assert_eq!(store.attempts(), 2);
    }

    #[test]
    fn forgets_a_token_from_before_the_install_once() {
        let folder =
            std::env::temp_dir().join(format!("githq-install-marker-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&folder);
        let store = WorkingStore::default();
        store.save("gho_before_the_uninstall").ok();

        // The first launch after the install: no marker, so the token goes.
        let first = Credentials::new(Box::new(store.clone()));
        forget_without_marker(&first, &folder).expect("the marker is written");
        assert_eq!(store.load().ok().flatten(), None);
        assert!(folder.join(INSTALL_MARKER).exists());

        // Every launch after it keeps what the user signed in with.
        let next = Credentials::new(Box::new(store.clone()));
        assert!(next.save("gho_signed_in"));
        forget_without_marker(&next, &folder).expect("the marker is there");
        assert_eq!(
            store.load().ok().flatten().as_deref(),
            Some("gho_signed_in")
        );

        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn writes_no_install_marker_until_the_store_deletes_the_token() {
        let folder = std::env::temp_dir().join(format!(
            "githq-install-marker-failed-{}",
            std::process::id()
        ));
        let _ = std::fs::remove_dir_all(&folder);

        // The first launch after the install cannot delete from the store: no marker.
        let broken = BrokenStore::default();
        let first = Credentials::new(Box::new(broken.clone()));
        assert!(forget_without_marker(&first, &folder).is_err());
        assert!(!folder.join(INSTALL_MARKER).exists());
        assert_eq!(broken.attempts(), 1);

        // So the next launch tries again, and marks the install once the token is gone.
        let store = WorkingStore::default();
        store.save("gho_before_the_uninstall").ok();
        let next = Credentials::new(Box::new(store.clone()));
        forget_without_marker(&next, &folder).expect("the marker is written");
        assert_eq!(store.load().ok().flatten(), None);
        assert!(folder.join(INSTALL_MARKER).exists());

        let _ = std::fs::remove_dir_all(&folder);
    }

    #[test]
    fn reports_no_keychain_from_the_first_failed_read_on() {
        let store = BrokenStore::default();
        let credentials = Credentials::new(Box::new(store.clone()));

        assert_eq!(
            credentials.load(),
            LoadedToken {
                token: None,
                keychain: false
            }
        );
        assert!(!credentials.save("gho_secret"));
        assert_eq!(
            credentials.load(),
            LoadedToken {
                token: Some("gho_secret".to_owned()),
                keychain: false
            }
        );
        assert_eq!(store.attempts(), 1);
    }
}
