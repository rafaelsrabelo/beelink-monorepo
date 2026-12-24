// Types
import type { PublicStore } from "@harness-monorepo/contracts"

// UI
import { closedSentenceOf } from "@harness-monorepo/ui/lib/opening"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

/** A shop that takes no orders now: what its window says, and when that stops holding (null, when its owner opens it). */
export interface ShopClosed {
  sentence: string
  opensAt: string | null
}

/** Null while the shop takes orders. Worked out by the server: "hoje" read off the browser's clock too could differ, and hydration would say so. */
export function shopClosedOf(store: Pick<PublicStore, "opening">, locale: string, messages: UiMessages, now: Date = new Date()): ShopClosed | null {
  const { opening } = store
  if (!opening || opening.open) return null
  return { sentence: closedSentenceOf(opening, now, locale, messages), opensAt: opening.opensAt }
}
