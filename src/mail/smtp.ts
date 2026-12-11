import { connect as workerConnect } from 'cloudflare:sockets';
import { buildMessage, mailAddress, type Mail } from './message';

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

const TIMEOUT_MS = 15_000;
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1']);

interface Reply {
  code: number;
  lines: string[];
}

/** Conversa linha a linha sobre um socket; `release` devolve as travas antes do STARTTLS. */
function channel(socket: Socket) {
  const reader = (socket.readable as ReadableStream<Uint8Array>).getReader();
  const writer = (socket.writable as WritableStream<Uint8Array>).getWriter();
  const decoder = new TextDecoder();
  let buffer = '';
  const readLine = async (): Promise<string> => {
    while (!buffer.includes('\r\n')) {
      const { value, done } = await reader.read();
      if (done) throw new Error('smtp: conexão encerrada pelo servidor');
      buffer += decoder.decode(value, { stream: true });
    }
    const end = buffer.indexOf('\r\n');
    const line = buffer.slice(0, end);
    buffer = buffer.slice(end + 2);
    return line;
  };
  const read = async (): Promise<Reply> => {
    const lines: string[] = [];
    let line: string;
    do {
      line = await readLine();
      lines.push(line.slice(4));
    } while (line[3] === '-');
    return { code: Number(line.slice(0, 3)), lines };
  };
  const write = (data: string): Promise<void> => writer.write(new TextEncoder().encode(data));
  return {
    read,
    write,
    /** Envia o comando e exige o código esperado; o comando (com credenciais) nunca vai no erro. */
    async command(line: string, expected: number, step: string): Promise<Reply> {
      await write(`${line}\r\n`);
      const reply = await read();
      if (reply.code !== expected) throw new Error(`smtp: ${step} recusado (${reply.code})`);
      return reply;
    },
    release(): void {
      reader.releaseLock();
      writer.releaseLock();
    },
  };
}

type Channel = ReturnType<typeof channel>;

async function authenticate(smtp: Channel, config: SmtpConfig): Promise<void> {
  if (!config.user) return;
  const token = btoa(String.fromCharCode(...new TextEncoder().encode(`\0${config.user}\0${config.pass}`)));
  await smtp.command(`AUTH PLAIN ${token}`, 235, 'autenticação');
}

async function deliver(smtp: Channel, config: SmtpConfig, mail: Mail): Promise<void> {
  await smtp.command(`MAIL FROM:<${mailAddress(config.from)}>`, 250, 'remetente');
  await smtp.command(`RCPT TO:<${mailAddress(mail.to)}>`, 250, 'destinatário');
  await smtp.command('DATA', 354, 'DATA');
  await smtp.command(`${buildMessage(config.from, mail, new Date())}\r\n.`, 250, 'mensagem');
  await smtp.write('QUIT\r\n');
}

/**
 * Entrega um e-mail por SMTP. Porta 465 usa TLS desde o início; as demais exigem STARTTLS.
 * Sem TLS só é aceito um servidor no próprio host (relay local).
 */
export async function sendSmtp(config: SmtpConfig, mail: Mail, connect: typeof workerConnect = workerConnect): Promise<void> {
  const implicitTls = config.port === 465;
  let socket = connect({ hostname: config.host, port: config.port }, { secureTransport: implicitTls ? 'on' : 'starttls', allowHalfOpen: false });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const session = async (): Promise<void> => {
    let smtp = channel(socket);
    if ((await smtp.read()).code !== 220) throw new Error('smtp: saudação inesperada');
    let hello = await smtp.command('EHLO sineta', 250, 'EHLO');
    if (!implicitTls) {
      if (hello.lines.some((l) => l.toUpperCase() === 'STARTTLS')) {
        await smtp.command('STARTTLS', 220, 'STARTTLS');
        smtp.release();
        socket = socket.startTls();
        smtp = channel(socket);
        hello = await smtp.command('EHLO sineta', 250, 'EHLO');
      } else if (!LOOPBACK.has(config.host)) {
        throw new Error('smtp: o servidor não oferece STARTTLS');
      }
    }
    await authenticate(smtp, config);
    await deliver(smtp, config, mail);
  };
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('smtp: tempo esgotado')), TIMEOUT_MS);
  });
  try {
    await Promise.race([session(), timeout]);
  } finally {
    clearTimeout(timer);
    // Fechar pode falhar quando o servidor já encerrou; o resultado do envio já está decidido.
    await socket.close().catch(() => undefined);
  }
}
