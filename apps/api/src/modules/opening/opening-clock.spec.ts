// Libs
import { describe, expect, it } from 'vitest';

// App
import { openingAt, type OpeningRules } from './opening-clock.js';
import { switchOf } from './opening-switch.js';

/** 24/12/2026 is a Thursday; every hour here is Brasília's. */
const at = (day: number, time: string) => new Date(`2026-12-${day}T${time}:00-03:00`);
const iso = (day: number, time: string) => at(day, time).toISOString();
const minute = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const window = (day: number, opens: string, closes: string) => ({ day, opensMinute: minute(opens), closesMinute: minute(closes) });
const rules = (windows: OpeningRules['windows'], patch: Partial<OpeningRules> = {}): OpeningRules => ({ scheduled: true, override: null, overrideUntil: null, windows, ...patch });

const THURSDAY = 4;
const evening = [window(THURSDAY, '14:00', '22:00')];
const open = (closesAt: string | null) => ({ open: true, opensAt: null, closesAt });
const closed = (opensAt: string | null) => ({ open: false, opensAt, closesAt: null });

describe('the schedule', () => {
  it('leaves a shop that never touched it, or follows none, always open', () => {
    expect(openingAt(null, at(24, '03:00'))).toEqual(open(null));
    expect(openingAt(rules(evening, { scheduled: false }), at(24, '03:00'))).toEqual(open(null));
  });

  it('opens at the first minute and closes at the last', () => {
    expect(openingAt(rules(evening), at(24, '13:59'))).toEqual(closed(iso(24, '14:00')));
    expect(openingAt(rules(evening), at(24, '14:00'))).toEqual(open(iso(24, '22:00')));
    expect(openingAt(rules(evening), at(24, '22:00'))).toEqual(closed(iso(31, '14:00')));
  });

  it('carries a window past midnight, by the day it opened', () => {
    const late = rules([window(THURSDAY, '18:00', '02:00')]);
    expect(openingAt(late, at(25, '01:59'))).toEqual(open(iso(25, '02:00')));
    expect(openingAt(late, at(25, '02:00'))).toEqual(closed(iso(31, '18:00')));
    expect(openingAt(late, at(24, '01:00'))).toEqual(closed(iso(24, '18:00')));
  });

  it('reads the day on the shop\'s clock, not UTC\'s', () => {
    // 22:30 on Thursday in Brasília is already Friday in UTC.
    expect(openingAt(rules([window(THURSDAY, '20:00', '23:00')]), at(24, '22:30'))).toEqual(open(iso(24, '23:00')));
  });

  it('joins windows that meet, and closes for lunch between two that do not', () => {
    expect(openingAt(rules([window(4, '18:00', '00:00'), window(5, '00:00', '03:00')]), at(24, '23:00'))).toEqual(open(iso(25, '03:00')));
    expect(openingAt(rules([window(4, '08:00', '12:00'), window(4, '14:00', '18:00')]), at(24, '12:30'))).toEqual(closed(iso(24, '14:00')));
  });

  it('never closes a shop open the whole week', () => {
    expect(openingAt(rules([0, 1, 2, 3, 4, 5, 6].map((day) => window(day, '00:00', '00:00'))), at(24, '12:00'))).toEqual(open(null));
  });
});

describe('the switch', () => {
  const noon = at(24, '12:00');
  const working = at(24, '15:00');

  it('pauses for its minutes and opens again by itself', () => {
    const paused = rules(evening, switchOf(rules(evening), { to: 'CLOSED', minutes: 30 }, working));
    expect(openingAt(paused, working)).toEqual(closed(iso(24, '15:30')));
    expect(openingAt(paused, at(24, '15:30'))).toEqual(open(iso(24, '22:00')));
  });

  it('says the next opening when a pause runs past the closing hour', () => {
    const paused = rules(evening, switchOf(rules(evening), { to: 'CLOSED', minutes: 60 }, at(24, '21:30')));
    expect(openingAt(paused, at(24, '21:40'))).toEqual(closed(iso(31, '14:00')));
  });

  it('closes until the next opening hour, or until its owner opens it', () => {
    expect(openingAt(rules(evening, switchOf(rules(evening), { to: 'CLOSED' }, working)), working)).toEqual(closed(iso(31, '14:00')));
    const waiting = rules(evening, switchOf(rules(evening), { to: 'CLOSED', untilReopened: true }, working));
    expect(openingAt(waiting, at(31, '15:00'))).toEqual(closed(null));
  });

  it('closes a shop with no schedule until its owner opens it', () => {
    const free = rules([], { scheduled: false });
    expect(openingAt({ ...free, ...switchOf(free, { to: 'CLOSED' }, noon) }, working)).toEqual(closed(null));
  });

  it('opens outside the hours only for a time, and joins the hours it runs into', () => {
    expect(() => switchOf(rules(evening), { to: 'OPEN' }, noon)).toThrow();
    expect(openingAt(rules(evening, switchOf(rules(evening), { to: 'OPEN', minutes: 60 }, noon)), noon)).toEqual(open(iso(24, '13:00')));
    expect(openingAt(rules(evening, switchOf(rules(evening), { to: 'OPEN', minutes: 240 }, noon)), noon)).toEqual(open(iso(24, '22:00')));
  });

  it('is taken away by opening inside the hours, and by closing outside them', () => {
    const none = { override: null, overrideUntil: null };
    expect(switchOf(rules(evening, { override: 'CLOSED' }), { to: 'OPEN' }, working)).toEqual(none);
    expect(switchOf(rules(evening, { override: 'OPEN', overrideUntil: working }), { to: 'CLOSED' }, noon)).toEqual(none);
  });
});
