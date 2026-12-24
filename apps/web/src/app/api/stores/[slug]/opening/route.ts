// Next
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// App
import { forwardSignedIn, refuseCrossOrigin } from "@/lib/bff"

/** When the shop takes orders, as its owner reads it: its hours, its switch and how it stands now. */
export async function GET(request: NextRequest, context: RouteContext<"/api/stores/[slug]/opening">): Promise<NextResponse> {
  const refused = refuseCrossOrigin(request)
  if (refused) return refused

  const { slug } = await context.params
  const { status, payload } = await forwardSignedIn(request, { path: `/stores/${slug}/opening`, method: "GET" })
  return NextResponse.json(payload, { status })
}
