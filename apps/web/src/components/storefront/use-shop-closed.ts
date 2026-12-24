"use client"

// React
import { useEffect, useState } from "react"

// Types
import type { ShopClosed } from "@/lib/shop-closed"

/** What a closed shop says, until the instant it opens: a page left open through it sells again by itself. */
export function useShopClosed(closed: ShopClosed | null): string | null {
  const [openedAt, setOpenedAt] = useState<string | null>(null)
  const opensAt = closed?.opensAt ?? null

  useEffect(() => {
    if (!opensAt) return
    const timer = window.setTimeout(() => setOpenedAt(opensAt), Math.max(0, Date.parse(opensAt) - Date.now()))
    return () => window.clearTimeout(timer)
  }, [opensAt])

  return closed && (opensAt === null || openedAt !== opensAt) ? closed.sentence : null
}
