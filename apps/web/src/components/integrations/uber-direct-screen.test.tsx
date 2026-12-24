// Libs
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Types
import type { UberDirectConnection } from "@harness-monorepo/contracts"

// UI
import { ptBR as ui } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { UberDirectScreen } from "./uber-direct-screen"

const never: UberDirectConnection = { available: true, status: "DISCONNECTED", testMode: false, connectedAt: null }

let served: UberDirectConnection
let refusal: string | null
let client: QueryClient

beforeEach(() => {
  served = never
  refusal = null
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      if (init.method !== "GET" && refusal) return Response.json({ errorCode: refusal }, { status: 409 })
      if (init.method === "POST") served = { ...never, status: "CONNECTED", connectedAt: "2026-12-24T15:00:00.000Z" }
      return Response.json(served)
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

const draw = () =>
  render(
    <QueryClientProvider client={client}>
      <UberDirectScreen slug="leia" messages={ui} />
    </QueryClientProvider>,
  )

async function connect() {
  await userEvent.type(await screen.findByLabelText("Customer ID"), "customer-1")
  await userEvent.type(screen.getByLabelText("Client ID"), "client-1")
  await userEvent.type(screen.getByLabelText("Client Secret"), "very-secret")
  await userEvent.click(screen.getByRole("button", { name: "Conectar" }))
}

describe("UberDirectScreen", () => {
  it("connects, leads to the switch, and keeps no key once it did", async () => {
    draw()
    await connect()

    expect(await screen.findByText("Uber conectada. Agora ligue a entrega pela Uber.")).toBeInTheDocument()
    expect(screen.getByText("Conectado em 24/12/2026")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Abrir as regras de entrega" })).toHaveAttribute("href", "/admin/leia/gestor/configuracoes?aba=entrega")
    await vi.waitFor(() => expect(JSON.stringify(client.getMutationCache().getAll().map((each) => each.state))).not.toContain("very-secret"))
  })

  it("says why the keys were refused, in the shop's words", async () => {
    refusal = "INTEGRATION_KEY_INVALID"
    draw()
    await connect()
    expect(await screen.findByRole("alert")).toHaveTextContent("A Uber não aceitou essas chaves.")
  })

  it("says why it cannot be disconnected with a courier on the way", async () => {
    served = { ...never, status: "CONNECTED", connectedAt: "2026-12-24T15:00:00.000Z" }
    refusal = "UBER_DELIVERY_ACTIVE"
    draw()
    await userEvent.click(await screen.findByRole("button", { name: "Desconectar" }))
    await userEvent.click(await screen.findByRole("button", { name: "Desconectar" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Há um entregador da Uber a caminho")
  })
})
