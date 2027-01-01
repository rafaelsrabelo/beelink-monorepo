import type { Meta, StoryObj } from "@storybook/react-vite"

import { Picture } from "./picture"

const meta = {
  title: "Primitivos/Imagem com reserva",
  component: Picture,
  args: { src: "/brand/product-placeholder.jpg", alt: "Bolsa de crochê", className: "size-40 rounded-xl object-cover" },
} satisfies Meta<typeof Picture>

export default meta
type Story = StoryObj<typeof meta>

export const Carregada: Story = {}

/** The file is gone: bee-link's picture, in the same frame. */
export const ArquivoPerdido: Story = { args: { src: "/nao-existe.png" } }

/** A logo that is gone leaves the shop's name. */
export const ComReservaPropria: Story = { args: { src: "/nao-existe.png", fallback: <span className="text-base font-semibold">Loja Amora</span> } }
