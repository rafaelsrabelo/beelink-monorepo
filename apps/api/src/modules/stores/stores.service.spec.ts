// Nest
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';

// Types
import type { PrismaService } from '../../shared/prisma/prisma.service.js';
import type { CreateStoreDto, UpdateStoreDto } from './dto/store.dto.js';
import type { StoreGeocoder } from './store-geocoder.service.js';
import type { StoreRow } from './store.mapper.js';

// App
import { StoresService } from './stores.service.js';

const OWNER = '0199a0f1-0000-7000-8000-00000000000a';
const STRANGER = '0199a0f1-0000-7000-8000-00000000000b';
const HOME = '0199a0f1-0000-7000-8000-0000000000aa';

const row = {
  id: '0199a0f1-0000-7000-8000-000000000001',
  ownerId: OWNER,
  slug: 'padaria-do-bairro',
  name: 'Padaria do Bairro',
  type: 'ECOMMERCE',
  description: null,
  logoUrl: null,
  faviconUrl: null,
  bannerImageUrl: null,
  categoryId: null,
  pageVersions: [],
  pages: [],
  integrations: [],
  category: null,
  layoutType: 'DEFAULT',
  colorBackground: '#F0F9FF',
  colorPrimary: '#3B7AF7',
  colorFooter: '#3B7AF7',
  colorHeader: '#3B7AF7',
  whatsappPhone: '5511999998888',
  instagram: null,
  tiktok: null,
  spotify: null,
  youtube: null,
  addressStreet: 'Avenida Paulista',
  addressNumber: '1000',
  addressComplement: null,
  addressNeighborhood: 'Bela Vista',
  addressCity: 'São Paulo',
  addressState: 'SP',
  addressZipCode: '01310930',
  latitude: { toNumber: () => -23.5613 },
  longitude: { toNumber: () => -46.6565 },
  layoutSettings: { showBanner: true, cartPosition: 'bottom-left', legacyKeyNobodyDeclared: 1 },
  paymentMethods: ['MONEY', 'PIX'],
  createdAt: new Date('2026-09-10T12:00:00.000Z'),
  updatedAt: new Date('2026-09-11T12:00:00.000Z'),
} as unknown as StoreRow;

const createDto = {
  name: 'Padaria do Bairro',
  slug: 'padaria-do-bairro',
  type: 'ECOMMERCE',
  socialNetworks: { whatsapp: '5511999998888' },
  address: { street: 'Avenida Paulista', city: 'São Paulo', state: 'SP' },
} as CreateStoreDto;

const address = { street: 'Avenida Paulista', number: '1000', city: 'São Paulo', state: 'SP' };

const updateDto = {
  name: 'Padaria do Bairro',
  type: 'ECOMMERCE',
  layoutType: 'DEFAULT',
  colors: { background: '#F0F9FF', primary: '#3B7AF7', header: '#3B7AF7', footer: '#3B7AF7' },
  socialNetworks: { whatsapp: '5511999998888' },
  address,
  paymentMethods: ['PIX'],
} as UpdateStoreDto;

interface Fakes {
  findUnique: ReturnType<typeof vi.fn>;
  findMany: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  category: ReturnType<typeof vi.fn>;
  locate: ReturnType<typeof vi.fn>;
  /** The bands a new shop opens with, one call per band. */
  seed: ReturnType<typeof vi.fn>;
  /** The home a new shop opens with. */
  home: ReturnType<typeof vi.fn>;
  /** Its first version, which is what a visitor is served. */
  freeze: ReturnType<typeof vi.fn>;
  /** What it owes bee-link: its subscription, opened in trial. */
  trial: ReturnType<typeof vi.fn>;
  /** Whether an address is taken — held now, or left by a page (BEELINK-331). */
  taken: ReturnType<typeof vi.fn>;
  /** The address's lock, taken before it is claimed. */
  lock: ReturnType<typeof vi.fn>;
}

