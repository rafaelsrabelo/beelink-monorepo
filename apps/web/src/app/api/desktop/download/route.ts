// Next
import { NextResponse } from "next/server"

// App
import { DESKTOP_INSTALLER_URL } from "@/lib/desktop-release"

/** The Windows app's installer. Public: it holds nothing of a shop's, and asks for a sign-in once open. */
export function GET(): NextResponse {
  return NextResponse.redirect(DESKTOP_INSTALLER_URL, 302)
}
