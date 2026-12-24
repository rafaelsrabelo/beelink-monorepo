// Libs
import { act, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// UI
import { ptBR } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { shopClosedOf } from "@/lib/shop-closed"
import { StorefrontClosedStripLive } from "./storefront-closed-strip-live"

const now = new Date("2026-12-24T16:00:00.000Z")
const opening = { open: false, opensAt: "2026-12-24T17:00:00.000Z", closesAt: null }

beforeEach(() => vi.useFakeTimers({ now }))
afterEach(() => vi.useRealTimers())

describe("a closed shop's window", () => {
  it("says when it opens, and stops the moment it does", () => {
    render(<StorefrontClosedStripLive closed={shopClosedOf({ opening }, "pt-BR", ptBR, now)!} messages={ptBR} />)
    expect(screen.getByRole("region", { name: "Loja fechada" })).toHaveTextContent("Loja fechada agora. Abre hoje às 14:00.")
    act(() => vi.advanceTimersByTime(59 * 60_000))
    expect(screen.getByRole("region")).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.queryByRole("region")).toBeNull()
  })

  it("stays while only its owner can open it", () => {
    render(<StorefrontClosedStripLive closed={shopClosedOf({ opening: { ...opening, opensAt: null } }, "pt-BR", ptBR, now)!} messages={ptBR} />)
    act(() => vi.advanceTimersByTime(24 * 60 * 60_000))
    expect(screen.getByRole("region")).toHaveTextContent("Loja fechada agora.")
  })

  it("is nothing at an open shop, nor at one that sells nothing", () => {
    expect(shopClosedOf({ opening: { open: true, opensAt: null, closesAt: null } }, "pt-BR", ptBR)).toBeNull()
    expect(shopClosedOf({}, "pt-BR", ptBR)).toBeNull()
  })
})
