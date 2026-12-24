// Nest
import { ConflictException, Injectable } from '@nestjs/common';

// Types
import type { UberDeliveryModel } from '../../generated/prisma/models.js';

// App
import { PrismaService } from '../../shared/prisma/prisma.service.js';
import { UBER_ACTIVE, UberDirectAccounts } from '../integrations/uber-direct/uber-direct-accounts.service.js';
import { UberDirectClient, type UberDeliveryState } from '../integrations/uber-direct/uber-direct.client.js';
import { OrdersService } from '../orders/orders.service.js';
import { RealtimePublisher } from '../realtime/realtime-publisher.js';

export const isActive = (status: UberDeliveryModel['status']): boolean => (UBER_ACTIVE as readonly string[]).includes(status);

/** Where the courier's progress takes the order: picked up is on its way, delivered is delivered. */
const MOVES = { PICKED_UP: 'OUT_FOR_DELIVERY', DROPOFF: 'OUT_FOR_DELIVERY', DELIVERED: 'DELIVERED' } as const;

const cut = (value: string | null | undefined, length: number) => value?.slice(0, length) ?? null;

/** Uber's word on a delivery, as its row keeps it. What Uber left out stays as it was known. */
export function factsOf(state: UberDeliveryState) {
  return {
    ...(state.status ? { status: state.status } : {}),
    ...(state.feeCents !== null ? { feeCents: state.feeCents } : {}),
    ...(state.trackingUrl && state.trackingUrl.length <= 500 ? { trackingUrl: state.trackingUrl } : {}),
    ...(state.courier ? { courierName: cut(state.courier.name, 120), courierPhone: cut(state.courier.phone, 40), courierVehicle: cut(state.courier.vehicle, 40), courierPlate: cut(state.courier.plate, 20) } : {}),
    ...(state.pickupEta ? { pickupEta: state.pickupEta } : {}),
    ...(state.dropoffEta ? { dropoffEta: state.dropoffEta } : {}),
    checkedAt: new Date(),
  };
}

/**
 * The one way a call's progress is learned of: Uber asked, and its answer written. No webhook — each
 * shop would have to register it by hand at its own account.
 */
@Injectable()
export class UberDeliverySync {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: UberDirectAccounts,
    private readonly uber: UberDirectClient,
    private readonly orders: OrdersService,
    private readonly realtime: RealtimePublisher,
  ) {}

  async read(row: UberDeliveryModel): Promise<void> {
    const state = await this.accounts.using(row.storeId, (access) => this.uber.delivery(access, row.providerId));
    await this.apply(row, state);
  }

  /** Written only while the row still is that call, and has not ended: an answer that arrives late changes nothing. */
  async apply(row: UberDeliveryModel, state: UberDeliveryState): Promise<void> {
    const { count } = await this.prisma.uberDelivery.updateMany({ where: { orderId: row.orderId, providerId: row.providerId, status: { in: [...UBER_ACTIVE] } }, data: factsOf(state) });
    if (count === 0) return;

    const status = state.status ?? row.status;
    const order = await this.prisma.order.findUniqueOrThrow({ where: { id: row.orderId }, select: { number: true } });
    if (status in MOVES) {
      await this.orders.moveByCarrier(row.storeId, order.number, MOVES[status as keyof typeof MOVES]).catch((error: unknown) => {
        // An order the shop cancelled stays cancelled, whatever becomes of its courier.
        if (!(error instanceof ConflictException)) throw error;
      });
    }
    // The link of a courier who is not coming leads the customer nowhere.
    if (status === 'CANCELLED' || status === 'RETURNED') await this.prisma.orderDelivery.updateMany({ where: { orderId: row.orderId, trackingUrl: state.trackingUrl ?? row.trackingUrl }, data: { trackingUrl: null } });
    if (status !== row.status) this.realtime.publish({ storeId: row.storeId, customerId: null }, { type: 'order.courier', orderNumber: order.number });
  }
}
