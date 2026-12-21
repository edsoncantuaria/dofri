import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { answers, assistants, businesses, charges, contacts, conversations, gapMentions, gaps, messages, payments, templates } from '../db/schema';
import { toCsv } from '../lib/csv';

export const EXPORT_KINDS = ['conversas', 'respostas', 'lacunas', 'cobrancas'] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

const iso = (at: number | null): string => (at === null ? '' : new Date(at).toISOString());

async function conversationRows(db: AppDb, businessId: string): Promise<(string | number)[][]> {
  const rows = await db
    .select({
      id: conversations.id,
      cliente: contacts.name,
      telefone: contacts.phone,
      status: conversations.status,
      atendente: conversations.assignee,
      motivo: conversations.sinetaReason,
      criada: conversations.createdAt,
      ultima: conversations.lastMessageAt,
      resolvida: conversations.resolvedAt,
      mensagens: sql<number>`(select count(*) from ${messages} where ${messages.conversationId} = ${conversations.id})`,
    })
    .from(conversations)
    .innerJoin(contacts, eq(contacts.id, conversations.contactId))
    .where(and(eq(conversations.businessId, businessId), eq(conversations.isTest, false)))
    .orderBy(asc(conversations.createdAt))
    .all();
  return [
    ['id', 'cliente', 'telefone', 'status', 'atendente', 'motivo_do_chamado', 'mensagens', 'criada_em', 'ultima_mensagem_em', 'resolvida_em'],
    ...rows.map((r) => [r.id, r.cliente, r.telefone, r.status, r.atendente, r.motivo, r.mensagens, iso(r.criada), iso(r.ultima), iso(r.resolvida)]),
  ];
}

async function answerRows(db: AppDb, businessId: string): Promise<(string | number)[][]> {
  const rows = await db.select().from(answers).where(eq(answers.businessId, businessId)).orderBy(asc(answers.title)).all();
  return [['id', 'titulo', 'tema', 'status', 'texto', 'atualizada_em'], ...rows.map((r) => [r.id, r.title, r.theme, r.status, r.markdown, iso(r.updatedAt)])];
}

async function gapRows(db: AppDb, businessId: string): Promise<(string | number)[][]> {
  const rows = await db
    .select({
      id: gaps.id,
      pergunta: gaps.question,
      tema: gaps.theme,
      status: gaps.status,
      resposta: gaps.answerId,
      criada: gaps.createdAt,
      resolvida: gaps.resolvedAt,
      mencoes: sql<number>`(select count(*) from ${gapMentions} where ${gapMentions.gapId} = ${gaps.id})`,
    })
    .from(gaps)
    .where(eq(gaps.businessId, businessId))
    .orderBy(asc(gaps.createdAt))
    .all();
  return [
    ['id', 'pergunta', 'tema', 'status', 'mencoes', 'resposta_aprovada_id', 'criada_em', 'resolvida_em'],
    ...rows.map((r) => [r.id, r.pergunta, r.tema, r.status, r.mencoes, r.resposta ?? '', iso(r.criada), iso(r.resolvida)]),
  ];
}

async function chargeRows(db: AppDb, businessId: string): Promise<(string | number)[][]> {
  const rows = await db.select().from(charges).where(eq(charges.businessId, businessId)).orderBy(asc(charges.createdAt)).all();
  return [
    ['id', 'plano', 'modalidade', 'parcelas', 'total_centavos', 'pago_centavos', 'saldo_centavos', 'status', 'criada_em'],
    ...rows.map((r) => [r.id, r.planId, r.mode, r.installments, r.totalCents, r.paidCents, r.totalCents - r.paidCents, r.status, iso(r.createdAt)]),
  ];
}

export async function exportCsv(db: AppDb, businessId: string, kind: ExportKind): Promise<string> {
  const build = { conversas: conversationRows, respostas: answerRows, lacunas: gapRows, cobrancas: chargeRows }[kind];
  return toCsv(await build(db, businessId));
}

/** Tudo que é do negócio, em JSON. Fora: senhas, sessões, links de redefinição e tentativas de login. */
export async function buildBackup(db: AppDb, businessId: string, now: number) {
  const business = await db.select().from(businesses).where(eq(businesses.id, businessId)).get();
  const assistant = await db.select().from(assistants).where(eq(assistants.businessId, businessId)).get();
  const [answerList, gapList, contactList, templateList, chargeList] = await Promise.all([
    db.select().from(answers).where(eq(answers.businessId, businessId)).all(),
    db.select().from(gaps).where(eq(gaps.businessId, businessId)).all(),
    db.select().from(contacts).where(eq(contacts.businessId, businessId)).all(),
    db.select().from(templates).where(eq(templates.businessId, businessId)).all(),
    db.select().from(charges).where(eq(charges.businessId, businessId)).all(),
  ]);
  const conversationList = await db.select().from(conversations).where(and(eq(conversations.businessId, businessId), eq(conversations.isTest, false))).all();
  const messageList = await db.select().from(messages).where(eq(messages.businessId, businessId)).orderBy(asc(messages.createdAt)).all();
  const chargeIds = chargeList.map((c) => c.id);
  const paymentList = chargeIds.length ? await db.select().from(payments).where(inArray(payments.chargeId, chargeIds)).all() : [];
  return {
    versao: 1,
    geradoEm: iso(now),
    negocio: business ? { id: business.id, nome: business.name, cidade: business.city, telefone: business.phone, plano: business.planId, statusDoPlano: business.planStatus, criadoEm: iso(business.createdAt) } : null,
    assistente: assistant ?? null,
    respostas: answerList,
    lacunas: gapList,
    contatos: contactList,
    modelos: templateList,
    conversas: conversationList.map((c) => ({ ...c, mensagens: messageList.filter((m) => m.conversationId === c.id) })),
    cobrancas: chargeList.map((c) => ({ ...c, pagamentos: paymentList.filter((p) => p.chargeId === c.id) })),
    observacao: 'Conversas do simulador (Testar) não entram. Sem senhas, sessões nem tokens.',
  };
}
