// Types
import type { OrderSummary } from "@harness-monorepo/contracts"
import type { GestorCardView, GestorColumns, GestorPaymentTone } from "@harness-monorepo/ui/blocks/gestor/gestor-board"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// UI
import { formatCents } from "@harness-monorepo/ui/blocks/storefront/storefront-price"
import { orderPaymentStateOf } from "@harness-monorepo/ui/lib/order-payment"
import { orderTotalText } from "@harness-monorepo/ui/lib/order-total"
import { format } from "@harness-monorepo/ui/locales/index"

/** How often the open orders are asked for besides the channel: an order the channel missed still rings. */
export const WAITING_EVERY_MS = 30_000

/** The opened order's tab, as the address names it. */
export type GestorOrderTab = "pedido" | "conversa"

/** The manager's own addresses: its board, and an order opened beside it — on its conversation, if asked. */
export const gestorHrefOf = (slug: string) => `/admin/${slug}/gestor`
/** The board with the sheet that registers a sale open beside it. */
export const gestorSaleHrefOf = (slug: string) => `${gestorHrefOf(slug)}?venda=nova`
export const gestorProductsHrefOf = (slug: string) => `/admin/${slug}/gestor/produtos`
export const gestorCouponsHrefOf = (slug: string) => `/admin/${slug}/gestor/cupons`
export const gestorConversationsHrefOf = (slug: string) => `/admin/${slug}/gestor/conversas`

/** The manager as a Windows app: what it is, and its installer. */
export const gestorAppHrefOf = (slug: string) => `/admin/${slug}/gestor/app`

/** The manager's settings, a tab each, as the address names them. */
export const GESTOR_SETTINGS_TABS = ["horario", "pedidos", "entrega", "pagamento"] as const
export type GestorSettingsTab = (typeof GESTOR_SETTINGS_TABS)[number]
export const gestorSettingsHrefOf = (slug: string, tab: GestorSettingsTab = "horario") => `/admin/${slug}/gestor/configuracoes${tab === "horario" ? "" : `?aba=${tab}`}`

export function gestorOrderHrefOf(slug: string, number: number, tab: GestorOrderTab = "pedido"): string {
  return `${gestorHrefOf(slug)}?pedido=${number}${tab === "conversa" ? "&aba=conversa" : ""}`
}

interface BoardContext {
  slug: string
  locale: string
  messages: UiMessages
  now: Date
}

const MINUTE = 60_000

/** "agora", "há 3 min.", "há 2 h": how long an order has waited, which is what the counter reads. */
export function ageOf(iso: string, now: Date, locale: string): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / MINUTE))
  const words = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: "short" })
  if (minutes === 0) return words.format(0, "second")
  return minutes < 60 ? words.format(-minutes, "minute") : words.format(-Math.floor(minutes / 60), "hour")
}

/**
 * Where the card's money stands. Paid online is paid; settled with the shop — cash, a card machine
 * — is still to be paid while the order is on the shop's hands, since bee-link never learns it was.
 */
function paymentOf(order: OrderSummary, messages: UiMessages): { payment: string; paymentTone: GestorPaymentTone } {
  const way = messages.orders.payments[order.paymentMethod]
  const state = orderPaymentStateOf(order)
  if (state === "paid") return { payment: `${way} · ${messages.orders.paymentStates.paid}`, paymentTone: "paid" }
  if (state === "awaiting") return { payment: `${way} · ${messages.orders.paymentStates.awaiting}`, paymentTone: "due" }
  if (state) return { payment: `${way} · ${messages.orders.paymentStates[state]}`, paymentTone: "neutral" }
  return { payment: way, paymentTone: order.status === "DELIVERED" ? "neutral" : "due" }
}

/** As many lines as a card shows before "e mais 2": the board is a queue, and the opened order has them all. */
const LINES_SHOWN = 4

/** Where a card's button takes its order: out of the kitchen, then to its customer. "Em preparo" is no step here — accepting starts it. */
export function nextStatusOf(status: OrderSummary["status"]): "OUT_FOR_DELIVERY" | "DELIVERED" | null {
  if (status === "ACCEPTED" || status === "PREPARING") return "OUT_FOR_DELIVERY"
  return status === "OUT_FOR_DELIVERY" ? "DELIVERED" : null
}

function advanceOf({ status, fulfillment }: OrderSummary, text: UiMessages["gestor"]["board"]["advance"]): string | null {
  const next = nextStatusOf(status)
  if (!next) return null
  if (next === "DELIVERED") return fulfillment === "PICKUP" ? text.PICKED_UP : text.DELIVERED
  return fulfillment === "PICKUP" ? text.READY : text.OUT_FOR_DELIVERY
}

function linesOf({ lines }: OrderSummary, text: UiMessages["gestor"]["board"]): Pick<GestorCardView, "lines" | "moreLines"> {
  const left = lines.length - LINES_SHOWN
  return {
    lines: lines.slice(0, LINES_SHOWN).map(({ quantity, productName, variantLabel }) => format(text.line, { quantity: String(quantity), name: variantLabel ? `${productName} (${variantLabel})` : productName })),
    moreLines: left > 0 ? format(text.moreLines, { count: String(left) }) : null,
  }
}

export function gestorCardOf(order: OrderSummary, { slug, locale, messages, now }: BoardContext): GestorCardView {
  const text = messages.gestor.board
  return {
    number: order.number,
    customer: order.customer.name,
    age: ageOf(order.placedAt, now, locale),
    total: orderTotalText(formatCents(order.totalCents, locale, "BRL"), order, messages.orders.totalPlusFee),
    items: order.itemsCount === 1 ? text.itemsOne : format(text.itemsMany, { count: String(order.itemsCount) }),
    ...linesOf(order, text),
    advance: advanceOf(order, text.advance),
    fulfillment: order.fulfillment,
    fulfillmentLabel: messages.orders.fulfillments[order.fulfillment],
    ...paymentOf(order, messages),
    courier: order.uberStatus && order.uberStatus !== "DELIVERED" ? messages.gestor.uber.statuses[order.uberStatus] : null,
    href: gestorOrderHrefOf(slug, order.number),
  }
}

/**
 * The board from two reads: the open orders, and the last ones delivered. A section is a queue, so
 * it runs oldest first; the API lists the latest first. A pick-up ready at the shop and a delivery
 * on its way share a status, and stand apart by how they are handed over.
 */
export function gestorColumnsOf(open: readonly OrderSummary[], done: readonly OrderSummary[], context: BoardContext): GestorColumns {
  const queue = [...open].reverse()
  const cards = (belongs: (order: OrderSummary) => boolean) => queue.filter(belongs).map((order) => gestorCardOf(order, context))
  const out = (fulfillment: OrderSummary["fulfillment"]) => cards((order) => order.status === "OUT_FOR_DELIVERY" && order.fulfillment === fulfillment)
  return {
    NEW: cards(({ status }) => status === "RECEIVED"),
    PREPARING: cards(({ status }) => status === "ACCEPTED" || status === "PREPARING"),
    READY: out("PICKUP"),
    ON_THE_WAY: out("DELIVERY"),
    DONE: done.map((order) => gestorCardOf(order, context)),
  }
}
