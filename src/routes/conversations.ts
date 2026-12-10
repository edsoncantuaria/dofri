import { Hono, type Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { z } from 'zod';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';
import { assume, addNote, reopen, reply, resolve, returnToBot, type ActionError } from '../services/conv-actions';
import { countByStatus, getConversation, listConversations, suggestionsFor, type ListParams } from '../services/conv-query';
import { parsePeriod, periodSince } from '../services/period';
import { readBody } from './http';

export const conversationRoutes = new Hono<AppBindings>();

const STATUS: Record<ActionError, ContentfulStatusCode> = {
  nao_encontrada: 404,
  conversa_resolvida: 409,
  janela_fechada: 409,
  modelo_invalido: 400,
  modelo_nao_aprovado: 409,
  confirmacao_necessaria: 409,
};

const FILTERS = ['ativas', 'sineta', 'bot', 'comigo', 'resolvida'] as const;

conversationRoutes.get('/', async (c) => {
  const { businessId } = c.get('user');
  const now = Date.now();
  const raw = c.req.query('filtro');
  const filtro = FILTERS.find((f) => f === raw) ?? 'ativas';
  const since = periodSince(parsePeriod(c.req.query('periodo')), now);
  const params: ListParams = { filtro, q: (c.req.query('q') ?? '').slice(0, 80), since };
  const db = getDb(c.env.DB);
  const [itens, contagem] = await Promise.all([listConversations(db, businessId, params, now), countByStatus(db, businessId, since)]);
  return c.json({ itens, contagem });
});

conversationRoutes.get('/:id', async (c) => {
  const { businessId } = c.get('user');
  const db = getDb(c.env.DB);
  const conversa = await getConversation(db, businessId, c.req.param('id'), Date.now());
  if (!conversa) return c.json({ erro: 'nao_encontrada' }, 404);
  return c.json({ conversa, sugestoes: await suggestionsFor(db, businessId, conversa.id) });
});

type Ctx = Context<AppBindings>;

const actionCtx = (c: Ctx) => ({ db: getDb(c.env.DB), env: c.env, user: c.get('user'), now: Date.now() });

const send = (c: Ctx, r: { ok: true } | { ok: false; error: ActionError }, extra: object = {}) =>
  r.ok ? c.json({ ok: true, ...extra }) : c.json({ erro: r.error }, STATUS[r.error]);

conversationRoutes.post('/:id/assumir', async (c) => send(c, await assume(actionCtx(c), c.req.param('id'))));

conversationRoutes.post('/:id/reabrir', async (c) => send(c, await reopen(actionCtx(c), c.req.param('id'))));

conversationRoutes.post('/:id/devolver', async (c) => send(c, await returnToBot(actionCtx(c), c.req.param('id'))));

conversationRoutes.post('/:id/resolver', async (c) => {
  const body = await readBody(c, z.object({ confirmado: z.boolean() }));
  if ('response' in body) return body.response;
  return send(c, await resolve(actionCtx(c), c.req.param('id'), body.data.confirmado));
});

conversationRoutes.post('/:id/nota', async (c) => {
  const body = await readBody(c, z.object({ texto: z.string().trim().min(1).max(2000) }));
  if ('response' in body) return body.response;
  return send(c, await addNote(actionCtx(c), c.req.param('id'), body.data.texto));
});

const replyInput = z
  .object({ texto: z.string().trim().max(4000).optional(), modeloId: z.string().optional(), anexo: z.string().max(200).optional() })
  .refine((v) => !!v.texto || !!v.modeloId, { message: 'Escreva uma mensagem ou escolha um modelo.' });

conversationRoutes.post('/:id/responder', async (c) => {
  const body = await readBody(c, replyInput);
  if ('response' in body) return body.response;
  const result = await reply(actionCtx(c), c.req.param('id'), {
    text: body.data.texto,
    templateId: body.data.modeloId,
    attachment: body.data.anexo,
  });
  return send(c, result, result.ok ? { entrega: result.delivery } : {});
});
