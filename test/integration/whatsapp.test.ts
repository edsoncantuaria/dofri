import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conversations, messages } from '../../src/db/schema';
import { app } from '../../src/index';
import { hmacSha256Hex } from '../../src/lib/crypto';
import { HOUR } from '../../src/lib/time';
import { createTestDb, type TestDb } from '../helpers/db';
import { fixture, sentAt } from '../helpers/payloads';
import { wahaSignature } from '../helpers/waha';

const PHONE_ID = '106540352242922';
let t: TestDb;
let cookie: string;
let businessId: string;

const call = (path: string, init: RequestInit = {}) => app.request(`http://localhost:8789${path}`, init, t.env);
const send = (path: string, method: string, body: unknown, headers: Record<string, string> = {}) =>
  call(path, { method, headers: { 'content-type': 'application/json', cookie, ...headers }, body: JSON.stringify(body) });

const waha = (payload: unknown, secret = 'segredo-de-teste', negocio = businessId) => {
  const body = JSON.stringify(payload);
  return call(`/api/webhooks/waha?negocio=${negocio}`, { method: 'POST', headers: { 'x-webhook-hmac': wahaSignature(body, secret) }, body });
};

async function metaHook(payload: unknown, secret = 'app-secret') {
  const body = JSON.stringify(payload);
  return call('/api/webhooks/meta', { method: 'POST', headers: { 'x-hub-signature-256': `sha256=${await hmacSha256Hex(secret, body)}` }, body });
}

const graphCalls = () =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ messages: [{ id: 'wamid.x' }] })));

