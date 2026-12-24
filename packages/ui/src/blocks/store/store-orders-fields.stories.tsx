import type { Meta, StoryObj } from "@storybook/react-vite"
import { fn } from "storybook/test"

import { en } from "../../locales/en"
import { StoreOrdersFields } from "./store-orders-fields"

const meta = {
  title: "Blocos/Loja/Aba pedidos",
  component: StoreOrdersFields,
  parameters: { layout: "padded" },
  args: { value: { autoAccept: false }, onChange: fn() },
} satisfies Meta<typeof StoreOrdersFields>

export default meta
type Story = StoryObj<typeof meta>

/** O padrão: todo pedido espera a loja aceitar. */
export const Desligado: Story = {}

/** O pedido chega aceito; o pago online, quando o pagamento é confirmado. */
export const Ligado: Story = { args: { value: { autoAccept: true } } }

export const Desativado: Story = { args: { disabled: true } }

export const EmIngles: Story = { args: { messages: en } }
