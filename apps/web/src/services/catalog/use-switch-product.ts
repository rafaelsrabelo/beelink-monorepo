"use client"

// Libs
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query"

// Types
import type { Product, ProductStatusResult } from "@harness-monorepo/contracts"

// App
import { catalogKeys } from "./catalog-hooks"
import { setProductsStatus } from "./catalog-requests"

/**
 * One product switched on or off from the manager's list, drawn at once: a counter switches several
 * in a row and waits for none. A refusal puts that one back alone, and the list is read again only
 * after the last switch, or a read between two would undo on screen the one still on its way.
 */
export function useSwitchProduct(slug: string): UseMutationResult<ProductStatusResult, Error, { id: string; active: boolean }> {
  const queryClient = useQueryClient()
  const mutationKey = [...catalogKeys.products(slug), "switch"]
  const draw = (id: string, status: Product["status"]) =>
    queryClient.setQueryData<Product[]>(catalogKeys.wholeProductList(slug), (products) => products?.map((product) => (product.id === id ? { ...product, status } : product)))

  return useMutation({
    mutationKey,
    mutationFn: ({ id, active }) => setProductsStatus(slug, { ids: [id], status: active ? "ACTIVE" : "DRAFT" }),
    onMutate: async ({ id, active }) => {
      await queryClient.cancelQueries({ queryKey: catalogKeys.wholeProductList(slug) })
      draw(id, active ? "ACTIVE" : "DRAFT")
    },
    onError: (_error, { id, active }) => draw(id, active ? "DRAFT" : "ACTIVE"),
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey }) > 1) return
      void queryClient.invalidateQueries({ queryKey: catalogKeys.products(slug) })
      void queryClient.invalidateQueries({ queryKey: catalogKeys.categories(slug) })
    },
  })
}
