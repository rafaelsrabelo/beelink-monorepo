// Nest
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

// Types
import type { AuthSession, CustomerOrder, Order, OrderPage, OrderQuote, ProductDetail, UberDeliveryOverview, UberDeliveryQuote, UberDirectConnection } from '@harness-monorepo/contracts';

// App
import { DestinationGeocoder } from '../src/modules/delivery/destination-geocoder.js';
import { AsaasClient } from '../src/modules/integrations/asaas/asaas.client.js';
import { UberDirectClient } from '../src/modules/integrations/uber-direct/uber-direct.client.js';
import { UberDeliveryRoutine } from '../src/modules/uber-deliveries/uber-delivery.routine.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { PASSWORD, newEmail, signUpAndSignIn, verifyEmailOf } from './support/auth-flow.js';
import { createTestApp } from './support/create-test-app.js';
import { FakeAsaas } from './support/fake-asaas.js';
import { FakeUber } from './support/fake-uber.js';
import { clearInbox } from './support/mailpit.js';
import { ASAAS_KEY } from './support/online-shop.js';
import { resetDatabase } from './support/reset-database.js';

const KEYS = { customerId: '7e1c2a30-1b2c-4d5e-8f90-a1b2c3d4e5f6', clientId: 'client-id-0123456789abcdef', clientSecret: 'client-secret-0123456789abcdef', testMode: false };
const RULES = { pickupEnabled: true, ownDeliveryEnabled: false, bands: [], freeAboveCents: null, carriersEnabled: false, uberDirectEnabled: true };
const SHOP = '/api/stores/lessari';
const UBER = `${SHOP}/orders/1/uber`;

