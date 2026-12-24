"use client"

// React
import { useEffect } from "react"

/**
 * Keeps the screen on while the manager is open — a counter left on a tablet must not go dark between
 * orders. A browser lets the lock go when the tab is hidden, so it is asked again on the way back, and
 * one that gives it only to a tap is asked again at the next.
 * A refusal — a battery saver, a browser without the API — leaves the screen to its own clock.
 */
export function useWakeLock(): void {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return
    let lock: WakeLockSentinel | null = null
    let done = false

    const request = async () => {
      try {
        const granted = await navigator.wakeLock.request("screen")
        if (done) void granted.release()
        else lock = granted
      } catch {
        lock = null
      }
    }
    const onVisible = () => {
      if (document.visibilityState === "visible") void request()
    }

    const onTap = () => {
      if (!lock || lock.released) void request()
    }

    void request()
    window.addEventListener("pointerup", onTap)
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      done = true
      window.removeEventListener("pointerup", onTap)
      document.removeEventListener("visibilitychange", onVisible)
      void lock?.release()
    }
  }, [])
}
