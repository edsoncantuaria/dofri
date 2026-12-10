import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { login, logout, register, requestReset, resetPassword, sessionUser, SESSION_TTL } from '../../src/auth/service';
import { NOW } from '../helpers/fixtures';
import { createTestDb, type TestDb } from '../helpers/db';

const input = { negocio: 'Pet Shop Teste', nome: 'Carla', email: 'carla@exemplo.test', senha: 'senha-segura-1' };
let t: TestDb;

beforeEach(async () => {
  t = await createTestDb({ N8N_EMAIL_URL: 'http://n8n.local/webhook/sineta-email', N8N_OUTBOUND_SECRET: 'segredo-n8n' });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

describe('cadastro e sessão', () => {
  it('cria negócio, usuário e sessão; e-mail repetido é recusado', async () => {
    const created = await register(t.db, input, NOW);
    expect('token' in created).toBe(true);
    const user = 'token' in created ? await sessionUser(t.db, created.token, NOW) : null;
    expect(user?.email).toBe(input.email);
    expect(await register(t.db, input, NOW)).toEqual({ error: 'email_em_uso' });
  });

  it('a sessão expira e o logout a encerra', async () => {
    const created = await register(t.db, input, NOW);
    if (!('token' in created)) throw new Error('cadastro falhou');
    expect(await sessionUser(t.db, created.token, NOW + SESSION_TTL + 1)).toBeNull();
    await logout(t.db, created.token);
    expect(await sessionUser(t.db, created.token, NOW)).toBeNull();
  });
});

describe('login', () => {
  it('aceita a senha certa e recusa a errada sem revelar qual campo falhou', async () => {
    await register(t.db, input, NOW);
    expect('token' in (await login(t.db, { email: input.email, senha: input.senha }, '1.1.1.1', NOW))).toBe(true);
    expect(await login(t.db, { email: input.email, senha: 'errada' }, '1.1.1.1', NOW)).toEqual({ error: 'credenciais_invalidas' });
    expect(await login(t.db, { email: 'outro@exemplo.test', senha: 'x' }, '1.1.1.1', NOW)).toEqual({ error: 'credenciais_invalidas' });
  });

  it('bloqueia depois de 5 falhas seguidas, inclusive com a senha certa, e libera após a janela', async () => {
    await register(t.db, input, NOW);
    for (let i = 0; i < 5; i += 1) await login(t.db, { email: input.email, senha: 'errada' }, '2.2.2.2', NOW + i);
    expect(await login(t.db, { email: input.email, senha: input.senha }, '2.2.2.2', NOW + 10)).toEqual({ error: 'muitas_tentativas' });
    expect('token' in (await login(t.db, { email: input.email, senha: input.senha }, '3.3.3.3', NOW + 10))).toBe(true);
    expect('token' in (await login(t.db, { email: input.email, senha: input.senha }, '2.2.2.2', NOW + 16 * 60_000))).toBe(true);
  });
});

describe('redefinição de senha', () => {
  const capturar = () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
    return () => {
      const call = spy.mock.calls[0];
      if (!call) throw new Error('n8n não foi chamado');
      const body = JSON.parse(String((call[1] as RequestInit).body)) as { to: string; text: string };
      return { url: String(call[0]), headers: (call[1] as RequestInit).headers as Record<string, string>, ...body };
    };
  };

  it('envia o link pelo n8n e o token vale uma única vez, derrubando as sessões antigas', async () => {
    const created = await register(t.db, input, NOW);
    if (!('token' in created)) throw new Error('cadastro falhou');
    const enviado = capturar();
    expect(await requestReset(t.db, t.env, input.email, NOW)).toBe(true);
    const mail = enviado();
    expect(mail.url).toBe('http://n8n.local/webhook/sineta-email');
    expect(mail.headers['x-sineta-secret']).toBe('segredo-n8n');
    expect(mail.to).toBe(input.email);
    const token = /redefinir=([\w-]+)/.exec(mail.text)?.[1] ?? '';
    expect(token.length).toBeGreaterThan(20);

    expect(await resetPassword(t.db, { token, senha: 'nova-senha-123' }, NOW + 1000)).toBe('ok');
    expect(await resetPassword(t.db, { token, senha: 'outra-senha-123' }, NOW + 2000)).toBe('token_invalido');
    expect(await sessionUser(t.db, created.token, NOW + 3000)).toBeNull();
    expect('token' in (await login(t.db, { email: input.email, senha: 'nova-senha-123' }, '4.4.4.4', NOW + 4000))).toBe(true);
  });

  it('o token expira em 1 hora', async () => {
    await register(t.db, input, NOW);
    const enviado = capturar();
    await requestReset(t.db, t.env, input.email, NOW);
    const token = /redefinir=([\w-]+)/.exec(enviado().text)?.[1] ?? '';
    expect(await resetPassword(t.db, { token, senha: 'nova-senha-123' }, NOW + 61 * 60_000)).toBe('token_invalido');
  });

  it('sem n8n configurado devolve falso; e-mail desconhecido não vaza e não envia nada', async () => {
    await register(t.db, input, NOW);
    expect(await requestReset(t.db, { ...t.env, N8N_EMAIL_URL: undefined }, input.email, NOW)).toBe(false);
    const spy = vi.spyOn(globalThis, 'fetch');
    expect(await requestReset(t.db, t.env, 'ninguem@exemplo.test', NOW)).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });
});
