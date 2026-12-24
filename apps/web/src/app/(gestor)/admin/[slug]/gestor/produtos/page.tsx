// App
import { GestorProductsScreen } from "@/components/gestor/gestor-products-screen"
import { getMessages } from "@/lib/locale"

/** The manager's products, switched on and off from the counter. */
export default async function GestorProductsPage({ params }: PageProps<"/admin/[slug]/gestor/produtos">) {
  const { slug } = await params
  const { ui, web, locale } = await getMessages()

  return <GestorProductsScreen slug={slug} locale={locale} messages={ui} web={web} />
}
