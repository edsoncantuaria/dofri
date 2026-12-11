import { createServer, type AddressInfo, type Server } from 'node:net';

export interface ReceivedMail {
  auth: string;
  from: string;
  to: string;
  data: string;
}

export interface FakeSmtp {
  port: number;
  mails: ReceivedMail[];
  commands: string[];
  close: () => Promise<void>;
}

/** Servidor SMTP de mentira, sem TLS, em porta aleatória; `reject` recusa o comando que começa assim. */
export async function startSmtp(reject = ''): Promise<FakeSmtp> {
  const mails: ReceivedMail[] = [];
  const commands: string[] = [];
  const server: Server = createServer((socket) => {
    let buffer = '';
    let inData = false;
    const mail: ReceivedMail = { auth: '', from: '', to: '', data: '' };
    const say = (line: string) => socket.write(`${line}\r\n`);
    const handle = (line: string): void => {
      if (inData) {
        if (line !== '.') return void (mail.data += `${line}\r\n`);
        inData = false;
        mails.push(mail);
        return void say('250 ok');
      }
      commands.push(line);
      if (reject && line.startsWith(reject)) return void say('535 recusado');
      if (line.startsWith('EHLO')) return void say('250-fake\r\n250 AUTH PLAIN');
      if (line.startsWith('AUTH PLAIN ')) {
        mail.auth = Buffer.from(line.slice(11), 'base64').toString();
        return void say('235 ok');
      }
      if (line.startsWith('MAIL FROM:')) mail.from = line.slice(10);
      if (line.startsWith('RCPT TO:')) mail.to = line.slice(8);
      if (line === 'DATA') {
        inData = true;
        return void say('354 envie');
      }
      if (line === 'QUIT') return void socket.end('221 tchau\r\n');
      say('250 ok');
    };
    socket.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\r\n');
      buffer = lines.pop() ?? '';
      lines.forEach(handle);
    });
    socket.on('error', () => socket.destroy());
    say('220 fake ESMTP');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return {
    port: (server.address() as AddressInfo).port,
    mails,
    commands,
    close: () => new Promise((done) => server.close(() => done())),
  };
}

/** Corpo de texto de uma mensagem em base64. */
export const mailBody = (data: string): string => Buffer.from(data.slice(data.indexOf('\r\n\r\n') + 4), 'base64').toString();
