// Nest
import { Injectable } from '@nestjs/common';

// Types
import type { UberCourier, UberDeliveryStatus } from '@harness-monorepo/contracts';

const TOKEN_URL = 'https://auth.uber.com/oauth/v2/token';
const API_URL = 'https://api.uber.com';
const SCOPE = 'eats.deliveries';

const TIMEOUT_MS = 10_000;
/** A checkout waits on this one: past it, the list goes out without Uber. */
export const UBER_QUOTE_TIMEOUT_MS = 4_000;

/** The three keys of a shop's Uber Direct account. */
export interface UberKeys {
  customerId: string;
  clientId: string;
  clientSecret: string;
}

/** What every call but the token's is made with. */
export interface UberAccess {
  customerId: string;
  accessToken: string;
}

export interface UberToken {
  accessToken: string;
  /** 30 days at Uber. */
  expiresInSeconds: number;
}

/** One end of a delivery. */
export interface UberPlace {
  street: string;
  complement: string | null;
  city: string;
  state: string;
  zipCode: string;
  /** The map's guess at the door, sent only when Uber cannot place the address as written. */
  point: { latitude: number; longitude: number } | null;
}

export interface UberQuote {
  id: string;
  feeCents: number;
  /** Minutes until it is at the customer's. */
  minutes: number | null;
  expiresAt: Date | null;
}

export interface UberContact {
  name: string;
  /** `+` and digits. */
  phone: string;
  notes: string | null;
}

export interface UberDeliveryRequest {
  quoteId: string;
  pickup: UberPlace & UberContact;
  dropoff: UberPlace & UberContact;
  items: readonly { name: string; quantity: number; priceCents: number }[];
  /** The order's number at the shop, which the courier asks for at the counter. */
  reference: string;
  totalCents: number;
  /** The same key never makes a second delivery. */
  idempotencyKey: string;
  /** Uber's Robo Courier walks the delivery through: test keys only. */
  simulated: boolean;
}

export interface UberDeliveryState {
  id: string;
  /** Null for a status this version does not know: what was known stands. */
  status: UberDeliveryStatus | null;
  feeCents: number | null;
  trackingUrl: string | null;
  courier: UberCourier | null;
  pickupEta: Date | null;
  dropoffEta: Date | null;
}

/** Uber answered, and said no. `code` is its own stable word. */
export class UberRefused extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    /** The delivery a `duplicate_delivery` names. */
    readonly deliveryId: string | null = null,
  ) {
    super(`Uber refused (${status}): ${code}`);
  }
}

/** Uber did not answer, or failed: nothing is known of what it did. */
export class UberUnreachable extends Error {}

const STATUSES: Record<string, UberDeliveryStatus> = {
  pending: 'PENDING',
  pickup: 'PICKUP',
  pickup_complete: 'PICKED_UP',
  dropoff: 'DROPOFF',
  delivered: 'DELIVERED',
  canceled: 'CANCELLED',
  returned: 'RETURNED',
};

/** Uber's words for an address it could not place, or a request that lacks the point some regions ask for. */
const UNPLACED: readonly string[] = ['invalid_params', 'unknown_location', 'address_undeliverable'];
/** The quotes remembered as made with the points: more than any shop calls within the fifteen minutes one lasts. */
const POINTED_MAX = 1_000;

const textOf = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null);
const centsOf = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

