import { significantWords } from '../lib/text';
import type { AnswerInput } from './answers';

/** Modelos de partida para um pet shop. Entram como rascunho: o dono revisa e ativa. */
export const PET_SHOP_MODELS: AnswerInput[] = [
  { title: 'Preços de banho por porte', theme: 'Preços', status: 'rascunho', keywords: ['preço', 'quanto', 'custa', 'valor', 'banho', 'porte'], markdown: 'O valor do banho depende do porte do seu pet. Me diga a raça ou o peso aproximado que a equipe confirma o valor certo.' },
  { title: 'Horário de banho e tosa', theme: 'Banho e tosa', status: 'rascunho', keywords: ['horário', 'agenda', 'agendar', 'marcar', 'banho', 'tosa'], markdown: 'Atendemos banho e tosa com hora marcada. Diga o dia que prefere e a equipe confirma o horário livre.' },
  { title: 'Táxi-dog e entrega', theme: 'Entrega', status: 'rascunho', keywords: ['busca', 'entrega', 'táxi', 'frete', 'buscar'], markdown: 'Fazemos busca e devolução do seu pet em alguns bairros. Informe seu bairro que confirmamos a taxa.' },
  { title: 'Formas de pagamento', theme: 'Pagamento', status: 'rascunho', keywords: ['cartão', 'pix', 'parcela', 'pagamento', 'pagar', 'débito', 'crédito'], markdown: 'Aceitamos Pix, dinheiro e cartões de débito e crédito.' },
  { title: 'Vacinas para o banho', theme: 'Vacinas', status: 'rascunho', keywords: ['vacina', 'vacinas', 'carteira', 'filhote'], markdown: 'Pedimos a carteira de vacinação em dia no primeiro banho. Pode mandar uma foto por aqui.' },
  { title: 'Horário de funcionamento da loja', theme: 'Horários', status: 'rascunho', keywords: ['aberto', 'abre', 'fecha', 'funcionamento', 'horário'], markdown: 'Nosso horário de funcionamento está na descrição desta conversa. Se precisar de algo fora dele, deixe sua mensagem.' },
  { title: 'Cuidados com filhotes', theme: 'Banho e tosa', status: 'rascunho', keywords: ['filhote', 'cachorrinho', 'primeiro', 'idade'], markdown: 'Filhotes podem tomar banho depois do ciclo de vacinas. Conte a idade do seu filhote que a equipe orienta.' },
  { title: 'Cancelar ou remarcar', theme: 'Banho e tosa', status: 'rascunho', keywords: ['cancelar', 'remarcar', 'desmarcar', 'adiar'], markdown: 'Para remarcar um horário, avise com antecedência e encaixamos o seu pet em outro dia.' },
];

/** Divide markdown em respostas: cada título (#, ##, ###) abre uma resposta. */
export function parseMarkdownAnswers(markdown: string): AnswerInput[] {
  const result: AnswerInput[] = [];
  let title = '';
  let body: string[] = [];
  const flush = (): void => {
    const text = body.join('\n').trim();
    if (title && text) {
      result.push({
        title: title.slice(0, 120),
        theme: 'Geral',
        status: 'ativa',
        keywords: [...new Set(significantWords(title))].slice(0, 12),
        markdown: text.slice(0, 4000),
      });
    }
  };
  for (const line of markdown.split('\n')) {
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      flush();
      title = heading[1]?.trim() ?? '';
      body = [];
    } else {
      body.push(line);
    }
  }
  flush();
  return result;
}
