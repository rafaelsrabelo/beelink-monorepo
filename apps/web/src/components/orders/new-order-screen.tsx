// Libs
import { ArrowLeftIcon } from "lucide-react"

// Types
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import type { WebMessages } from "@/locales"
import { AppLink } from "@/components/app-link"
import { NewOrderForm } from "./new-order-form"

export interface NewOrderScreenProps {
  slug: string
  /** Opened from a customer's page: that customer is already chosen. */
  customerId: string | null
  messages: UiMessages
  web: WebMessages
}

/** Registering a sale the shopkeeper closed elsewhere — on WhatsApp, at the counter. Saving opens the order that was written. */
export function NewOrderScreen({ slug, customerId, messages, web }: NewOrderScreenProps) {
  const text = messages.orders.form

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 lg:px-6">
      <header className="flex flex-col gap-2">
        <AppLink
          href={`/admin/${slug}/orders`}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex w-fit items-center gap-1 rounded-sm text-sm outline-none focus-visible:ring-2"
        >
          <ArrowLeftIcon className="size-4" />
          {text.back}
        </AppLink>
        <h1 className="text-2xl font-semibold">{text.title}</h1>
        <p className="text-muted-foreground text-sm">{text.description}</p>
      </header>

      <NewOrderForm slug={slug} customerId={customerId} messages={messages} web={web} />
    </div>
  )
}
