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

export const clientIp = (c: Ctx): string => c.req.header('cf-connecting-ip') ?? 'local';
