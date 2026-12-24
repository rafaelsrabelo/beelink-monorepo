// Types
import type { UberDeliveryBlocker } from '@harness-monorepo/contracts';
import type { Prisma } from '../../generated/prisma/client.js';

// App
import type { UberDeliveryRequest, UberPlace } from '../integrations/uber-direct/uber-direct.client.js';
import { holdsMoney } from '../payments/payment-status.js';
import { SHOP_PLACE, shopPlaceOf, uberPlaceOf } from '../integrations/uber-direct/uber-place.js';

/** What an order and its shop are read with to call a courier. */
export const CALL_INCLUDE = {
  customer: { select: { name: true, phone: true } },
  items: { orderBy: { position: 'asc' } },
  delivery: true,
  uberDelivery: true,
  payments: { select: { status: true } },
  store: { select: { name: true, whatsappPhone: true, ...SHOP_PLACE } },
} as const satisfies Prisma.OrderInclude;

export type CallOrder = Prisma.OrderGetPayload<{ include: typeof CALL_INCLUDE }>;

/** A phone as Uber calls it: `+`, the country and the number. Brazil's own, typed with no country, gets it. */
export function uberPhoneOf(phone: string | null): string | null {
  const digits = phone?.replace(/\D/g, '') ?? '';
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
  return digits.length >= 12 && digits.length <= 15 ? `+${digits}` : null;
}

/** Where the order goes, as Uber reads it: the address photographed on the order. */
export function dropoffOf(order: CallOrder, point: UberPlace['point']): UberPlace | null {
  return uberPlaceOf(
    { street: order.deliveryStreet, number: order.deliveryNumber, complement: order.deliveryComplement, neighborhood: order.deliveryNeighborhood, city: order.deliveryCity, state: order.deliveryState, zipCode: order.deliveryZipCode },
    point,
  );
}

/** Nothing is left to collect at the door: it was paid online, or a coupon or credit covered it whole. */
function isSettled(order: Pick<CallOrder, 'totalCents' | 'deliveryFeeCents' | 'payments'>): boolean {
  return (order.totalCents === 0 && order.deliveryFeeCents !== null) || order.payments.some((payment) => holdsMoney(payment.status));
}

/** What keeps a courier from being called, in the order the screen says them. */
export function blockersOf(order: CallOrder, account: 'DISCONNECTED' | 'CONNECTED' | 'NEEDS_RECONNECT'): UberDeliveryBlocker[] {
  if (order.fulfillment !== 'DELIVERY') return ['NOT_DELIVERY'];
  const blockers: UberDeliveryBlocker[] = [];
  if (account === 'DISCONNECTED') blockers.push('NOT_CONNECTED');
  if (account === 'NEEDS_RECONNECT') blockers.push('NEEDS_RECONNECT');
  if (order.status === 'RECEIVED') blockers.push('ORDER_NOT_ACCEPTED');
  if (order.status === 'DELIVERED' || order.status === 'CANCELLED') blockers.push('ORDER_CLOSED');
  if (!isSettled(order)) blockers.push('ORDER_NOT_PAID');
  if (!shopPlaceOf(order.store)) blockers.push('SHOP_ADDRESS_INCOMPLETE');
  if (!uberPhoneOf(order.store.whatsappPhone)) blockers.push('SHOP_PHONE_MISSING');
  if (!uberPhoneOf(order.customer.phone)) blockers.push('CUSTOMER_PHONE_MISSING');
  if (!dropoffOf(order, null)) blockers.push('CUSTOMER_ADDRESS_INCOMPLETE');
  return blockers;
}

/** The call as Uber takes it. Only once `blockersOf` says nothing stands. The shop's own note on the order is never sent. */
export function requestOf(order: CallOrder, point: UberPlace['point'], call: { quoteId: string; attempt: number; simulated: boolean }): UberDeliveryRequest {
  return {
    quoteId: call.quoteId,
    pickup: { ...shopPlaceOf(order.store)!, name: order.store.name, phone: uberPhoneOf(order.store.whatsappPhone)!, notes: `Pedido #${order.number}` },
    dropoff: { ...dropoffOf(order, point)!, name: order.deliveryName ?? order.customer.name, phone: uberPhoneOf(order.customer.phone)!, notes: order.deliveryComplement?.trim() || null },
    items: order.items.map((item) => ({
      name: (item.variantLabel ? `${item.productName} (${item.variantLabel})` : item.productName).slice(0, 255),
      quantity: item.quantity,
      priceCents: Math.round((item.lineTotalCents - item.discountCents) / item.quantity),
    })),
    reference: `#${order.number}`,
    totalCents: order.items.reduce((sum, item) => sum + item.lineTotalCents - item.discountCents, 0),
    idempotencyKey: `beelink-${order.id}-${call.attempt}`,
    simulated: call.simulated,
  };
}
