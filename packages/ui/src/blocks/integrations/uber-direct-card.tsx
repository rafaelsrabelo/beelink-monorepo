"use client"

// React
import { useId, useRef, useState } from "react"

// Libs
import { CheckIcon, TriangleAlertIcon } from "lucide-react"

// UI
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@harness-monorepo/ui/components/alert-dialog"
import { Badge } from "@harness-monorepo/ui/components/badge"
import { Button, buttonVariants } from "@harness-monorepo/ui/components/button"
import { useFocusOnSwap } from "@harness-monorepo/ui/hooks/use-focus-on-swap"
import type { UberDirectCardView, UberDirectKeysValues } from "@harness-monorepo/ui/lib/integrations"
import { cn } from "@harness-monorepo/ui/lib/utils"

// Locales
import { defaultMessages, format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { AnchorLink, type LinkComponent } from "../auth/auth-link"
import { IntegrationLogo } from "./integration-logo"
import { UberDirectKeysForm } from "./uber-direct-keys-form"

export interface UberDirectCardProps {
  view: UberDirectCardView
  /** The brand's own mark, as a file the app serves. */
  logoSrc: string
  /** Where the delivery by Uber is switched on: the shop's Delivery tab. */
  deliveryHref: string
  /** Connects with the keys typed, or replaces the ones connected. Handed over once and kept by no prop. */
  onConnect: (keys: UberDirectKeysValues) => void
  connecting?: boolean
  /** Why the last keys were refused, in words. */
  connectError?: string
  /** The replacement was left without sending: a refusal said in it has nothing left to be about. */
  onReplaceCancel?: () => void
  onDisconnect: () => void
  disconnecting?: boolean
  /** Why the last disconnect did not go through, in words. */
  disconnectError?: string
  /** `h1` where the card is its page, so the page is not titled twice. */
  headingAs?: "h1" | "h2"
  linkComponent?: LinkComponent
  messages?: UiMessages
}

/**
 * The shop's Uber Direct account in the panel's Integrations: what connecting gives, the three keys,
 * and — connected — since when, whether the couriers are simulated, and the ways to change or leave.
 *
 * Replacing the keys shows the same form again. It belongs to the connection it was opened on: the
 * moment another takes its place the form is closed, and what was typed in it is gone.
 */
export function UberDirectCard({ view, logoSrc, deliveryHref, onConnect, connecting = false, connectError, onReplaceCancel, onDisconnect, disconnecting = false, disconnectError, headingAs: Heading = "h2", linkComponent: Link = AnchorLink, messages = defaultMessages }: UberDirectCardProps) {
  const text = messages.integrations.uberDirect
  const id = useId()
  const body = useRef<HTMLDivElement>(null)
  const [confirming, setConfirming] = useState(false)
  const [replacingAt, setReplacingAt] = useState<string | null>(null)
  const connected = view.status === "CONNECTED"
  const replacing = connected && replacingAt !== null && replacingAt === view.connectedAt
  const keyed = !connected || replacing
  useFocusOnSwap(keyed ? "keys" : "account", body)

  function leaveReplacement() {
    setReplacingAt(null)
    onReplaceCancel?.()
  }

  return (
    <section aria-labelledby={`${id}-title`} className="bg-shell-surface border-shell-border flex flex-col gap-4 rounded-xl border p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <IntegrationLogo src={logoSrc} />
        <Heading id={`${id}-title`} className={Heading === "h1" ? "text-2xl font-semibold" : "font-semibold"}>
          {text.title}
        </Heading>
        {view.available ? (
          <Badge variant={connected ? "success" : view.status === "NEEDS_RECONNECT" ? "destructive" : "outline"}>
            {connected ? <CheckIcon aria-hidden="true" /> : null}
            {{ DISCONNECTED: text.disconnectedBadge, CONNECTED: text.connected, NEEDS_RECONNECT: text.needsReconnectBadge }[view.status]}
          </Badge>
        ) : null}
        {view.available && view.testMode ? (
          <Badge variant="secondary" title={text.sandboxHint}>
            {text.sandbox}
          </Badge>
        ) : null}
      </div>
      <p className="text-muted-foreground text-sm">{text.lead}</p>

      {!view.available ? (
        <p className="bg-muted rounded-lg px-3 py-2 text-sm">{text.unavailable}</p>
      ) : (
        <div ref={body} className="flex flex-col gap-4">
          {view.status === "NEEDS_RECONNECT" ? (
            <div role="alert" className="border-destructive/30 bg-destructive/10 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm">
              <TriangleAlertIcon aria-hidden="true" className="text-destructive mt-0.5 size-4 shrink-0" />
              <span>{text.needsReconnect}</span>
            </div>
          ) : null}
          {connected && view.testMode ? <p className="bg-muted rounded-lg px-3 py-2 text-sm">{text.sandboxNote}</p> : null}
          {connected && view.connectedOn ? <p className="text-sm">{format(text.connectedSince, { when: view.connectedOn })}</p> : null}

          {keyed ? (
            <UberDirectKeysForm
              onSubmit={onConnect}
              pending={connecting}
              error={connectError}
              submitLabel={replacing ? text.replaceSubmit : view.status === "NEEDS_RECONNECT" ? text.reconnectSubmit : undefined}
              onCancel={replacing ? leaveReplacement : undefined}
              messages={messages}
            />
          ) : (
            <Link href={deliveryHref} className={buttonVariants({ className: "w-fit" })}>
              {text.deliveryLink}
            </Link>
          )}

          {view.status === "DISCONNECTED" || replacing ? null : (
            <div className="flex flex-wrap items-center gap-3">
              {connected ? (
                <Button type="button" variant="outline" disabled={disconnecting} onClick={() => setReplacingAt(view.connectedAt)}>
                  {text.replaceKeys}
                </Button>
              ) : null}
              <Button type="button" variant="outline" disabled={disconnecting || connecting} onClick={() => setConfirming(true)}>
                {text.disconnect}
              </Button>
            </div>
          )}
          {disconnectError ? (
            <p role="alert" className="text-destructive text-sm">
              {disconnectError}
            </p>
          ) : null}
        </div>
      )}

      <AlertDialog open={confirming} onOpenChange={(next: boolean) => setConfirming(next)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{text.disconnectTitle}</AlertDialogTitle>
            <AlertDialogDescription>{text.disconnectBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{text.disconnectCancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirming(false)
                onDisconnect()
              }}
              className={cn(buttonVariants({ variant: "destructive" }))}
            >
              {text.disconnectConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
