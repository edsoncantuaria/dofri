import { normalize } from '../lib/text';
import type { SinetaRules } from './types';

export type RuleHit = { reason: string } | null;

const HUMAN = /\b(humano|atendente|pessoa de verdade|falar com (alguem|uma pessoa|a dona|o dono|o gerente)|chama (alguem|a dona|o dono))\b/;
const COMPLAINT =
  /\b(reclam\w*|pessimo|horrivel|absurdo|inaceitavel|insatisfeit\w*|decepcion\w*|procon|devolv\w*|nao gostei|errado|errada|veio errad\w*|troca)\b/;
const MONEY = /r\$\s*([\d.]+(?:,\d{1,2})?)|\b([\d.]+(?:,\d{1,2})?)\s*reais\b/g;

/** Valores em reais citados na mensagem ("R$ 450", "1.200,50 reais"). */
export function extractReais(text: string): number[] {
  const found: number[] = [];
  for (const match of normalize(text).matchAll(MONEY)) {
    const raw = (match[1] ?? match[2] ?? '').replace(/\./g, '').replace(',', '.');
    const value = Number(raw);
    if (Number.isFinite(value)) found.push(value);
  }
  return found;
}

/** Regras de sineta do dono: disparam handoff e nunca geram lacuna. */
export function checkSinetaRules(text: string, rules: SinetaRules): RuleHit {
  const norm = normalize(text);
  if (rules.humanRequest && HUMAN.test(norm)) {
    return { reason: 'Regra de chamado: cliente pediu para falar com uma pessoa' };
  }
  if (rules.complaint && COMPLAINT.test(norm)) {
    return { reason: 'Regra de chamado: reclamação identificada' };
  }
  if (rules.valueAbove && extractReais(text).some((v) => v > rules.valueAboveReais)) {
    return { reason: `Regra de chamado: valor acima de R$ ${rules.valueAboveReais}` };
  }
  const keyword = rules.keywords.map(normalize).find((k) => k.length >= 3 && norm.includes(k));
  if (keyword) return { reason: `Regra de chamado: palavra-chave “${keyword}”` };
  return null;
}
