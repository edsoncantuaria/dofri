// Dublê local do n8n e do Mercado Pago para os testes e2e. Não é usado fora deles.
import { createServer } from 'node:http';
import { URL } from 'node:url';

const SECRET = 'e2e-n8n-secret';
const state = { emails: [], outbound: [], payments: new Map() };

const readJson = req => new Promise(resolve => {
  let raw = '';
  req.on('data', c => { raw += c; });
  req.on('end', () => resolve(raw ? JSON.parse(raw) : {}));
});

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://stub');
  const autorizado = req.headers['x-sineta-secret'] === SECRET;
  if (url.pathname === '/_health') return send(res, 200, { ok: true });
  if (url.pathname === '/_emails') return send(res, 200, state.emails);
  if (url.pathname === '/_outbound') return send(res, 200, state.outbound);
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
    state.outbound.push(await readJson(req));
    return send(res, 200, { ok: true });
  }
  if (req.method === 'POST' && url.pathname === '/mp/checkout/preferences') {
    const body = await readJson(req);
    return send(res, 201, { id: `pref-${body.external_reference}`, init_point: `http://127.0.0.1:18791/checkout/${body.external_reference}` });
  }
  if (url.pathname.startsWith('/checkout/')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end('<!doctype html><title>Checkout Pro (dublê)</title><h1>Checkout Pro (dublê local)</h1>');
  }
  const pagamento = /^\/mp\/v1\/payments\/(.+)$/.exec(url.pathname);
  if (pagamento && state.payments.has(pagamento[1])) return send(res, 200, state.payments.get(pagamento[1]));
  return send(res, 404, { erro: 'nao_encontrado' });
}).listen(18791, '127.0.0.1');
