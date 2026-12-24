"use client"

// Libs
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query"

// Types
import type { OpeningSchedulePayload, OpeningSwitchPayload, StoreOpening } from "@harness-monorepo/contracts"

// App
import { fetchOpening, saveOpeningSchedule, switchOpening } from "./opening-requests"

const openingKey = (slug: string) => ["shop-opening", slug] as const

/** The shop opens and closes by the clock, and from another screen: the counter's is never further behind than this. */
const EVERY_MS = 30_000

export function useOpening(slug: string): UseQueryResult<StoreOpening> {
  return useQuery({ queryKey: openingKey(slug), queryFn: () => fetchOpening(slug), refetchInterval: EVERY_MS })
}

function useOpeningWrite<T>(slug: string, write: (slug: string, payload: T) => Promise<StoreOpening>): UseMutationResult<StoreOpening, Error, T> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: T) => write(slug, payload),
    // A read already on its way would put the shop back as it was before the write.
    onMutate: () => queryClient.cancelQueries({ queryKey: openingKey(slug) }),
    onSuccess: (opening) => queryClient.setQueryData(openingKey(slug), opening),
  })
}

export const useSaveOpeningSchedule = (slug: string) => useOpeningWrite<OpeningSchedulePayload>(slug, saveOpeningSchedule)
export const useSwitchOpening = (slug: string) => useOpeningWrite<OpeningSwitchPayload>(slug, switchOpening)
