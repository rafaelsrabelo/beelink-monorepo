//! Updates itself. The download is checked against the public key in `tauri.conf.json`, and goes in
//! only when nobody would notice: no order waiting and nobody using the window.

use std::{sync::atomic::Ordering, time::Duration};

use tauri::{AppHandle, Manager};
use tauri_plugin_updater::UpdaterExt;
use tokio::time::sleep;

use crate::{bridge::Waiting, window};

const AFTER_OPENING: Duration = Duration::from_secs(20);
const BETWEEN_CHECKS: Duration = Duration::from_secs(3 * 60 * 60);
const BETWEEN_LOOKS: Duration = Duration::from_secs(30);

pub async fn watch(app: AppHandle) {
    sleep(AFTER_OPENING).await;
    loop {
        // No internet, no release yet, a signature that does not match: the version installed goes on.
        if let Err(error) = once(&app).await {
            eprintln!("not updated: {error}");
        }
        sleep(BETWEEN_CHECKS).await;
    }
}

async fn once(app: &AppHandle) -> tauri_plugin_updater::Result<()> {
    let Some(update) = app.updater()?.check().await? else { return Ok(()) };
    let bytes = update.download(|_, _| {}, || {}).await?;
    while !is_quiet(app) {
        sleep(BETWEEN_LOOKS).await;
    }
    // On Windows the installer closes this app and opens the new one.
    update.install(bytes)
}

fn is_quiet(app: &AppHandle) -> bool {
    let in_use = app.get_webview_window(window::MAIN).is_some_and(|window| window.is_focused().unwrap_or(false));
    app.state::<Waiting>().0.load(Ordering::Relaxed) == 0 && !in_use
}
