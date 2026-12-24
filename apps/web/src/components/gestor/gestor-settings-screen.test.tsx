// Libs
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Types
import type { Store, UpdateStorePayload } from "@harness-monorepo/contracts"

// UI
import { ptBR as ui } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { ptBR as web } from "@/locales/pt-BR"
import { GestorSettingsScreen } from "./gestor-settings-screen"

const mocks = vi.hoisted(() => ({ replace: vi.fn(), search: new URLSearchParams() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }), useSearchParams: () => mocks.search }))
vi.mock("@/components/opening/opening-schedule-live", () => ({ OpeningScheduleLive: () => <p>horários da semana</p> }))
vi.mock("@/components/store/store-delivery-tab", () => ({ StoreDeliveryTab: () => <p>regras de entrega</p> }))

const store = {
  slug: "leia", name: "Dindin da Leia", type: "ECOMMERCE", description: null, logoUrl: null, faviconUrl: null, bannerImageUrl: null, category: null, layoutType: "DEFAULT", colors: {}, layoutSettings: {},
  socialNetworks: { whatsapp: "5511999998888" }, address: {}, paymentMethods: ["PIX"], inactiveAfterDays: 60, autoAcceptOrders: false,
} as unknown as Store

let served: Store
let sent: UpdateStorePayload[]

beforeEach(() => {
  served = store
  sent = []
  mocks.search = new URLSearchParams()
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "PUT") return Response.json(served)
      const body = JSON.parse(String(init.body)) as UpdateStorePayload
      sent.push(body)
      served = { ...served, name: body.name, paymentMethods: body.paymentMethods ?? served.paymentMethods, autoAcceptOrders: body.autoAcceptOrders ?? false } as Store
      return Response.json(served)
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  mocks.replace.mockReset()
})

const draw = (tab?: string) => {
  if (tab) mocks.search = new URLSearchParams({ aba: tab })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GestorSettingsScreen slug="leia" locale="pt-BR" messages={ui} web={web} />
    </QueryClientProvider>,
  )
}

describe("the manager's settings", () => {
  it("opens on the hours, with the rest a tab away, by the address", async () => {
    draw()
    expect((await screen.findAllByRole("tab")).map((tab) => tab.textContent)).toEqual(["Horário", "Pedidos", "Entrega", "Pagamento"])
    expect(screen.getByText("horários da semana")).toBeVisible()
    await userEvent.click(screen.getByRole("tab", { name: "Pedidos" }))
    expect(mocks.replace).toHaveBeenCalledWith("/admin/leia/gestor/configuracoes?aba=pedidos")
    expect(screen.getByRole("link", { name: "Abrir Minha loja" })).toHaveAttribute("href", "/admin/leia/store")
  })

  it("has accepting by itself off until the shop switches it on, and saves over the shop as it is now", async () => {
    draw("pedidos")
    const accept = await screen.findByRole("switch", { name: "Aceitar pedidos automaticamente" })
    expect(accept).not.toBeChecked()
    // Renamed in the panel while this screen was open: the save must not put the old name back.
    served = { ...store, name: "Dindin da Leia e Filhos" }
    await userEvent.click(accept)
    expect(sent).toEqual([])
    const panel = screen.getByRole("tabpanel", { name: "Pedidos" })
    await userEvent.click(within(panel).getByRole("button", { name: "Salvar" }))
    await waitFor(() => expect(within(panel).getByText("Alterações salvas.")).toBeInTheDocument())
    expect(sent).toHaveLength(1)
    expect(sent[0]).toMatchObject({ name: "Dindin da Leia e Filhos", autoAcceptOrders: true, paymentMethods: ["PIX"] })
    expect(screen.getByRole("switch", { name: "Aceitar pedidos automaticamente" })).toBeChecked()
  })

  it("does not save a shop that takes no payment", async () => {
    draw("pagamento")
    await userEvent.click(await screen.findByRole("checkbox", { name: "PIX" }))
    await userEvent.click(within(screen.getByRole("tabpanel", { name: "Pagamento" })).getByRole("button", { name: "Salvar" }))
    expect(await screen.findByRole("alert")).toBeInTheDocument()
    expect(sent).toEqual([])
  })
})
