// Dublê local do n8n, do WAHA (POST /api/sendText), da Graph API da Meta, do OpenRouter e do Mercado Pago.
// Não é usado fora deles.
import { createServer } from 'node:http';
import { URL } from 'node:url';

const STUB_PORT = Number(process.env.E2E_STUB_PORT || 28791);
const SECRET = 'e2e-n8n-secret';
const WAHA_KEY = 'e2e-waha-key';
const META_TOKEN = 'e2e-meta-token';
const state = { emails: [], outbound: [], waha: [], graph: [], payments: new Map() };

const readJson = req => new Promise(resolve => {
  let raw = '';
  req.on('data', c => { raw += c; });
  req.on('end', () => resolve(raw ? JSON.parse(raw) : {}));
});

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

const SAUDACOES = new Set(['voces', 'quero', 'saber', 'como', 'para', 'sobre', 'quando', 'gostaria', 'qual']);
const palavras = texto => (texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z0-9]{4,}/g) ?? []).filter(p => !SAUDACOES.has(p));

// OpenRouter determinístico: usa a resposta aprovada cujo título cita uma palavra da pergunta.
const responderIa = ([sistema, pergunta]) => {
  const citadas = new Set(palavras(pergunta.content));
  const blocos = sistema.content.split('\n### [').slice(1).map(bloco => {
    const [cabecalho, ...corpo] = bloco.split('\n');
    const [id, titulo] = cabecalho.split('] ');
    return { id, titulo, texto: corpo.join('\n').trim() };
  });
  const achada = blocos.find(b => palavras(b.titulo).some(p => citadas.has(p)));
  return { answerId: achada?.id ?? null, text: achada?.texto ?? '' };
};

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://stub');
  const autorizado = req.headers['x-sineta-secret'] === SECRET;
  if (url.pathname === '/_health') return send(res, 200, { ok: true });
  if (url.pathname === '/_emails') return send(res, 200, state.emails);
  if (url.pathname === '/_outbound') return send(res, 200, state.outbound);
  if (url.pathname === '/_waha') return send(res, 200, state.waha);
  if (url.pathname === '/_graph') return send(res, 200, state.graph);
  if (req.method === 'POST' && url.pathname === '/_payments') {
    const { id, chargeId, amount } = await readJson(req);
    state.payments.set(String(id), { id, status: 'approved', external_reference: chargeId, transaction_amount: amount });
    return send(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url.pathname === '/email') {
    if (!autorizado) return send(res, 401, { erro: 'nao_autorizado' });
    state.emails.push(await readJson(req));
    return send(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url.pathname === '/outbound') {
    if (!autorizado) return send(res, 401, { erro: 'nao_autorizado' });
    // Faz o papel do fluxo do n8n: repassa ao WAHA com a API key, como em n8n/sineta-outbound.json.
    const body = await readJson(req);
    state.outbound.push(body);
    const enviado = await fetch(`http://127.0.0.1:${STUB_PORT}/waha/api/sendText`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': WAHA_KEY },
      body: JSON.stringify({ session: 'default', chatId: body.chatId, text: body.text }),
    });
    return send(res, enviado.ok ? 200 : 502, { ok: enviado.ok, waha: await enviado.json() });
  }
  if (req.method === 'POST' && url.pathname === '/waha/api/sendText') {
    if (req.headers['x-api-key'] !== WAHA_KEY) return send(res, 401, { message: 'Unauthorized', statusCode: 401 });
    const body = await readJson(req);
    state.waha.push(body);
    return send(res, 201, { key: { id: `stub${state.waha.length}` }, status: 'PENDING' });
  }
  const graph = /^\/graph\/(v\d+\.\d+)\/(\d+)\/messages$/.exec(url.pathname);
  if (req.method === 'POST' && graph) {
    if (req.headers.authorization !== `Bearer ${META_TOKEN}`) return send(res, 401, { error: { message: 'Invalid OAuth access token.', code: 190 } });
    const body = await readJson(req);
    state.graph.push({ version: graph[1], phoneNumberId: graph[2], ...body });
    return send(res, 200, { messaging_product: 'whatsapp', contacts: [{ input: body.to ?? '', wa_id: body.to ?? '' }], messages: [{ id: `wamid.stub${state.graph.length}` }] });
  }
  if (req.method === 'POST' && url.pathname === '/ai/chat/completions') {
    const { messages } = await readJson(req);
    return send(res, 200, { choices: [{ message: { content: JSON.stringify(responderIa(messages)) } }] });
  }
  if (req.method === 'POST' && url.pathname === '/mp/checkout/preferences') {
    const body = await readJson(req);
    return send(res, 201, { id: `pref-${body.external_reference}`, init_point: `http://127.0.0.1:${STUB_PORT}/checkout/${body.external_reference}` });
  }
  if (url.pathname.startsWith('/checkout/')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end('<!doctype html><title>Checkout Pro (dublê)</title><h1>Checkout Pro (dublê local)</h1>');
  }
  const pagamento = /^\/mp\/v1\/payments\/(.+)$/.exec(url.pathname);
  if (pagamento && state.payments.has(pagamento[1])) return send(res, 200, state.payments.get(pagamento[1]));
  return send(res, 404, { erro: 'nao_encontrado' });
}).listen(STUB_PORT, '127.0.0.1');
