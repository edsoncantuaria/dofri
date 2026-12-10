import type { Env } from '../env';

export type Delivery = 'enviada' | 'falhou' | 'nao_configurado';

interface OutboundPayload {
  conversationId: string;
  to: string;
  text: string;
}

/** Entrega a resposta humana do painel ao gateway de WhatsApp via webhook do n8n. */
export async function sendWhatsapp(env: Env, payload: OutboundPayload): Promise<Delivery> {
  if (!env.N8N_OUTBOUND_URL) return 'nao_configurado';
  try {
    const response = await fetch(env.N8N_OUTBOUND_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-sineta-secret': env.N8N_OUTBOUND_SECRET ?? '' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok ? 'enviada' : 'falhou';
  } catch {
    return 'falhou';
  }
}

/** Pede ao n8n o envio de e-mail (nó SMTP). `false` quando não está configurado ou falha. */
export async function sendEmailViaN8n(
  env: Env,
  payload: { to: string; subject: string; text: string },
): Promise<boolean> {
  if (!env.N8N_EMAIL_URL) return false;
  try {
    const response = await fetch(env.N8N_EMAIL_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-sineta-secret': env.N8N_OUTBOUND_SECRET ?? '' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Resumo da sineta para o WhatsApp da equipe (só quando o número foi configurado). */
export async function notifyTeam(
  env: Env,
  assistant: { name: string; notifyNumber: string },
  info: { conversationId: string; reason: string; question: string },
): Promise<Delivery> {
  if (!assistant.notifyNumber) return 'nao_configurado';
  const text = `${assistant.name} tocou a sineta: ${info.reason}.\nCliente: “${info.question}”\nAbra o painel da Sineta para assumir a conversa.`;
  return sendWhatsapp(env, { conversationId: info.conversationId, to: assistant.notifyNumber, text });
}
