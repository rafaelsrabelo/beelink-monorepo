/**
 * The site's half of the bridge to the Windows app (apps/desktop, `src/bridge.rs` is the other).
 * An installed app may be older than this page: what is reported only ever gains fields.
 */

/** An order the app tells of, in the words the toast shows. */
export interface DesktopFreshOrder {
  number: number
  title: string
  text: string
  /** The label of the button that accepts it; null for an order already accepted. */
  accept: string | null
  open: string
}

export interface DesktopReport {
  shop: string
  /** How many orders wait to be accepted. */
  waiting: number
  fresh: DesktopFreshOrder[]
}

export interface DesktopApp {
  version: string
  report: (report: DesktopReport) => Promise<unknown>
}

/** What was pressed on a toast, as the app dispatches it on the window. */
export interface DesktopPress {
  action: "open" | "accept"
  number: number
}

declare global {
  interface Window {
    beelinkDesktop?: DesktopApp
  }
  interface WindowEventMap {
    "beelink-desktop": CustomEvent<DesktopPress>
  }
}

/** The app this page runs in; null in a browser. */
export function desktopApp(): DesktopApp | null {
  return typeof window === "undefined" ? null : (window.beelinkDesktop ?? null)
}

/** Whether a request comes from the app, by the name it adds to the browser's agent. */
export function isDesktopAgent(userAgent: string | null): boolean {
  return userAgent?.includes("BeelinkGestor/") ?? false
}
