"use client"

// React
import { useState } from "react"

// Libs
import { useMutation, useQuery, useQueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query"

// Types
import type { UberDirectConnectPayload, UberDirectConnection } from "@harness-monorepo/contracts"

// App
import { integrationKeys } from "./integration-keys"
import { connectUberDirect, disconnectUberDirect, fetchUberDirectConnection, IntegrationError } from "./integration-requests"

export function useUberDirectConnection(slug: string): UseQueryResult<UberDirectConnection> {
  return useQuery({ queryKey: integrationKeys.uberDirect(slug), queryFn: () => fetchUberDirectConnection(slug) })
}

/** What came of the last try at connecting, and the way to try. */
export interface UberDirectConnect {
  /** Sends the keys. They are kept nowhere: the mutation that carried them is dropped the moment it settles. */
  connect: (keys: UberDirectConnectPayload) => void
  isPending: boolean
  /** The API's code for the last refusal; null before one, and from the next try on. */
  refusal: string | null
  connected: boolean
  /** Forgets what came of the last try. */
  forget: () => void
}

/** Connects with the keys pasted, or replaces the ones connected: let go of as soon as it ends, for the reasons `useConnectAsaas` gives. */
export function useConnectUberDirect(slug: string): UberDirectConnect {
  const queryClient = useQueryClient()
  const [last, setLast] = useState<"connected" | { refusal: string } | null>(null)
  const { mutate, reset, isPending } = useMutation({
    mutationFn: (keys: UberDirectConnectPayload) => connectUberDirect(slug, keys),
    gcTime: 0,
    onSuccess: (connection) => queryClient.setQueryData(integrationKeys.uberDirect(slug), connection),
  })

  function connect(keys: UberDirectConnectPayload) {
    setLast(null)
    mutate(keys, {
      onSuccess: () => setLast("connected"),
      onError: (error) => setLast({ refusal: error instanceof IntegrationError ? error.errorCode : "UNKNOWN" }),
      onSettled: () => reset(),
    })
  }

  return { connect, isPending, refusal: last !== null && last !== "connected" ? last.refusal : null, connected: last === "connected", forget: () => setLast(null) }
}

export function useDisconnectUberDirect(slug: string): UseMutationResult<object, Error, void> {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => disconnectUberDirect(slug),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: integrationKeys.uberDirect(slug) }),
  })
}
