import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../../src/db/schema';
import { app } from '../../src/index';
import { hmacSha256Hex } from '../../src/lib/crypto';
import { createBusiness } from '../helpers/fixtures';
import { createTestDb, type TestDb } from '../helpers/db';
import { fixture, sentAt } from '../helpers/payloads';
import { WAHA_KEY, wahaSignature } from '../helpers/waha';

let t: TestDb;
let businessId: string;

const botDelivery = async () => (await t.db.select().from(messages).where(eq(messages.author, 'bot')).get())?.delivery;

function waha(payload: unknown, signature?: string) {
  const body = JSON.stringify(payload);
  return app.request(`http://localhost:8789/api/webhooks/waha?negocio=${businessId}`, { method: 'POST', headers: { 'x-webhook-hmac': signature ?? wahaSignature(body) }, body }, t.env);
}

const ack = (value: number) => ({ event: 'message.ack', payload: { id: 'true_5521900000001@c.us_3EB0AAA', ack: value, fromMe: true } });

beforeEach(async () => {
  t = await createTestDb({ WAHA_WEBHOOK_HMAC_KEY: WAHA_KEY, N8N_OUTBOUND_URL: 'http://n8n.test/saida' });
  businessId = (await createBusiness(t.db, 'carla@exemplo.test', Date.now())).businessId;
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

describe('WAHA: assinatura e estado da mensagem', () => {
  const outbound = () => vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ ok: true, waha: { key: { id: '3EB0AAA' } } })));

  it('sem assinatura válida não processa nada; sem chave configurada responde 503', async () => {
    const spy = outbound();
    expect((await waha(sentAt('waha-message'), 'ab'.repeat(64))).status).toBe(401);
    expect((await waha(sentAt('waha-message'), wahaSignature(JSON.stringify(sentAt('waha-message')), 'outra'))).status).toBe(401);
    t.env.WAHA_WEBHOOK_HMAC_KEY = undefined;
    expect((await waha(fixture('waha-message'))).status).toBe(503);
    expect(await t.db.select().from(messages).all()).toEqual([]);
    expect(spy).not.toHaveBeenCalled();
  });

  it('envia a resposta da assistente e atualiza entrega e leitura sem regredir', async () => {
    const spy = outbound();
    expect((await waha(sentAt('waha-message'))).status).toBe(200);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(await botDelivery()).toBe('enviada');
    await waha(ack(2));
    expect(await botDelivery()).toBe('entregue');
    await waha(ack(3));
    await waha(ack(2));
    await waha(ack(-1));
    expect(await botDelivery()).toBe('lida');
  });

  it('envio que falha fica registrado como falha', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 502 }));
    await waha(sentAt('waha-message'));
    expect(await botDelivery()).toBe('falhou');
  });
});

describe('Meta: statuses', () => {
  it('o status assinado atualiza a mensagem do número certo', async () => {
    Object.assign(t.env, { META_APP_SECRET: 'app', META_ACCESS_TOKEN: 'tk' });
    const { businesses } = await import('../../src/db/schema');
    await t.db.update(businesses).set({ whatsappProvider: 'meta', metaPhoneNumberId: '106540352242922' });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ messages: [{ id: 'wamid.stub1' }] })));
    const hook = async (payload: unknown) => {
      const body = JSON.stringify(payload);
      const headers = { 'x-hub-signature-256': `sha256=${await hmacSha256Hex('app', body)}` };
      return app.request('http://localhost:8789/api/webhooks/meta', { method: 'POST', headers, body }, t.env);
    };
    await hook(sentAt('meta-message'));
    expect(await botDelivery()).toBe('enviada');
    expect((await hook(fixture('meta-status'))).status).toBe(200);
    expect(await botDelivery()).toBe('entregue');
  });
});
