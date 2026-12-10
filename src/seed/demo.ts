import type { AppDb } from '../db/client';
import {
  answers, assistants, businesses, contacts, conversations, events, gapMentions, gaps, messages, templates, users,
} from '../db/schema';
import { hashPassword, newId } from '../lib/crypto';
import { DAY, HOUR, MINUTE } from '../lib/time';
import { normalize, normalizePhone, significantWords } from '../lib/text';
import demoJson from './demo-data.json';
import type { DemoConversation, DemoData, DemoMessage } from './demo-types';
import { BOT_QUESTIONS, CONTACT_NAMES, PETS, SINETA_QUESTIONS } from './filler';

const data = demoJson as unknown as DemoData;
/** Hora do relógio da demonstração original (10:20): as demais mensagens são relativas a ela. */
const REFERENCE_MINUTES = 10 * 60 + 20;

export const DEMO_EMAIL = 'demo@sineta.test';
export const DEMO_PASSWORD = 'demo-sineta-2026';

interface Ctx {
  db: AppDb;
  businessId: string;
  now: number;
  answerIds: Map<string, string>;
  messageIds: Map<string, string[]>;
  conversationIds: Map<string, string>;
}

const clockMinutes = (hora: string): number => {
  const [h = '0', m = '0'] = hora.split(':');
  return Number(h) * 60 + Number(m);
};

async function event(ctx: Ctx, type: string, at: number, extra: { conversationId?: string; actor?: string; refId?: string; value?: number } = {}): Promise<void> {
  await ctx.db.insert(events).values({
    id: newId(), businessId: ctx.businessId, type, at,
    conversationId: extra.conversationId ?? null, actor: extra.actor ?? '', refId: extra.refId ?? null, value: extra.value ?? 0,
  });
}

async function insertConversation(ctx: Ctx, c: DemoConversation, dayOffset: number): Promise<void> {
  const phone = normalizePhone(c.telefone);
  const contactId = newId();
  const at = (hora: string): number => ctx.now - dayOffset * DAY - (REFERENCE_MINUTES - clockMinutes(hora)) * MINUTE;
  const first = c.mensagens[0];
  const last = c.mensagens[c.mensagens.length - 1];
  if (!first || !last) return;
  await ctx.db.insert(contacts).values({
    id: contactId, businessId: ctx.businessId, name: c.cliente, phone, pet: c.pet,
    search: normalize(`${c.cliente} ${c.pet}`), createdAt: at(first.hora),
  });
  const convId = newId();
  ctx.conversationIds.set(c.id, convId);
  const rang = c.mensagens.some((m) => m.tocouSineta);
  const lastInbound = [...c.mensagens].reverse().find((m) => m.autor === 'cliente') ?? first;
  await ctx.db.insert(conversations).values({
    id: convId, businessId: ctx.businessId, contactId, status: c.status, assignee: c.status === 'comigo' || c.status === 'resolvida' ? c.atendente : '',
    sinetaReason: c.motivoSineta ?? '', summaryJson: c.resumoEquipe ? JSON.stringify(c.resumoEquipe) : null,
    sinetaAt: c.status === 'sineta' ? ctx.now - (c.esperaMin ?? 0) * MINUTE : null,
    lastInboundAt: at(lastInbound.hora), lastMessageAt: at(last.hora), createdAt: at(first.hora),
    resolvedAt: c.status === 'resolvida' ? at(last.hora) : null,
  });
  const ids: string[] = [];
  for (const m of c.mensagens) {
    const id = newId();
    ids.push(id);
    await ctx.db.insert(messages).values(messageRow(ctx, id, convId, m, c, at(m.hora)));
  }
  ctx.messageIds.set(c.id, ids);
  await event(ctx, 'conv_started', at(first.hora), { conversationId: convId });
  if (rang) {
    const ringAt = at(c.mensagens.find((m) => m.tocouSineta)?.hora ?? first.hora);
    await event(ctx, 'sineta_rang', ringAt, { conversationId: convId });
    const human = c.mensagens.find((m) => m.autor === 'humano');
    if (human) await event(ctx, 'assumed', at(human.hora), { conversationId: convId, actor: human.responsavel ?? c.atendente, value: at(human.hora) - ringAt });
    if (c.status === 'resolvida') await event(ctx, 'human_resolved', at(last.hora), { conversationId: convId, actor: c.atendente });
  }
}

