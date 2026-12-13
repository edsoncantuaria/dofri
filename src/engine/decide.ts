import { markdownToPlain, normalize } from '../lib/text';
import { localParts } from '../lib/time';
import type { AiFn } from './ai';
import { confidentAnswer } from './match';
import { checkSinetaRules } from './rules';
import type { AnswerLite, AssistantConfig, BusinessHours } from './types';

export type Decision =
  | { kind: 'greeting'; text: string }
  | { kind: 'answer'; text: string; answerId: string; via: 'faq' | 'ia' }
  | { kind: 'sineta'; text: string; reason: string; trigger: 'regra' | 'sem_resposta' | 'ia_indisponivel' };

export interface DecideInput {
  text: string;
  assistant: AssistantConfig;
  answers: AnswerLite[];
  now: number;
  ai: AiFn | null;
}

const GREETING = /^(oi+|ola|e ai|opa|bom dia|boa tarde|boa noite)[\s!.,?]*$/;

const TONE_PREFIX = { direta: '', calorosa: 'Claro! ', formal: 'Com certeza. ' } as const;

function parseRange(label: string): [number, number] | null {
  const m = label.match(/(\d{1,2}):(\d{2}).*?(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return [Number(m[1]) * 60 + Number(m[2]), Number(m[3]) * 60 + Number(m[4])];
}

export function isOpenNow(hours: BusinessHours, now: number): boolean {
  const { weekday, minutes } = localParts(now);
  const label = weekday === 0 ? hours.domingo : weekday === 6 ? hours.sabado : hours.segSex;
  const range = parseRange(label);
  return range !== null && minutes >= range[0] && minutes < range[1];
}

function sinetaText(assistant: AssistantConfig, open: boolean, intro: string): string {
  const who = assistant.responsible || 'a equipe';
  const base = `${intro} A conversa foi passada para ${who} continuar com você.`;
  return open || !assistant.afterHours ? base : `${base} ${assistant.afterHours}`;
}

function answerText(assistant: AssistantConfig, answer: AnswerLite): string {
  return TONE_PREFIX[assistant.tone] + markdownToPlain(answer.markdown);
}

/**
 * Motor de resposta. Ordem: saudação → regras de sineta (handoff, nunca lacuna) →
 * resposta aprovada → IA restrita às respostas aprovadas → sem resposta (sineta + lacuna).
 */
export async function decide(input: DecideInput): Promise<Decision> {
  const { text, assistant, answers, now, ai } = input;
  if (GREETING.test(normalize(text).trim())) {
    return { kind: 'greeting', text: assistant.greeting || `Oi! Aqui é ${assistant.name}. Pergunte por aqui sobre serviços e horários.` };
  }
  const open = isOpenNow(assistant.hours, now);
  const rule = checkSinetaRules(text, assistant.rules);
  if (rule) {
    return {
      kind: 'sineta',
      trigger: 'regra',
      reason: rule.reason,
      text: sinetaText(assistant, open, 'Certo.'),
    };
  }
  const direct = confidentAnswer(text, answers);
  if (direct) return { kind: 'answer', answerId: direct.id, via: 'faq', text: answerText(assistant, direct) };

  if (ai && answers.length) {
    const result = await ai(text, answers, assistant);
    if (result.kind === 'answer') {
      return { kind: 'answer', answerId: result.answerId, via: 'ia', text: TONE_PREFIX[assistant.tone] + markdownToPlain(result.text) };
    }
    if (result.kind === 'error') {
      return {
        kind: 'sineta',
        trigger: 'ia_indisponivel',
        reason: `IA indisponível: ${result.message}`,
        text: sinetaText(assistant, open, 'Não foi possível consultar as respostas agora.'),
      };
    }
  }
  return {
    kind: 'sineta',
    trigger: 'sem_resposta',
    reason: 'Pergunta sem resposta aprovada na base',
    text: sinetaText(assistant, open, 'Essa pergunta não tem resposta aprovada.'),
  };
}
