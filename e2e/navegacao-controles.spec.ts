import { expect, test, type Page } from '@playwright/test';
import { criarConta, DEMO, entrar } from './helpers';

const entrarDemo = async (page: Page): Promise<void> => {
  const login = await page.request.post('/api/auth/entrar', { data: DEMO });
  expect(login.ok()).toBe(true);
};

const alturaFaixa = (page: Page): Promise<number> => page.locator('#app-faixa').evaluate((el) => el.getBoundingClientRect().height);

test.describe('navegação: sem número, ponto de status e menu Mais', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('menu e abas sem contador; ponto só quando há lacuna aberta e atualiza ao vivo', async ({ page, request }) => {
    const conta = await criarConta(request, 'Loja Ponto Status');
    await entrar(page, conta.email);
    await page.waitForLoadState('networkidle');

    // sem número em nenhum lugar da navegação nem nas abas de filtro
    await expect(page.locator('.destino-contador, .m-badge, [data-nav-badge]')).toHaveCount(0);
    await expect(page.locator('.filtro-pill .num, #num-resolvidas')).toHaveCount(0);
    await expect(page.locator('[data-filtro="sineta"]')).toHaveText('Aguardando');
    // sem lacuna: ponto ausente
    await expect(page.locator('#faixa-destinos [data-nav-ponto="lacunas"]')).toBeHidden();

    // uma pergunta sem resposta aprovada abre lacuna: o ponto aparece sem recarregar e continua sem número
    await page.goto('/testar.html');
    await page.fill('#sim-input', 'Vocês aceitam hamster?');
    await page.click('#sim-form button[type=submit]');
    const ponto = page.locator('#faixa-destinos [data-nav-ponto="lacunas"]');
    await expect(ponto).toBeVisible({ timeout: 10_000 });
    await expect(ponto).toHaveText('com lacunas abertas');
    await expect(page.locator('#faixa-destinos a[data-nav="lacunas"]')).not.toContainText(/\d/);

    // o número fica na tela do domínio
    await page.goto('/lacunas.html');
    await expect(page.locator('#lac-total')).toHaveText('1 lacuna aberta');
    await expect(page.locator('#tab-abertas')).toHaveText('Abertas');
  });

  test('faixa única no desktop: secundários recolhem em Mais (abre, Esc, clique fora, destino ativo indicado)', async ({ page }) => {
    await entrarDemo(page);
    await page.goto('/conversas.html');
    await page.waitForLoadState('networkidle');

    const unica = await alturaFaixa(page);
    expect(unica, 'faixa em uma linha').toBeLessThan(80);
    const lista = page.locator('#faixa-destinos');
    await expect(lista.getByRole('link', { name: /^Respostas/ })).toBeVisible();
    await expect(lista.getByRole('link', { name: /^Lacunas/ })).toBeVisible();
    await expect(lista.getByRole('link', { name: 'Relatórios' })).toBeHidden();

    const mais = page.getByRole('button', { name: 'Mais', exact: true });
    await expect(mais).toHaveAttribute('aria-expanded', 'false');
    await mais.click();
    await expect(mais).toHaveAttribute('aria-expanded', 'true');
    const menu = page.getByRole('menu', { name: 'Mais destinos' });
    await expect(menu.getByRole('menuitem')).toHaveCount(3);
    await expect(menu.getByRole('menuitem').first()).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(mais).toBeFocused();

    await mais.click();
    await page.locator('h1').click();
    await expect(menu).toBeHidden();

    // destino ativo dentro do Mais: botão marcado e item com aria-current
    await mais.click();
    await menu.getByRole('menuitem', { name: 'Relatórios' }).click();
    await page.waitForURL(/\/relatorios/);
    const maisAtivo = page.getByRole('button', { name: 'Mais', exact: true });
    await expect(maisAtivo).toHaveClass(/ativo/);
    await expect(maisAtivo).toHaveAttribute('aria-current', 'true');
    await expect.poll(async () => {
      const pilula = await page.locator('.destino-pilula').boundingBox();
      const alvo = await maisAtivo.boundingBox();
      return pilula && alvo ? Math.abs(pilula.x - alvo.x) + Math.abs(pilula.width - alvo.width) : 999;
    }, 'indicador sob o botão Mais').toBeLessThan(2);
    await maisAtivo.click();
    await expect(page.getByRole('menuitem', { name: 'Relatórios' })).toHaveAttribute('aria-current', 'page');
  });

  test('abaixo de 1360 px a faixa tem duas linhas e todos os destinos ficam em linha, sem Mais', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 800 });
    await entrarDemo(page);
    await page.goto('/conversas.html');
    await page.waitForLoadState('networkidle');
    expect(await alturaFaixa(page), 'faixa em duas linhas').toBeGreaterThan(100);
    await expect(page.getByRole('button', { name: 'Mais', exact: true })).toBeHidden();
    for (const nome of ['Relatórios', /^Testar/, /^A Bia/]) {
      await expect(page.locator('#faixa-destinos').getByRole('link', { name: nome })).toBeVisible();
    }
    // nada recortado na faixa
    const corte = await page.locator('#faixa-destinos').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(corte).toBeLessThanOrEqual(0);
  });
});

