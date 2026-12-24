"use client"

// React
import { useCallback, useEffect, useState, useSyncExternalStore } from "react"

// App
import { createGestorBell } from "@/lib/gestor-bell"

/** How often the bell rings again while an order waits. */
export const RING_EVERY_MS = 3_000

/** How long a browser that lets the page play takes to say so, at most: a warning before it would flash on every load. */
export const SETTLE_MS = 1_000

/** The gestures a browser counts as the person's leave to play. A finger going down is none of them, its lift is. */
const GESTURES = ["pointerup", "click", "keydown"] as const

/**
 * Rings while `ringing`, every few seconds, until it is not — an order accepted or refused, the
 * sound turned off. The bell turns itself on: at once where the browser allows it, and otherwise at
 * the first tap or key anywhere on the page. `held` says it is still waiting for one.
 */
export function useGestorBell(ringing: boolean): { held: boolean; test: () => void } {
  const [bell] = useState(createGestorBell)
  const audible = useSyncExternalStore(bell.watch, bell.audible, () => false)
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    // A browser that says no may refuse outright; the next gesture asks again.
    const unlock = () => {
      if (!bell.audible()) bell.unlock().catch(() => undefined)
    }
    unlock()
    const timer = window.setTimeout(() => setSettled(true), SETTLE_MS)
    for (const gesture of GESTURES) window.addEventListener(gesture, unlock, true)
    return () => {
      window.clearTimeout(timer)
      for (const gesture of GESTURES) window.removeEventListener(gesture, unlock, true)
    }
  }, [bell])

  useEffect(() => {
    if (!ringing || !audible) return
    bell.ring()
    const timer = window.setInterval(bell.ring, RING_EVERY_MS)
    return () => window.clearInterval(timer)
  }, [ringing, audible, bell])

  return {
    held: settled && !audible,
    test: useCallback(() => void bell.unlock().then(bell.ring, () => undefined), [bell]),
  }
}
