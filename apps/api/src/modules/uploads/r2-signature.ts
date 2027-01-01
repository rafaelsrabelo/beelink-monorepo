// Node
import { createHash, createHmac } from 'node:crypto';

/*
  AWS Signature Version 4, as R2's S3 API takes it. The algorithm is theirs: the request written in one
  canonical shape, digested, and signed with a key derived from the secret, the day, the region and the
  service. No SDK — what this product asks of R2 is a PUT, a DELETE and a signed link.
*/

export interface R2Credentials {
  accessKeyId: string;
  secretAccessKey: string;
}

export interface SigningInput {
  method: 'PUT' | 'DELETE' | 'GET';
  url: URL;
  credentials: R2Credentials;
  now: Date;
}

const ALGORITHM = 'AWS4-HMAC-SHA256';
/** R2 has one region, and this is its name. */
const REGION = 'auto';
const SERVICE = 's3';

const sha256 = (content: string | Uint8Array): string => createHash('sha256').update(content).digest('hex');
const hmac = (key: string | Buffer, content: string): Buffer => createHmac('sha256', key).update(content).digest();

/** RFC 3986, which is stricter than `encodeURIComponent`: these five are escaped in a signed request too. */
export function strictEncode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** `20270101T120000Z`. */
const stampOf = (at: Date): string => at.toISOString().replace(/[-:]|\.\d{3}/g, '');
const scopeOf = (stamp: string): string => `${stamp.slice(0, 8)}/${REGION}/${SERVICE}/aws4_request`;

function signatureOf(canonicalRequest: string, stamp: string, secretAccessKey: string): string {
  const toSign = [ALGORITHM, stamp, scopeOf(stamp), sha256(canonicalRequest)].join('\n');
  const day = hmac(`AWS4${secretAccessKey}`, stamp.slice(0, 8));
  const key = hmac(hmac(hmac(day, REGION), SERVICE), 'aws4_request');
  return hmac(key, toSign).toString('hex');
}

/** The headers a request is sent with: those given, and the ones that sign them and the body. */
export function signedHeaders(input: SigningInput, headers: Record<string, string> = {}, body: Uint8Array = new Uint8Array()): Record<string, string> {
  const stamp = stampOf(input.now);
  const sent: Record<string, string> = { ...headers, 'x-amz-content-sha256': sha256(body), 'x-amz-date': stamp };
  const signed: Record<string, string> = { ...sent, host: input.url.host };
  const names = Object.keys(signed).sort();
  const canonical = [input.method, input.url.pathname, '', ...names.map((name) => `${name}:${signed[name]}`), '', names.join(';'), sent['x-amz-content-sha256']].join('\n');
  const signature = signatureOf(canonical, stamp, input.credentials.secretAccessKey);

  return { ...sent, authorization: `${ALGORITHM} Credential=${input.credentials.accessKeyId}/${scopeOf(stamp)}, SignedHeaders=${names.join(';')}, Signature=${signature}` };
}

/** The same address, good for whoever holds it until `expiresInSeconds` have passed since `now`. */
export function presignedUrl(input: SigningInput, expiresInSeconds: number): string {
  const stamp = stampOf(input.now);
  const query = Object.entries({
    'X-Amz-Algorithm': ALGORITHM,
    'X-Amz-Credential': `${input.credentials.accessKeyId}/${scopeOf(stamp)}`,
    'X-Amz-Date': stamp,
    'X-Amz-Expires': String(expiresInSeconds),
    'X-Amz-SignedHeaders': 'host',
  })
    .map(([name, value]) => `${strictEncode(name)}=${strictEncode(value)}`)
    .join('&');
  const canonical = [input.method, input.url.pathname, query, `host:${input.url.host}`, '', 'host', 'UNSIGNED-PAYLOAD'].join('\n');

  return `${input.url.origin}${input.url.pathname}?${query}&X-Amz-Signature=${signatureOf(canonical, stamp, input.credentials.secretAccessKey)}`;
}
