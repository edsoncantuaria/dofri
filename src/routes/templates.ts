import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { getDb } from '../db/client';
import { templates } from '../db/schema';
import type { AppBindings } from '../env';
import { newId } from '../lib/crypto';
import { readBody } from './http';

/** Modelos de mensagem do negócio e o nome com que cada um foi aprovado na Meta. */
export const templateRoutes = new Hono<AppBindings>();

const approval = {
  metaName: z.string().trim().regex(/^[a-z0-9_]{1,512}$/, 'Use o nome exato do modelo aprovado (minúsculas, números e _).').or(z.literal('')),
  metaLanguage: z.string().trim().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/, 'Código de idioma da Meta, ex.: pt_BR.').default('pt_BR'),
};
const approvalInput = z.object(approval);
const templateInput = z.object({
  nome: z.string().trim().min(2).max(80),
  corpo: z.string().trim().min(2).max(1024),
  ...approval,
  metaName: approval.metaName.default(''),
});

templateRoutes.get('/modelos', async (c) => {
  const rows = await getDb(c.env.DB).select().from(templates).where(eq(templates.businessId, c.get('user').businessId)).all();
  return c.json({
    itens: rows.map((r) => ({ id: r.id, nome: r.name, corpo: r.body, aprovadoNaMeta: r.metaName !== '', nomeNaMeta: r.metaName, idioma: r.metaLanguage })),
  });
});

templateRoutes.post('/modelos', async (c) => {
  const body = await readBody(c, templateInput);
  if ('response' in body) return body.response;
  const { nome, corpo, metaName, metaLanguage } = body.data;
  const id = newId();
  await getDb(c.env.DB).insert(templates).values({ id, businessId: c.get('user').businessId, name: nome, body: corpo, metaName, metaLanguage });
  return c.json({ id }, 201);
});

/** Registra o nome/idioma aprovado na Meta (nome vazio = sem aprovação). */
templateRoutes.put('/modelos/:id', async (c) => {
  const body = await readBody(c, approvalInput);
  if ('response' in body) return body.response;
  const row = await getDb(c.env.DB)
    .update(templates)
    .set({ metaName: body.data.metaName, metaLanguage: body.data.metaLanguage })
    .where(and(eq(templates.id, c.req.param('id')), eq(templates.businessId, c.get('user').businessId)))
    .returning({ id: templates.id })
    .get();
  return row ? c.json({ ok: true }) : c.json({ erro: 'nao_encontrada' }, 404);
});
