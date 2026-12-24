// Nest
import { ApiProperty } from '@nestjs/swagger';

// Libs
import { Transform } from 'class-transformer';
import { IsBoolean, IsString, Matches } from 'class-validator';

// Types
import type { IntegrationStatus, UberDirectConnection, UberDirectConnectPayload, UberDirectErrorCode } from '@harness-monorepo/contracts';

const answering = { context: { errorCode: 'UBER_KEYS_INVALID' satisfies UberDirectErrorCode } };
/** Visible ASCII and no space: Uber states no shape for its keys. */
const KEY = /^[\x21-\x7e]{8,200}$/;
const trimmed = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class UberDirectConnectDto implements UberDirectConnectPayload {
  @ApiProperty({ description: "The Customer ID of Uber Direct's Developer tab." })
  @Transform(trimmed)
  @IsString(answering)
  @Matches(KEY, answering)
  customerId!: string;

  @ApiProperty()
  @Transform(trimmed)
  @IsString(answering)
  @Matches(KEY, answering)
  clientId!: string;

  @ApiProperty()
  @Transform(trimmed)
  @IsString(answering)
  @Matches(KEY, answering)
  clientSecret!: string;

  @ApiProperty({ description: "The keys are of Uber's test mode: couriers are simulated." })
  @IsBoolean(answering)
  testMode!: boolean;
}

export class UberDirectConnectionResponse implements UberDirectConnection {
  @ApiProperty() available!: boolean;
  @ApiProperty({ enum: ['DISCONNECTED', 'CONNECTED', 'NEEDS_RECONNECT'] }) status!: IntegrationStatus;
  @ApiProperty() testMode!: boolean;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) connectedAt!: string | null;
}