function dateOf(value: unknown): Date | null {
  const date = typeof value === 'string' ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

/** An address as Uber takes it: JSON inside a string. */
function addressOf(place: UberPlace): string {
  return JSON.stringify({ street_address: [place.street, place.complement ?? ''], city: place.city, state: place.state, zip_code: place.zipCode, country: 'BR' });
}

function placeOf(end: 'pickup' | 'dropoff', place: UberPlace, pointed: boolean): Record<string, unknown> {
  return {
    [`${end}_address`]: addressOf(place),
    ...(pointed && place.point ? { [`${end}_latitude`]: place.point.latitude, [`${end}_longitude`]: place.point.longitude } : {}),
  };
}

function contactOf(end: 'pickup' | 'dropoff', contact: UberContact): Record<string, unknown> {
  return { [`${end}_name`]: contact.name, [`${end}_phone_number`]: contact.phone, ...(contact.notes ? { [`${end}_notes`]: contact.notes.slice(0, 280) } : {}) };
}

function stateOf(answer: unknown): UberDeliveryState {
  const body = (answer ?? {}) as Record<string, unknown>;
  const id = textOf(body.id);
  if (!id) throw new UberUnreachable('Uber answered a delivery without an id');
  const courier = body.courier && typeof body.courier === 'object' ? (body.courier as Record<string, unknown>) : null;
  return {
    id,
    status: STATUSES[String(body.status)] ?? null,
    feeCents: centsOf(body.fee),
    trackingUrl: textOf(body.tracking_url),
    courier: courier ? { name: textOf(courier.name), phone: textOf(courier.phone_number), vehicle: textOf(courier.vehicle_type), plate: textOf(courier.vehicle_license_plate) } : null,
    pickupEta: dateOf(body.pickup_eta),
    dropoffEta: dateOf(body.dropoff_eta),
  };
}

/**
 * Uber Direct over HTTP (https://developer.uber.com/docs/deliveries), with a shop's own keys. A
 * provider of its own, so a test stands a fake Uber in its place. Nothing here keeps or logs a key.
 *
 * Uber places the addresses itself, from what is written, as its own app does: a point of ours that
 * is streets away changes the distance, and with it the price. The points go only once it could not.
 */
@Injectable()
export class UberDirectClient {
  private readonly pointedQuotes = new Set<string>();

  async token(keys: UberKeys): Promise<UberToken> {
    const body = new URLSearchParams({ client_id: keys.clientId, client_secret: keys.clientSecret, grant_type: 'client_credentials', scope: SCOPE });
    const answer = (await this.call(TOKEN_URL, { method: 'POST', body, headers: {} }, TIMEOUT_MS)) as Record<string, unknown> | null;
    const accessToken = textOf(answer?.access_token);
    if (!accessToken) throw new UberUnreachable('Uber answered the token request without a token');
    return { accessToken, expiresInSeconds: typeof answer?.expires_in === 'number' ? answer.expires_in : 60 * 60 };
  }

  /** Whether the customer ID is the keys' own: its deliveries are read, and Uber refuses another's. */
  async check(access: UberAccess): Promise<void> {
    await this.asking(access, 'GET', '/deliveries?limit=1');
  }

  async quote(access: UberAccess, from: UberPlace, to: UberPlace): Promise<UberQuote> {
    const until = Date.now() + UBER_QUOTE_TIMEOUT_MS;
    const { answer: raw, pointed } = await this.placing([from, to], false, (withPoints) =>
      this.asking(access, 'POST', '/delivery_quotes', { ...placeOf('pickup', from, withPoints), ...placeOf('dropoff', to, withPoints) }, Math.max(1, until - Date.now())),
    );
    const answer = raw as Record<string, unknown> | null;
    const id = textOf(answer?.id);
    const feeCents = centsOf(answer?.fee);
    if (!id || feeCents === null) throw new UberUnreachable('Uber answered a quote without a price');
    if (pointed) this.rememberPointed(id);
    return { id, feeCents, minutes: centsOf(answer?.duration), expiresAt: dateOf(answer?.expires) };
  }

  async create(access: UberAccess, request: UberDeliveryRequest): Promise<UberDeliveryState> {
    // The two ends as the quote had them: Uber holds its price to the same addresses.
    const { answer } = await this.placing([request.pickup, request.dropoff], this.pointedQuotes.has(request.quoteId), (withPoints) =>
      this.asking(access, 'POST', '/deliveries', {
        quote_id: request.quoteId,
        ...placeOf('pickup', request.pickup, withPoints),
        ...contactOf('pickup', request.pickup),
        ...placeOf('dropoff', request.dropoff, withPoints),
        ...contactOf('dropoff', request.dropoff),
        manifest_reference: request.reference,
        manifest_total_value: request.totalCents,
        // `small` is what keeps a motorcycle eligible: Uber picks the vehicle by the items' size.
        manifest_items: request.items.map((item) => ({ name: item.name, quantity: item.quantity, price: item.priceCents, size: 'small' })),
        deliverable_action: 'deliverable_action_meet_at_door',
        undeliverable_action: 'return',
        idempotency_key: request.idempotencyKey,
        ...(request.simulated ? { test_specifications: { robo_courier_specification: { mode: 'auto' } } } : {}),
      }),
    );
    return stateOf(answer);
  }

  async delivery(access: UberAccess, id: string): Promise<UberDeliveryState> {
    return stateOf(await this.asking(access, 'GET', `/deliveries/${encodeURIComponent(id)}`));
  }

  async cancel(access: UberAccess, id: string): Promise<void> {
    await this.asking(access, 'POST', `/deliveries/${encodeURIComponent(id)}/cancel`, {});
  }

  /** Sends the two ends as written; refused for want of a place, once more with the points there are. */
  private async placing(ends: readonly UberPlace[], pointed: boolean, send: (withPoints: boolean) => Promise<unknown>): Promise<{ answer: unknown; pointed: boolean }> {
    try {
      return { answer: await send(pointed), pointed };
    } catch (error) {
      if (pointed || !(error instanceof UberRefused) || !UNPLACED.includes(error.code) || !ends.some((end) => end.point)) throw error;
      return { answer: await send(true), pointed: true };
    }
  }

  private rememberPointed(quoteId: string): void {
    this.pointedQuotes.add(quoteId);
    // A Set keeps its insertion order: the first one is the oldest.
    if (this.pointedQuotes.size > POINTED_MAX) this.pointedQuotes.delete(this.pointedQuotes.values().next().value!);
  }

  private asking(access: UberAccess, method: 'GET' | 'POST', path: string, body?: object, timeoutMs = TIMEOUT_MS): Promise<unknown> {
    const url = `${API_URL}/v1/customers/${encodeURIComponent(access.customerId)}${path}`;
    const headers = { authorization: `Bearer ${access.accessToken}`, ...(body ? { 'content-type': 'application/json' } : {}) };
    return this.call(url, { method, headers, body: body ? JSON.stringify(body) : undefined }, timeoutMs);
  }

  /** One request, answered: a 4xx is Uber's no; no answer, a 408, a 429 or a 5xx is not knowing. */
  private async call(url: string, init: { method: string; headers: Record<string, string>; body?: string | URLSearchParams }, timeoutMs: number): Promise<unknown> {
    const response = await fetch(url, { ...init, headers: { accept: 'application/json', ...init.headers }, signal: AbortSignal.timeout(timeoutMs) }).catch((error: unknown) => {
      throw new UberUnreachable(error instanceof Error ? error.message : 'Uber did not answer');
    });
    const answer: unknown = await response.json().catch(() => null);
    if (response.ok) return answer;
    if (response.status >= 500 || response.status === 408 || response.status === 429) throw new UberUnreachable(`Uber failed (${response.status})`);

    // Its code, never the request: a refused token request carries the secret in its body.
    const { code, error, metadata } = (answer ?? {}) as { code?: unknown; error?: unknown; metadata?: { delivery_id?: unknown } };
    throw new UberRefused(response.status, textOf(code) ?? textOf(error) ?? 'unknown', textOf(metadata?.delivery_id));
  }
}
