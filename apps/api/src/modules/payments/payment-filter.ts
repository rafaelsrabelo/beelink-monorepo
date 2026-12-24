// Types
import type { OrderPaymentChannel, OrderPaymentFilter } from '@harness-monorepo/contracts';
import type { Prisma } from '../../generated/prisma/client.js';

// App
import { PAID_STATUSES } from './payment-status.js';

/** The statuses of a charge that holds the customer's money now: `holdsMoney`, as a list a query takes. */
const HOLDING = ['CONFIRMED', 'RECEIVED', 'PARTIALLY_REFUNDED'] as const;

/**
 * An order that has not reached the shop yet: charged online, its total closed with something to
 * pay, and never paid. Until the money arrives it is a customer who may still give up, so the shop's
 * list, board, bell and counts leave it out. Two orders charged online do reach the shop unpaid: one
 * whose delivery fee the shop still has to agree, and one with nothing to pay. So does one the
 * shopkeeper has moved, whose history is theirs already. `awaitsPayment` says the same of a new order.
 */
export const NOT_ARRIVED: Prisma.OrderWhereInput = {
  paymentChannel: 'ONLINE',
  deliveryFeeCents: { not: null },
  totalCents: { gt: 0 },
  payments: { none: { status: { in: [...PAID_STATUSES] } } },
  events: { none: { actor: 'SHOPKEEPER' } },
};

/** `NOT_ARRIVED`, of an order just placed by its customer: nobody has paid it or moved it yet. */
export function awaitsPayment(order: { paymentChannel: OrderPaymentChannel; deliveryFeeCents: number | null; totalCents: number }): boolean {
  return order.paymentChannel === 'ONLINE' && order.deliveryFeeCents !== null && order.totalCents > 0;
}

/**
 * A shop's orders by where their money stands (BEELINK-207), as a condition on the list. Paid is an
 * order that holds money; waiting is one charged online that stands and was never paid — with a
 * charge or still without one, which to the shop is the same wait. One refunded whole is neither.
 * Refunded is money given back, whole or in part, or on its way back (BEELINK-208); a stray payment
 * counts only while the shop has not settled it.
 */
export function paymentFilterOf(filter: OrderPaymentFilter): Prisma.OrderWhereInput {
  switch (filter) {
    case 'PAID':
      return { payments: { some: { status: { in: [...HOLDING] } } } };
    case 'PENDING':
      return { paymentChannel: 'ONLINE', status: { not: 'CANCELLED' }, payments: { none: { status: { in: [...PAID_STATUSES] } } } };
    case 'PAID_UNSEEN':
      return { paidNotice: { seenAt: null }, payments: { some: { status: { in: [...HOLDING] } } } };
    case 'STRAY':
      return { strayPayments: { some: { resolvedAt: null } } };
    case 'REFUNDED':
      return { payments: { some: { OR: [{ status: { in: ['REFUNDED', 'PARTIALLY_REFUNDED'] } }, { refundingCents: { gt: 0 } }] } } };
  }
}
