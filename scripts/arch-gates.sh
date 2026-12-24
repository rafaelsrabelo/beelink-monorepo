#!/usr/bin/env bash
# Architecture gates — structural rules a type-checker cannot express.
# Each gate mirrors a non-negotiable in AGENTS.md or a workspace contract, and
# names the doc it enforces. A gate whose target does not exist yet passes, and
# arms itself the day that directory appears.
#
# Usage: pnpm arch-gates
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT" || exit 1

failed=""

# Migration ratchet. A pre-existing violation count frozen as a baseline, so
# only a NEW violation fails. Every entry must name who burns it to zero — a
# baseline with no owner is just a permanently tolerated violation.
baseline_for() {
  case "$1" in
    *) echo 0 ;;
  esac
}

owner_of() {
  case "$1" in
    *) echo "—" ;;
  esac
}

# gate <name> <message> <paths> <pattern> [extra grep args...]
# <paths> is one path or a space-separated list; missing paths are dropped, and
# the gate skips only when none of them exist yet.
gate() {
  local name="$1" message="$2" paths="$3" pattern="$4"
  shift 4

  local targets="" p
  for p in $paths; do
    [ -e "$p" ] && targets="$targets $p"
  done

  if [ -z "$targets" ]; then
    echo "✔ ${name} (not armed — no target yet)"
    return
  fi

  local hits count baseline
  # shellcheck disable=SC2086 # word-splitting the target list is the point
  hits="$(grep -rnE "$pattern" $targets --include='*.ts' --include='*.tsx' "$@" 2>/dev/null)"
  count=0
  [ -n "$hits" ] && count="$(printf '%s\n' "$hits" | wc -l | tr -d ' ')"
  baseline="$(baseline_for "$name")"

  if [ "$count" -eq 0 ]; then
    echo "✔ ${name}"
  elif [ "$count" -le "$baseline" ]; then
    echo "✔ ${name} (ratchet: ${count}/${baseline} pre-existing — $(owner_of "$name"))"
  else
    echo "✖ ${name}"
    echo "  ${message}"
    printf '%s\n' "$hits" | head -20 | sed 's/^/  /'
    failed="${failed} ${name}"
  fi
}

gate "contracts-types-only" \
  "packages/contracts ships no JavaScript — types only. The compiled API runs on Node, which will not strip types from a file under node_modules (packages/contracts/AGENTS.md)." \
  "packages/contracts/src" \
  "^[[:space:]]*(export[[:space:]]+(default[[:space:]]+)?)?(const|let|var|function|class|enum)[[:space:]]" \
  --exclude='*.test.ts'

gate "api/contracts-type-only" \
  "Import contracts as types: 'import type { … }'. A value import compiles, then crashes the running API (apps/api/AGENTS.md)." \
  "apps/api/src" \
  "^import[[:space:]]+\{[^}]*\}[[:space:]]+from[[:space:]]+['\"]@harness-monorepo/contracts"

gate "api/fastify-only" \
  "The API runs on Fastify; the Express adapter is not a dependency (apps/api/AGENTS.md)." \
  "apps/api/src" \
  "@nestjs/platform-express|from[[:space:]]+['\"]express['\"]"

# src/generated is the Prisma client, written by `prisma generate` — not code anyone edits.
gate "api/no-console" \
  "The API logs through pino; console.* bypasses the structured logger (apps/api/AGENTS.md)." \
  "apps/api/src" \
  "console\.(log|info|warn|error|debug)\(" \
  --exclude='*.spec.ts' --exclude-dir=generated

gate "api/env-through-schema" \
  "Configuration is read once, through the zod schema in src/shared/config — nothing else reads process.env (apps/api/AGENTS.md)." \
  "apps/api/src" \
  "process\.env" \
  --exclude-dir=config --exclude-dir=generated

# What a shop's third parties gave it — Melhor Envio's tokens, the Asaas key — is sealed at rest, and
# opened in one folder: a dump that leaks reads nothing, and a log line or an answer elsewhere cannot
# carry it by accident. The Prisma client is generated and names every column.
gate "api/sealed-secret-in-integrations" \
  "A shop's sealed third-party access (secretSealed) and the vault that opens it are read only under src/modules/integrations (apps/api/AGENTS.md, BEELINK-182)." \
  "apps/api/src" \
  "secretSealed|secret-vault" \
  --exclude-dir=integrations --exclude-dir=generated

# Inside that folder, the Asaas key — which creates charges in a shop's own account — is opened in its
# own: nothing else under integrations names the party, so nothing else can seal or open its secret.
# Specs are left out: the vault's own proves a value sealed for one party does not open for another.
gate "api/asaas-secret-in-asaas" \
  "Only src/modules/integrations/asaas seals or opens a shop's Asaas key; nothing else under integrations names the ASAAS party (apps/api/AGENTS.md, BEELINK-202)." \
  "apps/api/src/modules/integrations" \
  "['\"]ASAAS['\"]" \
  --exclude-dir=asaas --exclude='*.spec.ts'

