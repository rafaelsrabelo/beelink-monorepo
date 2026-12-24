// Locales
import { format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Lib
import { SHOP_TIME_ZONE, wallTimeOf } from "./shop-time"

/** Whether a shop takes orders now and when that next changes, as the API tells it. */
export interface OpeningNow {
  open: boolean
  opensAt: string | null
  closesAt: string | null
}

/** How the owner asks for the shop to open or close by hand. */
export interface OpeningTurn {
  to: "OPEN" | "CLOSED"
  minutes?: number
  untilReopened?: boolean
}

export interface OpeningFormWindow {
  /** What the field holds: "HH:MM", or empty. */
  opens: string
  closes: string
}

/** The week as the form holds it: a list of windows a day, Sunday first; an empty one is a closed day. */
export interface OpeningFormValues {
  scheduled: boolean
  days: readonly (readonly OpeningFormWindow[])[]
}

/** What is wrong with the form: a sentence for one window, by `day-index`, or for the whole. */
export interface OpeningFormIssues {
  windows?: Readonly<Record<string, string>>
  form?: string
}

export const openingIssueKey = (day: number, index: number) => `${day}-${index}`

/** Monday first, as a shop reads its week. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0] as const

/** What a day switched on starts with. */
export const FIRST_WINDOW: OpeningFormWindow = { opens: "08:00", closes: "18:00" }

/** Whether a window ends on the day after the one it opens on, which the form says beside it. */
export function closesNextDay({ opens, closes }: OpeningFormWindow): boolean {
  return opens !== "" && closes !== "" && closes <= opens
}

const DAY = 86_400_000
const dayOf = (iso: string) => Date.parse(`${wallTimeOf(iso).slice(0, 10)}T00:00:00Z`)

/** "hoje às 14:00", "amanhã às 08:00", "segunda-feira às 08:00": an instant within the week, on the shop's clock. */
export function openingWhenOf(iso: string, now: Date, locale: string, messages: UiMessages): string {
  const text = messages.opening.when
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: SHOP_TIME_ZONE }).format(new Date(iso))
  const days = Math.round((dayOf(iso) - dayOf(now.toISOString())) / DAY)
  if (days <= 0) return format(text.today, { time })
  if (days === 1) return format(text.tomorrow, { time })
  const day = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: SHOP_TIME_ZONE }).format(new Date(iso))
  return format(text.day, { day, time })
}

/** What follows "Loja aberta" or "Loja fechada" for its owner: until when. */
export function openingDetailOf(opening: OpeningNow, now: Date, locale: string, messages: UiMessages): string {
  const text = messages.opening.status
  if (opening.open) return opening.closesAt ? format(text.closes, { when: openingWhenOf(opening.closesAt, now, locale, messages) }) : text.noEnd
  return opening.opensAt ? format(text.opens, { when: openingWhenOf(opening.opensAt, now, locale, messages) }) : text.waiting
}

/** What a closed shop's window says: that it is closed, and when it opens where that is known. */
export function closedSentenceOf(opening: OpeningNow, now: Date, locale: string, messages: UiMessages): string {
  const text = messages.opening.storefront
  return opening.opensAt ? `${text.closed} ${format(text.opens, { when: openingWhenOf(opening.opensAt, now, locale, messages) })}` : text.closed
}
