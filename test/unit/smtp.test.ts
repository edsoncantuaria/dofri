import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../src/env';
import { mailTransport, sendMail } from '../../src/mail';
import { buildMessage, mailAddress } from '../../src/mail/message';
import { sendSmtp } from '../../src/mail/smtp';
import { mailBody, startSmtp, type FakeSmtp } from '../helpers/smtp-server';

let server: FakeSmtp | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
  vi.restoreAllMocks();
});

const mail = { to: 'dona@exemplo.test', subject: 'Redefinir sua senha', text: 'Olá!\n.linha com ponto' };
const config = (port: number) => ({ host: '127.0.0.1', port, user: 'u@exemplo.test', pass: 'segredo', from: 'Sineta <avisos@exemplo.test>' });

describe('escolha do transporte', () => {
  const env = (vars: Partial<Env>) => vars as Env;

  it('SMTP tem prioridade; sem SMTP vale o n8n; sem nenhum, nada', () => {
    expect(mailTransport(env({ SMTP_HOST: 'h', SMTP_FROM: 'a@b.c', N8N_EMAIL_URL: 'http://n' }))).toBe('smtp');
    expect(mailTransport(env({ N8N_EMAIL_URL: 'http://n' }))).toBe('n8n');
    expect(mailTransport(env({ SMTP_HOST: 'h', N8N_EMAIL_URL: 'http://n' }))).toBeNull();
    expect(mailTransport(env({}))).toBeNull();
  });

  it('sem transporte devolve falso e avisa quem opera', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(await sendMail(env({}), mail)).toBe(false);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('SMTP_HOST'));
  });
});

describe('cliente SMTP', () => {
  it('autentica e entrega a mensagem em UTF-8', async () => {
    server = await startSmtp();
    await sendSmtp(config(server.port), mail);
    const [got] = server.mails;
    expect(got).toMatchObject({ auth: '\0u@exemplo.test\0segredo', from: '<avisos@exemplo.test>', to: '<dona@exemplo.test>' });
    expect(got?.data).toContain('From: Sineta <avisos@exemplo.test>');
    expect(mailBody(got?.data ?? '')).toBe(mail.text);
  });

  it('recusa do servidor vira erro sem vazar a senha', async () => {
    server = await startSmtp('AUTH');
    await expect(sendSmtp(config(server.port), mail)).rejects.toThrow(/autenticação recusado \(535\)$/);
    expect(server.mails).toHaveLength(0);
  });

  /** Socket roteirizado: cada comando recebe a próxima resposta. */
  const scripted = (replies: string[]) => {
    const sent: string[] = [];
    let push: (line: string) => void = () => undefined;
    const socket = () => ({
      readable: new ReadableStream<Uint8Array>({
        start(controller) {
          push = (line) => controller.enqueue(new TextEncoder().encode(`${line}\r\n`));
        },
      }),
      writable: new WritableStream<Uint8Array>({
        write(chunk) {
          sent.push(new TextDecoder().decode(chunk).trim().split(' ')[0] ?? '');
          const next = replies.shift();
          if (next) push(next);
        },
      }),
      close: async () => undefined,
    });
    const upgraded = vi.fn();
    const connect = (() => {
      const plain = socket();
      push(replies.shift() ?? '');
      return {
        ...plain,
        startTls: () => {
          upgraded();
          return { ...socket(), startTls: () => undefined };
        },
      };
    }) as unknown as Parameters<typeof sendSmtp>[2];
    return { connect, sent, upgraded };
  };

  it('com STARTTLS anunciado, só autentica depois de subir o TLS', async () => {
    const s = scripted(['220 oi', '250-x\r\n250 STARTTLS', '220 vai', '250 AUTH PLAIN', '235 ok', '250 ok', '250 ok', '354 ok', '250 ok']);
    await sendSmtp({ ...config(587), host: 'smtp.exemplo.test' }, mail, s.connect);
    expect(s.upgraded).toHaveBeenCalledOnce();
    expect(s.sent.slice(0, 4)).toEqual(['EHLO', 'STARTTLS', 'EHLO', 'AUTH']);
  });

  it('servidor remoto sem STARTTLS não recebe a senha', async () => {
    const s = scripted(['220 oi', '250 AUTH PLAIN']);
    await expect(sendSmtp({ ...config(587), host: 'smtp.exemplo.test' }, mail, s.connect)).rejects.toThrow('STARTTLS');
    expect(s.sent).toEqual(['EHLO']);
  });
});

describe('mensagem', () => {
  it('não aceita quebra de linha em endereço nem em assunto', () => {
    expect(() => mailAddress('a@b.c\r\nRCPT TO:<x@y.z>')).toThrow();
    expect(buildMessage('a@b.c', { ...mail, subject: 'oi\r\nBcc: x@y.z' }, new Date(0))).not.toContain('\r\nBcc:');
  });
});
