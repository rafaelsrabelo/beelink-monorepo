// Types
import type { OpeningOverride, PublicOpening } from '@harness-monorepo/contracts';

/** A window as the database keeps it: minutes of the shop's own day. */
export interface OpeningWindowMinutes {
  day: number;
  opensMinute: number;
  closesMinute: number;
}

/** What decides whether a shop is open: its schedule, and its owner's switch over it. */
export interface OpeningRules {
  scheduled: boolean;
  override: OpeningOverride | null;
  overrideUntil: Date | null;
  windows: readonly OpeningWindowMinutes[];
}

interface Span {
  from: number;
  /** Infinity on a week with no closed minute. */
  to: number;
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** The shops' clock is Brasília's, which has no summer time: the offset the rest of the API reads a day with. */
const SHOP_OFFSET_MS = 3 * 60 * MINUTE;
/** Past a whole week, so the next opening of a shop that opens once a week is always among them. */
const DAYS_AHEAD = 8;

/**
 * The stretches the schedule opens around an instant, oldest first, with the ones that meet joined:
 * 18:00–00:00 and the next day's 00:00–02:00 close once, at 02:00.
 */
function spansAround(windows: readonly OpeningWindowMinutes[], at: number): Span[] {
  const today = Math.floor((at - SHOP_OFFSET_MS) / DAY);
  const spans: Span[] = [];
  // From yesterday: a window that opened last night may still be open.
  for (let day = today - 1; day <= today + DAYS_AHEAD; day += 1) {
    const midnight = day * DAY + SHOP_OFFSET_MS;
    const weekDay = new Date(day * DAY).getUTCDay();
    for (const window of windows) {
      if (window.day !== weekDay) continue;
      const closes = window.closesMinute <= window.opensMinute ? window.closesMinute * MINUTE + DAY : window.closesMinute * MINUTE;
      spans.push({ from: midnight + window.opensMinute * MINUTE, to: midnight + closes });
    }
  }
  spans.sort((a, b) => a.from - b.from);

  const joined: Span[] = [];
  for (const span of spans) {
    const last = joined.at(-1);
    if (last && span.from <= last.to) last.to = Math.max(last.to, span.to);
    else joined.push({ ...span });
  }
  // Still open a week from now: no minute of the week is closed.
  return joined.map((span) => (span.to - Math.max(span.from, at) >= 7 * DAY ? { ...span, to: Infinity } : span));
}

const isoOf = (instant: number) => (Number.isFinite(instant) ? new Date(instant).toISOString() : null);

/** What the schedule alone says at an instant; a shop that follows none is open. */
function scheduleAt(rules: OpeningRules, at: number): PublicOpening {
  if (!rules.scheduled) return { open: true, opensAt: null, closesAt: null };
  const spans = spansAround(rules.windows, at);
  const current = spans.find((span) => span.from <= at && at < span.to);
  if (current) return { open: true, opensAt: null, closesAt: isoOf(current.to) };
  return { open: false, opensAt: isoOf(spans.find((span) => span.from > at)?.from ?? Infinity), closesAt: null };
}

/** The switch while it counts: one past its end is as if it were never turned. */
export function overrideInForce(rules: OpeningRules, now: Date): OpeningOverride | null {
  return rules.override && (!rules.overrideUntil || rules.overrideUntil > now) ? rules.override : null;
}

/** Whether the shop takes orders at an instant, and when that next changes by the clock. */
export function openingAt(rules: OpeningRules | null, now: Date): PublicOpening {
  if (!rules) return { open: true, opensAt: null, closesAt: null };
  const override = overrideInForce(rules, now);
  if (!override) return scheduleAt(rules, now.getTime());

  if (!rules.overrideUntil) return { open: false, opensAt: null, closesAt: null };
  const until = rules.overrideUntil.toISOString();
  const after = scheduleAt(rules, rules.overrideUntil.getTime());
  if (override === 'CLOSED') return { open: false, opensAt: after.open ? until : after.opensAt, closesAt: null };
  return { open: true, opensAt: null, closesAt: after.open ? after.closesAt : until };
}

/**
 * Until when a shop closed by hand stays so to follow its schedule again at its next opening: the end
 * of the stretch it is in. Null where the schedule names none — the shop then waits for its owner.
 */
export function untilNextOpening(rules: OpeningRules, now: Date): Date | null {
  const { closesAt } = scheduleAt(rules, now.getTime());
  return closesAt ? new Date(closesAt) : null;
}

/** Whether the schedule, with no switch, has the shop open. */
export function scheduledOpen(rules: OpeningRules, now: Date): boolean {
  return scheduleAt(rules, now.getTime()).open;
}
