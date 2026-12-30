// Gera os ativos locais do front a partir de pacotes (sem CDN em runtime):
//  - fontes (Instrument Sans variável, IBM Plex Mono 400/500) em public/fonts + licenças;
//  - ícones da UI (Phosphor, peso regular) em public/js/icones.js;
//  - marca Vozra (favicon.svg): quadrado borgonha com o balão de conversa do Phosphor.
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

// nome usado no app -> ícone do Phosphor (peso regular, viewBox 256, preenchimento)
const ICONES = {
  marca: 'storefront', sineta: 'bell-ringing', sinetaOndas: 'bell-ringing', chat: 'chat-text', book: 'book-open',
  lacuna: 'question', testar: 'play', assistente: 'robot', chart: 'chart-bar', plano: 'credit-card',
  estados: 'pulse', check: 'check', arrow: 'arrow-right', close: 'x', menu: 'list', plus: 'plus',
  download: 'download-simple', alert: 'warning', lock: 'lock', eyeoff: 'eye-slash', eye: 'eye', more: 'dots-three',
  expand: 'arrows-out-simple', chevron: 'caret-down', voltar: 'caret-left', search: 'magnifying-glass', archive: 'archive',
  clip: 'paperclip', smile: 'smiley', reply: 'arrow-bend-up-left', clock: 'clock', send: 'paper-plane-right', sair: 'sign-out',
  recibo: 'receipt', tag: 'tag', casa: 'house', copiar: 'copy', arquivo: 'file-arrow-down', caixa: 'tray',
};
const interior = (nome) => {
  const svg = readFileSync(nm(`@phosphor-icons/core/assets/regular/${nome}.svg`), 'utf8');
  return svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).replace(/\s*\n\s*/g, '').trim();
};
const mapa = Object.fromEntries(Object.entries(ICONES).map(([app, phosphor]) => [app, interior(phosphor)]));
writeFileSync(
  pub('js/icones.js'),
  `/* Produzido por scripts/build-assets.mjs a partir do @phosphor-icons/core (licença MIT, ver public/fonts/LICENSE-phosphor.txt). Não editar. */\nwindow.DOFRI_ICONES = ${JSON.stringify(mapa, null, 1)};\n`,
);
copyFileSync(nm('@phosphor-icons/core/LICENSE'), pub('fonts/LICENSE-phosphor.txt'));

// ícones usados como máscara CSS na landing (mesmos paths do Phosphor)
const MASCARAS = { seta: 'arrow-right', 'ico-check': 'check', 'ico-ajuda': 'question', 'ico-sino': 'bell-ringing', 'ico-enviar': 'paper-plane-right', 'ico-baixo': 'caret-down', 'ico-loja': 'storefront', 'ico-relogio': 'clock', 'ico-alerta': 'warning', 'ico-menu': 'list', 'ico-fechar': 'x' };
const dataUri = (nome) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256' fill='black'>${interior(nome).replaceAll('"', "'")}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replaceAll('%20', ' ').replaceAll('%3D', '=').replaceAll('%2F', '/').replaceAll('%3A', ':').replaceAll('%2C', ',').replaceAll('%27', "'")}")`;
};
writeFileSync(
  pub('css/icones-mascara.css'),
  `/* Produzido por scripts/build-assets.mjs (@phosphor-icons/core, MIT). Não editar. */\n:root {\n${Object.entries(MASCARAS).map(([v, n]) => `  --${v}: ${dataUri(n)};`).join('\n')}\n}\n`,
);

const marca = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Vozra"><rect x="4" y="4" width="56" height="56" rx="10" fill="#9E1F4E"/><g transform="translate(12 12) scale(0.15625)" fill="#FFFFFF">${interior('chat-circle-dots')}</g></svg>\n`;
writeFileSync(pub('favicon.svg'), marca);
process.stdout.write('ativos gerados: fontes, icones.js, icones-mascara.css, favicon.svg\n');
