import { createHmac } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { STUB, criarConta, entrar, receber } from './helpers';

const HORA = 3_600_000;
const NUMERO_ID = `1065${Date.now()}`;

async function receberMeta(request: APIRequestContext, de: string, nome: string, texto: string, quando = Date.now()): Promise<void> {
  const corpo = JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{ id: '1', changes: [{ field: 'messages', value: {
      messaging_product: 'whatsapp',
      metadata: { display_phone_number: '15550783881', phone_number_id: NUMERO_ID },
      contacts: [{ profile: { name: nome }, wa_id: de }],
      messages: [{ from: de, id: `wamid.${de}.${quando}`, timestamp: String(Math.floor(quando / 1000)), type: 'text', text: { body: texto } }],
    } }] }],
  });
  const assinatura = `sha256=${createHmac('sha256', 'e2e-meta-secret').update(corpo).digest('hex')}`;
  const res = await request.post('/api/webhooks/meta', { headers: { 'x-hub-signature-256': assinatura, 'content-type': 'application/json' }, data: corpo });
  expect(res.status()).toBe(200);
}

interface EnvioGraph { to: string; type: string; phoneNumberId: string; text?: { body: string }; template?: { name: string } }

const enviosGraph = async (request: APIRequestContext, para: string): Promise<EnvioGraph[]> =>
  ((await (await request.get(`${STUB}/_graph`)).json()) as EnvioGraph[]).filter((m) => m.to === para);

async function abrirDaFila(page: Page, nome: string): Promise<void> {
  await page.goto('/conversas.html');
  await page.fill('#busca', nome);
  await expect(page.locator('[data-conv-id]')).toHaveCount(1);
  const id = await page.locator('[data-conv-id]').getAttribute('data-conv-id');
  await page.goto(`/conversa.html?id=${id}`);
  await page.locator('[data-acao="assumir"]').click();
  await expect(page.locator('[data-acao="devolver"]')).toBeVisible();
}

test('WAHA: entra pelo webhook e a resposta do painel sai pelo sendText', async ({ page, request }) => {
  const conta = await criarConta(page.request, 'Loja WAHA');
  await entrar(page, conta.email);
  await page.goto('/assistente.html#whatsapp');
  await expect(page.locator('#conexao-waha')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Sobre o WAHA' }).click();
  await expect(page.getByText('o WhatsApp pode bloquear o número')).toBeVisible();
  await page.keyboard.press('Escape');

  const entrada = await receber(page.request, conta, 'Quero falar com uma pessoa', '5521955550001', 'Wagner Dias');
  expect(entrada.chatId).toBe('5521955550001@c.us');
  await abrirDaFila(page, 'Wagner');
  await page.locator('input[id$="-texto"]').fill('Oi, Wagner! Já vejo.');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect.poll(async () => (await (await request.get(`${STUB}/_waha`)).json()) as unknown[]).toContainEqual(
    { session: 'default', chatId: '5521955550001@c.us', text: 'Oi, Wagner! Já vejo.' },
  );
});

test('Meta: escolher no painel, responder na janela e exigir modelo aprovado fora dela', async ({ page, request }) => {
  const conta = await criarConta(page.request, 'Loja Meta');
  await entrar(page, conta.email);
  await page.goto('/assistente.html#whatsapp');
  await page.locator('#conexao-meta').click();
  await page.fill('#meta-numero-id', NUMERO_ID);
  await page.click('#btn-conexao-salvar');
  await expect(page.getByText('Provedor de WhatsApp salvo.')).toBeVisible();
  await page.reload();
  await expect(page.locator('#conexao-meta')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#conexao-whatsapp')).toContainText('Chaves no servidor');

  const verificacao = await request.get('/api/webhooks/meta?hub.mode=subscribe&hub.verify_token=e2e-verify-token&hub.challenge=987');
  expect(await verificacao.text()).toBe('987');

  await page.fill('#modelo-novo-titulo', 'Retomar atendimento');
  await page.fill('#modelo-novo-corpo', 'Olá, {{nome}}! Podemos continuar?');
  await page.click('#btn-modelo-novo');
  const modelo = page.locator('[data-modelo]', { hasText: 'Retomar atendimento' });
  await expect(modelo).toContainText('Sem aprovação registrada');

  for (const largura of [1440, 1366, 768, 390]) {
    await page.setViewportSize({ width: largura, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `overflow em ${largura}px`).toBeLessThanOrEqual(0);
    await page.locator('#conexao-whatsapp').screenshot({ path: `capturas/conexao-meta-${largura}.png`, animations: 'disabled' });
  }
  const contraste = await new AxeBuilder({ page }).include('#conexao-whatsapp').withRules(['color-contrast']).analyze();
  expect(contraste.violations, 'contraste AA no painel Meta').toEqual([]);
  await page.setViewportSize({ width: 1280, height: 720 });

  await receberMeta(request, '5521955550002', 'Nina Alves', 'Quero falar com uma pessoa');
  await abrirDaFila(page, 'Nina');
  await page.locator('input[id$="-texto"]').fill('Oi, Nina!');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect.poll(async () => (await enviosGraph(request, '5521955550002')).at(-1)).toMatchObject({ type: 'text', phoneNumberId: NUMERO_ID, text: { body: 'Oi, Nina!' } });

  await receberMeta(request, '5521955550003', 'Otto Reis', 'Quero falar com uma pessoa', Date.now() - 25 * HORA);
  await abrirDaFila(page, 'Otto');
  const enviadasAntes = (await enviosGraph(request, '5521955550003')).length;
  await expect(page.getByText('só dá para enviar um modelo aprovado')).toBeVisible();
  await page.getByRole('button', { name: 'Modelo aprovado' }).click();
  await page.getByRole('option', { name: 'Retomar atendimento' }).click();
  await page.click('[data-enviar-modelo]');
  await expect(page.getByText('ainda não tem aprovação da Meta')).toBeVisible();
  expect(await enviosGraph(request, '5521955550003')).toHaveLength(enviadasAntes);

  await page.goto('/assistente.html#whatsapp');
  await modelo.locator('[data-nome]').fill('retomar_atendimento');
  await modelo.locator('[data-salvar-modelo]').click();
  await expect(modelo).toContainText('Nome registrado');

  await page.goto('/conversas.html');
  await page.fill('#busca', 'Otto');
  await expect(page.locator('[data-conv-id]')).toHaveCount(1);
  await page.goto(`/conversa.html?id=${await page.locator('[data-conv-id]').getAttribute('data-conv-id')}`);
  await page.getByRole('button', { name: 'Modelo aprovado' }).click();
  await page.getByRole('option', { name: 'Retomar atendimento' }).click();
  await page.click('[data-enviar-modelo]');
  await expect.poll(async () => (await enviosGraph(request, '5521955550003')).at(-1)).toMatchObject({ type: 'template', template: { name: 'retomar_atendimento' } });
});
