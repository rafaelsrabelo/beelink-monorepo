// Nest
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { RouteConfig } from '@nestjs/platform-fastify';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

// Types
import type { CustomerOrder, CustomerOrderPage, CustomerReorder, OrderQuote } from '@harness-monorepo/contracts';

// App
import { env } from '../../shared/config/env.js';
import { Public } from '../auth/auth.decorators.js';
import { OpenWhileLocked } from '../billing/page-lock.decorators.js';
import { CustomerAuthGuard, type AuthenticatedCustomer } from '../customers/customer-auth.guard.js';
import type { Buyer } from '../customers/buyers.service.js';
import { CurrentBuyer, CurrentCustomer, OpenToPurchase } from '../customers/customer.decorators.js';
import { CustomerOrdersService } from './customer-orders.service.js';
import { CustomerOrderPageResponse, CustomerOrderResponse, CustomerReorderResponse, ListCustomerOrdersDto, PlaceCustomerOrderDto } from './dto/customer-order.dto.js';
import { CustomerOrderQuoteDto, OrderQuoteResponse } from './dto/order-quote.dto.js';
import { OrderNumberPipe } from './order-number.pipe.js';
import { OrderQuotes } from './order-quote.service.js';

/** Keyed by address: a valid account does not get to fill a shop's panel from a script. */
const rateLimit = { max: env.CUSTOMER_ORDER_RATE_LIMIT_MAX, timeWindow: env.CUSTOMER_ORDER_RATE_LIMIT_WINDOW };

/**
 * The quote says whether a coupon's code exists: a bucket of its own, so pricing never spends an
 * order's — and a small one, so a cart with no code is priced at `customer/cart/quote` instead
 * (BEELINK-245), which answers nothing about codes and spends none of these.
 */
const quoteRateLimit = { max: env.CUSTOMER_QUOTE_RATE_LIMIT_MAX, timeWindow: env.CUSTOMER_QUOTE_RATE_LIMIT_WINDOW };

/**
 * A shopper's orders at a shop — their own, including those the shop registered for them. `@Public()`
 * to the global guard, which refuses a shopper's token by design, and closed by `CustomerAuthGuard`,
 * which refuses a shopkeeper's.
 *
 * At a shop whose page stopped paying (BEELINK-223) the customer keeps reading and cancelling what
 * they already ordered; pricing, reordering and ordering anew are its shop window's, which is closed.
 */
@ApiTags('customers')
@ApiBearerAuth()
@ApiNotFoundResponse({ description: "STORE_NOT_FOUND · ORDER_NOT_FOUND — another customer's order is not found, never forbidden" })
@ApiUnauthorizedResponse({ description: "AUTH_UNAUTHENTICATED — no shopper's token, a shopkeeper's, or another shop's" })
@Public()
@UseGuards(CustomerAuthGuard)
@Controller('stores/:storeSlug/customer/orders')
export class CustomerOrdersController {
  constructor(
    private readonly orders: CustomerOrdersService,
    private readonly quotes: OrderQuotes,
  ) {}

  @Get()
  @OpenWhileLocked()
  @ApiOperation({ summary: "The shopper's orders at this shop, most recent first, with the count of each tab" })
  @ApiOkResponse({ type: CustomerOrderPageResponse })
  list(
    @Param('storeSlug') storeSlug: string,
    @CurrentCustomer() customer: AuthenticatedCustomer,
    @Query() query: ListCustomerOrdersDto,
  ): Promise<CustomerOrderPage> {
    return this.orders.list(storeSlug, customer.userId, query);
  }

  @Get(':number')
  @OpenToPurchase()
  @OpenWhileLocked()
  @ApiOperation({ summary: "One of the shopper's orders: its lines, totals, address, payment and timeline" })
  @ApiOkResponse({ type: CustomerOrderResponse })
  get(
    @Param('storeSlug') storeSlug: string,
    @CurrentBuyer() buyer: Buyer,
    @Param('number', OrderNumberPipe) number: number,
  ): Promise<CustomerOrder> {
    return this.orders.get(storeSlug, buyer, number);
  }

