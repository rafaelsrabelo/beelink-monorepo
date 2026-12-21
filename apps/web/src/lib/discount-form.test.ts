// Libs
import { describe, expect, it } from "vitest"

// Types
import type { Coupon, Promotion } from "@harness-monorepo/contracts"
import type { CouponFormValues, PromotionFormValues } from "@harness-monorepo/ui/lib/discount-form"

// UI
import { ptBR } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { couponFormOf, couponPayloadOf, emptyCoupon, emptyPromotion, percentFrom, promotionFormOf, promotionPayloadOf } from "./discount-form"

const text = ptBR.discounts.issues
const NOW = new Date("2026-10-01T12:00:00.000Z")

const promotion: PromotionFormValues = { ...emptyPromotion(NOW), name: "  Semana do Consumidor ", percent: "12,5" }
const coupon: CouponFormValues = { ...emptyCoupon(NOW), code: " bemvindo10 ", percent: "10" }

describe("a promotion's form", () => {
  it("starts as a percentage off the whole cart, for everyone, from now on the shop's clock", () => {
    expect(emptyPromotion(NOW)).toMatchObject({ scope: "CART", kind: "PERCENT", audience: "EVERYONE", startsAt: "2026-10-01T09:00", endsAt: "", products: [], categoryIds: [] })
  })

  it("sends basis points, an instant and no switch — a save never puts a paused promotion back on", () => {
    expect(promotionPayloadOf(promotion, text)).toEqual({
      payload: { name: "Semana do Consumidor", scope: "CART", discountKind: "PERCENT", percentBps: 1250, amountCents: null, audience: "EVERYONE", startsAt: "2026-10-01T12:00:00.000Z", endsAt: null, productIds: [], categoryIds: [] },
    })
  })

  it("sends cents for a fixed amount, and only the list its scope asks for", () => {
    const value: PromotionFormValues = { ...promotion, scope: "CATEGORIES", kind: "FIXED", percent: "10", amount: "15,00", endsAt: "2026-10-15T23:59", products: [{ id: "p1", name: "Whey" }], categoryIds: ["k1"] }
    expect(promotionPayloadOf(value, text)).toEqual({
      payload: expect.objectContaining({ discountKind: "FIXED", percentBps: null, amountCents: 1500, endsAt: "2026-10-16T02:59:00.000Z", productIds: [], categoryIds: ["k1"] }),
    })
    expect(promotionPayloadOf({ ...value, scope: "PRODUCTS" }, text)).toEqual({ payload: expect.objectContaining({ productIds: ["p1"], categoryIds: [] }) })
  })

  /** BEELINK-245. */
  it("sends who it is for: a promotion kept for the first purchase says so", () => {
    expect(promotionPayloadOf({ ...promotion, audience: "FIRST_PURCHASE" }, text)).toEqual({ payload: expect.objectContaining({ audience: "FIRST_PURCHASE" }) })
  })

  it("names every field to correct, and sends nothing", () => {
    expect(promotionPayloadOf({ ...promotion, name: " ", percent: "0", startsAt: "", endsAt: "2026-10-01" }, text)).toEqual({
      issues: { name: text.required, percent: text.percent, startsAt: text.date, endsAt: text.date },
    })
    expect(promotionPayloadOf({ ...promotion, percent: "100,01" }, text)).toEqual({ issues: { percent: text.percent } })
    expect(promotionPayloadOf({ ...promotion, kind: "FIXED", amount: "0" }, text)).toEqual({ issues: { amount: text.amount } })
    expect(promotionPayloadOf({ ...promotion, endsAt: "2026-10-01T09:00" }, text)).toEqual({ issues: { endsAt: text.endsBeforeStart } })
    expect(promotionPayloadOf({ ...promotion, scope: "PRODUCTS" }, text)).toEqual({ issues: { products: text.products } })
    expect(promotionPayloadOf({ ...promotion, scope: "CATEGORIES" }, text)).toEqual({ issues: { categories: text.categories } })
  })

  it("refuses a date the browser holds half-typed, which reads as blank, and a year off the calendar", () => {
    // Only the day of the end was typed: sent as blank it would be saved as "never ends".
    expect(promotionPayloadOf(promotion, text, { startsAt: false, endsAt: true })).toEqual({ issues: { endsAt: text.date } })
    expect(promotionPayloadOf(promotion, text, { startsAt: true, endsAt: false })).toEqual({ issues: { startsAt: text.date } })
    // "26" typed as the year is the year 26 to the field.
    expect(promotionPayloadOf({ ...promotion, startsAt: "0026-10-01T09:00" }, text)).toEqual({ issues: { startsAt: text.date } })
    expect(promotionPayloadOf({ ...promotion, endsAt: "2100-01-01T00:00" }, text)).toEqual({ issues: { endsAt: text.date } })
  })

  it("refuses a number with two readings instead of picking one", () => {
    for (const percent of ["1.000", "-10", "1e2", "12,555", "100,001", "10%"]) expect(promotionPayloadOf({ ...promotion, percent }, text), percent).toEqual({ issues: { percent: text.percent } })
    for (const amount of ["-5", "1,000", "abc"]) expect(promotionPayloadOf({ ...promotion, kind: "FIXED", amount }, text), amount).toEqual({ issues: { amount: text.amount } })
    // The Brazilian thousands form has one reading: a thousand reais.
    expect(promotionPayloadOf({ ...promotion, kind: "FIXED", amount: "R$ 1.000" }, text)).toEqual({ payload: expect.objectContaining({ amountCents: 100000 }) })
    expect(promotionPayloadOf({ ...promotion, percent: "100" }, text)).toEqual({ payload: expect.objectContaining({ percentBps: 10000 }) })
  })

  it("fills the form from a promotion, in the shopkeeper's units, for the audience stored", () => {
    const stored: Promotion = {
      id: "p1",
      name: "Proteínas",
      scope: "PRODUCTS",
      discountKind: "FIXED",
      percentBps: null,
      amountCents: 1550,
      startsAt: "2026-10-01T12:00:00.000Z",
      endsAt: "2026-10-16T02:59:00.000Z",
      active: false,
      status: "PAUSED",
      audience: "FIRST_PURCHASE",
      products: [{ id: "w1", name: "Whey", slug: "whey" }],
      categories: [],
      createdAt: "2026-10-01T12:00:00.000Z",
      updatedAt: "2026-10-01T12:00:00.000Z",
    }
    expect(promotionFormOf(stored)).toEqual({ name: "Proteínas", scope: "PRODUCTS", kind: "FIXED", percent: "", amount: "15,50", audience: "FIRST_PURCHASE", startsAt: "2026-10-01T09:00", endsAt: "2026-10-15T23:59", products: [{ id: "w1", name: "Whey" }], categoryIds: [] })
    // And what it sends back is what was stored.
    expect(promotionPayloadOf(promotionFormOf(stored), text)).toEqual({ payload: expect.objectContaining({ amountCents: 1550, audience: "FIRST_PURCHASE", startsAt: stored.startsAt, endsAt: stored.endsAt, productIds: ["w1"] }) })
  })
})

