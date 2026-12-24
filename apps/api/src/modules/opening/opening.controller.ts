// Nest
import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';

// Types
import type { StoreOpening } from '@harness-monorepo/contracts';
import type { AuthenticatedUser } from '../auth/auth.decorators.js';

// App
import { CurrentUser } from '../auth/auth.decorators.js';
import { OpeningScheduleDto, OpeningSwitchDto } from './dto/opening.dto.js';
import { StoreOpeningResponse } from './dto/opening.response.js';
import { OpeningService } from './opening.service.js';

/** When the shop takes orders, as its owner sets it: the week's hours, and opening or closing by hand. */
@ApiTags('opening')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'AUTH_UNAUTHENTICATED' })
@ApiNotFoundResponse({ description: 'STORE_NOT_FOUND' })
@ApiForbiddenResponse({ description: 'STORE_FORBIDDEN' })
@Controller('stores/:storeSlug/opening')
export class OpeningController {
  constructor(private readonly opening: OpeningService) {}

  @Get()
  @ApiOperation({ summary: 'The hours, the switch, and whether the shop is open now — always open until first saved' })
  @ApiOkResponse({ type: StoreOpeningResponse })
  read(@Param('storeSlug') storeSlug: string, @CurrentUser() current: AuthenticatedUser): Promise<StoreOpening> {
    return this.opening.read(storeSlug, current.id);
  }

  @Put('schedule')
  @ApiOperation({ summary: "Save the week's hours, whole. The switch stays as it is" })
  @ApiOkResponse({ type: StoreOpeningResponse })
  @ApiBadRequestResponse({ description: 'OPENING_INVALID' })
  saveSchedule(@Param('storeSlug') storeSlug: string, @CurrentUser() current: AuthenticatedUser, @Body() dto: OpeningScheduleDto): Promise<StoreOpening> {
    return this.opening.saveSchedule(storeSlug, current.id, dto);
  }

  @Put('switch')
  @ApiOperation({ summary: 'Open or close the shop by hand, over its hours' })
  @ApiOkResponse({ type: StoreOpeningResponse })
  @ApiBadRequestResponse({ description: 'OPENING_INVALID · OPENING_DURATION_REQUIRED' })
  turn(@Param('storeSlug') storeSlug: string, @CurrentUser() current: AuthenticatedUser, @Body() dto: OpeningSwitchDto): Promise<StoreOpening> {
    return this.opening.turn(storeSlug, current.id, dto);
  }
}
