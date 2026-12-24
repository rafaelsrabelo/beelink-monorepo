// Types
import type { Order, OrderCoupon, OrderCustomer, OrderSummary } from '@harness-monorepo/contracts';
import type { Prisma } from '../../generated/prisma/client.js';

// App
import { toOrderCashback } from '../cashback/cashback.mapper.js';
import { toPaymentBrief, toShopOrderPayment } from '../payments/payment.mapper.js';
import { toDeliveryAddress, toDeliveryWindow } from './order-delivery.js';
import { toOrderOrigin } from './order-origin.js';
import { toShopDelivery } from './order-tracking.js';

const customerSelect = { id: true, name: true, phone: true } as const;

/**
 * What a full order is read with. Not the customer's address: an order says where it went, from its
 * own columns, and the record's address of today is not that.
 */
export const ORDER_INCLUDE = {
  customer: { select: customerSelect },
  // What went in each kit, on a kit's line (plan 2026-11-10--kits-monte-seu-kit).
  items: { orderBy: { position: 'asc' }, include: { kitParts: { orderBy: { position: 'asc' }, select: { productName: true, variantLabel: true, quantity: true } } } },
  events: { orderBy: { createdAt: 'asc' } },
  delivery: true,
  cashbackCredit: true,
  payments: true,
  strayPayments: true,
  paidNotice: { select: { seenAt: true } },
  refunds: true,
} as const satisfies Prisma.OrderInclude;

/** What a row of the list is read with: the units, not the lines. */
export const ORDER_SUMMARY_INCLUDE = {
  customer: { select: customerSelect },
  items: { select: { quantity: true, productName: true, variantLabel: true }, orderBy: { position: 'asc' } },
  payments: { select: { status: true, expiresAt: true, paidAt: true, createdAt: true, refundingCents: true } },
  // By bee-link and not by a person: the shop's `autoAcceptOrders`.
  events: { where: { status: 'ACCEPTED', actor: 'SYSTEM' }, select: { id: true }, take: 1 },
  uberDelivery: { select: { status: true } },
  // Only the ones the shop still has to settle (BEELINK-208).
  _count: { select: { strayPayments: { where: { resolvedAt: null } } } },
} as const satisfies Prisma.OrderInclude;

type OrderRow = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;
type OrderSummaryRow = Prisma.OrderGetPayload<{ include: typeof ORDER_SUMMARY_INCLUDE }>;

function toCustomer(customer: { id: string; name: string; phone: string | null }): OrderCustomer {
  return { id: customer.id, name: customer.name, phone: customer.phone };
}

/** The coupon as the order photographed it; the two columns are set together or not at all. */
export function toOrderCoupon(row: { couponCode: string | null; couponKind: OrderCoupon['kind'] | null }): OrderCoupon | null {
  return row.couponCode !== null && row.couponKind !== null ? { code: row.couponCode, kind: row.couponKind } : null;
}

export function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    customer: toCustomer(row.customer),
    fulfillment: row.fulfillment,
    deliveryAddress: toDeliveryAddress(row),
    paymentMethod: row.paymentMethod,
    paymentChannel: row.paymentChannel,
    installments: row.paymentInstallments,
    payment: toShopOrderPayment(row.payments, row.strayPayments, row.paidNotice, row.refunds),
    items: row.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      productName: item.productName,
      variantLabel: item.variantLabel,
      sku: item.sku,
      unitPriceCents: item.unitPriceCents,
      quantity: item.quantity,
      lineTotalCents: item.lineTotalCents,
      discountCents: item.discountCents,
      promotionName: item.promotionName,
      ...(item.kitParts.length ? { kitParts: item.kitParts } : {}),
    })),
    subtotalCents: row.subtotalCents,
    deliveryFeeCents: row.deliveryFeeCents,
    discountCents: row.discountCents,
    promotionDiscountCents: row.promotionDiscountCents,
    couponDiscountCents: row.couponDiscountCents,
    coupon: toOrderCoupon(row),
    cashback: toOrderCashback(row),
    cashbackUsedCents: row.cashbackUsedCents,
    totalCents: row.totalCents,
    note: row.note,
    origin: toOrderOrigin(row),
    placedAt: row.placedAt.toISOString(),
    events: row.events.map((event) => ({ status: event.status, actor: event.actor, at: event.createdAt.toISOString() })),
    delivery: row.delivery ? toShopDelivery(row.delivery) : null,
    deliveryWindow: toDeliveryWindow(row),
    createdAt: row.createdAt.toISOString(),
  } satisfies Order;
}

export function toOrderSummary(row: OrderSummaryRow): OrderSummary {
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    customer: toCustomer(row.customer),
    fulfillment: row.fulfillment,
    paymentMethod: row.paymentMethod,
    paymentChannel: row.paymentChannel,
    payment: toPaymentBrief(row.payments),
    strays: row._count.strayPayments,
    totalCents: row.totalCents,
    deliveryFeeCents: row.deliveryFeeCents,
    itemsCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    lines: row.items.map(({ quantity, productName, variantLabel }) => ({ quantity, productName, variantLabel })),
    autoAccepted: row.events.length > 0,
    uberStatus: row.uberDelivery?.status ?? null,
    placedAt: row.placedAt.toISOString(),
  } satisfies OrderSummary;
}
