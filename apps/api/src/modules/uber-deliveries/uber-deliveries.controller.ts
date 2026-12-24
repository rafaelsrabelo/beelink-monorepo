// Nest
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { ApiBadGatewayResponse, ApiBearerAuth, ApiConflictResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';

// Types
import type { UberDeliveryOverview, UberDeliveryQuote } from '@harness-monorepo/contracts';

// App
import type { AuthenticatedUser } from '../auth/auth.decorators.js';
import { CurrentUser } from '../auth/auth.decorators.js';
import { OrderNumberPipe } from '../orders/order-number.pipe.js';
import { RequestUberDeliveryDto, UberDeliveryOverviewResponse, UberDeliveryQuoteResponse } from './dto/uber-delivery.dto.js';
import { UberDeliveries } from './uber-deliveries.service.js';

/** An order's Uber courier, called from the panel's order. */
@ApiTags('orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'AUTH_UNAUTHENTICATED' })
@ApiNotFoundResponse({ description: 'STORE_NOT_FOUND · ORDER_NOT_FOUND · UBER_NOT_FOUND' })
@ApiForbiddenResponse({ description: 'STORE_FORBIDDEN' })
@Controller('stores/:storeSlug/orders/:number/uber')
export class UberDeliveriesController {
  constructor(private readonly deliveries: UberDeliveries) {}

  @Get()
  @ApiOperation({ summary: 'The courier last called for the order, and what keeps one from being called' })
  @ApiOkResponse({ type: UberDeliveryOverviewResponse })
  overview(@Param('storeSlug') storeSlug: string, @Param('number', OrderNumberPipe) number: number, @CurrentUser() current: AuthenticatedUser): Promise<UberDeliveryOverview> {
    return this.deliveries.overview(storeSlug, current.id, number);
  }

  @Post('quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'What a courier costs the shop now. Nobody is called' })
  @ApiOkResponse({ type: UberDeliveryQuoteResponse })
  @ApiConflictResponse({ description: 'UBER_NOT_AVAILABLE · UBER_ADDRESS_NOT_SERVED · UBER_ACCOUNT_BLOCKED · UBER_REFUSED · INTEGRATION_NEEDS_RECONNECT' })
  @ApiBadGatewayResponse({ description: 'INTEGRATION_UNREACHABLE' })
  quote(@Param('storeSlug') storeSlug: string, @Param('number', OrderNumberPipe) number: number, @CurrentUser() current: AuthenticatedUser): Promise<UberDeliveryQuote> {
    return this.deliveries.quote(storeSlug, current.id, number);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Call a courier at the price of a quote just seen, charged by Uber to the shop. One already on the way is answered as it stands' })
  @ApiOkResponse({ type: UberDeliveryOverviewResponse })
  @ApiConflictResponse({ description: 'UBER_NOT_AVAILABLE · UBER_QUOTE_EXPIRED · UBER_ADDRESS_NOT_SERVED · UBER_ACCOUNT_BLOCKED · UBER_REFUSED · INTEGRATION_NEEDS_RECONNECT' })
  @ApiBadGatewayResponse({ description: 'INTEGRATION_UNREACHABLE' })
  request(@Param('storeSlug') storeSlug: string, @Param('number', OrderNumberPipe) number: number, @CurrentUser() current: AuthenticatedUser, @Body() dto: RequestUberDeliveryDto): Promise<UberDeliveryOverview> {
    return this.deliveries.request(storeSlug, current.id, number, dto);
  }

  @Delete()
  @ApiOperation({ summary: 'Call the courier off, while Uber allows it: it may charge for one already at the shop' })
  @ApiOkResponse({ type: UberDeliveryOverviewResponse })
  @ApiConflictResponse({ description: 'UBER_NOT_CANCELLABLE · INTEGRATION_NEEDS_RECONNECT' })
  @ApiBadGatewayResponse({ description: 'INTEGRATION_UNREACHABLE' })
  cancel(@Param('storeSlug') storeSlug: string, @Param('number', OrderNumberPipe) number: number, @CurrentUser() current: AuthenticatedUser): Promise<UberDeliveryOverview> {
    return this.deliveries.cancel(storeSlug, current.id, number);
  }
}
