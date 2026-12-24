// Types
import type { Product } from "@harness-monorepo/contracts"
import type { GestorProductFilter, GestorProductRow } from "@harness-monorepo/ui/blocks/gestor/gestor-product-list"

// UI
import { formatCents } from "@harness-monorepo/ui/blocks/storefront/storefront-price"

/** "Paçoca" is found by "pacoca": nobody at a counter types the accents. */
const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()

/** The products a search and a filter leave, in the shop's order. Every word typed has to be in the name or the category. */
export function gestorProductRowsOf(products: readonly Product[], { search, filter, locale }: { search: string; filter: GestorProductFilter; locale: string }): GestorProductRow[] {
  const words = plain(search).split(/\s+/).filter(Boolean)

  return products
    .filter((product) => filter === "all" || (product.status === "ACTIVE") === (filter === "on"))
    .filter((product) => {
      const said = plain(`${product.name} ${product.category?.name ?? ""}`)
      return words.every((word) => said.includes(word))
    })
    .map((product) => ({
      id: product.id,
      name: product.name,
      detail: [product.category?.name, formatCents(product.priceCents, locale, "BRL")].filter(Boolean).join(" · "),
      imageUrl: product.images[0]?.url ?? null,
      active: product.status === "ACTIVE",
      soldOut: product.soldOut,
    }))
}
