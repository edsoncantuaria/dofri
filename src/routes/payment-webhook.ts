import { Hono } from 'hono';
import { fetchPayment, verifyWebhookSignature } from '../billing/mercadopago';
import { applyPayment } from '../billing/service';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';

export const paymentWebhookRoutes = new Hono<AppBindings>();

/** Confirmação de pagamento do Mercado Pago: assinatura validada e pagamento relido na API deles. */
paymentWebhookRoutes.post('/webhooks/mercadopago', async (c) => {
  const secret = c.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (!secret || !c.env.MERCADOPAGO_ACCESS_TOKEN) return c.json({ erro: 'nao_configurado' }, 503);
  const payload = (await c.req.json().catch(() => null)) as { type?: string; data?: { id?: string | number } } | null;
  const dataId = String(c.req.query('data.id') ?? payload?.data?.id ?? '');
  const valid =
    !!dataId &&
    (await verifyWebhookSignature(secret, {
      signature: c.req.header('x-signature') ?? null,
      requestId: c.req.header('x-request-id') ?? null,
      dataId,
    }));
  if (!valid) return c.json({ erro: 'assinatura_invalida' }, 401);
  if ((payload?.type ?? c.req.query('type')) !== 'payment') return c.json({ ok: true, ignorado: true });
  const payment = await fetchPayment(c.env, dataId);
  if (!payment) return c.json({ erro: 'pagamento_nao_encontrado' }, 502);
  const outcome = await applyPayment(getDb(c.env.DB), payment, Date.now());
  return c.json({ ok: true, resultado: outcome });
});
