# Vozra

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-f38020)

**[English](README.md)** · [Português](README.pt-BR.md) · [Español](README.es.md)

**A WhatsApp bot for neighbourhood shops: it answers prices, opening hours and catalogue questions with what the owner approved, and calls the owner when needed.**

Made for corner shops, salons, pet shops and snack bars. It is not a multilingual tourism concierge, nor a multichannel sales agent with funnels, scheduling or in-chat billing.

Vozra reads the messages arriving on a business's WhatsApp and answers using only the **answers the owner approved**, always citing the source. When a question has no approved answer, when the customer asks for a person or complains, or when a quote goes above a set amount, the assistant stops, alerts the team with a **conversation summary**, and the chat moves to the waiting queue. Unanswered questions become **gaps** grouped in a notebook, and each gap turns into an approved answer in one click.

The UI copy is in Brazilian Portuguese (the target market); code, docs and tests are written to be readable in English too.

![Vozra landing page](prints/hero-1440.png)

![Conversations: waiting queue and open conversation](prints/conversas-1440.png)

## What works today

- **Accounts and multi-tenancy:** sign-up, login (PBKDF2 + `HttpOnly`/`SameSite=Lax` cookie (`Secure` over https), session in D1), login rate limiting, password reset through a single-use link sent by direct SMTP or by n8n. Each account only ever sees its own business.
- **Support flow:** waiting queue, take over, reply, internal note, resolve (with confirmation), hand back to the assistant, reopen; server-side search by name, phone and pet; the WhatsApp 24-hour window is enforced in the panel **and** on the server (outside it only an approved template can be sent).
- **Answer engine:** greeting → call rules → approved answer → AI restricted to approved answers → no answer. A call rule does **not** create a gap; only an unanswered question does.
- **Gap notebook:** groups similar questions, counts distinct customers, turns into an approved answer or gets ignored.
- **Test the assistant:** a test chat running through the same engine as WhatsApp, flagged as a test, sending nothing.
- **The assistant:** name, tone, greeting, hours, call rules and the team's WhatsApp number (gets a summary on every call).
- **Reports and exports:** computed from period events (today, 7 and 30 days), with CSV; an **Export data** menu with conversations, answers, gaps and charges as CSV plus a per-business **JSON backup** (no passwords, sessions or tokens).
- **Plan and payment:** pay in full, installments (2–12×), half now, or partial payment (the balance is recorded). Mercado Pago Checkout Pro with `installments`, signature-validated webhook, payment re-fetched from the provider's API and refunds reflected on the charge. Without `MERCADOPAGO_ACCESS_TOKEN` and `MERCADOPAGO_WEBHOOK_SECRET` the screen says payment isn't configured. An open charge can be **cancelled** (anything already paid stays recorded) and a charge with an approved payment has a printable **receipt**. Each charge is one-off: there is no automatic renewal.
- **Delivery:** the state of every sent message (sent, delivered, read, failed) is updated by the WAHA and Meta webhooks.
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


## Running locally

Requirements: Node 22+ and npm. Nothing is created on Cloudflare: `wrangler dev --local` uses a local D1.

```bash
npm ci
cp .dev.vars.example .dev.vars        # set APP_URL=http://127.0.0.1:8789
npm run db:migrate:local              # applies migrations/ to the local D1
npm run dev                           # http://127.0.0.1:8789
```

Create your account at `/comecar.html`. To see the panel with fictional data (optional, local D1 only), run `npm run seed:demo`: it prints the e-mail and a password drawn on the spot, and the business is labelled **Dados de demonstração** (demo data).

## Configuration

In development values go in `.dev.vars`; in production, `npx wrangler secret put <NAME>`. `.dev.vars.example` and `.env.example` contain names only. To generate secrets: `openssl rand -hex 32`.

