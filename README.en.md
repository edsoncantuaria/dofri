# Sineta

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-f38020)

**English** · [Português](README.md)

**An AI WhatsApp attendant for small businesses: it only answers what the owner approved, and rings the bell when it doesn't know.**

Sineta ("little bell") reads the messages arriving on a business's WhatsApp and answers using only the **answers the owner approved**, always citing the source. When a question has no approved answer, when the customer asks for a person or complains, or when a quote goes above a set amount, the assistant stops, alerts the team with a **conversation summary**, and the chat moves to the bell queue. Unanswered questions become **gaps** grouped in a notebook, and each gap turns into an approved answer in one click.

The UI copy is in Brazilian Portuguese (the target market); code, docs and tests are written to be readable in English too.

![Conversations: bell queue and open conversation](prints/conversas-1440.png)

## What works today

- **Accounts and multi-tenancy:** sign-up, login (PBKDF2 + `HttpOnly`/`Secure`/`SameSite=Lax` cookie, session in D1), login rate limiting, password reset through a single-use link sent by n8n. Each account only ever sees its own business.
- **Support flow:** bell queue, take over, reply, internal note, resolve (with confirmation), hand back to the assistant, reopen; server-side search by name, phone and pet; the WhatsApp 24-hour window is enforced in the panel **and** on the server (outside it only an approved template can be sent).
- **Answer engine:** greeting → bell rules → approved answer → AI restricted to approved answers → no answer. A bell rule does **not** create a gap; only an unanswered question does.
- **Gap notebook:** groups similar questions, counts distinct customers, turns into an approved answer or gets ignored.
- **Test the assistant:** a test chat running through the same engine as WhatsApp, flagged as a test, sending nothing.
- **The assistant:** name, tone, greeting, hours, bell rules and the team's WhatsApp number (gets a summary on every bell).
- **Reports:** computed from period events (today, 7 and 30 days), with CSV export.
- **Plan and payment:** pay in full, installments (2–12×), half now, or partial payment (the balance is recorded). Mercado Pago Checkout Pro with `installments`, signature-validated webhook, payment re-fetched from the provider's API. Without `MERCADOPAGO_ACCESS_TOKEN` the screen says payment isn't configured.
- **System status:** reads what is configured in the environment (WhatsApp, AI, e-mail, payment) plus the queue.

<table>
  <tr>
    <td><img src="prints/lacunas-1440.png" alt="Gap notebook"></td>
    <td><img src="prints/testar-1440.png" alt="Test the assistant"></td>
  </tr>
  <tr>
    <td><img src="prints/assistente-1440.png" alt="Assistant settings"></td>
    <td><img src="prints/plano-1440.png" alt="Plan and payment"></td>
  </tr>
</table>

On mobile:

<img src="prints/conversas-390.png" alt="Conversations on mobile" width="280"> <img src="prints/conversa-390.png" alt="Open conversation on mobile" width="280">

## Running it

Requirements: Node 22+ and npm. Nothing is created on Cloudflare: `wrangler dev --local` uses a local D1.

```bash
npm install
cp .dev.vars.example .dev.vars        # fill INBOUND_SECRET (any long string)
npm run db:migrate:local              # applies migrations/ to the local D1
npm run seed:demo                     # demo business (optional)
npm run dev                           # http://127.0.0.1:8789
```

After `seed:demo`, sign in at `http://127.0.0.1:8789/entrar.html` with `demo@sineta.test` / `demo-sineta-2026`. All data in that business is fictional and labelled **Dados de demonstração** (demo data). Without the seed, create an account at `/comecar.html`.

To see the assistant answer without an AI key, set `AI_STUB=1` in `.dev.vars` (a deterministic responder, **for tests and demos only**).

### Real WhatsApp: two providers

Each business picks its provider under **A assistente → Conexão do WhatsApp** (or in sign-up step 2).

