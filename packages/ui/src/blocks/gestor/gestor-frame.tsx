// React
import type { ReactNode } from "react"

// Libs
import { ClipboardListIcon, LayoutDashboardIcon, MessageSquareIcon, MonitorDownIcon, PackageIcon, SettingsIcon, TicketPercentIcon, type LucideIcon } from "lucide-react"

// UI
import { Picture } from "@harness-monorepo/ui/components/picture"
import { cn } from "@harness-monorepo/ui/lib/utils"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { AnchorLink, type LinkComponent } from "../auth/auth-link"
import { GestorSound } from "./gestor-sound"
import { GestorSoundHeld } from "./gestor-sound-held"
import type { GestorNavItem, GestorNavKey } from "./gestor-types"

export type { GestorNavItem, GestorNavKey } from "./gestor-types"

const ICONS: Record<GestorNavKey, LucideIcon> = { orders: ClipboardListIcon, coupons: TicketPercentIcon, conversations: MessageSquareIcon, settings: SettingsIcon, products: PackageIcon }

const BAR_LINK = "hover:bg-nav-hover focus-visible:ring-ring flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2.5 text-sm outline-none focus-visible:ring-2"

export interface GestorFrameProps {
  shopName: string
  /** The shop's icon, or its logo; null draws its initials. */
  shopIconUrl?: string | null
  /** "terça-feira, 10 de novembro", as the screen writes today. */
  today: string
  /** Whether the shop takes orders now, and its switch: on every place of the manager. */
  status?: ReactNode
  nav: readonly GestorNavItem[]
  /** The place on screen; null on a page of the manager's that is none of them. */
  current: GestorNavKey | null
  /** The full panel, which the manager leaves out. */
  backHref: string
  /** Where the Windows app is offered; null inside it. Drawn on a wide screen alone: a phone has no use for it. */
  appHref?: string | null
  soundOn: boolean
  /** The browser keeps the bell silent until a tap. */
  soundHeld?: boolean
  onSoundChange: (on: boolean) => void
  onTestSound: () => void
  children: ReactNode
  linkComponent?: LinkComponent
  messages?: UiMessages
}

/** The shop's initials, for its tile: "Dindin da Leia" is "DL" — a "da" or "de" is no word of its name. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter((word) => word.length > 2)
  const letters = words.length > 1 ? `${words[0]![0]}${words[words.length - 1]![0]}` : name.trim().slice(0, 2)
  return letters.toLocaleUpperCase()
}

/**
 * The manager's own frame (plan 2026-12-24--gestor-novo-visual): the shop, whether it is open and the
 * bell along the top; the places a rail of icons beside the screen, or a bar under it on a phone. On
 * a wide screen the frame is as tall as the window and only the place scrolls. The panel's menu is
 * left out on purpose: the manager is the counter, not the back office.
 */
export function GestorFrame({ shopName, shopIconUrl = null, today, status, nav, current, backHref, appHref = null, soundOn, soundHeld = false, onSoundChange, onTestSound, children, linkComponent: Link = AnchorLink, messages = defaultMessages }: GestorFrameProps) {
  const text = messages.gestor

  const initials = (
    <span aria-hidden="true" className="bg-header text-header-foreground flex size-11 shrink-0 items-center justify-center rounded-full text-base font-bold">
      {initialsOf(shopName)}
    </span>
  )

  return (
    <div className="bg-shell text-shell-text flex min-h-svh flex-col lg:h-svh lg:overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 lg:min-h-16 lg:flex-nowrap lg:py-2">
        <div className="flex min-w-0 flex-1 items-center gap-3 lg:max-w-64">
          {shopIconUrl ? (
            <Picture fallback={initials} src={shopIconUrl} alt="" className="bg-shell-surface size-11 shrink-0 rounded-full object-contain" />
          ) : (
            initials
          )}
          <span className="flex min-w-0 flex-col">
            <span className="text-foreground truncate font-semibold">{shopName}</span>
            <span className="text-shell-muted truncate text-xs first-letter:uppercase">{today}</span>
          </span>
        </div>

        {status ? <div className="order-last w-full lg:order-none lg:w-auto">{status}</div> : null}

        <div className="flex items-center gap-1 lg:ml-auto">
          {appHref ? (
            <Link href={appHref} aria-label={text.desktop.link} title={text.desktop.link} className={cn(BAR_LINK, "hidden lg:flex")}>
              <MonitorDownIcon aria-hidden="true" className="size-5" />
              <span className="hidden xl:inline">{text.desktop.link}</span>
            </Link>
          ) : null}
          <GestorSound on={soundOn} held={soundHeld} onChange={onSoundChange} onTest={onTestSound} messages={messages} />
          <Link href={backHref} aria-label={text.backToPanel} title={text.backToPanel} className={BAR_LINK}>
            <LayoutDashboardIcon aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </header>
      {/* Always there, so a reader hears the warning when it comes. */}
      <div role="alert">{soundOn && soundHeld ? <GestorSoundHeld messages={messages} /> : null}</div>

      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <nav
          aria-label={text.navLabel}
          className="bg-shell border-shell-border fixed inset-x-0 bottom-0 z-40 flex border-t px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:static lg:w-24 lg:shrink-0 lg:flex-col lg:gap-1 lg:overflow-y-auto lg:border-0 lg:px-1.5 lg:py-1"
        >
          {nav.map((item) => {
            const Icon = ICONS[item.key]
            const active = item.key === current
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-visible:ring-ring relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10px] tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-inset lg:flex-none lg:text-[11px] lg:tracking-normal",
                  active ? "bg-nav-active text-nav-active-foreground font-medium" : "hover:bg-nav-hover",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span className="max-w-full truncate">{text.nav[item.key]}</span>{" "}
                {item.count ? <span className="bg-primary text-header absolute top-1 left-1/2 ml-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums">{item.count}</span> : null}
              </Link>
            )
          })}
        </nav>

        {/* --frame-bottom is where a save bar sticks: over the phone's bar of places, and past this padding on a wide screen. */}
        <main className="bg-shell-content [--frame-bottom:calc(4.25rem+env(safe-area-inset-bottom))] lg:[--frame-bottom:-1.25rem] flex min-w-0 flex-1 flex-col gap-5 rounded-t-3xl px-4 pt-5 pb-24 lg:rounded-tr-none lg:overflow-y-auto lg:p-5">{children}</main>
      </div>
    </div>
  )
}
