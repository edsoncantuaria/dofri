import type { contacts, conversations, messages } from '../db/schema';
import { formatPhone } from '../lib/text';
import { MINUTE, formatClock, formatDay, isWindowOpen, localParts, windowLabel } from '../lib/time';

type ConversationRow = typeof conversations.$inferSelect;
type ContactRow = typeof contacts.$inferSelect;
type MessageRow = typeof messages.$inferSelect;

export interface TeamSummary {
  oQueQuer: string;
  jaRespondido: string;
  sugestao: string;
}

export interface MessageView {
  id: string;
  autor: string;
  responsavel: string;
  hora: string;
  dia: string;
  diaChave: string;
  texto: string;
  fonteId: string | null;
  fonteTitulo: string | null;
  confianca: string | null;
  tocouSineta: boolean;
  anexo: string | null;
  entrega: string;
}

export interface ConversationListItem {
  id: string;
  cliente: string;
  telefone: string;
  pet: string;
  status: string;
  atendente: string;
  esperaMin: number;
  ultimaMsgHora: string;
  previa: string;
  motivoSineta: string;
  janelaAberta: boolean;
  teste: boolean;
}

export interface ConversationDetail extends ConversationListItem {
  janela24h: string;
  resumoEquipe: TeamSummary | null;
  mensagens: MessageView[];
}

export function messageView(row: MessageRow, answerTitles: Map<string, string>): MessageView {
  return {
    id: row.id,
    autor: row.author,
    responsavel: row.authorName,
    hora: formatClock(row.createdAt),
    dia: formatDay(row.createdAt),
    diaChave: localParts(row.createdAt).dateKey,
    texto: row.text,
    fonteId: row.sourceAnswerId,
    fonteTitulo: row.sourceAnswerId ? (answerTitles.get(row.sourceAnswerId) ?? null) : null,
    confianca: row.confidence,
    tocouSineta: row.rangSineta,
    anexo: row.attachment,
    entrega: row.delivery,
  };
}

/** Última pergunta do cliente (a que tem "?"), ou a última fala. */
export function customerPreview(texts: string[]): string {
  const asked = [...texts].reverse().find((t) => t.includes('?'));
  return asked ?? texts[texts.length - 1] ?? '';
}

/** Quem chega por ID oculto (`@lid` do WAHA, BSUID da Meta) não tem telefone para mostrar. */
function contactPhone({ phone, waId }: ContactRow): string {
  return waId.endsWith('@lid') || !/^\d+$/.test(phone) ? 'Número oculto' : formatPhone(phone);
}

export function listItem(
  conv: ConversationRow,
  contact: ContactRow,
  customerTexts: string[],
  now: number,
): ConversationListItem {
  return {
    id: conv.id,
    cliente: contact.name,
    telefone: contactPhone(contact),
    pet: contact.pet,
    status: conv.status,
    atendente: conv.assignee,
    esperaMin: conv.status === 'sineta' && conv.sinetaAt ? Math.floor((now - conv.sinetaAt) / MINUTE) : 0,
    ultimaMsgHora: formatClock(conv.lastMessageAt),
    previa: customerPreview(customerTexts),
    motivoSineta: conv.sinetaReason,
    janelaAberta: conv.isTest || isWindowOpen(conv.lastInboundAt, now),
    teste: conv.isTest,
  };
}

export function detailView(
  item: ConversationListItem,
  conv: ConversationRow,
  rows: MessageRow[],
  answerTitles: Map<string, string>,
  now: number,
): ConversationDetail {
  return {
    ...item,
    janela24h: conv.isTest ? 'Conversa de teste' : windowLabel(conv.lastInboundAt, now),
    resumoEquipe: conv.summaryJson ? (JSON.parse(conv.summaryJson) as TeamSummary) : null,
    mensagens: rows.map((r) => messageView(r, answerTitles)),
  };
}
