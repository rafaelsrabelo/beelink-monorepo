/* ── opening: when a shop takes orders (plan 2026-12-24--horario-e-gestor) ── */

/** 0 is Sunday, 6 is Saturday, as `Date.getUTCDay` counts them. */
export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * One stretch a shop is open, on its own clock (Brasília). A day may have several, and two that meet
 * are one. `closes` at or before `opens` is the next day's: 18:00 to 02:00 — and 00:00 to 00:00, the
 * one pair allowed to be equal, is the whole day.
 */
export interface OpeningWindow {
  /** The day it opens. */
  day: WeekDay;
  /** "HH:MM", 00:00 to 23:59. */
  opens: string;
  closes: string;
}

/** Whether the shop takes orders now, as worked out at the instant of the answer, and when that next changes by the clock. */
export interface PublicOpening {
  open: boolean;
  /** ISO-8601. Null while open, and on a shop closed until its owner opens it. */
  opensAt: string | null;
  /** ISO-8601. Null while closed, and on a shop open with no end in sight. */
  closesAt: string | null;
}

/** The owner's switch over the schedule. */
export type OpeningOverride = "OPEN" | "CLOSED";

/** A shop's opening as its owner reads it. One that never saved any is always open. */
export interface StoreOpening {
  /** Whether the shop follows `windows`; off, it is open until closed by hand. */
  scheduled: boolean;
  /** By day, then by hour. Kept while `scheduled` is off. */
  windows: OpeningWindow[];
  /** The switch while it is in force; null while the schedule alone decides. */
  override: OpeningOverride | null;
  now: PublicOpening;
}

/** The schedule, saved whole. It leaves the switch as it is. */
export interface OpeningSchedulePayload {
  scheduled: boolean;
  windows: OpeningWindow[];
}

/**
 * Opening or closing by hand.
 *
 * `OPEN` inside the schedule — or with none — only takes the switch away, and `minutes` is not read;
 * outside it, `minutes` is required, so no shop is left open overnight by mistake.
 *
 * `CLOSED` lasts `minutes`; without them, until the schedule next opens — or, with
 * `untilReopened`, and on a shop with no schedule, until its owner opens it.
 */
export interface OpeningSwitchPayload {
  to: OpeningOverride;
  /** 1 to 1440. */
  minutes?: number;
  untilReopened?: boolean;
}

export type OpeningErrorCode =
  /** 400: an hour that is none, a window with no length, or a schedule switched on with no window. */
  | "OPENING_INVALID"
  /** 400: opening outside the schedule without saying for how long. */
  | "OPENING_DURATION_REQUIRED";

/**
 * On the shop's public read: the instant its `opening` stops holding by the clock alone. Whoever keeps
 * the answer asks again once it has passed, as with `PricesChangeAtHeader`.
 */
export type OpeningChangesAtHeader = "x-opening-changes-at";
