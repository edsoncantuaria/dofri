import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyPayment } from '../../src/billing/service';
import { businesses } from '../../src/db/schema';
import { app } from '../../src/index';
import { createTestDb, type TestDb } from '../helpers/db';
import { wahaSignature } from '../helpers/waha';

/**
 * Jornada de uma loja do cadastro à cobrança, só pelas rotas: o dado criado numa tela aparece nas outras
 * (resposta aprovada → conversa → lacuna → resposta → chamado → resolução → relatório → exportação → plano).
 */
let t: TestDb;
const BASE = 'http://localhost:8789';
const call = (path: string, init: RequestInit = {}, base = BASE) => app.request(`${base}${path}`, init, t.env);

interface Loja { cookie: string; businessId: string }

async function cadastrar(email: string, negocio = `Loja ${email}`): Promise<Loja> {
  const res = await call('/api/auth/registrar', json({ negocio, nome: 'Dona', email, senha: 'senha-segura-1' }));
  expect(res.status).toBe(201);
  const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  const sessao = (await (await call('/api/sessao', { headers: { cookie } })).json()) as { negocio: { id: string } };
  return { cookie, businessId: sessao.negocio.id };
}
const json = (body: unknown, headers: Record<string, string> = {}, method = 'POST'): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const get = async <T>(loja: Loja, path: string): Promise<T> => (await (await call(path, { headers: { cookie: loja.cookie } })).json()) as T;
const post = (loja: Loja, path: string, body: unknown = {}) => call(path, json(body, { cookie: loja.cookie }));

let relogio = 0;
async function cliente(loja: Loja, texto: string, telefone: string, nome = 'Cliente') {
  const corpo = JSON.stringify({
    event: 'message',
    session: 'default',
    payload: { id: `false_${telefone}@c.us_${(relogio += 1)}`, timestamp: Math.floor(Date.now() / 1000), from: `${telefone}@c.us`, fromMe: false, body: texto, _data: { pushName: nome } },
  });
  const res = await call(`/api/webhooks/waha?negocio=${loja.businessId}`, { method: 'POST', headers: { 'x-webhook-hmac': wahaSignature(corpo, 'segredo-de-teste') }, body: corpo });
  expect(res.status).toBe(200);
  return (await res.json()) as { reply: string | null };
}
interface Item { id: string; status: string; cliente: string }
const fila = (loja: Loja, filtro = 'ativas') => get<{ itens: Item[] }>(loja, `/api/conversas?filtro=${filtro}`).then((r) => r.itens);

beforeEach(async () => {
  t = await createTestDb({
    N8N_OUTBOUND_URL: 'http://n8n.test/saida',
    N8N_OUTBOUND_SECRET: 'segredo-n8n',
    MERCADOPAGO_ACCESS_TOKEN: 'tk',
    MERCADOPAGO_WEBHOOK_SECRET: 'seg',
    MERCADOPAGO_API_BASE: 'https://mp.test',
  });
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes('mp.test')) return new Response(JSON.stringify({ id: 'pref', init_point: 'https://mp.test/c/pref' }), { status: 201 });
    return new Response(JSON.stringify({ ok: true, waha: { key: { id: '3EB0AAA' } } }));
  });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