| Variable | When | What it is and how to get it |
|---|---|---|
| `APP_URL` | always (`[vars]` in `wrangler.toml`) | Public URL, no trailing slash. Used in e-mail links and payments |
| `OPENROUTER_API_KEY` | for AI | openrouter.ai → Keys. Without it only approved answers with a keyword match are used |
| `OPENROUTER_MODEL` | optional (`[vars]`) | Model (default `inclusionai/ling-3.0-flash`) |
| `SMTP_HOST`, `SMTP_PORT` | e-mail via SMTP | Your e-mail provider's server. `587` (STARTTLS, default) or `465` (TLS). Cloudflare blocks port 25 |
| `SMTP_USER`, `SMTP_PASS` | e-mail via SMTP | SMTP credential (on Gmail, an app password) |
| `SMTP_FROM` | e-mail via SMTP | Authorised sender, `address@domain` or `Name <address@domain>` |
| `N8N_EMAIL_URL` | e-mail via n8n | Production webhook of the `dofri-email` flow. Only used without `SMTP_HOST` |
| `WAHA_WEBHOOK_HMAC_KEY` | WAHA provider | Secret you generate; the same in the Worker and in the docker `.env` |
| `N8N_OUTBOUND_URL` | WAHA provider | Production webhook of the `dofri-outbound` flow (sends the replies) |
| `N8N_OUTBOUND_SECRET` | with the n8n flows | Secret you generate; the same in the Worker and in the docker `.env` |
| `META_ACCESS_TOKEN` | Meta provider | developers.facebook.com → your app → WhatsApp. Use a permanent system-user token |
| `META_APP_SECRET` | Meta provider | App settings → Basic → App secret |
| `META_VERIFY_TOKEN` | Meta provider | A string you generate and repeat when registering the webhook |
| `META_GRAPH_VERSION` | optional (`[vars]`) | Pinned Graph API version |
| `MERCADOPAGO_ACCESS_TOKEN` | to charge | mercadopago.com.br/developers → Your integrations → Production credentials |
| `MERCADOPAGO_WEBHOOK_SECRET` | to charge | Same application → Webhooks → secret signature |

Docker `.env` only: `DOFRI_URL` (URL WAHA calls; in production, same as `APP_URL`), `DOFRI_BUSINESS_ID` (shown on the connection screen), `WAHA_API_KEY` (you generate it), `WAHA_DASHBOARD_USERNAME` (default `admin`), `WAHA_DASHBOARD_PASSWORD` (you generate it) and `MAIL_FROM` (if e-mail goes through n8n).

`OPENROUTER_API_BASE`, `META_API_BASE` and `MERCADOPAGO_API_BASE` exist so tests can point at a local server; don't set them in production.

**Production, in short:** `APP_URL` over https (session cookie is `Secure`), all providers only through Worker secrets, no `*_API_BASE`, and never `seed:demo` (it refuses to run when `NODE_ENV` or `DOFRI_ENV` is `production`).

## Deploy

