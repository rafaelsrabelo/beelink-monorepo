"use client"

// React
import { useEffect, useLayoutEffect, useRef } from "react"
import type { RefObject } from "react"

// UI
import { Picture } from "@harness-monorepo/ui/components/picture"
import { Badge } from "@harness-monorepo/ui/components/badge"
import { Button } from "@harness-monorepo/ui/components/button"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import type { OrderProductOption } from "@harness-monorepo/ui/lib/order-form"
import { productImageOf } from "@harness-monorepo/ui/lib/product-image"
import { cn } from "@harness-monorepo/ui/lib/utils"

// Locales
import { defaultMessages, format } from "@harness-monorepo/ui/locales/index"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

/** How far from the end the next products are asked for, so they are there when the scroll arrives. */
const AHEAD_PX = 240

export interface OrderProductMore {
  onMore: () => void
  loading: boolean
  /** The last read failed: it waits for the button, since the scroll would ask again without end. */
  failed: boolean
}

export interface OrderProductListProps {
  products: readonly OrderProductOption[]
  onChoose: (product: OrderProductOption) => void
  reading?: string | null
  inOrder?: Readonly<Record<string, number>>
  more?: OrderProductMore | null
  /** Keeps the scroll between two draws of the list; null starts it at the top. */
  place?: RefObject<number> | null
  money: (cents: number) => string
  messages?: UiMessages
}

/** The catalogue in a box of its own that scrolls, reading on as it nears the end: the rest of the form stays a short way below. */
export function OrderProductList({ products, onChoose, reading = null, inOrder = {}, more = null, place = null, money, messages = defaultMessages }: OrderProductListProps) {
  const text = messages.orders.form
  const box = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (place && box.current) box.current.scrollTop = place.current
  }, [place])

  function readAhead() {
    const element = box.current
    if (!element || !more || more.loading || more.failed) return
    if (element.scrollHeight - element.scrollTop - element.clientHeight < AHEAD_PX) more.onMore()
  }

  // A page that does not fill the box leaves nothing to scroll, and no scroll would ask for the next.
  useEffect(readAhead)

  return (
    <div
      ref={box}
      onScroll={(event) => {
        if (place) place.current = event.currentTarget.scrollTop
        readAhead()
      }}
      className="max-h-[min(28rem,60svh)] overflow-y-auto rounded-lg border"
    >
      <ul className="divide-border flex flex-col divide-y" aria-label={text.products}>
        {products.map((product) => (
          <li key={product.id}>
            <button
              type="button"
              aria-label={format(text.productChoose, { name: product.name })}
              aria-describedby={inOrder[product.id] ? `in-order-${product.id}` : undefined}
              aria-busy={reading === product.id || undefined}
              onClick={() => onChoose(product)}
              className={cn(
                "hover:bg-muted focus-visible:ring-ring flex w-full items-center gap-3 px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset",
                reading === product.id && "opacity-60",
              )}
            >
              <Picture src={productImageOf(product.imageUrl)} alt="" loading="lazy" className="size-10 shrink-0 rounded-md object-cover" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="line-clamp-2 text-sm font-medium">{product.name}</span>
                <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  {[money(product.priceCents), product.sku].filter(Boolean).join(" · ")}
                  {inOrder[product.id] ? <Badge id={`in-order-${product.id}`}>{format(text.productInOrder, { count: String(inOrder[product.id]) })}</Badge> : null}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {more ? (
        <div className="border-t p-2">
          {more.loading ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <Button type="button" variant="ghost" className="h-10 w-full" onClick={more.onMore}>
              {text.productsMore}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  )
}
