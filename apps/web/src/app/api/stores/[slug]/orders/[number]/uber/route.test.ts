// Libs
import { NextRequest } from "next/server"
import { afterEach, describe, expect, it, vi } from "vitest"

// App
import { DELETE as DISCONNECT, POST as CONNECT } from "../../../integrations/uber-direct/route"
import { POST as QUOTE } from "./quote/route"
import { DELETE, GET, POST } from "./route"

type Fetched = (url: string, init?: RequestInit) => Promise<Response>

const order = { params: Promise.resolve({ slug: "leia", number: "7" }) }
const request = (method: string, body?: object, origin = "http://localhost:3000") =>
  new NextRequest("http://localhost:3000/api/stores/leia/orders/7/uber", { method, headers: { "content-type": "application/json", origin, cookie: "bl_access=owner-access" }, ...(body ? { body: JSON.stringify(body) } : {}) })

afterEach(() => vi.unstubAllGlobals())

describe("an order's Uber courier, for the manager", () => {
  it("reads, quotes, calls and calls off at the API, as the owner", async () => {
    const fetched = vi.fn<Fetched>(async () => Response.json({ delivery: null }))
    vi.stubGlobal("fetch", fetched)

    await GET(request("GET"), order)
    await QUOTE(request("POST", {}), order)
    await POST(request("POST", { quoteId: "q1" }), order)
    await DELETE(request("DELETE"), order)

    expect(fetched.mock.calls.map(([url, init]) => [String(url).replace(/^.*\/api/, ""), init?.method])).toEqual([
      ["/stores/leia/orders/7/uber", "GET"],
      ["/stores/leia/orders/7/uber/quote", "POST"],
      ["/stores/leia/orders/7/uber", "POST"],
      ["/stores/leia/orders/7/uber", "DELETE"],
    ])
    expect(JSON.parse(String(fetched.mock.calls[2]![1]!.body))).toEqual({ quoteId: "q1" })
  })

  it("asks nothing for another site: a call spends the shop's money, and a connection takes its keys", async () => {
    const fetched = vi.fn<Fetched>()
    vi.stubGlobal("fetch", fetched)

    const shop = { params: Promise.resolve({ slug: "leia" }) }
    const answers = [await POST(request("POST", { quoteId: "q1" }, "https://evil.test"), order), await DELETE(request("DELETE", undefined, "https://evil.test"), order), await CONNECT(request("POST", {}, "https://evil.test"), shop), await DISCONNECT(request("DELETE", undefined, "https://evil.test"), shop)]

    expect(answers.map(({ status }) => status)).toEqual([403, 403, 403, 403])
    expect(fetched).not.toHaveBeenCalled()
  })
})
