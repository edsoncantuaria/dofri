import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { passwordResets } from '../../src/db/schema';
import { app } from '../../src/index';
import { NOW, createBusiness } from '../helpers/fixtures';
import { createTestDb, type TestDb } from '../helpers/db';
import { mailBody, startSmtp, type FakeSmtp } from '../helpers/smtp-server';

let t: TestDb;
let server: FakeSmtp;
const EMAIL = 'carla@exemplo.test';

const call = (path: string, body: unknown, env: Partial<TestDb['env']> = {}) =>
  app.request(`http://localhost:8789/api/auth${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, { ...t.env, ...env });
const smtp = () => ({ SMTP_HOST: '127.0.0.1', SMTP_PORT: String(server.port), SMTP_FROM: 'avisos@exemplo.test' });

beforeEach(async () => {
  server = await startSmtp();
  t = await createTestDb();
  await createBusiness(t.db, EMAIL, NOW);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await server.close();
  await t.close();
});

describe('recuperação de senha por SMTP', () => {
  it('envia o link por e-mail, sem devolvê-lo ao navegador, e o link troca a senha', async () => {
    const res = await call('/esqueci', { email: EMAIL }, smtp());
    expect([res.status, await res.json()]).toEqual([200, { ok: true }]);
    const token = /redefinir=([\w-]+)/.exec(mailBody(server.mails[0]?.data ?? ''))?.[1] ?? '';
    expect((await call('/redefinir', { token, senha: 'nova-senha-123' })).status).toBe(200);
    expect((await call('/entrar', { email: EMAIL, senha: 'nova-senha-123' })).status).toBe(200);
  });

  it('envio recusado responde 503 e não deixa token no banco', async () => {
    await server.close();
    server = await startSmtp('RCPT');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await call('/esqueci', { email: EMAIL }, smtp());
    expect([res.status, await res.json()]).toEqual([503, { erro: 'email_indisponivel' }]);
    expect(await t.db.select().from(passwordResets).all()).toEqual([]);
  });

  it('sem APP_URL não monta link: 503', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect((await call('/esqueci', { email: EMAIL }, { ...smtp(), APP_URL: '' })).status).toBe(503);
    expect(server.mails).toHaveLength(0);
  });

  it('limita pedidos repetidos para o mesmo e-mail', async () => {
    for (let i = 0; i < 5; i += 1) expect((await call('/esqueci', { email: EMAIL }, smtp())).status).toBe(200);
    expect((await call('/esqueci', { email: EMAIL }, smtp())).status).toBe(429);
    expect(server.mails).toHaveLength(5);
  });

  it('limita por IP: muitos e-mails diferentes e muitos tokens errados do mesmo endereço', async () => {
    for (let i = 0; i < 20; i += 1) expect((await call('/esqueci', { email: `x${i}@exemplo.test` }, smtp())).status).toBe(200);
    expect((await call('/esqueci', { email: 'outro@exemplo.test' }, smtp())).status).toBe(429);
    const errado = { token: 'token-que-nao-existe-123456', senha: 'nova-senha-123' };
    for (let i = 0; i < 10; i += 1) expect((await call('/redefinir', errado)).status).toBe(400);
    expect((await call('/redefinir', errado)).status).toBe(429);
  });
});
