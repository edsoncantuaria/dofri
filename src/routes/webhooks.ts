import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { getDb } from '../db/client';
import { businesses } from '../db/schema';
import type { AppBindings } from '../env';
import { PROVIDERS } from '../providers';
import { answerMetaChallenge } from '../providers/meta';
import { wahaChatId } from '../providers/waha';
import { applyDelivery } from '../services/delivery';
import { receiveMessage } from '../services/whatsapp-inbound';

const parseJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

/** Entrada do WhatsApp por provedor. Cada rota autentica do jeito que o provedor documenta. */
export const webhookRoutes = new Hono<AppBindings>();

/**
 * Eventos `message` e `message.ack` do WAHA, assinados por HMAC. A resposta da assistente sai pelo
 * fluxo de envio; `reply` e `chatId` voltam no corpo para quem acompanha as entregas do webhook.
 */
webhookRoutes.post('/webhooks/waha', async (c) => {
  const raw = await c.req.text();
  if (!c.env.WAHA_WEBHOOK_HMAC_KEY) return c.json({ erro: 'nao_configurado' }, 503);
  if (!(await PROVIDERS.waha.verify(c.env, { body: raw, header: (name) => c.req.header(name) }))) {
    return c.json({ erro: 'assinatura_invalida' }, 401);
  }
  const db = getDb(c.env.DB);
  const business = await db.select().from(businesses).where(eq(businesses.id, c.req.query('negocio') ?? '')).get();
  if (!business) return c.json({ erro: 'negocio_inexistente' }, 404);
  const payload = parseJson(raw);
  for (const update of PROVIDERS.waha.parseDeliveries(payload)) await applyDelivery(db, business.id, update);
  const [message] = PROVIDERS.waha.parseInbound(payload);
  if (!message) return c.json({ ok: true, ignorado: true, reply: null });
  const result = await receiveMessage(db, c.env, business.id, message, Date.now());
  return c.json({ ok: true, reply: result.reply, chatId: wahaChatId({ phone: message.phone, waId: message.waId }) });
});

/** Verificação do webhook pela Meta (`hub.mode=subscribe`): devolve `hub.challenge` se o token confere. */
webhookRoutes.get('/webhooks/meta', (c) => {
  const challenge = answerMetaChallenge(c.env, (name) => c.req.query(name));
  return challenge === null ? c.json({ erro: 'verificacao_recusada' }, 403) : c.text(challenge, 200);
});

/** Mensagens e estados de entrega da Cloud API: assinatura X-Hub-Signature-256 validada sobre o corpo cru. */
webhookRoutes.post('/webhooks/meta', async (c) => {
  const raw = await c.req.text();
  if (!c.env.META_APP_SECRET) return c.json({ erro: 'nao_configurado' }, 503);
  if (!(await PROVIDERS.meta.verify(c.env, { body: raw, header: (name) => c.req.header(name) }))) {
    return c.json({ erro: 'assinatura_invalida' }, 401);
  }
  const db = getDb(c.env.DB);
  const payload = parseJson(raw);
  const businessFor = (phoneNumberId = '') =>
    db
      .select()
      .from(businesses)
      .where(and(eq(businesses.metaPhoneNumberId, phoneNumberId), eq(businesses.whatsappProvider, 'meta')))
      .get();
  for (const update of PROVIDERS.meta.parseDeliveries(payload)) {
    const business = await businessFor(update.phoneNumberId);
    if (business) await applyDelivery(db, business.id, update);
  }
  let handled = 0;
  for (const message of PROVIDERS.meta.parseInbound(payload)) {
    const business = await businessFor(message.phoneNumberId);
    if (!business) continue;
    await receiveMessage(db, c.env, business.id, message, Date.now());
    handled += 1;
  }
  return c.json({ ok: true, processadas: handled });
});
