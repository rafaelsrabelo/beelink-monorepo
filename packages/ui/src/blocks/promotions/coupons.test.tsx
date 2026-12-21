// Libs
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// Block
import { expectNoA11yViolations } from "../../test/a11y"
import { CouponForm } from "./coupon-form"
import { CouponList } from "./coupon-list"
import { CouponRedemptions } from "./coupon-redemptions"
import { categoryOptions, couponRows, couponValues, redemptionRows } from "./promotions.fixtures"

describe("CouponList", () => {
  it("marks a coupon over named products or categories, and none over the whole cart", () => {
    render(<CouponList rows={couponRows} empty="none" onEdit={() => {}} onToggle={() => {}} onUses={() => {}} />)
    expect(screen.getAllByText("Produtos escolhidos")).toHaveLength(1)
    expect(screen.queryByText("Categorias escolhidas")).not.toBeInTheDocument()
  })

  it("reads each coupon — its code, what it gives and asks for, its period, its uses and where it stands", () => {
    render(<CouponList rows={couponRows} empty="none" onEdit={() => {}} onToggle={() => {}} onUses={() => {}} />)

    expect(screen.getByText("BEMVINDO10")).toBeInTheDocument()
    expect(screen.getByText("10% · Pedido mínimo de R$ 50,00")).toBeInTheDocument()
    expect(screen.getByText("Desde 1 out 2026, sem data para acabar · Usos: 3 de 100")).toBeInTheDocument()
    expect(screen.getByText("Frete grátis")).toBeInTheDocument()
    expect(screen.getByText("Ativo")).toBeInTheDocument()
    expect(screen.getByText("Pausado")).toBeInTheDocument()
    expect(screen.getByText("Esgotado")).toBeInTheDocument()
  })

  it("marks the one that is for a first purchase only, beside what it gives, and no other", () => {
    render(<CouponList rows={couponRows} empty="none" onEdit={() => {}} onToggle={() => {}} onUses={() => {}} />)

    expect(screen.getByText("BEMVINDO10").closest("li")).toHaveTextContent(/10% · Pedido mínimo de R\$ 50,00\s*Primeira compra/)
    expect(screen.getAllByText("Primeira compra")).toHaveLength(1)
  })

  it("hands the row to the screen to edit it, pause it or read its uses, and holds every button while a pause is on its way", async () => {
    const onEdit = vi.fn()
    const onToggle = vi.fn()
    const onUses = vi.fn()
    const { rerender } = render(<CouponList rows={couponRows} empty="none" onEdit={onEdit} onToggle={onToggle} onUses={onUses} />)

    await userEvent.click(screen.getByRole("button", { name: "Ver os usos do cupom BEMVINDO10" }))
    expect(onUses).toHaveBeenCalledWith(couponRows[0])
    await userEvent.click(screen.getByRole("button", { name: "Editar o cupom BEMVINDO10" }))
    expect(onEdit).toHaveBeenCalledWith(couponRows[0])
    await userEvent.click(screen.getByRole("button", { name: "Religar o cupom FRETE-GRATIS" }))
    expect(onToggle).toHaveBeenCalledWith(couponRows[1])

    rerender(<CouponList rows={couponRows} empty="none" busyId="c1" onEdit={onEdit} onToggle={onToggle} onUses={onUses} />)
    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled()
  })

  it("marks the coupons the shop window shows, and no other", () => {
    render(<CouponList rows={couponRows} empty="none" onEdit={() => {}} onToggle={() => {}} onUses={() => {}} />)

    const marked = screen.getAllByText("Na loja")
    expect(marked).toHaveLength(couponRows.filter((row) => row.shownInStore).length)
    expect(marked[0]!.closest("li")).toHaveTextContent("BEMVINDO10")
  })

  it("says why it is empty, and has no accessibility violations", async () => {
    const { rerender, container } = render(<CouponList rows={[]} empty="none" onEdit={() => {}} onToggle={() => {}} onUses={() => {}} />)
    expect(screen.getByText("Nenhum cupom ainda.")).toBeInTheDocument()
    rerender(<CouponList rows={[]} empty="filtered" onEdit={() => {}} onToggle={() => {}} onUses={() => {}} />)
    expect(screen.getByText("Nenhum cupom nesta situação.")).toBeInTheDocument()

    rerender(<CouponList rows={couponRows} empty="none" onEdit={() => {}} onToggle={() => {}} onUses={() => {}} />)
    await expectNoA11yViolations(container)
  })
})