describe('jornada da loja entre as telas', () => {
  it('resposta aprovada responde com fonte; lacuna vira resposta; chamado passa por todas as ações', async () => {
    const loja = await cadastrar('jornada@exemplo.test');

    // Onboarding: respostas aprovadas importadas do texto
    const importadas = await post(loja, '/api/respostas/importar', { markdown: '### Horário de funcionamento\nAbrimos de segunda a sábado, das 8h às 18h.' });
    expect(importadas.status).toBe(201);

    // A resposta aprovada já vale no Testar, que usa o mesmo motor do WhatsApp
    const teste = (await (await post(loja, '/api/testar', { texto: 'Qual o horário de funcionamento?' })).json()) as { resposta: string; fonte: { titulo: string } | null };
    expect(teste.resposta).toContain('8h às 18h');
    expect(teste.fonte?.titulo).toBe('Horário de funcionamento');

    // Pergunta com resposta aprovada: a conversa real responde citando a fonte
    expect((await cliente(loja, 'Qual o horário de funcionamento?', '5521900000001', 'Ana Souza')).reply).toContain('8h às 18h');
    const [respondida] = await fila(loja);
    const detalhe = await get<{ conversa: { mensagens: { autor: string; fonteTitulo: string | null }[] } }>(loja, `/api/conversas/${respondida?.id}`);
    expect(detalhe.conversa.mensagens.find((m) => m.autor === 'bot')?.fonteTitulo).toBe('Horário de funcionamento');

    // Pergunta sem resposta vira lacuna; aprovada, passa a responder
    await cliente(loja, 'Vocês fazem encomenda de bolo para festa?', '5521900000002', 'Beto Lima');
    const abertas = await get<{ itens: { id: string; pergunta: string }[] }>(loja, '/api/lacunas');
    expect(abertas.itens).toHaveLength(1);
    const aprovada = await post(loja, `/api/lacunas/${abertas.itens[0]?.id}/virar-resposta`, {
      titulo: 'Encomenda de bolo', tema: 'Encomendas', palavras: ['bolo', 'encomenda', 'festa'], markdown: 'Fazemos encomenda de bolo com 48 horas de antecedência.', status: 'ativa',
    });
    expect(aprovada.status).toBe(201);
    expect((await get<{ itens: unknown[] }>(loja, '/api/lacunas')).itens).toHaveLength(0);
    expect((await cliente(loja, 'Fazem encomenda de bolo para festa?', '5521900000003', 'Carla Dias')).reply).toContain('48 horas');

    // Chamado humano: aguarda, é assumido, respondido, anotado, devolvido, resolvido e reaberto
    await cliente(loja, 'Quero falar com uma pessoa', '5521900000004', 'Davi Alves');
    const chamado = (await fila(loja, 'sineta')).find((c) => c.cliente === 'Davi Alves');
    expect(chamado).toBeDefined();
    const comResumo = await get<{ conversa: { resumoEquipe: { oQueQuer: string } | null } }>(loja, `/api/conversas/${chamado?.id}`);
    expect(comResumo.conversa.resumoEquipe?.oQueQuer).toBeTruthy();
    const acao = (rota: string, corpo: unknown = {}) => post(loja, `/api/conversas/${chamado?.id}/${rota}`, corpo);
    expect((await acao('assumir')).status).toBe(200);
    expect((await fila(loja, 'comigo')).map((c) => c.id)).toContain(chamado?.id);
    expect((await acao('responder', { texto: 'Olá, Davi! Já estou vendo seu pedido.' })).status).toBe(200);
    expect((await acao('nota', { texto: 'Cliente pediu retorno ainda hoje.' })).status).toBe(200);
    expect((await acao('devolver')).status).toBe(200);
    expect((await fila(loja, 'bot')).map((c) => c.id)).toContain(chamado?.id);
    expect((await acao('resolver', { confirmado: true })).status).toBe(200);
    expect((await fila(loja, 'resolvida')).map((c) => c.id)).toContain(chamado?.id);
    expect((await acao('reabrir')).status).toBe(200);
    expect((await fila(loja)).map((c) => c.id)).toContain(chamado?.id);

    // Relatório enxerga o que aconteceu e o CSV acompanha
    const relatorio = await get<{ totalConversas: number; totalSineta: number; lacunasFechadas: number }>(loja, '/api/relatorios?periodo=hoje');
    expect(relatorio.totalConversas).toBe(4);
    // a pergunta sem resposta também chama a equipe (regra "sem resposta"), além do pedido de falar com pessoa
    expect(relatorio.totalSineta).toBe(2);
    expect(relatorio.lacunasFechadas).toBe(1);

    // Exportações: o que foi criado nas telas sai nos arquivos; o backup não leva senha nem sessão
    const conversasCsv = await (await call('/api/exportar/conversas.csv', { headers: { cookie: loja.cookie } })).text();
    expect(conversasCsv).toContain('Davi Alves');
    expect(conversasCsv.split('\n').filter(Boolean)).toHaveLength(5);
    expect(await (await call('/api/exportar/respostas.csv', { headers: { cookie: loja.cookie } })).text()).toContain('Encomenda de bolo');
    expect(await (await call('/api/exportar/lacunas.csv', { headers: { cookie: loja.cookie } })).text()).toContain('resolvida');
    const backupRes = await call('/api/backup.json', { headers: { cookie: loja.cookie } });
    expect(backupRes.headers.get('content-disposition')).toMatch(/dofri-backup-\d{4}-\d{2}-\d{2}\.json/);
    const bruto = await backupRes.text();
    const backup = JSON.parse(bruto) as { conversas: { mensagens: unknown[] }[]; respostas: unknown[]; negocio: { id: string } };
    expect(backup.negocio.id).toBe(loja.businessId);
    expect(backup.conversas).toHaveLength(4);
    expect(backup.respostas).toHaveLength(2);
    expect(bruto).not.toMatch(/passwordHash|password_hash|tokenHash|senha-segura-1/);
  });

  it('cobrança: cancelar não apaga pagamento, recibo só com pagamento aprovado, pagamento tardio não reabre', async () => {
    const loja = await cadastrar('cobranca@exemplo.test');
    const criar = async (corpo: unknown) => ((await (await post(loja, '/api/plano/cobrancas', corpo)).json()) as { chargeId: string }).chargeId;

    const aberta = await criar({ planId: 'loja', mode: 'avista' });
    expect((await call(`/api/plano/cobrancas/${aberta}/recibo`, { headers: { cookie: loja.cookie } })).status).toBe(404);
    expect((await post(loja, `/api/plano/cobrancas/${aberta}/cancelar`)).status).toBe(200);
    expect((await post(loja, `/api/plano/cobrancas/${aberta}/cancelar`)).status).toBe(409);
    const [cancelada] = (await get<{ cobrancas: { id: string; status: string; checkoutUrl: string | null }[] }>(loja, '/api/plano')).cobrancas;
    expect(cancelada).toMatchObject({ id: aberta, status: 'cancelada', checkoutUrl: null });

    // pagamento parcial entra, a cobrança é cancelada e o pagamento continua registrado
    const parcial = await criar({ planId: 'loja', mode: 'parcial', partialReais: 50 });
    await applyPayment(t.db, { id: 'mp-p1', status: 'approved', externalReference: parcial, amountCents: 5000 }, Date.now());
    expect((await post(loja, `/api/plano/cobrancas/${parcial}/cancelar`)).status).toBe(200);
    const recibo = await get<{ cobranca: { pagoCentavos: number; status: string }; pagamentos: { valorCentavos: number; referencia: string }[]; negocio: string }>(loja, `/api/plano/cobrancas/${parcial}/recibo`);
    expect(recibo.cobranca).toMatchObject({ pagoCentavos: 5000, status: 'cancelada' });
    expect(recibo.pagamentos).toEqual([{ data: expect.any(String), valorCentavos: 5000, referencia: 'mp-p1'.slice(-6) }]);
    expect(recibo.negocio).toContain('cobranca@exemplo.test');

    // pagamento que chega depois do cancelamento soma no total pago, mas não reabre a cobrança
    await applyPayment(t.db, { id: 'mp-p2', status: 'approved', externalReference: parcial, amountCents: 9900 }, Date.now());
    const estado = (await get<{ cobrancas: { id: string; status: string; pagoCentavos: number }[] }>(loja, '/api/plano')).cobrancas.find((c) => c.id === parcial);
    expect(estado).toMatchObject({ status: 'cancelada', pagoCentavos: 14900 });

    // cobrança quitada não é cancelável
    const quitada = await criar({ planId: 'balcao', mode: 'avista' });
    await applyPayment(t.db, { id: 'mp-q1', status: 'approved', externalReference: quitada, amountCents: 8900 }, Date.now());
    expect((await post(loja, `/api/plano/cobrancas/${quitada}/cancelar`)).status).toBe(409);
    expect((await t.db.select().from(businesses).where(eq(businesses.id, loja.businessId)).get())?.planStatus).toBe('ativo');

    // sem credenciais do provedor a tela recebe o aviso e a cobrança fica registrada, sem checkout inventado
    const semMp = { ...t.env, MERCADOPAGO_ACCESS_TOKEN: undefined };
    const rota = (path: string, init: RequestInit) => app.request(`${BASE}${path}`, init, semMp);
    expect(((await (await rota('/api/plano', { headers: { cookie: loja.cookie } })).json()) as { pagamentoConfigurado: boolean }).pagamentoConfigurado).toBe(false);
    const registrada = await (await rota('/api/plano/cobrancas', json({ planId: 'rede', mode: 'avista' }, { cookie: loja.cookie }))).json();
    expect(registrada).toMatchObject({ ok: true, configured: false, checkoutUrl: null });
  });

  it('um negócio nunca lê, exporta nem cancela dados do outro', async () => {
    const a = await cadastrar('a@exemplo.test', 'Loja A');
    const b = await cadastrar('b@exemplo.test', 'Loja B');
    await post(a, '/api/respostas/importar', { markdown: '### Segredo da loja A\nTexto só da loja A.' });
    await cliente(a, 'Quero falar com uma pessoa', '5521900000010', 'Cliente da A');
    const cobrancaA = ((await (await post(a, '/api/plano/cobrancas', { planId: 'loja', mode: 'avista' })).json()) as { chargeId: string }).chargeId;
    await applyPayment(t.db, { id: 'mp-a1', status: 'approved', externalReference: cobrancaA, amountCents: 14900 }, Date.now());

    for (const arquivo of ['conversas', 'respostas', 'lacunas', 'cobrancas']) {
      const csv = await (await call(`/api/exportar/${arquivo}.csv`, { headers: { cookie: b.cookie } })).text();
      expect(csv).not.toMatch(/Cliente da A|Segredo da loja A/);
      expect(csv.split('\n').filter(Boolean)).toHaveLength(1);
    }
    expect(await (await call('/api/backup.json', { headers: { cookie: b.cookie } })).text()).not.toMatch(/Cliente da A|Segredo da loja A|Loja A/);
    expect((await call(`/api/plano/cobrancas/${cobrancaA}/recibo`, { headers: { cookie: b.cookie } })).status).toBe(404);
    expect((await post(b, `/api/plano/cobrancas/${cobrancaA}/cancelar`)).status).toBe(404);
    expect((await call('/api/exportar/conversas.csv')).status).toBe(401);
    expect((await call('/api/backup.json')).status).toBe(401);
    expect((await call('/api/exportar/senhas.csv', { headers: { cookie: a.cookie } })).status).toBe(404);
  });

  it('relogar persiste os dados; o cookie é Secure só em https', async () => {
    const loja = await cadastrar('relogar@exemplo.test');
    await post(loja, '/api/respostas/importar', { markdown: '### Entrega\nEntregamos no bairro.' });
    await call('/api/auth/sair', { method: 'POST', headers: { cookie: loja.cookie } });
    expect((await call('/api/respostas', { headers: { cookie: loja.cookie } })).status).toBe(401);

    const https = await call('/api/auth/entrar', json({ email: 'relogar@exemplo.test', senha: 'senha-segura-1' }), 'https://dofri.exemplo.test');
    expect(https.headers.get('set-cookie')).toMatch(/Secure/i);
    const http = await call('/api/auth/entrar', json({ email: 'relogar@exemplo.test', senha: 'senha-segura-1' }));
    expect(http.headers.get('set-cookie')).not.toMatch(/Secure/i);
    const novo = (http.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const respostas = (await (await call('/api/respostas', { headers: { cookie: novo } })).json()) as { itens: { title?: string; titulo?: string }[] };
    expect(respostas.itens).toHaveLength(1);
  });
});
