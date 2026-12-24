// Nest
import { BadGatewayException, BadRequestException, ConflictException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

// Types
import type { UberDirectConnection, UberDirectConnectPayload, UberDirectErrorCode } from '@harness-monorepo/contracts';

// App
import { env } from '../../../shared/config/env.js';
import { PrismaService } from '../../../shared/prisma/prisma.service.js';
import { StoresService } from '../../stores/stores.service.js';
import { integrationError } from '../integrations.constants.js';
import { open, seal, vaultKeyOf } from '../secret-vault.js';
import { UberDirectClient, UberRefused, UberUnreachable, type UberAccess, type UberKeys } from './uber-direct.client.js';

const PROVIDER = 'UBER_DIRECT' as const;
const READ = { status: true, secretSealed: true, testMode: true, connectedAt: true } as const;
/** A token is renewed this long before its end. */
const RENEW_BEFORE_MS = 60 * 60 * 1000;

/** The statuses a courier is still on the way in. */
export const UBER_ACTIVE = ['PENDING', 'PICKUP', 'PICKED_UP', 'DROPOFF'] as const;
/** Past it, a call Uber never told the end of is nobody's any more: it is not asked about, and holds nothing. */
export const UBER_ACTIVE_FOR_MS = 48 * 60 * 60 * 1000;

interface Row {
  status: 'CONNECTED' | 'NEEDS_RECONNECT';
  secretSealed: string;
  testMode: boolean;
  connectedAt: Date;
}

export function uberError(errorCode: UberDirectErrorCode, message: string, details?: object) {
  return { errorCode, message, ...(details ? { details } : {}) };
}

const vaultKey = (): Buffer | null => (env.INTEGRATIONS_SECRET_KEY ? vaultKeyOf(env.INTEGRATIONS_SECRET_KEY) : null);

/** Uber's no to the access itself, not to what was asked with it. */
const accessRefused = (error: unknown): boolean => error instanceof UberRefused && (error.status === 401 || error.code === 'invalid_client' || error.code === 'unauthorized_client');

function connectionOf(row: Row | null): UberDirectConnection {
  return { available: vaultKey() !== null, status: row?.status ?? 'DISCONNECTED', testMode: row?.testMode ?? false, connectedAt: row?.connectedAt.toISOString() ?? null };
}

/**
 * A shop's own Uber Direct account: the three keys its owner pastes, checked at Uber and sealed, and
 * the one door the rest of the API reaches Uber through — `using`, which hands over a token and
 * never the keys. Uber charges the shop; bee-link pays for nothing here.
 */
@Injectable()
export class UberDirectAccounts {
  private readonly logger = new Logger(UberDirectAccounts.name);
  /** By shop, with the sealed keys the token was given for: other keys never find it. Uber limits token requests, and one lasts 30 days. */
  private readonly tokens = new Map<string, { sealed: string; access: UberAccess; until: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly stores: StoresService,
    private readonly uber: UberDirectClient,
  ) {}

  async connection(storeSlug: string, userId: string): Promise<UberDirectConnection> {
    return connectionOf(await this.row(await this.stores.ownedStoreId(storeSlug, userId)));
  }

  /** The keys are tried before anything saved is touched: a mistyped one leaves the shop as it was. */
  async connect(storeSlug: string, userId: string, payload: UberDirectConnectPayload): Promise<UberDirectConnection> {
    const storeId = await this.stores.ownedStoreId(storeSlug, userId);
    const key = vaultKey();
    if (!key) throw new ServiceUnavailableException(integrationError('INTEGRATION_UNAVAILABLE', 'This deployment cannot keep the keys'));
    await this.refuseWhileActive(storeId);

    const keys: UberKeys = { customerId: payload.customerId, clientId: payload.clientId, clientSecret: payload.clientSecret };
    await this.tryKeys(keys);
    const data = {
      status: 'CONNECTED' as const,
      secretSealed: seal(JSON.stringify(keys), key, { storeId, provider: PROVIDER }),
      testMode: payload.testMode,
      lastError: null,
      connectedAt: new Date(),
    };
    const row = await this.prisma.storeIntegration.upsert({ where: { storeId_provider: { storeId, provider: PROVIDER } }, create: { storeId, provider: PROVIDER, ...data }, update: data, select: READ });
    return connectionOf(row);
  }

  async disconnect(storeSlug: string, userId: string): Promise<void> {
    const storeId = await this.stores.ownedStoreId(storeSlug, userId);
    await this.refuseWhileActive(storeId);
    await this.prisma.storeIntegration.deleteMany({ where: { storeId, provider: PROVIDER } });
    this.tokens.delete(storeId);
  }

  /** Where a shop's account stands, for who only needs to know that. */
  async standing(storeId: string): Promise<{ status: UberDirectConnection['status']; testMode: boolean }> {
    const row = await this.row(storeId);
    return vaultKey() && row ? { status: row.status, testMode: row.testMode } : { status: 'DISCONNECTED', testMode: false };
  }

  /**
   * Runs a call to Uber with the shop's access. An access refused is asked for once more, since a
   * token may be revoked before its end; refused again, the shop is told to connect anew.
   */
  async using<T>(storeId: string, work: (access: UberAccess, account: { testMode: boolean }) => Promise<T>): Promise<T> {
    const row = await this.row(storeId);
    const key = vaultKey();
    if (!row || !key) throw new ConflictException(integrationError('INTEGRATION_NOT_CONNECTED', 'This shop has no Uber Direct account connected'));
    if (row.status !== 'CONNECTED') throw this.needsReconnect();

    const held = this.tokens.get(storeId);
    const known = held && held.sealed === row.secretSealed && held.until > Date.now() ? held.access : null;
    if (known) {
      try {
        return await work(known, row);
      } catch (error) {
        if (!accessRefused(error)) throw error;
        this.tokens.delete(storeId);
      }
    }
    try {
      return await work(await this.renew(storeId, row.secretSealed, key), row);
    } catch (error) {
      if (!accessRefused(error)) throw error;
      this.tokens.delete(storeId);
      this.logger.warn({ storeId }, "Uber no longer accepts a shop's keys");
      // Only the keys refused: ones saved meanwhile are not theirs to mark.
      await this.prisma.storeIntegration.updateMany({ where: { storeId, provider: PROVIDER, secretSealed: row.secretSealed }, data: { status: 'NEEDS_RECONNECT', lastError: (error as Error).message } });
      throw this.needsReconnect();
    }
  }

  private async renew(storeId: string, sealed: string, key: Buffer): Promise<UberAccess> {
    const keys = JSON.parse(open(sealed, key, { storeId, provider: PROVIDER })) as UberKeys;
    const token = await this.uber.token(keys);
    const access = { customerId: keys.customerId, accessToken: token.accessToken };
    this.tokens.set(storeId, { sealed, access, until: Date.now() + token.expiresInSeconds * 1000 - RENEW_BEFORE_MS });
    return access;
  }

  private async tryKeys(keys: UberKeys): Promise<void> {
    try {
      const { accessToken } = await this.uber.token(keys);
      await this.uber.check({ customerId: keys.customerId, accessToken });
    } catch (error) {
      if (error instanceof UberUnreachable) throw new BadGatewayException(integrationError('INTEGRATION_UNREACHABLE', 'Uber did not answer'));
      if (error instanceof UberRefused) throw new BadRequestException(integrationError('INTEGRATION_KEY_INVALID', 'Uber refused these keys'));
      throw error;
    }
  }

  /** A courier on the way is followed, and cancelled, with the keys they were called with — unless Uber stopped accepting those. */
  private async refuseWhileActive(storeId: string): Promise<void> {
    if ((await this.row(storeId))?.status !== 'CONNECTED') return;
    const active = await this.prisma.uberDelivery.count({ where: { storeId, status: { in: [...UBER_ACTIVE] }, requestedAt: { gt: new Date(Date.now() - UBER_ACTIVE_FOR_MS) } } });
    if (active > 0) throw new ConflictException(uberError('UBER_DELIVERY_ACTIVE', 'A courier called with these keys is still on the way'));
  }

  private needsReconnect(): ConflictException {
    return new ConflictException(integrationError('INTEGRATION_NEEDS_RECONNECT', "Uber no longer accepts this shop's keys"));
  }

  private row(storeId: string): Promise<Row | null> {
    return this.prisma.storeIntegration.findUnique({ where: { storeId_provider: { storeId, provider: PROVIDER } }, select: READ });
  }
}
