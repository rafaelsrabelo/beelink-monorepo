import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// App
import { UberDirectClient, UberRefused, UberUnreachable, type UberDeliveryRequest, type UberPlace } from './uber-direct.client.js';

const access = { customerId: 'cus-1', accessToken: 'token-1' };
const shop: UberPlace = { street: 'Rua Augusta, 1500', complement: null, city: 'São Paulo', state: 'SP', zipCode: '01304-001', point: { latitude: -23.55, longitude: -46.65 } };
const home: UberPlace = { street: 'Av. Paulista, 1000', complement: 'Apto 12', city: 'São Paulo', state: 'SP', zipCode: '01310-930', point: null };

const request: UberDeliveryRequest = {
  quoteId: 'dqt_1',
  pickup: { ...shop, name: 'Loja', phone: '+5511999998888', notes: null },
  dropoff: { ...home, name: 'Bia', phone: '+5511988887777', notes: 'Portão azul' },
  items: [{ name: 'Blusa', quantity: 2, priceCents: 5000 }],
  reference: '#7',
  totalCents: 10_000,
  idempotencyKey: 'beelink-1-1',
  simulated: false,
};

describe('UberDirectClient', () => {
  const fetchMock = vi.fn();
  let client = new UberDirectClient();
  const answer = (body: unknown, status = 200) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  const sent = (index = 0) => {
    const [url, init] = fetchMock.mock.calls[index] as [string, { method: string; headers: Record<string, string>; body?: string | URLSearchParams }];
    return { url, ...init };
  };

  beforeEach(() => {
    fetchMock.mockReset();
    client = new UberDirectClient();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('asks for a token with the client credentials, form-encoded', async () => {
    answer({ access_token: 'abc', expires_in: 2_592_000 });

    expect(await client.token({ customerId: 'cus-1', clientId: 'id', clientSecret: 'secret' })).toEqual({ accessToken: 'abc', expiresInSeconds: 2_592_000 });
    expect(sent().url).toBe('https://auth.uber.com/oauth/v2/token');
    expect(Object.fromEntries(sent().body as URLSearchParams)).toEqual({ client_id: 'id', client_secret: 'secret', grant_type: 'client_credentials', scope: 'eats.deliveries' });
  });

  it("quotes at the shop's own customer, and reads the price, the minutes and the end", async () => {
    answer({ id: 'dqt_1', fee: 1290, duration: 34, expires: '2026-12-24T15:15:00Z' });

    expect(await client.quote(access, shop, home)).toEqual({ id: 'dqt_1', feeCents: 1290, minutes: 34, expiresAt: new Date('2026-12-24T15:15:00Z') });
    expect(sent().url).toBe('https://api.uber.com/v1/customers/cus-1/delivery_quotes');
    expect(sent().headers).toMatchObject({ authorization: 'Bearer token-1' });
    const body = JSON.parse(sent().body as string);
    expect(JSON.parse(body.dropoff_address)).toEqual({ street_address: ['Av. Paulista, 1000', 'Apto 12'], city: 'São Paulo', state: 'SP', zip_code: '01310-930', country: 'BR' });
    // A point of ours streets away would change the distance, and the price.
    expect(body).not.toHaveProperty('pickup_latitude');
  });

  it('sends the points once Uber cannot place the addresses, and calls the courier as it quoted', async () => {
    answer({ code: 'unknown_location' }, 400);
    answer({ id: 'dqt_1', fee: 1290 });
    expect(await client.quote(access, shop, home)).toMatchObject({ id: 'dqt_1', feeCents: 1290 });
    expect(JSON.parse(sent(1).body as string)).toMatchObject({ pickup_latitude: -23.55, pickup_longitude: -46.65 });

    answer({ id: 'del_1', status: 'pending' });
    await client.create(access, request);
    expect(JSON.parse(sent(2).body as string)).toMatchObject({ quote_id: 'dqt_1', pickup_latitude: -23.55 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('asks once when the refusal is not about the place, or there is no point to add', async () => {
    answer({ code: 'customer_suspended' }, 402);
    await expect(client.quote(access, shop, home)).rejects.toMatchObject({ code: 'customer_suspended' });
    answer({ code: 'unknown_location' }, 400);
    await expect(client.quote(access, { ...shop, point: null }, home)).rejects.toMatchObject({ code: 'unknown_location' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('never takes an answer without a price for a free delivery', async () => {
    answer({ id: 'dqt_1' });
    await expect(client.quote(access, shop, home)).rejects.toBeInstanceOf(UberUnreachable);
  });

  it('calls a courier with the quote and the key that keeps it from being called twice', async () => {
    answer({ id: 'del_1', status: 'pickup', fee: 1290, tracking_url: 'https://delivery.uber.com/orders/1', courier: { name: 'João', phone_number: '+5511977776666', vehicle_type: 'motorcycle' } });

    expect(await client.create(access, request)).toEqual({
      id: 'del_1',
      status: 'PICKUP',
      feeCents: 1290,
      trackingUrl: 'https://delivery.uber.com/orders/1',
      courier: { name: 'João', phone: '+5511977776666', vehicle: 'motorcycle', plate: null },
      pickupEta: null,
      dropoffEta: null,
    });
    const body = JSON.parse(sent().body as string);
    expect(body).toMatchObject({ quote_id: 'dqt_1', idempotency_key: 'beelink-1-1', manifest_reference: '#7', manifest_total_value: 10_000, dropoff_notes: 'Portão azul', undeliverable_action: 'return' });
    expect(body).not.toHaveProperty('test_specifications');
  });

  it("asks for Uber's simulated courier with test keys only", async () => {
    answer({ id: 'del_1', status: 'pending' });
    await client.create(access, { ...request, simulated: true });
    expect(JSON.parse(sent().body as string)).toMatchObject({ test_specifications: { robo_courier_specification: { mode: 'auto' } } });
  });

  it('says a status it does not know as unknown, not as another', async () => {
    answer({ id: 'del_1', status: 'teleported' });
    expect((await client.delivery(access, 'del_1')).status).toBeNull();
  });

  it("tells Uber's no from no answer, and names the delivery a duplicate stands for", async () => {
    answer({ code: 'duplicate_delivery', message: 'dup', metadata: { delivery_id: 'del_9' } }, 409);
    await expect(client.create(access, request)).rejects.toMatchObject({ status: 409, code: 'duplicate_delivery', deliveryId: 'del_9' });
    answer({ error: 'invalid_client' }, 401);
    await expect(client.token({ customerId: 'c', clientId: 'i', clientSecret: 'very-secret' })).rejects.toSatisfy((error: unknown) => error instanceof UberRefused && error.code === 'invalid_client' && !error.message.includes('very-secret'));
    for (const status of [429, 500, 503]) {
      answer({}, status);
      await expect(client.delivery(access, 'del_1')).rejects.toBeInstanceOf(UberUnreachable);
    }
    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    await expect(client.delivery(access, 'del_1')).rejects.toBeInstanceOf(UberUnreachable);
  });
});
