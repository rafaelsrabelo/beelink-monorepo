// Types
import type { PrismaClient } from '../../generated/prisma/client.js';

// App
import { optionsOf, Refusal, runSubcommands, UsageError, type CommandOutput } from './billing-command.js';
import { brasiliaDayOf, closeOfBrasiliaDay, lastDayBefore, renewalDayOf } from './billing-dates.js';
import { isNeverPaid, NEVER_PAID_STATUSES } from './billing.constants.js';
import { statusAt } from './subscription-status.js';

/*
  Free months given by hand, from a terminal: bee-link's own courtesy to one page, with no coupon typed
  by its owner. Run in the API's container, as the coupon's command is (`src/scripts/free-month.ts`).
  It writes the same column a coupon does, `freePeriodEndsAt`, which the lock reads before anything
  else (`page-lock.ts`), so the page is open until it ends whether charging is on or not.
*/

/** All the command touches. */
export type FreeMonthCommandDb = Pick<PrismaClient, 'store' | 'storeSubscription'>;

const MAX_MONTHS = 12;

const USAGE = [
  'Free months: bee-link gives a page that never paid more time before it locks, with no coupon.',
  '',
  'Usage, in the api container (Dokploy: the api service, Terminal):',
  '  node dist/scripts/free-month.js give --email <EMAIL> [--months <N>]',
  '  node dist/scripts/free-month.js give --slug <SLUG> [--months <N>]',
  '',
  "  --email   the shopkeeper's sign-in e-mail; refused when they own more than one page",
  "  --slug    the page's address, as in beelink.biz/<SLUG>",
  `  --months  how many months, 1 to ${MAX_MONTHS}; 1 when left out`,
  '',
  "The months are added after the latest of today, the trial's end and a free period still running,",
  'so the page never loses a day it already had.',
];

const PAGE_ROW = {
  status: true,
  trialEndsAt: true,
  currentPeriodEndsAt: true,
  freePeriodEndsAt: true,
  graceEndsAt: true,
  asaasSubscriptionId: true,
} as const;

function monthsOf(typed: string | undefined): number {
  if (typed === undefined) return 1;
  const months = Number(typed);
  if (!Number.isInteger(months) || months < 1 || months > MAX_MONTHS) throw new Refusal(`--months must be a whole number from 1 to ${MAX_MONTHS}: got "${typed}".`);
  return months;
}

async function slugOf(options: Map<string, string>, db: FreeMonthCommandDb): Promise<string> {
  const slug = options.get('slug');
  const email = options.get('email');
  if (slug !== undefined && email !== undefined) throw new UsageError('give --email or --slug, not both');
  if (slug !== undefined) return slug.trim().toLowerCase();
  if (email === undefined) throw new UsageError('--email or --slug is required');

  const stored = email.trim().toLowerCase();
  // A shopkeeper's account is bee-link's (`storeId` null); the same address may also be a shopper's at any shop.
  const pages = await db.store.findMany({ where: { owner: { email: stored, storeId: null } }, select: { slug: true }, orderBy: { slug: 'asc' } });
  if (pages.length === 0) throw new Refusal(`No shopkeeper with the e-mail ${stored} owns a page. Nothing was written.`);
  if (pages.length > 1) {
    throw new Refusal(`${stored} owns ${pages.length} pages: ${pages.map((page) => page.slug).join(', ')}. Run it again with --slug. Nothing was written.`);
  }
  return pages[0]?.slug ?? '';
}

/**
 * Only a page that never paid, as a coupon: one that did has its subscription at Asaas, which goes on
 * charging — a card by itself — so a month written here would not be free. The row read is written
 * into the update's condition, so a page that moved while this ran, or whose owner is choosing a plan
 * this very moment (the cycle's claim), is not touched.
 */
async function give(args: readonly string[], db: FreeMonthCommandDb, io: CommandOutput, now: Date): Promise<void> {
  const options = optionsOf(args, ['email', 'slug', 'months']);
  const months = monthsOf(options.get('months'));
  const slug = await slugOf(options, db);

  const page = await db.store.findUnique({ where: { slug }, select: { id: true, name: true, subscription: { select: PAGE_ROW } } });
  if (!page) throw new Refusal(`No page has the address ${slug}. Nothing was written.`);
  const row = page.subscription;
  if (!row) throw new Refusal(`${slug} has no subscription to extend. Nothing was written.`);
  if (row.status === 'EXEMPT') return io.out(`${slug} is exempt: it never locks, and needs no free month. Nothing was written.`);
  if (!isNeverPaid(row.status)) {
    throw new Refusal(`${slug} paid for its plan before (it stands ${statusAt(row, now)}): its subscription at Asaas goes on charging, and a month written here would not stop that. Nothing was written.`);
  }

  let startsAt = now;
  for (const end of [row.trialEndsAt, row.freePeriodEndsAt]) {
    if (end && end.getTime() > startsAt.getTime()) startsAt = end;
  }
  const endsAt = closeOfBrasiliaDay(renewalDayOf(brasiliaDayOf(startsAt), 'MONTHLY', months));

  const { count } = await db.storeSubscription.updateMany({
    where: {
      storeId: page.id,
      status: { in: [...NEVER_PAID_STATUSES] },
      freePeriodEndsAt: row.freePeriodEndsAt,
      OR: [{ asaasSubscriptionClaimedUntil: null }, { asaasSubscriptionClaimedUntil: { lte: now } }],
    },
    data: { freePeriodEndsAt: endsAt },
  });
  if (count === 0) throw new Refusal(`${slug} changed while this ran, or its owner is choosing a plan for it right now: run it again in a minute. Nothing was written.`);

  const before = row.freePeriodEndsAt && now.getTime() < row.freePeriodEndsAt.getTime() ? `free until ${lastDayBefore(row.freePeriodEndsAt)}` : `its trial ends after ${lastDayBefore(row.trialEndsAt)}`;
  io.out(`Gave ${slug} (${page.name}) ${months === 1 ? 'one free month' : `${months} free months`}: it was ${before}, and is now free until ${lastDayBefore(endsAt)} is over.`);
  if (row.asaasSubscriptionId) {
    io.out("  Its owner chose a plan for it at bee-link's Asaas account and never paid: that subscription stands there and goes on issuing its invoices. Remove it in Asaas's panel should the month be meant to ask for nothing.");
  }
}

/** The command, given its arguments (`process.argv` past the script) and the database. Answers its exit code: `COMMAND_EXIT`. */
export function runFreeMonthCommand(argv: readonly string[], db: FreeMonthCommandDb, io: CommandOutput, now = new Date()): Promise<number> {
  return runSubcommands(argv, USAGE, { give: (args) => give(args, db, io, now) }, io);
}
