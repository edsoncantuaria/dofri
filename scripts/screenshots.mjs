// Gera as capturas do README a partir do app local (npm run dev + npm run seed:demo).
// SEED_DEMO_PASSWORD deve ter o mesmo valor usado no seed.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE = process.env.SINETA_URL ?? 'http://127.0.0.1:8789';
const SENHA = process.env.SEED_DEMO_PASSWORD;
if (!SENHA) throw new Error('Defina SEED_DEMO_PASSWORD com a senha usada no npm run seed:demo.');
const DEMO = { email: 'demo@bazex.test', senha: SENHA };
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
      const lista = await (await page.request.get(`${BASE}/api/conversas?filtro=ativas`)).json();
      url = `${BASE}/conversa.html?id=${lista.itens[0].id}`;
    }
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    if (tela === 'testar') await conversarNoTeste(page);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `prints/${tela}-${largura}.png`, fullPage: largura < 1000 || tela === 'index' });
    await contexto.close();
  }
}

await capturar(PUBLICAS, false);
await capturar(PAINEL, true);

// A conexão do WhatsApp fica abaixo da dobra em "A assistente": captura só o bloco.
const conexao = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', locale: 'pt-BR' });
const tela = await conexao.newPage();
await tela.request.post(`${BASE}/api/auth/entrar`, { data: DEMO });
await tela.goto(`${BASE}/assistente.html`);
await tela.waitForLoadState('networkidle');
await tela.locator('#conexao-whatsapp').screenshot({ path: 'prints/conexao-1440.png', animations: 'disabled' });
await conexao.close();
await browser.close();
