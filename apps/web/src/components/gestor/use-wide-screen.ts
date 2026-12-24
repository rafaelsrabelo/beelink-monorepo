"use client"

// React
import { useSyncExternalStore } from "react"

/** Tailwind's `lg`: from here the board has room for an opened order beside it. */
const WIDE = "(min-width: 64rem)"

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

/** Whether the opened order stands beside the board. A choice of markup, not of style: over the board it is a dialog, beside it it is not. */
export function useWideScreen(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches, () => false)
}
