/** O seed cria um negócio com dados fictícios e conta de demonstração: nunca roda onde há dados reais. */
export function assertSeedAllowed(env: Record<string, string | undefined>): void {
  const ambiente = (env.DOFRI_ENV ?? env.NODE_ENV ?? '').toLowerCase();
  if (ambiente === 'production' || ambiente === 'producao') {
    throw new Error('Seed de demonstração recusado em produção: ele cria uma conta fictícia com senha conhecida.');
  }
}
