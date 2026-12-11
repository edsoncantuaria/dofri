import { z } from 'zod';
import type { Env } from '../env';
import { hmacSha256Hex, timingSafeEqual } from '../lib/crypto';
import { sentAtMs, type Connection, type DeliveryState, type DeliveryUpdate, type InboundMessage, type Recipient, type Sent, type TemplateSend, type WhatsappProvider } from './types';

/**
 * WhatsApp Cloud API oficial da Meta. Formatos:
 * https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components
 * https://developers.facebook.com/docs/whatsapp/cloud-api/messages/text-messages
 */
const DEFAULT_BASE = 'https://graph.facebook.com';

const webhook = z.object({
  object: z.literal('whatsapp_business_account'),
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          field: z.string(),
          value: z.object({
            metadata: z.object({ phone_number_id: z.string() }),
            contacts: z
              .array(z.object({ wa_id: z.string().optional(), user_id: z.string().optional(), profile: z.object({ name: z.string().optional() }).optional() }))
              .optional(),
            messages: z
              .array(
                z.object({
                  id: z.string(),
                  timestamp: z.string().optional(),
                  from: z.string().optional(),
                  from_user_id: z.string().optional(),
                  type: z.string(),
                  text: z.object({ body: z.string() }).optional(),
                }),
              )
              .optional(),
            statuses: z.array(z.object({ id: z.string(), status: z.string() })).optional(),
          }),
        }),
      ),
    }),
  ),
});

/** Só `messages[]` de texto; outros tipos são ignorados (`statuses[]` é lido por `parseMetaStatuses`). */
export function parseMetaWebhook(payload: unknown): InboundMessage[] {
  const parsed = webhook.safeParse(payload);
  if (!parsed.success) return [];
  const out: InboundMessage[] = [];
  for (const entry of parsed.data.entry) {
    for (const change of entry.changes) {
      if (change.field !== 'messages') continue;
      const { metadata, contacts = [], messages = [] } = change.value;
      for (const m of messages) {
        const text = m.type === 'text' ? m.text?.body.trim() : '';
        // Usuários com nome de usuário podem vir sem telefone: a identidade passa a ser o BSUID.
        const identity = m.from ?? m.from_user_id;
        if (!text || !identity) continue;
        const contact = contacts.find((c) => c.wa_id === m.from || c.user_id === m.from_user_id);
        out.push({
          phone: identity,
          waId: m.from ? '' : (m.from_user_id ?? ''),
          name: contact?.profile?.name ?? '',
          text,
          externalId: m.id,
          sentAt: sentAtMs(m.timestamp),
          phoneNumberId: metadata.phone_number_id,
        });
      }
    }
  }
  return out;
}

const STATES: Record<string, DeliveryState> = { sent: 'enviada', delivered: 'entregue', read: 'lida', failed: 'falhou' };

/** `statuses[]`: enviada, entregue, lida ou falhou, pelo id (`wamid`) devolvido no envio. */
export function parseMetaStatuses(payload: unknown): DeliveryUpdate[] {
  const parsed = webhook.safeParse(payload);
  if (!parsed.success) return [];
  return parsed.data.entry.flatMap((entry) =>
    entry.changes.flatMap(({ value }) =>
      (value.statuses ?? []).flatMap((s) => {
        const state = STATES[s.status];
        return state ? [{ providerMessageId: s.id, state, phoneNumberId: value.metadata.phone_number_id }] : [];
      }),
    ),
  );
}

/** Assinatura `X-Hub-Signature-256: sha256=<HMAC-SHA256 do corpo cru com o app secret>`, em tempo constante. */
export async function verifyMetaSignature(appSecret: string, rawBody: string, header: string | undefined): Promise<boolean> {
  if (!appSecret || !header?.startsWith('sha256=')) return false;
  return timingSafeEqual(header.slice('sha256='.length), await hmacSha256Hex(appSecret, rawBody));
}

/** GET de verificação: `hub.mode=subscribe` + `hub.verify_token` certo → devolve `hub.challenge`. */
export function answerMetaChallenge(env: Env, query: (name: string) => string | undefined): string | null {
  const token = env.META_VERIFY_TOKEN;
  const challenge = query('hub.challenge');
  if (!token || query('hub.mode') !== 'subscribe' || !challenge) return null;
  return timingSafeEqual(query('hub.verify_token') ?? '', token) ? challenge : null;
}

const isPhone = (value: string): boolean => /^\d+$/.test(value);

/** `to` com o telefone; sem telefone (usuário só com BSUID) vai em `recipient`. */
function target(to: Recipient): { to: string } | { recipient: string } {
  return isPhone(to.phone) ? { to: to.phone } : { recipient: to.waId || to.phone };
}

async function postMessage(conn: Connection, message: Record<string, unknown>): Promise<Sent> {
  const { env, phoneNumberId } = conn;
  if (!env.META_ACCESS_TOKEN || !phoneNumberId) return { delivery: 'nao_configurado' };
  const base = env.META_API_BASE || DEFAULT_BASE;
  try {
    const response = await fetch(`${base}/${env.META_GRAPH_VERSION || 'v27.0'}/${phoneNumberId}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.META_ACCESS_TOKEN}` },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...message }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return { delivery: 'falhou' };
    const data = (await response.json().catch(() => null)) as { messages?: { id?: string }[] } | null;
    return { delivery: 'enviada', providerMessageId: data?.messages?.[0]?.id };
  } catch {
    return { delivery: 'falhou' };
  }
}

export const meta: WhatsappProvider = {
  id: 'meta',
  capabilities: { suportaTemplate: true, janela24h: true },
  isConfigured: ({ env, phoneNumberId }) =>
    Boolean(env.META_ACCESS_TOKEN && env.META_APP_SECRET && env.META_VERIFY_TOKEN && phoneNumberId),
  verify: (env, req) => verifyMetaSignature(env.META_APP_SECRET ?? '', req.body, req.header('x-hub-signature-256')),
  parseInbound: parseMetaWebhook,
  parseDeliveries: parseMetaStatuses,
  sendText: (conn, to, text) => postMessage(conn, { ...target(to), type: 'text', text: { preview_url: false, body: text } }),
  sendTemplate: (conn, to, template: TemplateSend) =>
    postMessage(conn, {
      ...target(to),
      type: 'template',
      template: {
        name: template.name,
        language: { code: template.language },
        ...(template.params.length
          ? { components: [{ type: 'body', parameters: template.params.map((text) => ({ type: 'text', text })) }] }
          : {}),
      },
    }),
};
