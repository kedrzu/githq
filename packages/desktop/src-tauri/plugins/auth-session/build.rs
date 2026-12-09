/// The plugin's commands, all of them answered by its Swift side (`ios/`), which this step builds and links for iOS.
/// Each gets an `allow-<command>` permission, which `capabilities/mobile.json` grants the phone's window.
const COMMANDS: &[&str] = &["start"];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).ios_path("ios").build();
}
