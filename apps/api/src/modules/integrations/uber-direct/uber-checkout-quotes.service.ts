// Nest
import { HttpException, Injectable, Logger } from '@nestjs/common';

// Types
import type { ShippingOption, UberDirectVerdict } from '@harness-monorepo/contracts';

// App
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import { AsaasAcceptance } from '../asaas/asaas-acceptance.js';
import { UberDirectAccounts } from './uber-direct-accounts.service.js';
import { UberDirectClient, UberRefused, UberUnreachable } from './uber-direct.client.js';
import { SHOP_PLACE, shopPlaceOf, uberPlaceOf, type AddressParts } from './uber-place.js';

export interface UberQuoteRead {
  verdict: UberDirectVerdict;
  option: ShippingOption | null;
}

/**
 * The checkout asks again at every change, and the order is placed at the price it showed: the price
 * holds this long, within the fifteen minutes Uber's own quote does.
 */
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 2_000;
/** Uber's estimate is one number, and a window is what the shop window promises. */
const WINDOW_SLACK_MINUTES = 15;

/** Uber's words for an address it does not go to, or has nobody near. */
export const UBER_NOT_SERVED: readonly string[] = ['address_undeliverable', 'address_undeliverable_limited_couriers', 'unknown_location'];

const none = (status: 'OFF' | 'NOT_SERVED' | 'UNAVAILABLE'): UberQuoteRead => ({ verdict: { status }, option: null });

/**
 * What Uber charges to take an order from the shop to an address, for the checkout. It never fails a
 * quote: Uber slow, down or refusing the keys answers `UNAVAILABLE`, and the shop's other ways stand. Its courier takes
 * no payment, so a shop that charges nothing online now has no Uber to offer.
 */
@Injectable()
export class UberCheckoutQuotes {
  private readonly logger = new Logger(UberCheckoutQuotes.name);
  private readonly cache = new Map<string, { option: ShippingOption; at: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: UberDirectAccounts,
    private readonly uber: UberDirectClient,
    private readonly acceptance: AsaasAcceptance,
  ) {}

  async forAddress(storeId: string, destination: AddressParts, point: { latitude: number; longitude: number } | null, now = Date.now()): Promise<UberQuoteRead> {
    const [{ status }, takes, shop] = await Promise.all([this.accounts.standing(storeId), this.acceptance.of(storeId), this.prisma.store.findUniqueOrThrow({ where: { id: storeId }, select: SHOP_PLACE })]);
    if (status === 'DISCONNECTED' || !takes.connected || !(takes.pix || takes.card)) return none('OFF');
    if (status !== 'CONNECTED') return none('UNAVAILABLE');

    const from = shopPlaceOf(shop);
    const to = uberPlaceOf(destination, point);
    if (!from) return none('UNAVAILABLE');
    if (!to) return none('NOT_SERVED');

    const key = JSON.stringify([storeId, from, to]);
    const hit = this.cache.get(key);
    if (hit && now - hit.at < CACHE_TTL_MS) return { verdict: { status: 'QUOTED' }, option: hit.option };

    try {
      const quote = await this.accounts.using(storeId, (access) => this.uber.quote(access, from, to));
      const window = quote.minutes === null ? null : { unit: 'MINUTES' as const, from: quote.minutes, to: quote.minutes + WINDOW_SLACK_MINUTES };
      const option: ShippingOption = { kind: 'UBER_DIRECT', carrier: null, feeCents: quote.feeCents, window, freeAbove: false };
      this.cache.delete(key);
      this.cache.set(key, { option, at: now });
      // A Map keeps its insertion order: the first key is the one written longest ago.
      if (this.cache.size > CACHE_MAX) this.cache.delete(this.cache.keys().next().value!);
      return { verdict: { status: 'QUOTED' }, option };
    } catch (error) {
      if (error instanceof UberRefused && UBER_NOT_SERVED.includes(error.code)) return none('NOT_SERVED');
      if (!(error instanceof UberRefused) && !(error instanceof UberUnreachable) && !(error instanceof HttpException)) throw error;
      this.logger.warn({ storeId, reason: error.message }, 'Uber did not quote an address');
      return none('UNAVAILABLE');
    }
  }
}
