import { z } from 'zod';
import { timingSafeEqual } from '../lib/crypto';
import { sentAtMs, type Delivery, type InboundMessage, type Recipient, type WhatsappProvider } from './types';

/**
 * WAHA (devlikeapro/waha). Entrada: webhook do evento `message` encaminhado pelo n8n com o
 * segredo compartilhado. Saída: o n8n chama `POST /api/sendText` do WAHA (o Worker não alcança
 * um WAHA em localhost). Formatos: https://waha.devlike.pro/docs/how-to/events/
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

async function viaN8n(
  env: { N8N_OUTBOUND_URL?: string; N8N_OUTBOUND_SECRET?: string },
  to: Recipient,
  text: string,
): Promise<Delivery> {
  if (!env.N8N_OUTBOUND_URL) return 'nao_configurado';
  try {
    const response = await fetch(env.N8N_OUTBOUND_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-sineta-secret': env.N8N_OUTBOUND_SECRET ?? '' },
      body: JSON.stringify({ chatId: wahaChatId(to), text }),
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok ? 'enviada' : 'falhou';
  } catch {
    return 'falhou';
  }
}

export const waha: WhatsappProvider = {
  id: 'waha',
  capabilities: { suportaTemplate: false, janela24h: false },
  isConfigured: ({ env }) => Boolean(env.N8N_OUTBOUND_URL && env.INBOUND_SECRET),
  verify: async (env, req) => {
    const secret = env.INBOUND_SECRET;
    return Boolean(secret) && timingSafeEqual(req.header('x-sineta-secret') ?? '', secret ?? '');
  },
  parseInbound: parseWahaMessage,
  sendText: ({ env }, to, text) => viaN8n(env, to, text),
};
