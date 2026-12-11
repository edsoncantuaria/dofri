export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_URL: string;
  /** Chave HMAC do webhook do WAHA (a mesma de `WHATSAPP_HOOK_HMAC_KEY` no WAHA). */
  WAHA_WEBHOOK_HMAC_KEY?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  /** Só para testes: aponta o cliente do OpenRouter para um servidor local. */
  OPENROUTER_API_BASE?: string;
  N8N_OUTBOUND_URL?: string;
  N8N_EMAIL_URL?: string;
  N8N_OUTBOUND_SECRET?: string;
  /** E-mail direto por SMTP; com `SMTP_HOST` definido, tem prioridade sobre o n8n. */
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;
  /** Cloud API da Meta: secrets do Worker (nunca no D1). */
  META_ACCESS_TOKEN?: string;
  META_APP_SECRET?: string;
  META_VERIFY_TOKEN?: string;
  /** Versão fixada da Graph API (wrangler.toml [vars]). */
  META_GRAPH_VERSION?: string;
  /** Só para testes: aponta a Graph API para um servidor local. */
  META_API_BASE?: string;
  MERCADOPAGO_ACCESS_TOKEN?: string;
  MERCADOPAGO_WEBHOOK_SECRET?: string;
  /** Só para testes: aponta o cliente do Mercado Pago para um servidor local. */
  MERCADOPAGO_API_BASE?: string;
}

export interface SessionUser {
  userId: string;
  businessId: string;
  name: string;
  email: string;
}

export type AppBindings = { Bindings: Env; Variables: { user: SessionUser } };
