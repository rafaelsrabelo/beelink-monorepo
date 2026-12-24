// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import type { GestorUberDeliveryView } from "./gestor-uber-types"

export interface GestorUberDeliveryProps {
  delivery: GestorUberDeliveryView
  messages?: UiMessages
}

/** Where the Uber courier last called stands, and what is known of them. */
export function GestorUberDelivery({ delivery, messages = defaultMessages }: GestorUberDeliveryProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <p aria-live="polite" className="text-foreground font-semibold">
        {delivery.status}
      </p>
      {delivery.facts.length ? (
        <ul className="text-shell-muted flex flex-col gap-0.5 text-sm">
          {delivery.facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      ) : null}
      {delivery.testMode ? <p className="bg-muted rounded-lg px-3 py-2 text-sm">{messages.gestor.uber.testMode}</p> : null}
    </div>
  )
}
