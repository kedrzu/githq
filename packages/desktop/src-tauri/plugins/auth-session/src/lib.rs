//! iOS's own sign-in sheet (`ASWebAuthenticationSession`) for the phone app's sign-in with GitHub (mobile D8). The
//! one command, `plugin:auth-session|start` with `{ url }`, is answered by the Swift side (`ios/`): it opens `url` in the
//! sheet, sharing Safari's cookies, and resolves `{ url }` with the address GitHub sent the sheet back to
//! (`https://githq.dev/auth/phone/callback?…`, caught by the sheet itself), or rejects with the code `cancelled` (the
//! user cancelled iOS's alert or the sheet) or `failed`. The address is the app's to check: its `state`, its `code`.
//! Built for the iPhone only (`Cargo.toml` of the app).

use tauri::plugin::{Builder, TauriPlugin};
use tauri::Runtime;

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_auth_session);

/// The plugin, to add to the app's builder.
pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("auth-session")
        .setup(|_app, _api| {
            #[cfg(target_os = "ios")]
            _api.register_ios_plugin(init_plugin_auth_session)?;
            Ok(())
        })
        .build()
}