function messageRow(ctx: Ctx, id: string, conversationId: string, m: DemoMessage, c: DemoConversation, createdAt: number) {
  const bot = m.autor === 'bot';
  return {
    id, conversationId, businessId: ctx.businessId, author: m.autor,
    authorName: bot ? data.assistente.nome : m.autor === 'cliente' ? c.cliente : (m.responsavel ?? c.atendente),
    text: m.texto.replace(/^Nota interna \([^)]*\):\s*/, ''),
    sourceAnswerId: m.fonteId ? (ctx.answerIds.get(m.fonteId) ?? null) : null,
    confidence: bot ? (m.confianca ?? 'certeza') : null, rangSineta: !!m.tocouSineta,
    delivery: m.autor === 'humano' ? 'enviada' : 'na', createdAt,
  };
}

async function seedBase(ctx: Ctx, passwordHash: string): Promise<void> {
  const { db, businessId, now } = ctx;
  await db.insert(businesses).values({
    id: businessId, name: data.negocio.nome, city: data.negocio.cidade, phone: data.negocio.telefoneDemo, isDemo: true,
    onboardingDone: true, whatsappStatus: 'conectado', planId: 'loja', planStatus: 'ativo', createdAt: now - 9 * DAY,
  });
  await db.insert(users).values({ id: newId(), businessId, email: DEMO_EMAIL, name: 'Carla', passwordHash, createdAt: now - 9 * DAY });
  const a = data.assistente;
  await db.insert(assistants).values({
    businessId, name: a.nome, tone: a.tom, greeting: a.saudacao, afterHours: a.foraHorario, hoursJson: JSON.stringify(a.horario),
    rulesJson: JSON.stringify({ humanRequest: true, complaint: true, noAnswer: true, valueAbove: true, valueAboveReais: a.regrasSineta.valorAcimaReais, keywords: a.regrasSineta.palavrasChave }),
    responsible: a.destinoSineta.responsavelPadrao, notifyPanel: true, notifyNumber: a.destinoSineta.numeroEquipe, neverPromisePrice: true,
  });
  await db.insert(templates).values({ id: newId(), businessId, name: 'Retomar conversa', body: `Olá, {{nome}}! Aqui é do ${data.negocio.nome}. Podemos continuar o seu atendimento por aqui?` });
  for (const r of data.respostas) {
    const id = newId();
    ctx.answerIds.set(r.id, id);
    await db.insert(answers).values({ id, businessId, title: r.titulo, theme: r.tema, status: r.status, keywordsJson: JSON.stringify(r.palavras), markdown: r.markdown, updatedAt: now - 2 * DAY });
    for (let k = 0; k < r.usos; k += 1) await event(ctx, 'answer_used', now - (k % 9) * DAY - HOUR, { refId: id });
  }
}

async function seedGaps(ctx: Ctx): Promise<void> {
  const mention = async (gapId: string, ref: string, msg: number, at: number): Promise<void> => {
    const messageId = ctx.messageIds.get(ref)?.[msg];
    const conversationId = ctx.conversationIds.get(ref);
    if (messageId && conversationId) await ctx.db.insert(gapMentions).values({ gapId, messageId, conversationId, createdAt: at });
  };
  for (const g of data.lacunas) {
    const id = newId();
    await ctx.db.insert(gaps).values({ id, businessId: ctx.businessId, question: g.pergunta, groupKey: [...new Set(significantWords(g.pergunta))].sort().join(' '), theme: g.temaSugerido, createdAt: ctx.now - 3 * HOUR });
    await event(ctx, 'gap_created', ctx.now - 3 * HOUR, { refId: id });
    if (g.conversaOrigemId) await mention(id, g.conversaOrigemId, g.msgOrigem ?? 0, ctx.now - 2 * HOUR);
    for (const o of g.outras ?? []) await mention(id, o.conversaId, o.msg, ctx.now - DAY);
  }
  for (const [i, g] of data.lacunasResolvidas.entries()) {
    const id = newId();
    await ctx.db.insert(gaps).values({
      id, businessId: ctx.businessId, question: g.pergunta, groupKey: [...new Set(significantWords(g.pergunta))].sort().join(' '), theme: g.temaSugerido,
      status: 'resolvida', answerId: ctx.answerIds.get(g.respostaId) ?? null, createdAt: ctx.now - (i + 2) * DAY, resolvedAt: ctx.now - (i + 1) * DAY,
    });
    await event(ctx, 'gap_resolved', ctx.now - (i + 1) * DAY, { refId: id });
  }
}

