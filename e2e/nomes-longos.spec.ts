import { expect, test, type Page } from '@playwright/test';
import { APP_URL, criarConta, entrar, receber, DEMO } from './helpers';

const NOME_LONGO = 'Maria Eduarda Oliveira dos Santos';

async function entrarDemo(page: Page): Promise<void> {
  const login = await page.request.post('/api/auth/entrar', { data: DEMO });
  expect(login.ok()).toBe(true);
  const [nome, valor] = ((login.headers()['set-cookie'] ?? '').split(';')[0] ?? '').split('=');
  await page.context().addCookies([{ name: nome ?? '', value: valor ?? '', url: APP_URL }]);
}

for (const largura of [390, 768]) {
  test.describe(`nomes longos em ${largura}px`, () => {
    test.use({ viewport: { width: largura, height: 844 }, reducedMotion: 'reduce' });

    test('cartão não quebra o layout, pet na 2ª linha sem selo repetido e último cartão acima da barra', async ({ page }) => {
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
        const badge = el.querySelector<HTMLElement>('[data-status-badge]');
        const n = nome.getBoundingClientRect();
        const p = pet.getBoundingClientRect();
        const filhos = [...el.querySelectorAll('*')].map((f) => f.getBoundingClientRect()).filter((r) => r.width > 0);
        return {
          cartao: { esq: caixa.left, dir: caixa.right },
          nomeUmaLinha: nome.getClientRects().length === 1 && n.height < 32,
          nomeTruncado: nome.scrollWidth > nome.clientWidth,
          nomeOverflow: getComputedStyle(nome).textOverflow,
          pet: { topo: p.top, base: p.bottom, truncado: pet.scrollWidth > pet.clientWidth },
          temBadge: badge !== null,
          nome: { base: n.bottom },
          vazaFora: filhos.some((r) => r.left < caixa.left - 1 || r.right > caixa.right + 1),
        };
      });
      expect(medidas.vazaFora, 'filho fora do cartão').toBe(false);
      expect(medidas.nomeUmaLinha, 'nome em uma linha').toBe(true);
      expect(medidas.nomeOverflow).toBe('ellipsis');
      // Selo de status não repete no cartão (o grupo já nomeia); pet fica na 2ª linha.
      expect(medidas.temBadge).toBe(false);
      expect(medidas.pet.topo).toBeGreaterThanOrEqual(medidas.nome.base - 1);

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

  test('sidebar continua fixa no topo enquanto a página longa rola', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 500 });
    await entrarDemo(page);
    await page.goto('/relatorios.html');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const r = await page.evaluate(() => {
      const faixa = document.querySelector('.faixa')!.getBoundingClientRect();
      return { topo: faixa.top, largura: faixa.width, viewport: window.innerWidth, rolou: window.scrollY, fundo: getComputedStyle(document.querySelector('.faixa')!).backgroundColor };
    });
    expect(r.rolou, 'a página precisa ser longa o bastante para rolar').toBeGreaterThan(0);
    expect(r.topo).toBe(0);
    expect(r.largura).toBe(232);
    expect(r.fundo).toBe('rgb(255, 255, 255)');
  });
});

test('nome de negócio longo fica em uma linha e não estoura a barra', async ({ page }) => {
  const negocio = 'Armazém e Pet Shop Nossa Senhora das Graças do Jardim Primavera';
  const conta = await criarConta(page.request, negocio);
  await entrar(page, conta.email);
  // Assistente é a tela com o CTA mais largo
  for (const tela of ['conversas', 'assistente']) {
    for (const largura of [1024, 1280, 1366, 1440]) {
      await page.setViewportSize({ width: largura, height: 800 });
      await page.goto(`/${tela}.html`);
      await page.waitForLoadState('networkidle');
      const nome = page.locator('.conta-nome');
      await expect(nome).toHaveAttribute('data-dica', negocio);
      const medidas = await nome.evaluate((el) => ({
        linhas: el.getClientRects().length,
        largura: el.getBoundingClientRect().width,
        direita: document.querySelector('.conta')!.getBoundingClientRect().right,
        sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      expect(medidas.linhas, `${tela} ${largura}`).toBe(1);
      expect(medidas.largura, `${tela} ${largura}`).toBeGreaterThan(0);
      expect(medidas.largura, `${tela} ${largura}`).toBeLessThanOrEqual(180);
      expect(medidas.direita, `${tela} ${largura}`).toBeLessThanOrEqual(largura);
      expect(medidas.sobra, `${tela} ${largura}`).toBeLessThanOrEqual(0);
    }
  }
});
