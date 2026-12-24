// Next
import { NextResponse } from "next/server"

// App
import { DESKTOP_LATEST_URL } from "@/lib/desktop-release"

/** Asked by every installed app: which version is out, and its signature. This address is built into them and stays. */
export function GET(): NextResponse {
  return NextResponse.redirect(DESKTOP_LATEST_URL, 302)
}
