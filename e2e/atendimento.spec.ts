import { expect, test, type Page } from '@playwright/test';
import { APP_URL, STUB, criarConta, importarRespostas, receber, type Conta } from './helpers';

const RESPOSTAS = [
  '### Preços de banho',
  'Banho completo: **R$ 55** (pequeno) e **R$ 95** (grande).',
  '',
  '### Horário de funcionamento',
  'Abrimos de segunda a sábado, das 8h às 18h.',
].join('\n');

let conta: Conta;

test.beforeAll(async ({ browser }) => {
  const contexto = await browser.newContext({ baseURL: APP_URL });
  conta = await criarConta(contexto.request, 'Pet Shop E2E');
  await importarRespostas(contexto.request, RESPOSTAS);
  await contexto.close();
});

test.beforeEach(async ({ page, request }) => {
  await page.context().clearCookies();
  const entrada = await request.post('/api/auth/entrar', { data: { email: conta.email, senha: 'senha-e2e-1234' } });
  expect(entrada.ok()).toBe(true);
  const cookie = (entrada.headers()['set-cookie'] ?? '').split(';')[0] ?? '';
  const [nome, valor] = cookie.split('=');
  await page.context().addCookies([{ name: nome ?? '', value: valor ?? '', url: APP_URL }]);
});

const abrirConversa = async (page: Page, id: string) => {
  await page.goto(`/conversa.html?id=${id}`);
  await expect(page.locator('#conv-mensagens .msg').first()).toBeVisible();
};

test('o bot responde só com a resposta aprovada e mostra a fonte', async ({ request, page }) => {
  const r = await receber(request, conta, 'Quanto custa o banho?', '5521900000001', 'Ana Paula');
  expect(r.sineta).toBe(false);
  expect(r.reply).toContain('R$ 55');
  expect(r.reply).not.toContain('**');
  await abrirConversa(page, r.conversationId);
  await expect(page.locator('.chip-fonte')).toContainText('Fonte: Preços de banho');
});

test('sineta: pedido de humano toca, é assumido, respondido, anotado e resolvido com confirmação', async ({ request, page }) => {
  const r = await receber(request, conta, 'Quero falar com uma pessoa, por favor', '5521900000002', 'Bruno Lima');
  expect(r.sineta).toBe(true);
  await abrirConversa(page, r.conversationId);

  // Resolver não aparece ao lado de Assumir: fica no menu "…" e pede confirmação.
  await expect(page.locator('[data-acao="resolver"]')).toHaveCount(0);
  await page.locator('[data-acao="assumir"]').click();
  await expect(page.locator('[data-acao="resolver"]')).toBeVisible();

  const texto = page.locator('input[id$="-texto"]');
  await texto.fill('Oi, Bruno! Já te ajudo por aqui.');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.locator('#conv-mensagens')).toContainText('Já te ajudo por aqui');
  await expect.poll(async () => ((await (await request.get(`${STUB}/_outbound`)).json()) as { text: string }[]).some((m) => m.text.includes('Já te ajudo'))).toBe(true);

  await page.locator('[data-ferr="mais"]').click();
  await page.locator('[data-trocar-modo]').click();
  await texto.fill('Cliente quer remarcar o banho de sábado.');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.locator('.msg-nota')).toContainText('remarcar o banho');

  await page.locator('[data-acao="resolver"]').click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Resolver conversa' }).click();
  await expect(page.locator('[data-acao="reabrir"]')).toBeVisible();
});

test('devolver para a assistente volta a conversa ao bot', async ({ request, page }) => {
  const r = await receber(request, conta, 'Preciso falar com o gerente', '5521900000003', 'Carlos Souza');
  await abrirConversa(page, r.conversationId);
  await page.locator('[data-acao="assumir"]').click();
  await page.locator('[data-acao="devolver"]').click();
  await expect(page.locator('[data-acao="assumir"]')).toBeVisible();
});