# bee-link's own Asaas key — the one a page's plan is charged with, for every shopkeeper — is read in
# one file, which builds the client around it and hands the key to nothing else: no other file can
# log it, answer it or pass it on, because no other file can name it. The schema that declares it is
# the config folder's. Narrower than the shops' gate above on purpose: a file, not a folder.
gate "api/platform-asaas-key-in-billing" \
  "Only src/modules/billing/platform-asaas.config.ts reads env.ASAAS_PLATFORM_API_KEY, bee-link's own Asaas key; nothing else names it (apps/api/AGENTS.md rule 11, BEELINK-291)." \
  "apps/api/src" \
  "ASAAS_PLATFORM_API_KEY" \
  --exclude-dir=config --exclude-dir=generated --exclude='platform-asaas.config.ts'

# The token Asaas sends back with every event of bee-link's own account (BEELINK-221) is read in one
# file, which compares a delivery's with it and hands it to Asaas when the webhook is registered: no
# other file can log it or answer it, because no other file can name it. A file, as the key's.
gate "api/platform-webhook-token-in-billing" \
  "Only src/modules/billing/platform-webhook.config.ts reads env.ASAAS_PLATFORM_WEBHOOK_TOKEN, the token of bee-link's own Asaas webhook; nothing else names it (apps/api/AGENTS.md rule 11, BEELINK-221)." \
  "apps/api/src" \
  "ASAAS_PLATFORM_WEBHOOK_TOKEN" \
  --exclude-dir=config --exclude-dir=generated --exclude='platform-webhook.config.ts'

# A page's subscription row says what stands at bee-link's own Asaas account for it, and carries the
# claim that lets one request at a time talk to Asaas about it. One folder writes the table: no other
# module can name a subscription Asaas does not hold, or write over a talk in course.
gate "api/page-subscription-in-billing" \
  "Only src/modules/billing writes store_subscriptions: what the row says of Asaas is written by the one talk that holds its claim (apps/api/AGENTS.md rule 11, BEELINK-292)." \
  "apps/api/src" \
  "storeSubscription\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(" \
  --exclude-dir=billing --exclude-dir=generated --exclude='*.spec.ts'

# bee-link's own coupons (BEELINK-224): a coupon's limit holds because one transaction alone moves its
# count, under the page's row lock. A write anywhere else — a client call, or raw SQL naming the tables
# — is a way around it.
gate "api/platform-coupons-in-billing" \
  "Only src/modules/billing writes platform_coupons and platform_coupon_redemptions: a coupon's limit and its once-a-page hold because one place writes them (apps/api/AGENTS.md rule 11, BEELINK-224)." \
  "apps/api/src" \
  "platformCoupon(Redemption)?\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(|\"platform_coupon(s|_redemptions)\"" \
  --exclude-dir=billing --exclude-dir=generated --exclude='*.spec.ts'

# The same for a shop's Conversions API token (BEELINK-274), which sends events to the shop's own Meta
# account: nothing else under integrations names the party, so nothing else can seal or open it.
gate "api/meta-secret-in-meta-pixel" \
  "Only src/modules/integrations/meta-pixel seals or opens a shop's Meta token; nothing else under integrations names the META_PIXEL party (apps/api/AGENTS.md, BEELINK-274)." \
  "apps/api/src/modules/integrations" \
  "['\"]META_PIXEL['\"]" \
  --exclude-dir=meta-pixel --exclude='*.spec.ts'

# A row of order_payments says whether a shop holds a customer's money. It is written in one folder,
# by the door a fact from Asaas comes in by, so no other module can mark an order paid — or unpaid —
# by a write of its own. Reading it is anyone's.
gate "api/order-payments-in-payments" \
  "Only src/modules/payments writes order_payments, order_stray_payments and order_refunds: a fact from Asaas comes in by applyCharge (apps/api/AGENTS.md rule 10, BEELINK-206, BEELINK-208)." \
  "apps/api/src" \
  "order(Stray)?(Payment|Refund)\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(" \
  --exclude-dir=payments --exclude-dir=generated --exclude='*.spec.ts'

gate "web/no-fetch-in-components" \
  "Components never call fetch — a service function plus a TanStack Query hook does, and packages/ui blocks take data through props (docs/ai-rules/state-and-data.md)." \
  "apps/web/src/components packages/ui/src" \
  "(^|[^a-zA-Z0-9_])fetch\("

