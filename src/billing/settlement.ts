import { and, eq, sql } from 'drizzle-orm';
import type { AppDb } from '../db/client';
import { businesses, charges, payments } from '../db/schema';
import { newId } from '../lib/crypto';
import type { MpPayment } from './mercadopago';

/** Estados do Mercado Pago que desfazem um pagamento já aprovado. */
const REVERSED = new Set(['refunded', 'charged_back', 'cancelled']);

/** A cobrança vale a soma dos pagamentos aprovados: repetir ou reordenar webhooks não muda o total. */
async function settle(db: AppDb, chargeId: string): Promise<void> {
  const charge = await db.select().from(charges).where(eq(charges.id, chargeId)).get();
  if (!charge) return;
  const sum = await db
    .select({ total: sql<number>`coalesce(sum(${payments.amountCents}), 0)` })
    .from(payments)
    .where(and(eq(payments.chargeId, chargeId), eq(payments.status, 'approved')))
    .get();
  const paid = sum?.total ?? 0;
  // Cobrança cancelada continua cancelada: um pagamento tardio entra no total pago, mas não a reabre.
  const status = charge.status === 'cancelada' ? 'cancelada' : paid >= charge.totalCents ? 'pago' : paid > 0 ? 'parcial' : 'pendente';
  await db.update(charges).set({ paidCents: paid, status }).where(eq(charges.id, chargeId));
  const planStatus = paid >= charge.totalCents ? 'ativo' : paid > 0 ? 'saldo_pendente' : 'sem_plano';
  await db
    .update(businesses)
    .set({ planId: paid > 0 ? charge.planId : null, planStatus })
    .where(eq(businesses.id, charge.businessId));
}

/** Registra o estado de um pagamento relido na API (idempotente por id do provedor). */
export async function applyPayment(db: AppDb, payment: MpPayment, now: number): Promise<'aplicado' | 'estornado' | 'duplicado' | 'ignorado'> {
  const approved = payment.status === 'approved';
  const known = await db.select().from(payments).where(eq(payments.providerPaymentId, payment.id)).get();
  if (!known) {
    if (!approved) return 'ignorado';
    const charge = await db.select().from(charges).where(eq(charges.id, payment.externalReference)).get();
    if (!charge) return 'ignorado';
    await db
      .insert(payments)
      .values({ id: newId(), chargeId: charge.id, providerPaymentId: payment.id, amountCents: payment.amountCents, status: payment.status, createdAt: now })
      .onConflictDoNothing();
    await settle(db, charge.id);
    return 'aplicado';
  }
  if (!approved && !REVERSED.has(payment.status)) return 'ignorado';
  if (known.status === payment.status && known.amountCents === payment.amountCents) return 'duplicado';
  await db.update(payments).set({ status: payment.status, amountCents: payment.amountCents }).where(eq(payments.id, known.id));
  await settle(db, known.chargeId);
  return approved ? 'aplicado' : 'estornado';
}
