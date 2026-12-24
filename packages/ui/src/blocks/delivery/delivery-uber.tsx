// Libs
import { TriangleAlertIcon } from "lucide-react"

// UI
import { buttonVariants } from "@harness-monorepo/ui/components/button"
import type { DeliveryUberView } from "@harness-monorepo/ui/lib/delivery"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { AnchorLink, type LinkComponent } from "../auth/auth-link"

export interface DeliveryUberProps {
  view: DeliveryUberView
  /** The Uber integration's own page, where the keys are connected. */
  href: string
  linkComponent?: LinkComponent
  messages?: UiMessages
}

/** Where the shop's Uber Direct account stands, inside the Uber card, and the way to what is missing. */
export function DeliveryUber({ view, href, linkComponent: Link = AnchorLink, messages = defaultMessages }: DeliveryUberProps) {
  const text = messages.delivery.uber
  if (!view.available) return <p className="text-muted-foreground text-sm">{text.unavailable}</p>

  const connected = view.status === "CONNECTED"
  const broken = view.status === "NEEDS_RECONNECT"
  return (
    <div className="flex flex-col items-start gap-3">
      {broken ? (
        <p role="alert" className="text-destructive flex items-start gap-2 text-sm">
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {text.needsReconnect}
        </p>
      ) : (
        <p className="text-muted-foreground text-sm">{connected ? `${text.connected} ${text.address}` : text.disconnected}</p>
      )}
      {connected && view.testMode ? <p className="bg-warning text-warning-foreground rounded-lg px-3 py-2 text-sm">{text.testMode}</p> : null}
      <Link href={href} className={buttonVariants({ variant: "outline" })}>
        {connected ? text.manage : broken ? text.reconnect : text.connect}
      </Link>
    </div>
  )
}