test.describe('plano e pagamento no menu da conta', () => {
  for (const [nome, viewport] of [['desktop', { width: 1440, height: 900 }], ['celular', { width: 390, height: 844 }]] as const) {
    test(`${nome}: abre pelo avatar, fora da navegação principal e sem destino ativo`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await entrarDemo(page);
      await page.goto('/conversas.html');
      await page.waitForLoadState('networkidle');
      await expect(page.locator('#faixa-destinos a[href="plano.html"], #mobile-sheet a[href="plano.html"]')).toHaveCount(0);

      await page.locator('#btn-conta').click();
      await page.locator('#conta-menu').getByRole('menuitem', { name: 'Plano e pagamento' }).click();
      await page.waitForURL(/\/plano/);
      await expect(page.getByRole('heading', { level: 1, name: 'Plano e pagamento' })).toBeVisible();
      await expect(page.locator('#faixa-destinos .ativo, #app-mobile-nav .ativo')).toHaveCount(0);
      await page.locator('#btn-conta').click();
      await expect(page.locator('#conta-menu').getByRole('menuitem', { name: 'Plano e pagamento' })).toHaveAttribute('aria-current', 'page');
    });
  }
});

test.describe('indicador deslizante do destino ativo', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  const espiar = (page: Page): Promise<void> => page.addInitScript(() => {
    const original = Element.prototype.animate;
    Element.prototype.animate = function (quadros, opcoes) {
      if (this.classList.contains('destino-pilula')) {
        sessionStorage.setItem('espia-pilula', JSON.stringify({
          propriedades: [...new Set((quadros as Keyframe[]).flatMap((q) => Object.keys(q)))],
          duracao: (opcoes as KeyframeAnimationOptions).duration,
        }));
      }
      return original.call(this, quadros, opcoes);
    };
  });

  const encaixado = async (page: Page): Promise<void> => {
    const ativo = page.locator('#faixa-destinos .destino.ativo:visible').first();
    await expect.poll(async () => {
      const pilula = await page.locator('.destino-pilula').boundingBox();
      const alvo = await ativo.boundingBox();
      return pilula && alvo ? Math.abs(pilula.x - alvo.x) + Math.abs(pilula.width - alvo.width) : 999;
    }).toBeLessThan(2);
  };

  test('desliza só com transform (~200 ms) da tela anterior até a atual e assenta no destino certo', async ({ page }) => {
    await espiar(page);
    await entrarDemo(page);
    await page.goto('/conversas.html');
    await page.waitForLoadState('networkidle');
    await encaixado(page);
    expect(await page.evaluate(() => sessionStorage.getItem('espia-pilula')), 'primeira tela assenta sem deslizar').toBeNull();

    await page.locator('#faixa-destinos').getByRole('link', { name: /^Respostas/ }).click();
    await page.waitForURL(/\/respostas/);
    await encaixado(page);
    const espia = JSON.parse((await page.evaluate(() => sessionStorage.getItem('espia-pilula'))) ?? 'null');
    expect(espia).toEqual({ propriedades: ['transform'], duracao: 200 });
    await expect(page.locator('#faixa-destinos')).not.toHaveAttribute('data-pilula', 'anda');
  });

  test.describe('movimento reduzido', () => {
    test.use({ reducedMotion: 'reduce' });
    test('assenta direto, sem animação', async ({ page }) => {
      await espiar(page);
      await entrarDemo(page);
      await page.goto('/conversas.html');
      await page.locator('#faixa-destinos').getByRole('link', { name: /^Lacunas/ }).click();
      await page.waitForURL(/\/lacunas/);
      await encaixado(page);
      expect(await page.evaluate(() => sessionStorage.getItem('espia-pilula'))).toBeNull();
    });
  });
});

