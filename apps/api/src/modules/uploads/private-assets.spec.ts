// Nest
import { Logger } from '@nestjs/common';

// Libs
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// App
import { PrivateAssets } from './private-assets.js';
import type { R2Bucket } from './r2-bucket.js';

const config: R2Bucket = { endpoint: 'https://conta.r2.cloudflarestorage.com', bucket: 'documentos', accessKeyId: 'chave', secretAccessKey: 'um-segredo-de-teste' };
const photo = (type = 'image/jpeg', bytes = 1024) => ({ bytes: Buffer.alloc(bytes), type });

describe('PrivateAssets', () => {
  beforeEach(() => void vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined));
  afterEach(() => vi.restoreAllMocks());

  function configured(as: R2Bucket | null = config) {
    const assets = new PrivateAssets();
    vi.spyOn(assets, 'config').mockReturnValue(as);
    return assets;
  }

  it('keeps a file in the private bucket, under its folder, and answers its id and format', async () => {
    const fetched = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null));

    const uploaded = await configured().upload(photo('application/pdf'), 'docs/s1', { types: ['application/pdf'], maxBytes: 2048 });

    expect(uploaded).toEqual({ status: 'uploaded', publicId: expect.stringMatching(/^docs\/s1\/[0-9a-f-]{36}$/), format: 'pdf' });
    const [url, request] = fetched.mock.calls[0]!;
    expect((url as URL).pathname).toBe(`/documentos/${(uploaded as { publicId: string }).publicId}`);
    expect(request).toMatchObject({ method: 'PUT', headers: { 'content-type': 'application/pdf', 'cache-control': 'private, no-store' } });
  });

  it('refuses what it does not take, or past the cap, before calling anyone', async () => {
    const fetched = vi.spyOn(globalThis, 'fetch');
    const assets = configured();

    expect(await assets.upload(photo('application/zip'), 'docs', { types: ['application/zip'], maxBytes: 2048 })).toEqual({ status: 'unsupported' });
    expect(await assets.upload(photo('image/png'), 'docs', { types: ['image/jpeg'], maxBytes: 2048 })).toEqual({ status: 'unsupported' });
    expect(await assets.upload(photo('image/png', 2048), 'docs', { types: ['image/png'], maxBytes: 1024 })).toEqual({ status: 'too-large' });
    expect(fetched).not.toHaveBeenCalled();
  });

  it('links to one file until the instant named', () => {
    const now = new Date('2027-01-01T12:00:00Z');
    const link = new URL(configured().downloadUrl('docs/s1/abc', new Date(now.getTime() + 600_000), now)!);

    expect(`${link.origin}${link.pathname}`).toBe('https://conta.r2.cloudflarestorage.com/documentos/docs/s1/abc');
    expect(link.searchParams.get('X-Amz-Expires')).toBe('600');
    expect(link.href).not.toContain(config.secretAccessKey);
  });

  it('says nothing is configured, rather than failing, where there is no bucket', async () => {
    const assets = configured(null);

    expect(await assets.upload(photo(), 'docs', { types: ['image/jpeg'], maxBytes: 2048 })).toEqual({ status: 'not-configured' });
    expect(assets.downloadUrl('x', new Date())).toBeNull();
    expect(await assets.destroy('x')).toBe(false);
  });

  it('counts a file as deleted only when R2 said so', async () => {
    const assets = configured();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(null, { status: 204 })).mockResolvedValueOnce(new Response('', { status: 500 })).mockRejectedValueOnce(new Error('ECONNRESET'));

    expect(await assets.destroy('docs/abc')).toBe(true);
    expect(await assets.destroy('docs/abc')).toBe(false);
    expect(await assets.destroy('docs/abc')).toBe(false);
  });
});
