import type { ConversationAuthor } from "./conversation.js";
import type { OrderPlacedBy, OrderStatus } from "./order.js";
import type { OrderPaymentStatus, StrayPaymentReason } from "./payment.js";

/* ── the real-time channel: it only says what changed; the REST says how (BEELINK-161) ── */

/**
 * What the channel tells a room. The least that names what to read again — never the content,
 * which comes from the REST with the checks it always has.
 */
export type RealtimeEvent =
  /**
   * Who placed it: the panel tells only of what came from outside (BEELINK-163).
   * `awaitingPayment` is an order charged online and not paid yet: not news to the shop, whose news
   * is the `order.payment` that approves it.
   */
  | { type: "order.created"; orderNumber: number; placedBy: OrderPlacedBy; awaitingPayment: boolean }
  | { type: "order.status"; orderNumber: number; status: OrderStatus }
  /**
   * Where the order's charge stands changed, as Asaas told it (BEELINK-206). `stray` names money
   * that arrived and is not the order's payment — the one thing here the shop must act on.
   * `approved` is true on one event per order alone (BEELINK-207): the news that it was paid, which
   * the panel tells its shop — a card's `CONFIRMED` turning `RECEIVED` a month later is not news.
   */
  | { type: "order.payment"; orderNumber: number; status: OrderPaymentStatus; stray: StrayPaymentReason | null; approved: boolean }
  /** The Uber courier of an order moved, was called or was cancelled: the shop's alone to hear. */
  | { type: "order.courier"; orderNumber: number }
  | { type: "conversation.message"; orderNumber: number; author: ConversationAuthor }
  | { type: "conversation.read"; orderNumber: number; reader: ConversationAuthor }
  | { type: "conversation.closed"; orderNumber: number };

/** A pass to the channel: short and single-use, asked for by the web's server with the session in its cookies. */
export interface RealtimeTicket {
  ticket: string;
  /** ISO-8601. */
  expiresAt: string;
}

/**
 * The refusal a socket reads in `connect_error`: a ticket unknown, taken already, past its minute,
 * or of a session that has ended since.
 */
export type RealtimeErrorCode = "REALTIME_TICKET_INVALID";
