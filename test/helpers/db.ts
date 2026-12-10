import { readFileSync } from 'node:fs';
import { Miniflare } from 'miniflare';
import { getDb, type AppDb } from '../../src/db/client';
import type { Env } from '../../src/env';

export interface TestDb {
  db: AppDb;
  d1: D1Database;
  env: Env;
  close: () => Promise<void>;
}

const MIGRATION = readFileSync(new URL('../../migrations/0000_init.sql', import.meta.url), 'utf8');

/** D1 local em memória (Miniflare) com as migrations reais aplicadas. */
export async function createTestDb(overrides: Partial<Env> = {}): Promise<TestDb> {
  const mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok"); } }',
    d1Databases: { DB: crypto.randomUUID() },
  });
  const d1 = (await mf.getD1Database('DB')) as unknown as D1Database;
  for (const statement of MIGRATION.split('--> statement-breakpoint')) {
    if (statement.trim()) await d1.prepare(statement).run();
  }
  const env = { DB: d1, APP_URL: 'http://localhost:8789', INBOUND_SECRET: 'segredo-de-teste', ...overrides } as Env;
  return { db: getDb(d1), d1, env, close: () => mf.dispose() };
}
