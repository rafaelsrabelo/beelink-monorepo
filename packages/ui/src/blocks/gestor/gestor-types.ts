// Block
import type { OrderFulfillmentValue } from "../orders/order-types"

/** The board's sections: what is new, being made, waiting to be collected, out for delivery, and done. */
export type GestorColumnKey = "NEW" | "PREPARING" | "READY" | "ON_THE_WAY" | "DONE"

/** Where a card's money stands, as its pill: paid, still to be paid, or nothing to say. */
export type GestorPaymentTone = "paid" | "due" | "neutral"

/** One order on the board, in the words and amounts the screen already wrote. */
export interface GestorCardView {
  number: number
  customer: string
  /** "há 3 min." — how long since it was placed. */
  age: string
  total: string
  /** "3 itens". */
  items: string
  /** "2× Dindin de coco": what to prepare, the first lines of it. */
  lines: readonly string[]
  /** "e mais 3": the lines left for the opened order; null when all are here. */
  moreLines: string | null
  /** The button that takes it to its next column, "Saiu para entrega"; null where there is none — a new one is accepted instead. */
  advance: string | null
  fulfillment: OrderFulfillmentValue
  /** "Entrega", "Retirada". */
  fulfillmentLabel: string
  /** "Pix · Pago", "Dinheiro". */
  payment: string
  paymentTone: GestorPaymentTone
  /** "Entregador indo até a loja": where the Uber courier called for it stands; absent when none is worth saying. */
  courier?: string | null
  /** The order opened beside the board. */
  href: string
}

/** Each section oldest first — the order the counter works in — but the done ones, latest first. */
export type GestorColumns = Readonly<Record<GestorColumnKey, readonly GestorCardView[]>>

/** The manager's three places — and nothing else (plan 2026-11-10--modo-gestor). */
export type GestorNavKey = "orders" | "coupons" | "conversations" | "settings" | "products"

export interface GestorNavItem {
  key: GestorNavKey
  href: string
  /** What waits there — new orders, unread conversations — beside the name; zero shows none. */
  count?: number
}
