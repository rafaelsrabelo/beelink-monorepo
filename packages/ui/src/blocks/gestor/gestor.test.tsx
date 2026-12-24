// Libs
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// Block
import { expectNoA11yViolations } from "../../test/a11y"
import { GestorBoard } from "./gestor-board"
import { GestorCouponList } from "./gestor-coupon-list"
import { GestorCourier } from "./gestor-courier"
import { GestorAppDownload } from "./gestor-app-download"
import { GestorFrame, initialsOf } from "./gestor-frame"
import { GestorProductList } from "./gestor-product-list"
import { GestorSettingsCard } from "./gestor-settings-card"
import { gestorColumns, gestorCoupons, gestorEmptyColumns, gestorNav, gestorProducts } from "./gestor.fixtures"

const noop = () => undefined

describe("the manager's frame", () => {
  it("names the shop, its places and the bell's switch", async () => {
    const onSoundChange = vi.fn()
    const { container } = render(
      <GestorFrame shopName="Dindin da Leia" today="terça-feira, 10 de novembro" nav={gestorNav} current="orders" backHref="/admin/leia" soundOn onSoundChange={onSoundChange} onTestSound={noop}>
        <p>quadro</p>
      </GestorFrame>,
    )
    const nav = screen.getByRole("navigation", { name: "Modo gestor" })
    expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual(["Pedidos 2", "Produtos ", "Cupons ", "Conversas 1", "Configurações "])
    expect(within(nav).getByRole("link", { name: /Pedidos/ })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: "Voltar ao painel completo" })).toHaveAttribute("href", "/admin/leia")

    await userEvent.click(screen.getByRole("button", { name: "Som ligado" }))
    expect(onSoundChange).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole("button", { name: "Desligar o som" }))
    expect(onSoundChange).toHaveBeenCalledWith(false)
    await expectNoA11yViolations(container)
  })

  it("says the browser holds the bell, until it does not, and says nothing of a bell turned off", async () => {
    const frame = (soundOn: boolean, soundHeld: boolean) => (
      <GestorFrame shopName="Dindin da Leia" today="hoje" nav={gestorNav} current="orders" backHref="/admin/leia" soundOn={soundOn} soundHeld={soundHeld} onSoundChange={noop} onTestSound={noop}>
        quadro
      </GestorFrame>
    )
    const { container, rerender } = render(frame(true, true))
    expect(screen.getByRole("alert")).toHaveTextContent("A campainha está sem som.")
    expect(screen.getByRole("button", { name: "Sem som" })).toBeInTheDocument()
    await expectNoA11yViolations(container)

    rerender(frame(true, false))
    expect(screen.getByRole("alert")).toBeEmptyDOMElement()
    expect(screen.getByRole("button", { name: "Som ligado" })).toBeInTheDocument()

    rerender(frame(false, true))
    expect(screen.getByRole("alert")).toBeEmptyDOMElement()
    expect(screen.getByRole("button", { name: "Som desligado" })).toBeInTheDocument()
  })

  it("draws the shop's icon in place of its initials, where it has one", () => {
    const frame = (icon: string | null) => (
      <GestorFrame shopName="Dindin da Leia" shopIconUrl={icon} today="hoje" nav={gestorNav} current="orders" backHref="/admin/leia" soundOn onSoundChange={noop} onTestSound={noop}>
        quadro
      </GestorFrame>
    )
    const { container, rerender } = render(frame("https://cdn.test/icone.png"))
    expect(container.querySelector("img")).toHaveAttribute("src", "https://cdn.test/icone.png")
    expect(screen.queryByText("DL")).toBeNull()
    rerender(frame(null))
    expect(screen.getByText("DL")).toBeInTheDocument()
  })

  it("takes two words of a name for its tile, never a 'da'", () => {
    expect(initialsOf("Dindin da Leia")).toBe("DL")
    expect(initialsOf("Mutante")).toBe("MU")
  })
})

