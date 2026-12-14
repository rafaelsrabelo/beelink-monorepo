// Node
import { readFileSync } from 'node:fs';

// Nest
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

// Types
import type { ApiErrorBody, AuthSession } from '@harness-monorepo/contracts';

// App
import type { Prisma } from '../src/generated/prisma/client.js';
import { COMMAND_EXIT } from '../src/modules/billing/billing-command.js';
import { brasiliaDayOf, closeOfBrasiliaDay, renewalDayOf } from '../src/modules/billing/billing-dates.js';
import { runFreeMonthCommand } from '../src/modules/billing/free-month.command.js';
import { PlatformAsaas } from '../src/modules/billing/platform-asaas.client.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { newEmail, signUpAndSignIn } from './support/auth-flow.js';
import { createTestApp } from './support/create-test-app.js';
import { FakePlatformAsaas } from './support/fake-platform-asaas.js';
import { resetDatabase } from './support/reset-database.js';

// Charging on, with a key of bee-link's own (the fake's): pages lock here, so a free month is seen to open one.
vi.hoisted(() => {
  process.env.BILLING_ENFORCED = 'true';
});

const PLANS_SEED = readFileSync(new URL('../prisma/seed/plans.sql', import.meta.url), 'utf8');
const DAY = 86_400_000;

const monthsAfter = (at: Date, months: number) => closeOfBrasiliaDay(renewalDayOf(brasiliaDayOf(at), 'MONTHLY', months));

