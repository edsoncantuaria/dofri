import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/index';
import { hmacSha256Hex } from '../../src/lib/crypto';
import { createTestDb, type TestDb } from '../helpers/db';
import { wahaSignature } from '../helpers/waha';

let t: TestDb;
const call = (path: string, init: RequestInit = {}, env = t.env) => app.request(`http://localhost:8789${path}`, init, env);
const json = (body: unknown, extra: Record<string, string> = {}): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json', ...extra },
  body: JSON.stringify(body),
});

async function signUp(email: string): Promise<{ cookie: string; businessId: string }> {
  const res = await call('/api/auth/registrar', json({ negocio: `Loja ${email}`, nome: 'Dono', email, senha: 'senha-segura-1' }));
  expect(res.status).toBe(201);
  const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  const sessao = (await (await call('/api/sessao', { headers: { cookie } })).json()) as { negocio: { id: string } };
  return { cookie, businessId: sessao.negocio.id };
}

beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

describe('autenticação nas rotas', () => {
  it('exige sessão em tudo que é do painel e entrega o cookie HttpOnly no cadastro', async () => {
    for (const path of ['/api/sessao', '/api/conversas', '/api/respostas', '/api/relatorios', '/api/plano']) {
      expect((await call(path)).status).toBe(401);
    }
    const res = await app.request('https://localhost:8789/api/auth/registrar', json({ negocio: 'Loja', nome: 'Dono', email: 'a@b.test', senha: 'senha-segura-1' }), t.env);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('valida o corpo e recusa origem de outro site', async () => {
    const invalido = await call('/api/auth/registrar', json({ negocio: 'L', nome: '', email: 'x', senha: '1' }));
    expect(invalido.status).toBe(400);
    expect(((await invalido.json()) as { erro: string }).erro).toBe('dados_invalidos');
    const cruzada = await call('/api/auth/entrar', json({ email: 'a@b.test', senha: 'x' }, { origin: 'https://outro-site.test' }));
    expect(cruzada.status).toBe(403);
  });

  it('login devolve 401 para senha errada e 429 depois de muitas tentativas', async () => {
    await signUp('rate@exemplo.test');
    const tentar = () => call('/api/auth/entrar', json({ email: 'rate@exemplo.test', senha: 'errada' }, { 'cf-connecting-ip': '9.9.9.9' }));
    expect((await tentar()).status).toBe(401);
    for (let i = 0; i < 4; i += 1) await tentar();
    expect((await tentar()).status).toBe(429);
  });

  it('redefinir senha sem n8n configurado responde 503 com erro claro', async () => {
    await signUp('reset@exemplo.test');
    const res = await call('/api/auth/esqueci', json({ email: 'reset@exemplo.test' }));
    expect(res.status).toBe(503);
    expect(((await res.json()) as { erro: string }).erro).toBe('email_indisponivel');
  });

  it('sair invalida a sessão', async () => {
    const { cookie } = await signUp('sair@exemplo.test');
    await call('/api/auth/sair', { method: 'POST', headers: { cookie } });
    expect((await call('/api/sessao', { headers: { cookie } })).status).toBe(401);
  });
});

describe('um negócio nunca vê o outro', () => {
  it('conversas e respostas ficam isoladas por tenant', async () => {
    const a = await signUp('a@exemplo.test');
    const b = await signUp('b@exemplo.test');
    const event = { event: 'message', payload: { id: 'm1', from: '5521911110000@c.us', body: 'Preciso falar com uma pessoa' } };
    await call(`/api/webhooks/waha?negocio=${a.businessId}`, json(event, { 'x-webhook-hmac': wahaSignature(JSON.stringify(event), 'segredo-de-teste') }));
    const fila = (await (await call('/api/conversas?filtro=ativas', { headers: { cookie: a.cookie } })).json()) as { itens: { id: string }[] };
    const conversationId = fila.itens[0]?.id ?? '';

    const listaA = (await (await call('/api/conversas?filtro=ativas', { headers: { cookie: a.cookie } })).json()) as { itens: { id: string }[] };
    const listaB = (await (await call('/api/conversas?filtro=ativas', { headers: { cookie: b.cookie } })).json()) as { itens: { id: string }[] };
    expect(listaA.itens.map((c) => c.id)).toContain(conversationId);
    expect(listaB.itens).toHaveLength(0);
    expect((await call(`/api/conversas/${conversationId}`, { headers: { cookie: b.cookie } })).status).toBe(404);
    expect((await call(`/api/conversas/${conversationId}/assumir`, { method: 'POST', headers: { cookie: b.cookie } })).status).toBe(404);
  });
});

describe('webhook do Mercado Pago', () => {
  it('sem configuração responde 503; com assinatura inválida, 401', async () => {
    expect((await call('/api/webhooks/mercadopago', json({}))).status).toBe(503);
    const env = { ...t.env, MERCADOPAGO_ACCESS_TOKEN: 'tk', MERCADOPAGO_WEBHOOK_SECRET: 'seg' };
    const invalida = await call('/api/webhooks/mercadopago?data.id=1', json({ type: 'payment', data: { id: 1 } }, { 'x-signature': 'ts=1,v1=00', 'x-request-id': 'r' }), env);
    expect(invalida.status).toBe(401);
  });

  it('com assinatura válida relê o pagamento na API e aplica uma única vez', async () => {
    const { cookie } = await signUp('mp@exemplo.test');
    const env = { ...t.env, MERCADOPAGO_ACCESS_TOKEN: 'tk', MERCADOPAGO_WEBHOOK_SECRET: 'seg', MERCADOPAGO_API_BASE: 'https://mp.test' };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/checkout/preferences')) return new Response(JSON.stringify({ id: 'p1', init_point: 'https://mp.test/c/p1' }), { status: 201 });
      return new Response(JSON.stringify({ id: 777, status: 'approved', external_reference: chargeId, transaction_amount: 149 }), { status: 200 });
    });
    const criada = await call('/api/plano/cobrancas', { ...json({ planId: 'loja', mode: 'avista' }, { cookie }) }, env);
    expect(criada.status).toBe(201);
    const chargeId = ((await criada.json()) as { chargeId: string }).chargeId;

    const ts = '1700000000';
    const v1 = await hmacSha256Hex('seg', `id:777;request-id:req-9;ts:${ts};`);
    const hook = () => call('/api/webhooks/mercadopago?data.id=777', json({ type: 'payment', data: { id: 777 } }, { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': 'req-9' }), env);
    expect(await (await hook()).json()).toMatchObject({ ok: true, resultado: 'aplicado' });
    expect(await (await hook()).json()).toMatchObject({ resultado: 'duplicado' });

    const plano = (await (await call('/api/plano', { headers: { cookie } }, env)).json()) as { atual: { planId: string; status: string }; cobrancas: { status: string }[] };
    expect(plano.atual).toEqual({ planId: 'loja', status: 'ativo' });
    expect(plano.cobrancas[0]?.status).toBe('pago');
  });
});
