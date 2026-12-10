import { createHmac } from 'node:crypto';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const STUB = 'http://127.0.0.1:18791';
export const INBOUND_SECRET = 'e2e-inbound-secret';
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

export async function receber(request: APIRequestContext, conta: Conta, texto: string, phone: string, name = '') {
  const res = await request.post('/api/inbound', {
    headers: { 'x-sineta-secret': INBOUND_SECRET },
    data: { negocio: conta.businessId, phone, name, text: texto, externalId: `${phone}-${Date.now()}-${Math.random()}` },
  });
  expect(res.status()).toBe(200);
  return (await res.json()) as { conversationId: string; reply: string | null; sineta: boolean; status: string };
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
