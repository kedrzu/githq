/// Compiles in the credential store account the token is kept under (`credentials.rs`), which depends on the
/// environment `GITHQ_ENV` names, `dev` by default. The OAuth App's client ID is not compiled in: the page passes it.
fn set_environment() {
    println!("cargo:rerun-if-env-changed=GITHQ_ENV");

    let env = std::env::var("GITHQ_ENV").unwrap_or_else(|_| "dev".to_owned());

    // Every build has the same app identifier, so without this a dev build would read, replace and delete the
    // release app's token: one Keychain entry for two OAuth Apps.
    let account = if env == "prod" {
        "github-token".to_owned()
    } else {
        format!("github-token-{env}")
    };
    println!("cargo:rustc-env=GITHQ_CREDENTIAL_ACCOUNT={account}");
}

fn main() {
    set_environment();

    // The commit the release workflow builds, compiled in by `updater.rs`; a local build has none.
    println!("cargo:rerun-if-env-changed=GITHQ_COMMIT");

    // The app's own commands, the desktop's and the phone's alike. Listing them makes Tauri check them against the
    // capabilities, so a window can only call the ones its platform's capability allows (`allow-<command>`):
    // `capabilities/desktop.json`, or `capabilities/mobile.json` with the phone's share of them (`lib.rs`).
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "token_load",
            "token_save",
            "token_delete",
            "link_take",
            "device_start",
            "device_finish",
            "loopback_start",
            "loopback_finish",
            "loopback_cancel",
            "open_external",
            "read_job_log",
            "upload_attachment",
            "cancel_attachment",
            "update_status",
            "update_check",
            "update_set_stream",
            "update_restart",
        ]),
    ))
    .expect("the Tauri build step failed");
}
