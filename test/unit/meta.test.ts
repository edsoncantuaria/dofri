import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../src/env';
import { hmacSha256Hex } from '../../src/lib/crypto';
import { answerMetaChallenge, meta, parseMetaWebhook, verifyMetaSignature } from '../../src/providers/meta';
import { fixture } from '../helpers/payloads';

const env = { META_ACCESS_TOKEN: 'token', META_APP_SECRET: 'app-secret', META_VERIFY_TOKEN: 'verificacao', META_GRAPH_VERSION: 'v27.0' } as Env;
const conn = { env, phoneNumberId: '106540352242922' };
const to = { phone: '16505551234', waId: '' };

afterEach(() => vi.restoreAllMocks());

const query = (values: Record<string, string>) => (name: string) => values[name];
const challenge = { 'hub.mode': 'subscribe', 'hub.verify_token': 'verificacao', 'hub.challenge': '1158201444' };

describe('Meta: verificação do webhook', () => {
  it('devolve o hub.challenge quando o token confere', () => {
    expect(answerMetaChallenge(env, query(challenge))).toBe('1158201444');
  });

  it('recusa token errado, modo errado ou ambiente sem token', () => {
    expect(answerMetaChallenge(env, query({ ...challenge, 'hub.verify_token': 'x' }))).toBeNull();
    expect(answerMetaChallenge(env, query({ ...challenge, 'hub.mode': 'unsubscribe' }))).toBeNull();
    expect(answerMetaChallenge({} as Env, query(challenge))).toBeNull();
  });

  it('valida X-Hub-Signature-256 sobre o corpo cru', async () => {
    const body = JSON.stringify(fixture('meta-message'));
    const signature = `sha256=${await hmacSha256Hex('app-secret', body)}`;
    expect(await verifyMetaSignature('app-secret', body, signature)).toBe(true);
    expect(await verifyMetaSignature('app-secret', `${body} `, signature)).toBe(false);
    expect(await verifyMetaSignature('outro', body, signature)).toBe(false);
    expect(await verifyMetaSignature('app-secret', body, signature.slice('sha256='.length))).toBe(false);
    expect(await verifyMetaSignature('app-secret', body, undefined)).toBe(false);
    expect(await verifyMetaSignature('', body, signature)).toBe(false);
  });
});

describe('Meta: entrada', () => {
  it('lê a mensagem de texto e o número que a recebeu', () => {
    expect(parseMetaWebhook(fixture('meta-message'))).toEqual([
      expect.objectContaining({
        phone: '16505551234',
        waId: '',
        name: 'Sheena Nelson',
        text: 'Qual o horário do banho e tosa?',
        phoneNumberId: '106540352242922',
      }),
    ]);
  });

  it('usa o BSUID quando não vem telefone', () => {
    const payload = JSON.parse(JSON.stringify(fixture('meta-message')).replaceAll('"from":"16505551234",', '')) as unknown;
    expect(parseMetaWebhook(payload)[0]).toMatchObject({ phone: 'US.13491208655302741918', waId: 'US.13491208655302741918', name: 'Sheena Nelson' });
  });

  it('ignora status de entrega, outros tipos e lixo', () => {
    expect(parseMetaWebhook(fixture('meta-status'))).toEqual([]);
    const audio = JSON.parse(JSON.stringify(fixture('meta-message')).replace('"type":"text"', '"type":"audio"')) as unknown;
    expect(parseMetaWebhook(audio)).toEqual([]);
    expect(parseMetaWebhook({})).toEqual([]);
  });
});

describe('Meta: saída pela Graph API', () => {
  const spy = () => vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'));
  const sent = (calls: ReturnType<typeof spy>) => JSON.parse(String(calls.mock.calls[0]?.[1]?.body)) as unknown;

  it('texto livre: URL versionada, Bearer e corpo documentado', async () => {
    const calls = spy();
    expect(await meta.sendText(conn, to, 'Oi')).toMatchObject({ delivery: 'enviada' });
    expect(calls.mock.calls[0]?.[0]).toBe('https://graph.facebook.com/v27.0/106540352242922/messages');
    expect(calls.mock.calls[0]?.[1]?.headers).toMatchObject({ authorization: 'Bearer token' });
    expect(sent(calls)).toEqual({ messaging_product: 'whatsapp', recipient_type: 'individual', to: '16505551234', type: 'text', text: { preview_url: false, body: 'Oi' } });
  });

  it('modelo aprovado: type template com name, language e variáveis do corpo', async () => {
    const calls = spy();
    await meta.sendTemplate?.(conn, to, { name: 'retomar_conversa', language: 'pt_BR', params: ['Sheena'] });
    expect(sent(calls)).toMatchObject({
      type: 'template',
      template: { name: 'retomar_conversa', language: { code: 'pt_BR' }, components: [{ type: 'body', parameters: [{ type: 'text', text: 'Sheena' }] }] },
    });
  });

  it('só com BSUID envia em `recipient`, sem `to`', async () => {
    const calls = spy();
    await meta.sendText(conn, { phone: 'US.1', waId: 'US.1' }, 'Oi');
    expect(sent(calls)).toMatchObject({ recipient: 'US.1' });
    expect(sent(calls)).not.toHaveProperty('to');
  });

  it('sem chave ou sem número não chama a API; resposta de erro vira falha', async () => {
    const calls = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }));
    expect(await meta.sendText({ env: {} as Env, phoneNumberId: '1' }, to, 'Oi')).toEqual({ delivery: 'nao_configurado' });
    expect(await meta.sendText({ env, phoneNumberId: '' }, to, 'Oi')).toEqual({ delivery: 'nao_configurado' });
    expect(calls).not.toHaveBeenCalled();
    expect(await meta.sendText(conn, to, 'Oi')).toEqual({ delivery: 'falhou' });
  });
});
