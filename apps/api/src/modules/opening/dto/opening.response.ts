// Nest
import { ApiProperty } from '@nestjs/swagger';

// Types
import type { OpeningOverride, OpeningWindow, PublicOpening, StoreOpening, WeekDay } from '@harness-monorepo/contracts';

// App
import { OPENING_OVERRIDES } from '../opening.constants.js';

export class PublicOpeningResponse implements PublicOpening {
  @ApiProperty() open!: boolean;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) opensAt!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) closesAt!: string | null;
}

class OpeningWindowResponse implements OpeningWindow {
  @ApiProperty({ minimum: 0, maximum: 6, type: Number }) day!: WeekDay;
  @ApiProperty({ example: '18:00' }) opens!: string;
  @ApiProperty({ example: '23:30' }) closes!: string;
}

export class StoreOpeningResponse implements StoreOpening {
  @ApiProperty() scheduled!: boolean;
  @ApiProperty({ type: [OpeningWindowResponse] }) windows!: OpeningWindowResponse[];
  @ApiProperty({ enum: OPENING_OVERRIDES, nullable: true }) override!: OpeningOverride | null;
  @ApiProperty({ type: PublicOpeningResponse }) now!: PublicOpeningResponse;
}
