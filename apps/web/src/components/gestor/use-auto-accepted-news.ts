"use client"

// React
import { useEffect, useRef, useState } from "react"

// Types
import type { OrderSummary } from "@harness-monorepo/contracts"

/** Three rings of the bell: nobody has to press anything, but the kitchen has to hear it. */
export const NEWS_LASTS_MS = 8_000

/**
 * Whether an order the shop accepted by itself has just arrived. Such an order never waits, so the
 * bell that rings for a waiting one would let it by in silence. What is there on the first read is
 * not news; an order is news once.
 */
export function useAutoAcceptedNews(accepted: readonly OrderSummary[] | undefined): boolean {
  const known = useRef<Set<number> | null>(null)
  const [arrivals, setArrivals] = useState(0)
  const [told, setTold] = useState(0)

  useEffect(() => {
    if (!accepted) return
    const numbers = accepted.filter((order) => order.autoAccepted).map((order) => order.number)
    const before = known.current
    known.current = new Set([...(before ?? []), ...numbers])
    if (before && numbers.some((number) => !before.has(number))) setArrivals((count) => count + 1)
  }, [accepted])

  useEffect(() => {
    if (arrivals === 0) return
    const timer = window.setTimeout(() => setTold(arrivals), NEWS_LASTS_MS)
    return () => window.clearTimeout(timer)
  }, [arrivals])

  return arrivals !== told
}
