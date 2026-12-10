import { describe, expect, it } from 'vitest';
import { decide } from '../../src/engine/decide';
import { bestAnswer, confidentAnswer, suggestAnswers } from '../../src/engine/match';
import { checkSinetaRules, extractReais } from '../../src/engine/rules';
import { DEFAULT_HOURS, DEFAULT_RULES, type AnswerLite, type AssistantConfig } from '../../src/engine/types';

const answers: AnswerLite[] = [
  { id: 'a1', title: 'Horário de banho e tosa', theme: 'Banho e tosa', keywords: ['horário', 'banho', 'tosa'], markdown: 'Atendemos **segunda a sexta**.' },
  { id: 'a2', title: 'Preços de banho', theme: 'Preços', keywords: ['preço', 'quanto', 'custa', 'banho'], markdown: 'Banho pequeno R$ 55.' },
  { id: 'a3', title: 'Formas de pagamento', theme: 'Pagamento', keywords: ['pix', 'cartão'], markdown: 'Aceitamos Pix.' },
];

const assistant: AssistantConfig = {
  name: 'Bia', tone: 'calorosa', greeting: 'Oi! Aqui é a Bia.', afterHours: 'Voltamos amanhã.',
  hours: DEFAULT_HOURS, rules: DEFAULT_RULES, responsible: 'Carla', neverPromisePrice: true,
};
const WEEKDAY_NOON = Date.UTC(2026, 11, 9, 15, 0, 0); // quarta 12:00 em Brasília

describe('regras de sineta', () => {
  it('extrai valores em reais', () => {
    expect(extractReais('quero um desconto, o orçamento deu R$ 450,50 e outro de 1.200 reais')).toEqual([450.5, 1200]);
  });
  it('dispara por pedido de humano, reclamação, valor e palavra-chave', () => {
    expect(checkSinetaRules('quero falar com um atendente', DEFAULT_RULES)?.reason).toMatch(/pessoa/);
    expect(checkSinetaRules('Isso é um absurdo, vou reclamar', DEFAULT_RULES)?.reason).toMatch(/reclamação/);
    expect(checkSinetaRules('Dá desconto no pacote de R$ 450?', DEFAULT_RULES)?.reason).toMatch(/acima de R\$ 300/);
    expect(checkSinetaRules('quero cancelar o plano', DEFAULT_RULES)?.reason).toMatch(/cancelar/);
  });
  it('não dispara com valor abaixo do limite ou regra desligada', () => {
    expect(checkSinetaRules('o banho de R$ 55 inclui tosa?', DEFAULT_RULES)).toBeNull();
    expect(checkSinetaRules('R$ 900', { ...DEFAULT_RULES, valueAbove: false })).toBeNull();
  });
});

describe('resposta aprovada', () => {
  it('responde quando a pergunta é coberta', () => {
    expect(confidentAnswer('Qual o horário do banho e tosa?', answers)?.id).toBe('a1');
    expect(confidentAnswer('Quanto custa o banho?', answers)?.id).toBe('a2');
  });
  it('não responde quando só parte da pergunta é coberta', () => {
    const match = bestAnswer('Vocês aceitam gato bravo no banho e tosa?', answers);
    expect(match?.coverage ?? 0).toBeLessThan(0.6);
    expect(confidentAnswer('Vocês aceitam gato bravo no banho e tosa?', answers)).toBeNull();
  });
  it('sugere sem repetir as já enviadas e prioriza a última mensagem', () => {
    const picked = suggestAnswers('aceitam pix ou cartão?', ['qual o horário do banho'], answers, new Set(['a1']));
    expect(picked[0]?.id).toBe('a3');
    expect(picked.map((a) => a.id)).not.toContain('a1');
  });
});

describe('decide', () => {
  const base = { assistant, answers, now: WEEKDAY_NOON, ai: null };
  it('saudação não vira lacuna nem sineta', async () => {
    expect(await decide({ ...base, text: 'Bom dia!' })).toMatchObject({ kind: 'greeting' });
  });
  it('resposta aprovada tem prioridade, com prefixo do tom e sem markdown', async () => {
    const d = await decide({ ...base, text: 'Qual o horário do banho e tosa?' });
    expect(d).toMatchObject({ kind: 'answer', answerId: 'a1', via: 'faq' });
    expect(d.text).toBe('Claro! Atendemos segunda a sexta.');
  });
  it('regra de sineta vence mesmo havendo resposta aprovada', async () => {
    const d = await decide({ ...base, text: 'Quanto custa o banho? Quero falar com um atendente' });
    expect(d).toMatchObject({ kind: 'sineta', trigger: 'regra' });
  });
  it('usa a IA só quando não há resposta segura e valida o id devolvido', async () => {
    const ai = async () => ({ kind: 'answer' as const, answerId: 'a3', text: 'Aceitamos Pix sim.' });
    const d = await decide({ ...base, ai, text: 'dá pra acertar na hora pelo celular?' });
    expect(d).toMatchObject({ kind: 'answer', via: 'ia', answerId: 'a3' });
  });
  it('IA que não sabe ou falha cai na sineta', async () => {
    const unknown = await decide({ ...base, ai: async () => ({ kind: 'unknown' }), text: 'aceitam gato bravo?' });
    expect(unknown).toMatchObject({ kind: 'sineta', trigger: 'sem_resposta' });
    const failed = await decide({ ...base, ai: async () => ({ kind: 'error', message: 'timeout' }), text: 'aceitam gato bravo?' });
    expect(failed).toMatchObject({ kind: 'sineta', trigger: 'ia_indisponivel' });
  });
  it('fora do horário a mensagem da sineta traz o aviso configurado', async () => {
    const night = Date.UTC(2026, 11, 9, 2, 0, 0);
    const d = await decide({ ...base, now: night, text: 'aceitam gato bravo?' });
    expect(d.text).toContain('Voltamos amanhã.');
  });
});
