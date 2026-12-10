import type { Env } from '../env';
import { normalize, significantWords } from '../lib/text';
import type { AnswerLite, AssistantConfig } from './types';

export type AiResult =
  | { kind: 'answer'; answerId: string; text: string }
  | { kind: 'unknown' }
  | { kind: 'error'; message: string };

export type AiFn = (question: string, answers: AnswerLite[], assistant: AssistantConfig) => Promise<AiResult>;

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

function systemPrompt(answers: AnswerLite[], assistant: AssistantConfig): string {
  const base = answers.map((a) => `### [${a.id}] ${a.title}\n${a.markdown}`).join('\n\n');
  return [
    `Você é ${assistant.name}, atendente de WhatsApp de um pequeno negócio. Tom: ${assistant.tone}.`,
    'Responda SOMENTE com informações das respostas aprovadas abaixo. Nunca invente preço, prazo ou política.',
    'Se a pergunta não for coberta por uma delas, responda que não sabe.',
    'Responda em JSON puro: {"answerId":"<id da resposta usada ou null>","text":"<mensagem ao cliente>"}.',
    'Com answerId null o texto é ignorado.',
    '',
    'RESPOSTAS APROVADAS:',
    base,
  ].join('\n');
}

export function parseAiReply(content: string, answers: AnswerLite[]): AiResult {
  try {
    const json = JSON.parse(content.replace(/^```(?:json)?|```$/gm, '').trim()) as {
      answerId?: unknown;
      text?: unknown;
    };
    const known = answers.find((a) => a.id === json.answerId);
    if (!known) return { kind: 'unknown' };
    if (typeof json.text !== 'string' || !json.text.trim()) return { kind: 'unknown' };
    return { kind: 'answer', answerId: known.id, text: json.text.trim() };
  } catch {
    return { kind: 'error', message: 'Resposta da IA fora do formato JSON esperado' };
  }
}

async function callOpenRouter(env: Env, question: string, answers: AnswerLite[], assistant: AssistantConfig): Promise<AiResult> {
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.OPENROUTER_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: env.OPENROUTER_MODEL ?? 'inclusionai/ling-3.0-flash',
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt(answers, assistant) },
          { role: 'user', content: question },
        ],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { kind: 'error', message: `OpenRouter respondeu ${response.status}` };
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return parseAiReply(data.choices?.[0]?.message?.content ?? '', answers);
  } catch (error) {
    return { kind: 'error', message: error instanceof Error ? error.message : 'Falha ao chamar a IA' };
  }
}

/** Stub dos testes: "entende" a pergunta se ela citar alguma palavra-chave de uma resposta aprovada. */
function stubAi(question: string, answers: AnswerLite[]): AiResult {
  const words = new Set(significantWords(question));
  const hit = answers.find((a) => a.keywords.some((k) => words.has(normalize(k))));
  return hit ? { kind: 'answer', answerId: hit.id, text: hit.markdown } : { kind: 'unknown' };
}

/** IA restrita às respostas aprovadas; `null` quando não há chave nem stub configurados. */
export function createAi(env: Env): AiFn | null {
  if (env.AI_STUB === '1') return async (question, answers) => stubAi(question, answers);
  if (!env.OPENROUTER_API_KEY) return null;
  return (question, answers, assistant) => callOpenRouter(env, question, answers, assistant);
}
