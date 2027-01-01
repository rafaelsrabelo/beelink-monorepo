// Nest
import { Module } from '@nestjs/common';

// App
import { ImageStorage } from './image-storage.service.js';
import { PrivateAssets } from './private-assets.js';
import { UploadsController } from './uploads.controller.js';

/** Images, and the private files of affiliates' documents (12/11/2026), which the affiliates module stores through `PrivateAssets`. */
@Module({
  controllers: [UploadsController],
  providers: [ImageStorage, PrivateAssets],
  exports: [PrivateAssets],
})
export class UploadsModule {}
