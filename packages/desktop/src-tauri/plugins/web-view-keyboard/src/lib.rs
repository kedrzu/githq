//! The iPhone app's web view as a phone app's screen (mobile D54), set by the Swift side (`ios/`) as the web view loads:
//! no bar of ∧ ∨ ✓ over the on-screen keyboard (iOS's input accessory view, which a web page cannot hide), and no
//! scrolling or rubber-banding of the page as a whole — the app's shell is fixed and scrolls inside its own containers,
//! so with the keyboard up the page can't be dragged until the command menu's field hides behind it. No commands.
//! Built for the iPhone only (`Cargo.toml` of the app).

use tauri::plugin::{Builder, TauriPlugin};
use tauri::Runtime;

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_web_view_keyboard);

/// The plugin, to add to the app's builder.
pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("web-view-keyboard")
        .setup(|_app, _api| {
            #[cfg(target_os = "ios")]
            _api.register_ios_plugin(init_plugin_web_view_keyboard)?;
            Ok(())
        })
        .build()
}
