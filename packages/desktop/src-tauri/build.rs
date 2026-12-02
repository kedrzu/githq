/// The OAuth App client IDs, shared with the TypeScript side (`getOAuthClientId`).
const CLIENT_IDS: &str = "../../github/src/oauthClientIds.json";

/// Compiles in what depends on the environment `GITHQ_ENV` names, `dev` by default: its OAuth App's client ID
/// (`device_flow.rs`) and the credential store account its token is kept under (`credentials.rs`).
fn set_environment() {
    println!("cargo:rerun-if-env-changed=GITHQ_ENV");
    println!("cargo:rerun-if-changed={CLIENT_IDS}");

    let env = std::env::var("GITHQ_ENV").unwrap_or_else(|_| "dev".to_owned());
    let file = std::fs::read_to_string(CLIENT_IDS).expect("the OAuth client IDs cannot be read");
    let ids: serde_json::Value =
        serde_json::from_str(&file).expect("the OAuth client IDs are not JSON");
    let id = ids[env.as_str()]
        .as_str()
        .unwrap_or_else(|| panic!("GITHQ_ENV={env} names no OAuth App"));

    println!("cargo:rustc-env=GITHQ_GITHUB_CLIENT_ID={id}");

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

    // The app's own commands. Listing them makes Tauri check them against the capabilities, so a window can only call
    // the ones `capabilities/default.json` allows (`allow-<command>`).
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "token_load",
            "token_save",
            "token_delete",
            "link_take",
            "device_start",
            "device_finish",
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
