/* ── a shop's own Uber Direct account, and an order's courier called through it ── */

// Types
import type { IntegrationStatus } from "./integration.js";

/** `GET /stores/:slug/integrations/uber-direct`: the shop's connection. Never the keys. */
export interface UberDirectConnection {
  /** This deployment can seal keys; without that nothing can be connected. */
  available: boolean;
  status: IntegrationStatus;
  /** The keys are of Uber's test mode: couriers are simulated, and nobody comes. */
  testMode: boolean;
  /** ISO-8601; null while disconnected. */
  connectedAt: string | null;
}

/** `POST /stores/:slug/integrations/uber-direct`: the three keys of Uber Direct's Developer tab. */
export interface UberDirectConnectPayload {
  customerId: string;
  clientId: string;
  clientSecret: string;
  testMode: boolean;
}

/** Where a call stands at Uber. `DELIVERED`, `CANCELLED` and `RETURNED` are its ends. */
export type UberDeliveryStatus = "PENDING" | "PICKUP" | "PICKED_UP" | "DROPOFF" | "DELIVERED" | "CANCELLED" | "RETURNED";

/** Who is coming, once Uber found someone. Uber may leave any of it out. */
export interface UberCourier {
  name: string | null;
  phone: string | null;
  /** Uber's own word: "motorcycle", "car", "bicycle"… */
  vehicle: string | null;
  plate: string | null;
}

/** The last courier called for an order. */
export interface UberDelivery {
  status: UberDeliveryStatus;
  /** What Uber charges the shop. */
  feeCents: number;
  /** Uber's page to follow the courier on. */
  trackingUrl: string | null;
  courier: UberCourier | null;
  testMode: boolean;
  /** When Uber expects the courier at the shop and at the customer, ISO-8601. */
  pickupEta: string | null;
  dropoffEta: string | null;
  /** ISO-8601. */
  requestedAt: string;
}

/** What keeps a courier from being called for an order. */
export type UberDeliveryBlocker =
  | "NOT_CONNECTED"
  | "NEEDS_RECONNECT"
  | "NOT_DELIVERY"
  /** The shop has not accepted it yet. */
  | "ORDER_NOT_ACCEPTED"
  /** The shop does not hold its money: to be settled on delivery, or charged online and not paid. Uber's courier takes no payment. */
  | "ORDER_NOT_PAID"
  /** Delivered or cancelled. */
  | "ORDER_CLOSED"
  | "SHOP_ADDRESS_INCOMPLETE"
  | "SHOP_PHONE_MISSING"
  | "CUSTOMER_PHONE_MISSING"
  | "CUSTOMER_ADDRESS_INCOMPLETE";

/** `GET /stores/:slug/orders/:number/uber`. */
export interface UberDeliveryOverview {
  delivery: UberDelivery | null;
  /** Empty: a courier can be called. */
  blockers: UberDeliveryBlocker[];
  /** The customer chose and paid for this way at the checkout. */
  chosenAtCheckout: boolean;
}

/** `POST /stores/:slug/orders/:number/uber/quote`: what a courier costs the shop now. */
export interface UberDeliveryQuote {
  quoteId: string;
  feeCents: number;
  /** Minutes until it is at the customer's; null when Uber did not say. */
  minutes: number | null;
  /** ISO-8601: past it the price no longer holds. */
  expiresAt: string | null;
}

/** `POST /stores/:slug/orders/:number/uber`: the courier called, at the price of a quote just seen. */
export interface RequestUberDeliveryPayload {
  quoteId: string;
}

export type UberDirectErrorCode =
  /** A key missing, with spaces, or longer than any key. */
  | "UBER_KEYS_INVALID"
  /** `details.blockers` says why (`UberDeliveryBlocker`). */
  | "UBER_NOT_AVAILABLE"
  | "UBER_QUOTE_EXPIRED"
  /** Uber does not serve the address, or has nobody near it now. */
  | "UBER_ADDRESS_NOT_SERVED"
  /** The account cannot order: no billing set up, suspended or blocked. */
  | "UBER_ACCOUNT_BLOCKED"
  | "UBER_REFUSED"
  | "UBER_NOT_FOUND"
  | "UBER_NOT_CANCELLABLE"
  /** The keys cannot be changed or removed with a courier on the way. */
  | "UBER_DELIVERY_ACTIVE";
