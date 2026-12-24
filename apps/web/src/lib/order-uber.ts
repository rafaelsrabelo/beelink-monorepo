// Types
import type { UberDelivery, UberDeliveryBlocker, UberDeliveryQuote, UberDeliveryStatus } from "@harness-monorepo/contracts"
import type { GestorUberDeliveryView, GestorUberNote, GestorUberQuoteView } from "@harness-monorepo/ui/blocks/gestor/gestor-uber"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// UI
import { format } from "@harness-monorepo/ui/locales/index"

type Text = UiMessages["gestor"]["uber"]

interface Words {
  text: Text
  money: (cents: number) => string
  time: (iso: string) => string
}

/** A courier is still coming, or on their way. */
export function isUberActive(status: UberDeliveryStatus): boolean {
  return status === "PENDING" || status === "PICKUP" || status === "PICKED_UP" || status === "DROPOFF"
}

export function uberDeliveryViewOf(delivery: UberDelivery, { text, money, time }: Words): GestorUberDeliveryView {
  const { status, courier, pickupEta, dropoffEta, trackingUrl } = delivery
  const active = isUberActive(status)
  const withOrder = status === "PICKED_UP" || status === "DROPOFF"
  const vehicle = courier?.vehicle && Object.hasOwn(text.vehicles, courier.vehicle) ? text.vehicles[courier.vehicle as keyof Text["vehicles"]] : null
  const facts = [
    active && !withOrder && pickupEta ? format(text.pickupEta, { time: time(pickupEta) }) : null,
    active && dropoffEta ? format(text.dropoffEta, { time: time(dropoffEta) }) : null,
    courier?.name,
    vehicle ? format(text.vehicle, { vehicle }) : null,
    courier?.plate ? format(text.plate, { plate: courier.plate }) : null,
    // A cancelled call may cost nothing, or a fee only Uber's bill says.
    status === "CANCELLED" ? null : format(text.fee, { fee: money(delivery.feeCents) }),
  ]
  return {
    status: text.statuses[status],
    active,
    cancellable: active && !withOrder,
    facts: facts.filter((fact): fact is string => Boolean(fact)),
    phoneHref: courier?.phone ? `tel:${courier.phone.replace(/[^\d+]/g, "")}` : null,
    // Uber's own address, and only a web one: it becomes a link.
    trackingHref: trackingUrl?.startsWith("https://") ? trackingUrl : null,
    testMode: delivery.testMode,
  }
}

export function uberQuoteViewOf({ feeCents, minutes }: UberDeliveryQuote, { text, money }: Pick<Words, "text" | "money">): GestorUberQuoteView {
  const fee = money(feeCents)
  return { fee, text: minutes === null ? format(text.priceOnly, { fee }) : format(text.price, { fee, minutes: String(minutes) }) }
}

/** What is missing, each with where the shop mends it. The two an open delivery never has are left out. */
export function uberNotesOf(blockers: readonly UberDeliveryBlocker[], text: Text, hrefs: { integration: string; store: string }): GestorUberNote[] {
  return blockers.flatMap((blocker): GestorUberNote[] => {
    if (blocker === "NOT_DELIVERY" || blocker === "ORDER_CLOSED") return []
    const note = { text: text.blockers[blocker] }
    if (blocker === "NOT_CONNECTED" || blocker === "NEEDS_RECONNECT") return [{ ...note, href: hrefs.integration, linkLabel: text.openIntegration }]
    if (blocker === "SHOP_ADDRESS_INCOMPLETE" || blocker === "SHOP_PHONE_MISSING") return [{ ...note, href: hrefs.store, linkLabel: text.openStore }]
    return [note]
  })
}

export function uberErrorOf(code: string, text: Text["errors"]): string {
  return Object.hasOwn(text, code) ? text[code as keyof Text["errors"]] : text.UNKNOWN
}
