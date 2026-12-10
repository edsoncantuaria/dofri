import { and, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/client';
import { contacts, conversations } from '../db/schema';
import type { AppBindings } from '../env';
import { getConversation } from '../services/conv-query';
import { ingest } from '../services/inbound';
import { readBody } from './http';

export const testChatRoutes = new Hono<AppBindings>();

const TEST_PHONE = '5500000000000';

/** Conversa de teste atual (a mais recente não resolvida), sem enviar nada ao WhatsApp. */
async function currentTest(c: { env: AppBindings['Bindings']; get: (k: 'user') => AppBindings['Variables']['user'] }) {
  const db = getDb(c.env.DB);
  const { businessId } = c.get('user');
  const row = await db
    .select({ conv: conversations })
    .from(conversations)
    .innerJoin(contacts, eq(contacts.id, conversations.contactId))
    .where(and(eq(conversations.businessId, businessId), eq(conversations.isTest, true), eq(contacts.phone, TEST_PHONE)))
    .orderBy(desc(conversations.createdAt))
    .get();
  return row && row.conv.status !== 'resolvida' ? row.conv : null;
}

testChatRoutes.get('/', async (c) => {
  const conv = await currentTest(c);
  if (!conv) return c.json({ mensagens: [] });
  const detail = await getConversation(getDb(c.env.DB), c.get('user').businessId, conv.id, Date.now());
  return c.json({ mensagens: detail?.mensagens ?? [] });
});

testChatRoutes.post('/', async (c) => {
  const body = await readBody(c, z.object({ texto: z.string().trim().min(1).max(1000) }));
  if ('response' in body) return body.response;
  const db = getDb(c.env.DB);
  const { businessId } = c.get('user');
  const previous = await currentTest(c);
  // O chat de teste é um sandbox: a equipe não assume aqui, então cada pergunta volta ao motor.
  if (previous && previous.status !== 'bot') {
    await db.update(conversations).set({ status: 'bot', assignee: '' }).where(eq(conversations.id, previous.id));
  }
  const result = await ingest(
    { db, env: c.env, businessId, now: Date.now(), isTest: true },
    { phone: TEST_PHONE, name: 'Cliente de teste', text: body.data.texto },
  );
  return c.json({
    resposta: result.reply,
    sineta: result.sineta,
    motivo: result.reason,
    fonte: result.sourceAnswerId ? { id: result.sourceAnswerId, titulo: result.sourceTitle } : null,
  });
});

testChatRoutes.delete('/', async (c) => {
  const conv = await currentTest(c);
  if (conv) {
    await getDb(c.env.DB)
      .update(conversations)
      .set({ status: 'resolvida', resolvedAt: Date.now() })
      .where(eq(conversations.id, conv.id));
  }
  return c.json({ ok: true });
});

