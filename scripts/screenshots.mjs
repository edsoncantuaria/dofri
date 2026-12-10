// Gera as capturas do README a partir do app local (npm run dev + npm run seed:demo).
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE = process.env.SINETA_URL ?? 'http://127.0.0.1:8789';
const PUBLICAS = [['index', 1440, 900], ['comecar', 1440, 900], ['entrar', 1440, 900]];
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
      const login = await page.request.post(`${BASE}/api/auth/entrar`, { data: { email: 'demo@sineta.test', senha: 'demo-sineta-2026' } });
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
await browser.close();
