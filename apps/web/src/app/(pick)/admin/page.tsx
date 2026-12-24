// Next
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"

// App
import { StoreListScreen } from "@/components/store/store-list-screen"
import { isDesktopAgent } from "@/lib/desktop-app"
import { getMessages } from "@/lib/locale"
import { callApi } from "@/lib/api"
import { ACCESS_COOKIE } from "@/lib/session-cookies"
import { requireUser } from "@/lib/session"
import { format } from "@/locales"

/**
 * Which shop you are about to work in.
 *
 * It is a doorway and not a room. There is no state in this panel where a shopkeeper is "in their
 * account, over all their shops": they sign in, pick a shop, and every screen from then on belongs
 * to that shop — which is why this page has no sidebar and why nothing links back to it except the
 * switcher's own "change shop".
 *
 * It walks through on its own whenever the choice is not a real one. Nobody wants to click past a
 * list of one, and a shopkeeper with one shop would meet this page on every single sign-in.
 */
async function shopsOf(accessToken: string) {
  const response = await callApi({ path: "/stores/mine", method: "GET", accessToken })

  if (!response.ok) return []

  return (await response.json()) as { slug: string; name: string }[]
}

export default async function WorkspacePickPage() {
  const user = await requireUser()
  const jar = await cookies()
  const accessToken = jar.get(ACCESS_COOKIE)?.value ?? ""

  const shops = await shopsOf(accessToken)

  // Nothing to choose between yet. Back to Início, which is where a shopkeeper with no shop is
  // told what is missing and offered the way to fix it — rather than being dropped on the bare
  // form, which is what this did and what made signing up feel like landing mid-task.
  if (!shops.length) redirect("/dashboard")

  /*
    One shop is not a choice, so that one walks through. Anything more stops here.

    It used to remember the last shop in a cookie and walk through that too, and that was me
    over-thinking it: the shop owner asked to CHOOSE on signing in, and a door that opens itself
    because of what you did yesterday is not a door you chose to walk through. The remembering is
    gone rather than switched off — a cookie nothing reads is a thing to explain later.
  */
  // The Windows app is the order manager and nothing else, so its door leads there.
  const toGestor = isDesktopAgent((await headers()).get("user-agent"))
  if (shops.length === 1) redirect(toGestor ? `/admin/${shops[0].slug}/gestor` : `/admin/${shops[0].slug}`)

  const { ui, web } = await getMessages()

  return (
    <section className="bg-card w-full max-w-xl rounded-2xl border p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{format(web.dashboard.welcome, { name: user.name })}</h1>
        <p className="text-muted-foreground text-sm">{web.stores.list.description}</p>
      </div>
      <StoreListScreen toGestor={toGestor} ui={ui} web={web} />
    </section>
  )
}
