import { and, asc, desc, eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { contacts, conversations, messages } from '../db/schema';
import { createAi } from '../engine/ai';
import { decide, type Decision } from '../engine/decide';
import type { Env } from '../env';
import { newId } from '../lib/crypto';
import { normalize, normalizePhone } from '../lib/text';
import { activeAnswers } from './answers';
import { loadAssistant } from './assistant';
import { answerTitleMap } from './conv-query';
import { recordEvent } from './events';
import { recordGap } from './gaps';
import { notifyTeam } from './outbound';
import { loadWhatsapp } from './whatsapp';
import { buildSummary } from './summary';

export interface InboundInput {
  phone: string;
  name?: string;
  pet?: string;
  text: string;
  externalId?: string;
  /** Endereço de resposta do provedor (chatId do WAHA, BSUID da Meta). */
  waId?: string;
  /** Hora de envio informada pelo provedor (ms). */
  sentAt?: number;
}

export interface InboundResult {
  conversationId: string;
  duplicate: boolean;
  /** Texto que o chamador deve enviar ao cliente; `null` quando a conversa está com uma pessoa. */
  reply: string | null;
  /** Mensagem do bot gravada, para o chamador registrar se a entrega deu certo. */
  replyMessageId?: string;
  status: string;
  sineta: boolean;
  reason: string;
  sourceAnswerId: string | null;
  sourceTitle: string | null;
}

interface Ctx {
  db: AppDb;
  env: Env;
  businessId: string;
  now: number;
  isTest: boolean;
  /** `phone` já vem normalizado do provedor (inclusive IDs que não são telefone): não reescrever. */
  exactPhone?: boolean;
}

async function upsertContact(ctx: Ctx, input: InboundInput): Promise<typeof contacts.$inferSelect> {
  const phone = ctx.exactPhone ? input.phone : normalizePhone(input.phone);
  const found = await ctx.db
    .select()
    .from(contacts)
    .where(and(eq(contacts.businessId, ctx.businessId), eq(contacts.phone, phone)))
    .get();
  if (found) {
    if (input.waId && found.waId !== input.waId) {
      await ctx.db.update(contacts).set({ waId: input.waId }).where(eq(contacts.id, found.id));
      return { ...found, waId: input.waId };
    }
    return found;
  }
  const hidden = input.waId?.endsWith('@lid') || !/^\d+$/.test(phone);
  const name = input.name || (hidden ? 'Contato sem número' : `+${phone}`);
  const row = {
    id: newId(),
    businessId: ctx.businessId,
    name,
    phone,
    waId: input.waId ?? '',
    pet: input.pet ?? '',
    search: normalize(`${name} ${input.pet ?? ''}`),
    createdAt: ctx.now,
  };
  await ctx.db.insert(contacts).values(row);
  return row;
}

async function openConversation(ctx: Ctx, contactId: string) {
  const found = await ctx.db
    .select()
    .from(conversations)
    .where(and(eq(conversations.contactId, contactId), eq(conversations.isTest, ctx.isTest)))
    .orderBy(desc(conversations.createdAt))
    .get();
  if (found && found.status !== 'resolvida') return found;
  const row = {
    id: newId(),
    businessId: ctx.businessId,
    contactId,
    status: 'bot',
    assignee: '',
    sinetaReason: '',
    summaryJson: null,
    isTest: ctx.isTest,
    sinetaAt: null,
    lastInboundAt: null,
    lastMessageAt: ctx.now,
    createdAt: ctx.now,
    resolvedAt: null,
  };
  await ctx.db.insert(conversations).values(row);
  if (!ctx.isTest) await recordEvent(ctx.db, { businessId: ctx.businessId, type: 'conv_started', conversationId: row.id }, ctx.now);
  return row;
}

async function applySineta(
  ctx: Ctx,
  conv: { id: string },
  decision: Extract<Decision, { kind: 'sineta' }>,
  botName: string,
): Promise<void> {
  const rows = await ctx.db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, conv.id))
    .orderBy(asc(messages.createdAt))
    .all();
  const titles = await answerTitleMap(ctx.db, ctx.businessId);
  const turns = rows.map((m) => ({
    author: m.author,
    text: m.text,
    sourceTitle: m.sourceAnswerId ? titles.get(m.sourceAnswerId) : null,
  }));
  const summary = buildSummary(turns, botName, decision.trigger);
  await ctx.db
    .update(conversations)
    .set({ status: 'sineta', sinetaAt: ctx.now, sinetaReason: decision.reason, summaryJson: JSON.stringify(summary), assignee: '' })
    .where(eq(conversations.id, conv.id));
  if (!ctx.isTest) await recordEvent(ctx.db, { businessId: ctx.businessId, type: 'sineta_rang', conversationId: conv.id }, ctx.now);
}

