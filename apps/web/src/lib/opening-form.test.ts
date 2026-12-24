// Libs
import { describe, expect, it } from "vitest"

// UI
import { ptBR } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { openingErrorOf, openingFormOf, openingPayloadOf } from "./opening-form"

const text = ptBR.opening.form
const windows = [
  { day: 1, opens: "08:00", closes: "12:00" },
  { day: 1, opens: "14:00", closes: "18:00" },
  { day: 5, opens: "18:00", closes: "02:00" },
] as const

describe("the opening's form", () => {
  it("is read by day and saved back as it came", () => {
    const values = openingFormOf({ scheduled: true, windows: [...windows] })
    expect(values.days.map((day) => day.length)).toEqual([0, 2, 0, 0, 0, 1, 0])
    expect(openingPayloadOf(values, text)).toEqual({ payload: { scheduled: true, windows } })
  })

  it("names the window that is wrong, and takes midnight to midnight as the whole day", () => {
    const days = [[{ opens: "00:00", closes: "00:00" }], [{ opens: "08:00", closes: "" }], [{ opens: "08:00", closes: "08:00" }], [], [], [], []]
    expect(openingPayloadOf({ scheduled: true, days }, text)).toEqual({ issues: { windows: { "1-0": text.issueTime, "2-0": text.issueEqual } } })
    // Off, they are out of sight: what is whole is kept and nothing blocks the save.
    expect(openingPayloadOf({ scheduled: false, days }, text)).toEqual({ payload: { scheduled: false, windows: [{ day: 0, opens: "00:00", closes: "00:00" }] } })
  })

  it("refuses a week that never opens", () => {
    expect(openingPayloadOf({ scheduled: true, days: Array(7).fill([]) }, text)).toEqual({ issues: { form: text.issueNone } })
  })

  it("says a refusal it knows, and any other as one it does not", () => {
    expect(openingErrorOf("OPENING_INVALID", ptBR.opening.errors)).toBe(ptBR.opening.errors.OPENING_INVALID)
    expect(openingErrorOf("OUTRO", ptBR.opening.errors)).toBe(ptBR.opening.errors.UNKNOWN)
  })
})
