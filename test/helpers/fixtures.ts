import { register } from '../../src/auth/service';
import { sessionUser } from '../../src/auth/service';
import type { AppDb } from '../../src/db/client';
import type { SessionUser } from '../../src/env';
import { createAnswer } from '../../src/services/answers';

export const NOW = Date.UTC(2026, 11, 9, 13, 0, 0); // 09/12/2026 10:00 em Brasília

export async function createBusiness(db: AppDb, email = 'carla@exemplo.test', now = NOW): Promise<SessionUser> {
  const result = await register(db, { negocio: 'Pet Shop Teste', nome: 'Carla', email, senha: 'senha-segura-1' }, now);
  if ('error' in result) throw new Error(result.error);
  const user = await sessionUser(db, result.token, now);
  if (!user) throw new Error('sessão não criada');
  return user;
}

export async function seedAnswers(db: AppDb, businessId: string, now = NOW): Promise<Record<string, string>> {
  const input = (title: string, theme: string, keywords: string[], markdown: string) => ({
    title, theme, keywords, markdown, status: 'ativa' as const,
  });
  return {
    horario: await createAnswer(db, businessId, input('Horário de banho e tosa', 'Banho e tosa', ['horário', 'agendar', 'banho', 'tosa'], 'Atendemos de **segunda a sexta das 8h30 às 18h**.'), now),
    preco: await createAnswer(db, businessId, input('Preços de banho por porte', 'Preços', ['preço', 'quanto', 'custa', 'valor', 'banho'], '- **Pequeno:** R$ 55\n- **Grande:** R$ 95'), now),
    pagamento: await createAnswer(db, businessId, input('Formas de pagamento', 'Pagamento', ['pix', 'cartão', 'parcela', 'pagamento'], 'Aceitamos **Pix** e cartão.'), now),
  };
}
