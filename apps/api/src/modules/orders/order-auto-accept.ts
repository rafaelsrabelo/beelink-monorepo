// Types
import type { Prisma } from '../../generated/prisma/client.js';

// App
import { noteOrderStatus } from '../conversations/order-status-notice.js';
import { holdsMoney } from '../payments/payment-status.js';
import { oweStatusEmail } from './order-status-email.js';

type Tx = Prisma.TransactionClient;

/**
 * An order accepted with nobody pressing anything, for a shop that asked for it (`autoAcceptOrders`):
 * its status, its event by `SYSTEM`, the line in the conversation and the customer's e-mail, as the
 * shopkeeper's own move writes them. Called inside the transaction that made the order ready — the
 * one placing it, or the one writing its payment — which holds the shop's row lock.
 *
 * An order charged online waits for its money, and one whose delivery fee is not agreed waits for
 * the shop, who has to say it. Answers whether it accepted, and whether an e-mail is owed for it.
 */
export async function acceptByItself(tx: Tx, orderId: string): Promise<{ accepted: boolean; owed: boolean }> {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { id: true, customerId: true, status: true, deliveryFeeCents: true, paymentChannel: true, payments: { select: { status: true } }, store: { select: { autoAcceptOrders: true } } },
  });
  const settled = order.paymentChannel === 'OFFLINE' || order.payments.some((payment) => holdsMoney(payment.status));
  if (!order.store.autoAcceptOrders || order.status !== 'RECEIVED' || order.deliveryFeeCents === null || !settled) return { accepted: false, owed: false };

  const at = new Date();
  await tx.order.update({ where: { id: order.id }, data: { status: 'ACCEPTED', events: { create: { status: 'ACCEPTED', actor: 'SYSTEM', userId: null, createdAt: at } } } });
  await noteOrderStatus(tx, { order, status: 'ACCEPTED', at, seen: false });
  return { accepted: true, owed: await oweStatusEmail(tx, { order, status: 'ACCEPTED', byCustomer: false }) };
}
