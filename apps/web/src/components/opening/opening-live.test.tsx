// Libs
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

// Types
import type { StoreOpening } from "@harness-monorepo/contracts"

// UI
import { ptBR } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { OpeningScheduleLive } from "./opening-schedule-live"
import { OpeningStatusLive } from "./opening-status-live"

const open: StoreOpening = { scheduled: true, windows: [{ day: 5, opens: "18:00", closes: "02:00" }], override: null, now: { open: true, opensAt: null, closesAt: null } }
const closed = (override: StoreOpening["override"]): StoreOpening => ({ ...open, override, now: { open: false, opensAt: null, closesAt: null } })

/** Answers each PUT with the next of `answers`; every GET with `read`. */
function network(read: StoreOpening, ...answers: Response[]) {
  const sent: { url: string; body: unknown }[] = []
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== "PUT") return Response.json(read)
      sent.push({ url, body: JSON.parse(String(init.body)) })
      return answers.shift() ?? Response.json(read)
    }),
  )
  return sent
}

const draw = (screenOf: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{screenOf}</QueryClientProvider>)
const status = () => draw(<OpeningStatusLive slug="leia" locale="pt-BR" messages={ptBR} />)

afterEach(() => vi.unstubAllGlobals())

describe("the shop's switch", () => {
  it("asks for how long before it closes, and shows the shop as the API left it", async () => {
    const sent = network(open, Response.json(closed("CLOSED")))
    status()
    await userEvent.click(await screen.findByRole("button", { name: "Fechar loja" }))
    expect(sent).toEqual([])
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Fechar loja" }))
    expect(await screen.findByText("Loja fechada")).toBeInTheDocument()
    expect(sent).toEqual([{ url: "/api/stores/leia/opening/switch", body: { to: "CLOSED", minutes: 15 } }])
  })

  it("opens a shop closed by hand at once, and asks for how long only when the API says its hours are over", async () => {
    const sent = network(closed("CLOSED"), Response.json({ errorCode: "OPENING_DURATION_REQUIRED" }, { status: 400 }), Response.json({ ...open, override: "OPEN" }))
    status()
    await userEvent.click(await screen.findByRole("button", { name: "Abrir loja" }))
    const dialog = await screen.findByRole("alertdialog", { name: "Abrir fora do horário?" })
    expect(screen.queryByRole("alert")).toBeNull()
    await userEvent.click(within(dialog).getByRole("button", { name: "Abrir loja" }))
    expect(await screen.findByText("Loja aberta")).toBeInTheDocument()
    expect(sent.map(({ body }) => body)).toEqual([{ to: "OPEN" }, { to: "OPEN", minutes: 60 }])
  })

  it("asks at once where only the hours closed it, and says a switch that failed", async () => {
    network(closed(null), Response.json({}, { status: 500 }))
    status()
    await userEvent.click(await screen.findByRole("button", { name: "Abrir loja" }))
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Abrir loja" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar. Tente de novo.")
  })
})

describe("the week's hours, saved", () => {
  it("saves the week whole, and nothing while a window has no hour", async () => {
    const sent = network(open)
    draw(<OpeningScheduleLive slug="leia" messages={ptBR} />)
    await userEvent.click(await screen.findByRole("switch", { name: "Segunda-feira" }))
    await userEvent.click(within(screen.getAllByRole("listitem")[0]!).getByRole("button", { name: "Mais um período" }))
    await userEvent.click(screen.getByRole("button", { name: "Salvar horário" }))
    expect(screen.getByText("Preencha a hora de abrir e a de fechar.")).toBeInTheDocument()
    expect(sent).toEqual([])

    await userEvent.click(screen.getByRole("button", { name: "Tirar o período 2 de Segunda-feira" }))
    await userEvent.click(screen.getByRole("button", { name: "Salvar horário" }))
    await waitFor(() => expect(screen.getByText("Horário salvo.")).toBeInTheDocument())
    expect(sent).toEqual([{ url: "/api/stores/leia/opening/schedule", body: { scheduled: true, windows: [{ day: 1, opens: "08:00", closes: "18:00" }, { day: 5, opens: "18:00", closes: "02:00" }] } }])
  })
})
