//! The githq app's native side: the app's desktop build (`bun --cwd packages/app build:desktop`) in one native window
//! on the desktop, its mobile build (`build:mobile`) on the iPhone. The phone gets the commands the two share; the
//! updater, deep links, the loopback sign-in and the window's tricks are the desktop's alone (`#[cfg(desktop)]`).

mod attachments;
mod credentials;
#[cfg(desktop)]
mod deep_link;
mod device_flow;
mod external;
mod job_logs;
#[cfg(desktop)]
mod loopback;
#[cfg(target_os = "macos")]
mod menu;
#[cfg(desktop)]
mod updater;

use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Url, WebviewUrl, WebviewWindowBuilder};
#[cfg(target_os = "macos")]
use tauri::{Webview, WebviewWindow, WindowEvent};
#[cfg(desktop)]
use tauri_plugin_deep_link::DeepLinkExt;

use attachments::Uploads;
use credentials::Credentials;
#[cfg(desktop)]
use deep_link::PendingLink;
use device_flow::DeviceFlow;
use job_logs::JobLogs;
#[cfg(desktop)]
use loopback::Loopback;

/// The event telling the page a trackpad scroll's phases (`report_scroll_phases`).
#[cfg(target_os = "macos")]
const SCROLL_PHASE_EVENT: &str = "scroll-phase";

