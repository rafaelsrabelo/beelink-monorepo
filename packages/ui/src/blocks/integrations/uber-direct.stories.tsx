// Libs
import type { Meta, StoryObj } from "@storybook/react-vite"

// Block
import { UBER_DIRECT_HOME, UBER_LOGO, uberDirectConnected, uberDirectDisconnected } from "./integrations.fixtures"
import { UberDirectCard } from "./uber-direct-card"
import { UberDirectGuide } from "./uber-direct-guide"

const noop = () => {}

const meta = {
  title: "Blocos/Painel/Integrações/Uber",
  component: UberDirectCard,
  decorators: [(Story) => <div className="max-w-3xl">{Story()}</div>],
  args: { view: uberDirectConnected, logoSrc: UBER_LOGO, deliveryHref: "#", onConnect: noop, onDisconnect: noop },
} satisfies Meta<typeof UberDirectCard>

export default meta
type Story = StoryObj<typeof meta>

export const Conectado: Story = {}

/** Com chaves de teste: o aviso de que nenhum entregador de verdade é chamado. */
export const ModoDeTeste: Story = { args: { view: { ...uberDirectConnected, testMode: true } } }

export const NaoConectado: Story = { args: { view: uberDirectDisconnected } }

export const Conectando: Story = { args: { view: uberDirectDisconnected, connecting: true } }

export const ChavesRecusadas: Story = { args: { view: uberDirectDisconnected, connectError: "A Uber não aceitou essas chaves. Copie as três de novo, da mesma conta, e cole aqui." } }

export const PrecisaReconectar: Story = { args: { view: { ...uberDirectConnected, status: "NEEDS_RECONNECT" } } }

export const PassoAPasso: Story = { render: () => <UberDirectGuide uberHref={UBER_DIRECT_HOME} /> }
