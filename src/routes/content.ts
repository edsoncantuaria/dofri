import { and, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { getDb } from '../db/client';
import { templates } from '../db/schema';
import type { AppBindings } from '../env';
import { answerInput, createAnswer, listAnswers, updateAnswer } from '../services/answers';
import { assistantInput, loadAssistant, saveAssistant } from '../services/assistant';
import { gapToAnswer, ignoreGap, listGaps } from '../services/gaps';
import { parsePeriod, periodSince } from '../services/period';
import { buildReport, reportCsv } from '../services/reports';
import { readBody } from './http';

export const contentRoutes = new Hono<AppBindings>();

contentRoutes.get('/respostas', async (c) => {
  const since = periodSince(parsePeriod(c.req.query('periodo') ?? '30d'), Date.now());
  return c.json({ itens: await listAnswers(getDb(c.env.DB), c.get('user').businessId, since) });
});

contentRoutes.post('/respostas', async (c) => {
  const body = await readBody(c, answerInput);
  if ('response' in body) return body.response;
  const id = await createAnswer(getDb(c.env.DB), c.get('user').businessId, body.data, Date.now());
  return c.json({ id }, 201);
});

contentRoutes.put('/respostas/:id', async (c) => {
  const body = await readBody(c, answerInput);
  if ('response' in body) return body.response;
  const done = await updateAnswer(getDb(c.env.DB), c.get('user').businessId, c.req.param('id'), body.data, Date.now());
  return done ? c.json({ ok: true }) : c.json({ erro: 'nao_encontrada' }, 404);
});

contentRoutes.get('/lacunas', async (c) => {
  const status = c.req.query('status') === 'resolvida' ? 'resolvida' : 'aberta';
  return c.json({ itens: await listGaps(getDb(c.env.DB), c.get('user').businessId, status) });
});

contentRoutes.post('/lacunas/:id/virar-resposta', async (c) => {
  const body = await readBody(c, answerInput);
  if ('response' in body) return body.response;
  const id = await gapToAnswer(getDb(c.env.DB), c.get('user').businessId, c.req.param('id'), body.data, Date.now());
  return id ? c.json({ respostaId: id }, 201) : c.json({ erro: 'nao_encontrada' }, 404);
});

contentRoutes.post('/lacunas/:id/ignorar', async (c) => {
  const done = await ignoreGap(getDb(c.env.DB), c.get('user').businessId, c.req.param('id'));
  return done ? c.json({ ok: true }) : c.json({ erro: 'nao_encontrada' }, 404);
});

contentRoutes.get('/assistente', async (c) => c.json(await loadAssistant(getDb(c.env.DB), c.get('user').businessId)));

contentRoutes.put('/assistente', async (c) => {
  const body = await readBody(c, assistantInput);
  if ('response' in body) return body.response;
  await saveAssistant(getDb(c.env.DB), c.get('user').businessId, body.data);
  return c.json({ ok: true });
});

contentRoutes.get('/relatorios', async (c) => {
  const report = await buildReport(getDb(c.env.DB), c.get('user').businessId, parsePeriod(c.req.query('periodo')), Date.now());
  return c.json(report);
});

contentRoutes.get('/relatorios.csv', async (c) => {
  const period = parsePeriod(c.req.query('periodo'));
  const report = await buildReport(getDb(c.env.DB), c.get('user').businessId, period, Date.now());
  return new Response(reportCsv(report), {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="sineta-${period}.csv"` },
  });
});

contentRoutes.get('/modelos', async (c) => {
  const rows = await getDb(c.env.DB)
    .select()
    .from(templates)
    .where(and(eq(templates.businessId, c.get('user').businessId)))
    .all();
  return c.json({ itens: rows.map((r) => ({ id: r.id, nome: r.name, corpo: r.body })) });
});

