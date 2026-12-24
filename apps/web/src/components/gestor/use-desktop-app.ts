"use client"

// React
import { useEffect, useRef, useSyncExternalStore } from "react"

// Next
import { useRouter } from "next/navigation"

// Libs
import { focusManager } from "@tanstack/react-query"

// Types
import type { OrderPage } from "@harness-monorepo/contracts"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import { desktopApp, type DesktopApp, type DesktopPress } from "@/lib/desktop-app"
import { gestorHrefOf, gestorOrderHrefOf } from "@/lib/gestor-board"
import { desktopOrderOf, freshOrdersOf } from "@/lib/gestor-fresh"
import { useMoveOrder } from "@/services/orders/order-hooks"

const never = () => () => undefined

/** The Windows app the manager runs in; null in a browser, and on the server, which cannot know. */
export function useDesktopApp(): DesktopApp | null {
  return useSyncExternalStore(never, desktopApp, () => null)
}

/**
 * Whether the manager runs in a plain browser: false in the Windows app, and until the page is live,
 * since the server cannot know. A dialog drawn open before that and closed at once in the app never
 * finishes leaving, and stays over the whole screen.
 */
export function usePlainBrowser(): boolean {
  return useSyncExternalStore(never, () => desktopApp() === null, () => false)
}

export interface DesktopOrders {
  slug: string
  locale: string
  messages: UiMessages
  received: OrderPage | undefined
  accepted: OrderPage | undefined
}

/**
 * The manager inside the Windows app (plan 2026-12-24--app-windows-do-gestor): tells it how many
 * orders wait and which are new, does what is pressed on a notification, and keeps the manager in
 * its window. In a browser, nothing.
 */
export function useDesktopOrders(app: DesktopApp | null, { slug, locale, messages, received, accepted }: DesktopOrders): void {
  const router = useRouter()
  const { mutate: move } = useMoveOrder(slug)
  const known = useRef<Set<number> | null>(null)
  const told = useRef<number | null>(null)

  useEffect(() => {
    if (!app || !received || !accepted) return
    const fresh = freshOrdersOf(known.current, received.orders, accepted.orders)
    known.current = new Set([...(known.current ?? []), ...[...received.orders, ...accepted.orders].map((order) => order.number)])
    if (!fresh.length && told.current === received.total) return
    told.current = received.total
    const now = new Date()
    void app.report({ shop: slug, waiting: received.total, fresh: fresh.map((order) => desktopOrderOf(order, { slug, locale, messages, now })) })
  }, [app, slug, locale, messages, received, accepted])

  // Out of the manager nobody counts any more: a number left on the tray would never change.
  useEffect(() => {
    if (!app) return
    return () => {
      told.current = null
      void app.report({ shop: slug, waiting: 0, fresh: [] })
    }
  }, [app, slug])

  useEffect(() => {
    if (!app) return
    const open = (number: number) => router.push(gestorOrderHrefOf(slug, number) as Parameters<typeof router.push>[0])
    const onPress = ({ detail }: CustomEvent<DesktopPress>) => {
      if (detail.action === "open") open(detail.number)
      // A refusal has no toast to be said in: the order opens, as it stands.
      else move({ number: detail.number, status: "ACCEPTED" }, { onError: () => open(detail.number) })
    }
    window.addEventListener("beelink-desktop", onPress)
    return () => window.removeEventListener("beelink-desktop", onPress)
  }, [app, slug, router, move])

  // The queries stop asking on a page they take for unwatched, and this one works behind the tray.
  useEffect(() => {
    if (!app) return
    focusManager.setFocused(true)
    return () => focusManager.setFocused(undefined)
  }, [app])

  // A link to the panel would take the manager, and its bell, off the only window: it opens beside it.
  useEffect(() => {
    if (!app) return
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.origin !== window.location.origin) return
      const home = gestorHrefOf(slug)
      if (link.pathname === home || link.pathname.startsWith(`${home}/`)) return
      event.preventDefault()
      event.stopPropagation()
      window.open(link.href, "_blank")
    }
    document.addEventListener("click", onClick, true)
    return () => document.removeEventListener("click", onClick, true)
  }, [app, slug])
}
