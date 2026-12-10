import type { Env } from '../env';
import { normalizePhone } from '../lib/text';
import type { Delivery } from '../providers/types';
import type { WhatsappLink } from './whatsapp';

export type { Delivery } from '../providers/types';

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
  link: WhatsappLink,
  assistant: { name: string; notifyNumber: string },
  info: { reason: string; question: string },
): Promise<Delivery> {
  if (!assistant.notifyNumber) return 'nao_configurado';
  const text = `${assistant.name} tocou a sineta: ${info.reason}.\nCliente: “${info.question}”\nAbra o painel da Sineta para assumir a conversa.`;
  return link.provider.sendText(link.conn, { phone: normalizePhone(assistant.notifyNumber), waId: '' }, text);
}
