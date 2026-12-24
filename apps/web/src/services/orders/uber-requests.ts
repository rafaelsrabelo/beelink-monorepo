// Types
import type { RequestUberDeliveryPayload, UberDeliveryOverview, UberDeliveryQuote } from "@harness-monorepo/contracts"

// App
import { OrderRequestError } from "./order-requests"

/** Declared on every call: `refuseCrossOrigin` answers 415 to a request that does not say it speaks JSON. */
const JSON_HEADERS: Record<string, string> = { "content-type": "application/json" }

const uberPath = (slug: string, number: number) => `/api/stores/${encodeURIComponent(slug)}/orders/${number}/uber`

async function ask<T>(path: string, method: "GET" | "POST" | "DELETE", body?: object): Promise<T> {
  const response = await fetch(path, { method, headers: JSON_HEADERS, ...(body ? { body: JSON.stringify(body) } : {}) })
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok || payload === null) {
    throw new OrderRequestError(typeof payload === "object" && payload !== null && "errorCode" in payload ? String(payload.errorCode) : "UNKNOWN")
  }
  return payload as T
}

export function fetchOrderUber(slug: string, number: number): Promise<UberDeliveryOverview> {
  return ask(uberPath(slug, number), "GET")
}

export function quoteOrderUber(slug: string, number: number): Promise<UberDeliveryQuote> {
  return ask(`${uberPath(slug, number)}/quote`, "POST", {})
}

export function callOrderUber(slug: string, number: number, payload: RequestUberDeliveryPayload): Promise<UberDeliveryOverview> {
  return ask(uberPath(slug, number), "POST", payload)
}

export function cancelOrderUber(slug: string, number: number): Promise<UberDeliveryOverview> {
  return ask(uberPath(slug, number), "DELETE")
}
