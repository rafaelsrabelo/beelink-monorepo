// Libs
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

// Types
import type { AsaasConnection, GoogleAnalyticsConnection, MelhorEnvioConnection, MetaPixelConnection } from "@harness-monorepo/contracts"

// UI
import { ptBR as ui } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { IntegrationsScreen } from "./integrations-screen"

const mocks = vi.hoisted(() => ({ connection: vi.fn(), asaas: vi.fn(), pixel: vi.fn(), analytics: vi.fn(), uber: vi.fn() }))
vi.mock("@/services/integrations/integration-hooks", () => ({ useMelhorEnvioConnection: mocks.connection }))
vi.mock("@/services/integrations/asaas-hooks", () => ({ useAsaasConnection: mocks.asaas }))
vi.mock("@/services/integrations/meta-pixel-hooks", () => ({ useMetaPixelConnection: mocks.pixel }))
vi.mock("@/services/integrations/google-analytics-hooks", () => ({ useGoogleAnalyticsConnection: mocks.analytics }))
vi.mock("@/services/integrations/uber-direct-hooks", () => ({ useUberDirectConnection: mocks.uber }))

const connected: MelhorEnvioConnection = { available: true, environment: "PRODUCTION", status: "CONNECTED", account: { name: "Mutante Suplementos", email: null }, connectedAt: "2026-10-02T12:00:00.000Z", accessExpiresAt: "2026-11-01T12:00:00.000Z" }
const asaasNever: AsaasConnection = { available: true, environment: "SANDBOX", status: "DISCONNECTED", account: null, webhook: null, approval: null, approvalCheckedAt: null, connectedAt: null }
const asaasConnected: AsaasConnection = { ...asaasNever, status: "CONNECTED", account: { name: "Mutante Suplementos LTDA", document: "**.222.333/0001-**" }, webhook: "SKIPPED", connectedAt: "2026-10-05T12:00:00.000Z" }
const pixelNever: MetaPixelConnection = { status: "DISCONNECTED", pixelId: null, connectedAt: null, conversions: { available: true, token: "NONE", refusal: null, refusedAt: null } }
const pixelConnected: MetaPixelConnection = { status: "CONNECTED", pixelId: "123456789012345", connectedAt: "2026-10-06T12:00:00.000Z", conversions: { available: true, token: "NONE", refusal: null, refusedAt: null } }
const analyticsNever: GoogleAnalyticsConnection = { status: "DISCONNECTED", measurementId: null, connectedAt: null }
const analyticsConnected: GoogleAnalyticsConnection = { status: "CONNECTED", measurementId: "G-AB12CD34EF", connectedAt: "2026-10-07T12:00:00.000Z" }

const read = (data: object) => ({ isPending: false, isError: false, data })
const reading = { isPending: true, isError: false }
const unread = (refetch = vi.fn()) => ({ isPending: false, isError: true, refetch })

const card = (name: string) => within(screen.getByRole("article", { name }))
const view = () => render(<IntegrationsScreen slug="mutante" messages={ui} />)

beforeEach(() => {
  mocks.connection.mockReturnValue(read(connected))
  mocks.asaas.mockReturnValue(read(asaasNever))
  mocks.pixel.mockReturnValue(read(pixelNever))
  mocks.analytics.mockReturnValue(read(analyticsNever))
  mocks.uber.mockReturnValue(read({ available: true, status: "DISCONNECTED", testMode: false, connectedAt: null }))
})

