// Nest
import type { NestFastifyApplication } from '@nestjs/platform-fastify';

// Types
import type { CustomerConversation, OrderPage, Store } from '@harness-monorepo/contracts';

// App
import { AsaasClient } from '../src/modules/integrations/asaas/asaas.client.js';
import { AsaasEvents } from '../src/modules/payment-events/asaas-events.service.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { createTestApp } from './support/create-test-app.js';
import { FakeAsaas } from './support/fake-asaas.js';
import { clearInbox } from './support/mailpit.js';
import { openOnlineShop, type OnlineShop } from './support/online-shop.js';
import { resetDatabase } from './support/reset-database.js';

const OFFLINE = { paymentChannel: 'OFFLINE', paymentMethod: 'MONEY' };

describe('a shop that accepts orders by itself', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let events: AsaasEvents;
  let shop: OnlineShop;
  const asaas = new FakeAsaas();

  beforeAll(async () => {
    app = await createTestApp((builder) => builder.overrideProvider(AsaasClient).useValue(asaas));
    prisma = app.get(PrismaService);
    events = app.get(AsaasEvents);
  });

  afterAll(async () => {
    await events.settled();
    await app.close();
  });

  beforeEach(async () => {
    await events.settled();
    await resetDatabase(prisma);
    await clearInbox();
    asaas.reset();
    shop = await openOnlineShop(app, prisma, 'lessari');
  });

  /** The setting as the panel saves it: the shop whole, as `PUT` replaces it. */
  async function setAutoAccept(autoAcceptOrders: unknown) {
    const { name, type, layoutType, colors, socialNetworks, paymentMethods } = (await shop.call('GET', '/api/stores/lessari', shop.owner)).json<Store>();
    return shop.call('PUT', '/api/stores/lessari', shop.owner, { name, type, layoutType, colors, socialNetworks, paymentMethods, ...(autoAcceptOrders === undefined ? {} : { autoAcceptOrders }) });
  }
  async function hearPaid(id: string) {
    await shop.event({ id, event: 'PAYMENT_RECEIVED', payment: { id: asaas.payments[0]!.id, externalReference: await shop.orderId() } });
    await events.settled();
  }
  const history = async () => (await shop.panelOrder()).events.map(({ status, actor }) => `${status} ${actor}`);
  const listed = async () => (await shop.call('GET', '/api/stores/lessari/orders', shop.owner)).json<OrderPage>().orders[0]!;

  it('is off until the shop asks, kept when a save leaves it out, and never null', async () => {
    expect((await shop.place(OFFLINE)).status).toBe('RECEIVED');

    expect((await setAutoAccept(true)).json<Store>().autoAcceptOrders).toBe(true);
    expect((await setAutoAccept(undefined)).json<Store>().autoAcceptOrders).toBe(true);
    expect((await setAutoAccept(null)).statusCode).toBe(400);
    // Turning it on is about the orders to come: the one waiting still waits.
    expect((await shop.panelOrder()).status).toBe('RECEIVED');
  });

  it('accepts an order settled with the shop as it is placed, and tells its customer', async () => {
    await setAutoAccept(true);

    expect((await shop.place(OFFLINE)).status).toBe('ACCEPTED');

    expect(await history()).toEqual(['RECEIVED CUSTOMER', 'ACCEPTED SYSTEM']);
    expect(await listed()).toMatchObject({ status: 'ACCEPTED', autoAccepted: true });
    const talk = (await shop.call('GET', '/api/stores/lessari/customer/orders/1/conversation', shop.shopper)).json<CustomerConversation>();
    expect(talk.messages).toMatchObject([{ kind: 'STATUS', status: 'RECEIVED' }, { kind: 'STATUS', status: 'ACCEPTED', readAt: null }]);
    expect(await prisma.orderStatusEmail.findMany()).toMatchObject([{ status: 'ACCEPTED' }]);
  });

  it('leaves an order charged online waiting until it is paid, and accepts it once', async () => {
    await setAutoAccept(true);
    expect((await shop.place()).status).toBe('RECEIVED');
    expect(await history()).toEqual(['RECEIVED CUSTOMER']);

    asaas.pay(asaas.payments[0]!.id);
    await hearPaid('evt_1');
    expect(await history()).toEqual(['RECEIVED CUSTOMER', 'ACCEPTED SYSTEM']);

    // Moved back by the shop, a second hearing of the same payment does not accept it over their head.
    await shop.call('PATCH', '/api/stores/lessari/orders/1/status', shop.owner, { status: 'RECEIVED' });
    await hearPaid('evt_2');
    expect((await shop.panelOrder()).status).toBe('RECEIVED');
  });

  it('leaves a paid order for the shop when the setting is off', async () => {
    await shop.place();
    asaas.pay(asaas.payments[0]!.id);
    await hearPaid('evt_1');
    expect(await shop.panelOrder()).toMatchObject({ status: 'RECEIVED', payment: { status: 'RECEIVED' } });
  });

  it('leaves a delivery whose fee is not agreed for the shop, who has to say it', async () => {
    await setAutoAccept(true);
    await shop.call('POST', '/api/stores/lessari/customer/addresses', shop.shopper, { zipCode: '01310-930', street: 'Av. Paulista', number: '1000', neighborhood: 'Bela Vista', city: 'São Paulo', state: 'SP' });

    expect(await shop.place({ ...OFFLINE, fulfillment: 'DELIVERY' })).toMatchObject({ status: 'RECEIVED', deliveryFeeCents: null });
  });

  it('says a person accepted what a person accepted', async () => {
    await shop.place(OFFLINE);
    await shop.call('PATCH', '/api/stores/lessari/orders/1/status', shop.owner, { status: 'ACCEPTED' });
    expect(await listed()).toMatchObject({ status: 'ACCEPTED', autoAccepted: false });
  });
});
