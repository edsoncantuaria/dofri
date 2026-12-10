import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { conversations, events, gaps, messages } from '../../src/db/schema';
import type { SessionUser } from '../../src/env';
import { addNote, assume, reply, resolve, returnToBot } from '../../src/services/conv-actions';
import { getConversation, listConversations, suggestionsFor } from '../../src/services/conv-query';
import { ingest } from '../../src/services/inbound';
import { listGaps } from '../../src/services/gaps';
import { HOUR } from '../../src/lib/time';
import { NOW, createBusiness, seedAnswers } from '../helpers/fixtures';
import { createTestDb, type TestDb } from '../helpers/db';

let t: TestDb;
let user: SessionUser;
let ids: Record<string, string>;

const ctx = (now = NOW) => ({ db: t.db, env: t.env, businessId: user.businessId, now, isTest: false });
const actions = (now = NOW) => ({ db: t.db, env: t.env, user, now });
const msg = (phone: string, text: string, name = 'Fernanda Maia', pet = 'Mingau (gato SRD)') => ({ phone, text, name, pet });

beforeAll(async () => {
  t = await createTestDb();
  user = await createBusiness(t.db);
  ids = await seedAnswers(t.db, user.businessId);
});
afterAll(() => t.close());

describe('motor de resposta no /api/inbound', () => {
  it('responde com a resposta aprovada, cita a fonte e registra o uso', async () => {
    const r = await ingest(ctx(), msg('5521900000001', 'Qual o horário do banho e tosa?'));
    expect(r).toMatchObject({ sineta: false, status: 'bot', sourceAnswerId: ids.horario });
    expect(r.reply).toContain('segunda a sexta');
    const used = await t.db.select().from(events).where(eq(events.type, 'answer_used')).all();
    expect(used).toHaveLength(1);
  });

  it('idempotente por externalId', async () => {
    const first = await ingest(ctx(), { ...msg('5521900000002', 'Quanto custa o banho?'), externalId: 'wamid.1' });
    const again = await ingest(ctx(), { ...msg('5521900000002', 'Quanto custa o banho?'), externalId: 'wamid.1' });
    expect(again.duplicate).toBe(true);
    expect(again.conversationId).toBe(first.conversationId);
  });

  it('regra de sineta faz handoff e NÃO gera lacuna', async () => {
    const before = await t.db.select().from(gaps).all();
    const r = await ingest(ctx(), msg('5521900000003', 'Vocês dão desconto no pacote de R$ 450?', 'Luciana Prado', 'Pipoca (Poodle)'));
    expect(r).toMatchObject({ sineta: true, status: 'sineta' });
    expect(r.reason).toMatch(/acima de R\$ 300/);
    expect(await t.db.select().from(gaps).all()).toHaveLength(before.length);
    const conv = await getConversation(t.db, user.businessId, r.conversationId, NOW);
    expect(conv?.resumoEquipe?.oQueQuer).toContain('R$ 450');
  });

  it('pergunta sem resposta toca a sineta e agrupa lacunas iguais por cliente', async () => {
    await ingest(ctx(), msg('5521900000004', 'Vocês aceitam gato bravo?', 'Ana'));
    await ingest(ctx(), msg('5521900000005', 'Aceitam gato bravo, vocês?', 'Beto'));
    const abertas = await listGaps(t.db, user.businessId, 'aberta');
    expect(abertas).toHaveLength(1);
    expect(abertas[0]).toMatchObject({ ocorrencias: 2, situacao: { tipo: 'aguardando', aguardando: 2 } });
  });

  it('com a conversa na mão de uma pessoa o bot não responde', async () => {
    const first = await ingest(ctx(), msg('5521900000006', 'Preciso de ajuda com uma coisa estranha xyz'));
    expect(first.sineta).toBe(true);
    const again = await ingest(ctx(NOW + 1000), msg('5521900000006', 'Quanto custa o banho?'));
    expect(again.reply).toBeNull();
    expect(again.status).toBe('sineta');
  });
});

