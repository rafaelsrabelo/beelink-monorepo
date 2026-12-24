// Nest
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { RouteConfig } from '@nestjs/platform-fastify';
import { ApiBadGatewayResponse, ApiBadRequestResponse, ApiBearerAuth, ApiConflictResponse, ApiForbiddenResponse, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags, ApiTooManyRequestsResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';

// Types
import type { UberDirectConnection } from '@harness-monorepo/contracts';

// App
import { env } from '../../../shared/config/env.js';
import type { AuthenticatedUser } from '../../auth/auth.decorators.js';
import { CurrentUser } from '../../auth/auth.decorators.js';
import { UberDirectConnectDto, UberDirectConnectionResponse } from './dto/uber-direct.dto.js';
import { UberDirectAccounts } from './uber-direct-accounts.service.js';

/** Connecting presents a credential: unlimited, anyone signed in could try leaked keys at Uber through it. */
const rateLimit = { max: env.AUTH_RATE_LIMIT_MAX, timeWindow: env.AUTH_RATE_LIMIT_WINDOW };

/** A shop's own Uber Direct account, as its owner connects it. Closed, like every panel route. */
@ApiTags('integrations')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'AUTH_UNAUTHENTICATED' })
@ApiNotFoundResponse({ description: 'STORE_NOT_FOUND' })
@ApiForbiddenResponse({ description: 'STORE_FORBIDDEN' })
@Controller('stores/:storeSlug/integrations/uber-direct')
export class UberDirectController {
  constructor(private readonly accounts: UberDirectAccounts) {}

  @Get()
  @ApiOperation({ summary: "The shop's Uber Direct connection — never the keys" })
  @ApiOkResponse({ type: UberDirectConnectionResponse })
  connection(@Param('storeSlug') storeSlug: string, @CurrentUser() current: AuthenticatedUser): Promise<UberDirectConnection> {
    return this.accounts.connection(storeSlug, current.id);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @RouteConfig({ rateLimit })
  @ApiOperation({ summary: "Connect with the three keys of the shop's Uber Direct account, or replace them: tried at Uber, then sealed" })
  @ApiOkResponse({ type: UberDirectConnectionResponse })
  @ApiBadRequestResponse({ description: 'UBER_KEYS_INVALID · INTEGRATION_KEY_INVALID' })
  @ApiConflictResponse({ description: 'UBER_DELIVERY_ACTIVE' })
  @ApiBadGatewayResponse({ description: 'INTEGRATION_UNREACHABLE' })
  @ApiServiceUnavailableResponse({ description: 'INTEGRATION_UNAVAILABLE' })
  @ApiTooManyRequestsResponse({ description: 'Too many attempts from this address' })
  connect(@Param('storeSlug') storeSlug: string, @CurrentUser() current: AuthenticatedUser, @Body() dto: UberDirectConnectDto): Promise<UberDirectConnection> {
    return this.accounts.connect(storeSlug, current.id, dto);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Disconnect: the keys are deleted' })
  @ApiNoContentResponse()
  @ApiConflictResponse({ description: 'UBER_DELIVERY_ACTIVE' })
  disconnect(@Param('storeSlug') storeSlug: string, @CurrentUser() current: AuthenticatedUser): Promise<void> {
    return this.accounts.disconnect(storeSlug, current.id);
  }
}
