// Gera as capturas do README, a imagem og.png e os ícones do PWA a partir do app local.
// Uso: npm run dev + npm run seed:demo (ou o servidor do e2e), com SEED_DEMO_PASSWORD igual ao do seed.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE = process.env.DOFRI_URL ?? 'http://127.0.0.1:8789';
const SENHA = process.env.SEED_DEMO_PASSWORD;
if (!SENHA) throw new Error('Defina SEED_DEMO_PASSWORD com a senha usada no npm run seed:demo.');
const DEMO = { email: 'demo@dofri.test', senha: SENHA };
const PUBLICAS = [['index', 1440, 900], ['index', 390, 844], ['comecar', 1440, 900], ['entrar', 1440, 900]];
const PAINEL = [
  ['conversas', 1440, 900], ['conversas', 390, 844], ['conversa', 1440, 900], ['conversa', 390, 844],
  ['lacunas', 1440, 900], ['respostas', 1440, 900], ['testar', 1440, 900], ['assistente', 1440, 900],
  ['relatorios', 1440, 900], ['plano', 1440, 900], ['estados', 1440, 900],
];

async function conversarNoTeste(page) {
  for (const pergunta of ['Quanto custa o banho para um cachorro grande?', 'Vocês aceitam coelho e hamster?']) {
    await page.fill('#sim-input', pergunta);
    await page.click('#sim-form button[type=submit]');
    await page.waitForTimeout(1500);
  }
}

mkdirSync('prints', { recursive: true });
mkdirSync('public/assets', { recursive: true });
const browser = await chromium.launch();

async function capturar(lista, logado) {
  for (const [tela, largura, altura] of lista) {
    const contexto = await browser.newContext({ viewport: { width: largura, height: altura }, reducedMotion: 'reduce', locale: 'pt-BR' });
    const page = await contexto.newPage();
    if (logado) {
      const login = await page.request.post(`${BASE}/api/auth/entrar`, { data: DEMO });
      if (!login.ok()) throw new Error('Login do negócio de demonstração falhou. Rode npm run seed:demo.');
    }
    let url = `${BASE}/${tela}.html`;
    if (tela === 'conversa') {
      const lista = await (await page.request.get(`${BASE}/api/conversas?filtro=sineta`)).json();
      url = `${BASE}/conversa.html?id=${lista.itens[0].id}`;
    }
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    if (tela === 'testar') await conversarNoTeste(page);
    if (tela === 'conversas' && largura >= 1000) await page.locator('[data-conv-id]').first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `prints/${tela}-${largura}.png`, fullPage: largura < 1000 || tela === 'index' });
    if (tela === 'index' && largura === 1440) await page.screenshot({ path: 'prints/hero-1440.png' });
    await contexto.close();
  }
}

await capturar(PUBLICAS, false);
await capturar(PAINEL, true);

// A conexão do WhatsApp é a terceira aba de "A assistente": captura só o bloco.
const conexao = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'pt-BR' });
const tela = await conexao.newPage();
await tela.request.post(`${BASE}/api/auth/entrar`, { data: DEMO });
await tela.goto(`${BASE}/assistente.html#whatsapp`);
await tela.waitForLoadState('networkidle');
await tela.locator('#conexao-whatsapp').screenshot({ path: 'prints/conexao-1440.png', animations: 'disabled' });
await conexao.close();

// Imagem de compartilhamento: o hero da landing em 1200×630.
const og = await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', locale: 'pt-BR' });
const paginaOg = await og.newPage();
await paginaOg.goto(`${BASE}/index.html`);
await paginaOg.waitForLoadState('networkidle');
await paginaOg.waitForTimeout(500);
await paginaOg.screenshot({ path: 'public/assets/og.png' });
await og.close();

// Ícones do PWA a partir do mesmo desenho do favicon (public/favicon.svg).
const svg = readFileSync('public/favicon.svg', 'utf8');
for (const [nome, lado] of [['icone-192', 192], ['icone-512', 512], ['apple-touch-icon', 180]]) {
  const icone = await browser.newPage({ viewport: { width: lado, height: lado } });
  await icone.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${lado}" height="${lado}" `)}</body>`);
  await icone.screenshot({ path: `public/assets/${nome}.png`, omitBackground: true });
  await icone.close();
}
await browser.close();
