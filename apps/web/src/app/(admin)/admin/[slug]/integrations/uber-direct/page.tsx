// App
import { UberDirectScreen } from "@/components/integrations/uber-direct-screen"
import { getMessages } from "@/lib/locale"

/** The shop's Uber Direct account: its keys, pasted here, and how to get them at Uber. */
export default async function UberDirectPage({ params }: PageProps<"/admin/[slug]/integrations/uber-direct">) {
  const [{ slug }, { ui }] = await Promise.all([params, getMessages()])

  return <UberDirectScreen slug={slug} messages={ui} />
}
