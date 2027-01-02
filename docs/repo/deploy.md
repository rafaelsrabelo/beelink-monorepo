# Deploy — Dokploy

> **Tier:** repo — true for these apps whatever the business. See [the tier map](../README.md).

Production is one Docker Compose stack on a Dokploy server: [docker-compose.dokploy.yml](../../docker-compose.dokploy.yml), built from [docker/](../../docker/api.Dockerfile) on the server itself. The root `docker-compose.yml` stays the development stack; the two never share a file.

## What runs

| Service | Image | Network | Why it is shaped this way |
|---|---|---|---|
| `postgres` | `postgres:18-alpine` | internal | the seed calls `uuidv7()`, which exists from 18; `pg_trgm` and `unaccent` ship in its contrib |
| `migrate` | the API's `build` stage | internal | `prisma migrate deploy`, then the seed — the store categories and bee-link's plans — then it exits — `exited` is its healthy state |
| `api` | the API's `runtime` stage | internal + `dokploy-network` | **one public route**: the real-time socket at `/api/socket.io` on the web's domain ([realtime.md](realtime.md)). Every other call goes through the web's route handlers |
| `web` | Next.js `standalone` | internal + `dokploy-network` | the only thing Traefik can see; serves the shop windows at `/<slug>` and the panel at `/admin/<slug>` — and, at a shop's own domain, that shop's window at the root ([Shop domains](#shop-domains)) |

One domain of the platform's, `WEB_DOMAIN`. The API needs none of its own: the socket rides the web's domain, so Swagger, CORS and a second certificate are not a production concern. `NEXT_PUBLIC_REALTIME_URL` is set from it at build time.

## First deploy

1. Point an `A` record for `WEB_DOMAIN` at the server **before** deploying — Let's Encrypt validates over HTTP on the first request.
2. In Dokploy: a project, then a **Compose** service from the Git repository, branch `main`, compose path `docker-compose.dokploy.yml`.
3. Paste [.env.dokploy.example](../../.env.dokploy.example) into **Environment** and fill in the required block. Leave every unused optional variable **commented out**.
4. The routing lives in the file's Traefik labels. Do not add the same host again in Dokploy's **Domains** tab — two routers for one host is a collision, and one of them loses.
5. Deploy. `migrate` runs and exits, then `api` turns healthy, then `web` answers.

The server builds both images. `next build` needs roughly 2 GB of memory on its own; on a smaller machine, add swap before the first deploy rather than debugging an OOM-killed build.

## Every deploy after

A push to `main` and a redeploy (manual, or Dokploy's webhook). `migrate` runs on every deploy, so a merged migration reaches the database before the code that reads it; if it fails, the new API does not start on a schema it cannot read — the deploy fails in Dokploy's log instead.

## E-mail

Confirming an account and resetting a password travel by e-mail, and nothing else in the product works without the first one.

- **The sender's domain is verified.** The address in `MAIL_FROM` sits on a domain whose SPF, DKIM and DMARC records the provider published. Without them the messages land in spam, and a DMARC policy of `quarantine` sends anything that fails it there. A shop's e-mail keeps this address and goes out under the shop's name.
- **The password in `SMTP_URL` is percent-encoded** (`encodeURIComponent`) unless it is letters and digits only, and a mailbox login writes its `@` as `%40`. A raw `?` ends the URL, and the API refuses the environment at boot ("Invalid URL at SMTP_URL"). A raw `$` is read by Compose as a variable, and the password arrives changed with no error anywhere.
- **The boot log says whether the login works.** In production the API asks the provider once, as it starts. It logs `SMTP took the login` or `SMTP refused the connection or the login`, with the provider's reply: `EAUTH`/`535` is the user or the password, and `ECONNREFUSED`/`ETIMEDOUT` is the host or the port. A send that fails later is logged as `Could not send e-mail`, and it never fails the request that caused it.
- **Checking a login without sending anything**, from `apps/api` with the URL in `SMTP_URL`: `node -e 'require("nodemailer").createTransport(process.env.SMTP_URL).verify().then(() => console.log("ok"), (e) => console.log(e.code, e.response))'`.
- **After the first deploy, check delivery by hand:** a shopkeeper signing up, a customer signing up at a shop, and a password reset, each in a Gmail inbox and an Outlook one — in the inbox, not in spam.

## Uploads

Logos, product photos and affiliates' identity documents are kept at Cloudflare R2. Two buckets, because R2 opens a bucket to the public whole.

- **The public bucket (`R2_BUCKET`)** holds the shops' pictures. In its **Settings**, connect a **Custom Domain** (say `imagens.<your domain>`), and put it in `R2_PUBLIC_URL` with `https://` and no slash at the end. The domain has to be a zone in the same Cloudflare account. The **Public Development URL** (`https://pub-….r2.dev`) works for trying it out; Cloudflare rate-limits it and does not mean it for production.
- **`R2_PUBLIC_URL` is chosen once.** It is written into every picture's address in the database. Changing it later moves nothing: the addresses already saved go on naming the old one.
- **The private bucket (`R2_PRIVATE_BUCKET`)** holds the documents. No custom domain and no development URL, ever: the API signs a link that works ten minutes. Left out, sending a document answers `UPLOAD_NOT_CONFIGURED` and everything else works. Naming the public bucket here counts as leaving it out.
- **The API token** is made in R2 → **Manage API Tokens**, with **Object Read & Write** on these two buckets alone. It gives the access key id and the secret; the account id is on R2's overview page.
- **Homologation has buckets and a token of its own.**
- **A misconfiguration is in the API's log**: `Image uploads are off` at boot when a variable is missing, `R2 refused an upload` with R2's own reason when a key or a bucket is wrong.

Uploads were kept at Cloudinary before (until 01/2027). Nothing was moved: that account was closed to reading when the change was made, so a picture saved then goes on naming `res.cloudinary.com` until its shopkeeper sends it again in the panel.

A link preview's picture (`apps/web/src/lib/shop-share.ts`) was framed by Cloudinary from the address alone. R2 does not transform pictures, so a logo kept there is shared as it was uploaded.

## Melhor Envio

bee-link has **one app** at Melhor Envio, and each shop authorizes it on its own account (BEELINK-182): the labels are bought with the shop's wallet, under its document. The app is created in Melhor Envio's panel, **Integrações → Área Dev.**, once in the sandbox (`sandbox.melhorenvio.com.br`) and once in production, and production needs Melhor Envio's homologation (`novosnegocios@melhorenvio.com`, BEELINK-181).

- **The callback is registered exactly** as `https://<WEB_DOMAIN>/api/integrations/melhor-envio/callback`, the same value as `MELHOR_ENVIO_REDIRECT_URI`. Any difference and Melhor Envio answers `Client invalid` before the shopkeeper sees its page.
- **The webhook is registered once per app**, in the same **Área Dev. → Novo Webhook**, as `https://<WEB_DOMAIN>/api/integrations/melhor-envio/webhook` (BEELINK-188). Melhor Envio signs it with the app's secret, so it is the same `MELHOR_ENVIO_CLIENT_SECRET`; a request it did not sign is answered 401. Without the webhook, an order still moves on, only later: the API asks Melhor Envio for every generated label's tracking every 30 minutes. Melhor Envio asks the address as it registers it, with a request that is not a `POST`; the route answers it with an empty 200, and a 405 there is the registration refused as `E-WBH-0002`.
- **`MELHOR_ENVIO_ENV` and the app go together.** The sandbox app's id and secret with `sandbox`, the production app's with `production`; a sandbox shop's tokens mean nothing in production, so switching disconnects nothing on its own — each shop connects again.
- **`INTEGRATIONS_SECRET_KEY` is set once and kept.** It seals every shop's tokens. A new key, or a lost one, leaves the stored tokens unreadable, and every shop has to connect again. Keep it out of any backup that travels with the database.
- **The credentials live in Dokploy's Environment**, never in the repository.

## Asaas

bee-link has **no app** at Asaas: each shop pastes its own account's API key (BEELINK-202), the charges are created in that account, and the money never passes through bee-link. The key is sealed under the same `INTEGRATIONS_SECRET_KEY`, so connecting needs it set.

- **`ASAAS_ENV=production` in production.** It defaults to `sandbox`, where nothing is really charged. It decides the address (`api.asaas.com` or `api-sandbox.asaas.com`) and which keys a shop may paste: `$aact_prod_…` in production, `$aact_hmlg_…` in the sandbox. Switching it disconnects nothing on its own; each shop connects again with a key of the new environment.
- **`ASAAS_CONTACT_EMAIL`** names bee-link in the `User-Agent`, which Asaas requires, and is the address Asaas warns when a shop's webhook queue pauses. It defaults to `contato@beecoders.net`.
- **The webhook is registered by bee-link, one per shop**, in the shop's own account, when it connects: `https://<WEB_DOMAIN>/api/integrations/asaas/webhook`, built from `WEB_URL`. Nothing is registered by hand. With a `WEB_URL` that is not public https (development) none is registered, and payments are found by the reconciliation alone.
- **The receiver ships with the connection.** A webhook registered with nobody answering it fails, and Asaas pauses its queue after 15 failures in a row: that is why BEELINK-202 (connecting) waited for BEELINK-206 (the receiver), and why the whole stack of the epic reaches `main` together. With BEELINK-206 in, connecting is safe to deploy.
- **The webhook's address must reach the web from outside.** `POST https://<WEB_DOMAIN>/api/integrations/asaas/webhook` is public, carries no session and is not origin-checked; the web hands it to the API over the internal network. Anything in front of the web — Traefik, a WAF, a rate limit — must let Asaas's `POST` through with its `asaas-access-token` header and its body untouched. After the first shop connects, check it: Asaas's panel (Integrações → Webhooks) shows the webhook "bee-link (<slug>)" with no interrupted queue, and `asaas_events` gains a row at the shop's first payment.
- **Nothing needs a cron.** The API's own clock runs every minute (`PaymentRoutine`): events that failed are tried again, waiting charges are asked about at Asaas — each less and less often — an order charged online and unpaid three days after its total closed is cancelled once Asaas was heard to hold no payment for it, and each connected shop's webhook is read once a day, which resumes a paused queue and keeps the key in use (Asaas disables one left idle for three months). More than one API replica is fine: rows are claimed, and every write is idempotent.
- **An account Asaas has not approved connects, and charges nothing** (BEELINK-278). Its key is good, and Asaas refuses every Pix and card of it (`invalid_billingType`, "sua conta precisa estar aprovada"). bee-link reads the verdict — `general` of `GET /v3/myAccount/status` — when the shop connects, on the daily look, when the shopkeeper presses "Verificar de novo" in Integrações → Asaas, and when Asaas refuses a charge; it is kept in `store_integrations.accountApproval`. Read as anything but `APPROVED`, the panel says so and the checkout offers no online payment: the shop sells as before Asaas until it is approved. **Not known is not unapproved**: a shop connected before this shipped has `accountApproval` null and is charged as before, until the daily look reads it — within a day of the deploy. A shop approved at Asaas is charged again from the next daily look, or at once from the button; the checkout's kept answer is dropped by the button, and otherwise follows within its revalidation window.
- **A shop's webhook token is a secret.** It is sealed with the key, never returned, and `asaas-access-token` is redacted from the API's request logs. Keep it out of any access log in front of the web that records request headers.
- **Asaas's quota is per shop**, 25,000 requests in twelve hours of the shop's own account. A `429` is honoured until the time Asaas names; nothing is retried in a loop.

## Meta Pixel

bee-link has **no app** at Meta either: each shop gives its own pixel's ID (BEELINK-269) and, to have its purchases told from the server, its own Conversions API access token (BEELINK-274), generated in the shop's Events Manager. Nothing of bee-link's is registered at Meta, and no variable of its own is needed.

- **`INTEGRATIONS_SECRET_KEY` is all it takes**, and only for the token. Without it a shop still saves its pixel's ID — the ID is public — and the panel says the token is not available in this installation.
- **What the server calls:** `POST https://graph.facebook.com/v25.0/<pixel id>/events`, from the API's container, one purchase a request, with the shop's token in the body — never in the address. The version is one constant, `META_GRAPH_VERSION` (`integrations/meta-pixel/meta-conversions-http.client.ts`). The API needs to reach `graph.facebook.com` on 443; nothing of Meta's calls in, so there is no webhook to open.
- **Nothing here was tried against the real Meta, and nothing from the production server.** Its way out is a datacenter address in France. The first shop to save a token should press "Enviar evento de teste" in Integrações → Pixel da Meta and see the event arrive in its Events Manager; a deployment that cannot reach Meta answers "Não foi possível falar com a Meta agora".
- **Nothing needs a cron.** The API's own clock runs every minute (`MetaPurchases`): the purchases owed (`order_meta_purchases`) are claimed and sent, one that failed is tried again after 1, 2, 4… minutes up to every six hours, and one past seven days is given up — Meta takes no event older. More than one API replica is fine: rows are claimed.
- **A token Meta refuses stops that shop's sends** (`store_integrations.secretRefusal`) until its shopkeeper saves another; the panel says so. The pixel in the browser needs no token and goes on.
- **A shop's token is a secret.** It is sealed with the key, never returned, and never written to a log: it travels in request bodies alone, which neither the API nor the web logs. Keep request bodies out of any access log in front of the web.
- **What was sent, and what was not, is in the database:** `SELECT "outcome", "lastError", "processedAt" FROM order_meta_purchases WHERE "orderId" = …` — `SENT`, `SKIPPED` (no token then, the buyer's consent gone, the order cancelled) or `GIVEN_UP` (Meta's own words, or too old). No row is an order that owed nothing: no consent kept, or registered in the panel.

## The landing's own measurement

Beelink measures its own site with Google Analytics — the landing, and the two screens a shopkeeper signs in and signs up at — and only for a visitor who accepted the landing's cookie notice (the notice is BEELINK-319, the script BEELINK-320).

- **`SITE_GA_MEASUREMENT_ID` is the switch**, a GA4 measurement ID (`G-…`), read at runtime by the `web` service. Set, the landing shows the notice and a "Cookies" in its footer, and a visitor who accepts has Google's script loaded on those three pages; unset, it asks nothing, writes no cookie and measures nothing. A value that is not a GA4 ID stops the web from starting, on purpose.
- **Production only, and only with BEELINK-320 deployed.** The notice says a yes sends data to Google: with the ID set on a build that has only BEELINK-319 it would say so while nothing is sent.
- **The ID lives in Dokploy's Environment**, never in the repository. It reaches a browser only in the page of a visitor who said yes.
- **In the GA4 property, leave Google Ads unlinked and Google signals off.** The privacy policy says the measurement is not for advertising and names two cookies, `_ga` and `_ga_<id>`; a linked Ads account writes more.
- **In the GA4 property, switch off "Page changes based on browser history events"** (Admin → Data streams → the web stream → Enhanced measurement → Page views → Show advanced settings). The site tells each page view itself, with the address's parameters taken out. Left on, Google's library tells one of its own at every change of the address — twice the views between the three pages, and the whole address. The app shuts the library before the address changes (`src/instrumentation-client.ts`), but that was tried against a stand-in written from Google's documentation and never against Google's library: the setting is the control, the code a second one.
- **To see it working, in production:** open the landing in a fresh window, accept the notice, and read *Reports → Realtime* in the GA4 property: a `page_view` for `/` within seconds; one more for `/signup` after "Começar agora" — one, not two; a `sign_up` after an account is created; nothing more after "Cookies" → "Recusar", and no `_ga` cookie left in the browser (DevTools → Application → Cookies). *Admin → DebugView* shows each event's parameters once the Google Analytics Debugger extension is on: a page view's `page_location` carries no parameter but `utm_*`. In DevTools' Network tab, no answer or a refusal means no request to `googletagmanager.com` or `google-analytics.com` at all. Nobody has seen an event reach a real property yet: BEELINK-320 was tried with a made-up ID and every request to Google answered by the test.

## Shop domains

A shop may have a domain of its own (BEELINK-281): its owner saves it (`PUT /api/stores/:slug/custom-domain`), points its DNS at this server, and the API checks it — the DNS first, then an answer over HTTPS — and tells the web which host is which shop's. The web opens the shop at that host once the domain is `ACTIVE` (BEELINK-283); the panel's screen is BEELINK-285, and until it is in a domain is saved through the API's route alone.

- **What an `ACTIVE` domain changes for a visitor.** `https://<domain>/` is the shop's home, and every address of the shop there has no slug; `www.<domain>` and `https://<domain>/<slug>/…` lead for good (308) to the address without them; and `https://<WEB_DOMAIN>/<slug>/…` leads for good to the domain, path and query kept — which is what keeps alive the links already shared and the ones in a shopper's e-mails, which the API still writes with `WEB_URL`. The panel stays at `https://<WEB_DOMAIN>/admin/<slug>`. A `PENDING` domain changes nothing. A shopper signs in at the domain by e-mail or with "Continuar com Google" (BEELINK-284): Google still returns to the one registered address, `https://<WEB_DOMAIN>/api/customer/google/callback`, and the sign-in is carried from there to the domain by a code good once, for a minute, which only the browser that began it can trade — so a new domain needs nothing registered at Google, and no variable. The order's chat opens its socket at the platform's origin, and the API answers it for every `ACTIVE` domain's origin.
- **The web tells its own host from a shop's by `WEB_DOMAIN`**, which the compose now hands to the `web` service too: a request by that host never asks whose host it is. Any other host is looked up in a copy of the API's table (`GET /custom-domains`, over the internal network) that the web keeps in memory for **one minute**. So a domain saved, activated or removed takes up to a minute to change what is served, and nothing — no redeploy, no restart short of the web's own — makes it sooner. With the API out when the web starts, the copy is empty and every host is served as the platform's until the first read that works.
- **A request reaches the web by a shop's domain only if Traefik routes that host to it**, with `X-Forwarded-Host` saying the host the visitor typed: that header, then `Host`, is what the web reads. Both entries of a domain are needed — with and without `www` — or `www.<domain>` never reaches the web to be sent on.
- **`SHOP_DOMAIN_TARGET_IPS` is this server's public IPv4** — the address `WEB_DOMAIN`'s own `A` record points at; several, comma-separated, if the server has several. It is what a shopkeeper is told to point the domain's `A` record at, and a domain is taken for pointing here only when its `A` records are exactly these. Unset, a domain can be neither saved nor checked (`503 CUSTOM_DOMAIN_UNAVAILABLE`). IPv4 only: a domain's `AAAA` records are not read.
- **`SHOP_DOMAIN_RESERVED_HOSTS` names every other host this server's web answers on** — an earlier domain kept alive, an alias — comma-separated. Such a host already points here and already has its router and its certificate, so a check passes it at once: left out, the first shop to save it has it `ACTIVE`, and the web opens that shop there. Listed, it is refused like `WEB_DOMAIN` itself, with its subdomains. Production's is `link.beecoders.net`, which answered on 08/10/2026.
- **The router and the certificate of each domain are still added by hand**, until BEELINK-282: in Dokploy, the compose's **Domains** tab, two entries a domain — with and without `www` — on the service `web`, port 3000, HTTPS, Let's Encrypt, then a redeploy. Let's Encrypt validates over HTTP, so the domain's DNS must point here before the entry is added. Saving a domain adds no router: one whose DNS is right and that has no entry yet stays `PENDING` with `HTTPS_CERTIFICATE_INVALID`, since Traefik answers a host it does not know with its default certificate (seen on the production server on 08/10/2026).
- **What a check asks:** the domain's `A` records, of the DNS the `api` container uses, and then `GET https://<domain>/favicon.ico`, opened to the address in `SHOP_DOMAIN_TARGET_IPS` with the domain's name in the handshake. So the `api` container must reach the server's own public address on 443. Where it cannot — every check ends `HTTPS_UNREACHABLE` — set `SHOP_DOMAIN_PROBE=false`: the DNS being right is then enough, and nothing tells a domain that has its certificate from one that does not.
- **A check that fails never moves an `ACTIVE` domain back to `PENDING`**: the problem is answered and kept, and the status stays. Taking a domain off a shop is its owner removing it (`DELETE` on the same route), or `UPDATE stores SET "customDomain" = NULL, "customDomainStatus" = NULL, "customDomainCheckedAt" = NULL, "customDomainProblem" = NULL WHERE slug = …`.
- **A domain belongs to the first shop that saves it.** Pointing an `A` record at a shared address proves nothing about which shop it is for. While each domain is added by hand, look at which shop holds it before adding its entry: `SELECT slug, "customDomain", "customDomainStatus" FROM stores WHERE "customDomain" IS NOT NULL`.
- **Nothing here was tried on the production server**, the `api` container reaching its own public address least of all. The first domain is the test: with its DNS pointed and its entry added, `POST /api/stores/:slug/custom-domain/check` should answer it `ACTIVE`.

## bee-link's own plans

What a page pays bee-link (BEELINK-218) is charged at bee-link's own Asaas account, apart from every shop's. That account holds the shopkeeper's customer record (BEELINK-291) and each page's subscription, made when its owner chooses a cycle (BEELINK-292); bee-link learns of each payment by reading that account (BEELINK-221).

- **`ASAAS_PLATFORM_API_KEY` is the key of bee-link's own Asaas account**, of the same Asaas as `ASAAS_ENV`: `$aact_prod_…` in production, `$aact_hmlg_…` in the sandbox. A key of the other one **stops the boot**, with a message that names the variable and never the key. Left out, the API runs as before and the billing account's routes answer `503 BILLING_UNAVAILABLE`. It is configuration, like `JWT_SECRET`: never sealed in the database, and never logged or answered.
- **The key begins with `$`, and Compose expands `$NAME` in the Environment it is given.** Write it between single quotes, `ASAAS_PLATFORM_API_KEY='$aact_prod_…'`, which Compose's `.env` syntax takes literally. Written bare or in double quotes, the key reads as the names of variables that do not exist: the API receives nothing of it, and Compose prints those names — the key's own body — in a warning (`The "aact_…" variable is not set`), which lands in the deploy's log. A key written that way is replaced at Asaas. Seen with Docker Compose and a made-up key, in a container: single quotes arrive whole. **Not tried on Dokploy itself.** The check is the API's own log at boot, which says either `bee-link's own Asaas account is set up (PRODUCTION)` or that no key was given — and should a deployment log ever show the key, replace it at Asaas.
- **`ASAAS_PLATFORM_WEBHOOK_TOKEN`** is what Asaas sends back with every event of that account, 32 to 255 characters with no space: `openssl rand -base64 32`. The API refuses a delivery without it (`401`), and it is a secret like the key — redacted from the request logs, and to be kept out of any access log in front of the web.
- **The platform's webhook is registered by the API, not by hand** (BEELINK-221): `https://<WEB_DOMAIN>/api/billing/asaas/webhook`, built from `WEB_URL`, named "bee-link (assinaturas)" in Asaas's panel, sending in order the payment and subscription events the billing reads. Only where `BILLING_ENFORCED` is `true` and both the key and the token are set, and `WEB_URL` is public https: in development nothing is registered. The API looks at it on its first pass after a boot and then once a day: it searches the account's webhooks for that address before it registers one — the account may hold other products' — and sets going again one found off or with its queue interrupted, handing it the token of the Environment.
- **Changing the token:** Asaas never shows a webhook's token back, so the API cannot see that the one registered is old. Change it in the Environment and then remove the webhook "bee-link (assinaturas)" in Asaas's panel (Integrações → Webhooks): the API registers it again, with the new token, on its first pass after the redeploy. Left alone, the old one's deliveries are refused until Asaas interrupts its queue, and the next daily look mends it.
- **Nothing needs a cron**, and no payment depends on the webhook alone: the API's own clock (`BillingRoutine`, every minute) works the events again that failed, reads at Asaas each page whose turn came — a page waiting on a charge more and more rarely, an active one on the last day it covers and just after — and looks at the webhook. A delivery and a read write through the same door, so a payment both reach is written once. With `BILLING_ENFORCED` off or no key, none of it runs.
- **The webhook's address must reach the web from outside**, as the shops' does: a `POST` with its `asaas-access-token` header and its body untouched. After the first deploy with it on, check: Asaas's panel lists "bee-link (assinaturas)" with no interrupted queue, the API's log says `bee-link's own Asaas webhook was registered`, and `billing_events` gains rows at the first payment. An event about something else the account holds is answered and written `IGNORED`.

- **`BILLING_ENFORCED` is left out until the day charging starts** — and switched on only in the order of [Switching charging on](#switching-charging-on). Unset or `false`, nothing is charged, nothing locks and the panel says nothing of a plan. A page's 7-day trial is counted from its creation either way, so the day it is set to `true` every page created more than seven days before reads as expired, unless a free month covers it. **Set to `true` with `ASAAS_PLATFORM_API_KEY`, it locks** (BEELINK-223), at once and with no step of its own: every page whose trial and free month ended unpaid has its panel closed but for its subscription and its shop window off the air — an exempt one excepted. With the switch on and no key, nothing locks: no page could pay.
- **`AFFILIATE_LINKS_ENABLED` is left out until the new privacy policy is published** (IMPULSEIA-105). Unset or `false`, an affiliate's link opens the shop and credits nobody: no banner, no visit counted, no `bl_affiliate` cookie on anyone's browser — whatever each shop's own programme says. Set it to `true` only once the policy that tells of that cookie, and of the buyer's name an affiliate reads, is live — step 5 of [The affiliates epic](#the-affiliates-epic).
- **A coupon of bee-link's — one free month for a page that never paid, once a page — is made from the `api` container's terminal** (BEELINK-224), never in the repository: a code there is a code anyone reads. The exception is a campaign's code, already printed on bee-link's own posts: `JANEIRO27` — 500 pages, until 31/01/2027 is over — is made by the migration `20270102173000_coupon_janeiro27`, once, and is switched off with `disable` as any other. In Dokploy: the stack's `api` service, **Terminal** — in the image's working directory, `/app` (`cd /app` first should it open elsewhere):
  - `node dist/scripts/platform-coupon.js create --code <CODE> --max-uses <N> [--expires <YYYY-MM-DD>]` — the last day is on Brasília's calendar; without `--expires` it never ends, and without `--max-uses` any number of pages may use it;
  - `node dist/scripts/platform-coupon.js list` — every coupon, where it stands and how many pages used it;
  - `node dist/scripts/platform-coupon.js disable --code <CODE>` — no page uses it from then on; the months it gave stay given.

  The container already holds the database's address and every variable the command reads, so nothing is passed to it — and it is the `api` service, not `migrate`, whose stage lacks them. A coupon is taken only where `BILLING_ENFORCED` is `true` and the key is set. Pick a code nobody guesses — eight characters or more, not a word — and always a limit: a code is a free month for whoever types it, and the route allows an address five tries a minute (`AUTH_RATE_LIMIT_*`).
- **The plans and their prices are the seed's** — `apps/api/prisma/seed/plans.sql`, run by `migrate` on every deploy. A price or an `active` changed by hand in the database is put back by the next deploy; change the file. The landing shows its own copy of the prices (`apps/web/src/lib/plans.ts`), and the two are changed together.
- **Every page that existed on 13/10/2026 was given a free month by the deploy of BEELINK-297** — a migration, `20261015170000_pages_that_existed`, that `migrate` runs once: a page created before 14/10/2026 began in Brasília is free until 13/11/2026 is over, whatever the day charging is switched on, and a page with no subscription — one from before subscriptions existed — was given the one a new page is born with, its trial counted from its creation. It never shortened a later free month, and left an exempt page and one that paid alone. A page created from 14/10 on has its trial alone. Nothing was sent: the notice below goes only when it is run.

### Switching charging on

Three commands prepare it, each run where the coupon's is — the stack's `api` service, **Terminal**, in `/app` — and each says how it is used with `help`. They write to the terminal, never to a log, and exit `0`, `1` when refused (nothing written) or `2` when asked wrongly.

- `node dist/scripts/billing-report.js [--on <YYYY-MM-DD>]` — how the pages stand, now or as that day begins in Brasília: how many are exempt, locked with charging on (and why), open on a plan paid for, free and until which day, in their trial — and, apart, the pages created after 13/10/2026 whose trial is over, which lock the day charging is switched on. It says whether this deployment locks pages at all.
- `node dist/scripts/page-exemption.js exempt --slug <SLUG>`, `unexempt --slug <SLUG>` and `list` — a page bee-link charges nothing for, by its own choice: never locked, never charged. Only a page that never paid is exempted (one that paid has its subscription at Asaas, which this cannot stop); its trial and free month stay on it, and count again once it is unexempted.
- `node dist/scripts/charging-notice.js send --on <YYYY-MM-DD>` and `status` — the e-mail that tells each shopkeeper with a page that locks the day charging starts, the price of each cycle by page and the day each of their pages locks. `--on` is the day `BILLING_ENFORCED` will be switched on, seven days from today or later. Each shopkeeper is told once, ever: a second `send` tells only one not told yet, and one with another day is refused. The command only writes the notices; the `api` service that is running sends them within a minute, from its outbox, and `status` says how many went. It goes out with charging off — it is what comes before.

The order:

1. **Read the report** for the day you mean to switch on: `node dist/scripts/billing-report.js --on <YYYY-MM-DD>`.
2. **Exempt** bee-link's own pages, the test pages and any pilot shop, one `exempt --slug` each, and read `list` and the report again.
3. **Tell the shopkeepers**: `node dist/scripts/charging-notice.js send --on <YYYY-MM-DD>`, then `status` until every notice is done; a notice given up names the shopkeeper to tell some other way.
4. **Wait the seven days.** Switching on later than the day told needs nothing more; switching on earlier breaks the promise the notice made, and nothing in the stack stops it.
5. **Switch on**: `BILLING_ENFORCED=true` beside `ASAAS_PLATFORM_API_KEY` in the Environment, and a redeploy. Read the report once more: what it says is locked is locked.

In homologation the notice goes through homologation's own `SMTP_URL`: check it is a test inbox before running `send` there.

## The affiliates epic

The affiliates epic (IMPULSEIA-100) arrives as nine stacked pull requests. Everything in it runs on the first deploy, but its link credits nobody until the last step below. Deploy it in this order:

1. **Merge the stack in order**: #305 (AF1) into `main`, then #306, #307, #308, #309, #310, #311, #312 and #313 (AF9), each after the one below it. Each PR's base is the previous one's branch, and GitHub retargets the next PR to `main` as each is merged. #313 carries the new legal texts, and is merged only after their review (step 3).
2. **Before the first deploy of the epic, check the two new reserved slugs**: no store uses `afiliado` or `convite`, as its address now or as one it left, in both `stores` and `store_slug_history`:

   ```sql
   SELECT slug FROM stores WHERE slug IN ('afiliado', 'convite')
   UNION ALL SELECT slug FROM store_slug_history WHERE slug IN ('afiliado', 'convite');
   ```

   A store found there keeps working, but its address hides the affiliates' area (`/afiliado`) or the invite's page (`/afiliado/convite`): move it first.
3. **Get the new privacy policy and terms reviewed**, version `2026-11-12` in `apps/web/src/locales/legal/pt-BR.ts`. If they are published on another day, the version moves to that day in `packages/contracts/src/legal.ts`, `apps/api/src/modules/auth/auth.constants.ts`, the texts and their tests, in one commit, before #313 is merged.
4. **The migrations run by themselves** in the `migrate` service, in this order: `20261111120000_affiliate_program`, `20261111130000_affiliates`, `20261112120000_affiliate_visits`, `20261112130000_affiliate_commissions`, `20261112140000_affiliate_payouts`, `20261112150000_affiliate_payout_notices`. Of the tables that existed before, only `orders` changes, by two nullable columns (`affiliateId`, `affiliateVisitAt`): no existing row is rewritten.
5. **Only after the new policy is live**, set `AFFILIATE_LINKS_ENABLED=true` in the API's Environment and redeploy. Until then every store's programme can be set up and its affiliates invited, but no link credits, no `bl_affiliate` cookie is written, no visit is counted, and no order can be given an affiliate, whether placed on the window or registered in the panel. After the switch, check one store: `/<store>/<name>` of an active affiliate shows the card, and the cart shows "Indicação de …".

### The "Seja afiliado" page

A shop's public affiliate page and its applications (plan `2026-11-14--afiliados-candidatura-publica`) arrive as two stacked pull requests on top of the epic: #321 — the API, and the panel, which #322 merged into it — into `main`, then #323 (the storefront).

1. **Before the first deploy, check the page's two new words**, now reserved in every vocabulary: no category of any shop — now or before a rename — and no affiliate's `/name` takes `seja-afiliado` or `become-an-affiliate`:

   ```sql
   SELECT 'category' AS kind, "storeId", slug FROM product_categories WHERE slug IN ('seja-afiliado', 'become-an-affiliate')
   UNION ALL SELECT 'category (old)', "storeId", s FROM product_categories, unnest("slugHistory") AS s WHERE s IN ('seja-afiliado', 'become-an-affiliate')
   UNION ALL SELECT 'affiliate', "storeId", slug FROM affiliates WHERE slug IN ('seja-afiliado', 'become-an-affiliate');
   ```

   A row found there keeps working until #323 is deployed, and then its address is the page's instead: rename the category, or ask the affiliate to choose another `/name`, first.
2. **The migration runs by itself**: `20261114172819_affiliate_page_applications` creates `affiliate_pages` and `affiliate_applications`, and touches no table that existed.
3. **`AFFILIATE_APPLICATION_RATE_LIMIT_MAX` and `_WINDOW`** may be left out: the defaults are 5 a 10 minutes per address.
4. **Nothing of it is seen before `AFFILIATE_LINKS_ENABLED=true`** (step 5 above): until then the panel saves the page and its texts, and the shop window neither draws it nor takes an application. The privacy policy that tells of the applications is the unpublished one the switch already waits on: its review covers the page too.

## Homologation

A second Compose service in Dokploy, on the branch `homolog`, from the same file. It is a stack of its own, and **none of its Environment is copied from production**: a value pasted across is how one of the two stops working.

| Variable | In homologation |
|---|---|
| `APP_ENVIRONMENT` | `homolog` — the flag "AMBIENTE DE HOMOLOGAÇÃO" over every page, and `noindex`. Production leaves it unset |
| `STACK_NAME` | its own, e.g. `beelink-homolog`. Traefik's router names are global: the same name as production and one of the two domains answers 404 |
| `WEB_DOMAIN` | its own host, with its own `A` record |
| `POSTGRES_PASSWORD`, `JWT_SECRET`, `INTEGRATIONS_SECRET_KEY` | generated again. The database is its own volume; a production session or sealed token must mean nothing here |
| `SMTP_URL`, `MAIL_FROM` | a mailbox or a sandbox inbox of its own, so a made-up shop never writes to a real customer under production's sender |
| `MELHOR_ENVIO_ENV` | `sandbox`, with the **sandbox app's** id and secret and `MELHOR_ENVIO_REDIRECT_URI` on this domain. The sandbox app registers this domain's callback and webhook |
| `ASAAS_ENV` | `sandbox` (or unset, which is the same). Shops paste `$aact_hmlg_…` keys |
| `ASAAS_PLATFORM_API_KEY` | left out, or a **sandbox** account's key (`'$aact_hmlg_…'`, in single quotes). Production's would stop the boot here |
| `ASAAS_PLATFORM_WEBHOOK_TOKEN` | generated again. With the key and `BILLING_ENFORCED`, the API registers a webhook of its own at the sandbox account, at this domain's address |
| `R2_*` | buckets and a token of its own: a picture deleted or a document sent here is never production's |
| `GOOGLE_*` | left out, or a client with this domain's redirect URI registered |
| `SITE_GA_MEASUREMENT_ID` | left out: made-up visits to a made-up site are not production's to count, and the landing then asks nothing |

**Two stacks share `dokploy-network`, and a service name is an alias on it.** The web reaches its API as `api-internal`, an alias on the stack's own network alone; `http://api:3001` would resolve to either stack's API once both are up, and production would read homologation's database (06/10/2026: it did). Anything else one service calls another by must be on `internal` only — `postgres` is — or go by an alias of its own.

`homolog` moves forward to `main` by a fast-forward, never the other way: nothing is committed to it.

## Constraints

- **HTTPS only.** Session cookies are `Secure` in production; over plain HTTP the browser drops them and nobody signs in.
- **One API instance.** The order chat keeps its sockets in process memory. Scaling out needs a Socket.IO adapter and sticky sessions first — [realtime.md](realtime.md) says which.
- **The e-mail provider is not optional.** Every account is born unverified, and the cart requires a signed-in shopper: without SMTP, nobody can buy.
- **`NEXT_PUBLIC_*` is decided at build time** — the MapTiler tile key and the realtime origin. Changing either means a redeploy, not a restart.
- **Backups are not automatic.** The database lives in the `postgres-data` volume. Schedule Dokploy's volume backup or a nightly `pg_dump` to storage off the server before the first real shop signs up.
- **A proxy in front of Traefik** (Cloudflare proxied) must be trusted in `TRUST_PROXY` and in Traefik's `forwardedHeaders.trustedIPs`, or every visitor shares one rate limit.
