// Nest
import { ApiProperty } from '@nestjs/swagger';

// Libs
import { IsString, Length } from 'class-validator';

// Types
import type { RequestUberDeliveryPayload, UberCourier, UberDelivery, UberDeliveryBlocker, UberDeliveryOverview, UberDeliveryQuote, UberDeliveryStatus } from '@harness-monorepo/contracts';

const STATUSES = ['PENDING', 'PICKUP', 'PICKED_UP', 'DROPOFF', 'DELIVERED', 'CANCELLED', 'RETURNED'] as const satisfies readonly UberDeliveryStatus[];

export class RequestUberDeliveryDto implements RequestUberDeliveryPayload {
  @ApiProperty({ description: "The quote's `quoteId`: the courier is called at that price, or not at all." })
  @IsString()
  @Length(1, 200)
  quoteId!: string;
}

class UberCourierResponse implements UberCourier {
  @ApiProperty({ nullable: true, type: String }) name!: string | null;
  @ApiProperty({ nullable: true, type: String }) phone!: string | null;
  @ApiProperty({ nullable: true, type: String, example: 'motorcycle' }) vehicle!: string | null;
  @ApiProperty({ nullable: true, type: String }) plate!: string | null;
}

class UberDeliveryResponse implements UberDelivery {
  @ApiProperty({ enum: STATUSES }) status!: UberDeliveryStatus;
  @ApiProperty({ description: 'What Uber charges the shop, in cents.' }) feeCents!: number;
  @ApiProperty({ nullable: true, type: String }) trackingUrl!: string | null;
  @ApiProperty({ nullable: true, type: UberCourierResponse }) courier!: UberCourierResponse | null;
  @ApiProperty() testMode!: boolean;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) pickupEta!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) dropoffEta!: string | null;
  @ApiProperty({ format: 'date-time' }) requestedAt!: string;
}

export class UberDeliveryOverviewResponse implements UberDeliveryOverview {
  @ApiProperty({ nullable: true, type: UberDeliveryResponse }) delivery!: UberDeliveryResponse | null;
  @ApiProperty({ type: [String], description: 'Why a courier cannot be called; empty when one can.' }) blockers!: UberDeliveryBlocker[];
  @ApiProperty() chosenAtCheckout!: boolean;
  @ApiProperty({ description: "Settled with the customer, not charged online: Uber's courier takes no payment." }) collectsPayment!: boolean;
}

export class UberDeliveryQuoteResponse implements UberDeliveryQuote {
  @ApiProperty() quoteId!: string;
  @ApiProperty() feeCents!: number;
  @ApiProperty({ nullable: true, type: Number }) minutes!: number | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) expiresAt!: string | null;
}
