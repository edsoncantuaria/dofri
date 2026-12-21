import { getCookie } from 'hono/cookie';
import { Hono } from 'hono';
import { requireSession, sameOriginOnly, SESSION_COOKIE } from './auth/middleware';
import { sessionUser } from './auth/service';
import { getDb } from './db/client';
import type { AppBindings } from './env';
import { authRoutes } from './routes/auth';
import { PLANS } from './billing/plans';
import { contentRoutes } from './routes/content';
import { conversationRoutes } from './routes/conversations';
import { exportRoutes } from './routes/export';
import { paymentWebhookRoutes } from './routes/payment-webhook';
import { planRoutes } from './routes/plan';
import { sessionRoutes } from './routes/session';
import { templateRoutes } from './routes/templates';
import { testChatRoutes } from './routes/testchat';
import { whatsappRoutes } from './routes/whatsapp';
import { webhookRoutes } from './routes/webhooks';

export const app = new Hono<AppBindings>();

app.get('/api/saude', (c) => c.json({ ok: true }));

// Autenticação, WhatsApp (segredo) e webhooks de pagamento: sem sessão de painel.
app.use('/api/*', sameOriginOnly);
app.route('/api/auth', authRoutes);
app.get('/api/planos', (c) => c.json({ planos: PLANS }));
app.route('/api', paymentWebhookRoutes);
app.route('/api', webhookRoutes);

// Tudo abaixo exige sessão e opera só no negócio (tenant) do usuário logado.
app.use('/api/*', requireSession);
app.route('/api', sessionRoutes);
app.route('/api', contentRoutes);
app.route('/api', exportRoutes);
app.route('/api', whatsappRoutes);
app.route('/api', templateRoutes);
app.route('/api/conversas', conversationRoutes);
app.route('/api/plano', planRoutes);
app.route('/api/testar', testChatRoutes);
app.notFound((c) => c.json({ erro: 'nao_encontrada' }, 404));

// Páginas do painel: sem sessão vão para o login antes de qualquer HTML ser servido.
app.get('/*', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  const user = token ? await sessionUser(getDb(c.env.DB), token, Date.now()) : null;
  if (!user) {
    const url = new URL(c.req.url);
    const next = encodeURIComponent(url.pathname + url.search);
    return c.redirect(`/entrar.html?proximo=${next}`, 302);
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
