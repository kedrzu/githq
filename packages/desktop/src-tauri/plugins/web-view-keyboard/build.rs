/// No commands: the plugin's Swift side (`ios/`), which this step builds and links for iOS, acts on the web view as it
/// loads.
const COMMANDS: &[&str] = &[];

fn main() {
    tauri_plugin::Builder::new(COMMANDS).ios_path("ios").build();
}
