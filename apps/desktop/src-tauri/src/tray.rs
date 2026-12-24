//! The icon beside the clock: how many orders wait, the app's few settings, and the only way to quit.

use tauri::{
    image::Image,
    include_image,
    menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager,
};
use tauri_plugin_autostart::ManagerExt;

use crate::{settings::Kept, window};

const ID: &str = "tray";
const NAME: &str = "Gestor bee-link";
const QUIET: Image<'_> = include_image!("icons/tray.png");
const WAITING: Image<'_> = include_image!("icons/tray-waiting.png");
const DOT: Image<'_> = include_image!("icons/dot.png");

pub fn build(app: &AppHandle) -> tauri::Result<()> {
    let with_windows = app.autolaunch().is_enabled().unwrap_or(false);
    let to_front = app.state::<Kept>().get().to_front;

    let open = MenuItem::with_id(app, "open", "Abrir o gestor", true, None::<&str>)?;
    let autostart = CheckMenuItem::with_id(app, "autostart", "Abrir com o Windows", true, with_windows, None::<&str>)?;
    let front = CheckMenuItem::with_id(app, "front", "Trazer para a frente no pedido novo", true, to_front, None::<&str>)?;
    let reload = MenuItem::with_id(app, "reload", "Recarregar", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Sair (para de avisar pedidos)", true, None::<&str>)?;
    let line = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&open, &line, &autostart, &front, &reload, &line, &quit])?;

    TrayIconBuilder::with_id(ID)
        .icon(QUIET)
        .tooltip(NAME)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "open" => window::bring_to_front(app),
            "autostart" => {
                let wanted = autostart.is_checked().unwrap_or(false);
                let launch = app.autolaunch();
                let _ = if wanted { launch.enable() } else { launch.disable() };
                // The tick says what Windows holds, not what was asked for.
                let _ = autostart.set_checked(launch.is_enabled().unwrap_or(!wanted));
            }
            "front" => {
                let wanted = front.is_checked().unwrap_or(true);
                app.state::<Kept>().change(app, |settings| settings.to_front = wanted);
            }
            "reload" => window::reload(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                window::bring_to_front(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

pub fn show_waiting(app: &AppHandle, waiting: u32) {
    let words = match waiting {
        0 => NAME.to_string(),
        1 => format!("{NAME} · 1 pedido esperando"),
        many => format!("{NAME} · {many} pedidos esperando"),
    };
    if let Some(tray) = app.tray_by_id(ID) {
        let _ = tray.set_tooltip(Some(words));
        let _ = tray.set_icon(Some(if waiting > 0 { WAITING } else { QUIET }));
    }
    #[cfg(windows)]
    if let Some(window) = app.get_webview_window(window::MAIN) {
        let _ = window.set_overlay_icon((waiting > 0).then_some(DOT));
    }
    #[cfg(not(windows))]
    let _ = DOT;
}