beforeEach(async () => {
  t = await createTestDb({ META_ACCESS_TOKEN: 'token', META_APP_SECRET: 'app-secret', META_VERIFY_TOKEN: 'verificacao' });
  const res = await call('/api/auth/registrar', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ negocio: 'Pet', nome: 'Dona', email: 'dona@exemplo.test', senha: 'senha-segura-1' }),
  });
  cookie = (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  businessId = ((await (await call('/api/sessao', { headers: { cookie } })).json()) as { negocio: { id: string } }).negocio.id;
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

describe('escolha do provedor', () => {
  it('começa no WAHA e só aceita Meta com o identificador do número', async () => {
    const inicial = (await (await call('/api/whatsapp', { headers: { cookie } })).json()) as { provedor: string; status: string };
    expect(inicial).toMatchObject({ provedor: 'waha', status: 'desconectado' });
    expect((await send('/api/whatsapp', 'PUT', { provedor: 'meta' })).status).toBe(400);
    expect((await send('/api/whatsapp', 'PUT', { provedor: 'meta', metaNumeroId: 'abc' })).status).toBe(400);
    expect((await send('/api/whatsapp', 'PUT', { provedor: 'meta', metaNumeroId: PHONE_ID })).status).toBe(200);
    const depois = await (await call('/api/whatsapp', { headers: { cookie } })).json();
    expect(depois).toMatchObject({ provedor: 'meta', meta: { configurado: true, numeroId: PHONE_ID } });
    expect(JSON.stringify(depois)).not.toContain('app-secret');
  });
});

describe('número da Meta', () => {
  it('não pode ser registrado por dois negócios', async () => {
    await send('/api/whatsapp', 'PUT', { provedor: 'meta', metaNumeroId: PHONE_ID });
    const res = await call('/api/auth/registrar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ negocio: 'Outro', nome: 'Dono', email: 'outro@exemplo.test', senha: 'senha-segura-1' }),
    });
    cookie = (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    expect((await send('/api/whatsapp', 'PUT', { provedor: 'meta', metaNumeroId: PHONE_ID })).status).toBe(409);
  });
});

describe('webhook do WAHA', () => {
  it('autentica, responde com o chatId e ignora o que não é mensagem de cliente', async () => {
    expect((await waha(fixture('waha-message'), 'errado')).status).toBe(401);
    expect((await waha(fixture('waha-message'), 'segredo-de-teste', 'nao-existe')).status).toBe(404);
    expect(await (await waha({ event: 'session.status' })).json()).toMatchObject({ ignorado: true, reply: null });
    const ok = (await (await waha(sentAt('waha-message'))).json()) as { reply: string; chatId: string };
    expect(ok.chatId).toBe('5521900000001@c.us');
    expect(ok.reply).toBeTruthy();
  });
});

describe('webhook da Meta', () => {
  beforeEach(async () => {
    await send('/api/whatsapp', 'PUT', { provedor: 'meta', metaNumeroId: PHONE_ID });
  });

  it('GET de verificação devolve o challenge só com o token certo', async () => {
    const url = (token: string) => `/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=42`;
    const ok = await call(url('verificacao'));
    expect([ok.status, await ok.text()]).toEqual([200, '42']);
    expect((await call(url('errado'))).status).toBe(403);
  });

  it('recusa assinatura inválida e ignora status', async () => {
    const fetchSpy = graphCalls();
    expect((await metaHook(sentAt('meta-message'), 'outro')).status).toBe(401);
    expect(await (await metaHook(fixture('meta-status'))).json()).toMatchObject({ processadas: 0 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('responde pela Graph API uma única vez e registra a entrega', async () => {
    const fetchSpy = graphCalls();
    expect(await (await metaHook(sentAt('meta-message'))).json()).toMatchObject({ processadas: 1 });
    await metaHook(sentAt('meta-message'));
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain(`/v27.0/${PHONE_ID}/messages`);
    const bot = await t.db.select().from(messages).where(eq(messages.author, 'bot')).all();
    expect(bot.map((m) => m.delivery)).toEqual(['enviada']);
  });

  it('mensagem entregue com mais de 24h de atraso não abre a janela', async () => {
    graphCalls();
    await metaHook(sentAt('meta-message', Date.now() - 25 * HOUR));
    const conv = await t.db.select().from(conversations).get();
    expect((await send(`/api/conversas/${conv?.id}/responder`, 'POST', { texto: 'Oi' })).status).toBe(409);
  });

  it('dentro da janela vai texto livre; fora dela só modelo aprovado', async () => {
    const fetchSpy = graphCalls();
    await metaHook(sentAt('meta-message'));
    const conv = await t.db.select().from(conversations).get();
    const url = `/api/conversas/${conv?.id}/responder`;
    const body = () => JSON.parse(String(fetchSpy.mock.calls.at(-1)?.[1]?.body)) as Record<string, unknown>;

    expect((await send(url, 'POST', { texto: 'Já vejo isso.' })).status).toBeLessThan(300);
    expect(body()).toMatchObject({ type: 'text', to: '16505551234' });

    await t.db.update(conversations).set({ lastInboundAt: Date.now() - 25 * HOUR });
    expect((await send(url, 'POST', { texto: 'Oi de novo' })).status).toBe(409);

    const criado = (await (await send('/api/modelos', 'POST', { nome: 'Retomar', corpo: 'Olá, {{nome}}! Podemos continuar?' })).json()) as { id: string };
    const semAprovacao = await send(url, 'POST', { modeloId: criado.id });
    expect([semAprovacao.status, await semAprovacao.json()]).toEqual([409, { erro: 'modelo_nao_aprovado' }]);

    expect((await send(`/api/modelos/${criado.id}`, 'PUT', { metaName: 'Nome Inválido' })).status).toBe(400);
    expect((await send(`/api/modelos/${criado.id}`, 'PUT', { metaName: 'retomar_conversa', metaLanguage: 'pt_BR' })).status).toBe(200);
    expect((await send(url, 'POST', { modeloId: criado.id })).status).toBeLessThan(300);
    expect(body()).toMatchObject({ type: 'template', template: { name: 'retomar_conversa', language: { code: 'pt_BR' } } });
  });
});
