// Libs
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// Block
import { expectNoA11yViolations } from "../../test/a11y"
import { GestorUber, type GestorUberProps } from "./gestor-uber"
import { gestorUberDelivery } from "./gestor.fixtures"

const noop = () => undefined
const block = (props: Partial<GestorUberProps> = {}) => <GestorUber delivery={null} blockers={[]} open chosen={false} quote={null} onQuote={noop} onCall={noop} onCancel={noop} pending={null} {...props} />

describe("Uber's courier in the order", () => {
  it("shows the price before it lets anyone be called, and calls at it", async () => {
    const onQuote = vi.fn()
    const onCall = vi.fn()
    const { rerender, container } = render(block({ onQuote, onCall }))
    expect(screen.queryByRole("button", { name: /Chamar/ })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Ver preço da Uber agora" }))
    expect(onQuote).toHaveBeenCalledOnce()

    rerender(block({ onQuote, onCall, quote: { fee: "R$ 12,90", text: "R$ 12,90, chega em cerca de 30 min" } }))
    await userEvent.click(screen.getByRole("button", { name: "Chamar entregador por R$ 12,90" }))
    expect(onCall).toHaveBeenCalledOnce()
    await expectNoA11yViolations(container)
  })

  it("does not let a second press call while the first is on its way", async () => {
    const onCall = vi.fn()
    render(block({ onCall, pending: "call", quote: { fee: "R$ 12,90", text: "R$ 12,90" } }))
    await userEvent.click(screen.getByRole("button", { name: "Chamando…" }))
    expect(onCall).not.toHaveBeenCalled()
  })

  it("follows the courier, and asks before calling them off", async () => {
    const onCancel = vi.fn()
    const { container } = render(block({ delivery: gestorUberDelivery, onCancel }))
    expect(screen.getByText("Entregador indo até a loja")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Acompanhar no mapa/ })).toHaveAttribute("href", "https://delivery.uber.com/orders/1")
    expect(screen.getByRole("link", { name: "Ligar para o entregador" })).toHaveAttribute("href", "tel:+5585999990000")
    expect(screen.queryByRole("button", { name: /preço/ })).not.toBeInTheDocument()
    await expectNoA11yViolations(container)

    await userEvent.click(screen.getByRole("button", { name: "Cancelar entregador" }))
    expect(onCancel).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Cancelar entregador" }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it("says what is missing in place of the price", () => {
    const { rerender } = render(block({ blockers: [{ text: "Conecte a conta.", href: "/uber", linkLabel: "Abrir a integração" }] }))
    expect(screen.getByRole("link", { name: "Abrir a integração" })).toHaveAttribute("href", "/uber")
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
    rerender(block({ blockers: [{ text: "Este pedido ainda não foi pago pelo site." }] }))
    expect(screen.getByText(/ainda não foi pago/)).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })

  it("only says how it went once the order is over", () => {
    render(block({ open: false, delivery: { ...gestorUberDelivery, status: "Entregue pela Uber", active: false, cancellable: false } }))
    expect(screen.getByText("Entregue pela Uber")).toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})
