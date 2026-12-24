// Nest
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';

// Types
import type { CreateOrderItemInput, OrderActor, OrderFulfillment, OrderPaymentChannel, OrderStatus, PaymentMethod, ShippingCarrier, ShippingWindow } from '@harness-monorepo/contracts';
import type { Prisma } from '../../generated/prisma/client.js';

// App
import { PrismaService } from '../../shared/prisma/prisma.service.js';
import { attributionOf, chosenAttributionOf, holdOrderCommission, type PlacedAffiliateVisit } from '../affiliates/affiliate-orders.js';
import { earningForOrder, holdOrderCashback } from '../cashback/cashback-orders.js';
import { redeemCashback } from '../cashback/cashback-redemption.js';
import { noteOrderStatus } from '../conversations/order-status-notice.js';
import { belowMinimumOf } from '../payments/payment-terms.js';
import { paymentDueAtOf } from '../payments/payments.constants.js';
import { refreshBooks } from '../customers/customer-books.js';
import { lockCustomer } from '../customers/customer-lock.js';
import { owePurchase } from '../integrations/meta-pixel/meta-purchase-outbox.js';
import { redeemCoupon } from '../promotions/order-discounts.js';
import { acceptByItself } from './order-auto-accept.js';
import { businessDaysAfter } from './business-days.js';
import { deliveryOf, deliveryWindowColumnsOf, type CustomerAddressRow } from './order-delivery.js';
import { readOrderLines } from './order-lines.js';
import { originColumnsOf, type PlacedMarketingConsent, type PlacedOrigin } from './order-origin.js';
import { cashbackRefused, couponRefused, earningPartsOf, priceOrder } from './order-pricing.js';
import { oweStatusEmail } from './order-status-email.js';
import { OrderStatusMailer } from './order-status-mailer.js';
import { takeStock } from './order-stock.js';
import { UBER_CARRIER } from './order-tracking.js';
import { orderError } from './orders.constants.js';
import { ORDER_INCLUDE } from './orders.mapper.js';

type Tx = Prisma.TransactionClient;

/** Everything an order is placed with, whoever places it. */
export interface Placement {
  storeId: string;
  items: readonly CreateOrderItemInput[];
  fulfillment: OrderFulfillment;
  /** The customer's saved address a delivery goes to; null is their default. */
  addressId: string | null;
  paymentMethod: PaymentMethod;
  /** Where it is paid (BEELINK-204); absent is `OFFLINE`, as a sale registered in the panel always is. Whether the shop takes it online is the caller's to have checked. */
  paymentChannel?: OrderPaymentChannel;
  /** The instalments of an online card; absent is 1. */
  installments?: number;
  /**
   * Nobody takes a payment on delivery — the shop (BEELINK-205) or Uber's courier — and this order names one: it stands only
   * with nothing to pay — a closed total of zero, covered by a coupon or by credit — and is refused otherwise.
   */
  onlyIfNothingToPay?: boolean;
  /** Null for a delivery whose fee the shop has not told yet. */
  deliveryFeeCents: number | null;
  /** When the quote said a delivery would arrive (BEELINK-178); null where nothing was quoted. */
  deliveryWindow: ShippingWindow | null;
  /** The carrier's service a delivery goes by, as the customer chose it (BEELINK-186); null on the shop's own and on a sale registered in the panel. */
  deliveryCarrier: ShippingCarrier | null;
  /** The customer chose Uber: the shop calls the courier once the order is ready. */
  deliveryByUber?: boolean;
  /** The CPF of who receives a carrier's delivery, as their record held it (BEELINK-187); null otherwise. */
  deliveryDocument?: string | null;
  /** The CPF an online payment is charged in (plan 2026-11-11--cobranca-do-visitante); absent on an order not paid online. */
  payerDocument?: string | null;
  /** The name a visitor's online payment is charged in, as they typed it; absent for the account and the panel. */
  payerName?: string | null;
  /** What the shopkeeper typed, beyond the promotions and the coupon; zero from the cart. */
  discountCents: number;
  /** As it was typed; null is none. One that does not hold refuses the order. */
  couponCode: string | null;
  /** The customer's credit to spend, as the quote offered it; 0 is none. More than they can spend now refuses the order. */
  cashbackCents: number;
  note: string | null;
  placedAt: Date;
  /** The shopkeeper registers a sale they already agreed, `ACCEPTED`; a customer's order waits, `RECEIVED`. */
  status: Extract<OrderStatus, 'RECEIVED' | 'ACCEPTED'>;
  actor: Extract<OrderActor, 'SHOPKEEPER' | 'CUSTOMER'>;
  /** The account behind it; null for a purchase session, which has none (plan 2026-11-06--whatsapp-primeiro). */
  userId: string | null;
  /** The visitor's checkout that placed it: the one that may read it back. Absent for every other way. */
  purchaseSessionId?: string | null;
  /** The visitor's address, typed at the checkout, in place of a saved one; absent for the account and the panel. */
  deliveryGiven?: CustomerAddressRow | null;
  /** The e-mail the visitor typed, kept on the order; absent for the account and the panel. */
  contactEmail?: string | null;
  /**
   * Only what the shop window sells: a product put back in draft is off sale to a shopper. The
   * shopkeeper may still register a sale of one of their own drafts.
   */
  onSaleOnly: boolean;
  /** The campaign its buyer arrived by (BEELINK-275); absent on a sale registered in the panel, which came by none. */
  origin?: PlacedOrigin | null;
  /** The buyer's yes to the shop's pixel as it stood, and what was kept with it; absent or null is no consent, and nothing is written. */
  marketingConsent?: PlacedMarketingConsent | null;
  /** The affiliate's link the buyer arrived by (IMPULSEIA-106), as the shop window's cookie kept it; checked again here. Absent on a sale registered in the panel. */
  affiliateVisit?: PlacedAffiliateVisit | null;
  /** The affiliate the shopkeeper chose for a sale registered in the panel (IMPULSEIA-107); one that cannot be credited refuses the sale. */
  affiliateChoice?: string | null;
  /** Who it is for, inside the transaction: a customer registered with the order goes back with a refusal. */
  customerOf: (tx: Tx) => Promise<string>;
}

