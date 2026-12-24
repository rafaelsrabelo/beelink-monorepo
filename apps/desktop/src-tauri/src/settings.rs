//! What the app remembers between two openings: a small file beside its other data.

use std::{fs, path::PathBuf, sync::Mutex};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    /// The shop whose manager was open last.
    pub shop: Option<String>,
    /// A new order brings the window to the front.
    pub to_front: bool,
    /// "Open with Windows" was turned on once, at the first opening; from then on it is the person's.
    pub autostart_set: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self { shop: None, to_front: true, autostart_set: false }
    }
}

pub struct Kept(Mutex<Settings>);

fn file_of(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|dir| dir.join("settings.json"))
}

impl Kept {
    /// A file that is missing or cannot be read is a first opening, never an app that does not open.
    pub fn read(app: &AppHandle) -> Self {
        let kept = file_of(app).and_then(|file| fs::read(file).ok()).and_then(|bytes| serde_json::from_slice(&bytes).ok());
        Self(Mutex::new(kept.unwrap_or_default()))
    }

    pub fn get(&self) -> Settings {
        self.0.lock().unwrap().clone()
    }

    pub fn change(&self, app: &AppHandle, change: impl FnOnce(&mut Settings)) {
        let mut settings = self.0.lock().unwrap();
        change(&mut settings);
        let Some(file) = file_of(app) else { return };
        let written = file.parent().map_or(Ok(()), fs::create_dir_all).and_then(|()| fs::write(&file, serde_json::to_vec(&*settings).unwrap_or_default()));
        if let Err(error) = written {
            eprintln!("settings not kept: {error}");
        }
    }
}