/** Histórico dos dias anteriores, calculado para fechar com a tabela `diario` da demonstração. */
async function seedHistory(ctx: Ctx): Promise<void> {
  const people = data.equipe.flatMap((p) => Array.from({ length: p.resolvidas }, () => p.nome));
  let seq = 0;
  const days = data.diario.length;
  for (const [index, day] of data.diario.entries()) {
    const offset = days - 1 - index;
    const real = [...data.conversas, ...data.anteriores].filter((c) => (c.dia ? data.diario.findIndex((d) => d.dia === c.dia) === index : offset === 0));
    const realRang = real.filter((c) => c.mensagens.some((m) => m.tocouSineta)).length;
    const bots = Math.max(0, day.bot - (real.length - realRang));
    const sinetas = Math.max(0, day.sineta - realRang);
    for (let i = 0; i < bots + sinetas; i += 1) {
      const isSineta = i >= bots;
      const q = BOT_QUESTIONS[seq % BOT_QUESTIONS.length];
      const person = people[seq % people.length] ?? 'Carla';
      const mk = (h: number, m: number): string => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const base = 8 + (seq % 9);
      const msgs: DemoMessage[] = isSineta
        ? [
            { autor: 'cliente', hora: mk(base, 5), texto: SINETA_QUESTIONS[seq % SINETA_QUESTIONS.length] ?? '' },
            { autor: 'bot', hora: mk(base, 5), texto: 'Essa eu não sei responder sem chutar. Já toquei a sineta para a equipe.', confianca: 'duvida', tocouSineta: true },
            { autor: 'humano', hora: mk(base, 9), texto: 'Oi! Já vi sua mensagem e te respondo agora.', responsavel: person },
          ]
        : [
            { autor: 'cliente', hora: mk(base, 5), texto: q?.text ?? '' },
            { autor: 'bot', hora: mk(base, 5), texto: 'Claro! Resposta enviada pela assistente com base nas respostas aprovadas.', confianca: 'certeza', fonteId: q?.answer },
          ];
      const filler: DemoConversation = {
        id: `fill-${seq}`, cliente: CONTACT_NAMES[seq % CONTACT_NAMES.length] ?? 'Cliente', telefone: `+55 (21) 91000-${String(1000 + seq).slice(-4)}`,
        pet: PETS[seq % PETS.length] ?? '', status: 'resolvida', atendente: isSineta ? person : data.assistente.nome, mensagens: msgs,
      };
      await insertConversation(ctx, filler, offset);
      seq += 1;
    }
  }
}

export interface DemoResult { businessId: string; email: string; password: string }

/** Popula um negócio de demonstração (dados fictícios, marcado como demo na UI). */
export async function seedDemo(db: AppDb, now = Date.now()): Promise<DemoResult> {
  const ctx: Ctx = { db, businessId: newId(), now, answerIds: new Map(), messageIds: new Map(), conversationIds: new Map() };
  await seedBase(ctx, await hashPassword(DEMO_PASSWORD));
  for (const c of data.anteriores) {
    const k = data.diario.findIndex((d) => d.dia === c.dia);
    await insertConversation(ctx, c, k >= 0 ? data.diario.length - 1 - k : 1);
  }
  for (const c of data.conversas) await insertConversation(ctx, c, 0);
  await seedGaps(ctx);
  await seedHistory(ctx);
  return { businessId: ctx.businessId, email: DEMO_EMAIL, password: DEMO_PASSWORD };
}
