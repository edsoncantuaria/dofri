import { desc, eq, and } from 'drizzle-orm';
import { z } from 'zod';
import type { AppDb } from '../db/client';
import { charges } from '../db/schema';
import type { Env } from '../env';
import { newId } from '../lib/crypto';
import { formatDay } from '../lib/time';
import { createPreference, isConfigured } from './mercadopago';
import { PLANS, amountDueNow, type PlanPaymentError } from './plans';

export const chargeInput = z.object({
  planId: z.string(),
  mode: z.enum(['avista', 'parcelado', 'metade', 'parcial']),
  installments: z.number().int().optional(),
  partialReais: z.number().positive().optional(),
});

export type ChargeInput = z.infer<typeof chargeInput>;

export type ChargeResult =
  | { ok: true; chargeId: string; configured: boolean; checkoutUrl: string | null; dueNowCents: number; balanceCents: number }
  | { ok: false; error: PlanPaymentError | 'plano_inexistente' | 'checkout_indisponivel' };

export async function createCharge(
  db: AppDb,
  env: Env,
  businessId: string,
  input: ChargeInput,
  now: number,
): Promise<ChargeResult> {
  const plan = PLANS.find((p) => p.id === input.planId);
  if (!plan) return { ok: false, error: 'plano_inexistente' };
  const due = amountDueNow(plan.precoCentavos, input.mode, {
    installments: input.installments,
    partialCents: input.partialReais === undefined ? undefined : Math.round(input.partialReais * 100),
  });
  if ('error' in due) return { ok: false, error: due.error };
  const chargeId = newId();
  await db.insert(charges).values({
    id: chargeId,
    businessId,
    planId: plan.id,
    mode: input.mode,
    installments: due.installments,
    totalCents: plan.precoCentavos,
    dueNowCents: due.dueNowCents,
    status: 'pendente',
    createdAt: now,
  });
  const balanceCents = plan.precoCentavos - due.dueNowCents;
  if (!isConfigured(env)) {
    return { ok: true, chargeId, configured: false, checkoutUrl: null, dueNowCents: due.dueNowCents, balanceCents };
  }
  const preference = await createPreference(env, {
    chargeId,
    title: `Sineta — plano ${plan.nome}`,
    amountCents: due.dueNowCents,
    installments: due.installments,
  });
  if (!preference) return { ok: false, error: 'checkout_indisponivel' };
  await db.update(charges).set({ preferenceId: preference.id, checkoutUrl: preference.checkoutUrl }).where(eq(charges.id, chargeId));
  return { ok: true, chargeId, configured: true, checkoutUrl: preference.checkoutUrl, dueNowCents: due.dueNowCents, balanceCents };
}

export { applyPayment } from './settlement';

export interface ChargeView {
  id: string;
  plano: string;
  modalidade: string;
  parcelas: number;
  totalCentavos: number;
  pagoCentavos: number;
  restanteCentavos: number;
  status: string;
  data: string;
  checkoutUrl: string | null;
}

const MODE_LABEL: Record<string, string> = {
  avista: 'À vista',
  parcelado: 'Parcelado',
  metade: 'Metade agora + resto depois',
  parcial: 'Pagamento parcial',
};

export async function listCharges(db: AppDb, businessId: string): Promise<ChargeView[]> {
  const rows = await db.select().from(charges).where(eq(charges.businessId, businessId)).orderBy(desc(charges.createdAt)).all();
  return rows.map((c) => ({
    id: c.id,
    plano: PLANS.find((p) => p.id === c.planId)?.nome ?? c.planId,
    modalidade: c.mode === 'parcelado' ? `${MODE_LABEL.parcelado} em ${c.installments}×` : (MODE_LABEL[c.mode] ?? c.mode),
    parcelas: c.installments,
    totalCentavos: c.totalCents,
    pagoCentavos: c.paidCents,
    restanteCentavos: c.totalCents - c.paidCents,
    status: c.status,
    data: formatDay(c.createdAt),
    checkoutUrl: c.checkoutUrl,
  }));
}

/** Nova preferência para o saldo de uma cobrança parcial. */
export async function payBalance(db: AppDb, env: Env, businessId: string, chargeId: string): Promise<ChargeResult> {
  const charge = await db
    .select()
    .from(charges)
    .where(and(eq(charges.id, chargeId), eq(charges.businessId, businessId)))
    .get();
  if (!charge || charge.paidCents >= charge.totalCents) return { ok: false, error: 'plano_inexistente' };
  const balanceCents = charge.totalCents - charge.paidCents;
  await db.update(charges).set({ dueNowCents: balanceCents }).where(eq(charges.id, chargeId));
  if (!isConfigured(env)) {
    return { ok: true, chargeId, configured: false, checkoutUrl: null, dueNowCents: balanceCents, balanceCents: 0 };
  }
  const preference = await createPreference(env, { chargeId, title: 'Sineta — saldo do plano', amountCents: balanceCents, installments: 1 });
  if (!preference) return { ok: false, error: 'checkout_indisponivel' };
  await db.update(charges).set({ preferenceId: preference.id, checkoutUrl: preference.checkoutUrl }).where(eq(charges.id, chargeId));
  return { ok: true, chargeId, configured: true, checkoutUrl: preference.checkoutUrl, dueNowCents: balanceCents, balanceCents: 0 };
}
