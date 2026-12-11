import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { PLANS } from '../billing/plans';
import { isConfigured } from '../billing/mercadopago';
import { getDb } from '../db/client';
import { answers, businesses, conversations, gaps, messages } from '../db/schema';
import type { AppBindings } from '../env';
import { mailTransport } from '../mail';
import { PET_SHOP_MODELS, parseMarkdownAnswers } from '../services/answer-models';
import { createAnswer } from '../services/answers';
import { loadAssistant } from '../services/assistant';
import { loadWhatsapp } from '../services/whatsapp';
import { readBody } from './http';

export const sessionRoutes = new Hono<AppBindings>();

/** Dados que o shell de todas as telas precisa: negócio, assistente e contadores da navegação. */
sessionRoutes.get('/sessao', async (c) => {
  const user = c.get('user');
  const db = getDb(c.env.DB);
  const business = await db.select().from(businesses).where(eq(businesses.id, user.businessId)).get();
  if (!business) return c.json({ erro: 'nao_encontrada' }, 404);
  const assistant = await loadAssistant(db, business.id);
  const [fila, abertas] = await Promise.all([
    db.select({ n: sql<number>`count(*)` }).from(conversations).where(and(eq(conversations.businessId, business.id), eq(conversations.status, 'sineta'), eq(conversations.isTest, false))).get(),
    db.select({ n: sql<number>`count(*)` }).from(gaps).where(and(eq(gaps.businessId, business.id), eq(gaps.status, 'aberta'))).get(),
  ]);
  return c.json({
    usuario: { nome: user.name, email: user.email },
    negocio: {
      id: business.id,
      nome: business.name,
      cidade: business.city,
      demo: business.isDemo,
      whatsapp: business.whatsappStatus,
      onboardingConcluido: business.onboardingDone,
      plano: PLANS.find((p) => p.id === business.planId)?.nome ?? null,
      planoStatus: business.planStatus,
    },
    assistente: { nome: assistant.name },
    totais: { filaSineta: fila?.n ?? 0, lacunasAbertas: abertas?.n ?? 0 },
  });
});

/** Estado das integrações deste ambiente (só presença, nunca valores) para a tela de status. */
sessionRoutes.get('/status', async (c) => {
  const db = getDb(c.env.DB);
  const active = await db
    .select({ n: sql<number>`count(*)` })
    .from(answers)
    .where(and(eq(answers.businessId, c.get('user').businessId), eq(answers.status, 'ativa')))
    .get();
  const whatsapp = await loadWhatsapp(db, c.env, c.get('user').businessId);
  const ia = c.env.OPENROUTER_API_KEY ? 'openrouter' : 'nao_configurada';
  return c.json({
    respostasAtivas: active?.n ?? 0,
    ia,
    envioWhatsapp: whatsapp.provider.isConfigured(whatsapp.conn),
    provedorWhatsapp: whatsapp.provider.id,
    email: mailTransport(c.env) !== null,
    pagamento: isConfigured(c.env),
  });
});

const businessInput = z.object({
  nome: z.string().trim().min(2).max(80),
  cidade: z.string().trim().max(60).default(''),
  concluirOnboarding: z.boolean().optional(),
});

sessionRoutes.put('/negocio', async (c) => {
  const body = await readBody(c, businessInput);
  if ('response' in body) return body.response;
  const { data } = body;
  await getDb(c.env.DB)
    .update(businesses)
    .set({ name: data.nome, city: data.cidade, ...(data.concluirOnboarding ? { onboardingDone: true } : {}) })
    .where(eq(businesses.id, c.get('user').businessId));
  return c.json({ ok: true });
});

/** "Verificar conexão": só contam mensagens entregues por um provedor (têm `externalId`); seed e chat de teste não. */
sessionRoutes.get('/whatsapp/status', async (c) => {
  const { businessId } = c.get('user');
  const db = getDb(c.env.DB);
  const business = await db.select().from(businesses).where(eq(businesses.id, businessId)).get();
  const received = await db
    .select({ n: sql<number>`count(*)` })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(and(eq(messages.businessId, businessId), eq(messages.author, 'cliente'), eq(conversations.isTest, false), isNotNull(messages.externalId)))
    .get();
  return c.json({ status: business?.whatsappStatus ?? 'desconectado', mensagensRecebidas: received?.n ?? 0 });
});

const importInput = z.object({
  modelos: z.boolean().optional(),
  markdown: z.string().max(60_000).optional(),
});

sessionRoutes.post('/respostas/importar', async (c) => {
  const body = await readBody(c, importInput);
  if ('response' in body) return body.response;
  const { businessId } = c.get('user');
  const db = getDb(c.env.DB);
  const incoming = [...(body.data.modelos ? PET_SHOP_MODELS : []), ...parseMarkdownAnswers(body.data.markdown ?? '')];
  if (!incoming.length) return c.json({ erro: 'nada_para_importar' }, 400);
  for (const answer of incoming) await createAnswer(db, businessId, answer, Date.now());
  return c.json({ importadas: incoming.length }, 201);
});
