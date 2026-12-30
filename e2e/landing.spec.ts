import { expect, test } from '@playwright/test';

test.describe('landing', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

  test('prova de conversa: pergunta aprovada cita a fonte e pergunta nova vira lacuna', async ({ page }) => {
    await page.goto('/index.html');
    const fio = page.locator('#prova-fio');
    await expect(fio).toContainText('Fonte: Entrega no bairro');

    await page.getByRole('button', { name: 'Abre no sábado?' }).click();
    await expect(fio).toContainText('Sábado, das 8h às 14h');
    await expect(fio).toContainText('Fonte: Horário de funcionamento');

    await page.fill('#prova-input', 'Vocês vendem skate elétrico?');
    await page.keyboard.press('Enter');
    await expect(fio).toContainText('Essa ainda não tem resposta aprovada');
    await expect(fio.locator('[data-fonte="lacuna"]').last()).toContainText('Lacuna registrada');
    await expect(page.locator('#prova-input')).toHaveValue('');
  });

  test('prateleira monta o pedido na conversa com o total do exemplo', async ({ page }) => {
    await page.goto('/index.html');
    await expect(page.locator('#pedido-bot')).toBeHidden();
    await page.getByRole('button', { name: /Ração premium 10 kg/ }).click();
    await page.getByRole('button', { name: /Petisco natural/ }).click();
    await expect(page.getByRole('button', { name: /Ração premium 10 kg/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#pedido-cliente')).toContainText('Quero: Ração premium 10 kg, Petisco natural.');
    await expect(page.locator('#pedido-resumo')).toContainText(/Total de exemplo: R\$\s208,40/);
    await page.getByRole('button', { name: /Petisco natural/ }).click();
    await expect(page.locator('#pedido-resumo')).toContainText(/R\$\s189,90/);
  });

  test('lacuna vira resposta aprovada e o chamado é assumido', async ({ page }) => {
    await page.goto('/index.html');
    await page.click('#lacuna-aprovar');
    await expect(page.locator('#lacuna-selo-texto')).toHaveText(/Resposta aprovada/);
    await expect(page.locator('#lacuna-fio')).toContainText('Fonte: Encomendas');
    await expect(page.locator('#lacuna-fio')).not.toContainText('Essa ainda não tem resposta aprovada');
    await expect(page.locator('#lacuna-aprovar')).toBeDisabled();

    await page.click('#chamado-assumir');
    await expect(page.locator('#chamado-selo')).toContainText('Com a equipe');
    await expect(page.locator('#chamado-nota')).toContainText('A assistente fica em silêncio');
  });

  test('planos vêm da API, a fila já nasce assentada e o selo fica estático com movimento reduzido', async ({ page }) => {
    await page.goto('/index.html');
    const planos = page.locator('#landing-planos .plano');
    await expect(planos).toHaveCount(3);
    await expect(planos.nth(1)).toContainText('R$ 149,00');
    await expect(planos.nth(1)).toContainText('Recomendado');

    await expect(page.locator('#fila-n')).toHaveText('6');
    const estilos = await page.evaluate(() => ({
      fila: [...document.querySelectorAll('.fila-item')].map((el) => getComputedStyle(el).opacity),
      selo: getComputedStyle(document.querySelector('.selo-texto')!).animationName,
    }));
    expect(estilos.fila.every((o) => o === '1')).toBe(true);
    expect(estilos.selo).toBe('none');
  });

  test('um CTA primário por tela: o do hero some da faixa até a rolagem passar por ele', async ({ page }) => {
    await page.goto('/index.html');
    await expect(page.locator('#hero-cta')).toBeVisible();
    await expect(page.locator('#topo-cta')).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, 1400));
    await expect(page.locator('#topo-cta')).toBeVisible();
    await expect(page.locator('#hero-cta')).not.toBeInViewport();
    await expect(page.locator('#topo-cta')).toHaveAttribute('href', 'comecar.html');
    // no fecho o CTA da seção assume e o da faixa volta a sumir: nunca dois primários juntos
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.getByRole('link', { name: /Criar conta e testar/ })).toBeInViewport();
    await expect(page.locator('#topo-cta')).toBeHidden();
  });

  test('copy sem primeira pessoa e sem marca antiga', async ({ page }) => {
    await page.goto('/index.html');
    const texto = await page.locator('body').innerText();
    expect(texto).not.toMatch(/\b(nós|nosso|nossa|nossos|nossas|meu|minha|meus|minhas|eu)\b/i);
    expect(texto).not.toMatch(/dofri|bazex|sineta/i);
    await expect(page).toHaveTitle(/Vozra/);
  });
});

test.describe('landing no celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

  test('sem rolagem horizontal, CTA em largura total e prateleira rolável', async ({ page }) => {
    await page.goto('/index.html');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const cta = await page.locator('#hero-cta').boundingBox();
    expect(cta?.width ?? 0).toBeGreaterThan(300);
    const rolavel = await page.locator('#prateleira').evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(rolavel).toBe(true);
  });
});

test('hero: foto do balcão com a conversa sobreposta no desktop e empilhada no celular, sem rolagem horizontal', async ({ page }) => {
  for (const largura of [1440, 901, 900, 390]) {
    await page.setViewportSize({ width: largura, height: 900 });
    await page.goto('/index.html');
    await expect.poll(() => page.locator('.palco-foto img').evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const foto = (await page.locator('.palco-foto').boundingBox())!;
    const prova = (await page.locator('#prova').boundingBox())!;
    if (largura > 900) {
      expect(prova.width).toBe(360);
      expect(prova.y).toBeGreaterThanOrEqual(foto.y);
      expect(prova.y + prova.height).toBeLessThanOrEqual(foto.y + foto.height);
      expect(Math.round(foto.x + foto.width - prova.x - prova.width)).toBeGreaterThanOrEqual(28);
    } else {
      expect(foto.height).toBe(210);
      expect(prova.y).toBeGreaterThanOrEqual(foto.y + foto.height);
      expect(prova.width).toBe(foto.width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${largura}px`).toBeLessThanOrEqual(0);
  }
});

test('menu de seções no celular: abre, navega e fecha com Esc', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html');
  const botao = page.getByRole('button', { name: 'Menu de seções' });
  const planos = page.locator('#topo-nav a[href="#planos"]');
  await expect(planos).toBeHidden();
  await botao.click();
  await expect(botao).toHaveAttribute('aria-expanded', 'true');
  await planos.click();
  await expect(planos).toBeHidden();
  await botao.click();
  await page.keyboard.press('Escape');
  await expect(botao).toHaveAttribute('aria-expanded', 'false');
  await expect(botao).toBeFocused();
});

test('com movimento permitido, a fila assenta pela rolagem e a pergunta responde depois de digitar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/index.html');
  await expect(page.locator('#fila-n')).toHaveText('0');
  await page.locator('#fila-lista').scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 500));
  await expect.poll(async () => Number(await page.locator('#fila-n').textContent())).toBeGreaterThanOrEqual(5);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Quanto custa a ração?' }).click();
  await expect(page.locator('#prova-fio .digitando-linha')).toBeVisible();
  await expect(page.locator('#prova-fio')).toContainText('Fonte: Catálogo da loja');
});
