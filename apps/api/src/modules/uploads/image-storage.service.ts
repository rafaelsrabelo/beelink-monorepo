// Node
import { randomUUID } from 'node:crypto';

// Nest
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';

// App
import { env } from '../../shared/config/env.js';
import { putObject, toR2Bucket } from './r2-bucket.js';
import type { R2Bucket, R2Source } from './r2-bucket.js';
import { ACCEPTED_TYPES, EXTENSIONS, IMAGE_FOLDER, MAX_UPLOAD_BYTES } from './uploads.constants.js';

/** The public bucket, and the address its files are read at. All of it, or uploads are not configured. */
export interface ImageStorageConfig extends R2Bucket {
  /** `https://imagens.example.com`, with no slash at the end. */
  publicUrl: string;
}

/**
 * Four outcomes, not two. A file that is too big and a service that is down are different
 * sentences and different things for the shopkeeper to do, and collapsing them is what made the
 * legacy answer "Erro ao fazer upload" to a 4 MB photo.
 */
export type ImageUpload =
  | { status: 'uploaded'; url: string }
  | { status: 'unsupported' }
  | { status: 'too-large' }
  | { status: 'unavailable' };

/** A file never changes under its name — a new picture is a new name — so a browser may keep it for good. */
const IMAGE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

/**
 * All or none. A bucket with no public address is a deployment that looks switched on and answers
 * pictures nobody can open, so a half-configured environment reads as no configuration at all.
 */
export function toImageStorageConfig(source: R2Source & { R2_BUCKET?: string; R2_PUBLIC_URL?: string }): ImageStorageConfig | null {
  const bucket = toR2Bucket(source, source.R2_BUCKET);
  return bucket && source.R2_PUBLIC_URL ? { ...bucket, publicUrl: source.R2_PUBLIC_URL } : null;
}

/** Where a file of the public bucket is read. */
const publicUrlOf = (config: ImageStorageConfig, key: string): string => `${config.publicUrl}/${key}`;

/**
 * The storage adapter for what anyone may see: Cloudflare R2, behind a public address. It lives
 * behind the API and not behind the web app's BFF because an uploaded image is product state: it
 * becomes `Store.logoUrl`, it costs money, and who is allowed to create one is decided where every
 * other ownership question is decided.
 */
@Injectable()
export class ImageStorage implements OnModuleInit {
  private readonly logger = new Logger(ImageStorage.name);

  // Uploads off is a state worth running in, but a silent one is how a mistyped name reaches a shopkeeper first.
  onModuleInit(): void {
    if (env.NODE_ENV === 'production' && !this.config()) {
      this.logger.warn('Image uploads are off: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET and R2_PUBLIC_URL go together');
    }
  }

  /** The configuration this deployment runs with, or `null` when uploads are switched off. */
  config(): ImageStorageConfig | null {
    return toImageStorageConfig(env);
  }

  async upload(file: { bytes: Buffer; type: string }, config: ImageStorageConfig): Promise<ImageUpload> {
    const type = ACCEPTED_TYPES.find((accepted) => accepted === file.type);
    if (!type) return { status: 'unsupported' };
    if (file.bytes.byteLength > MAX_UPLOAD_BYTES) return { status: 'too-large' };

    // Named here and never after the shopkeeper's file: two shops' `logo.png` are two files.
    const key = `${IMAGE_FOLDER}/${randomUUID()}.${EXTENSIONS[type]}`;

    // Every refusal is "unavailable" to this product: a wrong key, a missing bucket and an outage are
    // all operator problems, and none is something the shopkeeper fixes by choosing another picture.
    // The operator has to tell them apart, so R2's own sentence goes to the log before it is dropped.
    try {
      const answer = await putObject(config, key, { bytes: file.bytes, type, cacheControl: IMAGE_CACHE_CONTROL });
      if (answer.ok) return { status: 'uploaded', url: publicUrlOf(config, key) };
      this.logger.error({ status: answer.status, bucket: config.bucket, r2: answer.reason }, 'R2 refused an upload');
    } catch (error) {
      this.logger.error({ err: error, bucket: config.bucket }, 'R2 did not answer');
    }
    return { status: 'unavailable' };
  }
}
