// Nest
import { BadRequestException } from '@nestjs/common';

// Types
import type { OpeningSwitchPayload } from '@harness-monorepo/contracts';
import type { OpeningRules } from './opening-clock.js';

// App
import { scheduledOpen, untilNextOpening } from './opening-clock.js';
import { openingError } from './opening.constants.js';

const MINUTE = 60_000;

/** The switch's two columns for what was asked. */
export function switchOf(rules: OpeningRules, dto: OpeningSwitchPayload, now: Date): Pick<OpeningRules, 'override' | 'overrideUntil'> {
  const lasting = dto.minutes == null ? null : new Date(now.getTime() + dto.minutes * MINUTE);
  const none = { override: null, overrideUntil: null };

  if (dto.to === 'OPEN') {
    if (scheduledOpen(rules, now)) return none;
    if (!lasting) throw new BadRequestException(openingError('OPENING_DURATION_REQUIRED', 'Opening outside the schedule says for how long'));
    return { override: 'OPEN', overrideUntil: lasting };
  }

  if (lasting) return { override: 'CLOSED', overrideUntil: lasting };
  if (dto.untilReopened) return { override: 'CLOSED', overrideUntil: null };
  // Outside its hours, a shop opened by hand closes by following them again.
  if (!scheduledOpen(rules, now)) return none;
  return { override: 'CLOSED', overrideUntil: untilNextOpening(rules, now) };
}