test.describe('controles próprios', () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  const TELAS = ['conversas', 'respostas', 'lacunas', 'testar', 'assistente', 'relatorios', 'plano'];

  test('nenhum controle nativo visível: select/data/hora ocultos, checkbox sem aparência, sem title', async ({ page }) => {
    await entrarDemo(page);
    for (const tela of TELAS) {
      await page.goto(`/${tela}.html`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(300);
      const nativos = await page.evaluate(() => {
        const visivel = (el: Element): boolean => { const r = el.getBoundingClientRect(); const e = getComputedStyle(el); return r.width > 2 && r.height > 2 && e.display !== 'none' && e.visibility !== 'hidden' && Number(e.opacity) > 0.05; };
        const nativo = [...document.querySelectorAll('select, input[type="date"], input[type="time"], input[type="file"], input[type="range"], input[type="color"], input[type="radio"]')].filter(visivel);
        const caixas = [...document.querySelectorAll('input[type="checkbox"]')].filter((el) => getComputedStyle(el).appearance !== 'none');
        return { nativo: nativo.map((el) => el.id || el.tagName), caixas: caixas.map((el) => el.id), titles: document.querySelectorAll('[title]').length };
      });
      expect(nativos, tela).toEqual({ nativo: [], caixas: [], titles: 0 });
    }
  });

  test('switch do assistente: checkbox com appearance none, trilha própria, foco e estado', async ({ page }) => {
    await entrarDemo(page);
    await page.goto('/assistente.html#regras');
    await page.waitForLoadState('networkidle');
    const caixa = page.locator('#r-humano');
    expect(await caixa.evaluate((el) => getComputedStyle(el).appearance)).toBe('none');
    const trilha = page.locator('label.switch', { has: caixa }).locator('.switch-trilha');
    await expect(trilha).toBeVisible();
    const antes = await caixa.isChecked();
    await trilha.click();
    expect(await caixa.isChecked()).toBe(!antes);
    await caixa.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(trilha).toHaveCSS('outline-style', 'solid');
  });

  test('validação própria: sem balão do navegador, campo com aria-invalid e mensagem junto do campo', async ({ page }) => {
    await entrarDemo(page);
    await page.goto('/assistente.html');
    await page.waitForLoadState('networkidle');
    await page.fill('#ass-nome', '');
    await page.click('#btn-salvar-assistente');
    await expect(page.locator('#ass-nome')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#ass-nome-erro')).toHaveText('Preencha este campo.');
    await expect(page.locator('#ass-nome')).toBeFocused();
    await page.fill('#ass-nome', 'Bia');
    await expect(page.locator('#ass-nome')).not.toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#ass-nome-erro')).toHaveCount(0);
  });

  test('abas do assistente: hash, setas, salvar só nos formulários e erro leva à aba certa', async ({ page }) => {
    await entrarDemo(page);
    await page.goto('/assistente.html');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#painel-regras')).toBeHidden();
    await page.getByRole('tab', { name: 'Identidade' }).press('ArrowRight');
    await expect(page).toHaveURL(/#regras$/);
    await expect(page.locator('#painel-regras')).toBeVisible();
    await page.getByRole('tab', { name: 'WhatsApp' }).click();
    await expect(page.locator('#conexao-whatsapp')).toBeVisible();
    await expect(page.locator('#btn-salvar-assistente')).toBeHidden();
    await page.getByRole('tab', { name: 'Identidade' }).click();
    await page.fill('#ass-nome', '');
    await page.getByRole('tab', { name: 'Horário e regras' }).click();
    await page.click('#btn-salvar-assistente');
    await expect(page.locator('#ass-nome')).toBeFocused();
    await expect(page).toHaveURL(/#identidade$/);
  });

  test('dica própria: aparece com foco de teclado e com ponteiro, some com Esc', async ({ page }) => {
    await entrarDemo(page);
    await page.goto('/conversas.html');
    await page.waitForLoadState('networkidle');
    const selo = page.locator('.selo-demo');
    await selo.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    const dica = page.getByRole('tooltip');
    await expect(dica).toHaveText('Todos os dados deste negócio são fictícios');
    await page.keyboard.press('Escape');
    await expect(dica).toHaveCount(0);
    await selo.hover();
    await expect(dica).toBeVisible();
  });
});
