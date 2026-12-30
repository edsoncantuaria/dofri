import type { Context } from 'hono';
import type { ZodType, ZodTypeDef } from 'zod';
import type { AppBindings } from '../env';

type Ctx = Context<AppBindings>;

/** Lê e valida o corpo JSON; devolve a resposta 400 pronta quando inválido. */
export async function readBody<T>(c: Ctx, schema: ZodType<T, ZodTypeDef, unknown>): Promise<{ data: T } | { response: Response }> {
  const raw = await c.req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { data: parsed.data };
  const detalhes = parsed.error.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message }));
  return { response: c.json({ erro: 'dados_invalidos', detalhes }, 400) };
}

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;

function isIp(value: string): boolean {
  if (IPV4.test(value)) return true;
  if (!value.includes(':') || !/^[0-9a-f:.]+$/i.test(value)) return false;
  try {
    new URL(`http://[${value}]`);
    return true;
  } catch {
    return false;
  }
}

/** `cf-connecting-ip` (posto pela Cloudflare); senão o IP válido mais à direita de `x-forwarded-for`. */
export function clientIp(c: Ctx): string {
  const direct = c.req.header('cf-connecting-ip')?.trim();
  if (direct && isIp(direct)) return direct;
  const forwarded = (c.req.header('x-forwarded-for') ?? '').split(',').map((part) => part.trim());
  return forwarded.reverse().find(isIp) ?? 'local';
}
