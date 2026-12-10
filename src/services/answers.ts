import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb } from '../db/client';
import { answers, events } from '../db/schema';
import type { AnswerLite } from '../engine/types';
import { newId } from '../lib/crypto';
import { significantWords } from '../lib/text';
import { formatDay } from '../lib/time';

export const answerInput = z.object({
  title: z.string().trim().min(2).max(120),
  theme: z.string().trim().min(1).max(60),
  status: z.enum(['ativa', 'rascunho']),
  keywords: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  markdown: z.string().trim().min(2).max(4000),
});

export type AnswerInput = z.infer<typeof answerInput>;

/** Corpo da API (chaves em pt-BR, como o painel as usa) → entrada interna. */
export const answerBody = z
  .object({
    titulo: answerInput.shape.title,
    tema: answerInput.shape.theme,
    status: answerInput.shape.status,
    palavras: answerInput.shape.keywords,
    markdown: answerInput.shape.markdown,
  })
  .transform((v): AnswerInput => ({ title: v.titulo, theme: v.tema, status: v.status, keywords: v.palavras, markdown: v.markdown }));

export interface AnswerView {
  id: string;
  titulo: string;
  tema: string;
  status: string;
  palavras: string[];
  markdown: string;
  usos: number;
  atualizadoEm: string;
}

type AnswerRow = typeof answers.$inferSelect;

function toView(row: AnswerRow, uses: number): AnswerView {
  return {
    id: row.id,
    titulo: row.title,
    tema: row.theme,
    status: row.status,
    palavras: JSON.parse(row.keywordsJson),
    markdown: row.markdown,
    usos: uses,
    atualizadoEm: formatDay(row.updatedAt),
  };
}

export async function listAnswers(db: AppDb, businessId: string, since: number): Promise<AnswerView[]> {
  const rows = await db.select().from(answers).where(eq(answers.businessId, businessId)).all();
  const usage = await db
    .select({ id: events.refId, total: sql<number>`count(*)` })
    .from(events)
    .where(and(eq(events.businessId, businessId), eq(events.type, 'answer_used'), sql`${events.at} >= ${since}`))
    .groupBy(events.refId)
    .all();
  const counts = new Map(usage.map((u) => [u.id, u.total]));
  return rows
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((row) => toView(row, counts.get(row.id) ?? 0));
}

export async function activeAnswers(db: AppDb, businessId: string): Promise<AnswerLite[]> {
  const rows = await db
    .select()
    .from(answers)
    .where(and(eq(answers.businessId, businessId), eq(answers.status, 'ativa')))
    .all();
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    theme: r.theme,
    keywords: JSON.parse(r.keywordsJson),
    markdown: r.markdown,
  }));
}

/** Palavras-chave quando o dono não informa: as palavras com conteúdo do título e do texto. */
export function deriveKeywords(text: string): string[] {
  return [...new Set(significantWords(text))].slice(0, 14);
}

const withKeywords = (input: AnswerInput): AnswerInput => ({
  ...input,
  keywords: input.keywords.length ? input.keywords : deriveKeywords(`${input.title} ${input.markdown}`),
});

export async function createAnswer(db: AppDb, businessId: string, input: AnswerInput, now: number): Promise<string> {
  const id = newId();
  await db.insert(answers).values({
    id,
    businessId,
    title: input.title,
    theme: input.theme,
    status: input.status,
    keywordsJson: JSON.stringify(withKeywords(input).keywords),
    markdown: input.markdown,
    updatedAt: now,
  });
  return id;
}

export async function updateAnswer(
  db: AppDb,
  businessId: string,
  id: string,
  input: AnswerInput,
  now: number,
): Promise<boolean> {
  const done = await db
    .update(answers)
    .set({
      title: input.title,
      theme: input.theme,
      status: input.status,
      keywordsJson: JSON.stringify(withKeywords(input).keywords),
      markdown: input.markdown,
      updatedAt: now,
    })
    .where(and(eq(answers.id, id), eq(answers.businessId, businessId)))
    .returning({ id: answers.id })
    .all();
  return done.length > 0;
}
