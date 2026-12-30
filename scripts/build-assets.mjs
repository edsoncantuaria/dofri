// Gera os ativos locais do front a partir de pacotes (sem CDN em runtime):
//  - fontes (Instrument Sans variável, IBM Plex Mono 400/500) em public/fonts + licenças;
//  - ícones da UI (lucide-static) em public/js/icones.js;
//  - marca Vozra (favicon.svg): quadrado borgonha com o balão com check do lucide.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = (p) => join(raiz, 'node_modules', p);
const pub = (p) => join(raiz, 'public', p);

// [pacote, nome do arquivo, sufixo no pacote, sufixo no destino]
const FONTES = [
  ['@fontsource-variable/instrument-sans', 'instrument-sans', [['wght-normal', '']]],
  ['@fontsource/ibm-plex-mono', 'ibm-plex-mono', [['400-normal', '-400'], ['500-normal', '-500']]],
];
mkdirSync(pub('fonts'), { recursive: true });
for (const f of readdirSync(pub('fonts'))) rmSync(pub(`fonts/${f}`));
for (const [pacote, base, pesos] of FONTES) {
  for (const sub of ['latin', 'latin-ext']) {
    for (const [origem, destino] of pesos) copyFileSync(nm(`${pacote}/files/${base}-${sub}-${origem}.woff2`), pub(`fonts/${base}-${sub}${destino}.woff2`));
  }
  copyFileSync(nm(`${pacote}/LICENSE`), pub(`fonts/LICENSE-${base}.txt`));
}

// nome usado no app -> ícone do lucide
const ICONES = {
  marca: 'store', sineta: 'bell-ring', sinetaOndas: 'bell-ring', chat: 'message-square', book: 'book-open',
  lacuna: 'circle-help', testar: 'play', assistente: 'bot', chart: 'chart-no-axes-column', plano: 'credit-card',
  estados: 'activity', check: 'check', arrow: 'arrow-right', close: 'x', menu: 'menu', plus: 'plus',
  download: 'download', alert: 'triangle-alert', lock: 'lock', eyeoff: 'eye-off', eye: 'eye', more: 'ellipsis',
  expand: 'maximize-2', chevron: 'chevron-down', voltar: 'chevron-left', search: 'search', archive: 'archive',
  clip: 'paperclip', smile: 'smile', reply: 'reply', clock: 'clock', send: 'send', sair: 'log-out',
  recibo: 'receipt', tag: 'tag', casa: 'house', copiar: 'copy', arquivo: 'file-down', caixa: 'inbox',
};
const interior = (nome) => {
  const svg = readFileSync(nm(`lucide-static/icons/${nome}.svg`), 'utf8');
  return svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '').trim();
};
const mapa = Object.fromEntries(Object.entries(ICONES).map(([app, lucide]) => [app, interior(lucide)]));
writeFileSync(
  pub('js/icones.js'),
  `/* Produzido por scripts/build-assets.mjs a partir do lucide-static (licença ISC, ver public/fonts/LICENSE-lucide.txt). Não editar. */\nwindow.DOFRI_ICONES = ${JSON.stringify(mapa, null, 1)};\n`,
);
copyFileSync(nm('lucide-static/LICENSE'), pub('fonts/LICENSE-lucide.txt'));

// ícones usados como máscara CSS na landing (mesmos paths do lucide-static)
const MASCARAS = { seta: 'arrow-right', 'ico-check': 'check', 'ico-ajuda': 'circle-help', 'ico-sino': 'bell-ring', 'ico-enviar': 'send', 'ico-baixo': 'chevron-down', 'ico-loja': 'store', 'ico-relogio': 'clock', 'ico-alerta': 'triangle-alert', 'ico-menu': 'menu', 'ico-fechar': 'x' };
const dataUri = (nome) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>${interior(nome).replaceAll('"', "'")}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replaceAll('%20', ' ').replaceAll('%3D', '=').replaceAll('%2F', '/').replaceAll('%3A', ':').replaceAll('%2C', ',').replaceAll('%27', "'")}")`;
};
writeFileSync(
  pub('css/icones-mascara.css'),
  `/* Produzido por scripts/build-assets.mjs (lucide-static, ISC). Não editar. */\n:root {\n${Object.entries(MASCARAS).map(([v, n]) => `  --${v}: ${dataUri(n)};`).join('\n')}\n}\n`,
);

const marca = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Vozra"><rect x="4" y="4" width="56" height="56" rx="10" fill="#9E1F4E"/><g transform="translate(14 14) scale(1.5)" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${interior('message-square-check')}</g></svg>\n`;
writeFileSync(pub('favicon.svg'), marca);
process.stdout.write('ativos gerados: fontes, icones.js, icones-mascara.css, favicon.svg\n');
