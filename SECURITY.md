# Segurança

Encontrou uma vulnerabilidade? Não abra uma issue pública: envie os detalhes de forma privada para o mantenedor pelo contato do perfil do GitHub.

O que o projeto já faz: senhas com PBKDF2, sessão em cookie `HttpOnly`/`Secure`/`SameSite=Lax` guardada em hash no D1, limite de tentativas de login, `POST /api/webhooks/waha` autenticado por segredo comparado em tempo constante, webhook da Meta com `X-Hub-Signature-256` validado sobre o corpo cru, token e app secret da Meta só como secrets do Worker, validação de entrada com zod, isolamento de dados por negócio em toda consulta, webhook do Mercado Pago com assinatura validada e pagamento relido na API do provedor. Nenhum segredo vai para o repositório: só `.dev.vars.example` e `.env.example`, com nomes.