describe("IntegrationsScreen", () => {
  it("shows every integration there is on one page, connected or not, under each brand's own mark", () => {
    const { container } = view()

    expect(screen.getByRole("heading", { level: 1, name: "Integrações" })).toBeInTheDocument()
    expect(mocks.connection).toHaveBeenCalledWith("mutante")
    expect(mocks.asaas).toHaveBeenCalledWith("mutante")
    expect(mocks.pixel).toHaveBeenCalledWith("mutante")
    expect(mocks.analytics).toHaveBeenCalledWith("mutante")
    expect(screen.getAllByRole("article")).toHaveLength(6)
    expect([...container.querySelectorAll("img")].map((mark) => mark.getAttribute("src"))).toEqual(["/brand/integrations/melhor-envio-icon.png", "/brand/integrations/asaas-icon.png", "/brand/integrations/meta-icon.svg", "/brand/integrations/google-analytics-icon.svg", "/brand/integrations/uber-icon.svg", "/brand/integrations/beeflow.png"])
    // One page: nothing leads to a second one to add an integration, and no list is ever empty.
    expect(screen.queryByRole("link", { name: "Nova integração" })).toBeNull()
    expect(container.querySelector("a[href$='/integrations/new']")).toBeNull()
  })

  it("announces BeeFlow after them as coming soon, with nothing to follow or press, whatever the reads say", () => {
    mocks.connection.mockReturnValue(reading)
    mocks.asaas.mockReturnValue(unread())
    view()

    expect(card("BeeFlow").getByText("Em breve")).toBeInTheDocument()
    expect(card("BeeFlow").getByText("Disponível em breve.")).toBeInTheDocument()
    expect(card("BeeFlow").queryByRole("link")).toBeNull()
    expect(card("BeeFlow").queryByRole("button")).toBeNull()
    expect(screen.getByRole("article", { name: "BeeFlow" })).not.toHaveAttribute("aria-busy")
  })

  it("marks the connected one, with its account, leading to its page", () => {
    view()

    expect(card("Melhor Envio").getByText("Conectado")).toHaveAttribute("data-variant", "success")
    expect(card("Melhor Envio").getByText("Conta: Mutante Suplementos")).toBeInTheDocument()
    expect(card("Melhor Envio").getByRole("link", { name: "Configurar Melhor Envio" })).toHaveAttribute("href", "/admin/mutante/integrations/melhor-envio")
    expect(card("Melhor Envio").queryByText("Sandbox")).toBeNull()
  })

  /** The key is typed on Asaas's own page: the list only leads there. */
  it("connects from the page: Asaas through its own page, Melhor Envio through the route that leaves for its authorization", () => {
    mocks.connection.mockReturnValue(read({ ...connected, status: "DISCONNECTED", account: null }))
    view()

    expect(card("Asaas").getByRole("link", { name: "Conectar Asaas" })).toHaveAttribute("href", "/admin/mutante/integrations/asaas")
    expect(card("Asaas").getByText("Sandbox")).toHaveAttribute("title", "Ambiente de testes do Asaas: nada é cobrado de verdade.")
    expect(card("Melhor Envio").getByRole("link", { name: "Conectar Melhor Envio" })).toHaveAttribute("href", "/api/stores/mutante/integrations/melhor-envio/connect")
    expect(screen.queryByText("Conectado")).toBeNull()
    expect(screen.queryByRole("textbox")).toBeNull()
  })

  it("warns of one a third party stopped accepting, and offers to connect it again", () => {
    mocks.connection.mockReturnValue(read({ ...connected, status: "NEEDS_RECONNECT" }))
    mocks.asaas.mockReturnValue(read({ ...asaasConnected, status: "NEEDS_RECONNECT" }))
    view()

    expect(screen.getAllByText("Precisa reconectar")).toHaveLength(2)
    expect(card("Melhor Envio").getByRole("link", { name: "Reconectar Melhor Envio" })).toHaveAttribute("href", "/api/stores/mutante/integrations/melhor-envio/connect")
    expect(card("Asaas").getByRole("link", { name: "Reconectar Asaas" })).toHaveAttribute("href", "/admin/mutante/integrations/asaas")
    expect(card("Asaas").getByText("Conta: Mutante Suplementos LTDA")).toBeInTheDocument()
  })

  it("says one is not set up on this installation, and still offers the other", () => {
    mocks.connection.mockReturnValue(read({ ...connected, available: false, status: "DISCONNECTED", account: null }))
    view()

    expect(card("Melhor Envio").getByText("O Melhor Envio ainda não está configurado nesta instalação.")).toBeInTheDocument()
    expect(card("Melhor Envio").queryByRole("link")).toBeNull()
    expect(card("Asaas").getByRole("link", { name: "Conectar Asaas" })).toBeInTheDocument()
  })

  it("holds one card's place while its connection is read, without holding back the other", () => {
    mocks.asaas.mockReturnValue(reading)
    view()

    expect(screen.getByRole("article", { name: "Asaas" })).toHaveAttribute("aria-busy", "true")
    expect(card("Asaas").queryByRole("link")).toBeNull()
    expect(card("Melhor Envio").getByText("Conta: Mutante Suplementos")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).toBeNull()
  })

  /** One read failing does not hide what the other brought, and is never a shop that connected nothing. */
  it("says a read that failed in that card alone, and reads only that one again", async () => {
    const [melhorEnvio, asaas] = [vi.fn(), vi.fn()]
    mocks.connection.mockReturnValue({ ...read(connected), refetch: melhorEnvio })
    mocks.asaas.mockReturnValue(unread(asaas))
    view()

    expect(card("Melhor Envio").getByRole("link", { name: "Configurar Melhor Envio" })).toBeInTheDocument()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(card("Asaas").getByRole("alert")).toHaveTextContent("Não foi possível carregar esta integração.")
    expect(card("Asaas").queryByText("Não conectado")).toBeNull()
    await userEvent.click(card("Asaas").getByRole("button", { name: "Tentar de novo: Asaas" }))
    expect([melhorEnvio, asaas].map((refetch) => refetch.mock.calls.length)).toEqual([0, 1])
  })

  /** BEELINK-270: the ID is typed on the pixel's own page; the list says whether one is saved, and leads there. */
  it("shows the Meta Pixel as a card of its own: to connect on its page, and in green once an ID is saved", () => {
    const { unmount } = view()

    expect(card("Pixel da Meta").getByText("Não conectado")).toBeInTheDocument()
    expect(card("Pixel da Meta").getByRole("link", { name: "Conectar Pixel da Meta" })).toHaveAttribute("href", "/admin/mutante/integrations/meta-pixel")
    unmount()

    mocks.pixel.mockReturnValue(read(pixelConnected))
    view()
    expect(card("Pixel da Meta").getByText("Conectado")).toHaveAttribute("data-variant", "success")
    expect(card("Pixel da Meta").getByRole("link", { name: "Configurar Pixel da Meta" })).toHaveAttribute("href", "/admin/mutante/integrations/meta-pixel")
    expect(card("Pixel da Meta").queryByRole("link", { name: "Conectar Pixel da Meta" })).toBeNull()
    expect(screen.queryByRole("textbox")).toBeNull()
  })

  it("holds the pixel's card alone while it is read, says its failed read in it alone, and reads only it again", async () => {
    mocks.pixel.mockReturnValue(reading)
    const { unmount } = view()
    expect(screen.getByRole("article", { name: "Pixel da Meta" })).toHaveAttribute("aria-busy", "true")
    expect(card("Pixel da Meta").queryByText("Não conectado")).toBeNull()
    expect(screen.getByRole("article", { name: "Asaas" })).not.toHaveAttribute("aria-busy")
    unmount()

    const [melhorEnvio, pixel] = [vi.fn(), vi.fn()]
    mocks.connection.mockReturnValue({ ...read(connected), refetch: melhorEnvio })
    mocks.pixel.mockReturnValue(unread(pixel))
    view()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(card("Pixel da Meta").queryByText("Não conectado")).toBeNull()
    await userEvent.click(card("Pixel da Meta").getByRole("button", { name: "Tentar de novo: Pixel da Meta" }))
    expect([melhorEnvio, pixel].map((refetch) => refetch.mock.calls.length)).toEqual([0, 1])
  })

  /** BEELINK-302: the measurement ID is typed on the integration's own page; the list says whether one is saved, and leads there. */
  it("shows Google Analytics as a card of its own, after the pixel's: to connect on its page, and in green once an ID is saved", () => {
    const { unmount } = view()

    expect(screen.getAllByRole("article").map((article) => within(article).getByRole("heading").textContent)).toEqual(["Melhor Envio", "Asaas", "Pixel da Meta", "Google Analytics", "Uber", "BeeFlow"])
    expect(card("Google Analytics").getByText("Não conectado")).toBeInTheDocument()
    expect(card("Google Analytics").getByText(/informada pelo ID de medição\. Os relatórios ficam no Google\./)).toBeInTheDocument()
    expect(card("Google Analytics").getByRole("link", { name: "Conectar Google Analytics" })).toHaveAttribute("href", "/admin/mutante/integrations/google-analytics")
    // The pixel's card says nothing of it: one is connected without the other.
    expect(card("Pixel da Meta").getByText("Não conectado")).toBeInTheDocument()
    unmount()

    mocks.analytics.mockReturnValue(read(analyticsConnected))
    const { container } = view()
    expect(card("Google Analytics").getByText("Conectado")).toHaveAttribute("data-variant", "success")
    expect(container.querySelector("img[src='/brand/integrations/google-analytics-icon.svg']")).not.toBeNull()
    expect(card("Google Analytics").getByRole("link", { name: "Configurar Google Analytics" })).toHaveAttribute("href", "/admin/mutante/integrations/google-analytics")
    expect(card("Google Analytics").queryByRole("link", { name: "Conectar Google Analytics" })).toBeNull()
    expect(card("Pixel da Meta").getByText("Não conectado")).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).toBeNull()
  })

  it("holds Google Analytics' card alone while it is read, says its failed read in it alone, and reads only it again", async () => {
    mocks.analytics.mockReturnValue(reading)
    const { unmount } = view()
    expect(screen.getByRole("article", { name: "Google Analytics" })).toHaveAttribute("aria-busy", "true")
    expect(card("Google Analytics").queryByText("Não conectado")).toBeNull()
    expect(screen.getByRole("article", { name: "Pixel da Meta" })).not.toHaveAttribute("aria-busy")
    unmount()

    const [pixel, analytics] = [vi.fn(), vi.fn()]
    mocks.pixel.mockReturnValue({ ...read(pixelConnected), refetch: pixel })
    mocks.analytics.mockReturnValue(unread(analytics))
    view()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
    expect(card("Google Analytics").queryByText("Não conectado")).toBeNull()
    await userEvent.click(card("Google Analytics").getByRole("button", { name: "Tentar de novo: Google Analytics" }))
    expect([pixel, analytics].map((refetch) => refetch.mock.calls.length)).toEqual([0, 1])
  })

  it("offers each to be read again when neither could be", async () => {
    const [melhorEnvio, asaas] = [vi.fn(), vi.fn()]
    mocks.connection.mockReturnValue(unread(melhorEnvio))
    mocks.asaas.mockReturnValue(unread(asaas))
    view()

    expect(screen.getAllByRole("alert")).toHaveLength(2)
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo: Melhor Envio" }))
    expect([melhorEnvio, asaas].map((refetch) => refetch.mock.calls.length)).toEqual([1, 0])
  })
})
