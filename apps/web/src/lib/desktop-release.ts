/**
 * Where the Windows app is published (.github/workflows/desktop-release.yml). The installed apps
 * and the panel know only `/api/desktop/…`, so the files can move with a change here alone.
 */
const RELEASE = "https://github.com/rafaelsrabelo/beelink-monorepo/releases/download/gestor-windows"

export const DESKTOP_INSTALLER_URL = `${RELEASE}/gestor-bee-link.exe`
export const DESKTOP_LATEST_URL = `${RELEASE}/latest.json`

/** The panel's link to the installer. */
export const DESKTOP_DOWNLOAD_HREF = "/api/desktop/download"
