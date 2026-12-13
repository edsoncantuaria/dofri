import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT || 18790);
const STUB_PORT = Number(process.env.E2E_STUB_PORT || 28791);
const VARS = [
  `APP_URL:http://127.0.0.1:${PORT}`,
  'WAHA_WEBHOOK_HMAC_KEY:e2e-waha-hmac',
  'OPENROUTER_API_KEY:e2e-openrouter',
  `OPENROUTER_API_BASE:http://127.0.0.1:${STUB_PORT}/ai`,
  'SMTP_HOST:',
  'N8N_OUTBOUND_SECRET:e2e-n8n-secret',
  `N8N_OUTBOUND_URL:http://127.0.0.1:${STUB_PORT}/outbound`,
  `N8N_EMAIL_URL:http://127.0.0.1:${STUB_PORT}/email`,
  'META_ACCESS_TOKEN:e2e-meta-token',
  'META_APP_SECRET:e2e-meta-secret',
  'META_VERIFY_TOKEN:e2e-verify-token',
  `META_API_BASE:http://127.0.0.1:${STUB_PORT}/graph`,
  'MERCADOPAGO_ACCESS_TOKEN:e2e-token',
  'MERCADOPAGO_WEBHOOK_SECRET:e2e-mp-secret',
  `MERCADOPAGO_API_BASE:http://127.0.0.1:${STUB_PORT}/mp`,
]
  .map((v) => `--var ${v}`)
  .join(' ');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, locale: 'pt-BR', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    { command: 'node e2e/stub-server.mjs', url: `http://127.0.0.1:${STUB_PORT}/_health`, reuseExistingServer: false },
    {
      env: { SEED_DEMO_PASSWORD: 'senha-do-seed-e2e' },
      command: `npm run e2e:prepare && npx wrangler dev --local --port ${PORT} --persist-to .wrangler/e2e ${VARS}`,
      url: `http://127.0.0.1:${PORT}/entrar.html`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
