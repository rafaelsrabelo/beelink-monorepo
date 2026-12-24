"use client"

// UI
import { StorefrontClosedStrip } from "@harness-monorepo/ui/blocks/storefront/storefront-closed-strip"
import type { UiMessages } from "@harness-monorepo/ui/locales/messages"

// App
import type { ShopClosed } from "@/lib/shop-closed"
import { useShopClosed } from "./use-shop-closed"

export interface StorefrontClosedStripLiveProps {
  closed: ShopClosed
  messages: UiMessages
}

/** The closed shop's strip, gone the moment it opens. */
export function StorefrontClosedStripLive({ closed, messages }: StorefrontClosedStripLiveProps) {
  const sentence = useShopClosed(closed)
  return sentence ? <StorefrontClosedStrip sentence={sentence} messages={messages} /> : null
}
