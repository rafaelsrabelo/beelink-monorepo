"use client"

// React
import { useMemo, useState } from "react"

// Next
import { useRouter } from "next/navigation"

// Types
import type { StorefrontPaymentOptions } from "@harness-monorepo/contracts"
import type { StorefrontCheckoutLiveProps } from "./storefront-checkout-live.types"

// UI
import { StorefrontCart } from "@harness-monorepo/ui/blocks/storefront/storefront-cart"
import { StorefrontCartTotals } from "@harness-monorepo/ui/blocks/storefront/storefront-cart-totals"
import { StorefrontCheckout } from "@harness-monorepo/ui/blocks/storefront/storefront-checkout"
import { StorefrontCheckoutLayout } from "@harness-monorepo/ui/blocks/storefront/storefront-checkout-layout"
import { StorefrontCheckoutSummary } from "@harness-monorepo/ui/blocks/storefront/storefront-checkout-summary"
import { StorefrontOrderSent } from "@harness-monorepo/ui/blocks/storefront/storefront-order-sent"
import { formatCents } from "@harness-monorepo/ui/blocks/storefront/storefront-price"

// App
import { AppLink } from "@/components/app-link"
import { StorefrontAffiliateNoteLive } from "./affiliate/storefront-affiliate-note-live"
import { CartPriceControls } from "./cart-price-controls"
import { useCart } from "./cart-provider"
import { useCartCheckout } from "./use-cart-checkout"
import { useCartOrder } from "./use-cart-order"
import { CHECKOUT_ANCHOR, useCheckoutAddressForm } from "./use-checkout-address-form"
import { checkoutBackOf, useCheckoutIdentity } from "./use-checkout-identity"
import { useCheckoutTracking } from "./use-checkout-tracking"
import { useShopClosed } from "./use-shop-closed"
import { pathWithCoupon, waysBackWithCoupon } from "@/lib/cart-coupon"
import { cartViewOf, orderItemsOf, rowKeyOf } from "@/lib/cart-view"
import { checkoutChannelOf } from "@/lib/checkout-payment"
import { checkoutRefusalOf, REPRICED, rereadsTheCart } from "@/lib/checkout-refusal"
import { isReachable } from "@/lib/customer-address"
import { purchaseProfileOf } from "@/lib/purchase-profile"
import { ShopperOrderError } from "@/services/storefront/storefront-requests"

export type { StorefrontCheckoutLiveProps } from "./storefront-checkout-live.types"

/** The checkout of a shop that charges nothing online: its own labels, settled with it. */
const SETTLED_WITH_THE_SHOP: StorefrontPaymentOptions = { online: null, offline: true }

/**
 * The checkout's page, following the cart as it stands: the summary of what is ordered, the coupon,
 * and the steps — who buys, where it goes, how it is paid. The totals are the API's price of the cart
 * (BEELINK-194): the promotions, the coupon and the delivery each on their row, by the one
 * calculation the order is written with. The lines are changed in the cart, never here.
 *
 * Placing the order asks the API first: the order exists — numbered, priced by the API, in the
 * shop's panel — before the shop's WhatsApp opens with that number. The cart is emptied only then.
 * It carries the coupon the summary shows as applied, and no other — and of the shopper's cashback,
 * the amount on the summary's own row (BEELINK-244).
 *
 * An order charged online (BEELINK-205) opens no WhatsApp and goes on to its payment screen: the
 * sending itself is `useCartOrder`'s.
 */
