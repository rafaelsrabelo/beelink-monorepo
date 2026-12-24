// Nest
import { BadGatewayException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';

// Types
import type { RequestUberDeliveryPayload, UberDelivery, UberDeliveryOverview, UberDeliveryQuote } from '@harness-monorepo/contracts';
import type { UberDeliveryModel } from '../../generated/prisma/models.js';

// App
import { PrismaService } from '../../shared/prisma/prisma.service.js';
import { DestinationGeocoder } from '../delivery/destination-geocoder.js';
import { integrationError } from '../integrations/integrations.constants.js';
import { UBER_NOT_SERVED } from '../integrations/uber-direct/uber-checkout-quotes.service.js';
import { uberError, UberDirectAccounts } from '../integrations/uber-direct/uber-direct-accounts.service.js';
import { UberDirectClient, UberRefused, UberUnreachable, type UberPlace } from '../integrations/uber-direct/uber-direct.client.js';
import { shopPlaceOf } from '../integrations/uber-direct/uber-place.js';
import { UBER_CARRIER } from '../orders/order-tracking.js';
import { RealtimePublisher } from '../realtime/realtime-publisher.js';
import { StoresService } from '../stores/stores.service.js';
import { blockersOf, CALL_INCLUDE, dropoffOf, requestOf, type CallOrder } from './uber-delivery-parties.js';
import { factsOf, isActive, UberDeliverySync } from './uber-delivery-sync.js';

/** An opened order asks Uber again no sooner than this: the screen reads it over and over. */
const FRESH_MS = 15_000;

const ACCOUNT_BLOCKED: readonly string[] = ['missing_payment', 'customer_suspended', 'customer_blocked', 'customer_not_found'];

function deliveryOf(row: UberDeliveryModel): UberDelivery {
  const courier = { name: row.courierName, phone: row.courierPhone, vehicle: row.courierVehicle, plate: row.courierPlate };
  return {
    status: row.status,
    feeCents: row.feeCents,
    trackingUrl: row.trackingUrl,
    courier: Object.values(courier).some(Boolean) ? courier : null,
    testMode: row.testMode,
    pickupEta: row.pickupEta?.toISOString() ?? null,
    dropoffEta: row.dropoffEta?.toISOString() ?? null,
    requestedAt: row.requestedAt.toISOString(),
  };
}

/** Uber's no, in bee-link's codes; anything else goes on as it came. */
function translated(error: unknown): unknown {
  if (error instanceof UberUnreachable) return new BadGatewayException(integrationError('INTEGRATION_UNREACHABLE', 'Uber did not answer'));
  if (!(error instanceof UberRefused)) return error;
  if (error.code === 'expired_quote' || error.code === 'used_quote' || error.code === 'mismatched_price_quote') return new ConflictException(uberError('UBER_QUOTE_EXPIRED', 'The price no longer holds: quote again'));
  if (UBER_NOT_SERVED.includes(error.code)) return new ConflictException(uberError('UBER_ADDRESS_NOT_SERVED', 'Uber has nobody to take it there now'));
  if (ACCOUNT_BLOCKED.includes(error.code)) return new ConflictException(uberError('UBER_ACCOUNT_BLOCKED', "The shop's Uber Direct account cannot order"));
  if (error.code === 'noncancelable_delivery') return new ConflictException(uberError('UBER_NOT_CANCELLABLE', 'Uber no longer allows cancelling it'));
  return new ConflictException(uberError('UBER_REFUSED', error.message));
}

/**
 * An order's courier, called at the shop's own Uber Direct account: what one costs now, the call at
 * that very price, how it goes, and its cancellation. Calling spends the shop's money, so it is only
 * ever the shopkeeper's gesture.
 *
 * Two presses on one order take turns, in this process, which is the one that serves the API: the
 * second finds the courier the first called. A press after an answer that was lost carries the same
 * idempotency key, and Uber gives back the delivery it already made.
 */
@Injectable()
export class UberDeliveries {
  private readonly logger = new Logger(UberDeliveries.name);
  private readonly turns = new Map<string, Promise<unknown>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly stores: StoresService,
    private readonly accounts: UberDirectAccounts,
    private readonly uber: UberDirectClient,
    private readonly geocoder: DestinationGeocoder,
    private readonly sync: UberDeliverySync,
    private readonly realtime: RealtimePublisher,
  ) {}

  /** How the call stands, asked of Uber when what is known is old. Uber not answering leaves what is known. */
  async overview(storeSlug: string, userId: string, number: number): Promise<UberDeliveryOverview> {
    const storeId = await this.stores.ownedStoreId(storeSlug, userId);
    const row = (await this.orderOf(storeId, number)).uberDelivery;
    if (row && isActive(row.status) && Date.now() - row.checkedAt.getTime() > FRESH_MS) {
      await this.sync.read(row).catch((error: unknown) => this.logger.warn({ storeId, number, reason: error instanceof Error ? error.message : 'unknown' }, 'Could not read a courier at Uber'));
    }
    return this.overviewOf(storeId, number);
  }

  async quote(storeSlug: string, userId: string, number: number): Promise<UberDeliveryQuote> {
    const storeId = await this.stores.ownedStoreId(storeSlug, userId);
    const order = await this.callable(storeId, number);
    const point = await this.pointOf(order);
    try {
      const quote = await this.accounts.using(storeId, (access) => this.uber.quote(access, shopPlaceOf(order.store)!, dropoffOf(order, point)!));
      return { quoteId: quote.id, feeCents: quote.feeCents, minutes: quote.minutes, expiresAt: quote.expiresAt?.toISOString() ?? null };
    } catch (error) {
      throw translated(error);
    }
  }

  async request(storeSlug: string, userId: string, number: number, payload: RequestUberDeliveryPayload): Promise<UberDeliveryOverview> {
    const storeId = await this.stores.ownedStoreId(storeSlug, userId);
    return this.inTurn(`${storeId}:${number}`, () => this.requestNow(storeId, number, payload.quoteId));
  }

  async cancel(storeSlug: string, userId: string, number: number): Promise<UberDeliveryOverview> {
    const storeId = await this.stores.ownedStoreId(storeSlug, userId);
    return this.inTurn(`${storeId}:${number}`, async () => {
      const row = (await this.orderOf(storeId, number)).uberDelivery;
      if (!row) throw new NotFoundException(uberError('UBER_NOT_FOUND', 'No courier was called for this order'));
      if (isActive(row.status)) await this.cancelNow(row);
      return this.overviewOf(storeId, number);
    });
  }

  /** The call taken back at Uber, then read there: Uber says how it ended, and what it charged. */
  async cancelNow(row: UberDeliveryModel): Promise<void> {
    try {
      await this.accounts.using(row.storeId, (access) => this.uber.cancel(access, row.providerId));
    } catch (error) {
      throw translated(error);
    }
    await this.sync.read(row).catch((error: unknown) => {
      // Cancelled for certain; the routine reads the rest.
      this.logger.warn({ storeId: row.storeId, reason: error instanceof Error ? error.message : 'unknown' }, 'Could not read a cancelled courier at Uber');
    });
  }

  private async requestNow(storeId: string, number: number, quoteId: string): Promise<UberDeliveryOverview> {
    const standing = (await this.orderOf(storeId, number)).uberDelivery;
    if (standing && isActive(standing.status)) return this.overviewOf(storeId, number);

    const order = await this.callable(storeId, number);
    const point = await this.pointOf(order);
    const attempt = standing ? standing.attempt + 1 : 1;
    let testMode = false;
    const state = await this.accounts
      .using(storeId, async (access, account) => {
        testMode = account.testMode;
        try {
          return await this.uber.create(access, requestOf(order, point, { quoteId, attempt, simulated: account.testMode }));
        } catch (error) {
          // The courier of a call whose answer was lost: theirs is the delivery that stands.
          if (error instanceof UberRefused && error.code === 'duplicate_delivery' && error.deliveryId) return this.uber.delivery(access, error.deliveryId);
          throw error;
        }
      })
      .catch((error: unknown) => {
        throw translated(error);
      });

    const facts = { ...factsOf(state), status: state.status ?? ('PENDING' as const), feeCents: state.feeCents ?? 0 };
    const chosenAtCheckout = standing?.chosenAtCheckout ?? order.delivery?.carrier === UBER_CARRIER;
    const call = {
      storeId,
      providerId: state.id,
      attempt,
      testMode,
      chosenAtCheckout,
      requestedAt: new Date(),
      // Nothing of a call before this one stands for it.
      trackingUrl: null,
      courierName: null,
      courierPhone: null,
      courierVehicle: null,
      courierPlate: null,
      pickupEta: null,
      dropoffEta: null,
      ...facts,
    };
    // Who brings it, and where the customer follows them: what the order said of its delivery is replaced.
    const record = { kind: 'CARRIER' as const, carrier: UBER_CARRIER, service: null, carrierServiceId: null, trackingCode: null, trackingUrl: call.trackingUrl, estimateFrom: null, estimateTo: null };
    await this.prisma.$transaction([
      this.prisma.uberDelivery.upsert({ where: { orderId: order.id }, create: { orderId: order.id, ...call }, update: call }),
      this.prisma.orderDelivery.upsert({ where: { orderId: order.id }, create: { orderId: order.id, ...record }, update: record }),
    ]);
    this.realtime.publish({ storeId, customerId: null }, { type: 'order.courier', orderNumber: number });
    return this.overviewOf(storeId, number);
  }

  /** The order, once nothing keeps a courier from being called for it. */
  private async callable(storeId: string, number: number): Promise<CallOrder> {
    const [order, account] = await Promise.all([this.orderOf(storeId, number), this.accounts.standing(storeId)]);
    const blockers = blockersOf(order, account.status);
    if (blockers.length) throw new ConflictException(uberError('UBER_NOT_AVAILABLE', 'A courier cannot be called for this order', { blockers }));
    return order;
  }

  private async overviewOf(storeId: string, number: number): Promise<UberDeliveryOverview> {
    const [order, account] = await Promise.all([this.orderOf(storeId, number), this.accounts.standing(storeId)]);
    return {
      delivery: order.uberDelivery ? deliveryOf(order.uberDelivery) : null,
      blockers: blockersOf(order, account.status),
      chosenAtCheckout: order.uberDelivery?.chosenAtCheckout ?? order.delivery?.carrier === UBER_CARRIER,
      collectsPayment: order.paymentChannel === 'OFFLINE',
    };
  }

  private async orderOf(storeId: string, number: number): Promise<CallOrder> {
    const order = await this.prisma.order.findUnique({ where: { storeId_number: { storeId, number } }, include: CALL_INCLUDE });
    if (!order) throw new NotFoundException({ errorCode: 'ORDER_NOT_FOUND', message: `No order #${number} in this shop` });
    return order;
  }

  /** The door on the map, from the geocoder the checkout quoted with. */
  private pointOf(order: CallOrder): Promise<UberPlace['point']> {
    return this.geocoder.locate({ zipCode: order.deliveryZipCode?.replace(/\D/g, '') ?? '', street: order.deliveryStreet, number: order.deliveryNumber, neighborhood: order.deliveryNeighborhood, city: order.deliveryCity, state: order.deliveryState });
  }

  private async inTurn<T>(key: string, step: () => Promise<T>): Promise<T> {
    const before = this.turns.get(key) ?? Promise.resolve();
    const mine = before.catch(() => undefined).then(step);
    this.turns.set(key, mine);
    try {
      return await mine;
    } finally {
      if (this.turns.get(key) === mine) this.turns.delete(key);
    }
  }
}