/** What the screen hands the form for choosing products and categories: nothing searched yet. */
const pickers = { productQuery: "", onProductQueryChange: () => {}, productResults: [{ id: "w2", name: "Creatina 300g" }], categories: categoryOptions }

describe("CouponForm", () => {
  it("takes the code, the value its kind carries, the minimum, the period and the two limits", async () => {
    const onChange = vi.fn()
    render(<CouponForm {...pickers} value={couponValues} onChange={onChange} onSubmit={() => {}} onCancel={() => {}} />)

    expect(screen.getByLabelText("Código")).toHaveValue("BEMVINDO10")
    expect(screen.getByLabelText("Percentual (%)")).toHaveValue("10")
    expect(screen.getByLabelText("Pedido mínimo (R$)")).toHaveValue("50,00")
    expect(screen.getByLabelText("Começa em")).toHaveValue("2026-10-01T09:00")
    expect(screen.getByLabelText("Limite de usos")).toHaveValue("100")
    expect(screen.getByLabelText("Limite por cliente")).toHaveValue("1")

    await userEvent.click(screen.getByRole("button", { name: "Frete grátis" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...couponValues, kind: "FREE_SHIPPING" })
  })

  it("asks where the coupon applies, names the products or categories under the choice, and says it comes after the promotion", async () => {
    const onChange = vi.fn()
    const { container, rerender } = render(<CouponForm {...pickers} value={couponValues} onChange={onChange} onSubmit={() => {}} onCancel={() => {}} />)

    expect(screen.getByRole("button", { name: "No carrinho inteiro" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByText(/um cupom de 50% sai por R\$ 25,00/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Em produtos escolhidos" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...couponValues, scope: "PRODUCTS" })

    const whey = { id: "w1", name: "Whey Protein Isolado 900g" }
    rerender(<CouponForm {...pickers} value={{ ...couponValues, scope: "PRODUCTS", products: [whey] }} onChange={onChange} onSubmit={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole("list", { name: "Produtos escolhidos" })).toHaveTextContent("Whey Protein Isolado 900g")
    expect(screen.getByLabelText("Pedido mínimo (R$)")).toHaveAccessibleDescription("Quanto os produtos escolhidos precisam somar no pedido, depois das promoções. Em branco, não há mínimo.")
    await userEvent.click(screen.getByRole("button", { name: "Escolher Creatina 300g" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...couponValues, scope: "PRODUCTS", products: [whey, { id: "w2", name: "Creatina 300g" }] })

    rerender(<CouponForm {...pickers} value={{ ...couponValues, scope: "CATEGORIES" }} onChange={onChange} onSubmit={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole("checkbox", { name: "Proteínas" })).toBeInTheDocument()
    await expectNoA11yViolations(container)
  })

  it("asks for no value on a free delivery, and no products: a delivery is no product's", () => {
    render(<CouponForm {...pickers} value={{ ...couponValues, kind: "FREE_SHIPPING" }} onChange={() => {}} onSubmit={() => {}} onCancel={() => {}} />)
    expect(screen.queryByLabelText("Percentual (%)")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Valor (R$)")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Em produtos escolhidos" })).not.toBeInTheDocument()
  })

  it("asks who the coupon is for, and says what counts as a first purchase once that is the choice", async () => {
    const onChange = vi.fn()
    const { container, rerender } = render(<CouponForm {...pickers} value={couponValues} onChange={onChange} onSubmit={() => {}} onCancel={() => {}} />)

    expect(screen.getByRole("button", { name: "Todos os clientes" })).toHaveAttribute("aria-pressed", "true")
    await userEvent.click(screen.getByRole("button", { name: "Só na primeira compra" }))
    expect(onChange).toHaveBeenLastCalledWith({ ...couponValues, audience: "FIRST_PURCHASE" })

    rerender(<CouponForm {...pickers} value={{ ...couponValues, audience: "FIRST_PURCHASE" }} onChange={onChange} onSubmit={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole("button", { name: "Só na primeira compra" })).toHaveAccessibleDescription("Vale para quem ainda não tem nenhum pedido na loja. Pedido cancelado não conta.")
    await expectNoA11yViolations(container)
  })

  /** A code is private unless its owner says otherwise: the switch is the saying, and it starts off. */
  it("asks whether the shop may show the coupon, off until switched on, and says what that does", async () => {
    const onChange = vi.fn()
    const { container, rerender } = render(<CouponForm {...pickers} value={couponValues} onChange={onChange} onSubmit={() => {}} onCancel={() => {}} />)

    const shown = screen.getByRole("switch", { name: "Mostrar este cupom na loja" })
    expect(shown).not.toBeChecked()
    expect(shown).toHaveAccessibleDescription("Clientes com conta veem o código na vitrine e no carrinho quando podem usá-lo. Desligado, só usa quem recebeu o código.")

    await userEvent.click(shown)
    expect(onChange).toHaveBeenLastCalledWith({ ...couponValues, shownInStore: true })

    rerender(<CouponForm {...pickers} value={{ ...couponValues, shownInStore: true }} onChange={onChange} onSubmit={() => {}} onCancel={() => {}} />)
    expect(screen.getByRole("switch", { name: "Mostrar este cupom na loja" })).toBeChecked()
    await expectNoA11yViolations(container)
  })

  it("says each field to correct and the refusal of the whole save, sends, and has no accessibility violations", async () => {
    const onSubmit = vi.fn()
    const { container } = render(
      <CouponForm {...pickers} value={couponValues} onChange={() => {}} issues={{ code: "Código inválido.", maxUses: "Informe um número inteiro." }} error="Outro cupom da loja já tem este código." onSubmit={onSubmit} onCancel={() => {}} />,
    )

    expect(screen.getByLabelText("Código")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText("Código inválido.")).toBeInTheDocument()
    expect(screen.getByText("Informe um número inteiro.")).toBeInTheDocument()
    expect(screen.getByText("Outro cupom da loja já tem este código.")).toBeInTheDocument()
    // A reader arriving at the field hears why it is wrong, and the help of one that is not.
    expect(screen.getByLabelText("Código")).toHaveAccessibleDescription("Código inválido.")
    expect(screen.getByLabelText("Limite por cliente")).toHaveAccessibleDescription("Quantas vezes o mesmo cliente pode usar. Em branco, não há limite.")
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ startsAt: false, endsAt: false })
    await expectNoA11yViolations(container)
  })

  it("tells the screen which date the browser holds half-typed: it reads as blank, and is not", async () => {
    const onSubmit = vi.fn()
    render(<CouponForm {...pickers} value={couponValues} onChange={() => {}} onSubmit={onSubmit} onCancel={() => {}} />)
    // jsdom cannot half-fill the control; this is what a browser reports of a date with no time.
    Object.defineProperty(screen.getByLabelText("Termina em"), "validity", { value: { badInput: true } })

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }))
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({ startsAt: false, endsAt: true })
  })
})

describe("CouponRedemptions", () => {
  it("lists each use — the order as a link, whose it was, when and what it took off — and marks a cancelled order", async () => {
    const { container } = render(<CouponRedemptions rows={redemptionRows} />)

    expect(screen.getByRole("link", { name: "Pedido #1043" })).toHaveAttribute("href", "#1043")
    expect(screen.getByText("Bia Souza · 30 set 2026")).toBeInTheDocument()
    expect(screen.getByText("R$ 18,99 de desconto")).toBeInTheDocument()
    expect(screen.getAllByText("Cancelado")).toHaveLength(1)
    await expectNoA11yViolations(container)
  })

  it("is grey shapes while it is read, and says so when the coupon was never used", () => {
    const { container, rerender } = render(<CouponRedemptions rows={null} />)
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true")

    rerender(<CouponRedemptions rows={[]} />)
    expect(screen.getByText("Este cupom ainda não foi usado.")).toBeInTheDocument()
  })
})
