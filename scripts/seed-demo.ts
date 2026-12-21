import { getPlatformProxy } from 'wrangler';
import { getDb } from '../src/db/client';
import { randomToken } from '../src/lib/crypto';
import { seedDemo } from './seed/demo';
import { assertSeedAllowed } from './seed/guard';

assertSeedAllowed(process.env);

/**
 * Popula o D1 local (o mesmo que `wrangler dev --local` usa) com o negócio de demonstração.
 * A senha é sorteada a cada execução; `SEED_DEMO_PASSWORD` fixa uma (usado pelos testes e2e).
 */
const proxy = await getPlatformProxy<{ DB: D1Database }>({ configPath: 'wrangler.toml', persist: process.env.DOFRI_PERSIST_TO ? { path: process.env.DOFRI_PERSIST_TO } : true });
try {
  const db = getDb(proxy.env.DB);
  const result = await seedDemo(db, process.env.SEED_DEMO_PASSWORD || randomToken(9));
  process.stdout.write(`Negócio de demonstração criado.\n  e-mail: ${result.email}\n  senha:  ${result.password}\n`);
} finally {
  await proxy.dispose();
}
