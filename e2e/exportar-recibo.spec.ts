import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { APP_URL, STUB, assinaturaMp, criarConta, entrar, importarRespostas, receber } from './helpers';

test('relatórios: exporta conversas, respostas, lacunas, cobranças e o backup da conta', async ({ page, request }) => {
  const conta = await criarConta(request, 'Loja das Exportações');
  await importarRespostas(request, '### Horário\nAbrimos das 8h às 18h.');
  await receber(request, conta, 'Qual o horário de vocês?', '5521955550001', 'Fabiana Rocha');
  await receber(request, conta, 'Vocês aceitam encomenda de bolo?', '5521955550002', 'Gustavo Neri');

  await entrar(page, conta.email);
  await page.goto('/relatorios.html');
  const baixar = async (item: string) => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar dados da loja' }).click();
    await page.getByRole('menuitem', { name: item }).click();
    const arquivo = await download;
    return { nome: arquivo.suggestedFilename(), texto: readFileSync(await arquivo.path(), 'utf8') };
  };

  const conversas = await baixar('Conversas (CSV)');
  expect(conversas.nome).toBe('dofri-conversas.csv');
  expect(conversas.texto).toContain('Fabiana Rocha');
  expect(conversas.texto).toContain('Gustavo Neri');
  expect((await baixar('Respostas aprovadas (CSV)')).texto).toContain('Horário');
  expect((await baixar('Lacunas (CSV)')).texto).toContain('encomenda de bolo');
  expect((await baixar('Cobranças (CSV)')).texto.split('\n').filter(Boolean)).toHaveLength(1);

  const backup = await baixar('Backup completo da conta (JSON)');
  const dados = JSON.parse(backup.texto) as { negocio: { nome: string }; conversas: unknown[]; respostas: unknown[] };
  expect(dados.negocio.nome).toBe('Loja das Exportações');
  expect(dados.conversas).toHaveLength(2);
  expect(dados.respostas).toHaveLength(1);
  expect(backup.texto).not.toMatch(/password|senha-e2e|tokenHash/i);
});

test('plano: cancelar cobrança aberta pede confirmação, mantém o pago e o recibo abre', async ({ page, request }) => {
  const conta = await criarConta(request, 'Loja do Recibo');
  await entrar(page, conta.email);

  const criar = async (corpo: object) => ((await (await page.request.post('/api/plano/cobrancas', { data: corpo })).json()) as { chargeId: string }).chargeId;
  const aberta = await criar({ planId: 'balcao', mode: 'avista' });
  const parcial = await criar({ planId: 'loja', mode: 'parcial', partialReais: 50 });
  const pagamento = `rec-${Date.now()}`;
  await request.post(`${STUB}/_payments`, { data: { id: pagamento, chargeId: parcial, amount: 50 } });
  const hook = await request.post(`/api/webhooks/mercadopago?data.id=${pagamento}`, {
    headers: { 'x-signature': assinaturaMp(pagamento, 'req-rec'), 'x-request-id': 'req-rec' },
    data: { type: 'payment', data: { id: pagamento } },
  });
  expect(hook.status()).toBe(200);

  await page.goto('/plano.html');
  const historico = page.locator('#historico-lista');
  await expect(historico.locator('.cobranca')).toHaveCount(2);

  // sem pagamento não há recibo; a cobrança aberta pode ser cancelada depois de confirmar no modal do produto
  const cartaoAberto = historico.locator('.cobranca', { hasText: 'Aguardando pagamento' });
  await expect(cartaoAberto.getByRole('link', { name: /Ver recibo/ })).toHaveCount(0);
  await cartaoAberto.getByRole('button', { name: 'Cancelar cobrança' }).click();
  const modal = page.getByRole('alertdialog');
  await expect(modal).toContainText('Nada foi cobrado até agora');
  await modal.getByRole('button', { name: 'Manter cobrança' }).click();
  await expect(cartaoAberto).toContainText('Aguardando pagamento');
  await cartaoAberto.getByRole('button', { name: 'Cancelar cobrança' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar cobrança' }).click();
  await expect(historico.locator('.cobranca', { hasText: 'Cancelada' })).toHaveCount(1);

  // a cobrança parcial cancelada continua com o pagamento e com recibo
  const plano = (await (await page.request.get('/api/plano')).json()) as { cobrancas: { id: string; status: string; pagoCentavos: number }[] };
  expect(plano.cobrancas.find((c) => c.id === aberta)?.status).toBe('cancelada');
  expect(plano.cobrancas.find((c) => c.id === parcial)).toMatchObject({ status: 'parcial', pagoCentavos: 5000 });

  await historico.locator('.cobranca', { hasText: 'Pago parcialmente' }).getByRole('link', { name: /Ver recibo/ }).click();
  await expect(page.getByRole('heading', { name: /Recibo do plano Loja/ })).toBeVisible();
  await expect(page.locator('.recibo-tabela caption')).toHaveText('Pagamentos aprovados');
  await expect(page.locator('#r-totais')).toContainText('Total pago');
  await expect(page.locator('#r-totais')).toContainText('Saldo em aberto');
  await expect(page.getByRole('button', { name: 'Imprimir recibo' })).toBeVisible();

  // recibo de cobrança sem pagamento mostra o aviso, nunca uma página vazia
  await page.goto(`/recibo.html?id=${aberta}`);
  await expect(page.locator('#recibo-erro')).toContainText('Recibo indisponível');
});

test('isolamento: recibo, exportação e cancelamento de outro negócio respondem 404', async ({ browser, request }) => {
  const dona = await criarConta(request, 'Loja Dona');
  const cobranca = ((await (await request.post('/api/plano/cobrancas', { data: { planId: 'balcao', mode: 'avista' } })).json()) as { chargeId: string }).chargeId;
  expect(dona.businessId).toBeTruthy();

  const contexto = await browser.newContext({ baseURL: APP_URL });
  const intruso = await criarConta(contexto.request, 'Loja Intrusa');
  expect(intruso.businessId).not.toBe(dona.businessId);
  expect((await contexto.request.post(`/api/plano/cobrancas/${cobranca}/cancelar`)).status()).toBe(404);
  expect((await contexto.request.get(`/api/plano/cobrancas/${cobranca}/recibo`)).status()).toBe(404);
  expect(await (await contexto.request.get('/api/exportar/cobrancas.csv')).text()).not.toContain(cobranca);
  await contexto.close();
});
