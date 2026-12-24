// Libs
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// Block
import { expectNoA11yViolations } from "../../test/a11y"
import { StoreOrdersFields } from "./store-orders-fields"

describe("StoreOrdersFields", () => {
  it("turns accepting by itself on, and says which orders still wait", async () => {
    const onChange = vi.fn()
    const { container } = render(<StoreOrdersFields value={{ autoAccept: false }} onChange={onChange} />)

    const toggle = screen.getByRole("switch", { name: "Aceitar pedidos automaticamente" })
    expect(toggle).not.toBeChecked()
    expect(toggle).toHaveAccessibleDescription(/frete a combinar continua esperando/)
    await userEvent.click(toggle)

    expect(onChange).toHaveBeenCalledWith({ autoAccept: true })
    await expectNoA11yViolations(container)
  })

  it("says that, switched off, the shop accepts each order by hand", () => {
    const { rerender } = render(<StoreOrdersFields value={{ autoAccept: false }} onChange={() => undefined} />)
    expect(screen.getByText("Desligado: a loja aceita cada pedido na mão. Nenhum pedido é aceito sozinho.")).toBeInTheDocument()
    rerender(<StoreOrdersFields value={{ autoAccept: true }} onChange={() => undefined} />)
    expect(screen.getByText("Ligado: os pedidos são aceitos sozinhos.")).toBeInTheDocument()
  })
})
