"use client"

// React
import { useState, type ReactNode } from "react"

// Libs
import { SearchIcon } from "lucide-react"

// UI
import { buttonVariants } from "@harness-monorepo/ui/components/button"
import { Input } from "@harness-monorepo/ui/components/input"
import { folded } from "@harness-monorepo/ui/lib/folded"

// Locales
import { defaultMessages } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { AnchorLink, type LinkComponent } from "../auth/auth-link"
import { GestorOrderCard } from "./gestor-order-card"
import { GestorRinging } from "./gestor-ringing"
import { GestorSection } from "./gestor-section"
import type { GestorCardView, GestorColumnKey, GestorColumns } from "./gestor-types"

export type { GestorCardView, GestorColumnKey, GestorColumns, GestorPaymentTone } from "./gestor-types"

/** Side by side on a wide screen: the kitchen's half, and what already left it. */
const HALVES = [
  ["NEW", "PREPARING"],
  ["READY", "ON_THE_WAY", "DONE"],
] as const satisfies readonly (readonly GestorColumnKey[])[]

export interface GestorBoardProps {
  columns: GestorColumns
  onAccept: (number: number) => void
  onRefuse: (number: number) => void
  /** Takes an order to its next column, from its card. */
  onAdvance: (number: number) => void
  /** The order a move is on its way for; its buttons wait. */
  pendingNumber?: number | null
  /** The number of the order opened beside the board. */
  current?: number | null
  /** The opened order itself, where the screen has room to keep it beside the board. */
  opened?: ReactNode
  allOrdersHref: string
  newSaleHref: string
  linkComponent?: LinkComponent
  messages?: UiMessages
}

/** "#1041", "1041" and "104" find order 1041; anything else is read as the customer's name. */
function matches(order: GestorCardView, search: string): boolean {
  const typed = folded(search.trim())
  return typed === "" || String(order.number).startsWith(typed.replace(/^#/, "")) || folded(order.customer).includes(typed)
}

/**
 * The counter (plan 2026-12-24--gestor-novo-visual): the orders in sections that fold, new to done,
 * the opened one beside them, and — while any is new — the band naming the one waiting the longest,
 * which is what the bell rings for. A search narrows the sections and never the band.
 */
export function GestorBoard({ columns, onAccept, onRefuse, onAdvance, pendingNumber = null, current = null, opened, allOrdersHref, newSaleHref, linkComponent: Link = AnchorLink, messages = defaultMessages }: GestorBoardProps) {
  const text = messages.gestor.board
  const [search, setSearch] = useState("")
  // A section is a queue, the oldest first: the one waiting the longest leads it.
  const ringing = columns.NEW[0] ?? null
  const found = (key: GestorColumnKey) => columns[key].filter((order) => matches(order, search))
  const none = search.trim() !== "" && HALVES.flat().every((key) => found(key).length === 0)

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1 lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-3 lg:min-h-0">
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="sr-only">{text.title}</h1>
          <div className="relative min-w-0 flex-1 basis-40 lg:max-w-sm">
            <SearchIcon aria-hidden="true" className="text-shell-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input type="search" aria-label={text.search} placeholder={text.search} value={search} onChange={(event) => setSearch(event.target.value)} className="bg-shell-surface h-11 rounded-xl pl-9" />
          </div>
          <Link href={newSaleHref} className={buttonVariants({ className: "h-11 rounded-xl px-4 font-semibold lg:ml-auto" })}>
            {text.newSale}
          </Link>
        </header>

        {/* Always there, so a reader hears the band when it comes. */}
        <div aria-live="polite" className="empty:hidden">
          {ringing ? (
            <GestorRinging
              order={ringing}
              waiting={columns.NEW.length - 1}
              onAccept={() => onAccept(ringing.number)}
              onRefuse={() => onRefuse(ringing.number)}
              pending={pendingNumber === ringing.number}
              linkComponent={Link}
              messages={messages}
            />
          ) : null}
        </div>
        <p role="status" className="text-shell-muted text-sm empty:hidden">
          {none ? text.noMatch : null}
        </p>

        <div className="grid gap-2 lg:min-h-0 lg:flex-1 lg:grid-cols-2">
          {HALVES.map((keys) => (
            <div key={keys[0]} className="flex min-w-0 flex-col gap-2 [scrollbar-width:thin] lg:min-h-0 lg:overflow-y-auto">
              {keys.map((key) => {
                const cards = found(key)
                return (
                  <GestorSection
                    key={key}
                    section={key}
                    count={cards.length}
                    footer={
                      key === "DONE" ? (
                        <Link href={allOrdersHref} className="focus-visible:ring-ring flex min-h-11 items-center self-center rounded-sm px-2 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2">
                          {text.allOrders}
                        </Link>
                      ) : null
                    }
                    messages={messages}
                  >
                    {cards.map((order) => (
                      <GestorOrderCard
                        key={order.number}
                        order={order}
                        onAccept={key === "NEW" ? () => onAccept(order.number) : undefined}
                        onAdvance={() => onAdvance(order.number)}
                        pending={pendingNumber === order.number}
                        ringing={key === "NEW"}
                        current={current === order.number}
                        linkComponent={Link}
                        messages={messages}
                      />
                    ))}
                  </GestorSection>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      {opened}
    </div>
  )
}