Requirements: a Cloudflare account (Workers Paid is the right plan: password hashing exceeds the free plan's CPU limit) and a domain.

```bash
npm ci && npm run check && npm test
npx wrangler login
npx wrangler d1 create dofri-db
```

1. In `wrangler.toml`, uncomment `database_id` and paste the id printed above.
2. Still in `wrangler.toml`, fill `APP_URL` and, to use your own domain, add this before the first `[...]` block:

   ```toml
   routes = [{ pattern = "support.yourdomain.com", custom_domain = true }]
   ```

3. Apply the migrations and publish:

   ```bash
   npx wrangler d1 migrations apply dofri-db --remote
   npm run build        # checks the bundle without publishing
   npx wrangler deploy
   ```

4. Store only the secrets you will use (table above), one by one:

   ```bash
   npx wrangler secret put OPENROUTER_API_KEY
   npx wrangler secret put SMTP_HOST
   npx wrangler secret put SMTP_PORT
   npx wrangler secret put SMTP_USER
   npx wrangler secret put SMTP_PASS
   npx wrangler secret put SMTP_FROM
   npx wrangler secret put WAHA_WEBHOOK_HMAC_KEY
   npx wrangler secret put N8N_OUTBOUND_URL
   npx wrangler secret put N8N_OUTBOUND_SECRET
   npx wrangler secret put META_ACCESS_TOKEN
   npx wrangler secret put META_APP_SECRET
   npx wrangler secret put META_VERIFY_TOKEN
   npx wrangler secret put MERCADOPAGO_ACCESS_TOKEN
   npx wrangler secret put MERCADOPAGO_WEBHOOK_SECRET
   ```

5. Create your account at `<APP_URL>/comecar.html` and try "Recuperar senha" (password recovery). If sending fails, the screen shows an error and `npx wrangler tail` shows why.

There is no cron or queue to configure.

### Webhooks

| Provider | URL | Where to register | Signature checked |
|---|---|---|---|
| WAHA | `<APP_URL>/api/webhooks/waha?negocio=<id>` | `docker-compose.yml` (already set) | `X-Webhook-Hmac` (HMAC-SHA512) |
| Meta | `<APP_URL>/api/webhooks/meta` | App dashboard → WhatsApp → Configuration, `messages` field | `X-Hub-Signature-256` |
| Mercado Pago | `<APP_URL>/api/webhooks/mercadopago` | Your integrations → Webhooks, **Payments** event | `x-signature` |

## WhatsApp: two providers

Each business picks its provider under **A assistente → Conexão do WhatsApp** (or in sign-up step 2).

| | WAHA | Meta Cloud API |
|---|---|---|
| What it is | [WAHA](https://waha.devlike.pro/docs/), a self-hosted gateway on top of WhatsApp Web | the official WhatsApp API |
| To connect | scan a QR code | verified Meta business account and a registered number |
| Risk | **unofficial** connection: the number can be blocked | no unofficial-connection risk |
| Outside 24h | Vozra only allows a template, sent as text | only a **Meta-approved** template (`type: template`) |
| Inbound | `WAHA → Vozra` | `Meta → Vozra` |
| Outbound | `Vozra → n8n → WAHA` | `Vozra → Meta` |

![Choosing the WhatsApp provider in the panel](prints/conexao-1440.png)

### WAHA and n8n (docker compose)

Run on an always-on VPS or machine, after deploying and creating the account:

1. `cp .env.example .env` and fill it (the business id is on the connection screen).
2. `docker compose up -d` starts WAHA (`127.0.0.1:3000`) and n8n (`127.0.0.1:5678`). From outside the VPS: `ssh -L 3000:127.0.0.1:3000 -L 5678:127.0.0.1:5678 user@vps`.
3. In n8n, import [`n8n/dofri-outbound.json`](n8n/dofri-outbound.json) and activate it.
4. Publish the n8n webhook over HTTPS (reverse proxy or Cloudflare Tunnel to port 5678, exposing only `/webhook/`) and use that URL in `N8N_OUTBOUND_URL`: the Worker can't reach `localhost`.
5. In the WAHA dashboard (`/dashboard`), start the `default` session and scan the QR code.

To send e-mail through n8n instead of direct SMTP: also import `dofri-email.json`, create the `SMTP Dofri` credential, fill `MAIL_FROM` and set `N8N_EMAIL_URL`.

In development, use `DOFRI_URL=http://host.docker.internal:8789`, run `npm run dev -- --ip 0.0.0.0` and point `N8N_OUTBOUND_URL` at `http://localhost:5678/webhook/dofri-outbound`.

Images are pinned in `docker-compose.yml` (WAHA NOWEB engine, no browser); upgrade on purpose and run the tests. One WAHA session serves one business.

### Meta Cloud API

1. Create a Meta app with the WhatsApp product and store `META_ACCESS_TOKEN`, `META_APP_SECRET` and `META_VERIFY_TOKEN`.
2. Point the webhook at `<APP_URL>/api/webhooks/meta`, with the same verify token, and subscribe to the `messages` field.
3. In Vozra, choose **Meta Cloud API** and enter the `phone_number_id`.
4. Get templates approved in Meta and register each name and language on the same screen. `{{nome}}` in Vozra's text maps to the template's `{{1}}` variable.

D1 only stores non-secrets. Access token, app secret and verify token are Worker secrets, so **one installation serves one Meta app**; each `phone_number_id` belongs to a single business.

Current limits: text messages only; the call notice to the team number is free text, so through Meta it only arrives if that number wrote in the last 24 hours. The providers are tested against stand-ins: validate with your own number before opening to customers.

## Architecture

```
public/                static pages + vanilla JS (modules on window.DOFRI) — served as Worker assets
src/index.ts           Hono: mounts routes and guards the panel pages (no session → login)
src/routes/            HTTP edge: validates bodies with zod and calls services
src/engine/            pure answer engine (rules, matching, restricted AI) — no database access
src/providers/         WAHA and Meta Cloud API behind a single interface
src/mail/              direct SMTP (cloudflare:sockets) or the n8n flow
src/services/          use cases (conversations, gaps, answers, reports, events)
src/auth/  src/billing/ session and password · plans, installments, cancellation, receipt, Mercado Pago
src/services/export.ts CSV and JSON backup per business
src/db/schema.ts       Drizzle ORM over D1; migrations/ generated by drizzle-kit
scripts/seed/          fictional data for the optional seed (not in the Worker bundle)
n8n/  docker-compose   importable flows and the WAHA + n8n stack
```

Decisions worth knowing:

- **Database-free engine.** `decide()` takes text, settings and answers and returns a decision. That's why the test chat and WhatsApp share exactly the same path.
- **The AI never invents.** The model only sees approved answers and must return the `answerId` it used; an unknown id becomes "no answer".
- **Gap ≠ call by rule.** Complaints, requests for a human and amounts over the limit call the team without polluting the notebook.
- **Panel and server enforce the same rules.** The 24-hour window and the "resolve" confirmation are checked in the API, not just in the browser.
- **Payments never trust the webhook body.** The signature is validated and the payment is re-fetched from Mercado Pago before any credit; replaying the webhook doesn't add twice.
- **No dead controls.** Non-configurable rules (an unanswered question always calls the team; prices only come from approved answers) are shown as notes, not toggles. `/estados.html` became the **System status** page, read from the real environment.

## Tests

```bash
npm run check       # tsc --noEmit + eslint
npm test            # Vitest: unit and integration against an in-memory D1 (Miniflare)
npm run test:e2e    # Playwright: boots wrangler dev --local with migrated + seeded D1 and n8n, WAHA, Graph API, OpenRouter and Mercado Pago stand-ins
npm run screenshots # regenerates prints/, public/assets/og.png and the PWA icons (npm run dev + seed:demo, same SEED_DEMO_PASSWORD in both)
npm run assets      # regenerates local fonts, Phosphor icons and the brand mark from the packages
```

- **Vitest (112 tests):** WAHA and Meta providers (fixtures, verification, signature, ignored statuses, text vs. template), answer engine, call × gap, 24-hour window, suggestions, search, authentication (sign-up, expiry, rate limiting, password reset via SMTP and n8n), SMTP client, WAHA HMAC, delivery states, refunds, installments and partial payment, webhook signature, idempotent credit, tenant isolation, full journey across routes (approved answer → gap → call → report → export → charge, cancellation and receipt) and seed guard.
- **Playwright (108 tests):** full flows (provider choice, inbound through both webhooks, reply inside the window, approved template outside it, onboarding, login, password reset through n8n, incoming message → sourced answer → call → take over → reply → note → resolve with confirmation, search, gap → answer, test chat, installment and partial plans with webhook) and **quality at 1440, 1366, 768 and 390 px** across the 13 screens: no console errors, no horizontal scroll, no external requests, AA contrast (axe) and touch targets ≥ 44 px on phone/tablet. Run captures go to `capturas/` (git-ignored).
- No test calls an external service: providers, AI and SMTP are local stand-ins.

## License

[MIT](LICENSE).

## Identity and third-party licences

Neutral light palette (background `#F7F7F9`, surface `#FFFFFF`, ink `#14161A`) with a single burgundy accent `#9E1F4E`; Instrument Sans and IBM Plex Mono (OFL) bundled in `public/fonts/`, [Phosphor](https://phosphoricons.com) icons (MIT). Licence files sit next to the assets. Design decisions in [`docs/diferenciacao.md`](docs/diferenciacao.md).

## Ecosystem

It runs fully on its own. Declared integration, where there is a real flow: an order closed in the conversation becomes a lead/customer in the conversation hub (Ostiva) (`pedido.criado`, `lead.criado`), and a paid charge goes out as a signed event through the webhooks bus (Nuncia), for example `cobranca.paga`. WhatsApp is the primary channel. Today the product is connectable through the HTTP API and the channel/payment webhooks; the connector between products is not implemented yet and no screen depends on it.
