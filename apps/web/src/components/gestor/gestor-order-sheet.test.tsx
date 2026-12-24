// Libs
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

// UI
import { ptBR as ui } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { ptBR as web } from "@/locales/pt-BR"
import { GestorOrderSheet } from "./gestor-order-sheet"

const order = { number: 12, status: "PREPARING", fulfillment: "PICKUP", customer: { name: "Bia Souza" }, payment: null }
vi.mock("@/services/orders/order-hooks", () => ({ useOrder: () => ({ data: order, error: null, isPending: false }) }))
vi.mock("@/services/stores/store-hooks", () => ({ useStore: () => ({ data: { name: "Dindin da Leia" } }) }))
vi.mock("@/components/orders/use-payment-seen", () => ({ usePaymentSeen: () => undefined }))
vi.mock("@/components/conversations/shop-conversation-live", () => ({ ShopConversationLive: () => <p>conversa</p> }))
vi.mock("./gestor-order-body", () => ({ GestorOrderBody: () => <p>itens</p> }))

const sheet = (docked: boolean, onClose = vi.fn(), onTab = vi.fn()) => (
  <GestorOrderSheet slug="leia" number={12} docked={docked} tab="pedido" onTab={onTab} onClose={onClose} locale="pt-BR" messages={ui} web={web} />
)

it("stands beside the board as part of the page, with its tabs and its way out", async () => {
  const onClose = vi.fn()
  const onTab = vi.fn()
  render(sheet(true, onClose, onTab))
  expect(screen.queryByRole("dialog")).toBeNull()
  const panel = screen.getByRole("complementary", { name: "Pedido #12" })
  expect(panel).toHaveTextContent("Bia Souza")
  expect(within(panel).getByText("itens")).toBeInTheDocument()

  await userEvent.click(within(panel).getByRole("tab", { name: ui.gestor.order.tabs.conversation }))
  expect(onTab).toHaveBeenCalledWith("conversa")
  await userEvent.click(within(panel).getByRole("button", { name: ui.gestor.order.close }))
  expect(onClose).toHaveBeenCalledOnce()
})

it("is a dialog over the board where there is no room beside it", () => {
  render(sheet(false))
  expect(screen.getByRole("dialog", { name: "Pedido #12" })).toHaveTextContent("itens")
})
