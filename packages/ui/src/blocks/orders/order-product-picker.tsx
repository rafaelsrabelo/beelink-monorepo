// React
import { useRef } from "react"

// Libs
import { ArrowLeftIcon, PlusIcon } from "lucide-react"

// UI
import { Badge } from "@harness-monorepo/ui/components/badge"
import { Button } from "@harness-monorepo/ui/components/button"
import { Input } from "@harness-monorepo/ui/components/input"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import { useFocusOnSwap } from "@harness-monorepo/ui/hooks/use-focus-on-swap"

// Locales
import { defaultMessages, format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// Block
import { OrderProductList, type OrderProductMore } from "./order-product-list"
import type { OrderProductOption, OrderVariantOption } from "@harness-monorepo/ui/lib/order-form"

export interface OrderProductPickerProps {
  query: string
  onQueryChange: (query: string) => void
  /** The catalogue's answer for the query, as far as it was read; the whole catalogue when nothing is typed. */
  products: readonly OrderProductOption[]
  /** What is left to read of that answer; null once all of it is on the list. */
  more?: OrderProductMore | null
  /** The product just pressed, while its combinations are read. */
  reading?: string | null
  /** How many of each product the order carries, by the product's id. */
  inOrder?: Readonly<Record<string, number>>
  searching?: boolean
  onChoose: (product: OrderProductOption) => void
  /** The product whose combinations are on screen; `variants` is null while they are read. */
  chosen: { product: OrderProductOption; variants: readonly OrderVariantOption[] | null } | null
  onBack: () => void
  onAdd: (variant: OrderVariantOption) => void
  money: (cents: number) => string
  messages?: UiMessages
}

function Rows() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  )
}

/**
 * Picking what was sold in two steps: the product from the catalogue, then which of its
 * combinations, each with its own price and whether any is left. One with none left is marked and
 * still added — whether to sell it is the shopkeeper's call.
 */
export function OrderProductPicker({
  query,
  onQueryChange,
  products,
  more = null,
  reading = null,
  inOrder = {},
  searching = false,
  onChoose,
  chosen,
  onBack,
  onAdd,
  money,
  messages = defaultMessages,
}: OrderProductPickerProps) {
  const text = messages.orders.form
  const container = useRef<HTMLDivElement>(null)
  // Where the catalogue was scrolled to: choosing a flavour takes the list away, and the next product is picked from there.
  const place = useRef(0)
  useFocusOnSwap(chosen ? `product:${chosen.product.id}` : "search", container)

  if (chosen) {
    return (
      <div ref={container} className="flex flex-col gap-3">
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={onBack}>
          <ArrowLeftIcon />
          {text.productBack}
        </Button>
        <p className="font-medium">{chosen.product.name}</p>
        {chosen.variants === null ? (
          <Rows />
        ) : (
          <ul className="divide-border flex flex-col divide-y rounded-lg border">
            {chosen.variants.map((variant) => {
              const name = variant.label ?? chosen.product.name
              const full = variant.label ? `${chosen.product.name} (${variant.label})` : chosen.product.name
              return (
                <li key={variant.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm">{name}</span>
                    <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs">
                      <span className="tabular-nums">{money(variant.priceCents)}</span>
                      {variant.sku ? <span>{variant.sku}</span> : null}
                      {variant.outOfStock ? (
                        <Badge variant="outline" className="border-destructive/40 text-destructive">
                          {text.outOfStock}
                        </Badge>
                      ) : null}
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={format(text.variantAdd, { name: full })}
                    onClick={() => onAdd(variant)}
                  >
                    <PlusIcon />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    )
  }

  return (
    <div ref={container} className="flex flex-col gap-3">
      <Input
        type="search"
        enterKeyHint="search"
        aria-label={text.productSearchLabel}
        placeholder={text.productSearchPlaceholder}
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        // It sits in the order's form: Enter here searches, it never registers the order.
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault()
        }}
      />
      {searching && products.length === 0 ? (
        <Rows />
      ) : products.length === 0 ? (
        <p className="text-muted-foreground text-sm">{text.productNone}</p>
      ) : (
        <OrderProductList key={query} products={products} onChoose={onChoose} reading={reading} inOrder={inOrder} more={more} place={query === "" ? place : null} money={money} messages={messages} />
      )}
    </div>
  )
}