export type PlacedOrderRow = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

/**
 * The delivery record a carrier chosen at checkout starts with (BEELINK-186): who brings it, the
 * service its label is bought with, and the days it should arrive between — its window in business
 * days counted from the day of the order. The shopkeeper adds the tracking to the same record.
 */
function carrierDeliveryOf(carrier: ShippingCarrier, window: ShippingWindow | null, placedAt: Date) {
  const days = window?.unit === 'BUSINESS_DAYS' ? window : null;
  return {
    kind: 'CARRIER' as const,
    carrier: carrier.company.slice(0, 60),
    service: carrier.service.slice(0, 60),
    carrierServiceId: carrier.serviceId,
    estimateFrom: days ? businessDaysAfter(placedAt, days.from) : null,
    estimateTo: days ? businessDaysAfter(placedAt, days.to) : null,
  };
}

/**
 * Writing an order — the panel's and the cart's alike, so both refuse the same things.
 *
 * One transaction first bumps the shop's order counter, which holds the shop's row until the
 * commit: two orders placed at once wait for each other, get consecutive numbers, and see each
 * other's effect on a customer's books, on the stock and on a coupon's uses. A refusal anywhere
 * inside takes the number, the stock and a customer registered with it back together.
 *
 * The order is priced inside it (`priceOrder`), at the instant it is placed: the promotions running
 * then, and the coupon read under its row's lock, so its limit is the one the use is written against.
 * A first purchase is said under the customer's own lock (BEELINK-245): of two orders of one
 * customer placed at once, the second reads the first, and only one is priced as a first purchase.
 */
