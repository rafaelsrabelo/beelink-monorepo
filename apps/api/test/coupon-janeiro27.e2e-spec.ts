// Node
import { readFileSync } from 'node:fs';

// App
import { closeOfBrasiliaDay } from '../src/modules/billing/billing-dates.js';
import { couponRefusalOf, storedCouponCodeOf } from '../src/modules/billing/platform-coupon-rules.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { resetDatabase } from './support/reset-database.js';

const MIGRATION = readFileSync(new URL('../prisma/migrations/20270102173000_coupon_janeiro27/migration.sql', import.meta.url), 'utf8');
const CODE = 'JANEIRO27';

/** The migration that made January 2027's coupon, run here by hand: the suites empty the table the global setup filled. */
describe("January 2027's coupon", () => {
  const prisma = new PrismaService();
  const migrate = () => prisma.$executeRawUnsafe(MIGRATION);
  const coupon = () => prisma.platformCoupon.findUniqueOrThrow({ where: { code: CODE } });

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  it('is on until 31/01/2027 is over in Brasília, for up to 500 pages', async () => {
    await migrate();

    const made = await coupon();
    expect(made).toMatchObject({ expiresAt: closeOfBrasiliaDay('2027-01-31'), maxRedemptions: 500, redemptionCount: 0, disabledAt: null });
    expect(storedCouponCodeOf('janeiro27')).toBe(made.code);
    expect(couponRefusalOf(made, new Date('2027-02-01T02:59:59.999Z'))).toBeNull();
    expect(couponRefusalOf(made, new Date('2027-02-01T03:00:00.000Z'))).toBe('BILLING_COUPON_EXPIRED');
  });

  it('leaves alone one already made from the terminal, with its own limit and switched off', async () => {
    const disabledAt = new Date('2027-01-02T12:00:00.000Z');
    await prisma.platformCoupon.create({ data: { code: CODE, maxRedemptions: 50, disabledAt } });

    await migrate();

    expect(await prisma.platformCoupon.count()).toBe(1);
    expect(await coupon()).toMatchObject({ maxRedemptions: 50, disabledAt, expiresAt: null });
  });
});
