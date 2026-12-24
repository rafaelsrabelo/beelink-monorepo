// Nest
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

// App
import { env } from '../../shared/config/env.js';
import { PrismaService } from '../../shared/prisma/prisma.service.js';
import { UBER_ACTIVE, UBER_ACTIVE_FOR_MS } from '../integrations/uber-direct/uber-direct-accounts.service.js';
import { UberDeliveries } from './uber-deliveries.service.js';
import { UberDeliverySync } from './uber-delivery-sync.js';

/** A courier crosses a city in half an hour: a minute late is on time. */
const PASS_MS = 60_000;
/** Couriers asked about per pass; the rest wait for the next one, the longest unasked first. */
const BATCH = 100;

/**
 * Follows the couriers on the way, order opened or not: what Uber says moves the order. A courier
 * still coming to the shop for an order it cancelled is called off.
 */
@Injectable()
export class UberDeliveryRoutine implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UberDeliveryRoutine.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly deliveries: UberDeliveries,
    private readonly sync: UberDeliverySync,
  ) {}

  onModuleInit(): void {
    // A suite checks when it means to.
    if (env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.tick(), PASS_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** One pass: answers how many couriers it asked about. One shop's failure is its own; the others still go. */
  async checkDue(now: Date): Promise<number> {
    const due = await this.prisma.uberDelivery.findMany({
      where: { status: { in: [...UBER_ACTIVE] }, requestedAt: { gt: new Date(now.getTime() - UBER_ACTIVE_FOR_MS) } },
      orderBy: { checkedAt: 'asc' },
      take: BATCH,
      include: { order: { select: { status: true } } },
    });
    for (const { order, ...row } of due) {
      try {
        // Moved to the end of the line first: one that always fails must not keep the others waiting.
        await this.prisma.uberDelivery.updateMany({ where: { orderId: row.orderId, providerId: row.providerId }, data: { checkedAt: now } });
        if (order.status === 'CANCELLED' && (row.status === 'PENDING' || row.status === 'PICKUP')) await this.deliveries.cancelNow(row);
        else await this.sync.read(row);
      } catch (error) {
        this.logger.warn({ storeId: row.storeId, reason: error instanceof Error ? error.message : 'unknown' }, 'Could not follow a courier at Uber');
      }
    }
    return due.length;
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.checkDue(new Date());
    } catch (error) {
      this.logger.error({ err: error }, 'A pass over the Uber couriers failed');
    } finally {
      this.running = false;
    }
  }
}