@Injectable()
export class OrderPlacement {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: OrderStatusMailer,
  ) {}

  async place(placement: Placement): Promise<PlacedOrderRow> {
    const { storeId, status, actor, userId } = placement;
    const store = await this.prisma.store.findUniqueOrThrow({ where: { id: storeId }, select: { paymentMethods: true } });
    const online = placement.paymentChannel === 'ONLINE';
    const installments = placement.installments ?? 1;
    // The shop's own list is of the labels it settles by hand: what Asaas charges is not on it.
    if (!online && !store.paymentMethods.includes(placement.paymentMethod)) {
      throw new BadRequestException(orderError('ORDER_PAYMENT_NOT_ACCEPTED', 'The shop does not take that payment'));
    }

    const lines = await readOrderLines(this.prisma, storeId, placement.items, placement.onSaleOnly);

    const placed = await this.prisma.$transaction(async (tx) => {
      // One instant for the credit it counts and the credit it spends.
      const now = new Date();
      const number = await this.nextNumber(tx, storeId);
      const customerId = await placement.customerOf(tx);
      // The customer's row before the products', the order a like and a cancellation take them in:
      // a like holding the customer while it waits on a product this order holds would otherwise
      // deadlock against the order's own writes to the customer — their books, their credit.
      await lockCustomer(tx, customerId);
      // Before the order is written: a line the stock cannot cover refuses the whole order.
      await takeStock(tx, lines);
      const delivery = await deliveryOf(tx, customerId, placement.fulfillment, placement.addressId, placement.deliveryGiven);
      const delivering = placement.fulfillment === 'DELIVERY';
      const priced = await priceOrder(tx, {
        storeId,
        lines,
        fulfillment: placement.fulfillment,
        deliveryFeeCents: placement.deliveryFeeCents,
        manualDiscountCents: placement.discountCents,
        couponCode: placement.couponCode,
        customer: { id: customerId },
        at: placement.placedAt,
        lock: true,
        cashback: placement.cashbackCents,
        now,
      });
      if (priced.refusal) throw couponRefused(priced.refusal);
      if (priced.cashbackUse?.refusal) throw cashbackRefused(priced.cashbackUse.refusal);
      // A fee not agreed yet leaves the total open: it is held to Asaas's least when its charge is made.
      const short = online && priced.totals.deliveryFeeCents !== null ? belowMinimumOf(priced.totals.totalCents, installments) : null;
      if (short) throw new ConflictException({ ...orderError('ORDER_PAYMENT_BELOW_MINIMUM', 'The order, or one of its instalments, is under the least amount charged online'), details: short });
      if (placement.onlyIfNothingToPay && (priced.totals.totalCents !== 0 || priced.totals.deliveryFeeCents === null)) {
        throw new BadRequestException(orderError('ORDER_PAYMENT_NOT_ACCEPTED', 'The shop does not take that payment'));
      }
      const cashbackUsedCents = priced.cashbackUse?.appliedCents ?? 0;
      const parts = earningPartsOf(lines, priced, cashbackUsedCents);
      // What it will earn, at the shop's rules as they are now (BEELINK-239).
      const cashback = await earningForOrder(tx, storeId, parts);
      // Whom it is credited to, checked now: a link that credits nobody places the order all the same
      // (IMPULSEIA-106); the shopkeeper's own choice is refused aloud instead (IMPULSEIA-107).
      const attribution = placement.affiliateChoice
        ? await chosenAttributionOf(tx, storeId, placement.affiliateChoice)
        : await attributionOf(tx, storeId, placement.affiliateVisit ?? null, now);

      const order = await tx.order.create({
        data: {
          storeId,
          number,
          customerId,
          ...(placement.purchaseSessionId ? { purchaseSessionId: placement.purchaseSessionId, contactEmail: placement.contactEmail ?? null } : {}),
          status,
          fulfillment: placement.fulfillment,
          paymentMethod: placement.paymentMethod,
          paymentChannel: online ? 'ONLINE' : 'OFFLINE',
          paymentInstallments: installments,
          payerDocument: online ? (placement.payerDocument ?? null) : null,
          payerName: online ? (placement.payerName ?? null) : null,
          // A total closed at the checkout is paid within three days of it (BEELINK-206).
          paymentDueAt: online && priced.totals.deliveryFeeCents !== null ? paymentDueAtOf(new Date()) : null,
          ...delivery,
          ...deliveryWindowColumnsOf(delivering ? placement.deliveryWindow : null),
          deliveryDocument: delivering && placement.deliveryCarrier ? (placement.deliveryDocument ?? null) : null,
          ...priced.totals,
          promotionDiscountCents: priced.promotionDiscountCents,
          couponDiscountCents: priced.couponDiscountCents,
          couponCode: priced.coupon?.code ?? null,
          couponKind: priced.coupon?.kind ?? null,
          cashbackEarnedCents: cashback?.earnedCents ?? 0,
          cashbackRateBps: cashback?.rateBps ?? null,
          ...originColumnsOf(placement.origin, placement.marketingConsent),
          affiliateId: attribution?.affiliateId ?? null,
          affiliateVisitAt: attribution?.visitedAt ?? null,
          ...(placement.marketingConsent ? { marketingConsent: { create: placement.marketingConsent } } : {}),
          note: placement.note,
          placedAt: placement.placedAt,
          stockTaken: true,
          items: {
            create: lines.map(({ categoryIds: _categories, cashbackRateBps: _cashback, kitParts, ...line }, position) => ({
              ...line,
              // What went in each kit, as it was named (plan 2026-11-10--kits-monte-seu-kit).
              ...(kitParts ? { kitParts: { create: kitParts.map((part, at) => ({ ...part, position: at })) } } : {}),
              lineTotalCents: line.unitPriceCents * line.quantity,
              discountCents: priced.lineDiscounts[position]!.discountCents,
              promotionId: priced.lineDiscounts[position]!.promotion?.id ?? null,
              promotionName: priced.lineDiscounts[position]!.promotion?.name ?? null,
              position,
            })),
          },
          events: { create: { status, actor, userId } },
        },
        select: { id: true },
      });

      if (delivering && placement.deliveryCarrier) await tx.orderDelivery.create({ data: { orderId: order.id, ...carrierDeliveryOf(placement.deliveryCarrier, placement.deliveryWindow, placement.placedAt) } });
      if (delivering && placement.deliveryByUber) await tx.orderDelivery.create({ data: { orderId: order.id, kind: 'CARRIER', carrier: UBER_CARRIER } });
      if (priced.coupon) await redeemCoupon(tx, priced.coupon.id, order.id, priced.couponDiscountCents);
      if (cashbackUsedCents > 0) await redeemCashback(tx, { storeId, customerId, orderId: order.id, cents: cashbackUsedCents, now });
      if (cashback) await holdOrderCashback(tx, { storeId, customerId, orderId: order.id, earnedCents: cashback.earnedCents, validityDays: cashback.validityDays });
      if (attribution) {
        await holdOrderCommission(tx, { storeId, orderId: order.id, customerId, contactEmail: placement.contactEmail ?? null, attribution, parts, productIds: lines.map((line) => line.productId) });
      }
      await refreshBooks(tx, customerId);
      // The conversation is born with the order, its first status the first line. Told now, whatever
      // day the shopkeeper dated the sale; not news to a customer who placed it themselves.
      await noteOrderStatus(tx, { order: { id: order.id, customerId }, status, at: new Date(), seen: actor === 'CUSTOMER' });
      // A sale the shopkeeper registers is born accepted, which the customer hears of like any move.
      const owed = await oweStatusEmail(tx, { order: { id: order.id, customerId }, status, byCustomer: actor === 'CUSTOMER' });
      // An order settled with the shop is a purchase the moment it is placed (BEELINK-274): what that
      // owes Meta is written with it, and sent by nobody here. One charged online owes it when paid.
      if (actor === 'CUSTOMER' && placement.marketingConsent) await owePurchase(tx, order.id, 'PLACED', placement.placedAt);
      // Only a customer's order waits to be accepted: the shopkeeper's own is born so.
      const auto = await acceptByItself(tx, order.id);
      // Read once everything placing it did is written: its cashback's lot included.
      return { order: await tx.order.findUniqueOrThrow({ where: { id: order.id }, include: ORDER_INCLUDE }), owed: owed || auto.owed };
    });
    if (placed.owed) this.mailer.dispatch();
    return placed.order;
  }

  /**
   * The shop's next order number, taken under the lock of the shop's row until the commit. Raw SQL
   * so the shop's `updatedAt` stays the shopkeeper's: an order is not an edit of the shop.
   */
  private async nextNumber(tx: Tx, storeId: string): Promise<number> {
    const [row] = await tx.$queryRaw<{ orderSequence: number }[]>`
      UPDATE "stores" SET "orderSequence" = "orderSequence" + 1 WHERE "id" = ${storeId}::uuid RETURNING "orderSequence"`;
    return row!.orderSequence;
  }
}
