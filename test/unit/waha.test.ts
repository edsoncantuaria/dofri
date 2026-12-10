import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../src/env';
import { parseWahaMessage, waha, wahaChatId } from '../../src/providers/waha';
import { fixture } from '../helpers/payloads';

const env = { INBOUND_SECRET: 'seg', N8N_OUTBOUND_URL: 'http://n8n.test/saida', N8N_OUTBOUND_SECRET: 'saida' } as Env;
const event = fixture('waha-message');
const withPayload = (changes: Record<string, unknown>) => ({ ...event, payload: { ...(event.payload as object), ...changes } });

afterEach(() => vi.restoreAllMocks());

describe('WAHA: entrada', () => {
  it('normaliza o evento `message`', () => {
    expect(parseWahaMessage(event)).toEqual([
      {
        phone: '5521900000001',
        waId: '5521900000001@c.us',
        name: 'Fernanda Maia',
        text: 'Qual o horário do banho e tosa?',
        externalId: 'false_5521900000001@c.us_AAAAAAAAAAAAAAAAAAAA',
        sentAt: 1_765_300_000_000,
      },
    ]);
  });

  it('aceita ID oculto (@lid) e funciona sem o nome', () => {
    const [message] = parseWahaMessage(withPayload({ from: '111111111111111@lid', _data: undefined }));
    expect(message).toMatchObject({ phone: '111111111111111', waId: '111111111111111@lid', name: '' });
  });

  it.each([
    ['mensagem própria', withPayload({ fromMe: true })],
    ['grupo', withPayload({ from: '120363000000000000@g.us' })],
    ['canal', withPayload({ from: '120363000000000000@newsletter' })],
    ['mídia sem texto', withPayload({ body: '', hasMedia: true })],
    ['outro evento', { ...event, event: 'session.status' }],
    ['lixo', null],
  ])('ignora %s', (_, payload) => {
    expect(parseWahaMessage(payload)).toEqual([]);
  });

  it('só autentica com o segredo compartilhado', async () => {
    const req = (secret?: string) => ({ body: '', header: () => secret });
    expect(await waha.verify(env, req('seg'))).toBe(true);
    expect(await waha.verify(env, req('errado'))).toBe(false);
    expect(await waha.verify({} as Env, req(''))).toBe(false);
  });
});

describe('WAHA: saída', () => {
  it('monta o chatId a partir do telefone quando não há endereço guardado', () => {
    expect(wahaChatId({ phone: '5521900000001', waId: '' })).toBe('5521900000001@c.us');
    expect(wahaChatId({ phone: '111', waId: '111@lid' })).toBe('111@lid');
  });

  it('entrega chatId e texto ao fluxo do n8n com o segredo', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
    const delivery = await waha.sendText({ env, phoneNumberId: '' }, { phone: '5521900000001', waId: '' }, 'Oi');
    expect(delivery).toBe('enviada');
    const [url, init] = fetchSpy.mock.calls[0] ?? [];
    expect(url).toBe('http://n8n.test/saida');
    expect(init?.headers).toMatchObject({ 'x-sineta-secret': 'saida' });
    expect(JSON.parse(String(init?.body))).toEqual({ chatId: '5521900000001@c.us', text: 'Oi' });
  });

  it('informa falha e falta de configuração', async () => {
    const to = { phone: '5521900000001', waId: '' };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 500 }));
    expect(await waha.sendText({ env, phoneNumberId: '' }, to, 'Oi')).toBe('falhou');
    expect(await waha.sendText({ env: {} as Env, phoneNumberId: '' }, to, 'Oi')).toBe('nao_configurado');
  });
});