/** Giving a page free months from the api container's terminal. */
describe('the command that gives free months', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let ownerEmail: string;
  let owner: AuthSession;

  beforeAll(async () => {
    app = await createTestApp((builder) => builder.overrideProvider(PlatformAsaas).useValue(new FakePlatformAsaas()));
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    await prisma.$executeRawUnsafe(PLANS_SEED);
    ownerEmail = newEmail('dona');
    owner = await signUpAndSignIn(app, ownerEmail);
  });

  async function run(...argv: string[]) {
    const out: string[] = [];
    const err: string[] = [];
    const exit = await runFreeMonthCommand(argv, prisma, { out: (line) => out.push(line), err: (line) => err.push(line) });
    return { exit, out: out.join('\n'), err: err.join('\n') };
  }

  async function openShop(slug: string): Promise<void> {
    const response = await app.inject({ method: 'POST', url: '/api/stores', headers: { authorization: `Bearer ${owner.accessToken}` }, payload: { name: `Teste FM ${slug}`, slug, type: 'ECOMMERCE', socialNetworks: { whatsapp: '(11) 99999-8888' } } });
    if (response.statusCode !== 201) throw new Error(`POST /stores answered ${response.statusCode}: ${response.payload}`);
  }

  const rowOf = (slug: string) => prisma.storeSubscription.findFirstOrThrow({ where: { store: { slug } } });
  const setRow = (slug: string, data: Prisma.StoreSubscriptionUpdateManyMutationInput) => prisma.storeSubscription.updateMany({ where: { store: { slug } }, data });
  const expireTrial = (slug: string) => setRow(slug, { trialStartedAt: new Date(Date.now() - 9 * DAY), trialEndsAt: new Date(Date.now() - DAY) });

  async function lockedReason(slug: string): Promise<string | null> {
    const response = await app.inject({ method: 'GET', url: `/api/stores/${slug}`, headers: { authorization: `Bearer ${owner.accessToken}` } });
    if (response.statusCode === 200) return null;
    return response.json<ApiErrorBody>().errorCode;
  }

  it("opens a page locked for its trial, found by its owner's e-mail in any case", async () => {
    await openShop('teste-mes');
    await expireTrial('teste-mes');
    expect(await lockedReason('teste-mes')).toBe('PAGE_LOCKED');

    const before = Date.now();
    const { exit, out } = await run('give', '--email', ` ${ownerEmail.toUpperCase()} `);

    expect(exit).toBe(COMMAND_EXIT.done);
    expect(out).toMatch(/^Gave teste-mes \(Teste FM teste-mes\) one free month: .* now free until \d{4}-\d{2}-\d{2} is over\.$/);
    expect(await lockedReason('teste-mes')).toBeNull();
    const row = await rowOf('teste-mes');
    expect(row.status).toBe('TRIALING');
    expect([monthsAfter(new Date(before), 1).getTime(), monthsAfter(new Date(), 1).getTime()]).toContain(row.freePeriodEndsAt?.getTime());
  });

  it('adds the months after a trial or a free period still running, never cutting a day', async () => {
    await openShop('teste-soma');
    const trialEnd = (await rowOf('teste-soma')).trialEndsAt;

    await run('give', '--slug', 'teste-soma');
    const first = (await rowOf('teste-soma')).freePeriodEndsAt;
    expect(first).toEqual(monthsAfter(trialEnd, 1));

    await run('give', '--slug', 'teste-soma', '--months', '2');
    expect((await rowOf('teste-soma')).freePeriodEndsAt).toEqual(monthsAfter(first ?? trialEnd, 2));
  });

  it('asks for --slug when the e-mail owns more than one page, and writes nothing', async () => {
    await openShop('teste-a');
    await openShop('teste-b');

    const { exit, err } = await run('give', '--email', ownerEmail);

    expect(exit).toBe(COMMAND_EXIT.refused);
    expect(err).toContain('owns 2 pages: teste-a, teste-b');
    expect(await prisma.storeSubscription.count({ where: { freePeriodEndsAt: { not: null } } })).toBe(0);
  });

  it.each([
    ['ACTIVE', { status: 'ACTIVE' as const, currentPeriodEndsAt: new Date(Date.now() + 20 * DAY) }],
    ['PAST_DUE', { status: 'PAST_DUE' as const, currentPeriodEndsAt: new Date(Date.now() - DAY) }],
  ])('refuses a page that paid before (%s), and writes nothing', async (_status, data) => {
    await openShop('teste-paga');
    await setRow('teste-paga', { ...data, asaasSubscriptionId: 'sub_teste_fm_paga' });
    const before = await rowOf('teste-paga');

    const { exit, err } = await run('give', '--slug', 'teste-paga');

    expect(exit).toBe(COMMAND_EXIT.refused);
    expect(err).toContain('paid for its plan before');
    expect(await rowOf('teste-paga')).toEqual(before);
  });

  it('refuses while its owner is choosing a plan for it', async () => {
    await openShop('teste-escolha');
    await setRow('teste-escolha', { asaasSubscriptionClaimedUntil: new Date(Date.now() + 60_000) });

    const { exit, err } = await run('give', '--slug', 'teste-escolha');

    expect(exit).toBe(COMMAND_EXIT.refused);
    expect(err).toContain('choosing a plan for it right now');
    expect((await rowOf('teste-escolha')).freePeriodEndsAt).toBeNull();
  });

  it('refuses an e-mail that owns no page and an address no page has', async () => {
    expect((await run('give', '--email', 'ninguem@exemplo.test')).exit).toBe(COMMAND_EXIT.refused);
    expect((await run('give', '--slug', 'teste-ninguem')).exit).toBe(COMMAND_EXIT.refused);
  });

  it.each([
    ['nothing', []],
    ['no page', ['give']],
    ['both an e-mail and an address', ['give', '--email', 'a@b.test', '--slug', 'teste-x']],
    ['an option it does not know', ['give', '--page', 'teste-x']],
  ])('says how it is used when given %s', async (_what, argv) => {
    const { exit, out, err } = await run(...argv);

    expect(exit).toBe(COMMAND_EXIT.usage);
    expect(`${out}${err}`).toContain('node dist/scripts/free-month.js give --email <EMAIL>');
  });

  it.each(['0', '13', '1.5', 'um'])('refuses --months %s', async (months) => {
    await openShop('teste-meses');
    expect((await run('give', '--slug', 'teste-meses', '--months', months)).exit).toBe(COMMAND_EXIT.refused);
  });
});
