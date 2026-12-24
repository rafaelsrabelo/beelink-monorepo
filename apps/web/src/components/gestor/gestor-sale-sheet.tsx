"use client"

// Types
import type { Order } from "@harness-monorepo/contracts"

// UI
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@harness-monorepo/ui/components/sheet"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import type { WebMessages } from "@/locales"
import { NewOrderForm } from "@/components/orders/new-order-form"

export interface GestorSaleSheetProps {
  slug: string
  open: boolean
  onClose: () => void
  onSaved: (order: Order) => void
  messages: UiMessages
  web: WebMessages
}

/**
 * Registering a sale beside the board (plan 2026-12-24--venda-no-gestor): the panel's own form,
 * starting as a pick-up, since most sales typed here are made at the counter. Closed, it keeps what
 * was typed: the bell rings in the middle of a sale, and accepting the order must not cost it.
 */
export function GestorSaleSheet({ slug, open, onClose, onSaved, messages, web }: GestorSaleSheetProps) {
  const text = messages.gestor.sale

  return (
    <Sheet
      open={open}
      onOpenChange={(next: boolean) => {
        if (!next) onClose()
      }}
    >
      {/* The primitive caps a right sheet by its own data variant; only the same variant widens it. */}
      <SheetContent side="right" keepMounted closeLabel={text.close} className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        <SheetHeader className="border-b px-5 pt-5 pb-3">
          <SheetTitle className="text-lg">{text.title}</SheetTitle>
          <SheetDescription>{text.intro}</SheetDescription>
        </SheetHeader>
        <div className="bg-background min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <NewOrderForm slug={slug} customerId={null} fulfillment="PICKUP" onSaved={onSaved} messages={messages} web={web} />
        </div>
      </SheetContent>
    </Sheet>
  )
}