  @Get(':number/reorder')
  @ApiOperation({ summary: "One of the shopper's orders against today's catalogue: the lines that go back into the cart, and those that stay out and why" })
  @ApiOkResponse({ type: CustomerReorderResponse })
  reorder(
    @Param('storeSlug') storeSlug: string,
    @CurrentCustomer() customer: AuthenticatedCustomer,
    @Param('number', OrderNumberPipe) number: number,
  ): Promise<CustomerReorder> {
    return this.orders.reorder(storeSlug, customer.userId, number);
  }

  @Post(':number/cancel')
  @OpenWhileLocked()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an order the shop has not accepted yet; its stock goes back' })
  @ApiOkResponse({ type: CustomerOrderResponse })
  @ApiConflictResponse({ description: 'ORDER_NOT_CANCELLABLE — accepted or further along: the shop cancels it now · ORDER_CANCELLED — already cancelled · ORDER_PAID — a paid order is not cancelled until it is refunded' })
  cancel(
    @Param('storeSlug') storeSlug: string,
    @CurrentCustomer() customer: AuthenticatedCustomer,
    @Param('number', OrderNumberPipe) number: number,
  ): Promise<CustomerOrder> {
    return this.orders.cancel(storeSlug, customer.userId, number);
  }

  @Post('quote')
  @OpenToPurchase()
  @RouteConfig({ rateLimit: quoteRateLimit })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "The cart as the shopper's order would be priced, and whether the coupon they typed is taken — with the reason when it is not" })
  @ApiOkResponse({ type: OrderQuoteResponse })
  @ApiBadRequestResponse({ description: 'ORDER_VARIANT_INVALID · ORDER_ITEM_DUPLICATE · ORDER_KIT_INVALID · ORDER_TOTAL_TOO_LARGE' })
  @ApiTooManyRequestsResponse({ description: 'Too many quotes from this address' })
  quote(@Param('storeSlug') storeSlug: string, @CurrentBuyer() buyer: Buyer, @Body() dto: CustomerOrderQuoteDto): Promise<OrderQuote> {
    return this.quotes.forCustomer(storeSlug, buyer, dto);
  }

  @Post()
  @OpenToPurchase()
  @RouteConfig({ rateLimit })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: "Place the cart as the shopper's order; it starts received, numbered and priced here — and, paid online, charged at the shop's Asaas account once it is written" })
  @ApiCreatedResponse({ type: CustomerOrderResponse })
  @ApiBadRequestResponse({
    description: 'ORDER_DELIVERY_ADDRESS_MISSING · ORDER_ADDRESS_NOT_FOUND · ORDER_VARIANT_INVALID · ORDER_ITEM_DUPLICATE · ORDER_KIT_INVALID · ORDER_PAYMENT_NOT_ACCEPTED — the channel, the way or the instalments are not what the shop takes now · ORDER_PAYER_DOCUMENT_MISSING · ORDER_TOTAL_TOO_LARGE',
  })
  @ApiConflictResponse({ description: 'ORDER_SHOP_CLOSED — `details` is `PublicOpening` · ORDER_STOCK_INSUFFICIENT — `details` is `OrderStockDetails` · ORDER_COUPON_REFUSED — `details` is `OrderCouponRefusedDetails` · ORDER_PAYMENT_BELOW_MINIMUM — `details` is `OrderPaymentBelowMinimumDetails`' })
  @ApiTooManyRequestsResponse({ description: 'Too many orders from this address' })
  place(
    @Param('storeSlug') storeSlug: string,
    @CurrentBuyer() buyer: Buyer,
    @Body() dto: PlaceCustomerOrderDto,
  ): Promise<CustomerOrder> {
    return this.orders.place(storeSlug, buyer, dto);
  }
}
