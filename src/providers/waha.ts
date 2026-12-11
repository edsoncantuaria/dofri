import { z } from 'zod';
import { hmacSha512Hex, timingSafeEqual } from '../lib/crypto';
import { sentAtMs, type DeliveryState, type DeliveryUpdate, type InboundMessage, type Recipient, type Sent, type WhatsappProvider } from './types';

/**
 * WAHA (devlikeapro/waha). Entrada: o WAHA chama o Worker com os eventos `message` e
 * `message.ack`, assinados por HMAC. Saída: o n8n chama `POST /api/sendText` do WAHA (o Worker
 * não alcança um WAHA numa rede privada). Formatos: https://waha.devlike.pro/docs/how-to/events/
 * O nome de quem enviou não faz parte do contrato do evento; `_data` depende do engine, então
 * `pushName`/`notifyName` são lidos só quando vierem (sem eles o contato fica com o número).
 */
const messageEvent = z.object({
  event: z.literal('message'),
  payload: z.object({
    id: z.string().min(1),
    timestamp: z.number().optional(),
    from: z.string(),
    fromMe: z.boolean().optional(),
    body: z.string().nullish(),
    hasMedia: z.boolean().optional(),
    _data: z.object({ pushName: z.string().optional(), notifyName: z.string().optional() }).passthrough().optional(),
  }),
});

/** chatId de conversa direta: `@c.us` (telefone) ou `@lid` (ID oculto). Grupos, status e canais ficam de fora. */
const DIRECT_CHAT = /^(\d+)@(c\.us|lid)$/;

export function parseWahaMessage(payload: unknown): InboundMessage[] {
  const parsed = messageEvent.safeParse(payload);
  if (!parsed.success) return [];
  const { id, from, fromMe, body, timestamp, _data } = parsed.data.payload;
  const chat = DIRECT_CHAT.exec(from);
  const text = body?.trim() ?? '';
  if (fromMe || !chat?.[1] || !text) return [];
  return [{ phone: chat[1], waId: from, name: _data?.pushName ?? _data?.notifyName ?? '', text, externalId: id, sentAt: sentAtMs(timestamp) }];
}

/** `chatId` para o `/api/sendText`: o endereço guardado, ou o telefone em formato `@c.us`. */
export const wahaChatId = (to: Recipient): string => to.waId || `${to.phone}@c.us`;

/** `true_5521…@c.us_3EB0…` e o id solto apontam para a mesma mensagem: fica a última parte. */
const messageKey = (id: string): string => id.split('_')[2] ?? id;

/** O formato da resposta do `sendText` muda com o engine: string, `id._serialized` (WEBJS) ou `key.id` (NOWEB). */
const sentMessage = z.object({
  id: z.union([z.string(), z.object({ _serialized: z.string() })]).optional(),
  key: z.object({ id: z.string() }).optional(),
});

export function wahaMessageId(response: unknown): string | undefined {
  const parsed = sentMessage.safeParse(response);
  if (!parsed.success) return undefined;
  const { id, key } = parsed.data;
  const raw = key?.id ?? (typeof id === 'string' ? id : id?._serialized);
  return raw ? messageKey(raw) : undefined;
}

const ackEvent = z.object({
  event: z.literal('message.ack'),
  payload: z.object({ id: z.string().min(1), ack: z.number() }),
});

const ACK_STATES: Record<number, DeliveryState> = { [-1]: 'falhou', 1: 'enviada', 2: 'entregue', 3: 'lida', 4: 'lida' };

export function parseWahaAck(payload: unknown): DeliveryUpdate[] {
  const parsed = ackEvent.safeParse(payload);
  if (!parsed.success) return [];
  const state = ACK_STATES[parsed.data.payload.ack];
  return state ? [{ providerMessageId: messageKey(parsed.data.payload.id), state }] : [];
}

/** `X-Webhook-Hmac`: HMAC-SHA512 (hex) do corpo cru com a chave do webhook, em tempo constante. */
export async function verifyWahaSignature(key: string, rawBody: string, header: string | undefined): Promise<boolean> {
  if (!key || !header) return false;
  return timingSafeEqual(header.toLowerCase(), await hmacSha512Hex(key, rawBody));
}

async function viaN8n(
  env: { N8N_OUTBOUND_URL?: string; N8N_OUTBOUND_SECRET?: string },
  to: Recipient,
  text: string,
): Promise<Sent> {
  if (!env.N8N_OUTBOUND_URL) return { delivery: 'nao_configurado' };
  try {
    const response = await fetch(env.N8N_OUTBOUND_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-sineta-secret': env.N8N_OUTBOUND_SECRET ?? '' },
      body: JSON.stringify({ chatId: wahaChatId(to), text }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return { delivery: 'falhou' };
    const data = (await response.json().catch(() => null)) as { waha?: unknown } | null;
    return { delivery: 'enviada', providerMessageId: wahaMessageId(data?.waha) };
  } catch {
    return { delivery: 'falhou' };
  }
}

export const waha: WhatsappProvider = {
  id: 'waha',
  capabilities: { suportaTemplate: false, janela24h: false },
  isConfigured: ({ env }) => Boolean(env.N8N_OUTBOUND_URL && env.WAHA_WEBHOOK_HMAC_KEY),
  verify: (env, req) => verifyWahaSignature(env.WAHA_WEBHOOK_HMAC_KEY ?? '', req.body, req.header('x-webhook-hmac')),
  parseInbound: parseWahaMessage,
  parseDeliveries: parseWahaAck,
  sendText: ({ env }, to, text) => viaN8n(env, to, text),
};
