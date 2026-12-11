import type { Env } from '../env';
import { hmacSha256Hex, timingSafeEqual } from '../lib/crypto';

const DEFAULT_BASE = 'https://api.mercadopago.com';

const apiBase = (env: Env): string => env.MERCADOPAGO_API_BASE || DEFAULT_BASE;

export interface Preference {
  id: string;
  checkoutUrl: string;
}

export interface MpPayment {
  id: string;
  status: string;
  externalReference: string;
  amountCents: number;
}

export function isConfigured(env: Env): boolean {
  // Sem o segredo do webhook o pagamento seria cobrado e nunca confirmado: não abre checkout.
  return !!env.MERCADOPAGO_ACCESS_TOKEN && !!env.MERCADOPAGO_WEBHOOK_SECRET;
}

/** Cria a preferência do Checkout Pro com o parcelamento máximo escolhido. */
export async function createPreference(
  env: Env,
  input: { chargeId: string; title: string; amountCents: number; installments: number },
): Promise<Preference | null> {
  const response = await fetch(`${apiBase(env)}/checkout/preferences`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.MERCADOPAGO_ACCESS_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      items: [{ title: input.title, quantity: 1, currency_id: 'BRL', unit_price: input.amountCents / 100 }],
      external_reference: input.chargeId,
      payment_methods: { installments: input.installments, default_installments: input.installments },
      notification_url: `${env.APP_URL}/api/webhooks/mercadopago`,
      back_urls: { success: `${env.APP_URL}/plano.html?pagamento=ok`, failure: `${env.APP_URL}/plano.html?pagamento=falhou`, pending: `${env.APP_URL}/plano.html?pagamento=pendente` },
      auto_return: 'approved',
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { id?: string; init_point?: string };
  return data.id && data.init_point ? { id: data.id, checkoutUrl: data.init_point } : null;
}

/** Busca o pagamento no Mercado Pago: o corpo do webhook nunca é confiado sozinho. */
export async function fetchPayment(env: Env, paymentId: string): Promise<MpPayment | null> {
  const response = await fetch(`${apiBase(env)}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { authorization: `Bearer ${env.MERCADOPAGO_ACCESS_TOKEN}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as {
    id?: number | string;
    status?: string;
    external_reference?: string;
    transaction_amount?: number;
    transaction_amount_refunded?: number;
  };
  if (data.id === undefined || !data.status || !data.external_reference) return null;
  return {
    id: String(data.id),
    status: data.status,
    externalReference: data.external_reference,
    // Estorno parcial mantém o status `approved`: conta só o que ficou com o recebedor.
    amountCents: Math.round(((data.transaction_amount ?? 0) - (data.transaction_amount_refunded ?? 0)) * 100),
  };
}

/** Valida `x-signature` (ts=…,v1=…) do webhook: HMAC-SHA256 de `id:<data.id>;request-id:<id>;ts:<ts>;`. */
export async function verifyWebhookSignature(
  secret: string,
  input: { signature: string | null; requestId: string | null; dataId: string },
): Promise<boolean> {
  if (!input.signature) return false;
  const parts = Object.fromEntries(input.signature.split(',').map((p) => p.trim().split('=') as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  // A documentação manda omitir do manifesto o que não veio na requisição.
  const requestId = input.requestId ? `request-id:${input.requestId};` : '';
  const manifest = `id:${input.dataId.toLowerCase()};${requestId}ts:${parts.ts};`;
  return timingSafeEqual(await hmacSha256Hex(secret, manifest), parts.v1);
}
