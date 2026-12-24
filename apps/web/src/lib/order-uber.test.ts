// Libs
import { describe, expect, it } from "vitest"

// Types
import type { UberDelivery } from "@harness-monorepo/contracts"

// UI
import { ptBR } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { uberDeliveryViewOf, uberErrorOf, uberNotesOf, uberQuoteViewOf } from "./order-uber"

const text = ptBR.gestor.uber
const words = { text, money: (cents: number) => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`, time: (iso: string) => iso.slice(11, 16) }
const pickup: UberDelivery = {
  status: "PICKUP",
  feeCents: 1290,
  trackingUrl: "https://delivery.uber.com/orders/1",
  courier: { name: "João", phone: "+55 85 99999-0000", vehicle: "motorcycle", plate: "ABC1D23" },
  testMode: false,
  pickupEta: "2026-12-24T19:42:00.000Z",
  dropoffEta: "2026-12-24T20:05:00.000Z",
  requestedAt: "2026-12-24T19:30:00.000Z",
}

describe("an Uber call as the manager reads it", () => {
  it("says when the courier comes, who they are and what Uber charges, and lets the shop call them off", () => {
    expect(uberDeliveryViewOf(pickup, words)).toEqual({
      status: "Entregador indo até a loja",
      active: true,
      cancellable: true,
      facts: ["Chega na loja por volta de 19:42", "Chega no cliente por volta de 20:05", "João", "Veículo: moto", "Placa: ABC1D23", "Custo da Uber: R$ 12,90"],
      phoneHref: "tel:+5585999990000",
      trackingHref: "https://delivery.uber.com/orders/1",
      testMode: false,
    })
  })

  it("is past calling off once the courier has the order, and says nothing of a price for a cancelled call", () => {
    const carried = uberDeliveryViewOf({ ...pickup, status: "DROPOFF" }, words)
    expect(carried).toMatchObject({ active: true, cancellable: false })
    expect(carried.facts).not.toContain("Chega na loja por volta de 19:42")
    expect(uberDeliveryViewOf({ ...pickup, status: "CANCELLED", courier: null }, words)).toMatchObject({ active: false, facts: [] })
  })

  it("makes no link of an address that is not a web one, and leaves a vehicle it cannot name unsaid", () => {
    const view = uberDeliveryViewOf({ ...pickup, trackingUrl: "javascript:alert(1)", courier: { ...pickup.courier!, vehicle: "toString" } }, words)
    expect(view.trackingHref).toBeNull()
    expect(view.facts.join()).not.toContain("Veículo")
  })

  it("says the price with the minutes there are", () => {
    const quote = { quoteId: "q", feeCents: 1290, expiresAt: null }
    expect(uberQuoteViewOf({ ...quote, minutes: 30 }, words)).toEqual({ fee: "R$ 12,90", text: "R$ 12,90, chega em cerca de 30 min" })
    expect(uberQuoteViewOf({ ...quote, minutes: null }, words).text).toBe("R$ 12,90")
  })

  it("leads to where each thing missing is mended, and leaves out what an open delivery never lacks", () => {
    const hrefs = { integration: "/uber", store: "/loja" }
    expect(uberNotesOf(["NOT_CONNECTED", "SHOP_PHONE_MISSING", "CUSTOMER_PHONE_MISSING", "ORDER_CLOSED"], text, hrefs)).toEqual([
      { text: text.blockers.NOT_CONNECTED, href: "/uber", linkLabel: "Abrir a integração" },
      { text: text.blockers.SHOP_PHONE_MISSING, href: "/loja", linkLabel: "Abrir os dados da loja" },
      { text: text.blockers.CUSTOMER_PHONE_MISSING },
    ])
  })

  it("says a refusal by its code, and any other in general words", () => {
    expect(uberErrorOf("UBER_QUOTE_EXPIRED", text.errors)).toBe(text.errors.UBER_QUOTE_EXPIRED)
    expect(uberErrorOf("toString", text.errors)).toBe(text.errors.UNKNOWN)
  })
})
