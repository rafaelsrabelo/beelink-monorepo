// Types
import type { UberDirectConnection } from "@harness-monorepo/contracts"
import type { UberDirectCardView } from "@harness-monorepo/ui/lib/integrations"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

type Errors = UiMessages["integrations"]["uberDirect"]["errors"]

/** Uber Direct itself, where a shop opens its account and copies its keys. A link only: nothing of Uber's is loaded here. */
export const UBER_DIRECT_HOME = "https://direct.uber.com/"

export function uberDirectCardOf({ available, status, testMode, connectedAt }: UberDirectConnection, locale = "pt-BR"): UberDirectCardView {
  const day = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" })
  return { available, status, testMode, connectedAt, connectedOn: connectedAt ? day.format(new Date(connectedAt)) : null }
}

/** Own keys only, so a code that names a member of `Object` reads as any unknown one. */
export function uberDirectErrorOf(code: string, text: Errors): string {
  return Object.hasOwn(text, code) ? text[code as keyof Errors] : text.UNKNOWN
}
