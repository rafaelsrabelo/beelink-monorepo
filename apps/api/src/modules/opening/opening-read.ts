// Nest
import { ConflictException } from '@nestjs/common';

// Types
import type { OrderErrorCode, PublicOpening } from '@harness-monorepo/contracts';
import type { PrismaService } from '../../shared/prisma/prisma.service.js';
import type { OpeningRules } from './opening-clock.js';

// App
import { openingAt } from './opening-clock.js';

/** A shop's rules as saved; null on one that never touched them, which is always open. */
export function openingRulesOf(prisma: Pick<PrismaService, 'storeOpening'>, storeId: string): Promise<OpeningRules | null> {
  return prisma.storeOpening.findUnique({
    where: { storeId },
    select: {
      scheduled: true,
      override: true,
      overrideUntil: true,
      windows: { select: { day: true, opensMinute: true, closesMinute: true }, orderBy: [{ day: 'asc' }, { opensMinute: 'asc' }] },
    },
  });
}

/**
 * Refuses a customer's order while the shop is closed. Asked on the server as the order arrives: what
 * the shop window drew may be older than the minute the shop closed.
 */
export async function refuseClosedShop(prisma: Pick<PrismaService, 'storeOpening'>, storeId: string, now: Date): Promise<void> {
  const opening = openingAt(await openingRulesOf(prisma, storeId), now);
  if (opening.open) return;
  throw new ConflictException({ errorCode: 'ORDER_SHOP_CLOSED' satisfies OrderErrorCode, message: 'The shop is closed now', details: opening satisfies PublicOpening });
}
