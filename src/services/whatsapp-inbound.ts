import { eq } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { businesses, messages } from '../db/schema';
import type { Env } from '../env';
import type { InboundMessage } from '../providers/types';
import { ingest, type InboundResult } from './inbound';
import { loadWhatsapp } from './whatsapp';

/**
 * Entrega uma mensagem de provedor ao motor (telefone/ID já normalizado), marca a conexão como
 * ativa, envia a resposta pelo mesmo provedor e grava o resultado do envio.
 */
export async function receiveMessage(
  db: AppDb,
  env: Env,
  businessId: string,
  message: InboundMessage,
  now: number,
): Promise<InboundResult> {
  const result = await ingest(
    { db, env, businessId, now, isTest: false, exactPhone: true },
    { phone: message.phone, waId: message.waId, name: message.name || undefined, text: message.text, externalId: message.externalId, sentAt: message.sentAt },
  );
  await db.update(businesses).set({ whatsappStatus: 'conectado' }).where(eq(businesses.id, businessId));
  if (result.reply && result.replyMessageId) {
    const link = await loadWhatsapp(db, env, businessId);
    const sent = await link.provider.sendText(link.conn, { phone: message.phone, waId: message.waId }, result.reply);
    await db
      .update(messages)
      .set({ delivery: sent.delivery, providerMessageId: sent.providerMessageId ?? null })
      .where(eq(messages.id, result.replyMessageId));
  }
  return result;
}
