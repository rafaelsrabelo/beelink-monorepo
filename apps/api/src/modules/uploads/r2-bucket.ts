// App
import { presignedUrl, signedHeaders, strictEncode } from './r2-signature.js';
import type { R2Credentials, SigningInput } from './r2-signature.js';

/** One bucket, and what it takes to write to it. */
export interface R2Bucket extends R2Credentials {
  /** `https://<account>.r2.cloudflarestorage.com`. */
  endpoint: string;
  bucket: string;
}

/** R2's own refusal: the status, and the sentence it gave — for the log, never for a caller. */
export type R2Answer = { ok: true } | { ok: false; status: number; reason: string };

/** A slow storage may not hold a connection forever; the shopkeeper can always try again. */
const TIMEOUT_MS = 15_000;

/** The variables every bucket shares. */
export interface R2Source {
  R2_ACCOUNT_ID?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  R2_ENDPOINT?: string;
}

/** A bucket of this deployment's account, or `null` when any part of it is missing: half a configuration is none. */
export function toR2Bucket(source: R2Source, bucket: string | undefined): R2Bucket | null {
  const endpoint = source.R2_ENDPOINT ?? (source.R2_ACCOUNT_ID ? `https://${source.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : undefined);
  if (!endpoint || !source.R2_ACCESS_KEY_ID || !source.R2_SECRET_ACCESS_KEY || !bucket) return null;

  return { endpoint, bucket, accessKeyId: source.R2_ACCESS_KEY_ID, secretAccessKey: source.R2_SECRET_ACCESS_KEY };
}

function signingOf(bucket: R2Bucket, method: SigningInput['method'], key: string, now: Date): SigningInput {
  const path = [bucket.bucket, ...key.split('/')].map(strictEncode).join('/');
  return { method, url: new URL(`/${path}`, bucket.endpoint), credentials: bucket, now };
}

async function answerOf(response: Response): Promise<R2Answer> {
  if (response.ok) return { ok: true };
  const body = await response.text().catch(() => '');
  // S3's errors are XML: the code and the message are all an operator needs of them.
  const said = ['Code', 'Message'].map((tag) => new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(body)?.[1]).filter(Boolean);
  return { ok: false, status: response.status, reason: said.join(': ') || body.slice(0, 200) || '(no readable body)' };
}

export async function putObject(bucket: R2Bucket, key: string, file: { bytes: Uint8Array; type: string; cacheControl: string }): Promise<R2Answer> {
  const signing = signingOf(bucket, 'PUT', key, new Date());
  const headers = signedHeaders(signing, { 'cache-control': file.cacheControl, 'content-type': file.type }, file.bytes);
  return answerOf(await fetch(signing.url, { method: 'PUT', headers, body: new Uint8Array(file.bytes), signal: AbortSignal.timeout(TIMEOUT_MS) }));
}

/** S3 answers a delete of what is not there as done, which is the outcome wanted. */
export async function deleteObject(bucket: R2Bucket, key: string): Promise<R2Answer> {
  const signing = signingOf(bucket, 'DELETE', key, new Date());
  return answerOf(await fetch(signing.url, { method: 'DELETE', headers: signedHeaders(signing), signal: AbortSignal.timeout(TIMEOUT_MS) }));
}

/** A link to one file that stops working at `expiresAt`. */
export function downloadUrlOf(bucket: R2Bucket, key: string, expiresAt: Date, now: Date): string {
  const seconds = Math.max(1, Math.floor((expiresAt.getTime() - now.getTime()) / 1000));
  return presignedUrl(signingOf(bucket, 'GET', key, now), seconds);
}
