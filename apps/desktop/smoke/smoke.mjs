/**
 * Opens the built app on Windows against a stand-in for the site, and checks what only a real window
 * can show: that the site may call the bridge, that sound needs no tap, that a closed window goes on
 * working, and that the next opening goes to the same shop.
 *
 * The app has to be built for the stand-in: BEELINK_ORIGIN=http://localhost:4173 cargo build
 */
import { execFileSync, spawn } from "node:child_process"
import { createServer } from "node:http"
import { setTimeout as sleep } from "node:timers/promises"

const EXE = process.argv[2]
/** Past five minutes hidden, a browser left to itself lets a page's timers run once a minute. */
const HIDDEN_MS = Number(process.env.SMOKE_HIDDEN_SECONDS ?? 20) * 1000
const SHOP = "loja-de-teste"

const PAGE = `<!doctype html><meta charset="utf-8"><title>Loja de teste</title><h1>Gestor de teste</h1><script>
  const say = (what) => fetch("/say", { method: "POST", body: JSON.stringify(what) })
  const audio = new AudioContext()
  setTimeout(async () => {
    const bridge = window.beelinkDesktop
    const fresh = [{ number: 7, title: "Novo pedido #7", text: "Maria & João", accept: "Aceitar", open: "Abrir o gestor" }]
    const report = await bridge.report({ shop: "${SHOP}", waiting: 2, fresh }).then(() => "ok", String)
    const other = await window.__TAURI_INTERNALS__.invoke("plugin:autostart|disable").then(() => "allowed", () => "refused")
    say({ version: bridge.version, report, other, sound: audio.state, agent: navigator.userAgent })
    setInterval(() => say({ beat: true }), 3000)
  }, 1500)
</script>`

const said = []
const beats = []
const asked = []
const site = createServer((request, response) => {
  if (request.url === "/say") {
    let body = ""
    request.on("data", (chunk) => (body += chunk))
    request.on("end", () => {
      const what = JSON.parse(body)
      if (what.beat) beats.push(Date.now())
      else said.push(what)
      response.end()
    })
    return
  }
  if (request.url !== "/favicon.ico") asked.push(request.url)
  response.setHeader("content-type", "text/html")
  response.end(PAGE)
}).listen(4173)

const powershell = (script) => execFileSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" }).trim()

/** The app's own window, by its title: the process has others that nobody sees. `close` is what the X sends. */
const TITLE = "Gestor bee-link"
const NATIVE = `Add-Type -Namespace Smoke -Name Native -MemberDefinition '[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(IntPtr c, string t); [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);'; $h = [Smoke.Native]::FindWindow([IntPtr]::Zero, '${TITLE}');`
const isVisible = () => powershell(`${NATIVE} [Smoke.Native]::IsWindowVisible($h)`) === "True"
const close = () => powershell(`${NATIVE} [Smoke.Native]::PostMessage($h, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero)`)

async function until(what, holds) {
  for (let waited = 0; waited < 60_000; waited += 250) {
    if (holds()) return
    await sleep(250)
  }
  throw new Error(`never happened: ${what}; asked ${asked}; said ${JSON.stringify(said)}`)
}

function check(what, holds) {
  if (!holds) throw new Error(`not so: ${what}; said ${JSON.stringify(said)}`)
  console.log(`ok  ${what}`)
}

let app
let ended = false
const open = () => {
  ended = false
  app = spawn(EXE, { stdio: "inherit" })
  app.on("exit", () => (ended = true))
}

try {
  open()
  await until("the page answers", () => said.length === 1)
  const [first] = said
  check("the first opening goes to the doorway", asked[0] === "/admin")
  check("the site may report its orders", first.report === "ok")
  check("the site may ask for nothing else", first.other === "refused")
  check("sound needs no tap", first.sound === "running")
  check("the site can tell the app by its agent", first.agent.includes("BeelinkGestor/"))

  await until("the bell's clock runs", () => beats.length > 0)
  if (process.env.SMOKE_SCREENSHOT) {
    powershell(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${process.env.SMOKE_SCREENSHOT}')`)
  }

  check("the window is on the screen", isVisible())
  close()
  await sleep(2000)
  check("a closed window is hidden", !isVisible())
  const closedAt = Date.now()
  await sleep(HIDDEN_MS)
  const heard = beats.filter((at) => at > closedAt)
  const gaps = heard.slice(1).map((at, index) => at - heard[index])
  check(`the app goes on, hidden for ${HIDDEN_MS / 1000}s`, !ended)
  check(`its clock keeps its pace: the longest gap was ${Math.max(...gaps)}ms`, heard.length > 2 && Math.max(...gaps) < 6000)

  app.kill()
  await until("the app ends", () => ended)
  open()
  await until("the next opening goes to the last shop", () => asked.at(-1) === `/admin/${SHOP}/gestor`)
  console.log("ok  the next opening goes to the last shop")
} finally {
  app?.kill()
  site.close()
  site.closeAllConnections()
}
