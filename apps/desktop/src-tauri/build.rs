fn main() {
    // Naming the commands makes each one a permission: the site is granted `allow-report` and nothing else.
    let attributes = tauri_build::Attributes::new().app_manifest(tauri_build::AppManifest::new().commands(&["report"]));
    tauri_build::try_build(attributes).expect("failed to prepare the app");
}