describe("a percentage", () => {
  it("is shown as a person writes it", () => {
    expect(percentFrom(1000)).toBe("10")
    expect(percentFrom(1250)).toBe("12,5")
    expect(percentFrom(1)).toBe("0,01")
    expect(percentFrom(null)).toBe("")
  })
})

describe("a coupon's form", () => {
  it("starts as a percentage for everyone, with no minimum and no limits", () => {
    expect(emptyCoupon(NOW)).toMatchObject({ kind: "PERCENT", audience: "EVERYONE", shownInStore: false, minSubtotal: "", maxUses: "", maxUsesPerCustomer: "" })
  })

  it("sends the code as typed, the limits as numbers or none, and a blank minimum as zero", () => {
    expect(couponPayloadOf(coupon, text)).toEqual({
      payload: { code: "bemvindo10", kind: "PERCENT", percentBps: 1000, amountCents: null, minSubtotalCents: 0, audience: "EVERYONE", shownInStore: false, startsAt: "2026-10-01T12:00:00.000Z", endsAt: null, maxUses: null, maxUsesPerCustomer: null, scope: "CART", productIds: [], categoryIds: [] },
    })
    expect(couponPayloadOf({ ...coupon, minSubtotal: "50", maxUses: "100", maxUsesPerCustomer: " 1 " }, text)).toEqual({
      payload: expect.objectContaining({ minSubtotalCents: 5000, maxUses: 100, maxUsesPerCustomer: 1 }),
    })
  })

  it("sends only the list its scope asks for, and asks for one when the scope names them", () => {
    const scoped: CouponFormValues = { ...coupon, scope: "PRODUCTS", products: [{ id: "p1", name: "Whey" }], categoryIds: ["k1"] }
    expect(couponPayloadOf(scoped, text)).toEqual({ payload: expect.objectContaining({ scope: "PRODUCTS", productIds: ["p1"], categoryIds: [] }) })
    expect(couponPayloadOf({ ...scoped, scope: "CATEGORIES" }, text)).toEqual({ payload: expect.objectContaining({ scope: "CATEGORIES", productIds: [], categoryIds: ["k1"] }) })
    expect(couponPayloadOf({ ...scoped, products: [] }, text)).toEqual({ issues: { products: text.products } })
    expect(couponPayloadOf({ ...scoped, scope: "CATEGORIES", categoryIds: [] }, text)).toEqual({ issues: { categories: text.categories } })
  })

  // Shipping belongs to no product: the API refuses free shipping on anything but the whole cart.
  it("sends free shipping over the whole cart, whatever scope was picked before", () => {
    const shipping: CouponFormValues = { ...coupon, kind: "FREE_SHIPPING", scope: "PRODUCTS", products: [] }
    expect(couponPayloadOf(shipping, text)).toEqual({ payload: expect.objectContaining({ kind: "FREE_SHIPPING", scope: "CART", productIds: [], categoryIds: [] }) })
  })

  /** BEELINK-245. */
  it("sends who it is for: a coupon kept for the first purchase says so", () => {
    expect(couponPayloadOf({ ...coupon, audience: "FIRST_PURCHASE" }, text)).toEqual({ payload: expect.objectContaining({ audience: "FIRST_PURCHASE" }) })
  })

  // Always sent, on or off: the API reads a switch left out as off, and a save must say which it meant.
  it("sends whether the shop window may show it", () => {
    expect(couponPayloadOf({ ...coupon, shownInStore: true }, text)).toEqual({ payload: expect.objectContaining({ shownInStore: true }) })
    expect(couponPayloadOf({ ...coupon, shownInStore: false }, text)).toEqual({ payload: expect.objectContaining({ shownInStore: false }) })
  })

  it("sends no value for a free delivery, whatever was typed before the kind changed", () => {
    expect(couponPayloadOf({ ...coupon, kind: "FREE_SHIPPING", percent: "10", amount: "5" }, text)).toEqual({ payload: expect.objectContaining({ kind: "FREE_SHIPPING", percentBps: null, amountCents: null }) })
  })

  it("names every field to correct, and sends nothing", () => {
    expect(couponPayloadOf({ ...coupon, code: "" }, text)).toEqual({ issues: { code: text.required } })
    for (const code of ["ab", "bem vindo", "promoção", "-dez"]) expect(couponPayloadOf({ ...coupon, code }, text), code).toEqual({ issues: { code: text.code } })
    expect(couponPayloadOf({ ...coupon, percent: "", minSubtotal: "abc", maxUses: "0", maxUsesPerCustomer: "1,5", endsAt: "2026-09-30T09:00" }, text)).toEqual({
      issues: { percent: text.percent, minSubtotal: text.amount, maxUses: text.limit, maxUsesPerCustomer: text.limit, endsAt: text.endsBeforeStart },
    })
    expect(couponPayloadOf({ ...coupon, maxUsesPerCustomer: "1001" }, text)).toEqual({ issues: { maxUsesPerCustomer: text.limit } })
    expect(couponPayloadOf({ ...coupon, minSubtotal: "-5" }, text)).toEqual({ issues: { minSubtotal: text.amount } })
    expect(couponPayloadOf(coupon, text, { startsAt: false, endsAt: true })).toEqual({ issues: { endsAt: text.date } })
  })

  it("reads a minimum of a thousand as a thousand: one real would let every order in", () => {
    expect(couponPayloadOf({ ...coupon, minSubtotal: "1.000" }, text)).toEqual({ payload: expect.objectContaining({ minSubtotalCents: 100000 }) })
    expect(couponPayloadOf({ ...coupon, minSubtotal: "1.000,50" }, text)).toEqual({ payload: expect.objectContaining({ minSubtotalCents: 100050 }) })
  })

  it("fills the form from a coupon: no minimum and no limits are blanks, and its audience is the one stored", () => {
    const stored: Coupon = {
      id: "c1",
      code: "BEMVINDO10",
      kind: "PERCENT",
      percentBps: 1000,
      amountCents: null,
      minSubtotalCents: 0,
      startsAt: "2026-10-01T12:00:00.000Z",
      endsAt: null,
      maxUses: null,
      maxUsesPerCustomer: 2,
      usedCount: 3,
      active: true,
      status: "ACTIVE",
      audience: "FIRST_PURCHASE",
      shownInStore: true,
      scope: "CART",
      products: [],
      categories: [],
      createdAt: "2026-10-01T12:00:00.000Z",
      updatedAt: "2026-10-01T12:00:00.000Z",
    }
    expect(couponFormOf(stored)).toEqual({ code: "BEMVINDO10", kind: "PERCENT", percent: "10", amount: "", minSubtotal: "", audience: "FIRST_PURCHASE", shownInStore: true, scope: "CART", products: [], categoryIds: [], startsAt: "2026-10-01T09:00", endsAt: "", maxUses: "", maxUsesPerCustomer: "2" })
  })
})
