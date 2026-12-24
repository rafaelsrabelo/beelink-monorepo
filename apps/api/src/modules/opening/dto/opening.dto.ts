// Nest
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// Libs
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, Matches, Max, Min, ValidateNested } from 'class-validator';

// Types
import type { OpeningErrorCode, OpeningOverride, OpeningSchedulePayload, OpeningSwitchPayload, OpeningWindow, WeekDay } from '@harness-monorepo/contracts';

// App
import { OPENING_OVERRIDES, OPENING_SWITCH_MAX_MINUTES, OPENING_WINDOWS_MAX } from '../opening.constants.js';

/** The code a failed constraint answers, read by `ApiValidationPipe`. */
const answering = { context: { errorCode: 'OPENING_INVALID' satisfies OpeningErrorCode } };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export class OpeningWindowDto implements OpeningWindow {
  @ApiProperty({ minimum: 0, maximum: 6, type: Number, description: '0 is Sunday: the day it opens.' })
  @IsInt(answering)
  @Min(0, answering)
  @Max(6, answering)
  day!: WeekDay;

  @ApiProperty({ example: '18:00' })
  @Matches(TIME, answering)
  opens!: string;

  @ApiProperty({ example: '23:30', description: "At or before `opens`, it is the next day's." })
  @Matches(TIME, answering)
  closes!: string;
}

export class OpeningScheduleDto implements OpeningSchedulePayload {
  @ApiProperty()
  @IsBoolean(answering)
  scheduled!: boolean;

  @ApiProperty({ type: [OpeningWindowDto], maxItems: OPENING_WINDOWS_MAX })
  @IsArray(answering)
  @ArrayMaxSize(OPENING_WINDOWS_MAX, answering)
  @IsObject({ each: true, ...answering })
  @ValidateNested({ each: true })
  @Type(() => OpeningWindowDto)
  windows!: OpeningWindowDto[];
}

export class OpeningSwitchDto implements OpeningSwitchPayload {
  @ApiProperty({ enum: OPENING_OVERRIDES })
  @IsIn(OPENING_OVERRIDES, answering)
  to!: OpeningOverride;

  @ApiPropertyOptional({ minimum: 1, maximum: OPENING_SWITCH_MAX_MINUTES })
  @IsOptional()
  @IsInt(answering)
  @Min(1, answering)
  @Max(OPENING_SWITCH_MAX_MINUTES, answering)
  minutes?: number;

  @ApiPropertyOptional({ description: 'Closing only: until the owner opens it, whatever the hours say.' })
  @IsOptional()
  @IsBoolean(answering)
  untilReopened?: boolean;
}
