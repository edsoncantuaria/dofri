import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { getDb } from '../db/client';
import { businesses, messages } from '../db/schema';
import type { AppBindings } from '../env';
import { PROVIDERS } from '../providers';
import { answerMetaChallenge } from '../providers/meta';
import { wahaChatId } from '../providers/waha';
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
 * WAHA → n8n → aqui. O n8n repassa o evento `message` cru do WAHA com o segredo compartilhado e
 * entrega no WAHA (`POST /api/sendText`) o texto que voltar em `reply`.
 */
webhookRoutes.post('/webhooks/waha', async (c) => {
  const raw = await c.req.text();
  const req = { body: raw, header: (name: string) => c.req.header(name) };
  if (!(await PROVIDERS.waha.verify(c.env, req))) return c.json({ erro: 'nao_autorizado' }, 401);
  const businessId = c.req.query('negocio') ?? '';
  const db = getDb(c.env.DB);
  const business = await db.select().from(businesses).where(eq(businesses.id, businessId)).get();
  if (!business) return c.json({ erro: 'negocio_inexistente' }, 404);
  const [message] = PROVIDERS.waha.parseInbound(parseJson(raw));
  if (!message) return c.json({ ok: true, ignorado: true, reply: null });
  const result = await receiveMessage(db, c.env, business.id, message, Date.now());
  return c.json({ ok: true, reply: result.reply, chatId: wahaChatId({ phone: message.phone, waId: message.waId }) });
});

/** Verificação do webhook pela Meta (`hub.mode=subscribe`): devolve `hub.challenge` se o token confere. */
webhookRoutes.get('/webhooks/meta', (c) => {
  const challenge = answerMetaChallenge(c.env, (name) => c.req.query(name));
  return challenge === null ? c.json({ erro: 'verificacao_recusada' }, 403) : c.text(challenge, 200);
});

/** Mensagens da Cloud API: assinatura X-Hub-Signature-256 validada sobre o corpo cru; resposta sai direto pela Graph API. */
webhookRoutes.post('/webhooks/meta', async (c) => {
  const raw = await c.req.text();
  if (!c.env.META_APP_SECRET) return c.json({ erro: 'nao_configurado' }, 503);
  if (!(await PROVIDERS.meta.verify(c.env, { body: raw, header: (name) => c.req.header(name) }))) {
    return c.json({ erro: 'assinatura_invalida' }, 401);
  }
  const db = getDb(c.env.DB);
  let handled = 0;
  for (const message of PROVIDERS.meta.parseInbound(parseJson(raw))) {
    const business = await db
      .select()
      .from(businesses)
      .where(and(eq(businesses.metaPhoneNumberId, message.phoneNumberId ?? ''), eq(businesses.whatsappProvider, 'meta')))
      .get();
    if (!business) continue;
    const result = await receiveMessage(db, c.env, business.id, message, Date.now());
    handled += 1;
    if (result.reply && result.replyMessageId) {
      const delivery = await PROVIDERS.meta.sendText({ env: c.env, phoneNumberId: business.metaPhoneNumberId }, { phone: message.phone, waId: message.waId }, result.reply);
      await db.update(messages).set({ delivery }).where(eq(messages.id, result.replyMessageId));
    }
  }
  return c.json({ ok: true, processadas: handled });
});
