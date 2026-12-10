import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { fetchPayment, verifyWebhookSignature } from '../billing/mercadopago';
import { applyPayment } from '../billing/service';
import { getDb } from '../db/client';
import { businesses } from '../db/schema';
import type { AppBindings } from '../env';
import { timingSafeEqual } from '../lib/crypto';
import { ingest, inboundInput } from '../services/inbound';
import { readBody } from './http';

export const inboundRoutes = new Hono<AppBindings>();

const gatewayInput = inboundInput.extend({ negocio: z.string().min(1) });

/** Entrada do WhatsApp: gateway → n8n → aqui. Autenticada por segredo compartilhado no header. */
inboundRoutes.post('/inbound', async (c) => {
  const secret = c.env.INBOUND_SECRET;
  const sent = c.req.header('x-sineta-secret') ?? '';
  if (!secret || !timingSafeEqual(sent, secret)) return c.json({ erro: 'nao_autorizado' }, 401);
  const body = await readBody(c, gatewayInput);
  if ('response' in body) return body.response;
  const db = getDb(c.env.DB);
  const business = await db.select().from(businesses).where(eq(businesses.id, body.data.negocio)).get();
  if (!business) return c.json({ erro: 'negocio_inexistente' }, 404);
  const result = await ingest({ db, env: c.env, businessId: business.id, now: Date.now(), isTest: false }, body.data);
  if (business.whatsappStatus !== 'conectado') {
    await db.update(businesses).set({ whatsappStatus: 'conectado' }).where(eq(businesses.id, business.id));
  }
  return c.json(result);
});

/** Confirmação de pagamento do Mercado Pago: assinatura validada e pagamento relido na API deles. */
inboundRoutes.post('/webhooks/mercadopago', async (c) => {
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
