import { Hono } from 'hono';
import { getDb } from '../db/client';
import type { AppBindings } from '../env';
import { buildBackup, exportCsv, EXPORT_KINDS, type ExportKind } from '../services/export';

export const exportRoutes = new Hono<AppBindings>();

const NO_STORE = { 'cache-control': 'no-store' };

exportRoutes.get('/exportar/:arquivo', async (c) => {
  const kind = c.req.param('arquivo').replace(/\.csv$/, '') as ExportKind;
  if (!c.req.param('arquivo').endsWith('.csv') || !EXPORT_KINDS.includes(kind)) return c.json({ erro: 'nao_encontrada' }, 404);
  const csv = await exportCsv(getDb(c.env.DB), c.get('user').businessId, kind);
  return new Response(csv, {
    headers: { ...NO_STORE, 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="dofri-${kind}.csv"` },
  });
});

exportRoutes.get('/backup.json', async (c) => {
  const now = Date.now();
  const backup = await buildBackup(getDb(c.env.DB), c.get('user').businessId, now);
  const dia = new Date(now).toISOString().slice(0, 10);
  return new Response(JSON.stringify(backup, null, 2), {
    headers: { ...NO_STORE, 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="dofri-backup-${dia}.json"` },
  });
});
