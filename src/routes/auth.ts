import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { SESSION_COOKIE } from '../auth/middleware';
import {
  SESSION_TTL,
  allowReset,
  forgotInput,
  login,
  loginInput,
  logout,
  register,
  registerInput,
  requestReset,
  resetInput,
  resetPassword,
  sessionUser,
} from '../auth/service';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';
import { clientIp, readBody } from './http';

export const authRoutes = new Hono<AppBindings>();

function startCookie(c: Parameters<typeof setCookie>[0], token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    // Secure sempre que a requisição chegou por https (produção); em http local o navegador descartaria o cookie.
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL / 1000,
  });
}

authRoutes.post('/registrar', async (c) => {
  const body = await readBody(c, registerInput);
  if ('response' in body) return body.response;
  const result = await register(getDb(c.env.DB), body.data, Date.now());
  if ('error' in result) return c.json({ erro: result.error }, 409);
  startCookie(c, result.token);
  return c.json({ ok: true }, 201);
});

authRoutes.post('/entrar', async (c) => {
  const body = await readBody(c, loginInput);
  if ('response' in body) return body.response;
  const result = await login(getDb(c.env.DB), body.data, clientIp(c), Date.now());
  if ('error' in result) return c.json({ erro: result.error }, result.error === 'muitas_tentativas' ? 429 : 401);
  startCookie(c, result.token);
  return c.json({ ok: true });
});

authRoutes.post('/sair', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await logout(getDb(c.env.DB), token);
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.json({ ok: true });
});

authRoutes.post('/esqueci', async (c) => {
  const body = await readBody(c, forgotInput);
  if ('response' in body) return body.response;
  const db = getDb(c.env.DB);
  if (!(await allowReset(db, body.data.email, clientIp(c), Date.now()))) return c.json({ erro: 'muitas_tentativas' }, 429);
  const sent = await requestReset(db, c.env, body.data.email, Date.now());
  return sent ? c.json({ ok: true }) : c.json({ erro: 'email_indisponivel' }, 503);
});

authRoutes.post('/redefinir', async (c) => {
  const body = await readBody(c, resetInput);
  if ('response' in body) return body.response;
  const result = await resetPassword(getDb(c.env.DB), body.data, Date.now(), clientIp(c));
  return result === 'ok' ? c.json({ ok: true }) : c.json({ erro: result }, result === 'muitas_tentativas' ? 429 : 400);
});

/** Estado da sessão sem exigir login: a tela de cadastro usa para saber se já há conta aberta. */
authRoutes.get('/sessao', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  const user = token ? await sessionUser(getDb(c.env.DB), token, Date.now()) : null;
  return c.json({ logado: user !== null });
});
