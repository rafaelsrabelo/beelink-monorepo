// Libs
import { ClockIcon } from "lucide-react"

// UI
import { cn } from "@harness-monorepo/ui/lib/utils"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { BAND } from "./storefront-band"

export interface StorefrontClosedStripProps {
  /** "Loja fechada agora. Abre hoje às 14:00.", as the screen wrote it. */
  sentence: string
  messages?: UiMessages
}

/** Under the header of a shop that takes no orders now: when it does, and that the cart may wait for it. */
export function StorefrontClosedStrip({ sentence, messages = defaultMessages }: StorefrontClosedStripProps) {
  const text = messages.opening.storefront

  return (
    <section aria-label={text.region} className="w-full border-b border-shop-line bg-shop-primary-tint text-shop-on-background">
      <div className={cn(BAND, "flex items-start gap-2 py-2.5 text-sm leading-snug")}>
        <ClockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <p>
          <strong className="font-semibold">{sentence}</strong> {text.hint}
        </p>
      </div>
    </section>
  )
}
