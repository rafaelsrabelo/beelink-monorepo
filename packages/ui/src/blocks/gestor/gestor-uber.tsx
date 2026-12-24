"use client"

// React
import { useId, useState } from "react"

// Libs
import { NavigationIcon } from "lucide-react"

// UI
import { Button, buttonVariants } from "@harness-monorepo/ui/components/button"

// Locales
import { defaultMessages, format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { AnchorLink, type LinkComponent } from "../auth/auth-link"
import { GestorUberCancel } from "./gestor-uber-cancel"
import { GestorUberDelivery } from "./gestor-uber-delivery"
import type { GestorUberDeliveryView, GestorUberNote, GestorUberQuoteView } from "./gestor-uber-types"

export type { GestorUberDeliveryView, GestorUberNote, GestorUberQuoteView } from "./gestor-uber-types"

export interface GestorUberProps {
  /** The last call, still going or ended; null when none was made. */
  delivery: GestorUberDeliveryView | null
  blockers: readonly GestorUberNote[]
  /** The order still goes out: a courier may be called. False for one delivered or cancelled. */
  open: boolean
  /** The customer chose Uber at checkout. */
  chosen: boolean
  /** The order is settled with the customer, and Uber's courier takes no payment. */
  collects: boolean
  quote: GestorUberQuoteView | null
  onQuote: () => void
  onCall: () => void
  onCancel: () => void
  pending: "quote" | "call" | "cancel" | null
  /** Why the last step did not go through, in words. */
  error?: string | null
  linkComponent?: LinkComponent
  messages?: UiMessages
}

/**
 * Uber's courier, inside the order it is for: the price first, then the call at that price — two
 * presses, since the second one spends the shop's money — and from there where the courier is.
 */
export function GestorUber({ delivery, blockers, open, chosen, collects, quote, onQuote, onCall, onCancel, pending, error, linkComponent: Link = AnchorLink, messages = defaultMessages }: GestorUberProps) {
  const text = messages.gestor.uber
  const id = useId()
  const [confirming, setConfirming] = useState(false)
  const active = delivery?.active ?? false
  const callable = open && !active && blockers.length === 0

  return (
    <section aria-labelledby={id} className="border-shell-border flex flex-col gap-3 rounded-xl border p-3.5">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="bg-foreground text-background flex size-10 shrink-0 items-center justify-center rounded-full">
          <NavigationIcon className="size-5" />
        </span>
        <div className="flex flex-col gap-1">
          <h4 id={id} className="text-foreground font-semibold">
            {text.title}
          </h4>
          {open && !active ? <p className="text-shell-muted text-sm">{chosen ? text.chosen : text.hint}</p> : null}
        </div>
      </div>

      {delivery ? <GestorUberDelivery delivery={delivery} messages={messages} /> : null}

      {open && !active && blockers.length ? (
        <ul className="flex flex-col gap-2 text-sm">
          {blockers.map((note) => (
            <li key={note.text} className="text-foreground">
              {note.text}{" "}
              {note.href ? (
                <Link href={note.href} className="font-medium underline underline-offset-4">
                  {note.linkLabel}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {callable ? (
        <>
          {collects ? <p className="bg-warning text-warning-foreground rounded-lg px-3 py-2 text-sm">{text.collects}</p> : null}
          {/* In the page before there is a price, so a reader hears it arrive. */}
          <p aria-live="polite" className="text-foreground text-sm font-semibold empty:hidden">
            {quote?.text}
          </p>
          {quote ? (
            <Button type="button" className="h-11 w-full font-semibold" onClick={onCall} disabled={pending !== null} focusableWhenDisabled>
              {pending === "call" ? text.calling : format(text.call, { fee: quote.fee })}
            </Button>
          ) : (
            <Button type="button" variant="outline" className="h-11 w-full font-semibold" onClick={onQuote} disabled={pending !== null} focusableWhenDisabled>
              {pending === "quote" ? text.seeing : delivery ? text.again : text.seePrice}
            </Button>
          )}
        </>
      ) : null}

      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}

      {delivery && active && (delivery.trackingHref || delivery.phoneHref || delivery.cancellable) ? (
        <div className="flex flex-wrap gap-2">
          {delivery.trackingHref ? (
            <a href={delivery.trackingHref} target="_blank" rel="noopener noreferrer" className={buttonVariants({ className: "h-11 font-semibold" })}>
              {text.track} <span className="sr-only">{text.newTab}</span>
            </a>
          ) : null}
          {delivery.phoneHref ? (
            <a href={delivery.phoneHref} className={buttonVariants({ variant: "outline", className: "h-11" })}>
              {text.phone}
            </a>
          ) : null}
          {delivery.cancellable ? (
            <Button type="button" variant="outline" className="h-11" onClick={() => setConfirming(true)} disabled={pending !== null} focusableWhenDisabled>
              {pending === "cancel" ? text.cancelling : text.cancel}
            </Button>
          ) : null}
        </div>
      ) : null}
      <GestorUberCancel open={confirming} onOpenChange={setConfirming} onConfirm={onCancel} messages={messages} />
    </section>
  )
}
