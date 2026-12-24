// Libs
import { describe, expect, it } from "vitest"

// Types
import type { OrderSummary } from "@harness-monorepo/contracts"

// UI
import { ptBR as messages } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { desktopOrderOf, freshOrdersOf } from "./gestor-fresh"

const order = (number: number, more: Partial<OrderSummary> = {}): OrderSummary => ({
  id: `o${number}`, number, status: "RECEIVED", customer: { id: "c", name: "Bia Souza", phone: null }, fulfillment: "PICKUP", paymentMethod: "MONEY", paymentChannel: "OFFLINE", payment: null,
  strays: 0, totalCents: 2100, deliveryFeeCents: 0, itemsCount: 3, lines: [], autoAccepted: false, placedAt: "2026-12-24T17:00:00.000Z", ...more,
})
const numbers = (orders: OrderSummary[]) => orders.map((one) => one.number)

describe("freshOrdersOf", () => {
  it("tells, on the first look, of the ones that wait and of none already accepted", () => {
    expect(numbers(freshOrdersOf(null, [order(12), order(11)], [order(10, { status: "ACCEPTED", autoAccepted: true })]))).toEqual([11, 12])
  })

  it("tells of each once, and of one paid late with an older number", () => {
    expect(numbers(freshOrdersOf(new Set([12]), [order(12), order(9)], []))).toEqual([9])
  })

  it("tells of one the shop accepted by itself, never of one a person accepted", () => {
    expect(numbers(freshOrdersOf(new Set(), [], [order(14, { status: "ACCEPTED", autoAccepted: true }), order(13, { status: "ACCEPTED" })]))).toEqual([14])
  })
})

describe("desktopOrderOf", () => {
  const context = { slug: "leia", locale: "pt-BR", messages, now: new Date("2026-12-24T17:03:00.000Z") }

  it("says who, how and how much, with the button that accepts it", () => {
    const told = desktopOrderOf(order(12), context)
    expect(told.title).toMatch(/^Pedido novo #12 · R\$\s21,00$/)
    expect(told.text).toContain("Bia Souza")
    expect(told.accept).toBe("Aceitar")
  })

  it("has nothing to accept in one already accepted", () => {
    const told = desktopOrderOf(order(14, { status: "ACCEPTED", autoAccepted: true }), context)
    expect(told.title).toContain("já aceito")
    expect(told.accept).toBeNull()
  })
})
