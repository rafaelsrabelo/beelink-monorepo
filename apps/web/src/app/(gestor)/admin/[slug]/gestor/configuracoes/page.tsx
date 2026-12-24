// App
import { GestorSettingsScreen } from "@/components/gestor/gestor-settings-screen"
import { getMessages } from "@/lib/locale"

/** The manager's settings: all that decides how the shop takes its orders, without leaving the counter. */
export default async function GestorSettingsPage({ params }: PageProps<"/admin/[slug]/gestor/configuracoes">) {
  const { slug } = await params
  const { ui, web, locale } = await getMessages()

  return <GestorSettingsScreen slug={slug} locale={locale} messages={ui} web={web} />
}
