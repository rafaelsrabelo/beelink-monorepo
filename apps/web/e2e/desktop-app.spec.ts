// Libs
import { expect, test } from "@playwright/test"
import type { APIRequestContext, Page } from "@playwright/test"

// Support
import { linkFrom, newEmail, waitForMessage } from "./support/mailpit"

const PASSWORD = "uma-senha-bem-comprida"
const json = { "content-type": "application/json" }

/** A shopkeeper with a confirmed account and a shop, signed in to the panel on this page. */
async function shopkeeperOf(slug: string, page: Page, request: APIRequestContext): Promise<void> {
  const email = newEmail("app")

  await page.goto("/signup")
  await page.getByLabel("Nome").fill("Dona da Loja")
  await page.getByLabel("E-mail").fill(email)
  await page.getByLabel("Senha").fill(PASSWORD)
  await page.getByRole("button", { name: "Criar conta" }).click()
  await expect(page.getByText("Confira seu e-mail")).toBeVisible()

  await page.goto(linkFrom((await waitForMessage(request, email)).Text, "/verify-email"))
  await page.goto("/login")
  await page.getByLabel("E-mail").fill(email)
  await page.getByLabel("Senha").fill(PASSWORD)
  await page.getByRole("button", { name: "Entrar" }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  const shop = await page.request.post("/api/stores", { headers: json, data: { name: "Teste App", slug, type: "ECOMMERCE", socialNetworks: { whatsapp: "(11) 99999-8888" }, address: { city: "São Paulo", state: "sp", zipCode: "01310-930" } } })
  expect(shop.status()).toBe(201)
}

/**
 * The manager as the Windows app opens it: the bridge is there before the page's own scripts. The
 * opening dialog once stayed stuck over the whole screen there, and only there — with its animation
 * on, which the rest of the suite turns off.
 */
test.describe("the manager inside the Windows app", () => {
  test.use({ reducedMotion: "no-preference" })

  test("opens on the orders in the app, and on the opening tap in a browser", async ({ page, request }) => {
    const slug = `teste-app-${Date.now().toString(36)}`
    const dialog = page.getByRole("alertdialog")
    const products = page.getByRole("link", { name: "Produtos" }).first()
    await shopkeeperOf(slug, page, request)

    await test.step("a browser asks for the tap, and the tap opens the counter", async () => {
      await page.goto(`/admin/${slug}/gestor`)
      await dialog.getByRole("button").click()
      await expect(dialog).toHaveCount(0)
    })

    await test.step("the app asks for nothing, and what is on the screen can be pressed", async () => {
      await page.addInitScript(() => {
        window.beelinkDesktop = { version: "0.1.0", report: () => Promise.resolve() }
      })
      await page.goto(`/admin/${slug}/gestor`)
      await products.click()
      await expect(page).toHaveURL(new RegExp(`/admin/${slug}/gestor/produtos$`))
      await expect(page.locator("[data-slot=alert-dialog-overlay]")).toHaveCount(0)
    })
  })
})