/** Collaborators by hand, the way jwt-auth.guard.spec.ts builds them — no Nest testing module. */
function build(stored: StoreRow | null = row): { service: StoresService; fakes: Fakes } {
  const fakes: Fakes = {
    findUnique: vi.fn().mockResolvedValue(stored),
    findMany: vi.fn().mockResolvedValue([row]),
    create: vi.fn().mockResolvedValue(row),
    update: vi.fn().mockResolvedValue(row),
    category: vi.fn().mockResolvedValue({ id: 'category-1' }),
    locate: vi.fn().mockResolvedValue({ latitude: -23.5613, longitude: -46.6565 }),
    seed: vi.fn().mockResolvedValue({}),
    home: vi.fn().mockResolvedValue({ id: HOME }),
    freeze: vi.fn().mockResolvedValue({ id: 'v1', number: 1, note: null, createdAt: new Date(), author: null }),
    trial: vi.fn().mockResolvedValue({}),
    taken: vi.fn().mockResolvedValue([{ taken: stored !== null }]),
    lock: vi.fn().mockResolvedValue(1),
  };

  const prisma = {
    store: {
      findUnique: fakes.findUnique,
      findUniqueOrThrow: vi.fn().mockResolvedValue(row),
      findMany: fakes.findMany,
      create: fakes.create,
      update: fakes.update,
    },
    storeCategory: { findUnique: fakes.category },
    storeSection: { create: fakes.seed, findMany: vi.fn().mockResolvedValue([]) },
    storePage: { create: fakes.home },
    storeSubscription: { create: fakes.trial },
    storePageVersion: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: fakes.freeze,
    },
    storeSlugHistory: { findUnique: vi.fn().mockResolvedValue(null) },
    // No hours saved: always open.
    storeOpening: { findUnique: vi.fn().mockResolvedValue(null) },
    $queryRaw: fakes.taken,
    $executeRaw: fakes.lock,
    // The callback form, handed the same client: what is asserted is the writes, not the boundary.
    $transaction: vi.fn().mockImplementation((run: (tx: unknown) => unknown) => run(prisma)),
  } as unknown as PrismaService;

  const geocoder = { locate: fakes.locate } as unknown as StoreGeocoder;

  return { service: new StoresService(prisma, geocoder), fakes };
}

describe('StoresService — the ownership rule', () => {
  it('refuses a stranger the shop, and never writes on the way out', async () => {
    const { service, fakes } = build();

    await expect(service.bySlug('padaria-do-bairro', STRANGER)).rejects.toThrow(ForbiddenException);
    await expect(service.update('padaria-do-bairro', STRANGER, updateDto)).rejects.toThrow(ForbiddenException);
    expect(fakes.update).not.toHaveBeenCalled();

    await service.bySlug('padaria-do-bairro', STRANGER).catch((error: ForbiddenException) => {
      expect(error.getResponse()).toMatchObject({ errorCode: 'STORE_FORBIDDEN' });
    });
  });

  it('answers STORE_NOT_FOUND for a slug no shop holds', async () => {
    const { service } = build(null);

    await expect(service.bySlug('nada', OWNER)).rejects.toThrow(NotFoundException);
    await expect(service.update('nada', OWNER, updateDto)).rejects.toThrow(NotFoundException);
  });

  it('lets the owner through', async () => {
    const { service } = build();

    await expect(service.bySlug('padaria-do-bairro', OWNER)).resolves.toMatchObject({ slug: 'padaria-do-bairro' });
  });
});

