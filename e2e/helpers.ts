import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const APP_URL = `http://127.0.0.1:${process.env.E2E_PORT || 18790}`;
export const STUB = `http://127.0.0.1:${process.env.E2E_STUB_PORT || 28791}`;
export const WAHA_HMAC_KEY = 'e2e-waha-hmac';
export const DEMO = { email: 'demo@bazex.test', senha: 'senha-do-seed-e2e' };
export const SENHA = 'senha-e2e-1234';

export interface Conta {
  email: string;
  businessId: string;
}

let contador = 0;
export const novoEmail = (): string => `e2e-${Date.now()}-${(contador += 1)}@exemplo.test`;

/** Cria uma conta pela API; o `request` guarda o cookie de sessão. */
export async function criarConta(request: APIRequestContext, nome = 'Loja E2E'): Promise<Conta> {
  const email = novoEmail();
  const res = await request.post('/api/auth/registrar', { data: { negocio: nome, nome: 'Dona E2E', email, senha: SENHA } });
  expect(res.status()).toBe(201);
  const sessao = (await (await request.get('/api/sessao')).json()) as { negocio: { id: string } };
  return { email, businessId: sessao.negocio.id };
}

export async function importarRespostas(request: APIRequestContext, markdown: string): Promise<void> {
  const res = await request.post('/api/respostas/importar', { data: { markdown } });
  expect(res.status()).toBe(201);
}

/** Entrada como o n8n entrega: o evento `message` do WAHA, com o segredo compartilhado. */
export async function receber(request: APIRequestContext, conta: Conta, texto: string, phone: string, name = '') {
  const corpo = JSON.stringify({
      event: 'message',
      session: 'default',
      payload: {
        id: `false_${phone}@c.us_${Date.now()}${Math.random()}`,
        timestamp: Math.floor(Date.now() / 1000),
        from: `${phone}@c.us`,
        fromMe: false,
        body: texto,
        _data: { pushName: name },
      },
  });
  // Como o WAHA entrega: HMAC-SHA512 do corpo cru no header.
  const res = await request.post(`/api/webhooks/waha?negocio=${conta.businessId}`, {
    headers: { 'x-webhook-hmac': createHmac('sha512', WAHA_HMAC_KEY).update(corpo).digest('hex'), 'content-type': 'application/json' },
    data: corpo,
  });
  expect(res.status()).toBe(200);
  const { reply, chatId } = (await res.json()) as { reply: string | null; chatId: string };
  const lista = (await (await request.get(`/api/conversas?filtro=ativas&q=${phone}`)).json()) as { itens: { id: string; status: string }[] };
  const conversa = lista.itens[0];
  return { reply, chatId, conversationId: conversa?.id ?? '', status: conversa?.status ?? '', sineta: conversa?.status === 'sineta' };
}

export async function entrar(page: Page, email: string, senha = SENHA): Promise<void> {
  await page.goto('/entrar.html');
  await page.fill('#login-email', email);
  await page.fill('#login-senha', senha);
  await page.click('#form-login button[type=submit]');
  await page.waitForURL(/\/conversas/);
}

export async function emailsRecebidos(request: APIRequestContext): Promise<{ to: string; text: string }[]> {
  return (await (await request.get(`${STUB}/_emails`)).json()) as { to: string; text: string }[];
}

export const assinaturaMp = (dataId: string, requestId: string, ts = '1700000000'): string =>
  `ts=${ts},v1=${createHmac('sha256', 'e2e-mp-secret').update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest('hex')}`;
