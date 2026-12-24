// Nest
import { Module } from '@nestjs/common';

// App
import { DeliveryModule } from '../delivery/delivery.module.js';
import { IntegrationsModule } from '../integrations/integrations.module.js';
import { OrdersModule } from '../orders/orders.module.js';
import { RealtimePublisherModule } from '../realtime/realtime-publisher.module.js';
import { StoresModule } from '../stores/stores.module.js';
import { UberDeliveriesController } from './uber-deliveries.controller.js';
import { UberDeliveries } from './uber-deliveries.service.js';
import { UberDeliveryRoutine } from './uber-delivery.routine.js';
import { UberDeliverySync } from './uber-delivery-sync.js';

/**
 * An order's courier from the shop's own Uber Direct account. Apart from the integrations, which the
 * orders already reach for the shipping quote: here the orders are moved, so this module needs both.
 */
@Module({
  imports: [StoresModule, IntegrationsModule, DeliveryModule, OrdersModule, RealtimePublisherModule],
  controllers: [UberDeliveriesController],
  providers: [UberDeliveries, UberDeliverySync, UberDeliveryRoutine],
})
export class UberDeliveriesModule {}
