// A release build opens no console window behind the app.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod address;
mod bridge;
mod notify;
mod power;
mod settings;
mod tray;
mod update;
mod window;

use tauri::{ipc::CapabilityBuilder, Manager};
use tauri_plugin_autostart::ManagerExt;

fn main() {
    tauri::Builder::default()
        // First, so a second opening only brings the first one to the front: two apps would ring twice.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| window::bring_to_front(app)))
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(bridge::Waiting::default())
        .invoke_handler(tauri::generate_handler![bridge::report])
        .setup(|app| {
            let handle = app.handle().clone();
            app.manage(settings::Kept::read(&handle));

            // All the site may ask of this computer: one command, from one origin, in one window.
            app.add_capability(CapabilityBuilder::new("site").local(false).remote(format!("{}/*", address::ORIGIN)).window(window::MAIN).permission("allow-report"))?;

            let kept = app.state::<settings::Kept>();
            if !cfg!(debug_assertions) && !kept.get().autostart_set {
                let _ = app.autolaunch().enable();
                kept.change(&handle, |settings| settings.autostart_set = true);
            }

            tray::build(&handle)?;
            window::open(&handle)?;
            if !cfg!(debug_assertions) {
                tauri::async_runtime::spawn(update::watch(handle));
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the app could not start");
}
