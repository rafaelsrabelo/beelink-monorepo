// Next
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// App
import { forwardSignedIn, readJsonBody, refuseCrossOrigin } from "@/lib/bff"

type Context = RouteContext<"/api/stores/[slug]/orders/[number]/uber">

const pathOf = (slug: string, number: string) => `/stores/${encodeURIComponent(slug)}/orders/${encodeURIComponent(number)}/uber`

/** The order's Uber courier, and what keeps one from being called. */
export async function GET(request: NextRequest, context: Context): Promise<NextResponse> {
  const refused = refuseCrossOrigin(request)
  if (refused) return refused

  const { slug, number } = await context.params
  const { status, payload } = await forwardSignedIn(request, { path: pathOf(slug, number), method: "GET" })
  return NextResponse.json(payload, { status })
}

/** Calls a courier at the price of the quote in the body, which goes as it came. */
export async function POST(request: NextRequest, context: Context): Promise<NextResponse> {
  const refused = refuseCrossOrigin(request)
  if (refused) return refused

  const { slug, number } = await context.params
  const { status, payload } = await forwardSignedIn(request, { path: pathOf(slug, number), method: "POST", body: (await readJsonBody(request)) ?? {} })
  return NextResponse.json(payload, { status })
}

/** Calls the courier off, while Uber allows it. */
export async function DELETE(request: NextRequest, context: Context): Promise<NextResponse> {
  const refused = refuseCrossOrigin(request)
  if (refused) return refused

  const { slug, number } = await context.params
  const { status, payload } = await forwardSignedIn(request, { path: pathOf(slug, number), method: "DELETE" })
  return NextResponse.json(payload, { status })
}
