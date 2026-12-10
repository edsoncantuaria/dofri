import { getPlatformProxy } from 'wrangler';
import { getDb } from '../src/db/client';
import { seedDemo } from '../src/seed/demo';

/** Popula o D1 local (o mesmo que `wrangler dev --local` usa) com o negócio de demonstração. */
const proxy = await getPlatformProxy<{ DB: D1Database }>({ configPath: 'wrangler.toml', persist: process.env.SINETA_PERSIST_TO ? { path: process.env.SINETA_PERSIST_TO } : true });
try {
  const db = getDb(proxy.env.DB);
  const result = await seedDemo(db);
  process.stdout.write(`Negócio de demonstração criado.\n  e-mail: ${result.email}\n  senha:  ${result.password}\n`);
} finally {
  await proxy.dispose();
}