describe('StoresService.create', () => {
  it('refuses a slug that would shadow a route of the app, before asking the database', async () => {
    const { service, fakes } = build(null);

    await service.create(OWNER, { ...createDto, slug: 'admin' }).catch((error: BadRequestException) => {
      expect(error.getResponse()).toMatchObject({ errorCode: 'STORE_SLUG_RESERVED' });
    });
    expect(fakes.findUnique).not.toHaveBeenCalled();
    expect(fakes.taken).not.toHaveBeenCalled();
  });

  it('reserves `mine`, so no shop can shadow GET /stores/mine', async () => {
    const { service } = build(null);
    await expect(service.create(OWNER, { ...createDto, slug: 'mine' })).rejects.toThrow(BadRequestException);
  });

  it('answers STORE_SLUG_TAKEN when the slug is already a shop', async () => {
    const { service } = build();

    await expect(service.create(OWNER, createDto)).rejects.toThrow(ConflictException);
  });

  it('claims the address under its lock and asks again inside, so an address left meanwhile is not taken (BEELINK-331)', async () => {
    const { service, fakes } = build(null);
    fakes.taken.mockResolvedValueOnce([{ taken: false }]).mockResolvedValueOnce([{ taken: true }]);

    await service.create(OWNER, createDto).catch((error: ConflictException) => {
      expect(error.getResponse()).toMatchObject({ errorCode: 'STORE_SLUG_TAKEN' });
    });
    expect((fakes.lock.mock.calls[0]![0] as readonly string[]).join('')).toMatch(/pg_advisory_xact_lock\(hashtextextended\(/);
    expect(fakes.lock.mock.calls[0]![1]).toBe('store-slug:padaria-do-bairro');
    expect(fakes.create).not.toHaveBeenCalled();
  });

  it('takes the owner from the session, never from the body', async () => {
    const { service, fakes } = build(null);

    await service.create(OWNER, createDto);

    expect(fakes.create.mock.calls[0]?.[0].data.ownerId).toBe(OWNER);
  });

  it('stores the address and the social networks the legacy POST silently dropped', async () => {
    const { service, fakes } = build(null);

    await service.create(OWNER, createDto);

    expect(fakes.create.mock.calls[0]?.[0].data).toMatchObject({
      addressStreet: 'Avenida Paulista',
      addressCity: 'São Paulo',
      addressState: 'SP',
      whatsappPhone: '5511999998888',
    });
  });

  it('leaves the colour columns out when none were sent, so the platform theme is the default', async () => {
    const { service, fakes } = build(null);

    await service.create(OWNER, createDto);

    expect(fakes.create.mock.calls[0]?.[0].data).not.toHaveProperty('colorPrimary');
  });

  /**
   * The page a shop opens with, and the reason it is seeded here: a shop with no products band
   * draws nothing at `/<slug>`, and that state was reported as "tenho produtos, mas não aparece".
   */
  it('opens a new shop with its landing page: the promises band, then its products', async () => {
    const { service, fakes } = build(null);

    await service.create(OWNER, createDto);

    const bands = fakes.seed.mock.calls.map((call) => call[0].data);
    expect(bands.map((band) => band.components.create[0].kind)).toEqual(['BENEFITS', 'PRODUCTS']);
    expect(bands[0].isActive).toBe(true);
    // In the order the shop opened with — the row's, since the create form never asks.
    expect(bands[0].components.create[0].items).toEqual([
      expect.objectContaining({ id: 'money', title: 'Dinheiro' }),
      expect.objectContaining({ id: 'pix', title: 'PIX' }),
    ]);
    // Every component carries the shop's id beside its band's — the read path is scoped by it.
    expect(bands[1].components.create[0].storeId).toBe(row.id);
    // On the shop's home, written first and published: `/<slug>` is served from the first second.
    expect(fakes.home).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ storeId: row.id, kind: 'HOME', slug: null, status: 'PUBLISHED' }) }),
    );
    expect(bands.every((band) => band.pageId === HOME)).toBe(true);
    // And frozen as version 1 by its owner: a new shop is served from the first second.
    expect(fakes.freeze).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ pageId: HOME, storeId: row.id, number: 1, authorId: OWNER }) }),
    );
  });

  /** The second product: a site opens from its template, and asks for no WhatsApp. */
  it('opens a site from its template, with no WhatsApp asked', async () => {
    const { service, fakes } = build(null);

    await service.create(OWNER, { ...createDto, type: 'INSTITUTIONAL', socialNetworks: {} } as CreateStoreDto);

    const bands = fakes.seed.mock.calls.map((call) => call[0].data);
    expect(bands.map((band) => band.name)).toEqual(['Início', 'Serviços', 'Sobre', 'Como funciona', 'Dúvidas', 'Contato']);
    expect(bands.flatMap((band) => band.components.create.map((c: { kind: string }) => c.kind))).not.toContain('PRODUCTS');
    expect(fakes.create.mock.calls[0]?.[0].data.whatsappPhone).toBeNull();
  });

  it('opens a shop from the home model it picked, published like any other', async () => {
    const { service, fakes } = build(null);

    await service.create(OWNER, { ...createDto, template: 'vitrine-com-capa' } as CreateStoreDto);

    const bands = fakes.seed.mock.calls.map((call) => call[0].data);
    // A shop with nothing on its shelf: its name where the cover would be, its promises, the shelf a home needs.
    expect(bands.map((band) => band.components.create[0].kind)).toEqual(['HEADING', 'BENEFITS', 'PRODUCTS']);
    expect(bands[0].components.create[0].title).toBe(createDto.name);
    expect(bands.every((band) => band.pageId === HOME && band.isActive)).toBe(true);
    expect(fakes.freeze).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ pageId: HOME, number: 1 }) }));
  });

  it('opens the shop in trial, counted from the instant its row was created (BEELINK-219)', async () => {
    const { service, fakes } = build(null);

    await service.create(OWNER, createDto);

    // The row was created at 09:00 in Brasília on 10/09: its last day is the 17th, closed at midnight there.
    expect(fakes.trial).toHaveBeenCalledTimes(1);
    expect(fakes.trial).toHaveBeenCalledWith({
      data: { storeId: row.id, status: 'TRIALING', trialStartedAt: row.createdAt, trialEndsAt: new Date('2026-09-18T03:00:00.000Z') },
    });
    expect(fakes.create.mock.calls[0]?.[0].select).toMatchObject({ createdAt: true });
  });

  it('opens no shop whose trial could not be written: the failure leaves the transaction', async () => {
    const { service, fakes } = build(null);
    fakes.trial.mockRejectedValueOnce(new Error('the subscription was refused'));

    await expect(service.create(OWNER, createDto)).rejects.toThrow('the subscription was refused');
    expect(fakes.home).not.toHaveBeenCalled();
    expect(fakes.freeze).not.toHaveBeenCalled();
  });

  it('refuses a shop with no WhatsApp, before writing anything', async () => {
    const { service, fakes } = build(null);

    await expect(
      service.create(OWNER, { ...createDto, socialNetworks: {} } as CreateStoreDto),
    ).rejects.toMatchObject({ response: { errorCode: 'STORE_WHATSAPP_REQUIRED' } });
    expect(fakes.create).not.toHaveBeenCalled();
  });

  it('hides the promises band when a shop opens with nothing to promise', async () => {
    const { service, fakes } = build(null);
    fakes.create.mockResolvedValueOnce({ ...row, paymentMethods: [] });

    await service.create(OWNER, createDto);

    const bands = fakes.seed.mock.calls.map((call) => call[0].data);
    expect(bands[0]).toMatchObject({ isActive: false });
    expect(bands[1]).toMatchObject({ isActive: true });
  });

  it('refuses a category that does not exist', async () => {
    const { service, fakes } = build(null);
    fakes.category.mockResolvedValue(null);

    await service
      .create(OWNER, { ...createDto, categoryId: '0199a0f1-0000-7000-8000-0000000000c1' })
      .catch((error: NotFoundException) => {
        expect(error.getResponse()).toMatchObject({ errorCode: 'STORE_CATEGORY_NOT_FOUND' });
      });
  });
});

