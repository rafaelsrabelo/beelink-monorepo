//! Keeps the computer from going to sleep while the manager is open: asleep, it hears no order.
//! The screen may still turn off.

use tauri::AppHandle;

#[cfg(windows)]
pub fn keep_awake(app: &AppHandle) {
    use windows_sys::Win32::System::Power::{SetThreadExecutionState, ES_CONTINUOUS, ES_SYSTEM_REQUIRED};

    // Windows ties the request to the thread that made it, so it is the one that lives as long as the app.
    let _ = app.run_on_main_thread(|| {
        // SAFETY: takes flags and no pointer; Windows drops the request when the thread ends.
        unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED) };
    });
}

#[cfg(not(windows))]
pub fn keep_awake(_app: &AppHandle) {}
