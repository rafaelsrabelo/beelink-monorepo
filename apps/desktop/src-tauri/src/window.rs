//! The one window: the site's manager, kept alive behind the tray when it is closed.

use tauri::{webview::NewWindowResponse, AppHandle, Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_opener::OpenerExt;

use crate::{address, bridge, settings::Kept};

pub const MAIN: &str = "main";

/// The browser's switches. Passing any drops the ones Tauri passes by itself, so its three disabled
/// features are repeated here. The rest is what the bell needs: sound with no tap on the page
/// first, and timers that keep their pace in a window that is minimized, covered or hidden.
const BROWSER_ARGS: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,IntensiveWakeUpThrottling,CalculateNativeWinOcclusion \
     --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows";

/// The browser's own agent and the app's name after it, by which the site's server opens the manager
/// and not the panel. The version of the browser is a whole one, as every Edge has said since 2022.
fn agent() -> String {
    let browser = tauri::webview_version().unwrap_or_default();
    let major = browser.split('.').next().filter(|major| !major.is_empty()).unwrap_or("140");
    format!("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{major}.0.0.0 Safari/537.36 Edg/{major}.0.0.0 BeelinkGestor/{}", env!("CARGO_PKG_VERSION"))
}

pub fn open(app: &AppHandle) -> tauri::Result<()> {
    let version = app.package_info().version.to_string();
    let start = address::start_of(app.state::<Kept>().get().shop.as_deref());
    let (outside, beside) = (app.clone(), app.clone());

    let window = WebviewWindowBuilder::new(app, MAIN, WebviewUrl::App("index.html".into()))
        .title("Gestor bee-link")
        .inner_size(1280.0, 800.0)
        .min_inner_size(420.0, 560.0)
        .maximized(true)
        .additional_browser_args(BROWSER_ARGS)
        .user_agent(&agent())
        .initialization_script(bridge::script(&start, &version))
        .on_navigation(move |url| {
            let inside = address::stays_inside(url);
            if !inside {
                open_outside(&outside, url);
            }
            inside
        })
        // A page of the panel opens in a window of its own, signed in as this one, and the manager
        // stays where it is, ringing. WhatsApp and the rest go to the person's browser.
        .on_new_window(move |url, _features| {
            if address::stays_inside(&url) {
                return NewWindowResponse::Allow;
            }
            open_outside(&beside, &url);
            NewWindowResponse::Deny
        })
        .build()?;

    // Closing puts it away: an app that quit would let the next order by in silence.
    let kept = window.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            let _ = kept.hide();
        }
    });
    Ok(())
}

fn open_outside(app: &AppHandle, url: &tauri::Url) {
    if address::opens_outside(url) {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
}

pub fn bring_to_front(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN) else { return };
    let _ = window.show();
    if window.is_minimized().unwrap_or(false) {
        let _ = window.unminimize();
    }
    let _ = window.set_focus();
}

/// Starts over from the shell, which is the way out of a page that failed to load.
pub fn reload(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN) else { return };
    if let Ok(shell) = "http://tauri.localhost/index.html".parse() {
        let _ = window.navigate(shell);
    }
    bring_to_front(app);
}
