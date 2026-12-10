import { mkdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const VIEWPORTS = [
  { largura: 1440, altura: 900 },
  { largura: 1366, altura: 768 },
  { largura: 768, altura: 1024 },
  { largura: 390, altura: 844 },
];
const PUBLICAS = ['index', 'entrar', 'comecar', '404'];
const DO_PAINEL = ['conversas', 'conversa', 'respostas', 'lacunas', 'testar', 'assistente', 'relatorios', 'plano', 'estados'];
const SELETOR_ALVO = 'a[href], button, input:not([type=hidden]):not(.sr-only), select, textarea, [role=button], [role=tab], summary';

mkdirSync('capturas', { recursive: true });

async function urlDaTela(page: Page, tela: string): Promise<string> {
  if (tela !== 'conversa') return `/${tela === '404' ? 'pagina-que-nao-existe' : `${tela}.html`}`;
  const lista = (await (await page.request.get('/api/conversas?filtro=ativas')).json()) as { itens: { id: string }[] };
  return `/conversa.html?id=${lista.itens[0]?.id ?? ''}`;
}

async function alvosPequenos(page: Page): Promise<string[]> {
  return page.evaluate((seletor) => {
    const pequenos: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(seletor)) {
      const caixa = el.getBoundingClientRect();
      const estilo = getComputedStyle(el);
      const visivel = caixa.width > 0 && caixa.height > 0 && estilo.visibility !== 'hidden' && estilo.display !== 'none';
      const noTexto = el.tagName === 'A' && getComputedStyle(el).display === 'inline' && !!el.closest('p, li, summary, h1, h2, h3');
      const coberto = el.closest('[inert], [hidden]') !== null;
      const ocultoVisualmente = caixa.width <= 2 && caixa.height <= 2 && el.closest('label') !== null;
      if (!visivel || noTexto || coberto || ocultoVisualmente || el.closest('.sr-only')) continue;
      if (caixa.height < 44 || caixa.width < 44) {
        const nome = (el.getAttribute('aria-label') ?? el.textContent ?? el.id ?? '').trim().slice(0, 40);
        pequenos.push(`${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ')[0]}` : ''} "${nome}" ${Math.round(caixa.width)}x${Math.round(caixa.height)}`);
      }
    }
    return pequenos;
  }, SELETOR_ALVO);
}

for (const viewport of VIEWPORTS) {
  test.describe(`${viewport.largura}px`, () => {
    test.use({ viewport: { width: viewport.largura, height: viewport.altura }, reducedMotion: 'reduce' });

    for (const tela of [...PUBLICAS, ...DO_PAINEL]) {
      test(`${tela}: sem erros, sem overflow, sem requisição externa, alvos e contraste`, async ({ page, request }) => {
        const erros: string[] = [];
        const externas: string[] = [];
        page.on('console', (m) => {
          const proprio404 = tela === '404' && m.text().includes('404');
          if (m.type() === 'error' && !proprio404) erros.push(m.text());
        });
        page.on('pageerror', (e) => erros.push(e.message));
        page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1:18790') && !r.url().startsWith('data:')) externas.push(r.url()); });

        if (DO_PAINEL.includes(tela)) {
          const login = await request.post('/api/auth/entrar', { data: { email: 'demo@sineta.test', senha: 'demo-sineta-2026' } });
          expect(login.ok()).toBe(true);
          const cookie = (login.headers()['set-cookie'] ?? '').split(';')[0] ?? '';
          const [nome, valor] = cookie.split('=');
          await page.context().addCookies([{ name: nome ?? '', value: valor ?? '', url: 'http://127.0.0.1:18790' }]);
        }
        const resposta = await page.goto(await urlDaTela(page, tela));
        expect(resposta?.status()).toBe(tela === '404' ? 404 : 200);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(400);

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, 'overflow horizontal em px').toBeLessThanOrEqual(0);
        expect(externas, 'requisições externas').toEqual([]);
        expect(erros, 'erros de console').toEqual([]);

        const contraste = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
        expect(contraste.violations.map((v) => v.nodes.map((n) => n.target.join(' ')).slice(0, 5)), 'contraste AA').toEqual([]);

        if (viewport.largura <= 768) expect(await alvosPequenos(page), 'alvos de toque menores que 44px').toEqual([]);

        await page.screenshot({ path: `capturas/${tela}-${viewport.largura}.png`, fullPage: true });
      });
    }
  });
}
