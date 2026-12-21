import { describe, expect, it } from 'vitest';
import { assertSeedAllowed } from '../../scripts/seed/guard';

describe('seed de demonstração', () => {
  it('é recusado em produção, por NODE_ENV ou DOFRI_ENV', () => {
    expect(() => assertSeedAllowed({ NODE_ENV: 'production' })).toThrow(/recusado em produção/);
    expect(() => assertSeedAllowed({ DOFRI_ENV: 'Production' })).toThrow(/recusado em produção/);
    expect(() => assertSeedAllowed({ DOFRI_ENV: 'producao', NODE_ENV: 'development' })).toThrow();
  });

  it('roda em desenvolvimento e nos testes', () => {
    expect(() => assertSeedAllowed({})).not.toThrow();
    expect(() => assertSeedAllowed({ NODE_ENV: 'development' })).not.toThrow();
    expect(() => assertSeedAllowed({ NODE_ENV: 'test' })).not.toThrow();
  });
});
