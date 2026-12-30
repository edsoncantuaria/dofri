import { expect, test } from '@playwright/test';
import { criarConta, entrar, importarRespostas, receber } from './helpers';

test.describe('clean UX — fluxos sob demanda e combobox próprio', () => {
  test('conversas: lista plana sem seções agrupadas, drawer sob demanda, chip de lacunas e ⓘ no compositor', async ({ page, request }) => {
    const conta = await criarConta(request, 'Clínica Clean UX');
    await importarRespostas(request, '### Banho\nBanho completo custa R$ 60.');
    await receber(request, conta, 'Quero falar com uma pessoa', '5521911110001', 'Helena Castro');
    await receber(request, conta, 'Qual o preço do banho?', '5521911110002', 'Igor Mendes');

    await entrar(page, conta.email);
    await page.waitForLoadState('networkidle');

    // Lista plana: sem cabeçalhos de seção agrupada e sem badge redundante em Conversas na sidebar
    await expect(page.locator('.fila-grupo')).toHaveCount(0);
    await expect(page.locator('[data-nav-badge="conversas"]')).toHaveCount(0);

    // Painel lateral começa fechado (sob demanda)
    await expect(page.locator('#conv-drawer-fundo')).toBeHidden();

    // Chip clicável para lacunas na linha-resumo
    await expect(page.locator('.linha-resumo-badge')).toHaveAttribute('href', 'lacunas.html');

    // Combobox próprio de período (select nativo oculto)
    await expect(page.locator('#sel-periodo')).toBeHidden();
    await page.getByRole('button', { name: /Período/ }).click();
    await page.getByRole('option', { name: 'Últimos 7 dias' }).click();
    await expect(page.locator('#kpi-periodo')).toHaveText(/\d{2}\/\d{2} a \d{2}\/\d{2}/);

    // Chips de filtro funcionam
    await page.locator('[data-filtro="sineta"]').click();
    await expect(page.locator('[data-conv-id]')).toHaveCount(1);
    await expect(page.locator('[data-conv-id]').first()).toContainText('Helena Castro');

    // Clicar abre drawer sob demanda + ⓘ tooltip no compositor
    await page.locator('[data-conv-id]').first().click();
    await expect(page.locator('#conv-drawer-fundo')).toBeVisible();
    await expect(page.locator('#painel-lateral')).toContainText('Helena Castro');

    const btnInfo = page.locator('#painel-lateral button.aviso-assumir');
    await expect(btnInfo).toBeVisible();
    await btnInfo.click();
    await expect(page.locator('.popover-caixa')).toContainText('atribuída ao atendente');
    await page.keyboard.press('Escape');
    await expect(page.locator('.popover-caixa')).toHaveCount(0);

    // Fechar drawer com botão fechar
    await page.locator('[data-fechar-drawer]').click();
    await expect(page.locator('#conv-drawer-fundo')).toBeHidden();
  });

  test('respostas aprovadas: editor abre em drawer sob demanda, cria e edita com combobox próprio', async ({ page, request }) => {
    const conta = await criarConta(request, 'Loja Respostas Clean');
    await entrar(page, conta.email);
    await page.goto('/respostas.html');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('h1')).toHaveText('Respostas aprovadas');
    await expect(page.locator('#resp-drawer-fundo')).toBeHidden();

    await page.click('#btn-nova-resp');
    await expect(page.locator('#resp-drawer-fundo')).toBeVisible();
    await page.fill('#edit-titulo', 'Entrega no bairro');
    await page.fill('#edit-tema', 'Entrega');

    // Combobox próprio de status
    await expect(page.locator('#edit-status')).toBeHidden();
    await page.getByRole('button', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Rascunho' }).click();
    await expect(page.locator('#editor-status-chip')).toHaveText('Rascunho');
    await page.getByRole('button', { name: 'Status' }).click();
    await page.getByRole('option', { name: 'Ativa' }).click();

    await page.fill('#edit-md', 'Entregamos em até 40 minutos no bairro.');
    await page.click('#form-resp button[type="submit"]');

    await expect(page.locator('#resp-drawer-fundo')).toBeHidden();
    await expect(page.locator('#resp-lista')).toContainText('Entrega no bairro');

    // Reabrir em modo edição pelo botão Editar
    await page.locator('[data-editar]').first().click();
    await expect(page.locator('#resp-drawer-fundo')).toBeVisible();
    await expect(page.locator('#editor-titulo')).toHaveText('Editar resposta');
    await page.keyboard.press('Escape');
    await expect(page.locator('#resp-drawer-fundo')).toBeHidden();
  });

  test('relatórios: linha discreta clicável, chip de lacunas e sem nota-equipe', async ({ page, request }) => {
    const conta = await criarConta(request, 'Loja Relatórios Clean');
    await receber(request, conta, 'Quero falar com uma pessoa', '5521911110009', 'Lúcia Alves');
    await entrar(page, conta.email);
    await page.goto('/relatorios.html');
    await page.waitForLoadState('networkidle');

    await expect(page.locator('.kpi-card')).toHaveCount(0);
    await expect(page.locator('#nota-equipe')).toHaveCount(0);
    await expect(page.locator('#rel-total')).toHaveText('1');
    await expect(page.locator('.rel-lacunas-chip')).toHaveAttribute('href', 'lacunas.html');
  });
});

test('falha de rede na lista mostra "Tentar de novo" sem ir para o login', async ({ page, request }) => {
  const conta = await criarConta(request, 'Loja Sem Rede');
  await entrar(page, conta.email);
  await page.route('**/api/conversas?*', (rota) => rota.abort());
  await page.goto('/conversas.html');
  await expect(page.locator('#conv-lista')).toContainText('Não foi possível carregar');
  await expect(page).toHaveURL(/conversas/);
  await page.unroute('**/api/conversas?*');
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.locator('#conv-lista')).toContainText('Fila vazia');
});
