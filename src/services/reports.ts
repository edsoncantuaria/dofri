import { and, eq, gte, sql } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { answers, conversations, events, gaps } from '../db/schema';
import { DAY, formatDay, formatWeekday, startOfLocalDay } from '../lib/time';
import { periodLabel, periodSince, type Period } from './period';

export interface DayBar {
  dia: string;
  semana: string;
  bot: number;
  sineta: number;
  total: number;
}

export interface Report {
  periodo: Period;
  periodoLabel: string;
  totalConversas: number;
  totalBot: number;
  totalSineta: number;
  taxaBot: number;
  resolvidasHumano: number;
  equipe: { nome: string; resolvidas: number }[];
  tempoMedioAssumirSeg: number;
  topPerguntas: { id: string; titulo: string; usos: number }[];
  lacunasAbertas: number;
  lacunasFechadas: number;
  diario: DayBar[];
}

async function dailyBars(db: AppDb, businessId: string, since: number, now: number): Promise<DayBar[]> {
  const convs = await db
    .select({ id: conversations.id, createdAt: conversations.createdAt })
    .from(conversations)
    .where(and(eq(conversations.businessId, businessId), eq(conversations.isTest, false), gte(conversations.createdAt, since)))
    .all();
  const rang = await db
    .select({ id: events.conversationId })
    .from(events)
    .where(and(eq(events.businessId, businessId), eq(events.type, 'sineta_rang'), gte(events.at, since)))
    .all();
  const rangIds = new Set(rang.map((r) => r.id));
  const bars: DayBar[] = [];
  for (let start = startOfLocalDay(since); start <= now; start += DAY) {
    const inDay = convs.filter((c) => c.createdAt >= start && c.createdAt < start + DAY);
    const sineta = inDay.filter((c) => rangIds.has(c.id)).length;
    bars.push({ dia: formatDay(start), semana: formatWeekday(start), bot: inDay.length - sineta, sineta, total: inDay.length });
  }
  return bars;
}

export async function buildReport(db: AppDb, businessId: string, period: Period, now: number): Promise<Report> {
  const since = periodSince(period, now);
  const diario = await dailyBars(db, businessId, since, now);
  const totalBot = diario.reduce((s, d) => s + d.bot, 0);
  const totalSineta = diario.reduce((s, d) => s + d.sineta, 0);
  const totalConversas = totalBot + totalSineta;
  const ev = (type: string) => and(eq(events.businessId, businessId), eq(events.type, type), gte(events.at, since));

  const team = await db
    .select({ nome: events.actor, resolvidas: sql<number>`count(*)` })
    .from(events)
    .where(ev('human_resolved'))
    .groupBy(events.actor)
    .all();
  const wait = await db
    .select({ avg: sql<number>`coalesce(avg(${events.value}), 0)` })
    .from(events)
    .where(and(ev('assumed'), sql`${events.value} > 0`))
    .get();
  const top = await db
    .select({ id: events.refId, usos: sql<number>`count(*)` })
    .from(events)
    .where(ev('answer_used'))
    .groupBy(events.refId)
    .orderBy(sql`count(*) desc`)
    .limit(5)
    .all();
  const titles = new Map(
    (await db.select({ id: answers.id, title: answers.title }).from(answers).where(eq(answers.businessId, businessId)).all()).map((a) => [a.id, a.title]),
  );
  const open = await db
    .select({ total: sql<number>`count(*)` })
    .from(gaps)
    .where(and(eq(gaps.businessId, businessId), eq(gaps.status, 'aberta')))
    .get();
  const closed = await db.select({ total: sql<number>`count(*)` }).from(events).where(ev('gap_resolved')).get();

  return {
    periodo: period,
    periodoLabel: periodLabel(period, now),
    totalConversas,
    totalBot,
    totalSineta,
    taxaBot: totalConversas ? Math.round((totalBot / totalConversas) * 100) : 0,
    resolvidasHumano: team.reduce((s, t) => s + t.resolvidas, 0),
    equipe: team.map((t) => ({ nome: t.nome, resolvidas: t.resolvidas })).sort((a, b) => b.resolvidas - a.resolvidas),
    tempoMedioAssumirSeg: Math.round((wait?.avg ?? 0) / 1000),
    topPerguntas: top.map((t) => ({ id: t.id ?? '', titulo: titles.get(t.id ?? '') ?? 'Resposta removida', usos: t.usos })),
    lacunasAbertas: open?.total ?? 0,
    lacunasFechadas: closed?.total ?? 0,
    diario,
  };
}

const csvCell = (value: string | number): string => `"${String(value).replaceAll('"', '""')}"`;

export function reportCsv(report: Report): string {
  const lines = [
    ['dia', 'semana', 'resolvidas_pela_assistente', 'chamados', 'total'],
    ...report.diario.map((d) => [d.dia, d.semana, d.bot, d.sineta, d.total]),
  ];
  return `${lines.map((l) => l.map(csvCell).join(',')).join('\n')}\n`;
}

