// UI
import type { OpeningFormValues } from "@harness-monorepo/ui/lib/opening"

const evening = [{ opens: "14:00", closes: "22:00" }]

/** Closed on Mondays, with a lunch break on Tuesdays and a Friday that goes past midnight. Sunday first. */
export const openingWeek: OpeningFormValues = {
  scheduled: true,
  days: [evening, [], [{ opens: "08:00", closes: "12:00" }, { opens: "14:00", closes: "18:00" }], evening, evening, [{ opens: "18:00", closes: "02:00" }], evening],
}
