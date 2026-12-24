// Next
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// App
import { forwardSignedIn, refuseCrossOrigin } from "@/lib/bff"

/** What an Uber courier costs the shop now, for this order. Nobody is called. */
export async function POST(request: NextRequest, context: RouteContext<"/api/stores/[slug]/orders/[number]/uber/quote">): Promise<NextResponse> {
  const refused = refuseCrossOrigin(request)
  if (refused) return refused

  const { slug, number } = await context.params
  const { status, payload } = await forwardSignedIn(request, { path: `/stores/${encodeURIComponent(slug)}/orders/${encodeURIComponent(number)}/uber/quote`, method: "POST", body: {} })
  return NextResponse.json(payload, { status })
}
