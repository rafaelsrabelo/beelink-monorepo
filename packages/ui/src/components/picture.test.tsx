// Libs
import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

// UI
import { PRODUCT_PLACEHOLDER_SRC } from "@harness-monorepo/ui/lib/product-image"
import { expectNoA11yViolations } from "../test/a11y"

// Block
import { StorefrontCategoryArt } from "../blocks/storefront/storefront-category-art"
import { StorefrontCheckoutBar } from "../blocks/storefront/storefront-checkout-bar"
import { StorefrontCover } from "../blocks/storefront/storefront-cover"

import { Picture } from "./picture"

const GONE = "https://res.cloudinary.com/demo/gone.png"

describe("Picture", () => {
  afterEach(() => vi.restoreAllMocks())

  it("is the picture, until its file fails", () => {
    render(<Picture src={GONE} alt="Bolsa" className="size-10" loading="lazy" />)
    expect(screen.getByAltText("Bolsa")).toHaveAttribute("src", GONE)

    fireEvent.error(screen.getByAltText("Bolsa"))

    expect(screen.getByAltText("Bolsa")).toHaveAttribute("src", PRODUCT_PLACEHOLDER_SRC)
    expect(screen.getByAltText("Bolsa")).toHaveClass("size-10")
  })

  it("hands its place to what the block gave, nothing included", () => {
    const { container, rerender } = render(<Picture src={GONE} alt="Loja" fallback={<b>Loja Amora</b>} />)
    fireEvent.error(screen.getByAltText("Loja"))
    expect(screen.getByText("Loja Amora")).toBeInTheDocument()

    rerender(<Picture src={GONE} alt="Loja" fallback={null} />)
    expect(container).toBeEmptyDOMElement()
  })

  it("tries again when the picture is another", () => {
    const { rerender } = render(<Picture src={GONE} alt="Bolsa" />)
    fireEvent.error(screen.getByAltText("Bolsa"))

    rerender(<Picture src="https://imagens.exemplo.com/nova.png" alt="Bolsa" />)

    expect(screen.getByAltText("Bolsa")).toHaveAttribute("src", "https://imagens.exemplo.com/nova.png")
  })

  // The server's HTML: the file failed before anything listened, and no event is coming.
  it("sees a picture that had already failed when it was attached", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true)
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(0)

    render(<Picture src={GONE} alt="Bolsa" />)

    expect(screen.getByAltText("Bolsa")).toHaveAttribute("src", PRODUCT_PLACEHOLDER_SRC)
  })

  it("has no accessibility violations in its fallback", async () => {
    const { container } = render(<Picture src={GONE} alt="Bolsa" />)
    fireEvent.error(screen.getByAltText("Bolsa"))

    await expectNoA11yViolations(container)
  })
})

/** What a shop window shows when the storage that held its pictures is gone. */
describe("the shop window without its files", () => {
  it("says the shop's name where its logo was", () => {
    render(<StorefrontCheckoutBar name="Lessari" logoUrl={GONE} homeHref="/lessari" cart={null} />)
    fireEvent.error(screen.getByAltText("Lessari"))
    expect(screen.queryByRole("img")).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Lessari" })).toHaveTextContent("Lessari")
  })

  it("writes the category's name where its artwork was", () => {
    render(<StorefrontCategoryArt name="Bolsas" imageUrl={GONE} href="/lessari/bolsas" />)
    fireEvent.error(screen.getByAltText("Bolsas"))
    expect(screen.getByRole("link", { name: "Bolsas" })).toHaveTextContent("Bolsas")
  })

  it("leaves nothing of a cover", () => {
    const { container } = render(<StorefrontCover banner={{ imageUrl: GONE }} />)
    fireEvent.error(container.querySelector("img")!)
    expect(container).toBeEmptyDOMElement()
  })
})
