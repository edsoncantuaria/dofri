import { describe, expect, it } from 'vitest';
import { amountDueNow, splitInstallments } from '../../src/billing/plans';
import { verifyWebhookSignature } from '../../src/billing/mercadopago';
import { hmacSha256Hex } from '../../src/lib/crypto';

describe('parcelas', () => {
  it('a soma das parcelas fecha exatamente no total, com o resto na primeira', () => {
    for (const n of [2, 3, 7, 12]) {
      const parts = splitInstallments(14900, n);
      expect(parts).toHaveLength(n);
      expect(parts.reduce((s, p) => s + p.centavos, 0)).toBe(14900);
    }
    expect(splitInstallments(10000, 3).map((p) => p.centavos)).toEqual([3334, 3333, 3333]);
  });
});

describe('quanto cobrar agora', () => {
  it('à vista e parcelado cobram o total; metade cobra metade arredondada para cima', () => {
    expect(amountDueNow(14900, 'avista', {})).toEqual({ dueNowCents: 14900, installments: 1 });
    expect(amountDueNow(14900, 'parcelado', { installments: 6 })).toEqual({ dueNowCents: 14900, installments: 6 });
    expect(amountDueNow(8901, 'metade', {})).toEqual({ dueNowCents: 4451, installments: 1 });
  });

  it('parcelas fora de 2–12 são recusadas', () => {
    for (const installments of [1, 13, 2.5, undefined]) {
      expect(amountDueNow(14900, 'parcelado', { installments })).toEqual({ error: 'parcelas_invalidas' });
    }
  });

  it('pagamento parcial exige mínimo de R$ 10 e valor menor que o total', () => {
    expect(amountDueNow(14900, 'parcial', { partialCents: 5000 })).toEqual({ dueNowCents: 5000, installments: 1 });
    expect(amountDueNow(14900, 'parcial', { partialCents: 999 })).toEqual({ error: 'valor_parcial_invalido' });
    expect(amountDueNow(14900, 'parcial', { partialCents: 14900 })).toEqual({ error: 'valor_parcial_invalido' });
    expect(amountDueNow(14900, 'parcial', {})).toEqual({ error: 'valor_parcial_invalido' });
  });
});

describe('assinatura do webhook do Mercado Pago', () => {
  const secret = 'segredo-do-webhook';
  const sign = async (dataId: string, requestId: string, ts: string) =>
    `ts=${ts},v1=${await hmacSha256Hex(secret, `id:${dataId};request-id:${requestId};ts:${ts};`)}`;

  it('aceita assinatura válida e normaliza o id para minúsculas', async () => {
    const signature = await sign('abc123', 'req-1', '1700000000');
    expect(await verifyWebhookSignature(secret, { signature, requestId: 'req-1', dataId: 'ABC123' })).toBe(true);
  });

  it('recusa assinatura adulterada, de outro pagamento ou ausente', async () => {
    const signature = await sign('123', 'req-1', '1700000000');
    expect(await verifyWebhookSignature(secret, { signature, requestId: 'req-1', dataId: '999' })).toBe(false);
    expect(await verifyWebhookSignature(secret, { signature: signature.slice(0, -2) + 'aa', requestId: 'req-1', dataId: '123' })).toBe(false);
    expect(await verifyWebhookSignature(secret, { signature: null, requestId: 'req-1', dataId: '123' })).toBe(false);
    expect(await verifyWebhookSignature(secret, { signature: 'lixo', requestId: null, dataId: '123' })).toBe(false);
  });
});