describe("the Windows app", () => {
  it("is offered by the frame, and downloaded from its page with Windows' warning told", async () => {
    const frame = (appHref: string | null) => (
      <GestorFrame shopName="Dindin da Leia" today="quinta-feira" nav={gestorNav} current={null} backHref="/admin/leia" appHref={appHref} soundOn onSoundChange={noop} onTestSound={noop}>
        <GestorAppDownload downloadHref="/api/desktop/download" />
      </GestorFrame>
    )
    const { container, rerender } = render(frame("/admin/leia/gestor/app"))
    expect(screen.getByRole("link", { name: "Baixar o app para Windows" })).toHaveAttribute("href", "/admin/leia/gestor/app")
    expect(screen.getByRole("link", { name: "Baixar para Windows" })).toHaveAttribute("href", "/api/desktop/download")
    expect(screen.getByText(/Executar assim mesmo/)).toBeInTheDocument()
    await expectNoA11yViolations(container)

    rerender(frame(null))
    expect(screen.queryByRole("link", { name: "Baixar o app para Windows" })).toBeNull()
  })
})

describe("the board", () => {
  it("rings for the order waiting the longest, and accepts or refuses it", async () => {
    const onAccept = vi.fn()
    const onRefuse = vi.fn()
    const { container } = render(<GestorBoard columns={gestorColumns} onAccept={onAccept} onRefuse={onRefuse} onAdvance={noop} current={1041} allOrdersHref="/orders" newSaleHref="/orders/new" />)

    const band = screen.getByRole("region", { name: "Pedido novo #1043 · R$ 159,60" })
    expect(band).toHaveTextContent("Mais 1 esperando")
    await userEvent.click(within(band).getByRole("button", { name: "Aceitar pedido" }))
    expect(onAccept).toHaveBeenCalledWith(1043)
    await userEvent.click(within(band).getByRole("button", { name: "Recusar" }))
    expect(onRefuse).toHaveBeenCalledWith(1043)
    await expectNoA11yViolations(container)
  })

  it("lays the orders out new to done, with accepting on the new ones and the next step on the others", async () => {
    const onAccept = vi.fn()
    const onAdvance = vi.fn()
    render(<GestorBoard columns={gestorColumns} onAccept={onAccept} onRefuse={noop} onAdvance={onAdvance} current={1041} allOrdersHref="/orders" newSaleHref="/orders/new" />)

    const fresh = screen.getByRole("region", { name: "Novos 2" })
    await userEvent.click(within(fresh).getAllByRole("button", { name: "Aceitar" })[1]!)
    expect(onAccept).toHaveBeenCalledWith(1044)

    const making = screen.getByRole("region", { name: "Em preparo 2" })
    expect(within(making).queryByRole("button", { name: "Aceitar" })).toBeNull()
    await userEvent.click(within(making).getByRole("button", { name: "Saiu para entrega #1041" }))
    expect(onAdvance).toHaveBeenCalledWith(1041)
    expect(making).toHaveTextContent("12× Dindin de coco")
    expect(making).toHaveTextContent("e mais 2")
    expect(within(making).getByRole("link", { name: /#1041/ })).toHaveAttribute("aria-current", "true")
    expect(screen.getByRole("region", { name: "Concluídos 1" })).toHaveTextContent("Ver todos os pedidos")
    expect(within(screen.getByRole("region", { name: "Concluídos 1" })).queryByRole("button", { name: /#/ })).toBeNull()
    expect(within(screen.getByRole("region", { name: "Prontos para retirar 1" })).getByRole("button", { name: "Cliente retirou #1039" })).toBeInTheDocument()
  })

  it("finds an order by its number or its customer, accents or not, and keeps the band ringing", async () => {
    const { container } = render(<GestorBoard columns={gestorColumns} onAccept={noop} onRefuse={noop} onAdvance={noop} allOrdersHref="/orders" newSaleHref="/orders/new" />)
    const search = screen.getByRole("searchbox", { name: "Buscar pedido ou cliente" })

    await userEvent.type(search, "#1041")
    expect(screen.getByRole("region", { name: "Em preparo 1" })).toBeInTheDocument()
    expect(screen.getByRole("region", { name: "Novos 0" })).toBeInTheDocument()
    expect(screen.getByRole("region", { name: /Pedido novo/ })).toBeInTheDocument()

    await userEvent.clear(search)
    await userEvent.type(search, "gábriela")
    expect(screen.getByRole("region", { name: "Prontos para retirar 1" })).toHaveTextContent("#1039")

    await userEvent.clear(search)
    await userEvent.type(search, "ninguém")
    expect(screen.getByRole("status")).toHaveTextContent("Nenhum pedido encontrado.")
    await expectNoA11yViolations(container)
  })

  it("folds a section by its heading, count still in sight", async () => {
    render(<GestorBoard columns={gestorColumns} onAccept={noop} onRefuse={noop} onAdvance={noop} allOrdersHref="/orders" newSaleHref="/orders/new" />)
    const heading = screen.getByRole("button", { name: "Em preparo 2" })
    expect(heading).toHaveAttribute("aria-expanded", "true")
    await userEvent.click(heading)
    expect(heading).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("link", { name: /#1041/ })).toBeNull()
  })

  it("says the counter is quiet when nothing is new", () => {
    render(<GestorBoard columns={gestorEmptyColumns} onAccept={noop} onRefuse={noop} onAdvance={noop} allOrdersHref="/orders" newSaleHref="/orders/new" />)
    expect(screen.queryByRole("region", { name: /Pedido novo/ })).toBeNull()
    expect(screen.getByText("Nenhum pedido novo. O próximo toca a campainha.")).toBeInTheDocument()
  })
})

describe("the rest of the manager", () => {
  it("switches a coupon by its code", async () => {
    const onToggle = vi.fn()
    const { container } = render(<GestorCouponList rows={gestorCoupons} onToggle={onToggle} createHref="/new" editHrefOf={(id) => `/c/${id}`} />)
    await userEvent.click(screen.getByRole("switch", { name: "Cupom KITFESTA15" }))
    expect(onToggle).toHaveBeenCalledWith("c3", true)
    await expectNoA11yViolations(container)
  })

  it("sends the shop's courier the delivery, or says there is no address", async () => {
    const { container, rerender } = render(<GestorCourier whatsappHref="https://wa.me/?text=x" />)
    expect(screen.getByRole("link", { name: "Mandar para o motoboy no WhatsApp" })).toHaveAttribute("href", "https://wa.me/?text=x")
    await expectNoA11yViolations(container)
    rerender(<GestorCourier whatsappHref={null} />)
    expect(screen.queryByRole("link")).toBeNull()
    expect(screen.getByText("Este pedido não tem endereço de entrega.")).toBeInTheDocument()
  })
})

describe("a group of the manager's settings", () => {
  it("saves on its own, and says how it went", async () => {
    const onSubmit = vi.fn()
    const { container, rerender } = render(<GestorSettingsCard onSubmit={onSubmit}>campos</GestorSettingsCard>)
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }))
    expect(onSubmit).toHaveBeenCalledOnce()
    rerender(<GestorSettingsCard onSubmit={onSubmit} saved>campos</GestorSettingsCard>)
    expect(screen.getByText("Alterações salvas.")).toBeInTheDocument()
    rerender(<GestorSettingsCard onSubmit={onSubmit} pending error="Não deu">campos</GestorSettingsCard>)
    expect(screen.getByText("Não deu")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled()
    await expectNoA11yViolations(container)
  })
})

describe("the manager's products", () => {
  const base = { rows: gestorProducts, onToggle: noop, search: "", onSearchChange: noop, filter: "all", onFilterChange: noop, hasProducts: true, editHref: "/admin/leia/products" } as const

  it("switches a product off in one tap, and says which ones are off or out of stock", async () => {
    const onToggle = vi.fn()
    const onFilterChange = vi.fn()
    const { container } = render(<GestorProductList {...base} onToggle={onToggle} onFilterChange={onFilterChange} />)
    await userEvent.click(screen.getByRole("switch", { name: "Dindin de coco à venda" }))
    expect(onToggle).toHaveBeenCalledExactlyOnceWith("coco", false)
    expect(screen.getByRole("switch", { name: "Dindin de uva à venda" })).not.toBeChecked()
    expect(screen.getAllByRole("listitem")[2]).toHaveTextContent("Sem estoque")
    await userEvent.click(screen.getByRole("button", { name: "Desativados" }))
    expect(onFilterChange).toHaveBeenCalledWith("off")
    await expectNoA11yViolations(container)
  })

  it("tells a shop with no product from a search that found none", () => {
    const { rerender } = render(<GestorProductList {...base} rows={[]} search="xis" />)
    expect(screen.getByRole("status")).toHaveTextContent("Nenhum produto encontrado.")
    rerender(<GestorProductList {...base} rows={[]} hasProducts={false} />)
    expect(screen.getByRole("status")).toHaveTextContent("Nenhum produto cadastrado ainda.")
    expect(screen.queryByRole("searchbox")).toBeNull()
  })
})