/** Motor único: usado pelas rotas de entrada do WhatsApp (WAHA e Meta) e pelo chat de teste. */
export async function ingest(ctx: Ctx, input: InboundInput): Promise<InboundResult> {
  const { db, businessId, now } = ctx;
  if (input.externalId) {
    const dup = await db
      .select({ conversationId: messages.conversationId })
      .from(messages)
      .where(and(eq(messages.businessId, businessId), eq(messages.externalId, input.externalId)))
      .get();
    if (dup) {
      return { conversationId: dup.conversationId, duplicate: true, reply: null, status: 'bot', sineta: false, reason: '', sourceAnswerId: null, sourceTitle: null };
    }
  }
  const contact = await upsertContact(ctx, input);
  const conv = await openConversation(ctx, contact.id);
  const inboundId = newId();
  await db.insert(messages).values({
    id: inboundId,
    conversationId: conv.id,
    businessId,
    author: 'cliente',
    authorName: contact.name,
    text: input.text,
    externalId: input.externalId ?? null,
    createdAt: now,
  });
  // Webhook reentregue com atraso não pode reabrir a janela de 24h (nem hora no futuro estendê-la).
  const lastInboundAt = Math.max(conv.lastInboundAt ?? 0, Math.min(input.sentAt ?? now, now));
  await db.update(conversations).set({ lastInboundAt, lastMessageAt: now }).where(eq(conversations.id, conv.id));

  const result = { conversationId: conv.id, duplicate: false, sineta: false, reason: '', sourceAnswerId: null, sourceTitle: null };
  if (conv.status === 'sineta' || conv.status === 'comigo') {
    return { ...result, reply: null, status: conv.status };
  }

  const assistant = await loadAssistant(db, businessId);
  const answers = await activeAnswers(db, businessId);
  const decision = await decide({ text: input.text, assistant, answers, now, ai: createAi(ctx.env) });
  const botMessage = {
    id: newId(),
    conversationId: conv.id,
    businessId,
    author: 'bot',
    authorName: assistant.name,
    text: decision.text,
    confidence: decision.kind === 'sineta' ? 'duvida' : 'certeza',
    createdAt: now + 1,
  };
  if (decision.kind === 'answer') {
    await db.insert(messages).values({ ...botMessage, sourceAnswerId: decision.answerId });
    if (!ctx.isTest) await recordEvent(db, { businessId, type: 'answer_used', conversationId: conv.id, refId: decision.answerId }, now);
    await db.update(conversations).set({ lastMessageAt: now + 1 }).where(eq(conversations.id, conv.id));
    return { ...result, reply: decision.text, replyMessageId: botMessage.id, status: 'bot', sourceAnswerId: decision.answerId, sourceTitle: (await answerTitleMap(db, businessId)).get(decision.answerId) ?? null };
  }
  if (decision.kind === 'greeting') {
    await db.insert(messages).values(botMessage);
    await db.update(conversations).set({ lastMessageAt: now + 1 }).where(eq(conversations.id, conv.id));
    return { ...result, reply: decision.text, replyMessageId: botMessage.id, status: 'bot' };
  }
  await db.insert(messages).values({ ...botMessage, rangSineta: true });
  await db.update(conversations).set({ lastMessageAt: now + 1 }).where(eq(conversations.id, conv.id));
  await applySineta(ctx, conv, decision, assistant.name);
  if (!ctx.isTest) {
    await notifyTeam(await loadWhatsapp(db, ctx.env, businessId), assistant, { reason: decision.reason, question: input.text });
  }
  if (decision.trigger === 'sem_resposta') {
    await recordGap(db, { businessId, conversationId: conv.id, messageId: inboundId, question: input.text }, now);
  }
  return { ...result, reply: decision.text, replyMessageId: botMessage.id, status: 'sineta', sineta: true, reason: decision.reason };
}