/// Starts the app and blocks until it quits.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // On a Mac, ⌘W tells how to quit instead of closing the one window, which would quit (`menu.rs`).
    #[cfg(target_os = "macos")]
    let builder = builder.menu(menu::build).on_menu_event(menu::on_event);

    #[cfg(desktop)]
    let builder = builder
        // First, so that a second launch hands its link to this one and quits before anything else starts. The link
        // reaches `deep_link::open` through the deep-link plugin (the `deep-link` feature); this brings the window up
        // for a launch with none.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            deep_link::show_window(app);
        }))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(Loopback::default())
        .manage(PendingLink::default());

    // The sign-in sheet's one command is answered by the plugin's Swift side (`plugin:auth-session|start`).
    #[cfg(target_os = "ios")]
    let builder = builder.plugin(tauri_plugin_auth_session::init());
    // The web view without the bar over the keyboard and without scrolling the page as a whole (mobile D54).
    #[cfg(target_os = "ios")]
    let builder = builder.plugin(tauri_plugin_web_view_keyboard::init());

    builder
        // Each one is also listed in `build.rs` and allowed for the window in `capabilities/desktop.json`, and those
        // the phone shares in `capabilities/mobile.json`; the desktop's own are `#[cfg(desktop)]`.
        .invoke_handler(tauri::generate_handler![
            credentials::token_load,
            credentials::token_save,
            credentials::token_delete,
            #[cfg(desktop)]
            deep_link::link_take,
            device_flow::device_start,
            device_flow::device_finish,
            #[cfg(desktop)]
            loopback::loopback_start,
            #[cfg(desktop)]
            loopback::loopback_finish,
            #[cfg(desktop)]
            loopback::loopback_cancel,
            external::open_external,
            job_logs::read_job_log,
            attachments::upload_attachment,
            attachments::cancel_attachment,
            #[cfg(desktop)]
            updater::update_status,
            #[cfg(desktop)]
            updater::update_check,
            #[cfg(desktop)]
            updater::update_set_stream,
            #[cfg(desktop)]
            updater::update_restart,
        ])
        .plugin(tauri_plugin_opener::init())
        .manage(Credentials::os())
        .manage(DeviceFlow::github())
        .manage(JobLogs::github())
        .manage(Uploads::github())
        .setup(|app| {
            // Before the window asks for the token: an uninstall leaves it in the Keychain.
            #[cfg(target_os = "ios")]
            credentials::forget_after_install(app.handle());
            // First, as it sets up the state the window's commands reach for.
            #[cfg(desktop)]
            updater::start(app.handle());
            open_main_window(app.handle())?;
            #[cfg(desktop)]
            open_links(app.handle());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the app failed to start");
}

/// The app's one window. Created here rather than in `tauri.conf.json`, which cannot say where the webview may
/// navigate: it stays on the app, a githq.dev page opens as the app's own on the desktop (`deep_link::open`), and
/// every other address opens in the system browser instead.
fn open_main_window(app: &AppHandle) -> tauri::Result<()> {
    let navigation_app = app.clone();
    let new_window_app = app.clone();

    let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
        // A backstop: the app opens GitHub's pages in the browser itself; a link that still leaves it ends up here.
        .on_navigation(move |url| {
            if is_app_url(&navigation_app, url) {
                return true;
            }
            #[cfg(desktop)]
            if deep_link::is_web_app_url(url) {
                deep_link::open(&navigation_app, url);
                return false;
            }

            // Refused or failed, the webview stays where it is; `external::open` logs a failure.
            let _ = external::open(&navigation_app, url);
            false
        })
        // Also a backstop: WebView2 does not report every `target="_blank"` link here.
        .on_new_window(move |url, _features| {
            #[cfg(desktop)]
            if deep_link::is_web_app_url(&url) {
                deep_link::open(&new_window_app, &url);
                return NewWindowResponse::Deny;
            }

            let _ = external::open(&new_window_app, &url);
            NewWindowResponse::Deny
        });

    // A phone's window is its screen: no size and no title.
    #[cfg(desktop)]
    let window = window
        .title("githq")
        .inner_size(1280.0, 800.0)
        .min_inner_size(900.0, 600.0);

    // On macOS the window controls sit in the sidebar instead of a bar of their own, in the strip the app leaves for
    // them (`shell/windowControls.ts`). With no title bar, the page says what drags the window.
    #[cfg(target_os = "macos")]
    let window = window
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        .traffic_light_position(tauri::LogicalPosition::new(10.0, 20.0));

    #[cfg(target_os = "macos")]
    {
        let window = window.build()?;
        keep_keyboard_on_webview(&window);
        go_back_and_forward_on_swipes(&window);
        report_scroll_phases(&window);
    }
    #[cfg(not(target_os = "macos"))]
    window.build()?;

    Ok(())
}

/// Opens in the app the links it is asked to: those opened while it runs, and the one it was launched with.
#[cfg(desktop)]
fn open_links(app: &AppHandle) {
    let open_app = app.clone();
    app.deep_link().on_open_url(move |event| {
        for url in event.urls() {
            deep_link::open(&open_app, &url);
        }
    });

    match app.deep_link().get_current() {
        Ok(urls) => {
            for url in urls.unwrap_or_default() {
                deep_link::open(app, &url);
            }
        }
        Err(error) => eprintln!("Could not read the link the app was launched with: {error}"),
    }

    // An AppImage is not installed, so nothing has told the system about the scheme; the installers do it for the
    // other bundles.
    #[cfg(target_os = "linux")]
    if let Err(error) = app.deep_link().register_all() {
        eprintln!("Could not register the githq scheme: {error}");
    }
}

/// Gives the keyboard back to the webview whenever the native side may have taken it. Leaving full screen hands it to
/// tao's own view, which wry has already taken out of the window, so the window ends up holding the keyboard: the page
/// gets no key until a click, even after coming back to the window from another Space. Tao queues that change on the
/// main queue before it reports the resize, so queueing this behind it runs it after; run straight away, it loses
/// the race now and then. It only moves the keyboard inside the window and never activates the app.
#[cfg(target_os = "macos")]
fn keep_keyboard_on_webview(window: &WebviewWindow) {
    let webview: Webview = window.as_ref().clone();

    window.on_window_event(move |event| {
        if matches!(event, WindowEvent::Focused(true) | WindowEvent::Resized(_)) {
            let webview = webview.clone();
            dispatch2::DispatchQueue::main().exec_async(move || {
                let _ = webview.set_focus();
            });
        }
    });
}

/// Goes back or forward on macOS's swipe event: what a mouse's back and forward buttons send when their driver turns
/// them into macOS's gesture, as Logi Options+ does. The webview's own back-forward gestures stay off, as they slide a
/// picture of the whole page; the page draws its own for a trackpad's two-finger swipe (`desktop/useHistorySwipe.ts`).
/// The monitor sees only the app's own events and lasts as long as the app.
#[cfg(target_os = "macos")]
fn go_back_and_forward_on_swipes(window: &WebviewWindow) {
    use std::ptr::NonNull;

    use objc2_app_kit::{NSEvent, NSEventMask};

    let window = window.clone();
    let handler = block2::RcBlock::new(move |event: NonNull<NSEvent>| -> *mut NSEvent {
        // As WebKit reads it: a positive delta goes back.
        let delta = unsafe { event.as_ref() }.deltaX();
        let script = if delta > 0.0 {
            Some("history.back()")
        } else if delta < 0.0 {
            Some("history.forward()")
        } else {
            None
        };
        if let Some(script) = script {
            let _ = window.eval(script);
        }

        event.as_ptr()
    });

    // SAFETY: the handler hands back the event it was given, a valid pointer.
    let monitor = unsafe {
        NSEvent::addLocalMonitorForEventsMatchingMask_handler(NSEventMask::Swipe, &handler)
    };
    std::mem::forget(monitor);
}

/// Tells the page when the fingers come down on the trackpad to scroll, lift off, or the system takes the scroll away
/// (the `scroll-phase` event: `began`, `ended`, `cancelled`), which a wheel event does not say: the page's swipe through
/// the history (`desktop/useHistorySwipe.ts`) goes when the fingers lift, not when they rest. The scrolling that
/// coasts on after them is not told, nor a mouse's wheel, which has no phases.
#[cfg(target_os = "macos")]
fn report_scroll_phases(window: &WebviewWindow) {
    use std::ptr::NonNull;

    use objc2_app_kit::{NSEvent, NSEventMask, NSEventPhase};
    use tauri::Emitter;

    let window = window.clone();
    let handler = block2::RcBlock::new(move |event: NonNull<NSEvent>| -> *mut NSEvent {
        let scroll = unsafe { event.as_ref() };
        let phase = scroll.phase();
        let reported = if scroll.momentumPhase() != NSEventPhase::None {
            None
        } else if phase.contains(NSEventPhase::Began) {
            Some("began")
        } else if phase.contains(NSEventPhase::Ended) {
            Some("ended")
        } else if phase.contains(NSEventPhase::Cancelled) {
            Some("cancelled")
        } else {
            None
        };
        if let Some(reported) = reported {
            let _ = window.emit(SCROLL_PHASE_EVENT, reported);
        }

        event.as_ptr()
    });

    // SAFETY: the handler hands back the event it was given, a valid pointer.
    let monitor = unsafe {
        NSEvent::addLocalMonitorForEventsMatchingMask_handler(NSEventMask::ScrollWheel, &handler)
    };
    std::mem::forget(monitor);
}

/// Whether the address is the app's own: the origin Tauri serves the built app from — `tauri://localhost`, or
/// `http://tauri.localhost` on Windows — or, under `tauri dev`, the dev server (`build.devUrl` in `tauri.conf.json`,
/// which `tauri ios dev` points at the computer's address on the network for a phone).
fn is_app_url(app: &AppHandle, url: &Url) -> bool {
    match (url.scheme(), url.host_str()) {
        ("tauri", Some("localhost")) => !cfg!(windows),
        ("http", Some("tauri.localhost")) => cfg!(windows),
        _ => {
            cfg!(dev)
                && app
                    .config()
                    .build
                    .dev_url
                    .as_ref()
                    .is_some_and(|dev_url| dev_url.origin() == url.origin())
        }
    }
}
