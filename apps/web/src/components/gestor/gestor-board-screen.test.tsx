// Libs
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Types
import type { OrderPage, OrderSummary } from "@harness-monorepo/contracts"

// UI
import { ptBR as ui } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { ptBR as web } from "@/locales/pt-BR"
import { GestorBoardScreen } from "./gestor-board-screen"

const mocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams(), orders: vi.fn(), move: vi.fn(), wide: false }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  useSearchParams: () => mocks.search,
}))
vi.mock("@/services/orders/order-hooks", () => ({
  useOrders: mocks.orders,
  useMoveOrder: () => ({ mutate: mocks.move, isPending: false, error: null, variables: undefined }),
}))
vi.mock("./gestor-sale-sheet", () => ({
  GestorSaleSheet: ({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (order: { number: number }) => void }) => (
    <div data-testid="venda" data-open={open}>
      <input aria-label="digitado" />
      <button onClick={onClose}>fechar venda</button>
      <button onClick={() => onSaved({ number: 40 })}>registrar</button>
    </div>
  ),
}))
vi.mock("./gestor-order-sheet", () => ({
  GestorOrderSheet: ({ number, docked, tab }: { number: number; docked: boolean; tab: string }) => (
    <div>
      <p>pedido aberto {number} {tab} {docked ? "ao lado" : "por cima"}</p>
      <input aria-label="mensagem" />
    </div>
  ),
}))
vi.mock("./use-wide-screen", () => ({ useWideScreen: () => mocks.wide }))

const base = { id: "o", customer: { id: "c", name: "Bia Souza", phone: null }, fulfillment: "PICKUP", totalCents: 2100, deliveryFeeCents: 0, itemsCount: 3, strays: 0, autoAccepted: false, lines: [{ quantity: 3, productName: "Dindin de coco", variantLabel: null }], placedAt: "2026-11-10T17:00:00.000Z" } satisfies Partial<OrderSummary>
const unpaid: OrderSummary = { ...base, number: 12, status: "RECEIVED", paymentMethod: "MONEY", paymentChannel: "OFFLINE", payment: null }
const paid: OrderSummary = { ...base, number: 11, status: "RECEIVED", paymentMethod: "PIX", paymentChannel: "ONLINE", payment: { status: "RECEIVED", expiresAt: null, paidAt: base.placedAt, refundingCents: 0 } }
const pageOf = (orders: OrderSummary[]): OrderPage => ({ orders, total: orders.length, page: 1, pageSize: 100 })

beforeEach(() => {
  mocks.search = new URLSearchParams()
  mocks.wide = false
  mocks.orders.mockImplementation((_slug: string, query: { status?: string }) => ({ data: pageOf(query.status === "OPEN" ? [unpaid, paid] : []), error: null, isPending: false }))
})
afterEach(() => vi.clearAllMocks())

const renderScreen = () => render(<GestorBoardScreen slug="leia" locale="pt-BR" messages={ui} web={web} />)

describe("GestorBoardScreen", () => {
  it("rings for the order waiting the longest and accepts it", async () => {
    renderScreen()
    const band = screen.getByRole("region", { name: /Pedido novo #11/ })
    await userEvent.click(within(band).getByRole("button", { name: "Aceitar pedido" }))
    expect(mocks.move).toHaveBeenCalledWith({ number: 11, status: "ACCEPTED" })
  })

  it("refuses an order that holds money on its refund's screen, and any other with a yes", async () => {
    renderScreen()
    await userEvent.click(within(screen.getByRole("region", { name: /Pedido novo #11/ })).getByRole("button", { name: "Recusar" }))
    expect(mocks.push).toHaveBeenCalledWith("/admin/leia/orders/11/refund?cancel=1")

    mocks.orders.mockImplementation((_slug: string, query: { status?: string }) => ({ data: pageOf(query.status === "OPEN" ? [unpaid] : []), error: null, isPending: false }))
    renderScreen()
    await userEvent.click(within(screen.getAllByRole("region", { name: /Pedido novo #12/ }).at(-1)!).getByRole("button", { name: "Recusar" }))
    await userEvent.click(await screen.findByRole("button", { name: "Recusar pedido" }))
    expect(mocks.move).toHaveBeenCalledWith({ number: 12, status: "CANCELLED" })
  })

  it("takes an accepted order a step on from its card", async () => {
    mocks.orders.mockImplementation((_slug: string, query: { status?: string }) => ({ data: pageOf(query.status === "OPEN" ? [{ ...unpaid, status: "ACCEPTED" }] : []), error: null, isPending: false }))
    renderScreen()
    expect(screen.getByText("3× Dindin de coco")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Pronto para retirar #12" }))
    expect(mocks.move).toHaveBeenCalledWith({ number: 12, status: "OUT_FOR_DELIVERY" })
  })

  it("opens the order the address names, on the tab it names", () => {
    mocks.search = new URLSearchParams("pedido=12&aba=conversa")
    renderScreen()
    expect(screen.getByText("pedido aberto 12 conversa por cima")).toBeInTheDocument()
  })

  it("docks the opened order on a wide screen, and carries nothing typed on one to the next", async () => {
    mocks.wide = true
    mocks.search = new URLSearchParams("pedido=12")
    const { rerender } = renderScreen()
    expect(screen.getByText("pedido aberto 12 pedido ao lado")).toBeInTheDocument()
    await userEvent.type(screen.getByRole("textbox", { name: "mensagem" }), "já saiu")

    mocks.search = new URLSearchParams("pedido=11")
    rerender(<GestorBoardScreen slug="leia" locale="pt-BR" messages={ui} web={web} />)
    expect(screen.getByText("pedido aberto 11 pedido ao lado")).toBeInTheDocument()
    expect(screen.getByRole("textbox", { name: "mensagem" })).toHaveValue("")
  })

  it("draws a skeleton while the orders come", () => {
    mocks.orders.mockReturnValue({ data: undefined, error: null, isPending: true })
    renderScreen()
    expect(screen.queryByRole("heading", { name: "Pedidos" })).toBeNull()
  })

  it("registers a sale beside the board, keeping what was typed while it is closed, and opens the order it wrote", async () => {
    const { rerender } = renderScreen()
    const again = () => rerender(<GestorBoardScreen slug="leia" locale="pt-BR" messages={ui} web={web} />)
    expect(screen.getByRole("link", { name: "Registrar venda" })).toHaveAttribute("href", "/admin/leia/gestor?venda=nova")
    expect(screen.queryByTestId("venda")).toBeNull()

    mocks.search = new URLSearchParams("venda=nova")
    again()
    await userEvent.type(screen.getByRole("textbox", { name: "digitado" }), "Bia")
    await userEvent.click(screen.getByRole("button", { name: "fechar venda" }))
    expect(mocks.replace).toHaveBeenCalledWith("/admin/leia/gestor")
    mocks.search = new URLSearchParams()
    again()
    expect(screen.getByTestId("venda")).toHaveAttribute("data-open", "false")
    expect(screen.getByRole("textbox", { name: "digitado" })).toHaveValue("Bia")

    mocks.search = new URLSearchParams("venda=nova")
    again()
    await userEvent.click(screen.getByRole("button", { name: "registrar" }))
    expect(mocks.replace).toHaveBeenLastCalledWith("/admin/leia/gestor?pedido=40")
    mocks.search = new URLSearchParams("pedido=40")
    again()
    expect(screen.getByTestId("venda")).toHaveAttribute("data-open", "false")
    expect(screen.getByRole("textbox", { name: "digitado" })).toHaveValue("")
  })
})
