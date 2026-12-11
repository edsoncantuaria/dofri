import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyPayment, createCharge, listCharges, payBalance } from '../../src/billing/service';
import { businesses } from '../../src/db/schema';
import { NOW, createBusiness } from '../helpers/fixtures';
import { createTestDb, type TestDb } from '../helpers/db';

let t: TestDb;
let businessId: string;

beforeEach(async () => {
  t = await createTestDb({ MERCADOPAGO_ACCESS_TOKEN: 'token-de-teste', MERCADOPAGO_WEBHOOK_SECRET: 'segredo-mp' });
  businessId = (await createBusiness(t.db)).businessId;
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const stubPreference = () =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(
    async () => new Response(JSON.stringify({ id: 'pref-1', init_point: 'https://mp.test/checkout/pref-1' }), { status: 201 }),
  );

describe('cobranças', () => {
  it('parcelado envia installments ao Checkout Pro e guarda a cobrança', async () => {
    const spy = stubPreference();
    const result = await createCharge(t.db, t.env, businessId, { planId: 'loja', mode: 'parcelado', installments: 6 }, NOW);
    expect(result).toMatchObject({ ok: true, configured: true, checkoutUrl: 'https://mp.test/checkout/pref-1', dueNowCents: 14900, balanceCents: 0 });
    const sent = JSON.parse(String((spy.mock.calls[0]?.[1] as RequestInit).body)) as {
      payment_methods: { installments: number };
      external_reference: string;
    };
    expect(sent.payment_methods.installments).toBe(6);
    expect((await listCharges(t.db, businessId))[0]).toMatchObject({ plano: 'Loja', modalidade: 'Parcelado em 6×', status: 'pendente' });
  });

  it('metade agora deixa saldo registrado e valores inválidos são recusados sem chamar o provedor', async () => {
    const spy = stubPreference();
    expect(await createCharge(t.db, t.env, businessId, { planId: 'loja', mode: 'metade' }, NOW)).toMatchObject({ dueNowCents: 7450, balanceCents: 7450 });
    spy.mockClear();
    expect(await createCharge(t.db, t.env, businessId, { planId: 'loja', mode: 'parcelado', installments: 1 }, NOW)).toEqual({ ok: false, error: 'parcelas_invalidas' });
    expect(await createCharge(t.db, t.env, businessId, { planId: 'loja', mode: 'parcial', partialReais: 5 }, NOW)).toEqual({ ok: false, error: 'valor_parcial_invalido' });
    expect(await createCharge(t.db, t.env, businessId, { planId: 'nao-existe', mode: 'avista' }, NOW)).toEqual({ ok: false, error: 'plano_inexistente' });
    expect(spy).not.toHaveBeenCalled();
  });

  it('sem token do Mercado Pago a cobrança fica registrada e não há checkout', async () => {
    const result = await createCharge(t.db, { ...t.env, MERCADOPAGO_ACCESS_TOKEN: undefined }, businessId, { planId: 'balcao', mode: 'avista' }, NOW);
    expect(result).toMatchObject({ ok: true, configured: false, checkoutUrl: null });
  });

  it('falha do provedor vira checkout_indisponivel', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
    expect(await createCharge(t.db, t.env, businessId, { planId: 'loja', mode: 'avista' }, NOW)).toEqual({ ok: false, error: 'checkout_indisponivel' });
  });
});

describe('confirmação de pagamento', () => {
  it('pagamento parcial deixa saldo pendente; o saldo pago depois quita e ativa o plano; repetir o webhook não soma duas vezes', async () => {
    stubPreference();
    const created = await createCharge(t.db, t.env, businessId, { planId: 'loja', mode: 'parcial', partialReais: 50 }, NOW);
    if (!created.ok) throw new Error(created.error);
    const pay = (id: string, amountCents: number) =>
      applyPayment(t.db, { id, status: 'approved', externalReference: created.chargeId, amountCents }, NOW + 1000);

    expect(await pay('mp-1', 5000)).toBe('aplicado');
    expect(await pay('mp-1', 5000)).toBe('duplicado');
    let [charge] = await listCharges(t.db, businessId);
    expect(charge).toMatchObject({ status: 'parcial', pagoCentavos: 5000, restanteCentavos: 9900 });
    let business = await t.db.select().from(businesses).where(eq(businesses.id, businessId)).get();
    expect(business?.planStatus).toBe('saldo_pendente');

    expect(await payBalance(t.db, t.env, businessId, created.chargeId)).toMatchObject({ ok: true, dueNowCents: 9900 });
    expect(await pay('mp-2', 9900)).toBe('aplicado');
    [charge] = await listCharges(t.db, businessId);
    expect(charge).toMatchObject({ status: 'pago', restanteCentavos: 0 });
    business = await t.db.select().from(businesses).where(eq(businesses.id, businessId)).get();
    expect(business).toMatchObject({ planId: 'loja', planStatus: 'ativo' });
    expect(await payBalance(t.db, t.env, businessId, created.chargeId)).toEqual({ ok: false, error: 'plano_inexistente' });
  });

  it('ignora pagamento não aprovado ou de cobrança desconhecida', async () => {
    expect(await applyPayment(t.db, { id: 'x', status: 'pending', externalReference: 'a', amountCents: 1 }, NOW)).toBe('ignorado');
    expect(await applyPayment(t.db, { id: 'y', status: 'approved', externalReference: 'nao-existe', amountCents: 1 }, NOW)).toBe('ignorado');
  });

  it('não deixa um negócio pagar o saldo de cobrança de outro', async () => {
    stubPreference();
    const created = await createCharge(t.db, t.env, businessId, { planId: 'loja', mode: 'metade' }, NOW);
    if (!created.ok) throw new Error(created.error);
    const outro = (await createBusiness(t.db, 'outro@exemplo.test')).businessId;
    expect(await payBalance(t.db, t.env, outro, created.chargeId)).toEqual({ ok: false, error: 'plano_inexistente' });
  });
});

describe('estorno e checkout sem confirmação', () => {
  it('pagamento estornado volta a cobrança para pendente e tira o plano', async () => {
    stubPreference();
    const created = await createCharge(t.db, t.env, businessId, { planId: 'loja', mode: 'avista' }, NOW);
    if (!created.ok) throw new Error(created.error);
    const payment = { id: 'mp-9', externalReference: created.chargeId, amountCents: 14900 };
    expect(await applyPayment(t.db, { ...payment, status: 'approved' }, NOW)).toBe('aplicado');
    expect(await applyPayment(t.db, { ...payment, status: 'refunded' }, NOW + 1)).toBe('estornado');
    expect((await listCharges(t.db, businessId))[0]).toMatchObject({ status: 'pendente', pagoCentavos: 0 });
    const business = await t.db.select().from(businesses).where(eq(businesses.id, businessId)).get();
    expect(business).toMatchObject({ planId: null, planStatus: 'sem_plano' });
  });

  it('sem o segredo do webhook não abre checkout', async () => {
    const spy = stubPreference();
    const result = await createCharge(t.db, { ...t.env, MERCADOPAGO_WEBHOOK_SECRET: undefined }, businessId, { planId: 'loja', mode: 'avista' }, NOW);
    expect(result).toMatchObject({ configured: false, checkoutUrl: null });
    expect(spy).not.toHaveBeenCalled();
  });
});
