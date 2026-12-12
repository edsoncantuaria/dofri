import { normalizePhone } from '../lib/text';
import type { Delivery } from '../providers/types';
import type { WhatsappLink } from './whatsapp';

export type { Delivery } from '../providers/types';

/** Resumo da sineta para o WhatsApp da equipe (só quando o número foi configurado). */
export async function notifyTeam(
  link: WhatsappLink,
  assistant: { name: string; notifyNumber: string },
  info: { reason: string; question: string },
): Promise<Delivery> {
  if (!assistant.notifyNumber) return 'nao_configurado';
  const text = `${assistant.name} está chamando você: ${info.reason}.\nCliente: “${info.question}”\nAbra o painel do Bazex para assumir a conversa.`;
  const sent = await link.provider.sendText(link.conn, { phone: normalizePhone(assistant.notifyNumber), waId: '' }, text);
  return sent.delivery;
}
