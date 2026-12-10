/** Minúsculas sem acento, para comparar texto de cliente com respostas aprovadas. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

const STOPWORDS = new Set([
  'voces', 'tenho', 'queria', 'saber', 'como', 'para', 'sobre', 'quando', 'quero', 'gostaria',
  'posso', 'podem', 'fazem', 'ola', 'oi', 'bom', 'boa', 'dia', 'tarde', 'noite', 'favor', 'poderia',
]);

/** Palavras com conteúdo (>= 4 letras, sem saudações) usadas para agrupar dúvidas iguais. */
export function significantWords(text: string): string[] {
  return normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
}

/** Chave estável de uma dúvida: palavras relevantes ordenadas e sem repetição. */
export function groupKey(question: string): string {
  return [...new Set(significantWords(question))].sort().join(' ');
}

/** Similaridade (Jaccard) entre duas chaves de dúvida, de 0 a 1. */
export function keySimilarity(a: string, b: string): number {
  const sa = new Set(a.split(' ').filter(Boolean));
  const sb = new Set(b.split(' ').filter(Boolean));
  if (!sa.size || !sb.size) return 0;
  let inter = 0;
  for (const w of sa) if (sb.has(w)) inter += 1;
  return inter / (sa.size + sb.size - inter);
}

/** Markdown → texto simples (sem #, **, listas), como o cliente lê no WhatsApp. */
export function markdownToPlain(markdown: string): string {
  return markdown
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/^[-*]\s+/gm, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 && !raw.trim().startsWith('+') && !digits.startsWith('55') ? `55${digits}` : digits;
}

/** 5521900000013 → +55 (21) 90000-0013 */
export function formatPhone(digits: string): string {
  const m = digits.match(/^(55)(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `+${m[1]} (${m[2]}) ${m[3]}-${m[4]}` : `+${digits}`;
}
