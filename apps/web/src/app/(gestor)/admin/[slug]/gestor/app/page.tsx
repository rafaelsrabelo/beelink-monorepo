// UI
import { GestorAppDownload } from "@harness-monorepo/ui/blocks/gestor/gestor-app-download"

// App
import { DESKTOP_DOWNLOAD_HREF } from "@/lib/desktop-release"
import { getMessages } from "@/lib/locale"

/** The manager as a Windows app: what it adds to the browser, the installer, and how to get past Windows' warning. */
export default async function GestorAppPage() {
  const { ui } = await getMessages()

  return <GestorAppDownload downloadHref={DESKTOP_DOWNLOAD_HREF} messages={ui} />
}
