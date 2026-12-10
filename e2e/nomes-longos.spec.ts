import { expect, test, type Page } from '@playwright/test';
import { criarConta, entrar, receber } from './helpers';

const NOME_LONGO = 'Maria Eduarda Oliveira dos Santos';

async function entrarDemo(page: Page): Promise<void> {
  const login = await page.request.post('/api/auth/entrar', { data: { email: 'demo@sineta.test', senha: 'demo-sineta-2026' } });
  expect(login.ok()).toBe(true);
  const [nome, valor] = ((login.headers()['set-cookie'] ?? '').split(';')[0] ?? '').split('=');
  await page.context().addCookies([{ name: nome ?? '', value: valor ?? '', url: 'http://127.0.0.1:18790' }]);
}

for (const largura of [390, 768]) {
  test.describe(`nomes longos em ${largura}px`, () => {
    test.use({ viewport: { width: largura, height: 844 }, reducedMotion: 'reduce' });

    test('cartão não quebra o layout, badge na 2ª linha com o pet e último cartão acima da barra', async ({ page }) => {
      await entrarDemo(page);
      await page.goto('/conversas.html');
      await page.waitForLoadState('networkidle');

      const cartao = page.locator('.conv-item', { hasText: NOME_LONGO });
      await expect(cartao).toHaveCount(1);
      await cartao.scrollIntoViewIfNeeded();

      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'overflow horizontal').toBeLessThanOrEqual(0);

      const medidas = await cartao.evaluate((el) => {
        const caixa = el.getBoundingClientRect();
        const nome = el.querySelector<HTMLElement>('.conv-nome')!;
        const pet = el.querySelector<HTMLElement>('.conv-item-pet')!;
        const badge = el.querySelector<HTMLElement>('[data-status-badge]')!;
        const n = nome.getBoundingClientRect();
        const p = pet.getBoundingClientRect();
        const b = badge.getBoundingClientRect();
        const filhos = [...el.querySelectorAll('*')].map((f) => f.getBoundingClientRect()).filter((r) => r.width > 0);
        return {
          cartao: { esq: caixa.left, dir: caixa.right },
          nomeUmaLinha: nome.getClientRects().length === 1 && n.height < 32,
          nomeTruncado: nome.scrollWidth > nome.clientWidth,
          nomeOverflow: getComputedStyle(nome).textOverflow,
          pet: { topo: p.top, base: p.bottom, truncado: pet.scrollWidth > pet.clientWidth },
          badge: { topo: b.top, base: b.bottom },
          nome: { base: n.bottom },
          vazaFora: filhos.some((r) => r.left < caixa.left - 1 || r.right > caixa.right + 1),
        };
      });
      expect(medidas.vazaFora, 'filho fora do cartão').toBe(false);
      expect(medidas.nomeUmaLinha, 'nome em uma linha').toBe(true);
      expect(medidas.nomeOverflow).toBe('ellipsis');
      // Badge e pet dividem a 2ª linha (abaixo do nome), alinhados verticalmente.
      expect(medidas.badge.topo).toBeGreaterThanOrEqual(medidas.nome.base - 1);
      expect(Math.abs(medidas.badge.topo + medidas.badge.base - (medidas.pet.topo + medidas.pet.base))).toBeLessThanOrEqual(8);

      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const ultimo = await page.evaluate(() => {
        const cartoes = [...document.querySelectorAll('.conv-item')];
        const nav = document.querySelector('.mobile-nav')!.getBoundingClientRect();
        const lista = document.querySelector('.conv-lista')!;
        return {
          baseUltimo: cartoes[cartoes.length - 1]!.getBoundingClientRect().bottom,
          topoNav: nav.top,
          alturaBarra: window.innerHeight - nav.top,
          paddingBase: parseFloat(getComputedStyle(lista).paddingBottom),
        };
      });
      expect(ultimo.baseUltimo, 'último cartão acima da barra').toBeLessThanOrEqual(ultimo.topoNav);
      expect(ultimo.paddingBase).toBeGreaterThanOrEqual(ultimo.alturaBarra + 24 - 1);
    });
  });
}

test.describe('preview do split view em 1440px', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });

  test('máscara de gradiente no topo da lista quando há histórico acima', async ({ page }) => {
    // Conta própria com histórico longo: independe do estado deixado por outros specs.
    const conta = await criarConta(page.request);
    for (let i = 1; i <= 25; i += 1) {
      await receber(page.request, conta, `Mensagem de histórico número ${i}, com texto suficiente para ocupar espaço no painel.`, '5521988887777', NOME_LONGO);
    }
    await entrar(page, conta.email);
    await page.waitForLoadState('networkidle');
    await page.locator('.conv-item', { hasText: NOME_LONGO }).click();
    const corpo = page.locator('.painel-lateral .painel-corpo');
    await expect(corpo.locator('.msg').first()).toBeVisible();

    // O painel abre rolado até o fim; o histórico precisa passar da altura visível.
    await expect.poll(() => corpo.evaluate((el) => el.scrollHeight > el.clientHeight && el.scrollTop > 0)).toBe(true);

    await expect.poll(() => corpo.evaluate((el) => getComputedStyle(el).maskImage)).toContain('linear-gradient');
    const topo = await corpo.evaluate((el) => ({ scrollTop: el.scrollTop, mascara: getComputedStyle(el).maskImage, padding: parseFloat(getComputedStyle(el).paddingTop) }));
    expect(topo.scrollTop).toBeGreaterThan(0);
    expect(topo.padding).toBeGreaterThanOrEqual(24);
  });

  test('sidebar cobre a coluna inteira em página longa', async ({ page }) => {
    await entrarDemo(page);
    await page.goto('/relatorios.html');
    await page.waitForLoadState('networkidle');
    const r = await page.evaluate(() => {
      const shell = document.querySelector('.app-shell')!;
      const x = 10;
      const y = document.documentElement.scrollHeight - 5;
      const cor = getComputedStyle(shell).backgroundImage;
      return { alturaPagina: document.documentElement.scrollHeight, viewport: window.innerHeight, cor, y, x, alturaShell: shell.getBoundingClientRect().height };
    });
    expect(r.cor).toContain('linear-gradient');
    expect(r.alturaShell).toBeGreaterThanOrEqual(r.alturaPagina - 1);
  });
});
