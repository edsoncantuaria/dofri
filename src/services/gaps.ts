import { and, desc, eq, inArray } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { contacts, conversations, gapMentions, gaps, messages } from '../db/schema';
import { newId } from '../lib/crypto';
import { groupKey, keySimilarity } from '../lib/text';
import { formatClock, formatDay } from '../lib/time';
import { createAnswer, deriveKeywords, type AnswerInput } from './answers';
import { recordEvent } from './events';

const SAME_QUESTION = 0.6;

/** Registra uma dúvida sem resposta; perguntas parecidas entram no mesmo grupo. */
export async function recordGap(
  db: AppDb,
  input: { businessId: string; conversationId: string; messageId: string; question: string },
  now: number,
): Promise<string> {
  const key = groupKey(input.question) || input.question.toLowerCase();
  const open = await db
    .select()
    .from(gaps)
    .where(and(eq(gaps.businessId, input.businessId), eq(gaps.status, 'aberta')))
    .all();
  const same = open.find((g) => keySimilarity(g.groupKey, key) >= SAME_QUESTION);
  const id = same?.id ?? newId();
  if (!same) {
    await db.insert(gaps).values({
      id,
      businessId: input.businessId,
      question: input.question,
      groupKey: key,
      createdAt: now,
    });
    await recordEvent(db, { businessId: input.businessId, type: 'gap_created', refId: id }, now);
  }
  await db.insert(gapMentions).values({
    gapId: id,
    messageId: input.messageId,
    conversationId: input.conversationId,
    createdAt: now,
  });
  return id;
}

export interface GapMention {
  conversaId: string;
  cliente: string;
  pet: string;
  status: string;
  trecho: string;
  quando: string;
  teste: boolean;
}

export interface GapView {
  id: string;
  pergunta: string;
  tema: string;
  status: string;
  ocorrencias: number;
  ultimaVez: string;
  respostaId: string | null;
  situacao: { tipo: 'aguardando' | 'manual' | 'sem_conversa'; aguardando: number };
  mencoes: GapMention[];
}

async function mentionsFor(db: AppDb, gapIds: string[]): Promise<Map<string, GapMention[]>> {
  const map = new Map<string, GapMention[]>();
  if (!gapIds.length) return map;
  const rows = await db
    .select({ m: gapMentions, msg: messages, conv: conversations, contact: contacts })
    .from(gapMentions)
    .innerJoin(messages, eq(messages.id, gapMentions.messageId))
    .innerJoin(conversations, eq(conversations.id, gapMentions.conversationId))
    .innerJoin(contacts, eq(contacts.id, conversations.contactId))
    .where(inArray(gapMentions.gapId, gapIds))
    .orderBy(desc(gapMentions.createdAt))
    .all();
  for (const r of rows) {
    const list = map.get(r.m.gapId) ?? [];
    list.push({
      conversaId: r.conv.id,
      cliente: r.contact.name,
      pet: r.contact.pet,
      status: r.conv.status,
      trecho: r.msg.text,
      quando: `${formatDay(r.msg.createdAt)}, ${formatClock(r.msg.createdAt)}`,
      teste: r.conv.isTest,
    });
    map.set(r.m.gapId, list);
  }
  return map;
}

function situation(mentions: GapMention[]): GapView['situacao'] {
  const real = mentions.filter((m) => !m.teste);
  const waiting = real.filter((m) => m.status === 'sineta').length;
  if (waiting) return { tipo: 'aguardando', aguardando: waiting };
  return { tipo: real.length ? 'manual' : 'sem_conversa', aguardando: 0 };
}

export async function listGaps(
  db: AppDb,
  businessId: string,
  status: 'aberta' | 'resolvida',
): Promise<GapView[]> {
  const rows = await db
    .select()
    .from(gaps)
    .where(and(eq(gaps.businessId, businessId), eq(gaps.status, status)))
    .orderBy(desc(gaps.createdAt))
    .all();
  const mentions = await mentionsFor(db, rows.map((r) => r.id));
  const views = rows.map((g) => {
    const list = mentions.get(g.id) ?? [];
    const clients = new Set(list.map((m) => m.conversaId)).size;
    return {
      id: g.id,
      pergunta: g.question,
      tema: g.theme,
      status: g.status,
      ocorrencias: clients,
      ultimaVez: list[0]?.quando ?? formatDay(g.createdAt),
      respostaId: g.answerId,
      situacao: situation(list),
      mencoes: list,
    };
  });
  return views.sort((a, b) => b.ocorrencias - a.ocorrencias);
}

/** Transforma a lacuna em resposta aprovada e a tira do caderno. */
export async function gapToAnswer(
  db: AppDb,
  businessId: string,
  gapId: string,
  input: AnswerInput,
  now: number,
): Promise<string | null> {
  const gap = await db
    .select()
    .from(gaps)
    .where(and(eq(gaps.id, gapId), eq(gaps.businessId, businessId), eq(gaps.status, 'aberta')))
    .get();
  if (!gap) return null;
  const keywords = input.keywords.length ? input.keywords : deriveKeywords(`${gap.question} ${input.title} ${input.markdown}`);
  const answerId = await createAnswer(db, businessId, { ...input, keywords }, now);
  await db
    .update(gaps)
    .set({ status: 'resolvida', answerId, theme: input.theme, resolvedAt: now })
    .where(eq(gaps.id, gapId));
  await recordEvent(db, { businessId, type: 'gap_resolved', refId: gapId }, now);
  return answerId;
}

export async function ignoreGap(db: AppDb, businessId: string, gapId: string): Promise<boolean> {
  const done = await db
    .update(gaps)
    .set({ status: 'ignorada' })
    .where(and(eq(gaps.id, gapId), eq(gaps.businessId, businessId), eq(gaps.status, 'aberta')))
    .returning({ id: gaps.id })
    .all();
  return done.length > 0;
}