# A link is a link. Base UI's Button expects a real <button> under it, and rendering an anchor
# there strips the native semantics forms and assistive technology rely on — it throws a console
# error saying so. It is also wrong before that: something that navigates belongs in the tab order
# as a link, middle-clicks into a new tab and offers "copy address". `buttonVariants` is how a link
# wears the button's clothes, and store-card.tsx and store-empty-state.tsx are the precedent.
# This has been written by mistake twice; hence a gate.
gate "ui/no-button-as-link" \
  "A Button rendered as an anchor loses native button semantics (Base UI refuses it). Use <Link className={buttonVariants()}> instead — see packages/ui/src/blocks/store/store-card.tsx." \
  "apps/web/src packages/ui/src" \
  "<Button[^>]*render=\\{<(a |Link|AppLink|AnchorLink)"

gate "web/no-hex-colors" \
  "No hardcoded colours — tokens only, as CSS variables (docs/ai-rules/styling.md)." \
  "apps/web/src packages/ui/src" \
  "#[0-9a-fA-F]{6}([^0-9a-fA-F]|$)|\[#[0-9a-fA-F]{3,8}\]"

gate "web/no-web-storage" \
  "Nothing about a session lives in localStorage or sessionStorage — tokens travel in httpOnly cookies only (apps/web/AGENTS.md)." \
  "apps/web/src packages/ui/src" \
  "(localStorage|sessionStorage)"

gate "web/no-google-font-download" \
  "next/font/google downloads the font during the build, and a build that cannot reach Google fails the deploy — keep the .woff2 in the repository and load it with next/font/local (apps/web/src/components/landing/brand-font.ts)." \
  "apps/web/src packages/ui/src" \
  "from ['\"]next/font/google['\"]"

gate "web/no-bind-address-origin" \
  "A route handler's request.url and nextUrl are the server's bind address behind Traefik (https://0.0.0.0:3000), not the site's — build on publicOriginOf() from src/lib/bff.ts (apps/web/AGENTS.md)." \
  "apps/web/src/app" \
  "(request|req)\.url([^A-Za-z_]|$)|nextUrl\.(origin|href|host|hostname)([^A-Za-z_]|$)" \
  --exclude='*.test.ts'

# The landing says what a page costs from a copy of its own (apps/web/src/lib/plans.ts), kept on
# purpose: it is drawn on the server and must not wait on the API, or fall with it. The API charges
# what the seed writes (apps/api/prisma/seed/plans.sql) and counts the trial by TRIAL_DAYS. This reads
# the amounts off the three files and refuses when the landing says other than the API charges — or
# when it cannot read one of them, which would otherwise pass in silence (BEELINK-293).
landing_prices_match_api() {
  local name="web/landing-prices-match-api"
  local seed="apps/api/prisma/seed/plans.sql"
  local constants="apps/api/src/modules/billing/billing.constants.ts"
  local landing="apps/web/src/lib/plans.ts"

  if [ ! -f "$seed" ] || [ ! -f "$constants" ] || [ ! -f "$landing" ]; then
    echo "✔ ${name} (not armed — no target yet)"
    return
  fi

  local api web
  api="$(sed -nE "s/.*, 'beelink', '[^']*', (true|false), ([0-9]+), ([0-9]+), ([0-9]+),.*/beelink \2 \3 \4/p" "$seed")
$(sed -nE "s/.*, 'beelink-beelia', '[^']*', (true|false), ([0-9]+),.*/beelia \2/p" "$seed")
$(sed -nE 's/^export const TRIAL_DAYS = ([0-9]+);.*/trial \1/p' "$constants")"
  web="$(sed -nE 's/^[[:space:]]*beelink: \{ monthly: ([0-9]+), semiannual: ([0-9]+), annual: ([0-9]+) \},.*/beelink \1 \2 \3/p' "$landing")
$(sed -nE 's/^[[:space:]]*withBeelia: \{ monthly: ([0-9]+) \},.*/beelia \1/p' "$landing")
$(sed -nE 's/^[[:space:]]*trialDays: ([0-9]+),.*/trial \1/p' "$landing")"

  if [ "$(printf '%s\n' "$api" | grep -c .)" -ne 3 ] || [ "$(printf '%s\n' "$web" | grep -c .)" -ne 3 ]; then
    echo "✖ ${name}"
    echo "  Could not read what a page costs off ${seed}, ${constants} and ${landing}: a file changed shape, and this gate has to learn it."
    failed="${failed} ${name}"
    return
  fi

  if [ "$api" != "$web" ]; then
    echo "✖ ${name}"
    echo "  The landing (${landing}) says other than the API charges (${seed}, TRIAL_DAYS in ${constants}). Change both in one commit (BEELINK-293)."
    diff <(printf '%s\n' "$api") <(printf '%s\n' "$web") | sed 's/^/  /'
    failed="${failed} ${name}"
    return
  fi

  echo "✔ ${name}"
}

landing_prices_match_api

echo ""
if [ -n "$failed" ]; then
  echo "── arch-gates: FAILED →${failed}"
  exit 1
fi
echo "── arch-gates: all green ✔"
