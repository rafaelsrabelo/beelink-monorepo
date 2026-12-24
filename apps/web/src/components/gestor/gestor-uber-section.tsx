"use client"

// UI
import { GestorUber } from "@harness-monorepo/ui/blocks/gestor/gestor-uber"
import { formatCents } from "@harness-monorepo/ui/blocks/storefront/storefront-price"
import { Button } from "@harness-monorepo/ui/components/button"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import { AppLink } from "@/components/app-link"
import { integrationPagesOf } from "@/lib/integration-pages"
import { uberDeliveryViewOf, uberErrorOf, uberNotesOf, uberQuoteViewOf } from "@/lib/order-uber"
import { OrderRequestError } from "@/services/orders/order-requests"
import { useCallOrderUber, useCancelOrderUber, useOrderUber, useQuoteOrderUber } from "@/services/orders/uber-hooks"

export interface GestorUberSectionProps {
  slug: string
  number: number
  /** The order still goes out. One that is over shows only how its courier did, if there was one. */
  open: boolean
  locale: string
  messages: UiMessages
}

/** Uber's courier for the opened order: its price, the call at it, and the courier followed while they are on the way. */
export function GestorUberSection({ slug, number, open, locale, messages }: GestorUberSectionProps) {
  const text = messages.gestor.uber
  const overview = useOrderUber(slug, number)
  const quote = useQuoteOrderUber(slug, number)
  const call = useCallOrderUber(slug, number)
  const cancel = useCancelOrderUber(slug, number)
  const money = (cents: number) => formatCents(cents, locale, "BRL")
  const time = (iso: string) => new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(new Date(iso))

  if (!overview.data) {
    if (!open) return null
    if (overview.isPending) return <Skeleton className="h-32 w-full rounded-xl" />
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
        {text.failed}
        <Button type="button" variant="outline" size="sm" onClick={() => void overview.refetch()}>
          {text.retry}
        </Button>
      </div>
    )
  }

  const { delivery, blockers, chosenAtCheckout, collectsPayment } = overview.data
  if (!open && !delivery) return null

  const failed = call.error ?? cancel.error ?? quote.error

  function reset() {
    call.reset()
    cancel.reset()
  }

  return (
    <GestorUber
      delivery={delivery ? uberDeliveryViewOf(delivery, { text, money, time }) : null}
      blockers={uberNotesOf(blockers, text, { integration: integrationPagesOf(slug).uberDirect, store: `/admin/${encodeURIComponent(slug)}/store` })}
      open={open}
      chosen={chosenAtCheckout}
      collects={collectsPayment}
      quote={quote.data ? uberQuoteViewOf(quote.data, { text, money }) : null}
      onQuote={() => {
        reset()
        quote.mutate()
      }}
      onCall={() => {
        if (!quote.data) return
        reset()
        // Called or refused, the price was spent: the next call is made at one seen anew.
        call.mutate(quote.data.quoteId, { onSettled: () => quote.reset() })
      }}
      onCancel={() => {
        reset()
        cancel.mutate()
      }}
      pending={call.isPending ? "call" : quote.isPending ? "quote" : cancel.isPending ? "cancel" : null}
      error={failed ? uberErrorOf(failed instanceof OrderRequestError ? failed.errorCode : "UNKNOWN", text.errors) : null}
      linkComponent={AppLink}
      messages={messages}
    />
  )
}
