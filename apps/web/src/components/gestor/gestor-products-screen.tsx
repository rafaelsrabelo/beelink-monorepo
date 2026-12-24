"use client"

// React
import { useState } from "react"

// UI
import { GestorProductList, type GestorProductFilter } from "@harness-monorepo/ui/blocks/gestor/gestor-product-list"
import { Button } from "@harness-monorepo/ui/components/button"
import { Skeleton } from "@harness-monorepo/ui/components/skeleton"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import type { WebMessages } from "@/locales"
import { AppLink } from "@/components/app-link"
import { pageErrorCopy } from "@/components/design/page-error-copy"
import { gestorProductRowsOf } from "@/lib/gestor-products"
import { useWholeProductList } from "@/services/catalog/catalog-hooks"
import { useSwitchProduct } from "@/services/catalog/use-switch-product"

/** Rows drawn at a time: a counter finds a product by its name, not by scrolling a whole catalogue. */
const SHOWN = 60

export interface GestorProductsScreenProps {
  slug: string
  locale: string
  messages: UiMessages
  web: WebMessages
}

/**
 * The manager's products (plan 2026-12-24--produtos-no-gestor): what ran out is switched off, and on
 * again, without leaving the counter. Off is the panel's draft: out of the shop window, nothing lost.
 */
export function GestorProductsScreen({ slug, locale, messages, web }: GestorProductsScreenProps) {
  const text = messages.gestor.products
  const products = useWholeProductList(slug)
  const toggle = useSwitchProduct(slug)
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<GestorProductFilter>("all")
  const [shown, setShown] = useState(SHOWN)

  if (products.isPending) {
    return (
      <div className="flex max-w-4xl flex-col gap-5">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    )
  }

  if (!products.data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-destructive text-sm">
          {pageErrorCopy(products.error, web) ?? text.failed}
        </p>
        <Button type="button" variant="outline" onClick={() => void products.refetch()}>
          {text.retry}
        </Button>
      </div>
    )
  }

  const rows = gestorProductRowsOf(products.data, { search, filter, locale })

  return (
    <div className="flex flex-col gap-3">
      {toggle.error ? (
        <p role="alert" className="text-destructive text-sm">
          {pageErrorCopy(toggle.error, web)}
        </p>
      ) : null}
      <GestorProductList
        rows={rows.slice(0, shown)}
        onToggle={(id, active) => toggle.mutate({ id, active })}
        search={search}
        onSearchChange={(next) => {
          setSearch(next)
          setShown(SHOWN)
        }}
        filter={filter}
        onFilterChange={(next) => {
          setFilter(next)
          setShown(SHOWN)
        }}
        hasProducts={products.data.length > 0}
        {...(rows.length > shown ? { onShowMore: () => setShown(shown + SHOWN) } : {})}
        editHref={`/admin/${slug}/products`}
        linkComponent={AppLink}
        messages={messages}
      />
    </div>
  )
}
