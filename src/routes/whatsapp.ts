import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/client';
import { businesses } from '../db/schema';
import type { AppBindings } from '../env';
import { PROVIDERS, providerFor } from '../providers';
import { readBody } from './http';

/** Conexão do WhatsApp do negócio: escolha do provedor e estado real de cada um. */
export const whatsappRoutes = new Hono<AppBindings>();

whatsappRoutes.get('/whatsapp', async (c) => {
  const business = await getDb(c.env.DB).select().from(businesses).where(eq(businesses.id, c.get('user').businessId)).get();
  if (!business) return c.json({ erro: 'nao_encontrada' }, 404);
  const env = c.env;
  const conn = { env, phoneNumberId: business.metaPhoneNumberId };
  const base = env.APP_URL;
  return c.json({
    provedor: providerFor(business.whatsappProvider).id,
    status: business.whatsappStatus,
    waha: {
      configurado: PROVIDERS.waha.isConfigured(conn),
      capacidades: PROVIDERS.waha.capabilities,
      webhook: `${base}/api/webhooks/waha?negocio=${business.id}`,
      negocio: business.id,
    },
    meta: {
      configurado: PROVIDERS.meta.isConfigured(conn),
      segredosNoServidor: Boolean(env.META_ACCESS_TOKEN && env.META_APP_SECRET && env.META_VERIFY_TOKEN),
      numeroId: business.metaPhoneNumberId,
      capacidades: PROVIDERS.meta.capabilities,
      webhook: `${base}/api/webhooks/meta`,
    },
  });
});

const input = z.object({
  provedor: z.enum(['waha', 'meta']),
  metaNumeroId: z
    .string()
    .trim()
    .regex(/^\d{5,24}$/, 'O identificador do número tem só dígitos.')
    .or(z.literal(''))
    .default(''),
});

whatsappRoutes.put('/whatsapp', async (c) => {
  const body = await readBody(c, input);
  if ('response' in body) return body.response;
  const { provedor, metaNumeroId } = body.data;
  if (provedor === 'meta' && !metaNumeroId) {
    return c.json({ erro: 'dados_invalidos', detalhes: [{ campo: 'metaNumeroId', mensagem: 'Informe o identificador do número da Cloud API.' }] }, 400);
  }
  const db = getDb(c.env.DB);
  const { businessId } = c.get('user');
  if (provedor === 'meta') {
    // O número roteia o webhook da Meta para o negócio: dois negócios não podem usar o mesmo.
    const taken = await db
      .select({ id: businesses.id })
      .from(businesses)
      .where(and(eq(businesses.metaPhoneNumberId, metaNumeroId), ne(businesses.id, businessId)))
      .get();
    if (taken) return c.json({ erro: 'numero_em_uso' }, 409);
  }
  await db
    .update(businesses)
    .set({ whatsappProvider: provedor, ...(provedor === 'meta' ? { metaPhoneNumberId: metaNumeroId } : {}) })
    .where(eq(businesses.id, businessId));
  return c.json({ ok: true });
});
