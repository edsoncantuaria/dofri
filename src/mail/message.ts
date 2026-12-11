export interface Mail {
  to: string;
  subject: string;
  text: string;
}

const base64 = (value: string): string => btoa(String.fromCharCode(...new TextEncoder().encode(value)));

/** Endereço do envelope a partir de `Nome <a@b>` ou `a@b`; quebra de linha injetaria comandos. */
export function mailAddress(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error('smtp: endereço inválido');
  const address = (/<([^<>]+)>\s*$/.exec(value)?.[1] ?? value).trim();
  if (!/^[^\s<>@]+@[^\s<>@]+$/.test(address)) throw new Error('smtp: endereço inválido');
  return address;
}

const header = (value: string): string =>
  /^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${base64(value)}?=`;

function fromHeader(from: string): string {
  const name = /^(.*?)\s*<[^<>]+>\s*$/.exec(from)?.[1]?.replace(/^"|"$/g, '').trim();
  return name ? `${header(name)} <${mailAddress(from)}>` : mailAddress(from);
}

/** Mensagem RFC 5322 em texto puro; o corpo em base64 dispensa o escape de linhas com ponto. */
export function buildMessage(from: string, mail: Mail, date: Date): string {
  const sender = mailAddress(from);
  return [
    `From: ${fromHeader(from)}`,
    `To: <${mailAddress(mail.to)}>`,
    `Subject: ${header(mail.subject.replace(/[\r\n]+/g, ' '))}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${crypto.randomUUID()}@${sender.split('@')[1]}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    ...(base64(mail.text).match(/.{1,76}/g) ?? []),
  ].join('\r\n');
}