describe("Uber couriers from the shop's own account", () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let owner: AuthSession;
  let shopper: AuthSession;
  let blouse: string;
  const uber = new FakeUber();
  const asaas = new FakeAsaas();

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder
        .overrideProvider(UberDirectClient)
        .useValue(uber)
        .overrideProvider(AsaasClient)
        .useValue(asaas)
        .overrideProvider(DestinationGeocoder)
        .useValue({ locate: async () => ({ latitude: -23.55, longitude: -46.63 }) }),
    );
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    await clearInbox();
    uber.reset();
    asaas.reset();
    owner = await signUpAndSignIn(app, newEmail('dona'));
    await call('POST', '/api/stores', owner, { name: 'Lessari', slug: 'lessari', type: 'ECOMMERCE', socialNetworks: { whatsapp: '(11) 99999-8888' }, address: { city: 'São Paulo', state: 'sp', zipCode: '01310-930' } });
    await prisma.store.update({ where: { slug: 'lessari' }, data: { addressStreet: 'Rua Augusta', addressNumber: '1500', addressNeighborhood: 'Consolação' } });
    blouse = (await call('POST', `${SHOP}/products`, owner, { name: 'Blusa', priceCents: 5000 })).json<ProductDetail>().variants[0]!.id;

    await call('POST', `${SHOP}/integrations/asaas`, owner, { apiKey: ASAAS_KEY });
    await acceptOnline({ pix: true });

    const email = newEmail('cliente');
    await call('POST', `${SHOP}/customer/register`, undefined, { name: 'Bia Cliente', email, password: PASSWORD });
    await verifyEmailOf(app, email);
    shopper = (await call('POST', `${SHOP}/customer/login`, undefined, { email, password: PASSWORD })).json<AuthSession>();
    await call('PATCH', `${SHOP}/customer/me`, shopper, { phone: '(11) 98888-7777', cpf: '52998224725' });
    await call('POST', `${SHOP}/customer/addresses`, shopper, { zipCode: '01310-930', street: 'Av. Paulista', number: '1000', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' });
  });

  function call(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', url: string, session?: AuthSession, payload?: object) {
    return app.inject({ method, url, headers: session ? { authorization: `Bearer ${session.accessToken}` } : {}, ...(payload ? { payload } : {}) });
  }

  const connect = (keys: object = KEYS) => call('POST', `${SHOP}/integrations/uber-direct`, owner, keys);
  const connection = async () => (await call('GET', `${SHOP}/integrations/uber-direct`, owner)).json<UberDirectConnection>();
  const items = () => [{ variantId: blouse, quantity: 1 }];
  const checkout = async () => (await call('POST', `${SHOP}/customer/orders/quote`, shopper, { items: items(), fulfillment: 'DELIVERY', shipping: { kind: 'UBER_DIRECT' } })).json<OrderQuote>();
  const acceptOnline = (settings: object) => call('PUT', `${SHOP}/integrations/asaas/settings`, owner, { pix: false, card: false, maxInstallments: 1, offline: true, ...settings });
  const place = (over: object = {}) => call('POST', `${SHOP}/customer/orders`, shopper, { items: items(), fulfillment: 'DELIVERY', paymentMethod: 'PIX', paymentChannel: 'ONLINE', shipping: { kind: 'UBER_DIRECT' }, ...over });
  /** The money arrived, as the shop's webhook would write it. */
  const pay = () => prisma.orderPayment.updateMany({ data: { status: 'RECEIVED', paidAt: new Date() } });
  const move = (status: string) => call('PATCH', `${SHOP}/orders/1/status`, owner, { status });
  const order = async () => (await call('GET', `${SHOP}/orders/1`, owner)).json<Order>();
  const overview = async () => (await call('GET', UBER, owner)).json<UberDeliveryOverview>();
  const quote = async () => (await call('POST', `${UBER}/quote`, owner)).json<UberDeliveryQuote>();
  const request = async () => call('POST', UBER, owner, { quoteId: (await quote()).quoteId });

  /** A shop ready to sell with Uber, with one order of it paid and accepted. */
  async function sold() {
    await connect();
    await call('PUT', `${SHOP}/delivery`, owner, RULES);
    expect((await place()).statusCode).toBe(201);
    await pay();
    expect((await move('PREPARING')).statusCode).toBe(200);
  }

  describe('the account', () => {
    it('connects with keys Uber takes, keeps them sealed, and never answers them', async () => {
      expect(await connection()).toEqual({ available: true, status: 'DISCONNECTED', testMode: false, connectedAt: null });

      const response = await connect({ ...KEYS, testMode: true });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ status: 'CONNECTED', testMode: true });
      expect(response.body).not.toContain(KEYS.clientSecret);
      expect(JSON.stringify(await prisma.storeIntegration.findMany())).not.toContain(KEYS.clientSecret);
    });

    it('refuses keys Uber does not take, and leaves the ones that worked', async () => {
      await connect();
      const response = await connect({ ...KEYS, clientSecret: uber.badSecret });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ errorCode: 'INTEGRATION_KEY_INVALID' });
      expect(await connection()).toMatchObject({ status: 'CONNECTED' });
    });

    it('is only its owner’s', async () => {
      const stranger = await signUpAndSignIn(app, newEmail('outra'));
      expect((await call('POST', `${SHOP}/integrations/uber-direct`, stranger, KEYS)).statusCode).toBe(403);
      expect((await call('GET', UBER, stranger)).statusCode).toBe(403);
    });

    it('is not disconnected, nor given other keys, with a courier on the way', async () => {
      await sold();
      await request();

      const response = await call('DELETE', `${SHOP}/integrations/uber-direct`, owner);
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ errorCode: 'UBER_DELIVERY_ACTIVE' });

      await call('DELETE', UBER, owner);
      expect((await call('DELETE', `${SHOP}/integrations/uber-direct`, owner)).statusCode).toBe(204);
      expect(await connection()).toMatchObject({ status: 'DISCONNECTED' });
    });
  });

  describe('the checkout', () => {
    it("charges the customer Uber's price with the order, and keeps who brings it", async () => {
      await connect();
      await call('PUT', `${SHOP}/delivery`, owner, RULES);

      expect(await checkout()).toMatchObject({ deliveryFeeCents: 1290, totalCents: 6290, shipping: { uberDirect: { status: 'QUOTED' }, options: [{ kind: 'UBER_DIRECT', feeCents: 1290, window: { unit: 'MINUTES', from: 30, to: 45 } }, { kind: 'PICKUP' }] } });
      const placed = await place();
      expect(placed.statusCode).toBe(201);
      expect(placed.json<CustomerOrder>()).toMatchObject({ deliveryFeeCents: 1290, totalCents: 6290 });
      expect((await order()).delivery).toMatchObject({ kind: 'CARRIER', carrier: 'Uber' });
      // One price for the screen and the order, asked for once; and nobody is called by selling.
      expect(uber.quoted).toBe(1);
      expect(uber.created).toHaveLength(0);
    });

    it('offers nothing of Uber until the shop turns it on, and never asks', async () => {
      await connect();
      await call('PUT', `${SHOP}/delivery`, owner, { ...RULES, uberDirectEnabled: false });
      expect((await checkout()).shipping).toMatchObject({ uberDirect: { status: 'OFF' }, options: [{ kind: 'PICKUP' }] });
      expect(uber.quoted).toBe(0);
    });

    it('offers nothing of Uber in a shop that charges nothing online: its courier takes no payment', async () => {
      await connect();
      await call('PUT', `${SHOP}/delivery`, owner, RULES);
      await call('DELETE', `${SHOP}/integrations/asaas`, owner);
      expect((await checkout()).shipping).toMatchObject({ uberDirect: { status: 'OFF' }, options: [{ kind: 'PICKUP' }] });
      expect(uber.quoted).toBe(0);
    });

    it('takes no order by Uber to be paid on delivery', async () => {
      await connect();
      await call('PUT', `${SHOP}/delivery`, owner, RULES);
      const refused = await place({ paymentChannel: 'OFFLINE' });
      expect(refused.statusCode).toBe(400);
      expect(refused.json()).toMatchObject({ errorCode: 'ORDER_PAYMENT_NOT_ACCEPTED' });
      expect(await prisma.order.count()).toBe(0);
    });

    it.each([
      ['unreachable' as const, 'UNAVAILABLE'],
      [{ status: 422, code: 'address_undeliverable' }, 'NOT_SERVED'],
      [{ status: 402, code: 'customer_suspended' }, 'UNAVAILABLE'],
    ])('keeps the other ways when Uber answers %j', async (fails, status) => {
      await connect();
      await call('PUT', `${SHOP}/delivery`, owner, { ...RULES });
      uber.fails = fails;
      expect((await checkout()).shipping).toMatchObject({ uberDirect: { status }, options: [{ kind: 'PICKUP' }] });
      expect((await place()).statusCode).toBe(409);
    });

    it('keeps the switch as it was for a screen that does not know it', async () => {
      await connect();
      await call('PUT', `${SHOP}/delivery`, owner, RULES);
      const { uberDirectEnabled: _, ...old } = RULES;
      expect((await call('PUT', `${SHOP}/delivery`, owner, old)).json()).toMatchObject({ uberDirectEnabled: true });
    });
  });

  describe('the courier', () => {
    it('is called at the price just seen, with what Uber needs of the two ends', async () => {
      await sold();
      expect(await overview()).toEqual({ delivery: null, blockers: [], chosenAtCheckout: true });

      const response = await request();

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ delivery: { status: 'PENDING', feeCents: 1290, testMode: false }, chosenAtCheckout: true });
      expect(uber.created[0]).toMatchObject({
        pickup: { name: 'Lessari', phone: '+5511999998888', street: expect.stringContaining('Rua Augusta') },
        dropoff: { name: 'Bia Cliente', phone: '+5511988887777', point: { latitude: -23.55, longitude: -46.63 } },
        items: [{ name: 'Blusa', quantity: 1, priceCents: 5000 }],
        reference: '#1',
        simulated: false,
      });
      expect((await order()).delivery).toMatchObject({ carrier: 'Uber', trackingUrl: 'https://delivery.uber.com/orders/1' });
      expect((await call('GET', `${SHOP}/orders`, owner)).json<OrderPage>().orders[0]).toMatchObject({ uberStatus: 'PENDING' });
    });

    it('is one, however many times it is pressed', async () => {
      await sold();
      const { quoteId } = await quote();
      await Promise.all([1, 2, 3].map(() => call('POST', UBER, owner, { quoteId })));
      expect(uber.created).toHaveLength(1);
    });

    it('can be called for an order sold with another way of delivering', async () => {
      await connect();
      await call('PUT', `${SHOP}/delivery`, owner, { ...RULES, uberDirectEnabled: false, ownDeliveryEnabled: true, bands: [{ upToMeters: 5000, feeCents: 500, windowFromMinutes: 30, windowToMinutes: 50 }] });
      await prisma.store.update({ where: { slug: 'lessari' }, data: { latitude: -23.55, longitude: -46.63 } });
      expect((await place({ shipping: undefined })).statusCode).toBe(201);
      await pay();

      expect((await overview()).blockers).toEqual(['ORDER_NOT_ACCEPTED']);
      expect((await call('POST', `${UBER}/quote`, owner)).json()).toMatchObject({ errorCode: 'UBER_NOT_AVAILABLE' });
      await move('PREPARING');
      expect((await request()).json()).toMatchObject({ delivery: { status: 'PENDING' }, chosenAtCheckout: false });
    });

    it.each(['OFFLINE', 'ONLINE'])('is not called for an order still to be paid (%s)', async (paymentChannel) => {
      await connect();
      await call('PUT', `${SHOP}/delivery`, owner, { ...RULES, ownDeliveryEnabled: true, bands: [{ upToMeters: 5000, feeCents: 500, windowFromMinutes: 30, windowToMinutes: 50 }] });
      await prisma.store.update({ where: { slug: 'lessari' }, data: { latitude: -23.55, longitude: -46.63 } });
      expect((await place({ paymentChannel, shipping: undefined })).statusCode).toBe(201);
      expect((await move('PREPARING')).statusCode).toBe(200);

      expect((await overview()).blockers).toEqual(['ORDER_NOT_PAID']);
      for (const response of [await call('POST', `${UBER}/quote`, owner), await call('POST', UBER, owner, { quoteId: 'q1' })]) {
        expect(response.statusCode).toBe(409);
        expect(response.json()).toMatchObject({ errorCode: 'UBER_NOT_AVAILABLE', details: { blockers: ['ORDER_NOT_PAID'] } });
      }
      expect(uber.created).toHaveLength(0);
    });

    it('is called for an order a coupon or credit covered whole: nothing is left to collect', async () => {
      await sold();
      await prisma.orderPayment.deleteMany();
      expect((await overview()).blockers).toEqual(['ORDER_NOT_PAID']);
      await prisma.order.updateMany({ data: { totalCents: 0 } });
      expect((await overview()).blockers).toEqual([]);
    });

    it('says what is missing before anything is asked of Uber', async () => {
      await sold();
      await prisma.store.update({ where: { slug: 'lessari' }, data: { addressNumber: null, whatsappPhone: null } });
      expect((await overview()).blockers).toEqual(['SHOP_ADDRESS_INCOMPLETE', 'SHOP_PHONE_MISSING']);
    });

    it.each([
      ['expired_quote', 'UBER_QUOTE_EXPIRED'],
      ['address_undeliverable_limited_couriers', 'UBER_ADDRESS_NOT_SERVED'],
      ['missing_payment', 'UBER_ACCOUNT_BLOCKED'],
      ['something_new', 'UBER_REFUSED'],
    ])('answers %s as %s, and calls nobody', async (code, errorCode) => {
      await sold();
      const { quoteId } = await quote();
      uber.fails = { status: 422, code };
      const response = await call('POST', UBER, owner, { quoteId });
      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ errorCode });
      uber.fails = null;
      expect((await overview()).delivery).toBeNull();
    });

    it('carries the same key after an answer that was lost, and another one after a call that ended', async () => {
      await sold();
      const { quoteId } = await quote();
      uber.fails = 'unreachable';
      expect((await call('POST', UBER, owner, { quoteId })).statusCode).toBe(502);
      uber.fails = null;
      await request();
      await call('DELETE', UBER, owner);
      await request();
      const [first, second] = uber.created.map((each) => each.idempotencyKey);
      expect(first).toMatch(/-1$/);
      expect(second).toBe(first!.replace(/-1$/, '-2'));
    });

    it('moves the order as it goes, without the order being opened', async () => {
      await sold();
      await request();
      uber.state = { ...uber.state!, status: 'PICKED_UP', courier: { name: 'João', phone: '+5511977776666', vehicle: 'motorcycle', plate: 'ABC1D23' } };
      expect(await app.get(UberDeliveryRoutine).checkDue(new Date())).toBe(1);
      expect(await order()).toMatchObject({ status: 'OUT_FOR_DELIVERY' });
      expect((await overview()).delivery).toMatchObject({ status: 'PICKED_UP', courier: { name: 'João', plate: 'ABC1D23' } });

      uber.state = { ...uber.state, status: 'DELIVERED' };
      await app.get(UberDeliveryRoutine).checkDue(new Date());
      expect(await order()).toMatchObject({ status: 'DELIVERED' });
      expect(await app.get(UberDeliveryRoutine).checkDue(new Date())).toBe(0);
    });

    it('is called off by the shop, and the link that leads nowhere goes with it', async () => {
      await sold();
      await request();
      expect((await call('DELETE', UBER, owner)).json()).toMatchObject({ delivery: { status: 'CANCELLED' } });
      expect(uber.cancelled).toEqual(['del_1']);
      expect((await order()).delivery).toMatchObject({ carrier: 'Uber', trackingUrl: null });
    });

    it('is not called off once Uber says it is too late', async () => {
      await sold();
      await request();
      uber.fails = { status: 400, code: 'noncancelable_delivery' };
      expect((await call('DELETE', UBER, owner)).json()).toMatchObject({ errorCode: 'UBER_NOT_CANCELLABLE' });
    });

    it('is called off for an order the shop cancelled, while they had not picked it up', async () => {
      await sold();
      await request();
      // A paid order is cancelled once its money was given back.
      await prisma.orderPayment.updateMany({ data: { status: 'REFUNDED', refundedCents: 6290 } });
      expect((await move('CANCELLED')).statusCode).toBe(200);
      await app.get(UberDeliveryRoutine).checkDue(new Date());
      expect(uber.cancelled).toEqual(['del_1']);
      expect(await order()).toMatchObject({ status: 'CANCELLED' });
    });

    it('goes on when Uber stops answering, and asks the shop to connect again when it refuses the keys', async () => {
      await sold();
      await request();
      uber.fails = 'unreachable';
      expect(await app.get(UberDeliveryRoutine).checkDue(new Date())).toBe(1);
      expect((await overview()).delivery).toMatchObject({ status: 'PENDING' });

      uber.fails = { status: 401, code: 'unauthorized' };
      await app.get(UberDeliveryRoutine).checkDue(new Date());
      expect(await connection()).toMatchObject({ status: 'NEEDS_RECONNECT' });
      uber.fails = null;
      expect((await connect()).statusCode).toBe(200);
    });
  });
});
