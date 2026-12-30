import { and, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb } from '../db/client';
import { businesses, loginAttempts, passwordResets, sessions, templates, users } from '../db/schema';
import type { Env, SessionUser } from '../env';
import { hashPassword, newId, randomToken, sha256Hex, verifyPassword } from '../lib/crypto';
import { DAY, HOUR, MINUTE } from '../lib/time';
import { createDefaultAssistant } from '../services/assistant';
import { mailTransport, sendMail } from '../mail';

export const SESSION_TTL = 14 * DAY;
const RESET_TTL = HOUR;
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW = 15 * MINUTE;
/* Tetos só por IP, mais folgados: várias contas podem sair pelo mesmo endereço. */
const MAX_FORGOT_PER_IP = 20;
const MAX_RESET_FAILURES_PER_IP = 10;

const password = z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres.').max(200);

export const registerInput = z.object({
  negocio: z.string().trim().min(2).max(80),
  nome: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email().max(120),
  senha: password,
});
export const loginInput = z.object({ email: z.string().trim().toLowerCase().email(), senha: z.string().min(1).max(200) });
export const forgotInput = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetInput = z.object({ token: z.string().min(20).max(200), senha: password });

export type RegisterInput = z.infer<typeof registerInput>;

async function startSession(db: AppDb, userId: string, now: number): Promise<string> {
  const token = randomToken();
  await db.insert(sessions).values({
    tokenHash: await sha256Hex(token),
    userId,
    expiresAt: now + SESSION_TTL,
    createdAt: now,
  });
  return token;
}

export async function register(
  db: AppDb,
  input: RegisterInput,
  now: number,
): Promise<{ token: string } | { error: 'email_em_uso' }> {
  const taken = await db.select({ id: users.id }).from(users).where(eq(users.email, input.email)).get();
  if (taken) return { error: 'email_em_uso' };
  const businessId = newId();
  const userId = newId();
  await db.insert(businesses).values({ id: businessId, name: input.negocio, createdAt: now });
  await db.insert(users).values({
    id: userId,
    businessId,
    email: input.email,
    name: input.nome,
    passwordHash: await hashPassword(input.senha),
    createdAt: now,
  });
  await createDefaultAssistant(db, businessId, input.negocio, input.nome);
  await db.insert(templates).values({
    id: newId(),
    businessId,
    name: 'Retomar conversa',
    body: `Olá, {{nome}}! Aqui é do ${input.negocio}. O atendimento pode continuar por aqui?`,
  });
  return { token: await startSession(db, userId, now) };
}

async function throttled(db: AppDb, key: string, now: number, max = MAX_ATTEMPTS): Promise<boolean> {
  const row = await db.select().from(loginAttempts).where(eq(loginAttempts.key, key)).get();
  return !!row && now - row.windowStart < ATTEMPT_WINDOW && row.count >= max;
}

async function recordFailure(db: AppDb, key: string, now: number): Promise<void> {
  const row = await db.select().from(loginAttempts).where(eq(loginAttempts.key, key)).get();
  if (!row || now - row.windowStart >= ATTEMPT_WINDOW) {
    await db.insert(loginAttempts).values({ key, count: 1, windowStart: now }).onConflictDoUpdate({
      target: loginAttempts.key,
      set: { count: 1, windowStart: now },
    });
    return;
  }
  await db.update(loginAttempts).set({ count: row.count + 1 }).where(eq(loginAttempts.key, key));
}

export async function login(
  db: AppDb,
  input: z.infer<typeof loginInput>,
  ip: string,
  now: number,
): Promise<{ token: string } | { error: 'credenciais_invalidas' | 'muitas_tentativas' }> {
  const key = `${ip}:${input.email}`;
  if (await throttled(db, key, now)) return { error: 'muitas_tentativas' };
  const user = await db.select().from(users).where(eq(users.email, input.email)).get();
  const valid = user ? await verifyPassword(input.senha, user.passwordHash) : false;
  if (!user || !valid) {
    await recordFailure(db, key, now);
    return { error: 'credenciais_invalidas' };
  }
  await db.delete(loginAttempts).where(eq(loginAttempts.key, key));
  return { token: await startSession(db, user.id, now) };
}

export async function logout(db: AppDb, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.tokenHash, await sha256Hex(token)));
}

export async function sessionUser(db: AppDb, token: string, now: number): Promise<SessionUser | null> {
  const row = await db
    .select({ userId: users.id, businessId: users.businessId, name: users.name, email: users.email })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, await sha256Hex(token)), gt(sessions.expiresAt, now)))
    .get();
  return row ?? null;
}

/** Limite de pedidos de redefinição por IP e e-mail, para ninguém encher a caixa de outra pessoa. */
export async function allowReset(db: AppDb, email: string, ip: string, now: number): Promise<boolean> {
  const key = `esqueci:${ip}:${email}`;
  const ipKey = `esqueci-ip:${ip}`;
  if ((await throttled(db, key, now)) || (await throttled(db, ipKey, now, MAX_FORGOT_PER_IP))) return false;
  await recordFailure(db, key, now);
  await recordFailure(db, ipKey, now);
  return true;
}

/**
 * Gera o token de redefinição e envia o link por e-mail. `false` quando o e-mail não pode sair
 * (sem transporte, sem `APP_URL` ou envio recusado); o token não enviado é descartado.
 */
export async function requestReset(db: AppDb, env: Env, email: string, now: number): Promise<boolean> {
  if (!mailTransport(env) || !env.APP_URL) {
    console.error('redefinição de senha indisponível: configure APP_URL e o envio de e-mail (SMTP_* ou N8N_EMAIL_URL)');
    return false;
  }
  const user = await db.select().from(users).where(eq(users.email, email)).get();
  if (!user) return true;
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  await db.insert(passwordResets).values({ tokenHash, userId: user.id, expiresAt: now + RESET_TTL });
  const sent = await sendMail(env, {
    to: user.email,
    subject: 'Redefinir sua senha do Vozra',
    text: `Use este link para escolher uma nova senha (vale por 1 hora e só pode ser usado uma vez):\n${env.APP_URL}/entrar.html?redefinir=${token}`,
  });
  if (!sent) await db.delete(passwordResets).where(eq(passwordResets.tokenHash, tokenHash));
  return sent;
}

export async function resetPassword(
  db: AppDb,
  input: z.infer<typeof resetInput>,
  now: number,
  ip = 'local',
): Promise<'ok' | 'token_invalido' | 'muitas_tentativas'> {
  const ipKey = `redefinir-ip:${ip}`;
  if (await throttled(db, ipKey, now, MAX_RESET_FAILURES_PER_IP)) return 'muitas_tentativas';
  const hash = await sha256Hex(input.token);
  const row = await db
    .select()
    .from(passwordResets)
    .where(and(eq(passwordResets.tokenHash, hash), isNull(passwordResets.usedAt), gt(passwordResets.expiresAt, now)))
    .get();
  if (!row) {
    await recordFailure(db, ipKey, now);
    return 'token_invalido';
  }
  await db.update(passwordResets).set({ usedAt: now }).where(eq(passwordResets.tokenHash, hash));
  await db.update(users).set({ passwordHash: await hashPassword(input.senha) }).where(eq(users.id, row.userId));
  await db.delete(sessions).where(eq(sessions.userId, row.userId));
  return 'ok';
}