export function StorefrontCheckoutLive({
  slug,
  products,
  continueHref,
  shopName,
  whatsapp,
  routeWords,
  paymentMethods,
  paymentOptions = SETTLED_WITH_THE_SHOP,
  shopper,
  identityHrefs,
  cartHref,
  deliverTo = null,
  addressError = null,
  identity = null,
  purchase = null,
  served = null,
  servedOffers = null,
  signedOutBenefit = null,
  coupon = null,
  closed = null,
  locale,
  messages,
}: StorefrontCheckoutLiveProps) {
  const text = messages.storefront
  const router = useRouter()
  const closedNow = useShopClosed(closed)
  // A visitor already identified buys through the same checkout, as a shopper made of what they typed (P0).
  const buyer = useMemo(() => shopper ?? (purchase ? purchaseProfileOf(purchase) : null), [shopper, purchase])
  const lines = useCart((cart) => cart.lines)
  const clear = useCart((cart) => cart.clear)
  const order = useCartOrder({ slug, routeWords, shopName, whatsapp, shopper: buyer, locale, messages })
  // What the last press on the button found missing, before anything was sent.
  const [asked, setAsked] = useState<"payment" | "coupon" | "credit" | "shipping" | null>(null)
  const view = useMemo(() => cartViewOf(lines, products), [lines, products])
  const told = useCheckoutTracking(view)
  const { addresses, choice, setChoice, pricing, offers, shipping, blocked, deliveryIssue, sent: leaving, recipientDocument, offlineMethods, online, nothingToPay, payment } = useCartCheckout({ slug, view, shopper: buyer, paymentMethods, paymentOptions, deliverTo, served, servedOffers, arrivedWith: coupon, addressRefused: addressError !== null, locale, messages })
  const paysOnline = payment?.paymentChannel === "ONLINE"
  // Each way out of the checkout that comes back to it — to sign in, to change details, to add an address — takes the coupon along.
  const ways = useMemo(() => waysBackWithCoupon(identityHrefs, pricing.carried), [identityHrefs, pricing.carried])
  const addressForm = useCheckoutAddressForm({ slug, shopper: buyer, checkoutHref: identityHrefs.checkoutHref, coupon: pricing.carried, error: addressError, visitor: !shopper && purchase !== null, messages })
  const whoIsBuying = useCheckoutIdentity({ slug, identity: buyer ? null : identity, checkoutHref: identityHrefs.checkoutHref, coupon: pricing.carried, signInHref: ways.signInHref, signUpHref: ways.signUpHref, messages })

  if (order.sent) return <StorefrontOrderSent {...order.sent} continueHref={continueHref} messages={messages} />
  // Emptied elsewhere — another tab, the cart's own page: nothing is left to check out, and the cart says so.
  if (view.rows.length === 0) return <StorefrontCart rows={[]} subtotalCents={0} count={0} locale={locale} continueHref={continueHref} linkComponent={AppLink} messages={messages} />

  function place() {
    // The shop does not reach the address, or hands nothing over now: nothing is sent to be refused.
    if (blocked) return setAsked("shipping")
    if (!payment) return setAsked("payment")
    // A coupon in force, or credit ticked, whose price did not come back: the order would go out at
    // a price nobody read. The press asks for it again; the button waits for the answer.
    if (pricing.couponBlock || pricing.creditBlock) {
      pricing.recheck()
      return setAsked(pricing.couponBlock ? "coupon" : "credit")
    }
    setAsked(null)

    order.send(
      {
        items: orderItemsOf(view.rows),
        fulfillment: choice.fulfillment,
        ...payment,
        // Where a delivery goes, the carrier it goes by and the fee the summary shows: the API quotes again, and refuses the order at any other (BEELINK-178).
        ...leaving,
        ...(pricing.orderCoupon ? { couponCode: pricing.orderCoupon } : {}),
        ...(pricing.orderCashbackCents > 0 ? { cashbackCents: pricing.orderCashbackCents } : {}),
      },
      {
        placed: () => {
          clear()
          pricing.forget()
        },
        refused: (errorCode) => {
          // The session, the shopper's record or the shop's payments moved: the page reads them again.
          if (rereadsTheCart(errorCode)) router.refresh()
          // The coupon, the delivery's fee or the credit stopped holding since it was priced: the cart is priced again, and says so itself.
          if (REPRICED.has(errorCode)) pricing.recheck()
        },
      },
    )
  }

  // Said only while it still holds: a payment since chosen, or a coupon since checked, takes its sentence away.
  const unchecked = asked === "coupon" && pricing.couponBlock === "failed" ? text.couponUnchecked : asked === "credit" && pricing.creditBlock === "failed" ? text.cashbackUseUnchecked : null
  const missing = asked === "shipping" ? blocked : asked === "payment" && !payment ? text.checkoutChoosePayment : unchecked
  const refusal = order.error
    ? checkoutRefusalOf(order.error instanceof ShopperOrderError ? order.error : { errorCode: "UNKNOWN" }, view.rows, text, {
        pickup: choice.fulfillment === "PICKUP",
        money: (cents) => formatCents(cents, locale, "BRL"),
        online: paysOnline,
      })
    : null
  // A changed choice or coupon is a new order to try: the refusal of the last one no longer describes it.
  const changed = (change: () => void) => {
    change()
    setAsked(null)
    order.reset()
  }

  return (
    <StorefrontCheckoutLayout
      summary={
        <StorefrontCheckoutSummary
          rows={view.rows.map((row) => ({ ...row, key: rowKeyOf(row), href: cartHref, ...pricing.lines.get(rowKeyOf(row)) }))}
          count={view.count}
          amount={pricing.total ?? formatCents(pricing.subtotalCents, locale, "BRL")}
          pricing={pricing.pricing}
          editHref={pathWithCoupon(cartHref, pricing.carried)}
          locale={locale}
          linkComponent={AppLink}
          messages={messages}
        >
          <StorefrontAffiliateNoteLive messages={messages} />
          <StorefrontCartTotals
            subtotalCents={pricing.subtotalCents}
            count={view.count}
            discounts={pricing.discounts}
            delivery={pricing.delivery}
            total={pricing.total}
            offer={pricing.offer}
            cashback={pricing.cashback}
            pricing={pricing.pricing}
            stale={pricing.stale}
            locale={locale}
            messages={messages}
          />
        </StorefrontCheckoutSummary>
      }
      controls={<CartPriceControls pricing={pricing} offers={offers} signedOut={!buyer} signedOutBenefit={signedOutBenefit} collapsed disabled={order.pending || view.count === 0} onChange={changed} locale={locale} messages={messages} />}
      steps={
        <StorefrontCheckout
          channel={checkoutChannelOf({ offlineMethods, online, nothingToPay }, payment, Boolean(whatsapp))}
          customer={
            buyer
              ? {
                  lines: [buyer.name, buyer.phone].filter((line): line is string => Boolean(line)),
                  // A visitor gave a WhatsApp, and gives the address in the checkout itself.
                  complete: shopper ? isReachable(shopper) : true,
                  editHref: ways.editHref,
                  // A visitor's "Alterar" ends their purchase session and asks again, by a post.
                  editAction: shopper ? null : { action: `/${slug}/api/customer/checkout/sair`, hidden: { retorno: checkoutBackOf(identityHrefs.checkoutHref, pricing.carried) } },
                  addresses,
                  addAddressHref: ways.addAddressHref,
                  addressForm,
                }
              : null
          }
          signIn={ways}
          identity={whoIsBuying}
          paymentMethods={offlineMethods}
          online={online}
          nothingToPay={nothingToPay}
          choice={choice}
          onChoiceChange={(next) => {
            if (next.paymentMethod && next.paymentMethod !== choice.paymentMethod) told.paymentPicked()
            changed(() => setChoice(next))
          }}
          shipping={shipping}
          recipientDocument={recipientDocument}
          deliveryIssue={deliveryIssue}
          onPlace={place}
          pending={order.pending}
          error={closedNow ?? missing ?? refusal}
          // Nothing to order, or what the order goes with — its coupon, the credit ticked, a delivery's fee — is still being priced.
          disabled={closedNow !== null || view.count === 0 || pricing.couponBlock === "checking" || pricing.creditBlock === "checking" || (choice.fulfillment === "DELIVERY" && pricing.stale)}
          id={CHECKOUT_ANCHOR}
          messages={messages}
        />
      }
      messages={messages}
    />
  )
}
