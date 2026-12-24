// Libs
import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

// Block
import { expectNoA11yViolations } from "../../test/a11y"
import { StorefrontClosedStrip } from "../storefront/storefront-closed-strip"
import { OpeningScheduleForm } from "./opening-schedule-form"
import { OpeningStatus, type OpeningStatusProps } from "./opening-status"
import { openingWeek } from "./opening.fixtures"

const noop = () => undefined

describe("the week's hours", () => {
  const draw = (patch: Partial<Parameters<typeof OpeningScheduleForm>[0]> = {}) => {
    const onChange = vi.fn()
    const view = render(<OpeningScheduleForm value={openingWeek} onChange={onChange} onSubmit={noop} {...patch} />)
    return { ...view, onChange }
  }

  it("draws Monday first, a closed day as closed, and says a window ends the next day", async () => {
    const { container } = draw()
    const days = screen.getAllByRole("listitem")
    expect(within(days[0]!).getByRole("switch", { name: "Segunda-feira" })).not.toBeChecked()
    expect(days[0]).toHaveTextContent("Fechada")
    expect(within(days[1]!).getAllByLabelText(/abre às/)).toHaveLength(2)
    expect(days[4]).toHaveTextContent("do dia seguinte")
    expect(within(days[6]!).getByRole("switch", { name: "Domingo" })).toBeChecked()
    await expectNoA11yViolations(container)
  })

  it("changes one day alone, and repeats one on every day", async () => {
    const { onChange } = draw()
    fireEvent.change(screen.getByLabelText("Sexta-feira, fecha às (período 1)"), { target: { value: "23:00" } })
    expect(onChange.mock.calls[0]![0].days[5]).toEqual([{ opens: "18:00", closes: "23:00" }])
    expect(onChange.mock.calls[0]![0].days[4]).toEqual(openingWeek.days[4])

    await userEvent.click(screen.getByRole("switch", { name: "Segunda-feira" }))
    expect(onChange.mock.calls[1]![0].days[1]).toEqual([{ opens: "08:00", closes: "18:00" }])

    await userEvent.click(screen.getByRole("button", { name: "Repetir o horário de Sexta-feira em todos os dias" }))
    expect(onChange.mock.calls[2]![0].days).toEqual(Array(7).fill(openingWeek.days[5]))
  })

  it("hides the hours of a shop that follows none, and says what is wrong beside its field", () => {
    const { unmount } = draw({ value: { ...openingWeek, scheduled: false } })
    expect(screen.queryByRole("list")).toBeNull()
    unmount()
    draw({ issues: { windows: { "5-0": "Preencha a hora" } } })
    expect(screen.getByLabelText("Sexta-feira, abre às (período 1)")).toHaveAccessibleDescription("Preencha a hora")
  })
})

describe("the shop's status", () => {
  const base: OpeningStatusProps = { open: true, detail: "Fecha hoje às 22:00", scheduled: true, asking: null, onPress: noop, onTurn: noop, onCancel: noop }

  it("says how the shop stands, and offers the other way", async () => {
    const onPress = vi.fn()
    const { container, rerender } = render(<OpeningStatus {...base} onPress={onPress} onHours={noop} />)
    expect(screen.getByRole("region", { name: "Situação da loja" })).toHaveTextContent("Loja abertaFecha hoje às 22:00")
    await userEvent.click(screen.getByRole("button", { name: "Fechar loja" }))
    expect(onPress).toHaveBeenCalledOnce()
    await expectNoA11yViolations(container)

    rerender(<OpeningStatus {...base} open={false} detail="Até você abrir" />)
    expect(screen.getByRole("button", { name: "Abrir loja" })).toBeInTheDocument()
  })

  it("closes for the time chosen", async () => {
    const onTurn = vi.fn()
    render(<OpeningStatus {...base} asking="CLOSED" onTurn={onTurn} />)
    const dialog = screen.getByRole("alertdialog", { name: "Fechar a loja?" })
    await userEvent.click(within(dialog).getByRole("radio", { name: "Até o próximo horário de abrir" }))
    await userEvent.click(within(dialog).getByRole("button", { name: "Fechar loja" }))
    expect(onTurn).toHaveBeenCalledWith({ to: "CLOSED" })
  })

  it("offers no next opening to a shop with no hours, and opens outside them only for a time", async () => {
    const { rerender } = render(<OpeningStatus {...base} scheduled={false} asking="CLOSED" />)
    expect(screen.queryByRole("radio", { name: "Até o próximo horário de abrir" })).toBeNull()

    const onTurn = vi.fn()
    rerender(<OpeningStatus {...base} open={false} asking="OPEN" onTurn={onTurn} />)
    await userEvent.click(screen.getByRole("radio", { name: "Por 2 horas" }))
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Abrir loja" }))
    expect(onTurn).toHaveBeenCalledWith({ to: "OPEN", minutes: 120 })
  })
})

describe("a closed shop's strip", () => {
  it("says when it opens and that the cart waits", async () => {
    const { container } = render(<StorefrontClosedStrip sentence="Loja fechada agora. Abre hoje às 14:00." />)
    expect(screen.getByRole("region", { name: "Loja fechada" })).toHaveTextContent("Abre hoje às 14:00. Você pode montar o carrinho")
    await expectNoA11yViolations(container)
  })
})
