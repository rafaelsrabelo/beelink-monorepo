// Nest
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

// Types
import type { ApiErrorBody, AuthSession, OrderPage, Product, PublicStore, StoreOpening } from '@harness-monorepo/contracts';

// App
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { PASSWORD, newEmail, signUpAndSignIn, verifyEmailOf } from './support/auth-flow.js';
import { createTestApp } from './support/create-test-app.js';
import { clearInbox } from './support/mailpit.js';
import { resetDatabase } from './support/reset-database.js';

const shopBody = (slug: string, type = 'ECOMMERCE') => ({ name: slug, slug, type, socialNetworks: { whatsapp: '(11) 99999-8888' }, address: { city: 'São Paulo', state: 'sp', zipCode: '01310-930' } });
const HOUR = 60 * 60 * 1000;

/** The day of the week in Brasília, some days from now. */
const weekDay = (ahead = 0) => new Date(Date.now() - 3 * HOUR + ahead * 24 * HOUR).getUTCDay();
/** Open the whole of one day, three days from now: closed at whatever hour the suite runs. */
const closedNow = () => ({ scheduled: true, windows: [{ day: weekDay(3), opens: '00:00', closes: '00:00' }] });

/** When a shop takes orders (plan 2026-12-24--horario-e-gestor): the hours, the switch, and the order that obeys both. */
describe("a shop's opening", () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let owner: AuthSession;
  let shopper: AuthSession;
  let variantId: string;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    await clearInbox();
    owner = await signUpAndSignIn(app, newEmail('dona'));
    await call('POST', '/api/stores', owner, shopBody('leia'));
    const product = (await call('POST', '/api/stores/leia/products', owner, { name: 'Dindin de coco', priceCents: 700 })).json<Product>();
    variantId = (await prisma.productVariant.findFirstOrThrow({ where: { productId: product.id } })).id;

    const email = newEmail('cliente');
    await call('POST', '/api/stores/leia/customer/register', undefined, { name: 'Bia', email, password: PASSWORD });
    await verifyEmailOf(app, email);
    shopper = (await call('POST', '/api/stores/leia/customer/login', undefined, { email, password: PASSWORD })).json<AuthSession>();
    await call('PATCH', '/api/stores/leia/customer/me', shopper, { phone: '(11) 98888-7777' });
  });

  function call(method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, session?: AuthSession, payload?: object) {
    return app.inject({ method, url, headers: session ? { authorization: `Bearer ${session.accessToken}` } : {}, ...(payload ? { payload } : {}) });
  }

  const place = () => call('POST', '/api/stores/leia/customer/orders', shopper, { items: [{ variantId, quantity: 2 }], fulfillment: 'PICKUP', paymentMethod: 'PIX' });
  const schedule = (body: object) => call('PUT', '/api/stores/leia/opening/schedule', owner, body);
  const turn = (body: object) => call('PUT', '/api/stores/leia/opening/switch', owner, body);
  const windowOf = () => call('GET', '/api/stores/leia/public');

  it('is always open until its owner touches it, and orders go through', async () => {
    expect((await call('GET', '/api/stores/leia/opening', owner)).json<StoreOpening>()).toEqual({ scheduled: false, windows: [], override: null, now: { open: true, opensAt: null, closesAt: null } });
    const shown = await windowOf();
    expect(shown.json<PublicStore>().opening).toEqual({ open: true, opensAt: null, closesAt: null });
    expect(shown.headers['x-opening-changes-at']).toBeUndefined();
    expect((await place()).statusCode).toBe(201);
  });

  it("refuses a customer's order outside the hours, says when it opens, and still takes the owner's own sale", async () => {
    const saved = await schedule(closedNow());
    expect(saved.statusCode).toBe(200);
    const { now } = saved.json<StoreOpening>();
    expect(now.open).toBe(false);

    const refused = await place();
    expect(refused.statusCode).toBe(409);
    expect(refused.json<ApiErrorBody & { details: unknown }>()).toMatchObject({ errorCode: 'ORDER_SHOP_CLOSED', details: now });
    expect(await prisma.order.count()).toBe(0);

    const shown = await windowOf();
    expect(shown.json<PublicStore>().opening).toEqual(now);
    expect(shown.headers['x-opening-changes-at']).toBe(now.opensAt);

    const customer = await prisma.customer.findFirstOrThrow();
    const sale = await call('POST', '/api/stores/leia/orders', owner, { customer: { id: customer.id }, items: [{ variantId, quantity: 1 }], fulfillment: 'PICKUP', paymentMethod: 'PIX' });
    expect(sale.statusCode).toBe(201);
    const listed = (await call('GET', '/api/stores/leia/orders', owner)).json<OrderPage>();
    expect(listed.orders[0]!.lines).toEqual([{ quantity: 1, productName: 'Dindin de coco', variantLabel: null }]);
  });

  it('closes and opens by hand, and the order obeys the switch', async () => {
    expect((await turn({ to: 'CLOSED', minutes: 30 })).json<StoreOpening>()).toMatchObject({ override: 'CLOSED', now: { open: false } });
    expect((await place()).statusCode).toBe(409);
    expect((await turn({ to: 'OPEN' })).json<StoreOpening>()).toMatchObject({ override: null, now: { open: true } });
    expect((await place()).statusCode).toBe(201);

    await schedule(closedNow());
    expect((await turn({ to: 'OPEN' })).json<ApiErrorBody>().errorCode).toBe('OPENING_DURATION_REQUIRED');
    expect((await turn({ to: 'OPEN', minutes: 60 })).json<StoreOpening>()).toMatchObject({ override: 'OPEN', now: { open: true } });
    expect((await place()).statusCode).toBe(201);
  });

  it('keeps the switch across a save of the hours, and replaces the windows whole', async () => {
    await turn({ to: 'CLOSED', untilReopened: true });
    await schedule({ scheduled: true, windows: [{ day: 1, opens: '08:00', closes: '12:00' }, { day: 5, opens: '18:00', closes: '02:00' }] });
    const saved = (await schedule({ scheduled: true, windows: [{ day: 5, opens: '18:00', closes: '02:00' }] })).json<StoreOpening>();
    expect(saved).toMatchObject({ windows: [{ day: 5, opens: '18:00', closes: '02:00' }], override: 'CLOSED', now: { open: false, opensAt: null } });
  });

  it('refuses hours that say nothing, and anyone but the owner', async () => {
    const refusals = [
      { scheduled: true, windows: [] },
      { scheduled: true, windows: [{ day: 7, opens: '08:00', closes: '12:00' }] },
      { scheduled: true, windows: [{ day: 1, opens: '24:00', closes: '12:00' }] },
      { scheduled: true, windows: [{ day: 1, opens: '08:00', closes: '08:00' }] },
    ];
    for (const body of refusals) {
      const response = await schedule(body);
      expect(response.statusCode).toBe(400);
      expect(response.json<ApiErrorBody>().errorCode).toBe('OPENING_INVALID');
    }
    const other = await signUpAndSignIn(app, newEmail('outra'));
    expect((await call('GET', '/api/stores/leia/opening', other)).statusCode).toBe(403);
    expect((await call('PUT', '/api/stores/leia/opening/switch', shopper, { to: 'CLOSED' })).statusCode).toBe(401);
  });

  it('says nothing of opening on a site', async () => {
    await call('POST', '/api/stores', owner, shopBody('site', 'INSTITUTIONAL'));
    expect((await call('GET', '/api/stores/site/public')).json<PublicStore>().opening).toBeUndefined();
  });
});