describe('StoresService.update', () => {
  it('geocodes only when the address moved', async () => {
    const { service, fakes } = build();

    await service.update('padaria-do-bairro', OWNER, updateDto);
    expect(fakes.locate).not.toHaveBeenCalled();
    expect(fakes.update.mock.calls[0]?.[0].data).not.toHaveProperty('latitude');

    await service.update('padaria-do-bairro', OWNER, {
      ...updateDto,
      address: { ...updateDto.address, city: 'Campinas' },
    });
    expect(fakes.locate).toHaveBeenCalledTimes(1);
    expect(fakes.update.mock.calls[1]?.[0].data).toMatchObject({ latitude: -23.5613 });
  });

  it('clears what the body leaves out, because a PUT replaces rather than patches', async () => {
    const { service, fakes } = build();

    await service.update('padaria-do-bairro', OWNER, { ...updateDto, address: undefined });

    expect(fakes.update.mock.calls[0]?.[0].data).toMatchObject({
      addressStreet: null,
      addressCity: null,
      instagram: null,
      layoutSettings: {},
    });
  });
});

describe("StoresService.update, the picture of the shop's tab (BEELINK-312)", () => {
  it('writes the address it is sent, and clears it when the body leaves it out or sends null', async () => {
    const { service, fakes } = build();

    await service.update('padaria-do-bairro', OWNER, { ...updateDto, faviconUrl: 'https://cdn.exemplo.com/icone.png' });
    await service.update('padaria-do-bairro', OWNER, updateDto);
    await service.update('padaria-do-bairro', OWNER, { ...updateDto, faviconUrl: null });

    expect(fakes.update.mock.calls.map((call) => call[0].data.faviconUrl)).toEqual(['https://cdn.exemplo.com/icone.png', null, null]);
  });
});

