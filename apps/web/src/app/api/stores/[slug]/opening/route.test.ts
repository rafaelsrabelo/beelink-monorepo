// Libs
import { NextRequest } from "next/server"
import { afterEach, describe, expect, it, vi } from "vitest"

// App
import { GET } from "./route"
import { PUT as SCHEDULE } from "./schedule/route"
import { PUT as SWITCH } from "./switch/route"

const mocks = vi.hoisted(() => ({ revalidateStore: vi.fn() }))
vi.mock("@/lib/revalidate", () => ({ revalidateStore: mocks.revalidateStore }))

type Fetched = (url: string, init?: RequestInit) => Promise<Response>

const request = (init: { method?: string; body?: object; origin?: string } = {}) =>
  new NextRequest("http://localhost:3000/api/stores/loja/opening", {
    method: init.method ?? "GET",
    headers: { "content-type": "application/json", origin: init.origin ?? "http://localhost:3000", cookie: "bl_access=owner-access" },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  })
const shop = { params: Promise.resolve({ slug: "loja" }) }

afterEach(() => {
  vi.unstubAllGlobals()
  mocks.revalidateStore.mockReset()
})

describe("a shop's opening, for the panel", () => {
  it("reads it at the API as the owner, and drops nothing by reading", async () => {
    const fetched = vi.fn<Fetched>(async () => Response.json({ scheduled: false }))
    vi.stubGlobal("fetch", fetched)

    expect((await GET(request(), shop)).status).toBe(200)
    expect(String(fetched.mock.calls[0]?.[0])).toMatch(/\/stores\/loja\/opening$/)
    expect(new Headers(fetched.mock.calls[0]?.[1]?.headers).get("authorization")).toBe("Bearer owner-access")
    expect(mocks.revalidateStore).not.toHaveBeenCalled()
  })

  it.each([
    ["schedule", SCHEDULE, { scheduled: true, windows: [{ day: 1, opens: "08:00", closes: "18:00" }] }],
    ["switch", SWITCH, { to: "CLOSED", minutes: 30 }],
  ] as const)("saves the %s with the body as it came, and drops the shop's kept record", async (path, PUT, body) => {
    const fetched = vi.fn<Fetched>(async () => Response.json({}))
    vi.stubGlobal("fetch", fetched)

    expect((await PUT(request({ method: "PUT", body }), shop)).status).toBe(200)
    expect(String(fetched.mock.calls[0]?.[0])).toMatch(new RegExp(`/stores/loja/opening/${path}$`))
    expect(JSON.parse(String(fetched.mock.calls[0]?.[1]?.body))).toEqual(body)
    expect(mocks.revalidateStore).toHaveBeenCalledExactlyOnceWith("loja")
  })

  it("hands the API's refusal on, and keeps the cache", async () => {
    vi.stubGlobal("fetch", vi.fn<Fetched>(async () => Response.json({ errorCode: "OPENING_DURATION_REQUIRED" }, { status: 400 })))
    const response = await SWITCH(request({ method: "PUT", body: { to: "OPEN" } }), shop)
    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ errorCode: "OPENING_DURATION_REQUIRED" })
    expect(mocks.revalidateStore).not.toHaveBeenCalled()
  })

  it("refuses another site before asking the API", async () => {
    const fetched = vi.fn<Fetched>()
    vi.stubGlobal("fetch", fetched)
    const elsewhere = { origin: "https://outro.site" }
    expect((await GET(request(elsewhere), shop)).status).toBe(403)
    expect((await SCHEDULE(request({ method: "PUT", body: {}, ...elsewhere }), shop)).status).toBe(403)
    expect((await SWITCH(request({ method: "PUT", body: {}, ...elsewhere }), shop)).status).toBe(403)
    expect(fetched).not.toHaveBeenCalled()
  })
})