| | WAHA | Meta Cloud API |
|---|---|---|
| What it is | [WAHA](https://waha.devlike.pro/docs/), a self-hosted gateway on top of WhatsApp Web | the official WhatsApp API |
| To connect | scan a QR code | verified Meta business account and a registered number |
| Risk | **unofficial** connection: the number can be blocked | no unofficial-connection risk |
| Outside 24h | Sineta only allows a template, sent as text | only a **Meta-approved** template (`type: template`) |
| Path | `WhatsApp ⇄ WAHA ⇄ n8n ⇄ Sineta` | `WhatsApp ⇄ Meta ⇄ Sineta` (no n8n) |

![Choosing the WhatsApp provider in the panel](prints/conexao-1440.png)

In code, both sit behind one interface (`src/providers/`): verification, inbound parsing, text send, template send and capabilities. WAHA goes through n8n because a Cloudflare Worker can't reach a WAHA on a private network; Meta talks to the Worker directly.

#### WAHA

1. `cp .env.example .env` and fill the secrets (same `INBOUND_SECRET` and `N8N_OUTBOUND_SECRET` as in `.dev.vars`, plus `WAHA_API_KEY` and the dashboard password).
2. `docker compose up -d` starts WAHA (`127.0.0.1:3000`) and n8n (`127.0.0.1:5678`).
3. In n8n, import the flows in [`n8n/`](n8n): `sineta-inbound.json` (WAHA `message` event → `POST /api/webhooks/waha` → `POST /api/sendText`), `sineta-outbound.json` (panel reply → `POST /api/sendText`) and `sineta-email.json` (password-reset e-mail). Create the `SMTP Sineta` credential and activate all three.
4. In `.dev.vars`, point `N8N_OUTBOUND_URL` and `N8N_EMAIL_URL` at the webhooks (already in `.dev.vars.example`). The business id (`SINETA_BUSINESS_ID`) is shown on the connection panel.
5. In the WAHA dashboard (`http://127.0.0.1:3000/dashboard`), start the `default` session and scan the QR code.

Calls to the WAHA API carry the `X-Api-Key` header. The image is pinned to `devlikeapro/waha:noweb-2026.11.1`: the NOWEB engine connects over WebSocket with no browser and uses less memory than WEBJS, while keeping the same `message` event and `/api/sendText` Sineta relies on. **To upgrade WAHA**, change the tag in `docker-compose.yml` on purpose, read the changelog and run the tests.

The `message` event doesn't guarantee a sender name; when the engine sends none, the contact is shown by number. Senders with a hidden id (`@lid`) are shown as "Número oculto" (hidden number).

#### Meta Cloud API

1. Create a Meta app with the WhatsApp product and store the Worker secrets: `wrangler secret put META_ACCESS_TOKEN`, `META_APP_SECRET` and `META_VERIFY_TOKEN` (locally, in `.dev.vars`).
2. In the Meta dashboard, point the webhook at `<APP_URL>/api/webhooks/meta` (public HTTPS required), use the same verify token and subscribe to the `messages` field.
3. In Sineta, choose **Meta Cloud API** and enter the `phone_number_id`.
4. Get templates approved in Meta and register each name and language on the same panel. `{{nome}}` in Sineta's text maps to the template's `{{1}}` variable.

Inbound requests have `X-Hub-Signature-256` (HMAC-SHA256 of the raw body) checked in constant time, delivery statuses are ignored and a message is never processed twice. Sending uses the Graph API version pinned in `META_GRAPH_VERSION` (`wrangler.toml`).

**Where secrets live:** D1 only stores non-secrets (provider, `phone_number_id`, template names). Access token, app secret and verify token are Worker secrets, so **one installation serves one Meta app**; each `phone_number_id` belongs to a single business.

Current limits: text messages only; the bell notice to the team number is free text, so through Meta it only arrives if that number wrote in the last 24 hours. Both providers are tested against stand-ins: no real number was paired for this repository.

## Environment variables

Local secrets live in `.dev.vars` (git-ignored); in production, `wrangler secret put`. `.dev.vars.example` and `.env.example` contain names only.

| Variable | Required | Purpose |
|---|---|---|
| `INBOUND_SECRET` | yes | Secret for the `x-sineta-secret` header n8n sends to `POST /api/webhooks/waha` |
| `APP_URL` | yes (`wrangler.toml`) | Public app URL; used in e-mail links and payment return URLs |
| `OPENROUTER_API_KEY` | for AI | OpenRouter key. Without it only approved answers with a keyword match are used |
| `OPENROUTER_MODEL` | no | Model (default `inclusionai/ling-3.0-flash`) |
| `N8N_OUTBOUND_URL` | to reply from the panel | Webhook of the `sineta-outbound` flow |
| `N8N_EMAIL_URL` | for password reset | Webhook of the `sineta-email` flow. Without it the screen shows a clear error |
| `N8N_OUTBOUND_SECRET` | with the two above | Secret Sineta sends to n8n in the `x-sineta-secret` header |
| `META_ACCESS_TOKEN` | Meta provider | Graph API Bearer token (Worker secret) |
| `META_APP_SECRET` | Meta provider | Validates `X-Hub-Signature-256` (Worker secret) |
| `META_VERIFY_TOKEN` | Meta provider | Webhook verification (Worker secret) |
| `META_GRAPH_VERSION` | no (`wrangler.toml`) | Pinned Graph API version |
| `WAHA_API_KEY` | WAHA provider (`.env`) | `X-Api-Key` header of the WAHA API |
| `WAHA_DASHBOARD_USERNAME` / `WAHA_DASHBOARD_PASSWORD` | WAHA provider (`.env`) | WAHA dashboard and Swagger login |
| `MERCADOPAGO_ACCESS_TOKEN` | to charge | Mercado Pago token. Without it: "payment not configured in this environment" |
| `MERCADOPAGO_WEBHOOK_SECRET` | to confirm payments | Secret for the webhook's `x-signature` |
| `AI_STUB` | no | `1` replaces the AI with a deterministic responder (tests and demos) |
| `MERCADOPAGO_API_BASE` / `META_API_BASE` | no | Tests only: point at a local server |

## Architecture

```
public/                static pages + vanilla JS (modules on window.SINETA) — served as Worker assets
src/index.ts           Hono: mounts routes and guards the panel pages (no session → login)
src/routes/            HTTP edge: validates bodies with zod and calls services
src/engine/            pure answer engine (rules, matching, restricted AI) — no database access
src/providers/         WAHA and Meta Cloud API behind a single interface
src/services/          use cases (conversations, gaps, answers, reports, events)
src/auth/  src/billing/ session and password · plans, installments, Mercado Pago
src/db/schema.ts       Drizzle ORM over D1; migrations/ generated by drizzle-kit
n8n/  docker-compose   importable flows and the local WAHA + n8n stack
```

Decisions worth knowing:

- **Database-free engine.** `decide()` takes text, settings and answers and returns a decision. That's why the test chat and WhatsApp share exactly the same path.
- **The AI never invents.** The model only sees approved answers and must return the `answerId` it used; an unknown id becomes "no answer".
- **Gap ≠ bell by rule.** Complaints, requests for a human and amounts over the limit ring the bell without polluting the notebook.
- **Panel and server enforce the same rules.** The 24-hour window and the "resolve" confirmation are checked in the API, not just in the browser.
- **Payments never trust the webhook body.** The signature is validated and the payment is re-fetched from Mercado Pago before any credit; replaying the webhook doesn't add twice.
- **No dead controls.** Non-configurable rules (an unanswered question always rings the bell; prices only come from approved answers) are shown as notes, not toggles. `/estados.html` became the **System status** page, read from the real environment.

## How the deploy would go (documented only)

None of this was run for this repository.

1. `npx wrangler d1 create sineta-db`, then replace `database_id` in `wrangler.toml` with the returned id.
2. `npx wrangler d1 migrations apply sineta-db --remote`.
3. Set `APP_URL` to the final domain and store secrets: `wrangler secret put INBOUND_SECRET` (likewise `OPENROUTER_API_KEY`, `N8N_OUTBOUND_URL`, `N8N_EMAIL_URL`, `N8N_OUTBOUND_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` and, for Meta, `META_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN`).
4. `npm run build` validates the bundle (`wrangler deploy --dry-run`); `npx wrangler deploy` publishes.
5. In Mercado Pago, point the webhook to `<APP_URL>/api/webhooks/mercadopago`. n8n and WAHA run on your own VPS with `docker compose`.

## Tests

```bash
npm run check       # tsc --noEmit + eslint
npm test            # Vitest: unit and integration against an in-memory D1 (Miniflare)
npm run test:e2e    # Playwright: boots wrangler dev --local with migrated + seeded D1 and n8n, WAHA, Graph API and Mercado Pago stand-ins
npm run screenshots # regenerates prints/ (needs npm run dev + seed:demo)
```

- **Vitest (82 tests):** WAHA and Meta providers (fixtures, verification, signature, ignored statuses, text vs. template), answer engine, bell × gap, 24-hour window, suggestions, search, authentication (sign-up, expiry, rate limiting, password reset), installments and partial payment, webhook signature, idempotent credit, tenant isolation.
- **Playwright (75 tests):** full flows (provider choice, inbound through both webhooks, reply inside the window, approved template outside it, onboarding, login, password reset through n8n, incoming message → sourced answer → bell → take over → reply → note → resolve with confirmation, search, gap → answer, test chat, installment and partial plans with webhook) and **quality at 1440, 1366, 768 and 390 px** across the 13 screens: no console errors, no horizontal scroll, no external requests, AA contrast (axe) and touch targets ≥ 44 px on phone/tablet. Run captures go to `capturas/` (git-ignored).
- AI in tests is `AI_STUB`; no test calls OpenRouter.

## License

[MIT](LICENSE).
