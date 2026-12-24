"use client"

// Libs
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query"

// Types
import type { UberDeliveryOverview, UberDeliveryQuote } from "@harness-monorepo/contracts"

// App
import { isUberActive } from "@/lib/order-uber"
import { orderKeys } from "./order-hooks"
import { callOrderUber, cancelOrderUber, fetchOrderUber, quoteOrderUber } from "./uber-requests"

const uberKey = (slug: string, number: number) => [...orderKeys.detail(slug, number), "uber"] as const

/** With a courier on the way, how often the opened order asks where they are. */
const FOLLOW_EVERY_MS = 20_000

export function useOrderUber(slug: string, number: number): UseQueryResult<UberDeliveryOverview> {
  return useQuery({
    queryKey: uberKey(slug, number),
    queryFn: () => fetchOrderUber(slug, number),
    refetchInterval: ({ state }) => (state.data?.delivery && isUberActive(state.data.delivery.status) ? FOLLOW_EVERY_MS : false),
  })
}

export function useQuoteOrderUber(slug: string, number: number): UseMutationResult<UberDeliveryQuote, Error, void> {
  return useMutation({ mutationFn: () => quoteOrderUber(slug, number) })
}

/**
 * A step's answer is the call as it now stands; the board and the order are read again, since its
 * card and its delivery record took it. A refusal is read again too: an answer that was lost may
 * have called the courier all the same.
 */
function useUberStep<T>(slug: string, number: number, step: (variables: T) => Promise<UberDeliveryOverview>): UseMutationResult<UberDeliveryOverview, Error, T> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: step,
    onSuccess: (overview) => {
      queryClient.setQueryData(uberKey(slug, number), overview)
      void queryClient.invalidateQueries({ queryKey: orderKeys.lists(slug) })
      return queryClient.invalidateQueries({ queryKey: orderKeys.detail(slug, number), exact: true })
    },
    onError: () => queryClient.invalidateQueries({ queryKey: uberKey(slug, number) }),
  })
}

export function useCallOrderUber(slug: string, number: number): UseMutationResult<UberDeliveryOverview, Error, string> {
  return useUberStep(slug, number, (quoteId: string) => callOrderUber(slug, number, { quoteId }))
}

export function useCancelOrderUber(slug: string, number: number): UseMutationResult<UberDeliveryOverview, Error, void> {
  return useUberStep(slug, number, () => cancelOrderUber(slug, number))
}
