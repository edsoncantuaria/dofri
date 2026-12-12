import { expect, test } from '@playwright/test';
import { STUB, assinaturaMp, criarConta, entrar } from './helpers';

test('plano: parcelado em 3× abre o checkout, o webhook confirma e o histórico mostra pago', async ({ page, request }) => {
  const conta = await criarConta(request, 'Loja do Plano');
  await entrar(page, conta.email);
  await page.goto('/plano.html');
  await expect(page.locator('#aviso-config')).toBeHidden();

  await page.click('[data-plano="loja"]');
  await page.click('[data-mod="parcelado"]');
  await page.getByRole('button', { name: 'Número de parcelas' }).click();
  await page.getByRole('option', { name: /3× de/ }).click();
  await expect(page.locator('.tabela-parcelas tbody tr')).toHaveCount(3);
  await expect(page.locator('.tabela-parcelas tbody tr').first()).toContainText('R$ 49,68');
  await page.click('#btn-pagar');
  await page.waitForURL(/\/checkout\//);
  await expect(page.locator('h1')).toContainText('Checkout Pro');

  const plano = (await (await page.request.get('/api/plano')).json()) as { cobrancas: { id: string; modalidade: string }[] };
  const cobranca = plano.cobrancas[0];
  expect(cobranca?.modalidade).toBe('Parcelado em 3×');
  const pagamentoId = `pay-${Date.now()}`;
  await request.post(`${STUB}/_payments`, { data: { id: pagamentoId, chargeId: cobranca?.id, amount: 149 } });

  const hook = (assinatura: string) =>
    request.post(`/api/webhooks/mercadopago?data.id=${pagamentoId}`, {
      headers: { 'x-signature': assinatura, 'x-request-id': 'req-e2e' },
      data: { type: 'payment', data: { id: pagamentoId } },
    });
  expect((await hook('ts=1,v1=invalida')).status()).toBe(401);
  expect((await hook(assinaturaMp(pagamentoId, 'req-e2e'))).status()).toBe(200);

  await page.goto('/plano.html?pagamento=ok');
  await expect(page.locator('#retorno-pagamento')).toContainText('Pagamento recebido');
  await expect(page.locator('#historico-lista')).toContainText('Pago');
  await expect(page.locator('#chip-plano-atual')).toContainText('Plano Loja');
});

test('plano: pagamento parcial registra o saldo e permite pagar o resto', async ({ page, request }) => {
  const conta = await criarConta(request, 'Loja Parcial');
  await entrar(page, conta.email);
  await page.goto('/plano.html');
  await page.click('[data-plano="balcao"]');
  await page.click('[data-mod="parcial"]');

  await page.fill('#inp-parcial', '5');
  await expect(page.locator('#btn-pagar')).toBeDisabled();
  await page.fill('#inp-parcial', '40');
  await expect(page.locator('#saldo-parcial')).toContainText('saldo de R$ 49,00');
  await page.click('#btn-pagar');
  await page.waitForURL(/\/checkout\//);

  const plano = (await (await page.request.get('/api/plano')).json()) as { cobrancas: { id: string }[] };
  const id = plano.cobrancas[0]?.id;
  await request.post(`${STUB}/_payments`, { data: { id: `parcial-${id}`, chargeId: id, amount: 40 } });
  const res = await request.post(`/api/webhooks/mercadopago?data.id=parcial-${id}`, {
    headers: { 'x-signature': assinaturaMp(`parcial-${id}`, 'req-p'), 'x-request-id': 'req-p' },
    data: { type: 'payment', data: { id: `parcial-${id}` } },
  });
  expect(res.status()).toBe(200);

  await page.goto('/plano.html');
  await expect(page.locator('#historico-lista')).toContainText('Pago parcialmente');
  await expect(page.locator('#chip-plano-atual')).toContainText('saldo pendente');
  await page.getByRole('button', { name: /Pagar saldo de R\$ 49,00/ }).click();
  await page.waitForURL(/\/checkout\//);
});
