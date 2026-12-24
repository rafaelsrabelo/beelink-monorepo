// Libs
import { describe, expect, it } from "vitest"

// Locales
import { ptBR } from "@harness-monorepo/ui/locales/pt-BR"

// Lib
import { closedSentenceOf, closesNextDay, openingDetailOf, openingWhenOf } from "./opening"

/** Thursday, 22:30 in Brasília: already Friday in UTC. */
const now = new Date("2026-12-25T01:30:00.000Z")
const when = (iso: string) => openingWhenOf(iso, now, "pt-BR", ptBR)

describe("an opening in words", () => {
  it("counts the days on the shop's clock", () => {
    expect(when("2026-12-25T02:00:00.000Z")).toBe("hoje às 23:00")
    expect(when("2026-12-25T11:00:00.000Z")).toBe("amanhã às 08:00")
    expect(when("2026-12-28T11:00:00.000Z")).toBe("segunda-feira às 08:00")
  })

  it("says until when, or that there is no when", () => {
    expect(openingDetailOf({ open: true, opensAt: null, closesAt: null }, now, "pt-BR", ptBR)).toBe("Sem hora para fechar")
    expect(openingDetailOf({ open: false, opensAt: null, closesAt: null }, now, "pt-BR", ptBR)).toBe("Até você abrir")
    expect(closedSentenceOf({ open: false, opensAt: "2026-12-25T11:00:00.000Z", closesAt: null }, now, "pt-BR", ptBR)).toBe("Loja fechada agora. Abre amanhã às 08:00.")
    expect(closedSentenceOf({ open: false, opensAt: null, closesAt: null }, now, "pt-BR", ptBR)).toBe("Loja fechada agora.")
  })

  it("knows a window that ends the next day", () => {
    expect(closesNextDay({ opens: "18:00", closes: "02:00" })).toBe(true)
    expect(closesNextDay({ opens: "00:00", closes: "00:00" })).toBe(true)
    expect(closesNextDay({ opens: "08:00", closes: "18:00" })).toBe(false)
    expect(closesNextDay({ opens: "08:00", closes: "" })).toBe(false)
  })
})