test('busca no servidor por nome e por telefone', async ({ request, page }) => {
  await receber(request, conta, 'Preciso falar com uma pessoa', '5521900000004', 'Zuleica Prado');
  await page.goto('/conversas.html');
  await page.fill('#busca', 'Zuleica');
  await expect(page.locator('[data-conv-id]')).toHaveCount(1);
  await expect(page.locator('[data-conv-id]')).toContainText('Zuleica');
  await page.fill('#busca', '900000004');
  await expect(page.locator('[data-conv-id]')).toHaveCount(1);
  await page.fill('#busca', 'ninguem-com-esse-nome');
  await expect(page.locator('[data-conv-id]')).toHaveCount(0);
});

test('pergunta sem resposta vira lacuna e, ao virar resposta, o bot passa a responder', async ({ request, page }) => {
  const pergunta = 'Vocês aceitam coelho e hamster?';
  const r1 = await receber(request, conta, pergunta, '5521900000005', 'Dani Rocha');
  expect(r1.sineta).toBe(true);
  await receber(request, conta, pergunta, '5521900000006', 'Edu Rocha');

  await page.goto('/lacunas.html');
  const card = page.locator('[data-lacuna-card]', { hasText: 'coelho' });
  await expect(card).toContainText('2');
  await card.locator('[data-virar]').click();
  await page.fill('#vr-md', 'Atendemos coelhos e hamsters às quartas, com hora marcada.');
  await page.getByRole('button', { name: 'Aprovar e remover lacuna' }).click();
  await expect(page.locator('[data-lacuna-card]', { hasText: 'coelho' })).toHaveCount(0);

  const depois = await receber(request, conta, 'Aceitam coelho?', '5521900000007', 'Fabi Rocha');
  expect(depois.sineta).toBe(false);
  expect(depois.reply).toContain('coelhos e hamsters');
});

test('regra de sineta não vira lacuna', async ({ request, page }) => {
  await receber(request, conta, 'Quero reclamar do atendimento de ontem', '5521900000008', 'Gabi Neves');
  await page.goto('/lacunas.html');
  await expect(page.locator('[data-lacuna-card]', { hasText: 'reclamar' })).toHaveCount(0);
});

test('chat de teste usa o mesmo motor e não aparece nas conversas', async ({ page }) => {
  await page.goto('/testar.html');
  await page.fill('#sim-input', 'Qual o horário de funcionamento?');
  await page.click('#sim-form button[type=submit]');
  await expect(page.locator('#sim-mensagens')).toContainText('das 8h às 18h');
  await page.fill('#sim-input', 'Vocês vendem aquário?');
  await page.click('#sim-form button[type=submit]');
  await expect(page.locator('#sim-fila')).toContainText('aquário');
  await page.goto('/conversas.html');
  await expect(page.locator('[data-conv-id]', { hasText: 'Cliente (teste)' })).toHaveCount(0);
});

test('assistente: salvar muda o nome em todas as telas', async ({ page }) => {
  await page.goto('/assistente.html');
  await page.fill('#ass-nome', 'Mimi');
  await page.click('#btn-salvar-assistente');
  await expect(page.locator('#faixa-destinos')).toContainText('A Mimi');
  await page.getByRole('button', { name: /^Conta de/ }).click();
  await expect(page.locator('#conta-menu')).toContainText('Mimi ativa');
  await page.reload();
  await expect(page.locator('#ass-nome')).toHaveValue('Mimi');
  await expect(page.locator('h1')).toContainText('Mimi');
});

test('relatórios contam as conversas do período e exportam CSV', async ({ page }) => {
  await page.goto('/relatorios.html');
  await expect(page.locator('#rel-total')).toHaveText(/^[1-9]\d*$/);
  const download = page.waitForEvent('download');
  await page.click('#btn-exportar-csv');
  expect((await download).suggestedFilename()).toBe('dofri-hoje.csv');
});

