// Libs
import { config } from 'dotenv';
import { expand } from 'dotenv-expand';
import { z } from 'zod';

// App
import { ASAAS_KEY_PREFIXES, asaasEnvironmentOf, keyOfOtherEnvironment } from '../asaas/asaas-environment.js';

expand(config({ quiet: true }));

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

/** An optional variable left as `NAME=` in a copied `.env` is absent, not an empty value to refuse. */
const blankAsAbsent = <Schema extends z.ZodType>(schema: Schema) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3001),
  API_PREFIX: z.string().min(1).default('api'),
  DATABASE_URL: z.url(),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),

  /** Signs the access token. Rotating it invalidates every access token still in flight. */
  JWT_SECRET: z.string().min(32),

  /** Mailpit in development and tests; a transactional provider in production. */
  SMTP_URL: z.url().default('smtp://localhost:1025'),
  MAIL_FROM: z.string().min(1).default('bee-link <nao-responda@bee-link.local>'),

  /** Where the links inside e-mails point — the web app, not the API. */
  WEB_URL: z.url().default('http://localhost:3000'),

  /** Per IP, on the unauthenticated auth routes. Raised in tests, which hammer them. */
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  AUTH_RATE_LIMIT_WINDOW: z.string().default('1 minute'),

  /**
   * Per IP, on the two routes that write a shop. Its own pair rather than the auth one: those
   * numbers are sized for an anonymous stranger guessing a password, and a signed-in shopkeeper
   * saving the settings form five times in a minute is ordinary. What this bounds is the outbound
   * geocoding call each write can make, which waits on a third party for up to four seconds.
   */
  STORE_WRITE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  STORE_WRITE_RATE_LIMIT_WINDOW: z.string().default('1 minute'),

  /**
   * Per IP, on the route a signed-in shopper places an order through. A person orders a handful of
   * times; a script with one valid account would otherwise fill a shop's panel.
   */
  CUSTOMER_ORDER_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  CUSTOMER_ORDER_RATE_LIMIT_WINDOW: z.string().default('10 minutes'),

  /**
   * Per IP, on the route a signed-in shopper prices their cart through — the one route that says
   * whether a coupon's code exists. A checkout prices again at every change, a handful of times; a
   * script with one valid account would otherwise guess a shop's codes.
   */
  CUSTOMER_QUOTE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
  CUSTOMER_QUOTE_RATE_LIMIT_WINDOW: z.string().default('5 minutes'),

  /**
   * Per IP, on the route a shopper writes to the shop through, about an order. A person types a few
   * lines a minute; a script with one valid account would otherwise flood a shop's conversations.
   */
  CUSTOMER_MESSAGE_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  CUSTOMER_MESSAGE_RATE_LIMIT_WINDOW: z.string().default('1 minute'),

  /**
   * Which addresses may claim a client IP through x-forwarded-for. Every browser call arrives
   * through the web app's route handlers, so without this the rate limit sees one address for
   * everyone. Accepts Fastify's syntax: `loopback`, a CIDR, a comma-separated list, or `false`.
   */
  /**
   * Cloudflare R2, where uploads are kept. Optional as a group: an API without it serves everything
   * else and refuses uploads with UPLOAD_NOT_CONFIGURED, which is a state worth being able to run in —
   * a reviewer's preview needs no storage account. All or none is enforced where they are read.
   */
  R2_ACCOUNT_ID: blankAsAbsent(z.string()),
  R2_ACCESS_KEY_ID: blankAsAbsent(z.string()),
  R2_SECRET_ACCESS_KEY: blankAsAbsent(z.string()),
  /** The shops' pictures, open to anyone at `R2_PUBLIC_URL`. */
  R2_BUCKET: blankAsAbsent(z.string()),
  /** The address the public bucket answers at. It is written into every picture's address in the database, so changing it later leaves the old ones behind. */
  R2_PUBLIC_URL: blankAsAbsent(z.url({ protocol: /^https$/ }).transform((value) => value.replace(/\/+$/, ''))),
  /** Affiliates' identity documents, in a bucket with no public address. Left out, documents are refused and nothing else changes. */
  R2_PRIVATE_BUCKET: blankAsAbsent(z.string()),
  /** The S3 address, only where it is not `https://<account>.r2.cloudflarestorage.com`: a bucket with a jurisdiction, or a test's stand-in. */
  R2_ENDPOINT: blankAsAbsent(z.url()),

  /**
   * MapTiler, for the panel's address box and the map beside it. Optional: without it the address
   * is typed by hand and the map is not drawn, which is a state worth being able to run in.
   *
   * Server-side only. The geocoding call is billable, so it goes out from here where a bearer
   * token is actually verified — a search proxy behind nothing but a cookie is a free geocoder
   * spending this account's quota.
   */
  MAPTILER_API_KEY: z.string().min(1).optional(),

  /** Uploads cost money and bandwidth, so they are limited harder than an ordinary write. */
  /** Typing produces requests: this is the limit that protects a billable key. */
  ADDRESS_SEARCH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(60),
  ADDRESS_SEARCH_RATE_LIMIT_WINDOW: z.string().default('1 minute'),

  UPLOAD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  UPLOAD_RATE_LIMIT_WINDOW: z.string().default('1 minute'),

  /**
   * Claude, which reads a shop's menu — a PDF or a photo of it — into products the shopkeeper then
   * reviews. Optional: without it the read answers 501 PRODUCT_IMPORT_NOT_CONFIGURED and nothing
   * else changes. Server-side only, like every billable key here.
   */
  ANTHROPIC_API_KEY: blankAsAbsent(z.string().min(1)),
  /** Which model reads. A variable so a cheaper one can be tried, once measured, without a deploy of code. */
  PRODUCT_IMPORT_MODEL: z.string().min(1).default('claude-opus-5-5'),
  /** Per IP. One read costs real money — around a real for a menu of ten pages — so it is held tight. */
  PRODUCT_IMPORT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  PRODUCT_IMPORT_RATE_LIMIT_WINDOW: z.string().default('10 minutes'),

  /**
   * Per IP, on the one anonymous write in the product: a visitor sending a site's contact form.
   * Sized for a person who mistypes and tries again, not for a robot — the trap handles the robot.
   */
  LEAD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  LEAD_RATE_LIMIT_WINDOW: z.string().default('10 minutes'),

  /**
   * Per IP, on POST /courier-applications — the landing's form for who wants to deliver (BEELINK-321).
   * The lead's numbers, for the lead's reason: a person who mistypes a CPF and tries again. It also
   * bounds a script walking CPFs to overwrite what the list keeps of them.
   */
  COURIER_APPLICATION_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  COURIER_APPLICATION_RATE_LIMIT_WINDOW: z.string().default('10 minutes'),

  /**
   * Per IP, on POST /stores/:slug/affiliate-join/applications — a shop's "Seja afiliado" form (plan
   * 2026-11-14). The courier's numbers, for the same reason: a stranger's data, kept, from a public form.
   */
  AFFILIATE_APPLICATION_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(5),
  AFFILIATE_APPLICATION_RATE_LIMIT_WINDOW: z.string().default('10 minutes'),

  /**
   * Per IP, on POST /stores/:slug/funnel-events — the shop window counting a step of its funnel
   * (BEELINK-276). Generous on purpose: a mobile carrier puts many visitors behind one address, and
   * a count refused is a visit missing from a shopkeeper's numbers, not an error anyone sees. It
   * bounds a script inflating one shop's counters.
   */
  FUNNEL_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  FUNNEL_RATE_LIMIT_WINDOW: z.string().default('1 minute'),

  TRUST_PROXY: z.string().default('loopback'),

  /**
   * Google, for "Continuar com Google" at a shop (G5). Optional as a group: without them the shop
   * window shows no Google button and the API refuses its routes with GOOGLE_SIGN_IN_UNAVAILABLE.
   *
   * `GOOGLE_REDIRECT_URI` is the one fixed address Google sends every shop's shopper back to — the
   * web's `/api/customer/google/callback` — registered once in the Google console, not per shop.
   */
  GOOGLE_CLIENT_ID: blankAsAbsent(z.string().min(1)),
  GOOGLE_CLIENT_SECRET: blankAsAbsent(z.string().min(1)),
  GOOGLE_REDIRECT_URI: blankAsAbsent(z.url()),

  /**
   * Melhor Envio (BEELINK-182): bee-link's one app there, which each shop authorizes on its own
   * account. Optional as a group: without it the panel says shipping by carrier is not set up here and
   * the API refuses its routes with INTEGRATION_UNAVAILABLE.
   *
   * `MELHOR_ENVIO_REDIRECT_URI` is the web's `/api/integrations/melhor-envio/callback`, registered once
   * in the app, for every shop. `MELHOR_ENVIO_CONTACT_EMAIL` goes in the User-Agent, which Melhor
   * Envio refuses a request without.
   */
  MELHOR_ENVIO_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  MELHOR_ENVIO_CLIENT_ID: blankAsAbsent(z.string().min(1)),
  MELHOR_ENVIO_CLIENT_SECRET: blankAsAbsent(z.string().min(1)),
  MELHOR_ENVIO_REDIRECT_URI: blankAsAbsent(z.url()),
  MELHOR_ENVIO_CONTACT_EMAIL: z.email().default('contato@beecoders.net'),

  /**
   * Asaas (BEELINK-202): each shop connects its own account by pasting its API key, so there is no
   * app of bee-link's to configure — only which Asaas this deployment talks to. A key from the other
   * environment is refused. `ASAAS_CONTACT_EMAIL` goes in the User-Agent, which Asaas requires, and
   * receives Asaas's notices about the webhooks bee-link registers (a paused queue).
   */
  ASAAS_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  ASAAS_CONTACT_EMAIL: z.email().default('contato@beecoders.net'),

  /**
   * bee-link's own Asaas account (BEELINK-291), where a page's plan is charged — never a shop's, whose
   * key its owner pastes in the panel and bee-link seals. Optional: without the key, charging is
   * unavailable (`BILLING_UNAVAILABLE`) and nothing else changes. A key of the other Asaas —
   * `$aact_prod_…` with `ASAAS_ENV=sandbox`, or the reverse — stops the boot, as a shop's is refused
   * when pasted. Read in one file, `modules/billing/platform-asaas.config.ts` (gate
   * `api/platform-asaas-key-in-billing`): it is never sealed, logged or answered.
   *
   * The key begins with `$`. In a `.env` file it is written `\$aact_…`: dotenv-expand reads a bare
   * `$aact_…` as a variable, quoted or not, and hands over nothing.
   */
  ASAAS_PLATFORM_API_KEY: z.preprocess(
    // Spaces around it would make an invalid header of it; nothing but spaces is absent.
    (value) => (typeof value === 'string' ? value.trim() || undefined : value),
    z.string().optional(),
  ),

  /**
   * What Asaas sends back in `asaas-access-token` with every event of bee-link's own account: 32 to
   * 255 characters with no space, by Asaas's rule. The API registers its webhook with it and refuses a
   * delivery without it (BEELINK-221); read in one file, `modules/billing/platform-webhook.config.ts`
   * (gate `api/platform-webhook-token-in-billing`). Unset, no webhook is registered.
   */
  ASAAS_PLATFORM_WEBHOOK_TOKEN: blankAsAbsent(z.string().regex(/^\S{32,255}$/, 'ASAAS_PLATFORM_WEBHOOK_TOKEN must be 32 to 255 characters with no space')),

  /**
   * Whether an affiliate's link credits anyone in this deployment (IMPULSEIA-105). Off — and absent
   * is off — the shop window reads every link as one that credits nobody: no banner, no visit
   * counted, no cookie written. It stays off in production until the privacy policy that tells of
   * that cookie is published (AF9 of the affiliates epic).
   */
  AFFILIATE_LINKS_ENABLED: z
    .preprocess((value) => (value === '' ? undefined : value), z.enum(['true', 'false']).default('false'))
    .transform((value) => value === 'true'),

  /**
   * Whether bee-link charges a page for its plan and locks one that does not pay (BEELINK-218). Off
   * by default, and off is the product as it was before plans existed: nothing locks, and the panel
   * shows no plan, no notice and no payment screen. A page's trial is counted either way, from the
   * day it was created — so switching this on finds every page past its seven days already expired.
   */
  BILLING_ENFORCED: z
    .preprocess((value) => (value === '' ? undefined : value), z.enum(['true', 'false']).default('false'))
    .transform((value) => value === 'true'),

  /**
   * Seals what a shop's third parties gave it — Melhor Envio's tokens, the Asaas key — at rest: 32
   * random bytes in base64 (`openssl rand -base64 32`). Losing it loses every connection, which then
   * has to be made again; leaking it with a database dump hands over every shop's access.
   */
  INTEGRATIONS_SECRET_KEY: blankAsAbsent(
    z.string().refine((value) => Buffer.from(value, 'base64').length === 32, 'INTEGRATIONS_SECRET_KEY must be 32 bytes in base64'),
  ),

  /**
   * A shop's own domain (BEELINK-281): the server's public IPv4 addresses, comma-separated — what a
   * shopkeeper points the domain's `A` record at, and what a check compares the domain's records
   * with. Optional: without it the API answers no address to point a domain at, and refuses saving
   * or checking one with CUSTOM_DOMAIN_UNAVAILABLE.
   */
  SHOP_DOMAIN_TARGET_IPS: blankAsAbsent(
    z
      .string()
      .transform((value) => [...new Set(value.split(',').map((address) => address.trim()).filter(Boolean))])
      .pipe(z.array(z.ipv4()).min(1)),
  ),

  /**
   * Whether a check also asks `https://<domain>` once its DNS is right. `false` only where the API's
   * container cannot reach the server's own public address: every check would end unreachable, and
   * there the DNS being right has to be enough.
   */
  SHOP_DOMAIN_PROBE: z
    .preprocess((value) => (value === '' ? undefined : value), z.enum(['true', 'false']).default('true'))
    .transform((value) => value === 'true'),

  /**
   * Every other host the web of this deployment answers on, comma-separated — an earlier address
   * kept alive, an alias. Such a host already points at the server and already has its certificate,
   * so a check would pass it at once for the first shop to save it: it is refused like the
   * platform's own, and so is any subdomain of it.
   */
  SHOP_DOMAIN_RESERVED_HOSTS: blankAsAbsent(
    z.string().transform((value) => [...new Set(value.split(',').map((host) => host.trim().toLowerCase()).filter(Boolean))]),
  ),
}).refine(
  // All three or none: half of it is a deployment that shows the button and fails at the callback.
  (value) => [value.GOOGLE_CLIENT_ID, value.GOOGLE_CLIENT_SECRET, value.GOOGLE_REDIRECT_URI].every((part) => part === undefined) ||
    [value.GOOGLE_CLIENT_ID, value.GOOGLE_CLIENT_SECRET, value.GOOGLE_REDIRECT_URI].every((part) => part !== undefined),
  { message: 'GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI go together: set all three or none', path: ['GOOGLE_CLIENT_ID'] },
).refine(
  // Same reason; and an app with nowhere to seal its tokens could connect a shop and keep nothing.
  (value) => {
    const parts = [value.MELHOR_ENVIO_CLIENT_ID, value.MELHOR_ENVIO_CLIENT_SECRET, value.MELHOR_ENVIO_REDIRECT_URI];
    return parts.every((part) => part === undefined) || (parts.every((part) => part !== undefined) && value.INTEGRATIONS_SECRET_KEY !== undefined);
  },
  { message: 'MELHOR_ENVIO_CLIENT_ID, MELHOR_ENVIO_CLIENT_SECRET and MELHOR_ENVIO_REDIRECT_URI go together, with INTEGRATIONS_SECRET_KEY: set all four or none of the three', path: ['MELHOR_ENVIO_CLIENT_ID'] },
).refine(
  // A sandbox key in production would charge nobody; a production key in a test would charge real money.
  (value) => value.ASAAS_PLATFORM_API_KEY === undefined || !keyOfOtherEnvironment(asaasEnvironmentOf(value.ASAAS_ENV), value.ASAAS_PLATFORM_API_KEY),
  {
    // The prefixes and never the key: this message is printed by a boot that failed.
    message: `ASAAS_PLATFORM_API_KEY is a key of the other Asaas: ASAAS_ENV=sandbox takes ${ASAAS_KEY_PREFIXES.SANDBOX}… and ASAAS_ENV=production takes ${ASAAS_KEY_PREFIXES.PRODUCTION}…`,
    path: ['ASAAS_PLATFORM_API_KEY'],
  },
);

/**
 * The only reader of `process.env` (gate `api/env-through-schema`). Parsed once, at import, so a
 * missing variable stops the boot with every problem listed — not on the first request that needs it.
 */
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
export type Env = typeof env;
