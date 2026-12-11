import { and, eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { contacts, conversations, messages, templates } from '../db/schema';
import type { Env, SessionUser } from '../env';
import { newId } from '../lib/crypto';
import type { Sent, TemplateSend } from '../providers/types';
import { isWindowOpen } from '../lib/time';
import { recordEvent } from './events';
import type { Delivery } from './outbound';
import { loadWhatsapp } from './whatsapp';

export type ActionError = 'nao_encontrada' | 'conversa_resolvida' | 'janela_fechada' | 'modelo_invalido' | 'modelo_nao_aprovado' | 'confirmacao_necessaria';

type Result<T extends object = object> = ({ ok: true } & T) | { ok: false; error: ActionError };

interface Ctx {
  db: AppDb;
  env: Env;
  user: SessionUser;
  now: number;
}

async function load(ctx: Ctx, id: string) {
  return ctx.db
    .select({ conv: conversations, contact: contacts })
    .from(conversations)
    .innerJoin(contacts, eq(contacts.id, conversations.contactId))
    .where(and(eq(conversations.id, id), eq(conversations.businessId, ctx.user.businessId)))
    .get();
}

/** Passa a conversa para a pessoa; se estava na fila da sineta, registra a espera até assumir. */
async function takeOver(ctx: Ctx, conv: typeof conversations.$inferSelect): Promise<void> {
  if (conv.status === 'comigo' && conv.assignee === ctx.user.name) return;
  await ctx.db
    .update(conversations)
    .set({ status: 'comigo', assignee: ctx.user.name })
    .where(eq(conversations.id, conv.id));
  if (conv.isTest) return;
  const waited = conv.status === 'sineta' && conv.sinetaAt ? ctx.now - conv.sinetaAt : 0;
  await recordEvent(ctx.db, { businessId: conv.businessId, type: 'assumed', conversationId: conv.id, actor: ctx.user.name, value: waited }, ctx.now);
}

export async function assume(ctx: Ctx, id: string): Promise<Result> {
  const row = await load(ctx, id);
  if (!row) return { ok: false, error: 'nao_encontrada' };
  if (row.conv.status === 'resolvida') return { ok: false, error: 'conversa_resolvida' };
  await takeOver(ctx, row.conv);
  return { ok: true };
}

export interface ReplyInput {
  text?: string;
  templateId?: string;
  attachment?: string;
}

/** Resposta humana. Fora da janela de 24h só modelo aprovado pode ir (regra aplicada aqui, no servidor). */
export async function reply(ctx: Ctx, id: string, input: ReplyInput): Promise<Result<{ delivery: Delivery }>> {
  const row = await load(ctx, id);
  if (!row) return { ok: false, error: 'nao_encontrada' };
  const { conv, contact } = row;
  if (conv.status === 'resolvida') return { ok: false, error: 'conversa_resolvida' };
  const windowOpen = conv.isTest || isWindowOpen(conv.lastInboundAt, ctx.now);
  const link = await loadWhatsapp(ctx.db, ctx.env, conv.businessId);
  let text = input.text?.trim() ?? '';
  let approved: TemplateSend | null = null;
  if (input.templateId) {
    const tpl = await ctx.db
      .select()
      .from(templates)
      .where(and(eq(templates.id, input.templateId), eq(templates.businessId, ctx.user.businessId)))
      .get();
    if (!tpl) return { ok: false, error: 'modelo_invalido' };
    const firstName = contact.name.split(' ')[0] ?? contact.name;
    text = tpl.body.replaceAll('{{nome}}', firstName);
    // Fora da janela, a Meta só aceita modelo aprovado (type template); o texto do modelo não vale.
    if (!windowOpen && link.provider.capabilities.suportaTemplate) {
      if (!tpl.metaName) return { ok: false, error: 'modelo_nao_aprovado' };
      approved = { name: tpl.metaName, language: tpl.metaLanguage, params: tpl.body.includes('{{nome}}') ? [firstName] : [] };
    }
  } else if (!windowOpen) {
    return { ok: false, error: 'janela_fechada' };
  }
  if (!text) return { ok: false, error: 'modelo_invalido' };
  await takeOver(ctx, conv);
  const to = { phone: contact.phone, waId: contact.waId };
  const sent: Sent = conv.isTest
    ? { delivery: 'enviada' }
    : approved && link.provider.sendTemplate
      ? await link.provider.sendTemplate(link.conn, to, approved)
      : await link.provider.sendText(link.conn, to, text);
  await ctx.db.insert(messages).values({
    id: newId(),
    conversationId: conv.id,
    businessId: conv.businessId,
    author: 'humano',
    authorName: ctx.user.name,
    text,
    attachment: input.attachment ?? null,
    delivery: sent.delivery,
    providerMessageId: sent.providerMessageId ?? null,
    createdAt: ctx.now,
  });
  await ctx.db.update(conversations).set({ lastMessageAt: ctx.now }).where(eq(conversations.id, conv.id));
  return { ok: true, delivery: sent.delivery };
}

/** Nota interna: só a equipe vê, não vai ao WhatsApp e não muda o estado da conversa. */
export async function addNote(ctx: Ctx, id: string, text: string): Promise<Result> {
  const row = await load(ctx, id);
  if (!row) return { ok: false, error: 'nao_encontrada' };
  await ctx.db.insert(messages).values({
    id: newId(),
    conversationId: id,
    businessId: ctx.user.businessId,
    author: 'nota',
    authorName: ctx.user.name,
    text,
    createdAt: ctx.now,
  });
  return { ok: true };
}

export async function resolve(ctx: Ctx, id: string, confirmed: boolean): Promise<Result> {
  if (!confirmed) return { ok: false, error: 'confirmacao_necessaria' };
  const row = await load(ctx, id);
  if (!row) return { ok: false, error: 'nao_encontrada' };
  const { conv } = row;
  if (conv.status === 'resolvida') return { ok: true };
  await ctx.db
    .update(conversations)
    .set({ status: 'resolvida', resolvedAt: ctx.now, assignee: conv.assignee || ctx.user.name })
    .where(eq(conversations.id, id));
  if (!conv.isTest) {
    await recordEvent(ctx.db, { businessId: conv.businessId, type: 'human_resolved', conversationId: id, actor: conv.assignee || ctx.user.name }, ctx.now);
  }
  return { ok: true };
}

export async function returnToBot(ctx: Ctx, id: string): Promise<Result> {
  const row = await load(ctx, id);
  if (!row) return { ok: false, error: 'nao_encontrada' };
  if (row.conv.status === 'resolvida') return { ok: false, error: 'conversa_resolvida' };
  await ctx.db
    .update(conversations)
    .set({ status: 'bot', assignee: '', sinetaAt: null, sinetaReason: '' })
    .where(eq(conversations.id, id));
  if (!row.conv.isTest) {
    await recordEvent(ctx.db, { businessId: row.conv.businessId, type: 'returned_to_bot', conversationId: id, actor: ctx.user.name }, ctx.now);
  }
  return { ok: true };
}

export async function reopen(ctx: Ctx, id: string): Promise<Result> {
  const row = await load(ctx, id);
  if (!row) return { ok: false, error: 'nao_encontrada' };
  if (row.conv.status !== 'resolvida') return { ok: true };
  await ctx.db
    .update(conversations)
    .set({ status: 'comigo', assignee: ctx.user.name, resolvedAt: null })
    .where(eq(conversations.id, id));
  return { ok: true };
}
