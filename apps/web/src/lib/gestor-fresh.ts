// Types
import type { OrderSummary } from "@harness-monorepo/contracts"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// UI
import { format } from "@harness-monorepo/ui/locales/index"

// App
import type { DesktopFreshOrder } from "./desktop-app"
import { gestorCardOf } from "./gestor-board"

export interface FreshContext {
  slug: string
  locale: string
  messages: UiMessages
  now: Date
}

/** The orders nobody was told about yet, waiting ones first and each oldest first. `known` null is the first look. */
export function freshOrdersOf(known: ReadonlySet<number> | null, waiting: readonly OrderSummary[], accepted: readonly OrderSummary[]): OrderSummary[] {
  const unheard = (order: OrderSummary) => !known?.has(order.number)
  // On the first look, one already accepted is no news; one still waiting is, however long it has been there.
  const byItself = known ? accepted.filter((order) => order.autoAccepted && unheard(order)) : []
  return [...waiting.filter(unheard).reverse(), ...byItself.reverse()]
}

/** An order as the Windows notification says it: the board's own words. */
export function desktopOrderOf(order: OrderSummary, context: FreshContext): DesktopFreshOrder {
  const { board, desktop } = context.messages.gestor
  const card = gestorCardOf(order, context)
  const waits = order.status === "RECEIVED"
  return {
    number: order.number,
    title: format(waits ? board.ringingTitle : desktop.acceptedTitle, { number: String(order.number), total: card.total }),
    text: format(board.ringingDetail, { customer: card.customer, fulfillment: card.fulfillmentLabel, payment: card.payment, when: card.age }),
    accept: waits ? board.accept : null,
    open: desktop.openOrder,
  }
}
