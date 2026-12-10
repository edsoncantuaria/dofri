export interface DemoMessage {
  autor: 'cliente' | 'bot' | 'humano' | 'nota';
  hora: string;
  texto: string;
  responsavel?: string;
  fonteId?: string;
  confianca?: string;
  tocouSineta?: boolean;
}

export interface DemoConversation {
  id: string;
  cliente: string;
  telefone: string;
  pet: string;
  status: string;
  atendente: string;
  esperaMin?: number;
  motivoSineta?: string;
  resumoEquipe?: { oQueQuer: string; jaRespondido: string; sugestao: string };
  dia?: string;
  mensagens: DemoMessage[];
}

export interface DemoGap {
  id: string;
  pergunta: string;
  temaSugerido: string;
  conversaOrigemId: string | null;
  msgOrigem?: number;
  outras?: { conversaId: string; msg: number }[];
  trecho?: string;
  clienteExemplo: string;
}

export interface DemoData {
  negocio: { nome: string; cidade: string; telefoneDemo: string };
  assistente: {
    nome: string;
    tom: 'direta' | 'calorosa' | 'formal';
    saudacao: string;
    foraHorario: string;
    horario: { segSex: string; sabado: string; domingo: string };
    regrasSineta: { valorAcimaReais: number; palavrasChave: string[] };
    destinoSineta: { responsavelPadrao: string; numeroEquipe: string };
  };
  equipe: { nome: string; resolvidas: number }[];
  diario: { dia: string; bot: number; sineta: number }[];
  tempoMedioAssumirSeg: number;
  respostas: { id: string; titulo: string; tema: string; status: 'ativa' | 'rascunho'; usos: number; palavras: string[]; markdown: string }[];
  lacunas: DemoGap[];
  lacunasResolvidas: { id: string; pergunta: string; temaSugerido: string; respostaId: string; ts: string }[];
  anteriores: DemoConversation[];
  conversas: DemoConversation[];
}
