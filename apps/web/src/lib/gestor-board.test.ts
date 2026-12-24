// Libs
import { describe, expect, it } from "vitest"

// Types
import type { OrderSummary } from "@harness-monorepo/contracts"

// UI
import { ptBR as messages } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { ageOf, gestorCardOf, gestorColumnsOf, gestorOrderHrefOf, nextStatusOf } from "./gestor-board"

const now = new Date("2026-11-10T17:30:00.000Z")
const base = { id: "o", customer: { id: "c", name: "Bia Souza", phone: null }, fulfillment: "DELIVERY", totalCents: 4786, deliveryFeeCents: 700, itemsCount: 7, strays: 0, autoAccepted: false } as const
const lines = [{ quantity: 2, productName: "Dindin de coco", variantLabel: null }]

const order = (number: number, status: OrderSummary["status"], minutesAgo: number, patch: Partial<OrderSummary> = {}): OrderSummary => ({
  ...base,
  lines,
  number,
  status,
  paymentMethod: "MONEY",
  paymentChannel: "OFFLINE",
  payment: null,
  placedAt: new Date(now.getTime() - minutesAgo * 60_000).toISOString(),
  ...patch,
})

const context = { slug: "leia", locale: "pt-BR", messages, now }

describe("the manager's board", () => {
  it("queues each column oldest first, from a list that comes latest first", () => {
    const open = [order(5, "RECEIVED", 1), order(4, "PREPARING", 4), order(3, "RECEIVED", 6), order(2, "ACCEPTED", 9), order(1, "OUT_FOR_DELIVERY", 30)]
    const columns = gestorColumnsOf(open, [order(0, "DELIVERED", 60)], context)

    expect(columns.NEW.map((card) => card.number)).toEqual([3, 5])
    expect(columns.PREPARING.map((card) => card.number)).toEqual([2, 4])
    expect(columns.ON_THE_WAY.map((card) => card.number)).toEqual([1])
    expect(columns.DONE.map((card) => card.number)).toEqual([0])
  })

  it("writes a card in the counter's words, its money paid or still to be paid", () => {
    const paid = order(9, "RECEIVED", 3, { paymentMethod: "PIX", paymentChannel: "ONLINE", payment: { status: "RECEIVED", expiresAt: null, paidAt: now.toISOString(), refundingCents: 0 }, itemsCount: 1 })
    const [card] = gestorColumnsOf([paid], [], context).NEW

    expect(card).toMatchObject({ number: 9, customer: "Bia Souza", items: "1 item", fulfillmentLabel: "Entrega", payment: "Pix · Pago", paymentTone: "paid", href: "/admin/leia/gestor?pedido=9" })
    expect(card!.total.replace(/\s/g, " ")).toBe("R$ 47,86")
    expect(gestorColumnsOf([order(8, "ACCEPTED", 3)], [], context).PREPARING[0]).toMatchObject({ payment: "Dinheiro", paymentTone: "due", items: "7 itens" })
    expect(gestorColumnsOf([], [order(7, "DELIVERED", 90)], context).DONE[0]).toMatchObject({ paymentTone: "neutral" })
  })

  it("keeps a pick-up waiting at the shop apart from a delivery on its way", () => {
    const columns = gestorColumnsOf([order(2, "OUT_FOR_DELIVERY", 1, { fulfillment: "PICKUP" }), order(1, "OUT_FOR_DELIVERY", 2, { fulfillment: "DELIVERY" })], [], context)
    expect([columns.READY, columns.ON_THE_WAY].map((cards) => cards.map((card) => card.number))).toEqual([[2], [1]])
  })

  it("says where the Uber courier stands, until the order is delivered", () => {
    const courier = (uberStatus: OrderSummary["uberStatus"]) => gestorColumnsOf([order(1, "PREPARING", 1, { uberStatus })], [], context).PREPARING[0]?.courier
    expect([courier("PICKUP"), courier("CANCELLED"), courier("DELIVERED"), courier(null)]).toEqual(["Entregador indo até a loja", "Chamada cancelada", null, null])
  })

  it("shows what to prepare, the first lines of it", () => {
    const uva = { quantity: 1, productName: "Dindin", variantLabel: "Sabor: Uva" }
    expect(gestorColumnsOf([order(1, "RECEIVED", 1, { lines: [...lines, uva] })], [], context).NEW[0]).toMatchObject({ lines: ["2× Dindin de coco", "1× Dindin (Sabor: Uva)"], moreLines: null })
    const many = gestorColumnsOf([order(1, "RECEIVED", 1, { lines: Array(6).fill(uva) })], [], context).NEW[0]
    expect(many?.lines).toHaveLength(4)
    expect(many?.moreLines).toBe("e mais 2")
  })

  it("names the step a card's button takes, by how the order leaves, and none where there is no step", () => {
    const advance = (status: OrderSummary["status"], fulfillment: OrderSummary["fulfillment"]) => gestorCardOf(order(1, status, 1, { fulfillment }), context).advance
    expect([advance("ACCEPTED", "DELIVERY"), advance("PREPARING", "PICKUP")]).toEqual(["Saiu para entrega", "Pronto para retirar"])
    expect([advance("OUT_FOR_DELIVERY", "DELIVERY"), advance("OUT_FOR_DELIVERY", "PICKUP")]).toEqual(["Entregue", "Cliente retirou"])
    expect([advance("RECEIVED", "DELIVERY"), advance("DELIVERED", "DELIVERY")]).toEqual([null, null])
    expect(nextStatusOf("ACCEPTED")).toBe("OUT_FOR_DELIVERY")
  })

  it("says how long an order waited, in minutes and then hours", () => {
    expect(ageOf(now.toISOString(), now, "pt-BR")).toBe("agora")
    expect(ageOf(new Date(now.getTime() - 3 * 60_000).toISOString(), now, "pt-BR")).toBe("há 3 min.")
    expect(ageOf(new Date(now.getTime() - 125 * 60_000).toISOString(), now, "pt-BR")).toBe("há 2 h")
  })

  it("opens an order beside the board, on its conversation when asked", () => {
    expect(gestorOrderHrefOf("leia", 12)).toBe("/admin/leia/gestor?pedido=12")
    expect(gestorOrderHrefOf("leia", 12, "conversa")).toBe("/admin/leia/gestor?pedido=12&aba=conversa")
  })
})
