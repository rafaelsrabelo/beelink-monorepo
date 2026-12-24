"use client"

// React
import { useId } from "react"

// Libs
import { XIcon } from "lucide-react"

// UI
import { OrderStatusBadge } from "@harness-monorepo/ui/blocks/orders/order-status-badge"
import { Button } from "@harness-monorepo/ui/components/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@harness-monorepo/ui/components/sheet"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@harness-monorepo/ui/components/tabs"
import { format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import type { WebMessages } from "@/locales"
import { ShopConversationLive } from "@/components/conversations/shop-conversation-live"
import { pageErrorCopy } from "@/components/design/page-error-copy"
import { usePaymentSeen } from "@/components/orders/use-payment-seen"
import type { GestorOrderTab } from "@/lib/gestor-board"
import { useOrder } from "@/services/orders/order-hooks"
import { useStore } from "@/services/stores/store-hooks"
import { GestorOrderBody } from "./gestor-order-body"

export interface GestorOrderSheetProps {
  slug: string
  number: number
  /** Beside the board, part of the page; otherwise over it, a dialog. */
  docked: boolean
  tab: GestorOrderTab
  onTab: (tab: GestorOrderTab) => void
  onClose: () => void
  locale: string
  messages: UiMessages
  web: WebMessages
}

/**
 * An order opened beside the board (plan 2026-11-10--modo-gestor): "Pedido" — the order and calling
 * its courier — and "Conversa", the order's chat with its customer. The tab is in the address, so
 * a conversation is a link the list of conversations can open straight. A wide screen keeps it docked, so
 * the next order is one tap away; a narrow one draws it over the board.
 */
export function GestorOrderSheet({ slug, number, docked, tab, onTab, onClose, locale, messages, web }: GestorOrderSheetProps) {
  const text = messages.gestor.order
  const id = useId()
  const order = useOrder(slug, number)
  const store = useStore(slug)
  usePaymentSeen(slug, number, order.data?.payment?.unseen === true)

  const title = format(text.title, { number: String(number) })
  const who = order.data ? (
    <>
      <span className="text-foreground font-medium">{order.data.customer.name}</span>
      <OrderStatusBadge status={order.data.status} fulfillment={order.data.fulfillment} messages={messages} />
    </>
  ) : null
  const body = (
    <Tabs value={tab} onValueChange={(next) => onTab(next === "conversa" ? "conversa" : "pedido")} className="flex min-h-0 flex-1 flex-col gap-0">
      <TabsList variant="line" className="w-full justify-start px-5">
        <TabsTrigger value="pedido">{text.tabs.order}</TabsTrigger>
        <TabsTrigger value="conversa">{text.tabs.conversation}</TabsTrigger>
      </TabsList>
      <TabsContent value="pedido" className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {order.isPending ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-9 w-48" />
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : order.data ? (
          <GestorOrderBody slug={slug} order={order.data} shopName={store.data?.name ?? ""} locale={locale} messages={messages} web={web} />
        ) : (
          <p role="alert" className="text-destructive text-sm">
            {pageErrorCopy(order.error, web) ?? text.failed}
          </p>
        )}
      </TabsContent>
      <TabsContent value="conversa" className="flex min-h-0 flex-1 flex-col px-5 py-4">
        <ShopConversationLive slug={slug} number={number} locale={locale} headed={false} messages={messages} />
      </TabsContent>
    </Tabs>
  )

  if (docked) {
    return (
      <aside aria-labelledby={id} className="bg-shell-surface border-shell-border flex w-96 shrink-0 flex-col overflow-hidden rounded-2xl border xl:w-[27rem]">
        <header className="flex items-start gap-3 border-b px-5 pt-4 pb-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 id={id} className="text-foreground text-2xl leading-tight font-bold tabular-nums">
              {title}
            </h2>
            {who ? <p className="flex flex-wrap items-center gap-2 text-sm">{who}</p> : null}
          </div>
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label={text.close} onClick={onClose}>
            <XIcon aria-hidden="true" />
          </Button>
        </header>
        {body}
      </aside>
    )
  }

  return (
    <Sheet
      open
      onOpenChange={(open: boolean) => {
        if (!open) onClose()
      }}
    >
      <SheetContent side="right" closeLabel={text.close} className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b px-5 pt-5 pb-3">
          <SheetTitle className="text-lg tabular-nums">{title}</SheetTitle>
          {who ? <SheetDescription className="flex flex-wrap items-center gap-2">{who}</SheetDescription> : null}
        </SheetHeader>
        {body}
      </SheetContent>
    </Sheet>
  )
}
