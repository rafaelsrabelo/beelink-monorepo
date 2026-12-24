// Nest
import { Injectable } from '@nestjs/common';

// Types
import type { ShippingDestination, ShippingOption, ShippingQuote, ShippingQuotePayload } from '@harness-monorepo/contracts';

// App
import { PrismaService } from '../../shared/prisma/prisma.service.js';
import { CarrierQuotes, type CarrierCartItem, type CarrierQuoteRead } from '../integrations/melhor-envio/carrier-quote.service.js';
import { UberCheckoutQuotes, type UberQuoteRead } from '../integrations/uber-direct/uber-checkout-quotes.service.js';
import { readOrderLines, type OrderLine } from '../orders/order-lines.js';
import { priceOrder, type PricedOrder } from '../orders/order-pricing.js';
import { StoresService } from '../stores/stores.service.js';
import { DeliveryService } from './delivery.service.js';
import { DestinationGeocoder, type Destination } from './destination-geocoder.js';
import type { GeoPoint } from './distance.js';
import { ownDeliveryOf, pickupOf } from './own-delivery.js';

function destinationOf(input: ShippingDestination): Destination {
  const text = (value: string | null | undefined) => value?.trim() || null;
  return {
    zipCode: input.zipCode.replace(/\D/g, ''),
    street: text(input.street),
    number: text(input.number),
    neighborhood: text(input.neighborhood),
    city: text(input.city),
    state: text(input.state)?.toUpperCase() ?? null,
  };
}

/** The cart as the shop prices it: the products after promotions, and each line as a carrier insures it. */
export interface PricedCart {
  productsCents: number;
  items: CarrierCartItem[];
}

/**
 * A cart priced, as the shipping quote reads it: the products' total after promotions is what a free
 * delivery is measured against, and each line's paid unit is what a carrier insures.
 */
export function pricedCartOf(lines: readonly OrderLine[], priced: Pick<PricedOrder, 'lineDiscounts' | 'totals' | 'promotionDiscountCents'>): PricedCart {
  const items = lines.map((line, index) => {
    const paidCents = line.unitPriceCents * line.quantity - priced.lineDiscounts[index]!.discountCents;
    return { variantId: line.variantId, quantity: line.quantity, unitValueCents: Math.round(paidCents / line.quantity) };
  });
  return { productsCents: priced.totals.subtotalCents - priced.promotionDiscountCents, items };
}

const NO_CARRIERS: CarrierQuoteRead = { verdict: { status: 'OFF' }, options: [] };
const NO_UBER: UberQuoteRead = { verdict: { status: 'OFF' }, option: null };

/**
 * What a shop offers to get a cart to an address (BEELINK-176), at its two doors: the shop window's —
 * the checkout and the product page — and the panel's, which registers sales of drafts too. The
 * products are priced here, never taken from the page; the address is placed on the map only when a
 * band needs the distance, or Uber the point; and the carriers (BEELINK-185) are asked at the same time, only of a shop
 * that switched them on.
 */
@Injectable()
export class ShippingQuotes {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stores: StoresService,
    private readonly delivery: DeliveryService,
    private readonly geocoder: DestinationGeocoder,
    private readonly carriers: CarrierQuotes,
    private readonly uber: UberCheckoutQuotes,
  ) {}

  async forShopWindow(storeSlug: string, payload: ShippingQuotePayload): Promise<ShippingQuote> {
    return this.quote(await this.stores.publicStoreId(storeSlug), payload, true);
  }

  async forPanel(storeSlug: string, userId: string, payload: ShippingQuotePayload): Promise<ShippingQuote> {
    return this.quote(await this.stores.ownedStoreId(storeSlug, userId), payload, false);
  }

  private async quote(storeId: string, payload: ShippingQuotePayload, onSaleOnly: boolean): Promise<ShippingQuote> {
    return this.forCart(storeId, payload.destination, await this.pricedCart(storeId, payload, onSaleOnly));
  }

  /** The same quote for a cart its caller priced already — an order being quoted or placed (BEELINK-178), priced as its customer's. */
  async forCart(storeId: string, to: ShippingDestination, cart: PricedCart): Promise<ShippingQuote> {
    const [rules, shop] = await Promise.all([this.delivery.forStore(storeId), this.shopPoint(storeId)]);
    const destination = destinationOf(to);
    const measured = rules.ownDeliveryEnabled && rules.bands.length > 0 && shop !== null;

    // One place on the map for both that read it, and Uber waits on it alone.
    const placed = measured || rules.uberDirectEnabled ? this.geocoder.locate(destination) : Promise.resolve(null);
    const [point, uber, carriers] = await Promise.all([
      placed,
      rules.uberDirectEnabled ? placed.then((at) => this.uber.forAddress(storeId, destination, at)) : NO_UBER,
      rules.carriersEnabled ? this.carriers.forCart(storeId, destination.zipCode, cart.items) : NO_CARRIERS,
    ]);

    const own = ownDeliveryOf(rules, shop, point, cart.productsCents);
    const options = [own.option, uber.option, ...carriers.options, pickupOf(rules)].filter((option): option is ShippingOption => option !== null);
    return { options, ownDelivery: own.verdict, carriers: carriers.verdict, uberDirect: uber.verdict, productsCents: cart.productsCents };
  }

  private async shopPoint(storeId: string): Promise<GeoPoint | null> {
    const row = await this.prisma.store.findUniqueOrThrow({ where: { id: storeId }, select: { latitude: true, longitude: true } });
    return row.latitude !== null && row.longitude !== null ? { latitude: row.latitude.toNumber(), longitude: row.longitude.toNumber() } : null;
  }

  /** The cart after the shop's promotions, as a visitor's cart reads them. */
  private async pricedCart(storeId: string, payload: ShippingQuotePayload, onSaleOnly: boolean): Promise<PricedCart> {
    const lines = await readOrderLines(this.prisma, storeId, payload.items, onSaleOnly);
    const priced = await priceOrder(this.prisma, { storeId, lines, fulfillment: 'DELIVERY', deliveryFeeCents: null, manualDiscountCents: 0, couponCode: null, customer: null, at: new Date(), lock: false });
    return pricedCartOf(lines, priced);
  }
}
