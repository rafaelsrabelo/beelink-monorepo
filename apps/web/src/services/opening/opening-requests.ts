// Types
import type { OpeningSchedulePayload, OpeningSwitchPayload, StoreOpening } from "@harness-monorepo/contracts"

/** A refusal of the opening's routes, by the API's code. */
export class OpeningError extends Error {
  constructor(readonly errorCode: string) {
    super(errorCode)
    this.name = "OpeningError"
  }
}

/** Declared on every call: `refuseCrossOrigin` answers 415 to a request that does not say it speaks JSON. */
const JSON_HEADERS: Record<string, string> = { "content-type": "application/json" }

async function ask(slug: string, path: "" | "/schedule" | "/switch", body?: OpeningSchedulePayload | OpeningSwitchPayload): Promise<StoreOpening> {
  const response = await fetch(`/api/stores/${encodeURIComponent(slug)}/opening${path}`, { method: body ? "PUT" : "GET", headers: JSON_HEADERS, ...(body ? { body: JSON.stringify(body) } : {}) })
  const payload: unknown = await response.json().catch(() => null)
  if (!response.ok || payload === null) {
    throw new OpeningError(typeof payload === "object" && payload !== null && "errorCode" in payload ? String(payload.errorCode) : "UNKNOWN")
  }
  return payload as StoreOpening
}

export const fetchOpening = (slug: string) => ask(slug, "")
export const saveOpeningSchedule = (slug: string, payload: OpeningSchedulePayload) => ask(slug, "/schedule", payload)
export const switchOpening = (slug: string, payload: OpeningSwitchPayload) => ask(slug, "/switch", payload)
