// Libs
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Types
import type { OrderSummary } from "@harness-monorepo/contracts"

// App
import { NEWS_LASTS_MS, useAutoAcceptedNews } from "./use-auto-accepted-news"

const order = (number: number, autoAccepted = true) => ({ number, autoAccepted }) as OrderSummary

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe("an order the shop accepted by itself", () => {
  const start = (orders?: OrderSummary[]) => renderHook(({ accepted }) => useAutoAcceptedNews(accepted), { initialProps: { accepted: orders } })

  it("is news for a few rings when it arrives, and once", () => {
    const { result, rerender } = start(undefined)
    rerender({ accepted: [order(1)] })
    expect(result.current).toBe(false)

    rerender({ accepted: [order(2), order(1)] })
    expect(result.current).toBe(true)
    act(() => void vi.advanceTimersByTime(NEWS_LASTS_MS))
    expect(result.current).toBe(false)

    rerender({ accepted: [order(1)] })
    rerender({ accepted: [order(2), order(1)] })
    expect(result.current).toBe(false)
  })

  it("is not one a person accepted", () => {
    const { result, rerender } = start([])
    rerender({ accepted: [order(3, false)] })
    expect(result.current).toBe(false)
  })
})
