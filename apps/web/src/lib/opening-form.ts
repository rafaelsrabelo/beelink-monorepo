// Types
import type { OpeningSchedulePayload, OpeningWindow, StoreOpening, WeekDay } from "@harness-monorepo/contracts"
import { openingIssueKey, type OpeningFormIssues, type OpeningFormValues } from "@harness-monorepo/ui/lib/opening"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

const DAYS = [0, 1, 2, 3, 4, 5, 6] as const satisfies readonly WeekDay[]
const MIDNIGHT = "00:00"

export function openingFormOf({ scheduled, windows }: Pick<StoreOpening, "scheduled" | "windows">): OpeningFormValues {
  return { scheduled, days: DAYS.map((day) => windows.filter((window) => window.day === day).map(({ opens, closes }) => ({ opens, closes }))) }
}

/** What the form saves, or why it cannot. With the hours off nobody sees a half-typed window to fix it, so it is left out. */
export function openingPayloadOf(values: OpeningFormValues, text: UiMessages["opening"]["form"]): { payload: OpeningSchedulePayload } | { issues: OpeningFormIssues } {
  const found: Record<string, string> = {}
  const windows: OpeningWindow[] = []
  for (const day of DAYS) {
    for (const [index, { opens, closes }] of (values.days[day] ?? []).entries()) {
      if (!opens || !closes) found[openingIssueKey(day, index)] = text.issueTime
      else if (opens === closes && opens !== MIDNIGHT) found[openingIssueKey(day, index)] = text.issueEqual
      else windows.push({ day, opens: opens.slice(0, 5), closes: closes.slice(0, 5) })
    }
  }
  if (values.scheduled && Object.keys(found).length) return { issues: { windows: found } }
  if (values.scheduled && windows.length === 0) return { issues: { form: text.issueNone } }
  return { payload: { scheduled: values.scheduled, windows } }
}

export function openingErrorOf(errorCode: string, errors: UiMessages["opening"]["errors"]): string {
  return errorCode in errors ? errors[errorCode as keyof typeof errors] : errors.UNKNOWN
}
