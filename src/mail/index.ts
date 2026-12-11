import type { Env } from '../env';
import type { Mail } from './message';
import { sendSmtp } from './smtp';

export type { Mail } from './message';
export type MailTransport = 'smtp' | 'n8n';

/** SMTP quando `SMTP_HOST` existe (exige `SMTP_FROM`); senão o fluxo do n8n; senão nenhum. */
export function mailTransport(env: Env): MailTransport | null {
  if (env.SMTP_HOST) return env.SMTP_FROM ? 'smtp' : null;
  return env.N8N_EMAIL_URL ? 'n8n' : null;
}

async function sendViaN8n(env: Env, url: string, mail: Mail): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-sineta-secret': env.N8N_OUTBOUND_SECRET ?? '' },
    body: JSON.stringify(mail),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`n8n respondeu ${response.status}`);
}

/** `false` quando não há transporte ou o envio falhou; o motivo vai para o log do Worker, sem o corpo. */
export async function sendMail(env: Env, mail: Mail): Promise<boolean> {
  const transport = mailTransport(env);
  if (!transport) {
    console.error('e-mail não configurado: defina SMTP_HOST e SMTP_FROM, ou N8N_EMAIL_URL');
    return false;
  }
  try {
    if (transport === 'smtp') {
      const config = {
        host: env.SMTP_HOST ?? '',
        port: Number(env.SMTP_PORT || 587),
        user: env.SMTP_USER ?? '',
        pass: env.SMTP_PASS ?? '',
        from: env.SMTP_FROM ?? '',
      };
      await sendSmtp(config, mail);
    } else {
      await sendViaN8n(env, env.N8N_EMAIL_URL ?? '', mail);
    }
    return true;
  } catch (error) {
    console.error(`falha ao enviar e-mail por ${transport}:`, error instanceof Error ? error.message : error);
    return false;
  }
}
