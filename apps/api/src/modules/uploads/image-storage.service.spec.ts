// Nest
import { Logger } from '@nestjs/common';

// Libs
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// App
import type { ImageStorageConfig } from './image-storage.service.js';
import { ImageStorage, toImageStorageConfig } from './image-storage.service.js';
import { ACCEPTED_TYPES, MAX_UPLOAD_BYTES } from './uploads.constants.js';

const complete = {
  R2_ACCOUNT_ID: 'conta',
  R2_ACCESS_KEY_ID: 'chave',
  R2_SECRET_ACCESS_KEY: 'um-segredo-de-teste',
  R2_BUCKET: 'imagens-da-loja',
  R2_PUBLIC_URL: 'https://imagens.exemplo.com',
};

const config: ImageStorageConfig = {
  endpoint: 'https://conta.r2.cloudflarestorage.com',
  bucket: 'imagens-da-loja',
  accessKeyId: 'chave',
  secretAccessKey: 'um-segredo-de-teste',
  publicUrl: 'https://imagens.exemplo.com',
};

const imageOf = (type = 'image/png', bytes = 1024) => ({ bytes: Buffer.alloc(bytes, 7), type });
const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';

// `config()` is deliberately not asserted: env.ts calls dotenv at import, so a unit test reads whatever
// .env the machine has. The decision it makes lives in `toImageStorageConfig`, which is pure.
describe('toImageStorageConfig', () => {
  it('reads a complete configuration', () => {
    expect(toImageStorageConfig(complete)).toEqual(config);
  });

  it('takes another S3 address, for a bucket with a jurisdiction', () => {
    expect(toImageStorageConfig({ ...complete, R2_ENDPOINT: 'https://conta.eu.r2.cloudflarestorage.com' })?.endpoint).toBe('https://conta.eu.r2.cloudflarestorage.com');
  });

  // Half a configuration is worse than none: the panel would look switched on and fail at the first file.
  it.each(Object.keys(complete) as (keyof typeof complete)[])('treats a configuration missing %s as no configuration at all', (missing) => {
    expect(toImageStorageConfig({ ...complete, [missing]: undefined })).toBeNull();
  });
});

describe('ImageStorage.upload', () => {
  const service = new ImageStorage();
  let error: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  const answering = (response: Response) => vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);

  it('puts the file in the bucket, signed, and answers its public address', async () => {
    const fetched = answering(new Response(null, { status: 200 }));

    const uploaded = await service.upload(imageOf(), config);

    const [url, request] = fetched.mock.calls[0]!;
    const key = new RegExp(`^/imagens-da-loja/(imagens/${UUID}\\.png)$`).exec((url as URL).pathname)?.[1];
    expect(key).toBeDefined();
    expect((url as URL).origin).toBe('https://conta.r2.cloudflarestorage.com');
    expect(uploaded).toEqual({ status: 'uploaded', url: `https://imagens.exemplo.com/${key}` });
    expect(request).toMatchObject({ method: 'PUT', headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable' } });
    expect(Buffer.from(request!.body as Uint8Array)).toEqual(Buffer.alloc(1024, 7));
    // The secret signs the request; it is never part of it.
    expect(JSON.stringify(request!.headers)).not.toContain(config.secretAccessKey);
  });

  it('names each file apart, so one shop never writes over another', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(null));

    expect(await service.upload(imageOf(), config)).not.toEqual(await service.upload(imageOf(), config));
  });

  it.each(ACCEPTED_TYPES)('accepts %s', async (type) => {
    answering(new Response(null));

    expect(await service.upload(imageOf(type), config)).toMatchObject({ status: 'uploaded' });
  });

  it('refuses a format it does not take, and a file over the ceiling, without calling out', async () => {
    const fetched = answering(new Response(null));

    expect(await service.upload(imageOf('image/gif'), config)).toEqual({ status: 'unsupported' });
    expect(await service.upload(imageOf('image/png', MAX_UPLOAD_BYTES + 1), config)).toEqual({ status: 'too-large' });
    expect(fetched).not.toHaveBeenCalled();
  });

  /** The caller gets one outcome, and the operator gets the reason: without it a mistyped bucket is a bare 502. */
  it("reads a refusal as unavailable, and writes R2's own explanation to the log without the secret", async () => {
    answering(new Response('<Error><Code>NoSuchBucket</Code><Message>The specified bucket does not exist.</Message></Error>', { status: 404 }));

    expect(await service.upload(imageOf(), config)).toEqual({ status: 'unavailable' });
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 404, r2: 'NoSuchBucket: The specified bucket does not exist.' }), 'R2 refused an upload');
    expect(JSON.stringify(error.mock.calls)).not.toContain(config.secretAccessKey);
  });

  it('survives a network that never answered', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNRESET'));

    expect(await service.upload(imageOf(), config)).toEqual({ status: 'unavailable' });
  });
});
