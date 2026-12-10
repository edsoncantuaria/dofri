export interface SinetaRules {
  humanRequest: boolean;
  complaint: boolean;
  noAnswer: boolean;
  valueAbove: boolean;
  valueAboveReais: number;
  keywords: string[];
}

export interface BusinessHours {
  segSex: string;
  sabado: string;
  domingo: string;
}

export type Tone = 'direta' | 'calorosa' | 'formal';

export interface AssistantConfig {
  name: string;
  tone: Tone;
  greeting: string;
  afterHours: string;
  hours: BusinessHours;
  rules: SinetaRules;
  responsible: string;
  neverPromisePrice: boolean;
}

export interface AnswerLite {
  id: string;
  title: string;
  theme: string;
  keywords: string[];
  markdown: string;
}

export const DEFAULT_RULES: SinetaRules = {
  humanRequest: true,
  complaint: true,
  noAnswer: true,
  valueAbove: true,
  valueAboveReais: 300,
  keywords: ['reclamação', 'errado', 'machucado', 'cancelar', 'gerente'],
};

export const DEFAULT_HOURS: BusinessHours = {
  segSex: '08:30 às 19:00',
  sabado: '09:00 às 17:00',
  domingo: 'Fechado',
};
