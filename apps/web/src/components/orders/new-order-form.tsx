"use client"

// React
import { useRef, useState } from "react"
import type { KeyboardEvent } from "react"

// UI
import { OrderCustomerSection } from "@harness-monorepo/ui/blocks/orders/order-customer-section"
import { OrderDetailsFields } from "@harness-monorepo/ui/blocks/orders/order-details-fields"
import { OrderLines } from "@harness-monorepo/ui/blocks/orders/order-lines"
import { OrderProductPicker } from "@harness-monorepo/ui/blocks/orders/order-product-picker"
import { OrderSummary } from "@harness-monorepo/ui/blocks/orders/order-summary"
import { formatCents } from "@harness-monorepo/ui/blocks/storefront/storefront-price"
import { FieldError } from "@harness-monorepo/ui/components/field"
import { defaultLocale } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import type { WebMessages } from "@/locales"
import { NewOrderAffiliateSection } from "@/components/affiliates/new-order-affiliate-section"
import { pageErrorCopy } from "@/components/design/page-error-copy"
import { useStore } from "@/services/stores/store-hooks"
import { useNewOrder, type NewOrderOptions } from "./use-new-order"
import { useOrderCustomer } from "./use-order-customer"

export interface NewOrderFormProps extends NewOrderOptions {
  slug: string
  /** Opened from a customer's page: that customer is already chosen. */
  customerId: string | null
  messages: UiMessages
  web: WebMessages
}

const money = (cents: number) => formatCents(cents, defaultLocale, "BRL")

const CARD = "bg-shell-surface border-shell-border flex flex-col gap-4 rounded-xl border p-5 shadow-xs"

/**
 * Enter in a one-line box would press "Registrar pedido" for whoever was only searching or typing
 * a fee. The order is registered by its button; the note, a textarea, keeps its new lines.
 */
function holdEnter(event: KeyboardEvent<HTMLFormElement>) {
  if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault()
}

/** A refused save points at what refused it: the first section with an error takes the focus. */
function focusFirstRefusal(form: HTMLFormElement | null) {
  const error = form?.querySelector<HTMLElement>('[data-slot="field-error"]')
  if (!error) return
  const control = error.closest("section")?.querySelector<HTMLElement>("input:not([type=hidden]), button:not([disabled])")
  error.scrollIntoView({ block: "center" })
  control?.focus({ preventScroll: true })
}

/**
 * The form of a sale the shopkeeper closed elsewhere, on its own page and in the manager's sheet:
 * one column, and the summary beside it where the page is wide enough. The summary is computed as
 * the API computes it.
 */
export function NewOrderForm({ slug, customerId, onSaved, fulfillment, messages, web }: NewOrderFormProps) {
  const text = messages.orders.form
  const store = useStore(slug)
  const customer = useOrderCustomer(slug, customerId, messages, web)
  // `""` is nobody: a sale credits an affiliate only when the shopkeeper names one (IMPULSEIA-107).
  const [affiliateId, setAffiliateId] = useState("")
  const order = useNewOrder(slug, customer.selected, messages, affiliateId, { ...(onSaved ? { onSaved } : {}), ...(fulfillment ? { fulfillment } : {}) })
  const form = useRef<HTMLFormElement>(null)

  return (
    <form
      ref={form}
      noValidate
      onKeyDown={holdEnter}
      onSubmit={(event) => {
        event.preventDefault()
        if (!order.submit()) requestAnimationFrame(() => focusFirstRefusal(form.current))
      }}
    >
      <div className="grid items-start gap-6 @4xl/main:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <OrderCustomerSection
            selected={customer.selected}
            onSelect={customer.select}
            onClear={customer.clear}
            search={customer.search}
            create={customer.create}
            loading={customer.loading}
            error={customer.initialError ?? order.issues.customer}
            messages={messages}
          />

          <section aria-labelledby="new-order-products" className={CARD}>
            <h2 id="new-order-products" className="font-semibold">
              {text.products}
            </h2>
            <OrderProductPicker {...order.picker} money={money} messages={messages} />
            {order.productError ? <FieldError>{pageErrorCopy(order.productError, web)}</FieldError> : null}
            <h3 id="new-order-lines" className="text-muted-foreground text-sm font-medium">
              {text.linesTitle}
            </h3>
            <OrderLines {...order.lines} labelledBy="new-order-lines" money={money} messages={messages} />
            <FieldError>{order.issues.lines}</FieldError>
            <p role="status" className="sr-only">
              {order.announcement}
            </p>
          </section>

          <section aria-labelledby="new-order-details" className={CARD}>
            <h2 id="new-order-details" className="font-semibold">
              {text.detailsTitle}
            </h2>
            <OrderDetailsFields {...order.details} paymentMethods={store.data?.paymentMethods ?? []} issues={order.issues} messages={messages} />
          </section>

          <NewOrderAffiliateSection slug={slug} value={affiliateId} onChange={setAffiliateId} disabled={order.save.isPending} messages={messages} />
        </div>

        {/* Below the panel's fixed header, not under it. */}
        <div className="@4xl/main:sticky @4xl/main:top-[calc(var(--spacing-header)+1rem)]">
          <OrderSummary
            totals={order.totals}
            pricing={order.pricing}
            unpriced={order.unpriced}
            money={money}
            // Still disabled once saved: the screen is on its way to the order, and a second press would be a second order.
            pending={order.save.isPending || order.save.isSuccess}
            error={order.cashbackUnpriced ? text.cashbackUnpriced : pageErrorCopy(order.save.error, web)}
            cashback={order.cashback}
            messages={messages}
          />
        </div>
      </div>
    </form>
  )
}
