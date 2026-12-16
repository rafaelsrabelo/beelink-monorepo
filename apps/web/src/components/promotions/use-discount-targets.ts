"use client"

// React
import { useState } from "react"

// UI
import type { PromotionCategoryOption } from "@harness-monorepo/ui/blocks/promotions/promotion-category-picker"
import type { DiscountTargetOption, PromotionScopeValue } from "@harness-monorepo/ui/lib/discount-form"

// App
import { useDebouncedValue } from "@/services/addresses/use-debounced-value"
import { useProductCategories, useProducts } from "@/services/catalog/catalog-hooks"

const SEARCH_DEBOUNCE_MS = 300
const SEARCH_PAGE_SIZE = 20

/** What a promotion's or a coupon's form is handed to choose its products and categories. */
export interface DiscountTargets {
  productQuery: string
  onProductQueryChange: (query: string) => void
  productResults: DiscountTargetOption[]
  productsSearching: boolean
  categories: PromotionCategoryOption[] | null
  onRetryCategories: (() => void) | undefined
}

/**
 * The catalogue a promotion or a coupon names its products and categories from: the product search,
 * asked only while the form is choosing products, and the shop's categories with their parents.
 */
export function useDiscountTargets(slug: string, scope: PromotionScopeValue | undefined): DiscountTargets {
  const [productQuery, setProductQuery] = useState("")
  const search = useDebouncedValue(productQuery.trim(), SEARCH_DEBOUNCE_MS)
  // An empty slug is how the hook is told not to ask.
  const products = useProducts(scope === "PRODUCTS" ? slug : "", { ...(search ? { search } : {}), pageSize: SEARCH_PAGE_SIZE })
  const categories = useProductCategories(slug)
  const idBySlug = new Map((categories.data ?? []).map((category) => [category.slug, category.id]))

  return {
    productQuery,
    onProductQueryChange: setProductQuery,
    productResults: (products.data?.products ?? []).map((product) => ({ id: product.id, name: product.name })),
    productsSearching: search !== productQuery.trim() || products.isFetching,
    categories: categories.data ? categories.data.map((category) => ({ id: category.id, name: category.name, parentId: category.parentSlug ? (idBySlug.get(category.parentSlug) ?? null) : null })) : null,
    onRetryCategories: categories.isError ? () => void categories.refetch() : undefined,
  }
}
