// Types
import type { OpeningChangesAtHeader, OpeningErrorCode, OpeningOverride } from '@harness-monorepo/contracts';

export const OPENING_CHANGES_AT_HEADER = 'x-opening-changes-at' satisfies OpeningChangesAtHeader;

/** Four stretches a day, every day: past any shop, and a bound on what a body may write. */
export const OPENING_WINDOWS_MAX = 28;
export const OPENING_SWITCH_MAX_MINUTES = 24 * 60;
export const OPENING_OVERRIDES = ['OPEN', 'CLOSED'] as const satisfies readonly OpeningOverride[];

export function openingError(errorCode: OpeningErrorCode, message: string): { errorCode: OpeningErrorCode; message: string } {
  return { errorCode, message };
}
