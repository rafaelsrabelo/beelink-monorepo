"use client"

// React
import { useCallback, useState, type ComponentProps, type ReactNode } from "react"

// UI
import { PRODUCT_PLACEHOLDER_SRC } from "@harness-monorepo/ui/lib/product-image"

export interface PictureProps extends Omit<ComponentProps<"img">, "src" | "ref" | "onError"> {
  src: string
  /**
   * What stands in the picture's place when its file does not load: what the block draws for a shop
   * that gave none. Left out, bee-link's own picture, in the same frame and with the same `alt`.
   */
  fallback?: ReactNode
}

/**
 * A picture someone uploaded, whose file may be gone: the address is the database's, and the storage
 * that answers it is another's. An `<img>` in every way until the browser says the file did not load.
 *
 * Told two ways, because one misses: the shop window's HTML arrives drawn, so a picture may fail
 * before this component is listening, and its error event is never heard — a picture already settled
 * with no width, as it is attached, is that one.
 */
export function Picture({ src, fallback, alt, ...props }: PictureProps) {
  // The address and not a flag: a picture changed for another is tried again.
  const [failed, setFailed] = useState<string | null>(null)
  const settled = useCallback(
    (node: HTMLImageElement | null) => {
      if (node?.complete && node.naturalWidth === 0 && node.getAttribute("src") === src) setFailed(src)
    },
    [src],
  )

  if (failed !== src) return <img {...props} ref={settled} src={src} alt={alt} onError={() => setFailed(src)} />
  return fallback === undefined ? <img {...props} src={PRODUCT_PLACEHOLDER_SRC} alt={alt} /> : fallback
}
