// Nest
import { Module } from '@nestjs/common';

// App
import { StoresModule } from '../stores/stores.module.js';
import { OpeningController } from './opening.controller.js';
import { OpeningService } from './opening.service.js';

/** When a shop takes orders. Whoever only asks whether it is open reads `opening-read.ts`, which needs no module. */
@Module({ imports: [StoresModule], controllers: [OpeningController], providers: [OpeningService] })
export class OpeningModule {}
