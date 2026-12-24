"use client"

// React
import { useEffect, useState } from "react"

// Next
import { useRouter, useSearchParams } from "next/navigation"

// UI
import { GestorBoard } from "@harness-monorepo/ui/blocks/gestor/gestor-board"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@harness-monorepo/ui/components/alert-dialog"
import { Button, buttonVariants } from "@harness-monorepo/ui/components/button"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import { orderPaymentStateOf } from "@harness-monorepo/ui/lib/order-payment"
import { format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import type { WebMessages } from "@/locales"
import { AppLink } from "@/components/app-link"
import { pageErrorCopy } from "@/components/design/page-error-copy"
import { gestorColumnsOf, gestorHrefOf, gestorOrderHrefOf, gestorSaleHrefOf, nextStatusOf, WAITING_EVERY_MS } from "@/lib/gestor-board"
import { useMoveOrder, useOrders } from "@/services/orders/order-hooks"
import { GestorOrderSheet } from "./gestor-order-sheet"
import { GestorSaleSheet } from "./gestor-sale-sheet"
import { useWideScreen } from "./use-wide-screen"

/** As many open orders as a counter holds at once; past it, the oldest are still in "Ver todos os pedidos". */
const OPEN_SHOWN = 100
const DONE_SHOWN = 5
const MINUTE = 60_000

export interface GestorBoardScreenProps {
  slug: string
  locale: string
  messages: UiMessages
  web: WebMessages
}

/**
 * The manager's board (plan 2026-11-10--modo-gestor): the open orders in their sections and the last
 * ones delivered, an order opened beside them by the address (`?pedido=`) or a sale being registered (`?venda=nova`), accepting and taking
 * an order a step on from its card, and refusing with a yes — or, for an order that holds its customer's money, on its refund's screen.
 */
export function GestorBoardScreen({ slug, locale, messages, web }: GestorBoardScreenProps) {
  const text = messages.gestor.board
  const router = useRouter()
  const params = useSearchParams()
  const opened = Math.max(Number(params.get("pedido")) || 0, 0) || null
  const tab = params.get("aba") === "conversa" ? "conversa" : "pedido"

  const wide = useWideScreen()
  const selling = params.get("venda") === "nova"
  // The sale being typed stays drawn while its sheet is closed.
  const [saleBegun, setSaleBegun] = useState(false)
  if (selling && !saleBegun) setSaleBegun(true)
  /** Counts the sales registered: each one leaves an empty form for the next. */
  const [sale, setSale] = useState(0)

  const open = useOrders(slug, { status: "OPEN", pageSize: OPEN_SHOWN }, { refetchInterval: WAITING_EVERY_MS })
  const done = useOrders(slug, { status: "DELIVERED", pageSize: DONE_SHOWN })
  const move = useMoveOrder(slug)
  const [refusing, setRefusing] = useState<number | null>(null)

  // "há 3 min." keeps counting while nothing else changes.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), MINUTE)
    return () => window.clearInterval(timer)
  }, [])

  if (open.isPending) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full rounded-xl lg:max-w-sm" />
        <div className="grid gap-2 lg:grid-cols-2">
          {[0, 1, 2, 3].map((section) => (
            <Skeleton key={section} className="h-56 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  if (!open.data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-destructive text-sm">
          {pageErrorCopy(open.error, web) ?? text.failed}
        </p>
        <Button type="button" variant="outline" onClick={() => void open.refetch()}>
          {text.retry}
        </Button>
      </div>
    )
  }

  const orders = open.data.orders
  const refuse = (number: number) => {
    const order = orders.find((candidate) => candidate.number === number)
    // An order that holds money is cancelled with its refund, which has a screen of its own (BEELINK-208).
    if (order && orderPaymentStateOf(order) === "paid") router.push(`/admin/${slug}/orders/${number}/refund?cancel=1` as Parameters<typeof router.push>[0])
    else setRefusing(number)
  }

  const advance = (number: number) => {
    const next = nextStatusOf(orders.find((order) => order.number === number)?.status ?? "RECEIVED")
    if (next) move.mutate({ number, status: next })
  }

  // One order at a time: docked, the next one opens with no closing between, and a courier's quote or
  // a half-written message must not pass on to it.
  const order = opened ? (
    <GestorOrderSheet
      key={opened}
      slug={slug}
      number={opened}
      docked={wide}
      tab={tab}
      onTab={(next) => router.replace(gestorOrderHrefOf(slug, opened, next) as Parameters<typeof router.replace>[0])}
      onClose={() => router.replace(gestorHrefOf(slug) as Parameters<typeof router.replace>[0])}
      locale={locale}
      messages={messages}
      web={web}
    />
  ) : null

  return (
    <>
      {move.error ? (
        <p role="alert" className="text-destructive text-sm">
          {pageErrorCopy(move.error, web)}
        </p>
      ) : null}
      <GestorBoard
        columns={gestorColumnsOf(orders, done.data?.orders ?? [], { slug, locale, messages, now })}
        onAccept={(number) => move.mutate({ number, status: "ACCEPTED" })}
        onRefuse={refuse}
        onAdvance={advance}
        pendingNumber={move.isPending ? (move.variables?.number ?? null) : null}
        current={opened}
        opened={wide ? order : null}
        allOrdersHref={`/admin/${slug}/orders`}
        newSaleHref={gestorSaleHrefOf(slug)}
        linkComponent={AppLink}
        messages={messages}
      />

      <AlertDialog open={refusing !== null} onOpenChange={(next: boolean) => (next ? undefined : setRefusing(null))}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{format(text.refuseTitle, { number: String(refusing ?? "") })}</AlertDialogTitle>
            <AlertDialogDescription>{text.refuseText}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{text.refuseKeep}</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              onClick={() => {
                if (refusing !== null) move.mutate({ number: refusing, status: "CANCELLED" })
                setRefusing(null)
              }}
            >
              {text.refuseConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {saleBegun ? (
        <GestorSaleSheet
          key={sale}
          slug={slug}
          open={selling}
          onClose={() => router.replace(gestorHrefOf(slug) as Parameters<typeof router.replace>[0])}
          onSaved={(order) => {
            setSale((done) => done + 1)
            router.replace(gestorOrderHrefOf(slug, order.number) as Parameters<typeof router.replace>[0])
          }}
          messages={messages}
          web={web}
        />
      ) : null}

      {wide ? null : order}
    </>
  )
}
