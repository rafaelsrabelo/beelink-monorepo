// Libs
import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

// Block
import { expectNoA11yViolations } from "../../test/a11y"
import { products } from "./order-form.fixtures"
import { OrderProductList, type OrderProductMore } from "./order-product-list"

const money = (cents: number) => `R$ ${cents / 100}`

/** jsdom lays nothing out: the box says it is this tall, over content that is that tall. */
function sized(client: number, scroll: number) {
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(client)
  vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(scroll)
}

function draw(more: OrderProductMore | null, place: { current: number } | null = null) {
  const { container } = render(<OrderProductList products={products} onChoose={() => undefined} inOrder={{ [products[0]!.id]: 2 }} more={more} place={place} money={money} />)
  return { container, box: container.firstElementChild as HTMLElement }
}

it("reads on as the scroll nears the end, and not before", async () => {
  sized(400, 2000)
  const onMore = vi.fn()
  const { container, box } = draw({ onMore, loading: false, failed: false })
  expect(onMore).not.toHaveBeenCalled()
  fireEvent.scroll(box, { target: { scrollTop: 1500 } })
  expect(onMore).toHaveBeenCalledOnce()
  expect(screen.getByRole("button", { name: `Escolher ${products[0]!.name}` })).toHaveAccessibleDescription("2 no pedido")
  await expectNoA11yViolations(container)
})

it("reads on by itself while the products do not fill the box", () => {
  sized(400, 300)
  const onMore = vi.fn()
  draw({ onMore, loading: false, failed: false })
  expect(onMore).toHaveBeenCalledOnce()
})

it("waits for the button after a read that failed", async () => {
  sized(400, 300)
  const onMore = vi.fn()
  draw({ onMore, loading: false, failed: true })
  expect(onMore).not.toHaveBeenCalled()
  await userEvent.click(screen.getByRole("button", { name: "Ver mais produtos" }))
  expect(onMore).toHaveBeenCalledOnce()
})

it("comes back to where it was scrolled", () => {
  sized(400, 2000)
  const place = { current: 700 }
  const { box } = draw(null, place)
  expect(box.scrollTop).toBe(700)
  fireEvent.scroll(box, { target: { scrollTop: 900 } })
  expect(place.current).toBe(900)
})
