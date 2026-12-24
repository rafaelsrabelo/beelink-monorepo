// Libs
import type { Meta, StoryObj } from "@storybook/react-vite"

// Block
import { DeliveryUber } from "./delivery-uber"
import { sampleConnectedUber } from "./delivery.fixtures"

const meta = {
  title: "Blocos/Painel/Entrega/Uber",
  component: DeliveryUber,
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  args: { view: sampleConnectedUber, href: "#" },
} satisfies Meta<typeof DeliveryUber>

export default meta
type Story = StoryObj<typeof meta>

export const Conectada: Story = {}
export const ModoDeTeste: Story = { args: { view: { ...sampleConnectedUber, testMode: true } } }
export const NaoConectada: Story = { args: { view: { ...sampleConnectedUber, status: "DISCONNECTED" } } }
export const PrecisaReconectar: Story = { args: { view: { ...sampleConnectedUber, status: "NEEDS_RECONNECT" } } }
