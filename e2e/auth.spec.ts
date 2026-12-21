import { expect, test } from '@playwright/test';
import { SENHA, emailsRecebidos, entrar, novoEmail } from './helpers';

test.describe('conta e acesso', () => {
  test('cadastro com onboarding em 4 passos termina nas conversas', async ({ page }) => {
    const email = novoEmail();
    await page.goto('/comecar.html');
    await page.fill('#onb-nome', 'Marina Souza');
    await page.fill('#onb-email', email);
    await page.fill('#onb-senha', SENHA);
    await page.fill('#onb-negocio', 'Padaria da Marina');
    await page.fill('#onb-bot', 'Lu');
    await page.click('#btn-passo-1');

    await expect(page.locator('#step-2')).toBeVisible();
    await expect(page.locator('#onb-webhook')).toHaveValue(/\/api\/webhooks\/waha\?negocio=/);
    await expect(page.locator('#wa-status-titulo')).toHaveText('Aguardando a primeira mensagem');
    await page.click('#step-2 [data-proximo="3"]');

    await page.click('#opt-colar');
    await page.fill('#onb-md', '### Horário\nAbrimos todos os dias das 6h às 20h.');
    await page.click('#btn-importar-md');
    await expect(page.locator('#md-resumo')).toContainText('1 resposta importada');
    await page.click('#step-3 [data-proximo="4"]');

    await page.fill('#onb-horario', '06:00 às 20:00');
    await page.fill('#onb-resp', 'Marina');
    await page.click('#btn-concluir-onb');
    await page.waitForURL(/\/conversas/);
    await page.getByRole('button', { name: /^Conta de Padaria da Marina/ }).click();
    await expect(page.locator('#conta-menu')).toContainText('Padaria da Marina');
    await expect(page.locator('#conta-menu')).toContainText('Lu ativa');
  });

  test('e-mail repetido no cadastro mostra o erro e não cria outra conta', async ({ page, request }) => {
    const email = novoEmail();
    await request.post('/api/auth/registrar', { data: { negocio: 'Loja', nome: 'Dono', email, senha: SENHA } });
    await page.goto('/comecar.html');
    await page.fill('#onb-nome', 'Outro Dono');
    await page.fill('#onb-email', email);
    await page.fill('#onb-senha', SENHA);
    await page.fill('#onb-negocio', 'Outra Loja');
    await page.click('#btn-passo-1');
    await expect(page.locator('#erro-onb')).toContainText('Já existe uma conta com esse e-mail');
    await expect(page.locator('#step-1')).toBeVisible();
    // o erro não apaga o que foi digitado
    await expect(page.locator('#onb-nome')).toHaveValue('Outro Dono');
    await expect(page.locator('#onb-email')).toHaveValue(email);
    await expect(page.locator('#onb-negocio')).toHaveValue('Outra Loja');
  });

  test('páginas do painel sem sessão vão para o login e voltam depois de entrar', async ({ page, request }) => {
    const email = novoEmail();
    await request.post('/api/auth/registrar', { data: { negocio: 'Loja', nome: 'Dono', email, senha: SENHA } });
    await page.context().clearCookies();
    await page.goto('/relatorios.html');
    await expect(page).toHaveURL(/entrar(\.html)?\?proximo=/);
    await page.fill('#login-email', email);
    await page.fill('#login-senha', SENHA);
    await page.click('#form-login button[type=submit]');
    await page.waitForURL(/\/relatorios/);
    await expect(page.locator('h1')).toHaveText('Relatórios');
  });

  test('senha errada mostra erro e, depois de 5 tentativas, o bloqueio', async ({ page, request }) => {
    const email = novoEmail();
    await request.post('/api/auth/registrar', { data: { negocio: 'Loja', nome: 'Dono', email, senha: SENHA } });
    await page.goto('/entrar.html');
    await page.fill('#login-email', email);
    await page.fill('#login-senha', 'senha-errada');
    await page.click('#form-login button[type=submit]');
    await expect(page.locator('#erro-login')).toHaveText('E-mail ou senha incorretos.');
    for (let i = 0; i < 4; i += 1) await page.click('#form-login button[type=submit]');
    await page.click('#form-login button[type=submit]');
    await expect(page.locator('#erro-login')).toContainText('Muitas tentativas');
  });

  test('recuperar senha: o e-mail sai pelo n8n e o link funciona uma única vez', async ({ page, request }) => {
    const email = novoEmail();
    await request.post('/api/auth/registrar', { data: { negocio: 'Loja', nome: 'Dono', email, senha: SENHA } });
    await page.context().clearCookies();
    await page.goto('/entrar.html');
    await page.click('#aba-recuperar');
    await page.fill('#rec-email', email);
    await page.click('#form-recuperar button[type=submit]');
    await expect(page.locator('#rec-ok')).toBeVisible();

    const mail = (await emailsRecebidos(request)).find((m) => m.to === email);
    const link = /(http:\/\/\S+\/entrar\.html\?redefinir=[\w-]+)/.exec(mail?.text ?? '')?.[1];
    expect(link).toBeTruthy();
    await page.goto(link ?? '');
    await page.fill('#novasenha', 'nova-senha-e2e-99');
    await page.click('#form-redefinir button[type=submit]');
    await expect(page.locator('#form-login')).toBeVisible();
    await entrar(page, email, 'nova-senha-e2e-99');

    await page.goto('about:blank');
    await page.context().clearCookies();
    await page.goto(link ?? '');
    await page.fill('#novasenha', 'outra-senha-e2e-99');
    await page.click('#form-redefinir button[type=submit]');
    await expect(page.locator('#erro-red')).toContainText('expirou ou já foi usado');
  });

  test('sair encerra a sessão', async ({ page, request }) => {
    const email = novoEmail();
    await request.post('/api/auth/registrar', { data: { negocio: 'Loja', nome: 'Dono', email, senha: SENHA } });
    await page.context().clearCookies();
    await entrar(page, email);
    await page.getByRole('button', { name: /^Conta de/ }).click();
    await page.getByRole('menuitem', { name: 'Sair' }).click();
    await page.waitForURL(/entrar|\/$/);
    await page.goto('/conversas.html');
    await expect(page).toHaveURL(/entrar/);
  });
});
