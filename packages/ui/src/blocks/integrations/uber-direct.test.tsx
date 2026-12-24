// Libs
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// Block
import { expectNoA11yViolations } from "../../test/a11y"
import { UBER_DIRECT_HOME, UBER_LOGO, uberDirectConnected, uberDirectDisconnected } from "./integrations.fixtures"
import { UberDirectCard, type UberDirectCardProps } from "./uber-direct-card"
import { UberDirectGuide } from "./uber-direct-guide"

const noop = () => undefined

function card(props: Partial<UberDirectCardProps> = {}) {
  return <UberDirectCard view={uberDirectDisconnected} logoSrc={UBER_LOGO} deliveryHref="/entrega" onConnect={noop} onDisconnect={noop} {...props} />
}

async function type(values: Record<string, string>) {
  for (const [label, value] of Object.entries(values)) await userEvent.type(screen.getByLabelText(label), value)
}

describe("the Uber card", () => {
  it("hands over the three keys, trimmed, once all are typed, and writes none into the page", async () => {
    const onConnect = vi.fn()
    const { container } = render(card({ onConnect }))
    const send = screen.getByRole("button", { name: "Conectar" })

    await type({ "Customer ID": " customer-1 ", "Client ID": "client-1" })
    expect(send).toBeDisabled()
    await type({ "Client Secret": "secret-1" })
    expect(screen.getByLabelText("Client Secret")).toHaveAttribute("type", "password")
    await userEvent.click(screen.getByRole("checkbox", { name: "São chaves de teste" }))
    await userEvent.click(send)

    expect(onConnect).toHaveBeenCalledExactlyOnceWith({ customerId: "customer-1", clientId: "client-1", clientSecret: "secret-1", testMode: true })
    expect(container.innerHTML).not.toContain("secret-1")
    await expectNoA11yViolations(container)
  })

  it("says why the keys were refused, by every field", () => {
    render(card({ connectError: "A Uber não aceitou essas chaves." }))
    expect(screen.getByRole("alert")).toHaveTextContent("A Uber não aceitou essas chaves.")
    expect(screen.getByLabelText("Client ID")).toHaveAccessibleDescription(/não aceitou/)
    expect(screen.getByLabelText("Customer ID")).toHaveFocus()
  })

  it("leads a connected shop to the switch, and closes the replacement when another connection takes its place", async () => {
    const { rerender, container } = render(card({ view: { ...uberDirectConnected, testMode: true } }))
    expect(screen.getByRole("link", { name: "Abrir as regras de entrega" })).toHaveAttribute("href", "/entrega")
    expect(screen.getByText(/ninguém vai buscar o pedido\. Para entregar de verdade/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Trocar as chaves" }))
    expect(screen.getByLabelText("Client Secret")).toBeInTheDocument()
    rerender(card({ view: { ...uberDirectConnected, connectedAt: "2026-12-25T12:00:00.000Z" } }))
    expect(screen.queryByLabelText("Client Secret")).not.toBeInTheDocument()
    await expectNoA11yViolations(container)
  })

  it("asks before disconnecting", async () => {
    const onDisconnect = vi.fn()
    render(card({ view: uberDirectConnected, onDisconnect }))
    await userEvent.click(screen.getByRole("button", { name: "Desconectar" }))
    expect(onDisconnect).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Desconectar" }))
    expect(onDisconnect).toHaveBeenCalledOnce()
  })

  it("asks for the keys again when Uber stopped taking them, and for nothing where it is not set up", () => {
    const { rerender } = render(card({ view: { ...uberDirectConnected, status: "NEEDS_RECONNECT" } }))
    expect(screen.getByRole("button", { name: "Conectar de novo" })).toBeInTheDocument()
    rerender(card({ view: { ...uberDirectDisconnected, available: false } }))
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})

describe("the Uber guide", () => {
  it("leads to Uber Direct in another tab, and says what the shop answers for", async () => {
    const { container } = render(<UberDirectGuide uberHref={UBER_DIRECT_HOME} />)
    expect(screen.getByRole("link", { name: /Abrir o Uber Direct/ })).toHaveAttribute("rel", "noopener noreferrer")
    expect(screen.getByText(/a diferença fica com a loja/)).toBeInTheDocument()
    expect(screen.getByText(/não recebe pagamento/)).toBeInTheDocument()
    await expectNoA11yViolations(container)
  })
})
