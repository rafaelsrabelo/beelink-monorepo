// Libs
import type { Meta, StoryObj } from "@storybook/react-vite"

// Block
import { StorefrontClosedStrip } from "../storefront/storefront-closed-strip"
import { OpeningScheduleForm } from "./opening-schedule-form"
import { OpeningStatus } from "./opening-status"
import { openingWeek } from "./opening.fixtures"

const noop = () => undefined

const meta = {
  title: "Blocos/Painel/Horário da loja",
  component: OpeningScheduleForm,
  args: { value: openingWeek, onChange: noop, onSubmit: noop },
} satisfies Meta<typeof OpeningScheduleForm>

export default meta
type Story = StoryObj<typeof meta>

export const Semana: Story = {}
export const SemHorario: Story = { args: { value: { ...openingWeek, scheduled: false } } }
export const ComErro: Story = { args: { issues: { windows: { "5-0": "Preencha a hora de abrir e a de fechar." } } } }

const status = { detail: "Fecha hoje às 22:00", scheduled: true, asking: null, onPress: noop, onTurn: noop, onCancel: noop, onHours: noop } as const

export const Aberta: Story = { render: () => <div className="max-w-60"><OpeningStatus {...status} open /></div> }
export const Fechada: Story = { render: () => <div className="max-w-60"><OpeningStatus {...status} open={false} detail="Abre amanhã às 14:00" /></div> }
export const Fechando: Story = { render: () => <OpeningStatus {...status} open asking="CLOSED" /> }
export const AbrindoForaDoHorario: Story = { render: () => <OpeningStatus {...status} open={false} asking="OPEN" /> }
export const AvisoNaLoja: Story = { render: () => <StorefrontClosedStrip sentence="Loja fechada agora. Abre hoje às 14:00." /> }
