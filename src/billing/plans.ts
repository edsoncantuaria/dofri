export interface Plan {
  id: string;
  nome: string;
  precoCentavos: number;
  descricao: string;
  destaque: boolean;
  itens: string[];
}

export const PLANS: Plan[] = [
  {
    id: 'balcao',
    nome: 'Balcão',
    precoCentavos: 8900,
    descricao: 'Para quem atende sozinho no WhatsApp.',
    destaque: false,
    itens: ['1 número de WhatsApp', 'Até 500 conversas/mês', 'Respostas ilimitadas em markdown', 'Caderno de lacunas'],
  },
  {
    id: 'loja',
    nome: 'Loja',
    precoCentavos: 14900,
    descricao: 'Para equipe pequena dividir o balcão.',
    destaque: true,
    itens: ['1 número de WhatsApp', 'Até 2.000 conversas/mês', 'Até 5 pessoas na equipe', 'Regras de chamado + aviso no WhatsApp da equipe'],
  },
  {
    id: 'rede',
    nome: 'Rede',
    precoCentavos: 29900,
    descricao: 'Para mais de uma unidade ou alto volume.',
    destaque: false,
    itens: ['Até 3 números de WhatsApp', 'Até 8.000 conversas/mês', 'Equipe ilimitada', 'Exportação CSV e fluxo n8n dedicado'],
  },
];

export type PayMode = 'avista' | 'parcelado' | 'metade' | 'parcial';

export interface Installment {
  numero: number;
  centavos: number;
}

/** Divide em N parcelas; a soma é exatamente o total (o resto de centavos vai na primeira). */
export function splitInstallments(totalCents: number, count: number): Installment[] {
  const base = Math.floor(totalCents / count);
  const rest = totalCents - base * count;
  return Array.from({ length: count }, (_, i) => ({ numero: i + 1, centavos: i === 0 ? base + rest : base }));
}

export const MIN_PARTIAL_CENTS = 1000;

export type PlanPaymentError = 'parcelas_invalidas' | 'valor_parcial_invalido';

/** Quanto é cobrado agora em cada modalidade; o resto fica como saldo da cobrança. */
export function amountDueNow(
  totalCents: number,
  mode: PayMode,
  options: { installments?: number; partialCents?: number },
): { dueNowCents: number; installments: number } | { error: PlanPaymentError } {
  if (mode === 'avista') return { dueNowCents: totalCents, installments: 1 };
  if (mode === 'parcelado') {
    const n = options.installments ?? 0;
    if (!Number.isInteger(n) || n < 2 || n > 12) return { error: 'parcelas_invalidas' };
    return { dueNowCents: totalCents, installments: n };
  }
  if (mode === 'metade') return { dueNowCents: Math.ceil(totalCents / 2), installments: 1 };
  const partial = options.partialCents ?? 0;
  if (!Number.isInteger(partial) || partial < MIN_PARTIAL_CENTS || partial >= totalCents) {
    return { error: 'valor_parcial_invalido' };
  }
  return { dueNowCents: partial, installments: 1 };
}
