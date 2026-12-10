import { and, asc, desc, eq, gte, inArray, like, or, sql } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { answers, contacts, conversations, messages } from '../db/schema';
import { suggestAnswers } from '../engine/match';
import { normalize } from '../lib/text';
import { activeAnswers } from './answers';
import {
  detailView,
  listItem,
  type ConversationDetail,
  type ConversationListItem,
} from './conv-dto';

export const ACTIVE_STATUSES = ['sineta', 'comigo', 'bot'] as const;
const ORDER = ['sineta', 'comigo', 'bot', 'resolvida'];

export interface ListParams {
  filtro: 'ativas' | 'sineta' | 'bot' | 'comigo' | 'resolvida';
  q: string;
  since: number;
}

function searchClause(q: string) {
  const text = normalize(q).trim();
  if (!text) return undefined;
  const digits = text.replace(/\D/g, '');
  const byText = like(contacts.search, `%${text}%`);
  return digits.length >= 3 ? or(byText, like(contacts.phone, `%${digits}%`)) : byText;
}

export async function listConversations(
  db: AppDb,
  businessId: string,
  params: ListParams,
  now: number,
): Promise<ConversationListItem[]> {
  const statusFilter =
    params.filtro === 'ativas'
      ? inArray(conversations.status, [...ACTIVE_STATUSES])
      : eq(conversations.status, params.filtro);
  const period = params.filtro === 'resolvida' ? gte(conversations.lastMessageAt, params.since) : undefined;
  const rows = await db
    .select({ conv: conversations, contact: contacts })
    .from(conversations)
    .innerJoin(contacts, eq(contacts.id, conversations.contactId))
    .where(
      and(
        eq(conversations.businessId, businessId),
        eq(conversations.isTest, false),
        statusFilter,
        period,
        searchClause(params.q),
      ),
    )
    .orderBy(desc(conversations.lastMessageAt))
    .limit(200)
    .all();
  const texts = await customerTexts(db, rows.map((r) => r.conv.id));
  return rows
    .map((r) => listItem(r.conv, r.contact, texts.get(r.conv.id) ?? [], now))
    .sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || b.esperaMin - a.esperaMin);
}

async function customerTexts(db: AppDb, ids: string[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (!ids.length) return map;
  const rows = await db
    .select({ id: messages.conversationId, text: messages.text })
    .from(messages)
    .where(and(inArray(messages.conversationId, ids), eq(messages.author, 'cliente')))
    .orderBy(asc(messages.createdAt))
    .all();
  for (const r of rows) map.set(r.id, [...(map.get(r.id) ?? []), r.text]);
  return map;
}

export async function answerTitleMap(db: AppDb, businessId: string): Promise<Map<string, string>> {
  const rows = await db
    .select({ id: answers.id, title: answers.title })
    .from(answers)
    .where(eq(answers.businessId, businessId))
    .all();
  return new Map(rows.map((r) => [r.id, r.title]));
}

export async function getConversation(
  db: AppDb,
  businessId: string,
  id: string,
  now: number,
): Promise<ConversationDetail | null> {
  const row = await db
    .select({ conv: conversations, contact: contacts })
    .from(conversations)
    .innerJoin(contacts, eq(contacts.id, conversations.contactId))
    .where(and(eq(conversations.id, id), eq(conversations.businessId, businessId)))
    .get();
  if (!row) return null;
  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt))
    .all();
  const titles = await answerTitleMap(db, businessId);
  const customer = msgs.filter((m) => m.author === 'cliente').map((m) => m.text);
  return detailView(listItem(row.conv, row.contact, customer, now), row.conv, msgs, titles, now);
}

/**
 * Respostas sugeridas: ignoram as já enviadas na conversa e priorizam a última
 * mensagem do cliente que ainda não recebeu resposta.
 */
export async function suggestionsFor(db: AppDb, businessId: string, id: string) {
  const msgs = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt))
    .all();
  const sent = new Set(msgs.map((m) => m.sourceAnswerId).filter((x): x is string => !!x));
  const lastReply = msgs.reduce((at, m) => (m.author === 'bot' || m.author === 'humano' ? Math.max(at, m.createdAt) : at), 0);
  const customer = msgs.filter((m) => m.author === 'cliente');
  const unanswered = [...customer].reverse().find((m) => m.createdAt > lastReply);
  const focus = unanswered ?? customer[customer.length - 1];
  if (!focus) return [];
  const others = customer.filter((m) => m.id !== focus.id).map((m) => m.text);
  const picked = suggestAnswers(focus.text, others, await activeAnswers(db, businessId), sent);
  return picked.map((a) => ({ id: a.id, titulo: a.title, tema: a.theme, markdown: a.markdown }));
}

/** Contagem por estado; "resolvida" respeita o período escolhido (a fila ativa é sempre a de agora). */
export async function countByStatus(db: AppDb, businessId: string, since: number): Promise<Record<string, number>> {
  const rows = await db
    .select({ status: conversations.status, total: sql<number>`count(*)` })
    .from(conversations)
    .where(
      and(
        eq(conversations.businessId, businessId),
        eq(conversations.isTest, false),
        or(inArray(conversations.status, [...ACTIVE_STATUSES]), gte(conversations.lastMessageAt, since)),
      ),
    )
    .groupBy(conversations.status)
    .all();
  return Object.fromEntries(rows.map((r) => [r.status, r.total]));
}
