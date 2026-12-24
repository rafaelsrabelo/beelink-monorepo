//! The Windows notification of an order. Written on the toast itself and not through Tauri's
//! notification plugin: on Windows that one tells nobody which notification was pressed.

use tauri::AppHandle;

use crate::bridge::FreshOrder;

#[cfg(windows)]
pub fn order(app: &AppHandle, order: &FreshOrder) {
    use crate::{bridge, window};
    use tauri_winrt_notification::{Duration, Toast};

    // Windows shows a toast only of an app it knows, and it knows this one by the installer's shortcut.
    let known = if cfg!(debug_assertions) { Toast::POWERSHELL_APP_ID } else { app.config().identifier.as_str() };
    let (app, number) = (app.clone(), order.number);
    let mut toast = Toast::new(known).title(&order.title).text1(&order.text).duration(Duration::Long).sound(None);
    if let Some(accept) = &order.accept {
        toast = toast.add_button(accept, "accept");
    }
    let shown = toast
        .add_button(&order.open, "open")
        .on_activated(move |action| {
            if action.as_deref() == Some("accept") {
                bridge::tell(&app, "accept", number);
            } else {
                window::bring_to_front(&app);
                bridge::tell(&app, "open", number);
            }
            Ok(())
        })
        .show();
    if let Err(error) = shown {
        eprintln!("notification not shown: {error}");
    }
}

#[cfg(not(windows))]
pub fn order(_app: &AppHandle, _order: &FreshOrder) {}
