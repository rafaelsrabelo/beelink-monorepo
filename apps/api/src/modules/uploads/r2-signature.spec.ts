// Libs
import { describe, expect, it } from 'vitest';

// App
import { presignedUrl, signedHeaders, strictEncode } from './r2-signature.js';

const credentials = { accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' };
const url = new URL('https://conta.r2.cloudflarestorage.com/imagens-da-loja/imagens/a.png');
const now = new Date('2027-01-01T12:00:00.000Z');

/*
  The expected signatures were computed apart from this code, by botocore's S3SigV4Auth and
  S3SigV4QueryAuth over the same requests: a signature checked only against its own arithmetic proves nothing.
*/
describe('the signature R2 verifies', () => {
  it('signs the headers and the body of a request', () => {
    const headers = signedHeaders({ method: 'PUT', url, credentials, now }, { 'cache-control': 'private, no-store', 'content-type': 'image/png' }, Buffer.from('uma foto'));

    expect(headers).toMatchObject({ 'content-type': 'image/png', 'x-amz-date': '20270101T120000Z' });
    expect(headers.authorization).toBe(
      'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20270101/auto/s3/aws4_request, SignedHeaders=cache-control;content-type;host;x-amz-content-sha256;x-amz-date, Signature=40144cefd30384d0c7741c391add6e51ba3646c5c509b5525de2cfc6644f5603',
    );
    expect(JSON.stringify(headers)).not.toContain(credentials.secretAccessKey);
  });

  it('signs a link with its expiry', () => {
    const link = new URL(presignedUrl({ method: 'GET', url, credentials, now }, 600));

    expect(`${link.origin}${link.pathname}`).toBe(url.href);
    expect(link.searchParams.get('X-Amz-Expires')).toBe('600');
    expect(link.searchParams.get('X-Amz-Signature')).toBe('f82eaf7c3fd8440006503ed3507f98adbfb415eedef72349042c526779c56f38');
  });

  it('escapes what encodeURIComponent leaves alone', () => {
    expect(strictEncode("a/b c'(!)*")).toBe('a%2Fb%20c%27%28%21%29%2A');
  });
});
