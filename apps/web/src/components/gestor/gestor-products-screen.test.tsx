// Libs
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// Types
import type { Product, ProductStatusPayload } from "@harness-monorepo/contracts"

// UI
import { ptBR as ui } from "@harness-monorepo/ui/locales/pt-BR"

// App
import { ptBR as web } from "@/locales/pt-BR"
import { GestorProductsScreen } from "./gestor-products-screen"

const productOf = (id: string, name: string, status: Product["status"] = "ACTIVE") => ({ id, name, status, priceCents: 700, images: [], soldOut: false, category: { id: "d", name: "Dindins", slug: "dindins" } }) as unknown as Product

let products: Product[]
let sent: ProductStatusPayload[]
let answer: () => Promise<Response> | Response

beforeEach(() => {
  products = [productOf("coco", "Dindin de coco"), productOf("pacoca", "Dindin de paçoca"), productOf("uva", "Dindin de uva", "DRAFT")]
  sent = []
  answer = () => Response.json({ changed: 1 })
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method !== "PUT") return Response.json({ products, total: products.length, page: 1, pageSize: 100 })
      const body = JSON.parse(String(init.body)) as ProductStatusPayload
      sent.push(body)
      const response = await answer()
      if (response.ok) products = products.map((product) => (body.ids.includes(product.id) ? { ...product, status: body.status } : product))
      return response
    }),
  )
})
afterEach(() => vi.unstubAllGlobals())

const draw = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <GestorProductsScreen slug="leia" locale="pt-BR" messages={ui} web={web} />
    </QueryClientProvider>,
  )
const switchOf = (name: string) => screen.getByRole("switch", { name: `${name} à venda` })

describe("the manager's products", () => {
  it("switches several in a row, each drawn at once, and leaves them as switched", async () => {
    const waiting: (() => void)[] = []
    answer = () => new Promise((resolve) => waiting.push(() => resolve(Response.json({ changed: 1 }))))
    draw()
    await screen.findByText("Dindin de coco")
    await userEvent.click(switchOf("Dindin de coco"))
    await userEvent.click(switchOf("Dindin de uva"))
    expect(switchOf("Dindin de coco")).not.toBeChecked()
    expect(switchOf("Dindin de uva")).toBeChecked()
    await waitFor(() => expect(waiting).toHaveLength(2))
    waiting.forEach((done) => done())
    expect(sent).toEqual([{ ids: ["coco"], status: "DRAFT" }, { ids: ["uva"], status: "ACTIVE" }])
    await waitFor(() => expect(products.map(({ status }) => status)).toEqual(["DRAFT", "ACTIVE", "ACTIVE"]))
    expect(switchOf("Dindin de coco")).not.toBeChecked()
    expect(switchOf("Dindin de uva")).toBeChecked()
  })

  it("puts back a switch the API refused, and says so", async () => {
    answer = () => Response.json({ errorCode: "PRODUCT_NOT_FOUND" }, { status: 404 })
    draw()
    await screen.findByText("Dindin de coco")
    await userEvent.click(switchOf("Dindin de coco"))
    expect(await screen.findByRole("alert")).not.toBeEmptyDOMElement()
    expect(switchOf("Dindin de coco")).toBeChecked()
  })

  it("finds by name without the accents, and shows only what is off", async () => {
    draw()
    await userEvent.type(await screen.findByRole("searchbox", { name: "Buscar produto" }), "PACOCA")
    expect(screen.getAllByRole("switch")).toHaveLength(1)
    expect(switchOf("Dindin de paçoca")).toBeChecked()
    await userEvent.clear(screen.getByRole("searchbox"))
    await userEvent.click(screen.getByRole("button", { name: "Desativados" }))
    expect(screen.getAllByRole("switch")).toHaveLength(1)
    expect(switchOf("Dindin de uva")).not.toBeChecked()
  })
})