describe('StoresService.update, the inactive threshold', () => {
  // The one field a PUT keeps when it is left out: an older client must not reset it to 60.
  it('keeps the stored number when the body leaves it out, and writes it when sent', async () => {
    const { service, fakes } = build();

    await service.update('padaria-do-bairro', OWNER, updateDto);
    await service.update('padaria-do-bairro', OWNER, { ...updateDto, inactiveAfterDays: 90 });

    expect(fakes.update.mock.calls[0]?.[0].data).not.toHaveProperty('inactiveAfterDays');
    expect(fakes.update.mock.calls[1]?.[0].data).toMatchObject({ inactiveAfterDays: 90 });
  });
});

describe('StoresService.update, accepting orders by itself', () => {
  it('keeps the stored choice when the body leaves it out, and writes it when sent', async () => {
    const { service, fakes } = build();

    await service.update('padaria-do-bairro', OWNER, updateDto);
    await service.update('padaria-do-bairro', OWNER, { ...updateDto, autoAcceptOrders: false });

    expect(fakes.update.mock.calls[0]?.[0].data).not.toHaveProperty('autoAcceptOrders');
    expect(fakes.update.mock.calls[1]?.[0].data).toMatchObject({ autoAcceptOrders: false });
  });
});

describe('StoresService.publicBySlug', () => {
  it('serves the storefront shape and nothing an owner alone may read', async () => {
    const { service } = build();

    const store = await service.publicBySlug('padaria-do-bairro');

    expect(Object.keys(store)).not.toContain('ownerId');
    expect(Object.keys(store)).not.toContain('address');
    expect(Object.keys(store)).not.toContain('latitude');
    expect(Object.keys(store)).not.toContain('createdAt');
  });

  it('drops a layout key the contract does not declare rather than failing the shop', async () => {
    const { service } = build();

    const store = await service.publicBySlug('padaria-do-bairro');

    expect(store.layoutSettings).toEqual({ showBanner: true, cartPosition: 'bottom-left' });
  });

  it('answers STORE_NOT_FOUND for a slug no shop holds', async () => {
    const { service } = build(null);

    await expect(service.publicBySlug('nada')).rejects.toThrow(NotFoundException);
  });
});
