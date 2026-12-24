// Libs
import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// App
import { RING_EVERY_MS, SETTLE_MS, useGestorBell } from "./use-gestor-bell"
import { useWakeLock } from "./use-wake-lock"

/** The browser's side: `allowed` is whether it plays without a tap, and a gesture always gets its leave. */
const browser = vi.hoisted(() => {
  const state = { allowed: true, playing: false, tapped: false, changed: () => undefined as void }
  const bell = {
    ring: vi.fn(),
    audible: () => state.playing,
    watch: (onChange: () => void) => {
      state.changed = onChange
      return () => undefined
    },
    unlock: vi.fn(async () => {
      if (!state.allowed && !state.tapped) return new Promise<void>(() => undefined)
      state.playing = true
      state.changed()
    }),
  }
  return { state, bell }
})
const { bell, state } = browser
vi.mock("@/lib/gestor-bell", () => ({ createGestorBell: () => browser.bell }))

beforeEach(() => {
  vi.useFakeTimers()
  Object.assign(state, { allowed: true, playing: false, tapped: false })
})
afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

const drawn = (ringing: boolean) => renderHook((props) => useGestorBell(props.ringing), { initialProps: { ringing } })

describe("the manager's bell", () => {
  it("turns itself on, rings again on its clock while an order waits, and stops when none does", async () => {
    const { result, rerender } = drawn(true)
    await act(async () => undefined)
    expect(bell.ring).toHaveBeenCalledTimes(1)
    act(() => void vi.advanceTimersByTime(RING_EVERY_MS * 2))
    expect(bell.ring).toHaveBeenCalledTimes(3)
    expect(result.current.held).toBe(false)

    rerender({ ringing: false })
    act(() => void vi.advanceTimersByTime(RING_EVERY_MS * 3))
    expect(bell.ring).toHaveBeenCalledTimes(3)
  })

  it("says the browser holds it, and rings at once on a tap anywhere", async () => {
    state.allowed = false
    const { result } = drawn(true)
    await act(async () => undefined)
    expect(result.current.held).toBe(false)
    act(() => void vi.advanceTimersByTime(SETTLE_MS))
    expect(result.current.held).toBe(true)
    expect(bell.ring).not.toHaveBeenCalled()

    state.tapped = true
    await act(async () => void document.body.dispatchEvent(new Event("pointerup", { bubbles: true })))
    expect(result.current.held).toBe(false)
    expect(bell.ring).toHaveBeenCalledTimes(1)
  })

  it("says it again when the sound is taken back, as a call does on a phone", async () => {
    const { result } = drawn(false)
    await act(async () => void vi.advanceTimersByTime(SETTLE_MS))
    expect(result.current.held).toBe(false)
    act(() => {
      state.playing = false
      state.changed()
    })
    expect(result.current.held).toBe(true)
  })

  it("stays silent with nothing waiting, and plays once to be tested", async () => {
    const { result } = drawn(false)
    await act(async () => undefined)
    expect(bell.ring).not.toHaveBeenCalled()
    await act(async () => result.current.test())
    expect(bell.ring).toHaveBeenCalledTimes(1)
  })
})

describe("the screen kept on", () => {
  it("asks for the lock while open, again on the way back to the tab, and lets it go", async () => {
    const release = vi.fn(() => Promise.resolve())
    const request = vi.fn(() => Promise.resolve({ release }))
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true })

    const { unmount } = renderHook(() => useWakeLock())
    await act(async () => undefined)
    expect(request).toHaveBeenCalledWith("screen")

    await act(async () => void document.dispatchEvent(new Event("visibilitychange")))
    expect(request).toHaveBeenCalledTimes(2)

    unmount()
    expect(release).toHaveBeenCalled()
    Reflect.deleteProperty(navigator, "wakeLock")
  })

  it("asks again at the next tap when it was refused", async () => {
    const request = vi.fn(() => Promise.reject(new Error("NotAllowedError")))
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true })
    const { unmount } = renderHook(() => useWakeLock())
    await act(async () => undefined)
    await act(async () => void window.dispatchEvent(new Event("pointerup")))
    expect(request).toHaveBeenCalledTimes(2)
    unmount()
    Reflect.deleteProperty(navigator, "wakeLock")
  })
})
