// Libs
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Types
import type { UberDeliveryOverview } from "@harness-monorepo/contracts"

// UI
import { ptBR as ui } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { GestorUberSection } from "./gestor-uber-section"

const none: UberDeliveryOverview = { delivery: null, blockers: [], chosenAtCheckout: true }
const called: UberDeliveryOverview = {
  ...none,
  delivery: { status: "PENDING", feeCents: 1290, trackingUrl: "https://delivery.uber.com/orders/1", courier: null, testMode: false, pickupEta: null, dropoffEta: null, requestedAt: "2026-12-24T12:00:00.000Z" },
}

let overview: UberDeliveryOverview
let refusal: string | null
let sent: [string, string, unknown][]

beforeEach(() => {
  overview = none
  refusal = null
  sent = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (init.method !== "GET") sent.push([init.method!, url, init.body ? JSON.parse(String(init.body)) : null])
      if (url.endsWith("/quote")) return Response.json({ quoteId: `q${sent.length}`, feeCents: 1290, minutes: 30, expiresAt: null })
      if (init.method === "POST" && refusal) return Response.json({ errorCode: refusal }, { status: 409 })
      if (init.method === "POST") overview = called
      if (init.method === "DELETE") overview = { ...called, delivery: { ...called.delivery!, status: "CANCELLED" } }
      return Response.json(overview)
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

const draw = (open = true) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GestorUberSection slug="leia" number={7} open={open} locale="pt-BR" messages={ui} />
    </QueryClientProvider>,
  )

describe("calling Uber from the opened order", () => {
  it("quotes, calls at that quote, follows it and calls it off", async () => {
    draw()
    await userEvent.click(await screen.findByRole("button", { name: "Ver preço da Uber agora" }))
    await userEvent.click(await screen.findByRole("button", { name: /Chamar entregador por R\$\s12,90/ }))
    expect(await screen.findByText("Procurando entregador")).toBeInTheDocument()
    expect(sent).toEqual([
      ["POST", "/api/stores/leia/orders/7/uber/quote", {}],
      ["POST", "/api/stores/leia/orders/7/uber", { quoteId: "q1" }],
    ])

    await userEvent.click(screen.getByRole("button", { name: "Cancelar entregador" }))
    await userEvent.click(await screen.findByRole("button", { name: "Cancelar entregador" }))
    expect(await screen.findByText("Chamada cancelada")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Chamar outro entregador" })).toBeInTheDocument()
  })

  it("asks for a new price after one that ran out, and never calls at the old one again", async () => {
    refusal = "UBER_QUOTE_EXPIRED"
    draw()
    await userEvent.click(await screen.findByRole("button", { name: "Ver preço da Uber agora" }))
    await userEvent.click(await screen.findByRole("button", { name: /Chamar entregador por/ }))
    expect(await screen.findByRole("alert")).toHaveTextContent("O preço venceu. Confira o novo antes de chamar.")
    expect(screen.queryByRole("button", { name: /Chamar entregador por/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Ver preço da Uber agora" })).toBeEnabled()
  })

  it("says how to connect a shop that has no Uber", async () => {
    overview = { ...none, chosenAtCheckout: false, blockers: ["NOT_CONNECTED"] }
    draw()
    expect(await screen.findByRole("link", { name: "Abrir a integração" })).toHaveAttribute("href", "/admin/leia/integrations/uber-direct")
  })

  it("offers no price nor call on an order still to be paid", async () => {
    overview = { ...none, blockers: ["ORDER_NOT_PAID"] }
    draw()
    expect(await screen.findByText(/ainda não foi pago pelo site/)).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("says nothing of Uber on an order that is over and never had it", async () => {
    const { container } = draw(false)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
  })
})
