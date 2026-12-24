// Libs
import { create } from "zustand"

export interface GestorState {
  soundOn: boolean
  setSound: (on: boolean) => void
}

/**
 * The manager's bell, on or off (plan 2026-11-10--modo-gestor). In memory on purpose: a bell turned
 * off for an hour and forgotten would lose the next day's orders, so a page opened again rings.
 */
export const useGestor = create<GestorState>()((set) => ({
  soundOn: true,
  setSound: (on) => set({ soundOn: on }),
}))