describe('ações da equipe', () => {
  it('assumir → responder → nota → devolver → resolver (com confirmação)', async () => {
    const r = await ingest(ctx(), msg('5521900000010', 'Tenho uma dúvida bem específica sobre tintura', 'Rodrigo Bastos', 'Zeca (Beagle)'));
    const id = r.conversationId;
    expect(await assume(actions(NOW + 4 * 60_000), id)).toEqual({ ok: true });
    const assumed = await t.db.select().from(events).where(eq(events.type, 'assumed')).all();
    expect(assumed.at(-1)?.value).toBe(4 * 60_000);

    const sent = await reply(actions(NOW + 5 * 60_000), id, { text: 'Oi, Rodrigo! Já vejo isso.' });
    expect(sent).toMatchObject({ ok: true, delivery: 'nao_configurado' });
    expect(await addNote(actions(), id, 'Cliente já é recorrente')).toEqual({ ok: true });
    expect((await getConversation(t.db, user.businessId, id, NOW))?.mensagens.map((m) => m.autor)).toContain('nota');

    expect(await returnToBot(actions(), id)).toEqual({ ok: true });
    expect((await getConversation(t.db, user.businessId, id, NOW))?.status).toBe('bot');

    expect(await resolve(actions(), id, false)).toEqual({ ok: false, error: 'confirmacao_necessaria' });
    expect(await resolve(actions(), id, true)).toEqual({ ok: true });
    expect((await getConversation(t.db, user.businessId, id, NOW))?.status).toBe('resolvida');
  });

  it('responder uma conversa em sineta assume automaticamente', async () => {
    const r = await ingest(ctx(), msg('5521900000011', 'Dúvida esquisita sobre outra coisa qualquer', 'Marcos', 'Thor (Golden)'));
    await reply(actions(NOW + 1000), r.conversationId, { text: 'Oi, Marcos!' });
    expect((await getConversation(t.db, user.businessId, r.conversationId, NOW))?.status).toBe('comigo');
  });

  it('fora da janela de 24h bloqueia texto livre no servidor e aceita só modelo aprovado', async () => {
    const r = await ingest(ctx(), msg('5521900000012', 'Pergunta nova sobre assunto raro zzz', 'Helena', 'Amora (Cocker)'));
    const late = NOW + 25 * HOUR;
    expect(await reply(actions(late), r.conversationId, { text: 'Oi!' })).toEqual({ ok: false, error: 'janela_fechada' });
    const tpl = await t.d1.prepare('select id from templates limit 1').first<{ id: string }>();
    const ok = await reply(actions(late), r.conversationId, { templateId: tpl?.id });
    expect(ok.ok).toBe(true);
    const last = (await t.db.select().from(messages).where(eq(messages.conversationId, r.conversationId)).all()).at(-1);
    expect(last?.text).toContain('Helena');
  });

  it('não acessa conversa de outro negócio', async () => {
    const other = await createBusiness(t.db, 'outra@exemplo.test');
    const r = await ingest(ctx(), msg('5521900000013', 'Algo de outro negócio qwerty'));
    expect(await assume({ db: t.db, env: t.env, user: other, now: NOW }, r.conversationId)).toEqual({ ok: false, error: 'nao_encontrada' });
    expect(await getConversation(t.db, other.businessId, r.conversationId, NOW)).toBeNull();
  });
});

describe('fila, busca e sugestões', () => {
  it('busca por nome, telefone e pet (sem acento) no servidor', async () => {
    const params = { filtro: 'ativas' as const, since: 0 };
    const byName = await listConversations(t.db, user.businessId, { ...params, q: 'luciana' }, NOW);
    expect(byName.map((c) => c.cliente)).toEqual(['Luciana Prado']);
    expect((await listConversations(t.db, user.businessId, { ...params, q: '900000003' }, NOW))).toHaveLength(1);
    expect((await listConversations(t.db, user.businessId, { ...params, q: 'poodle' }, NOW))).toHaveLength(1);
    expect((await listConversations(t.db, user.businessId, { ...params, q: 'inexistente' }, NOW))).toHaveLength(0);
  });

  it('a fila põe a sineta primeiro, pela maior espera', async () => {
    const list = await listConversations(t.db, user.businessId, { filtro: 'ativas', q: '', since: 0 }, NOW + 10 * 60_000);
    expect(list[0]?.status).toBe('sineta');
    const waits = list.filter((c) => c.status === 'sineta').map((c) => c.esperaMin);
    expect([...waits].sort((a, b) => b - a)).toEqual(waits);
  });

  it('sugestões excluem respostas já enviadas e olham a última mensagem sem resposta', async () => {
    const a = await ingest(ctx(), msg('5521900000020', 'Qual o horário do banho e tosa?', 'Paulo'));
    await ingest(ctx(NOW + 1000), msg('5521900000020', 'E vocês aceitam pix ou cartão?', 'Paulo'));
    const suggestions = await suggestionsFor(t.db, user.businessId, a.conversationId);
    const titles = suggestions.map((s) => s.titulo);
    expect(titles).not.toContain('Horário de banho e tosa');
    const conv = await t.db.select().from(conversations).where(eq(conversations.id, a.conversationId)).get();
    expect(conv?.status).toBe('bot');
  });
});
