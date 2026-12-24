// Nest
import { Module } from '@nestjs/common';

// App
import { AsaasAcceptance } from './asaas/asaas-acceptance.js';
import { AsaasApproval } from './asaas/asaas-approval.service.js';
import { AsaasCharges } from './asaas/asaas-charges.service.js';
import { AsaasClient } from './asaas/asaas.client.js';
import { AsaasController } from './asaas/asaas.controller.js';
import { AsaasConnectionService } from './asaas/asaas-connection.service.js';
import { AsaasHttpClient } from './asaas/asaas-http.client.js';
import { AsaasSettingsController } from './asaas/asaas-settings.controller.js';
import { AsaasSettingsService } from './asaas/asaas-settings.service.js';
import { AsaasWebhookDoor } from './asaas/asaas-webhook-door.js';
import { AsaasWebhookKeeper } from './asaas/asaas-webhook-keeper.js';
import { CarrierGapsService } from './carrier-gaps.service.js';
import { StoresModule } from '../stores/stores.module.js';
import { GoogleAnalyticsController } from './google-analytics/google-analytics.controller.js';
import { GoogleAnalyticsService } from './google-analytics/google-analytics.service.js';
import { CarrierQuotes } from './melhor-envio/carrier-quote.service.js';
import { OrderLabelsController } from './melhor-envio/labels/order-labels.controller.js';
import { OrderLabels } from './melhor-envio/labels/order-labels.service.js';
import { MelhorEnvioClient } from './melhor-envio/melhor-envio.client.js';
import { MelhorEnvioCallbackController, MelhorEnvioController } from './melhor-envio/melhor-envio.controller.js';
import { MelhorEnvioRefresher } from './melhor-envio/melhor-envio-refresher.js';
import { MelhorEnvioSettingsController } from './melhor-envio/melhor-envio-settings.controller.js';
import { MelhorEnvioSettingsService } from './melhor-envio/melhor-envio-settings.service.js';
import { MelhorEnvioService } from './melhor-envio/melhor-envio.service.js';
import { MetaConversionsClient } from './meta-pixel/meta-conversions.client.js';
import { MetaConversionsHttpClient } from './meta-pixel/meta-conversions-http.client.js';
import { MetaPixelController } from './meta-pixel/meta-pixel.controller.js';
import { MetaPixelService } from './meta-pixel/meta-pixel.service.js';
import { MetaPurchases } from './meta-pixel/meta-purchases.service.js';
import { UberCheckoutQuotes } from './uber-direct/uber-checkout-quotes.service.js';
import { UberDirectAccounts } from './uber-direct/uber-direct-accounts.service.js';
import { UberDirectClient } from './uber-direct/uber-direct.client.js';
import { UberDirectController } from './uber-direct/uber-direct.controller.js';

/**
 * A shop's own accounts at the third parties that act in its name (BEELINK-182): Melhor Envio now,
 * Asaas next. What they gave the shop is sealed by `secret-vault.ts` and opened nowhere outside this
 * folder (gate `api/sealed-secret-in-integrations`). `MelhorEnvioService` is exported for the
 * shipping tickets, which reach Melhor Envio through its `accessTokenFor`; `CarrierGapsService` for the
 * catalogue, which says which products a carrier cannot quote; `CarrierQuotes` for the shipping quote,
 * which lists the carriers beside the shop's own delivery (BEELINK-185). An order's label is bought
 * from the shop's wallet here too (BEELINK-187). A shop's Asaas account is connected with its own
 * key (BEELINK-202), through `AsaasClient` — a port, bound here to Asaas over HTTP — and how the shop
 * is paid through it is kept beside the connection (BEELINK-203). `AsaasAcceptance` and `AsaasCharges` are
 * exported for the payments (BEELINK-204): what a shop takes now, and its charges by the shop's id —
 * neither takes nor answers a key. For the shop's webhook (BEELINK-206): `AsaasWebhookDoor` says whose
 * token a request carries, `AsaasWebhookKeeper` keeps the webhook sending and the key in use, and
 * `AsaasConnectionService` is exported for its `beforeKeyLeaves` alone. `AsaasApproval` is exported for
 * the payments too (BEELINK-278): a charge Asaas refused makes it ask whether the account is approved.
 * A shop's Meta Pixel (BEELINK-269) is kept here as well: its ID, public and never sealed, and the
 * Conversions API token its purchases are told to Meta with from the server (BEELINK-274), sealed and
 * opened under `meta-pixel/` alone. `MetaConversionsClient` is a port, bound here to Meta over HTTP;
 * `MetaPurchases` pays what `owePurchase` wrote, on its own clock. A shop's Google Analytics
 * (BEELINK-301) is kept the same way, by its measurement ID alone: public, and never sealed. A shop's Uber
 * Direct account is kept by its three keys, sealed: `UberCheckoutQuotes` prices an address for the
 * checkout, and `UberDirectAccounts` and `UberDirectClient` are exported for the couriers an order calls.
 */
@Module({
  imports: [StoresModule],
  controllers: [MelhorEnvioController, MelhorEnvioCallbackController, MelhorEnvioSettingsController, OrderLabelsController, AsaasController, AsaasSettingsController, MetaPixelController, GoogleAnalyticsController, UberDirectController],
  providers: [
    MelhorEnvioClient,
    MelhorEnvioService,
    MelhorEnvioRefresher,
    MelhorEnvioSettingsService,
    CarrierGapsService,
    CarrierQuotes,
    OrderLabels,
    { provide: AsaasClient, useClass: AsaasHttpClient },
    AsaasConnectionService,
    AsaasSettingsService,
    AsaasAcceptance,
    AsaasApproval,
    AsaasCharges,
    AsaasWebhookDoor,
    AsaasWebhookKeeper,
    { provide: MetaConversionsClient, useClass: MetaConversionsHttpClient },
    MetaPixelService,
    MetaPurchases,
    GoogleAnalyticsService,
    UberDirectClient,
    UberDirectAccounts,
    UberCheckoutQuotes,
  ],
  exports: [MelhorEnvioService, MelhorEnvioSettingsService, CarrierGapsService, CarrierQuotes, MelhorEnvioClient, AsaasAcceptance, AsaasApproval, AsaasCharges, AsaasConnectionService, AsaasWebhookDoor, AsaasWebhookKeeper, MetaPurchases, UberDirectClient, UberDirectAccounts, UberCheckoutQuotes],
})
export class IntegrationsModule {}
