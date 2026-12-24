"use client"

// React
import { useEffect, type ReactNode } from "react"

// Next
import { usePathname, useRouter } from "next/navigation"

// UI
import { GestorFrame } from "@harness-monorepo/ui/blocks/gestor/gestor-frame"
import { GestorStart } from "@harness-monorepo/ui/blocks/gestor/gestor-start"
import type { GestorNavKey } from "@harness-monorepo/ui/blocks/gestor/gestor-frame"
import { format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import { AppLink } from "@/components/app-link"
import { OpeningStatusLive } from "@/components/opening/opening-status-live"
import { PageLockGate } from "@/components/billing/page-lock-gate"
import { gestorAppHrefOf, gestorConversationsHrefOf, gestorCouponsHrefOf, gestorHrefOf, gestorProductsHrefOf, gestorSettingsHrefOf, WAITING_EVERY_MS } from "@/lib/gestor-board"
import { useOrders } from "@/services/orders/order-hooks"
import { usePanelCounts } from "@/services/panel/panel-counts-hooks"
import { useStore } from "@/services/stores/store-hooks"
import { useGestor } from "@/stores/gestor"
import { GestorRealtime } from "./gestor-realtime"
import { useDesktopApp, useDesktopOrders, usePlainBrowser } from "./use-desktop-app"
import { useAutoAcceptedNews } from "./use-auto-accepted-news"
import { useGestorBell } from "./use-gestor-bell"
import { useWakeLock } from "./use-wake-lock"

/** The most a page holds: an order paid long after it was placed is far down the list, and still has to ring. */
const ALL_READ = 100

export interface GestorShellProps {
  slug: string
  locale: string
  messages: UiMessages
  children: ReactNode
}

function placeOf(pathname: string): GestorNavKey | null {
  if (pathname.endsWith("/gestor/app")) return null
  if (pathname.endsWith("/gestor/produtos")) return "products"
  if (pathname.endsWith("/gestor/cupons")) return "coupons"
  if (pathname.endsWith("/gestor/conversas")) return "conversations"
  if (pathname.endsWith("/gestor/configuracoes")) return "settings"
  return "orders"
}

/**
 * The manager around its screens (plan 2026-11-10--modo-gestor): the frame, the channel, and
 * the bell — here and not on the board, so it rings on every one of them. It
 * rings while any order waits to be accepted, and a few times for one the shop accepted by itself,
 * once the opening tap gave it the browser's leave, and that same tap keeps the screen on.
 */
export function GestorShell({ slug, locale, messages, children }: GestorShellProps) {
  const pathname = usePathname()
  const router = useRouter()
  const store = useStore(slug)
  const desktop = useDesktopApp()
  const inBrowser = usePlainBrowser()
  const counts = usePanelCounts(slug)
  const received = useOrders(slug, { status: "RECEIVED", pageSize: desktop ? ALL_READ : 1 }, { refetchInterval: WAITING_EVERY_MS })
  const accepted = useOrders(slug, { status: "ACCEPTED", pageSize: ALL_READ }, { refetchInterval: WAITING_EVERY_MS })
  const news = useAutoAcceptedNews(accepted.data?.orders)
  const { started, soundOn, start, setSound } = useGestor()
  const waiting = received.data?.total ?? 0
  const bell = useGestorBell(started && soundOn && (waiting > 0 || news))
  useWakeLock(started)
  useDesktopOrders(desktop, { slug, locale, messages, received: received.data, accepted: accepted.data })

  // The Windows app plays sound with no tap, so it opens straight on the orders.
  const { unlock } = bell
  useEffect(() => {
    if (!desktop || started) return
    void unlock()
    start()
  }, [desktop, started, unlock, start])

  // A tab behind another still says an order waits.
  useEffect(() => {
    if (waiting === 0) return
    const before = document.title
    document.title = format(messages.gestor.titleRinging, { count: String(waiting) })
    return () => {
      document.title = before
    }
  }, [waiting, messages.gestor.titleRinging])

  const today = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" }).format(new Date())

  return (
    <GestorFrame
      shopName={store.data?.name ?? ""}
      // The square one first: a logo is often a wide word, unreadable in the tile.
      shopIconUrl={store.data?.faviconUrl ?? store.data?.logoUrl ?? null}
      today={today}
      status={<OpeningStatusLive slug={slug} className="lg:w-104 lg:bg-transparent lg:p-0" onHours={() => router.push(gestorSettingsHrefOf(slug) as Parameters<typeof router.push>[0])} locale={locale} messages={messages} />}
      nav={[
        { key: "orders", href: gestorHrefOf(slug), count: waiting },
        { key: "products", href: gestorProductsHrefOf(slug) },
        { key: "coupons", href: gestorCouponsHrefOf(slug) },
        { key: "conversations", href: gestorConversationsHrefOf(slug), count: counts.data?.unreadConversations ?? 0 },
        { key: "settings", href: gestorSettingsHrefOf(slug) },
      ]}
      current={placeOf(pathname)}
      backHref={`/admin/${slug}`}
      appHref={desktop ? null : gestorAppHrefOf(slug)}
      soundOn={soundOn}
      onSoundChange={(on) => {
        setSound(on)
        if (on) bell.unlock()
      }}
      onTestSound={bell.test}
      linkComponent={AppLink}
      messages={messages}
    >
      <PageLockGate realtime={<GestorRealtime slug={slug} />} locale={locale} messages={messages}>
        {children}
      </PageLockGate>
      {inBrowser ? (
        <GestorStart
          open={!started}
          onStart={() => {
            bell.unlock()
            start()
          }}
          messages={messages}
        />
      ) : null}
    </GestorFrame>
  )
}
