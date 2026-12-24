//! What the site tells the app, and what the app tells the site. The other half is
//! `apps/web/src/lib/desktop-app.ts`; the two change together.

use std::sync::atomic::{AtomicU32, Ordering};

use serde::Deserialize;
use tauri::{AppHandle, Manager, UserAttentionType, WebviewWindow};

use crate::{address, notify, power, settings::Kept, tray, window};

/// How many orders wait to be accepted, as the site last said.
#[derive(Default)]
pub struct Waiting(pub AtomicU32);

/// An order nobody was told about yet, in the site's own words.
#[derive(Deserialize)]
pub struct FreshOrder {
    pub number: u32,
    pub title: String,
    pub text: String,
    /// The label of the button that accepts it; none for an order the shop accepted by itself.
    pub accept: Option<String>,
    pub open: String,
}

#[derive(Deserialize)]
pub struct Report {
    shop: String,
    waiting: u32,
    fresh: Vec<FreshOrder>,
}

/// More toasts than this at once say nothing: the board is where they are read.
const TOASTS_AT_ONCE: usize = 3;

#[tauri::command]
pub fn report(app: AppHandle, webview: WebviewWindow, report: Report) {
    let kept = app.state::<Kept>();
    if address::is_slug(&report.shop) && kept.get().shop.as_deref() != Some(&report.shop) {
        kept.change(&app, |settings| settings.shop = Some(report.shop.clone()));
    }

    app.state::<Waiting>().0.store(report.waiting, Ordering::Relaxed);
    tray::show_waiting(&app, report.waiting);
    power::keep_awake(&app);

    if report.fresh.is_empty() {
        return;
    }
    for order in report.fresh.iter().take(TOASTS_AT_ONCE) {
        notify::order(&app, order);
    }
    if kept.get().to_front {
        window::bring_to_front(&app);
    }
    // Windows may refuse to give the front to an app nobody is using; the taskbar flashes either way.
    let _ = webview.request_user_attention(Some(UserAttentionType::Critical));
}

/// Hands the site what was pressed on a toast: `open` or `accept`, and the order's number.
pub fn tell(app: &AppHandle, action: &'static str, number: u32) {
    let Some(webview) = app.get_webview_window(window::MAIN) else { return };
    let detail = serde_json::json!({ "action": action, "number": number });
    let _ = webview.eval(format!("window.dispatchEvent(new CustomEvent('beelink-desktop', {{ detail: {detail} }}))"));
}

/// The bridge as the site sees it: a version and one function, whatever the app is built with.
pub fn script(start: &str, version: &str) -> String {
    let (start, version) = (serde_json::json!(start), serde_json::json!(version));
    format!(
        "if (window === window.top) window.beelinkDesktop = Object.freeze({{ version: {version}, start: {start}, report: (report) => window.__TAURI_INTERNALS__.invoke('report', {{ report }}) }});"
    )
}
