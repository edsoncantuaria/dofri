import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { PLANS } from '../billing/plans';
import { cancelCharge, chargeInput, createCharge, getReceipt, listCharges, payBalance } from '../billing/service';
import { isConfigured } from '../billing/mercadopago';
import { getDb } from '../db/client';
import { businesses } from '../db/schema';
import type { AppBindings } from '../env';
import { readBody } from './http';

export const planRoutes = new Hono<AppBindings>();

planRoutes.get('/', async (c) => {
  const db = getDb(c.env.DB);
  const { businessId } = c.get('user');
  const business = await db.select().from(businesses).where(eq(businesses.id, businessId)).get();
  const cobrancas = await listCharges(db, businessId);
  return c.json({
    planos: PLANS,
    cobrancas,
    pagamentoConfigurado: isConfigured(c.env),
    atual: business?.planId ? { planId: business.planId, status: business.planStatus } : null,
  });
});

planRoutes.post('/cobrancas', async (c) => {
  const body = await readBody(c, chargeInput);
  if ('response' in body) return body.response;
  const result = await createCharge(getDb(c.env.DB), c.env, c.get('user').businessId, body.data, Date.now());
  if (!result.ok) return c.json({ erro: result.error }, result.error === 'checkout_indisponivel' ? 502 : 400);
  return c.json(result, 201);
});

planRoutes.post('/cobrancas/:id/saldo', async (c) => {
  const result = await payBalance(getDb(c.env.DB), c.env, c.get('user').businessId, c.req.param('id'));
  if (!result.ok) return c.json({ erro: result.error }, result.error === 'checkout_indisponivel' ? 502 : 404);
  return c.json(result);
});

planRoutes.post('/cobrancas/:id/cancelar', async (c) => {
  const result = await cancelCharge(getDb(c.env.DB), c.get('user').businessId, c.req.param('id'));
  if (result === 'nao_encontrada') return c.json({ erro: 'nao_encontrada' }, 404);
  if (result !== 'cancelada') return c.json({ erro: result }, 409);
  return c.json({ ok: true });
});

planRoutes.get('/cobrancas/:id/recibo', async (c) => {
  const receipt = await getReceipt(getDb(c.env.DB), c.get('user').businessId, c.req.param('id'));
  if (!receipt) return c.json({ erro: 'nao_encontrada' }, 404);
  return c.json(receipt, 200, { 'cache-control': 'no-store' });
});
