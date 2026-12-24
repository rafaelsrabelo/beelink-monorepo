// Libs
import type { Meta, StoryObj } from "@storybook/react-vite"

// Block
import { GestorUber } from "./gestor-uber"
import { gestorUberDelivery } from "./gestor.fixtures"

const noop = () => undefined

const meta = {
  title: "Blocos/Painel/Modo gestor/Uber",
  component: GestorUber,
  decorators: [(Story) => <div className="max-w-md p-6">{Story()}</div>],
  args: { delivery: null, blockers: [], open: true, chosen: true, quote: null, onQuote: noop, onCall: noop, onCancel: noop, pending: null },
} satisfies Meta<typeof GestorUber>

export default meta
type Story = StoryObj<typeof meta>

export const VerPreco: Story = {}
export const ChamarPeloPreco: Story = { args: { quote: { fee: "R$ 12,90", text: "R$ 12,90, chega em cerca de 30 min" } } }
export const PagarNaEntrega: Story = { args: { chosen: false, blockers: [{ text: "Este pedido ainda não foi pago pelo site. O entregador da Uber não recebe pagamento, então só dá para chamar em pedido já pago." }] } }
export const ACaminho: Story = { args: { delivery: gestorUberDelivery } }
export const Cancelada: Story = { args: { delivery: { ...gestorUberDelivery, status: "Chamada cancelada", active: false, cancellable: false, facts: [] } } }
export const NaoConectada: Story = { args: { chosen: false, blockers: [{ text: "Conecte a conta Uber Direct da loja para chamar entregadores daqui.", href: "#", linkLabel: "Abrir a integração" }] } }
export const SemEntregador: Story = { args: { error: "A Uber não atende este endereço agora, ou não há entregador por perto." } }
