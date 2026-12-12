import type { Decision } from '../engine/decide';
import type { TeamSummary } from './conv-dto';

interface Turn {
  author: string;
  text: string;
  sourceTitle?: string | null;
}

function clip(text: string, max = 160): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** Resumo pronto para a equipe quando a sineta toca, montado só do que a conversa já diz. */
export function buildSummary(
  turns: Turn[],
  botName: string,
  trigger: Extract<Decision, { kind: 'sineta' }>['trigger'],
): TeamSummary {
  const customer = turns.filter((t) => t.author === 'cliente');
  const last = customer[customer.length - 1]?.text ?? '';
  const sources = [...new Set(turns.map((t) => t.sourceTitle).filter((t): t is string => !!t))];
  const answered = sources.length
    ? `${botName} já respondeu com as respostas aprovadas: ${sources.join(', ')}.`
    : `${botName} ainda não respondeu nada nesta conversa.`;
  const suggestion = {
    regra: 'Ler a mensagem com calma e responder pessoalmente: a regra de chamado exige uma pessoa.',
    sem_resposta: 'Responder o cliente e, depois, transformar a dúvida em resposta aprovada no caderno de lacunas.',
    ia_indisponivel: 'Responder manualmente; a IA estava indisponível quando a mensagem chegou.',
  }[trigger];
  return { oQueQuer: clip(last), jaRespondido: answered, sugestao: suggestion };
}
