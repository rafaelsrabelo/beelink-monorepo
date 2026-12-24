// Libs
import type { Meta, StoryObj } from "@storybook/react-vite"

// Block
import { StoreOrdersFields } from "../store/store-orders-fields"
import { GestorProductList } from "./gestor-product-list"
import { gestorProducts } from "./gestor.fixtures"
import { GestorSettingsCard } from "./gestor-settings-card"
import { OpeningStatus } from "../opening/opening-status"
import { GestorAppDownload } from "./gestor-app-download"
import { GestorBoard } from "./gestor-board"
import { GestorCouponList } from "./gestor-coupon-list"
import { GestorCourier } from "./gestor-courier"
import { GestorFrame } from "./gestor-frame"
import { gestorColumns, gestorCoupons, gestorEmptyColumns, gestorNav } from "./gestor.fixtures"

const noop = () => undefined

const meta = {
  title: "Blocos/Painel/Modo gestor",
  component: GestorBoard,
  parameters: { layout: "fullscreen" },
  args: { columns: gestorColumns, onAccept: noop, onRefuse: noop, onAdvance: noop, current: 1041, allOrdersHref: "#", newSaleHref: "#" },
  render: (args) => (
    <GestorFrame shopName="Dindin da Leia" today="terça-feira, 10 de novembro" status={<OpeningStatus open detail="Fecha hoje às 22:00" scheduled asking={null} onPress={noop} onTurn={noop} onCancel={noop} onHours={noop} />} nav={gestorNav} current="orders" backHref="#" soundOn onSoundChange={noop} onTestSound={noop}>
      <GestorBoard {...args} />
    </GestorFrame>
  ),
} satisfies Meta<typeof GestorBoard>

export default meta
type Story = StoryObj<typeof meta>

export const PedidoChegando: Story = {}
export const SemPedidoNovo: Story = { args: { columns: { ...gestorColumns, NEW: [] } } }
export const PedidoAberto: Story = { args: { opened: <aside className="bg-shell-surface border-shell-border w-96 shrink-0 rounded-2xl border p-5 max-lg:hidden">Pedido #1041</aside> } }
export const Vazio: Story = { args: { columns: gestorEmptyColumns, current: null } }

export const Cupons: Story = {
  render: () => (
    <GestorFrame shopName="Dindin da Leia" today="terça-feira, 10 de novembro" nav={gestorNav} current="coupons" backHref="#" soundOn={false} onSoundChange={noop} onTestSound={noop}>
      <GestorCouponList rows={gestorCoupons} onToggle={noop} createHref="#" editHrefOf={() => "#"} />
    </GestorFrame>
  ),
}

export const ChamarEntregador: Story = {
  render: () => (
    <div className="max-w-md p-6">
      <GestorCourier whatsappHref="https://wa.me/?text=Entrega" />
    </div>
  ),
}

export const BaixarApp: Story = {
  render: () => (
    <GestorFrame shopName="Dindin da Leia" today="quinta-feira, 24 de dezembro" nav={gestorNav} current={null} backHref="#" appHref="#" soundOn onSoundChange={noop} onTestSound={noop}>
      <GestorAppDownload downloadHref="#" />
    </GestorFrame>
  ),
}

export const SomPreso: Story = {
  render: (args) => (
    <GestorFrame shopName="Dindin da Leia" today="quinta-feira, 24 de dezembro" nav={gestorNav} current="orders" backHref="#" soundOn soundHeld onSoundChange={noop} onTestSound={noop}>
      <GestorBoard {...args} />
    </GestorFrame>
  ),
}

export const Configuracoes: Story = {
  render: () => (
    <GestorSettingsCard onSubmit={noop} saved>
      <StoreOrdersFields value={{ autoAccept: false }} onChange={noop} />
    </GestorSettingsCard>
  ),
}

export const Produtos: Story = {
  render: () => <GestorProductList rows={gestorProducts} onToggle={noop} search="" onSearchChange={noop} filter="all" onFilterChange={noop} hasProducts editHref="#" />,
}
