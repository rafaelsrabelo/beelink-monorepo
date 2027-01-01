// Node
import { randomUUID } from 'node:crypto';

// Nest
import { Injectable, Logger } from '@nestjs/common';

// App
import { env } from '../../shared/config/env.js';
import { deleteObject, downloadUrlOf, putObject, toR2Bucket } from './r2-bucket.js';
import type { R2Bucket } from './r2-bucket.js';
import { EXTENSIONS } from './uploads.constants.js';

/** What a private upload comes to: the id it is kept under and its format, or why there is none. */
export type PrivateUpload =
  | { status: 'uploaded'; publicId: string; format: string }
  | { status: 'not-configured' }
  | { status: 'unsupported' }
  | { status: 'too-large' }
  | { status: 'unavailable' };

/** Nothing between the bucket and whoever holds the link may keep a copy. */
const PRIVATE_CACHE_CONTROL = 'private, no-store';

/**
 * The files nobody may reach by their address (the user's review, 12/11/2026): the photos of an
 * affiliate's identity document. Kept in a bucket of their own, `R2_PRIVATE_BUCKET`, because R2 opens
 * a bucket to the public whole: beside the shops' pictures, each would be one guess away. Kept by
 * their key, never by an address; read through a link this API signs and that stops working at the
 * instant it names.
 */
@Injectable()
export class PrivateAssets {
  private readonly logger = new Logger(PrivateAssets.name);

  /** The private bucket, or `null`: with none, or with the public one named twice, no document is taken. */
  config(): R2Bucket | null {
    return env.R2_PRIVATE_BUCKET === env.R2_BUCKET ? null : toR2Bucket(env, env.R2_PRIVATE_BUCKET);
  }

  /** One file into `<subfolder>`. What it may be and how large is the caller's: a document's photo is not a logo, and may be a PDF. */
  async upload(file: { bytes: Buffer; type: string }, subfolder: string, accept: { types: readonly string[]; maxBytes: number }): Promise<PrivateUpload> {
    const config = this.config();
    if (!config) return { status: 'not-configured' };
    const format = Object.hasOwn(EXTENSIONS, file.type) ? EXTENSIONS[file.type as keyof typeof EXTENSIONS] : undefined;
    if (!format || !accept.types.includes(file.type)) return { status: 'unsupported' };
    if (file.bytes.byteLength > accept.maxBytes) return { status: 'too-large' };

    const publicId = `${subfolder}/${randomUUID()}`;
    try {
      const answer = await putObject(config, publicId, { bytes: file.bytes, type: file.type, cacheControl: PRIVATE_CACHE_CONTROL });
      if (answer.ok) return { status: 'uploaded', publicId, format };
      this.logger.error({ status: answer.status, r2: answer.reason }, 'R2 refused a private upload');
    } catch (error) {
      this.logger.error({ err: error }, 'R2 did not answer a private upload');
    }
    return { status: 'unavailable' };
  }

  /** A link to the file that works until `expiresAt`, and only for this file. Null when nothing is configured. */
  downloadUrl(publicId: string, expiresAt: Date, now = new Date()): string | null {
    const config = this.config();
    return config ? downloadUrlOf(config, publicId, expiresAt, now) : null;
  }

  /** Deleted for good, best effort: false, logged, when R2 did not say it was. */
  async destroy(publicId: string): Promise<boolean> {
    const config = this.config();
    if (!config) return false;
    try {
      const answer = await deleteObject(config, publicId);
      if (!answer.ok) this.logger.error({ status: answer.status, r2: answer.reason }, 'R2 did not delete a private file');
      return answer.ok;
    } catch (error) {
      this.logger.error({ err: error }, 'R2 did not answer a private delete');
      return false;
    }
  }
}
