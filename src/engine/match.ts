import { normalize, significantWords } from '../lib/text';
import type { AnswerLite } from './types';

export interface Match {
  answer: AnswerLite;
  coverage: number;
}

/** Cobertura mínima das palavras da pergunta para responder sem IA. */
export const MIN_COVERAGE = 0.6;

function tokenScore(token: string, answer: AnswerLite, title: string, body: string): number {
  if (answer.keywords.some((k) => normalize(k) === token)) return 3;
  if (title.includes(token)) return 2;
  return body.includes(token) ? 1 : 0;
}

/** Melhor resposta aprovada para a pergunta, com a fração das palavras que ela cobre (0–1). */
export function bestAnswer(question: string, answers: AnswerLite[]): Match | null {
  const tokens = [...new Set(significantWords(question))];
  if (!tokens.length) return null;
  let best: Match | null = null;
  let bestScore = 0;
  for (const answer of answers) {
    const title = normalize(`${answer.title} ${answer.theme}`);
    const body = normalize(answer.markdown);
    const scores = tokens.map((t) => tokenScore(t, answer, title, body));
    const total = scores.reduce((sum, s) => sum + s, 0);
    const strong = scores.some((s) => s >= 2);
    if (strong && total > bestScore) {
      bestScore = total;
      best = { answer, coverage: total / (tokens.length * 3) };
    }
  }
  return best;
}

export function confidentAnswer(question: string, answers: AnswerLite[]): AnswerLite | null {
  const match = bestAnswer(question, answers);
  return match && match.coverage >= MIN_COVERAGE ? match.answer : null;
}

/**
 * Respostas sugeridas para a conversa: excluem as já enviadas nela e priorizam a última
 * mensagem do cliente sem resposta (`focusText`); as demais falas pesam menos.
 */
export function suggestAnswers(
  focusText: string,
  otherTexts: string[],
  answers: AnswerLite[],
  excludeIds: Set<string>,
  limit = 3,
): AnswerLite[] {
  const ranked = answers
    .filter((a) => !excludeIds.has(a.id))
    .map((answer) => {
      const focus = bestAnswer(focusText, [answer])?.coverage ?? 0;
      const others = otherTexts.reduce((t, text) => t + (bestAnswer(text, [answer])?.coverage ?? 0), 0);
      return { answer, score: focus * 3 + others };
    })
    .filter((x) => x.score >= 0.3)
    .sort((a, b) => b.score - a.score);
  return ranked.slice(0, limit).map((x) => x.answer);
}
