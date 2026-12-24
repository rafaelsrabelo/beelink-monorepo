// Libs
import { act, render, renderHook } from "@testing-library/react"
import { focusManager } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Types
import type { OrderPage, OrderSummary } from "@harness-monorepo/contracts"

// UI
import { ptBR as messages } from "@harness-monorepo/ui/locales/pt-BR"

// App
import type { DesktopApp } from "@/lib/desktop-app"
import { useDesktopOrders, usePlainBrowser } from "./use-desktop-app"

const mocks = vi.hoisted(() => ({ push: vi.fn(), move: vi.fn() }))
const router = { push: mocks.push }
vi.mock("next/navigation", () => ({ useRouter: () => router }))
vi.mock("@/services/orders/order-hooks", () => ({ useMoveOrder: () => ({ mutate: mocks.move }) }))

const order = (number: number): OrderSummary => ({
  id: `o${number}`, number, status: "RECEIVED", customer: { id: "c", name: "Bia", phone: null }, fulfillment: "PICKUP", paymentMethod: "MONEY", paymentChannel: "OFFLINE", payment: null,
  strays: 0, totalCents: 2100, deliveryFeeCents: 0, itemsCount: 1, lines: [], autoAccepted: false, placedAt: "2026-12-24T17:00:00.000Z",
})
const pageOf = (...orders: OrderSummary[]): OrderPage => ({ orders, total: orders.length, page: 1, pageSize: 100 })
const none = pageOf()

const report = vi.fn(() => Promise.resolve())
const app: DesktopApp = { version: "0.1.0", report }
const open = vi.fn()

beforeEach(() => vi.stubGlobal("open", open))
afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})

const mount = (within: DesktopApp | null, first: OrderPage | undefined) =>
  renderHook(({ received }) => useDesktopOrders(within, { slug: "leia", locale: "pt-BR", messages, received, accepted: none }), { initialProps: { received: first } })

const press = (action: "open" | "accept", number: number) => act(() => window.dispatchEvent(new CustomEvent("beelink-desktop", { detail: { action, number } })))

function clickLink(href: string): boolean {
  const link = document.createElement("a")
  link.href = href
  document.body.append(link)
  const event = new MouseEvent("click", { bubbles: true, cancelable: true })
  // jsdom cannot navigate: what is left alone is stopped here, after the hook had its say.
  link.addEventListener("click", (left) => left.preventDefault())
  link.dispatchEvent(event)
  return open.mock.calls.length > 0
}

describe("useDesktopOrders", () => {
  it("tells the app of an order once, and of the count when it changes", () => {
    const { rerender, unmount } = mount(app, undefined)
    expect(report).not.toHaveBeenCalled()

    rerender({ received: pageOf(order(7)) })
    expect(report).toHaveBeenLastCalledWith(expect.objectContaining({ shop: "leia", waiting: 1, fresh: [expect.objectContaining({ number: 7 })] }))

    rerender({ received: pageOf(order(7)) })
    expect(report).toHaveBeenCalledTimes(1)

    rerender({ received: none })
    expect(report).toHaveBeenLastCalledWith({ shop: "leia", waiting: 0, fresh: [] })

    rerender({ received: pageOf(order(8)) })
    unmount()
    expect(report).toHaveBeenLastCalledWith({ shop: "leia", waiting: 0, fresh: [] })
  })

  it("does what was pressed on the notification, and opens an order it could not accept", () => {
    mount(app, none)
    press("open", 7)
    expect(mocks.push).toHaveBeenLastCalledWith("/admin/leia/gestor?pedido=7")

    press("accept", 8)
    expect(mocks.move).toHaveBeenCalledWith({ number: 8, status: "ACCEPTED" }, expect.anything())
    mocks.move.mock.calls[0]![1].onError()
    expect(mocks.push).toHaveBeenLastCalledWith("/admin/leia/gestor?pedido=8")
  })

  it("opens the panel beside the manager, and the manager's own pages in place", () => {
    mount(app, none)
    expect(clickLink("/admin/leia/gestor/cupons")).toBe(false)
    expect(clickLink("/admin/leia/orders")).toBe(true)
  })

  it("keeps the orders being asked for behind the tray, only in the app", () => {
    const setFocused = vi.spyOn(focusManager, "setFocused")
    mount(null, none)
    expect(setFocused).not.toHaveBeenCalled()
    expect(clickLink("/admin/leia/orders")).toBe(false)
    mount(app, none).unmount()
    expect(setFocused.mock.calls).toEqual([[true], [undefined]])
  })
})

describe("usePlainBrowser", () => {
  /** What the hook says on each render of a page the server drew first. */
  function saidOn(within: DesktopApp | undefined): boolean[] {
    const said: boolean[] = []
    const Probe = () => {
      said.push(usePlainBrowser())
      return null
    }
    const container = document.createElement("div")
    container.innerHTML = renderToString(<Probe />)
    vi.stubGlobal("beelinkDesktop", within)
    render(<Probe />, { container, hydrate: true })
    return said
  }

  it("never takes the app for a browser, not even before the page is live", () => {
    expect(saidOn(app)).not.toContain(true)
  })

  it("knows a browser once the page is live", () => {
    const said = saidOn(undefined)
    expect(said[0]).toBe(false)
    expect(said.at(-1)).toBe(true)
  })
})
