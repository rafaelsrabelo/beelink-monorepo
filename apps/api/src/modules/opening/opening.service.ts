// Nest
import { BadRequestException, Injectable } from '@nestjs/common';

// Types
import type { OpeningWindow, StoreOpening, WeekDay } from '@harness-monorepo/contracts';
import type { OpeningScheduleDto, OpeningSwitchDto } from './dto/opening.dto.js';
import type { OpeningRules, OpeningWindowMinutes } from './opening-clock.js';

// App
import { PrismaService } from '../../shared/prisma/prisma.service.js';
import { StoresService } from '../stores/stores.service.js';
import { openingAt, overrideInForce } from './opening-clock.js';
import { openingRulesOf } from './opening-read.js';
import { switchOf } from './opening-switch.js';
import { openingError } from './opening.constants.js';

/** A shop that never saved any: always open. */
const UNTOUCHED: OpeningRules = { scheduled: false, override: null, overrideUntil: null, windows: [] };

const minutesOf = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
const timeOf = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

function rowOf({ day, opens, closes }: OpeningWindow): OpeningWindowMinutes {
  const row = { day, opensMinute: minutesOf(opens), closesMinute: minutesOf(closes) };
  if (row.opensMinute === row.closesMinute && row.opensMinute !== 0) throw new BadRequestException(openingError('OPENING_INVALID', 'A window opens and closes at the same minute'));
  return row;
}

/** A shop's hours and its open/closed switch, as its owner keeps them (plan 2026-12-24--horario-e-gestor). */
@Injectable()
export class OpeningService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stores: StoresService,
  ) {}

  async read(storeSlug: string, userId: string): Promise<StoreOpening> {
    return this.overviewOf(await this.stores.ownedStoreId(storeSlug, userId));
  }

  /** The schedule, whole: its windows replace the ones before. The switch is left as it is. */
  async saveSchedule(storeSlug: string, userId: string, dto: OpeningScheduleDto): Promise<StoreOpening> {
    const storeId = await this.stores.ownedStoreId(storeSlug, userId);
    if (dto.scheduled && dto.windows.length === 0) throw new BadRequestException(openingError('OPENING_INVALID', 'A schedule with no window would never open'));
    const windows = dto.windows.map(rowOf);

    await this.prisma.$transaction(async (tx) => {
      await tx.storeOpening.upsert({ where: { storeId }, create: { storeId, scheduled: dto.scheduled }, update: { scheduled: dto.scheduled } });
      await tx.storeOpeningWindow.deleteMany({ where: { storeId } });
      await tx.storeOpeningWindow.createMany({ data: windows.map((window) => ({ storeId, ...window })) });
    });
    return this.overviewOf(storeId);
  }

  /** Opened or closed by hand (`OpeningSwitchPayload` says for how long each lasts). */
  async turn(storeSlug: string, userId: string, dto: OpeningSwitchDto, now: Date = new Date()): Promise<StoreOpening> {
    const storeId = await this.stores.ownedStoreId(storeSlug, userId);
    const rules = (await openingRulesOf(this.prisma, storeId)) ?? UNTOUCHED;
    const data = switchOf(rules, dto, now);
    await this.prisma.storeOpening.upsert({ where: { storeId }, create: { storeId, ...data }, update: data });
    return this.overviewOf(storeId);
  }

  private async overviewOf(storeId: string): Promise<StoreOpening> {
    const now = new Date();
    const rules = (await openingRulesOf(this.prisma, storeId)) ?? UNTOUCHED;
    return {
      scheduled: rules.scheduled,
      windows: rules.windows.map(({ day, opensMinute, closesMinute }) => ({ day: day as WeekDay, opens: timeOf(opensMinute), closes: timeOf(closesMinute) })),
      override: overrideInForce(rules, now),
      now: openingAt(rules, now),
    } satisfies StoreOpening;
  }
}
