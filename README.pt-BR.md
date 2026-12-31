# Vozra

[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-estrito-3178c6)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-f38020)

[English](README.md) · **[Português](README.pt-BR.md)** · [Español](README.es.md)

**Bot de WhatsApp para o comércio do bairro: responde preço, horário e catálogo com o que o dono aprovou e chama o dono quando precisa.**

Para lojinha, salão, pet shop e lanchonete. Não é atendente multilíngue de turismo nem vendedor multicanal com funil, agenda ou cobrança pelo chat.

O Vozra lê as mensagens que chegam no WhatsApp do negócio e responde usando apenas as **respostas aprovadas** pelo dono, sempre citando a fonte. Quando a pergunta não tem resposta aprovada, quando o cliente pede uma pessoa ou reclama, ou quando o orçamento passa de um valor definido, a assistente para, avisa a equipe com um **resumo da conversa** e a conversa sobe para a fila de espera. Perguntas sem resposta viram **lacunas** agrupadas no caderno, e cada lacuna vira uma resposta aprovada com um clique.

A interface está em português do Brasil (mercado-alvo); código, documentação e testes foram escritos para serem legíveis também em inglês.

![Landing do Vozra](prints/hero-1440.png)

![Conversas: fila de espera e conversa aberta](prints/conversas-1440.png)

## O que já funciona

- **Conta e multi-negócio:** cadastro, login (PBKDF2 + cookie `HttpOnly`/`SameSite=Lax` (e `Secure` em https), sessão no D1), limite de tentativas de login, recuperação de senha com link de uso único enviado por SMTP direto ou pelo n8n. Cada conta enxerga só o próprio negócio.
- **Atendimento:** fila de espera, assumir, responder, nota interna, resolver (com confirmação), devolver para a assistente, reabrir; busca no servidor por nome, telefone e pet; janela de 24 horas do WhatsApp aplicada no painel **e** no servidor (fora dela só modelo aprovado).
- **Motor de resposta:** saudação → regras de chamado → resposta aprovada → IA restrita às respostas aprovadas → sem resposta. Regra de chamado **não** gera lacuna; só pergunta sem resposta gera.
- **Caderno de lacunas:** agrupa perguntas parecidas, conta clientes distintos, vira resposta aprovada ou é ignorada.
- **Testar a assistente:** chat de teste pelo mesmo motor do WhatsApp, marcado como teste, que não envia nada.
- **A assistente:** nome, tom, saudação, horário, regras de chamado e WhatsApp da equipe (recebe um resumo a cada chamado).
- **Relatórios e exportações:** calculados dos eventos do período (hoje, 7 e 30 dias), com CSV; menu **Exportar dados** com conversas, respostas, lacunas e cobranças em CSV e o **backup JSON da conta** (isolado por negócio, sem senha, sessão nem token).
- **Plano e pagamento:** à vista, parcelado em 2–12×, metade agora e pagamento parcial (o saldo fica registrado). Checkout Pro do Mercado Pago com `installments`, webhook com assinatura validada, pagamento relido na API do provedor e estorno refletido na cobrança. Sem `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET` a tela diz que o pagamento não está configurado. Cobrança aberta pode ser **cancelada** (o que já foi pago continua registrado) e cobrança com pagamento aprovado tem **recibo** imprimível. Cada cobrança é avulsa: não há renovação automática.
- **Entrega:** o estado de cada mensagem enviada (enviada, entregue, lida, falhou) é atualizado pelos webhooks do WAHA e da Meta.
- **Status do sistema:** lê do ambiente o que está configurado (WhatsApp, IA, e-mail, pagamento) e a fila.

<table>
  <tr>
    <td><img src="prints/lacunas-1440.png" alt="Caderno de lacunas"></td>
    <td><img src="prints/testar-1440.png" alt="Testar a assistente"></td>
  </tr>
  <tr>
    <td><img src="prints/assistente-1440.png" alt="Configuração da assistente"></td>
    <td><img src="prints/plano-1440.png" alt="Plano e pagamento"></td>
  </tr>
</table>

No celular:

<img src="prints/conversas-390.png" alt="Conversas no celular" width="280"> <img src="prints/conversa-390.png" alt="Conversa aberta no celular" width="280">


## Como rodar localmente

Requisitos: Node 22+ e npm. Nada é criado na Cloudflare: o `wrangler dev --local` usa um D1 local.

```bash
npm ci
cp .dev.vars.example .dev.vars        # defina APP_URL=http://127.0.0.1:8789
npm run db:migrate:local              # aplica migrations/ no D1 local
npm run dev                           # http://127.0.0.1:8789
```

Crie a sua conta em `/comecar.html`. Para ver o painel com dados fictícios (opcional, só no D1 local), rode `npm run seed:demo`: o comando mostra o e-mail e uma senha sorteada na hora, e o negócio aparece rotulado como **Dados de demonstração**.

## Configuração

Em desenvolvimento os valores vão no `.dev.vars`; em produção, `npx wrangler secret put <NOME>`. Os arquivos `.dev.vars.example` e `.env.example` têm só os nomes. Para gerar segredos: `openssl rand -hex 32`.

| Variável | Quando | O que é e como obter |
|---|---|---|
| `APP_URL` | sempre (`[vars]` no `wrangler.toml`) | URL pública, sem barra no fim. Entra nos links de e-mail e no pagamento |
| `OPENROUTER_API_KEY` | para a IA | openrouter.ai → Keys. Sem ela só valem as respostas aprovadas com palavra-chave batendo |
| `OPENROUTER_MODEL` | opcional (`[vars]`) | Modelo (padrão `inclusionai/ling-3.0-flash`) |
| `SMTP_HOST`, `SMTP_PORT` | e-mail por SMTP | Servidor do seu provedor de e-mail. `587` (STARTTLS, padrão) ou `465` (TLS). A Cloudflare bloqueia a porta 25 |
| `SMTP_USER`, `SMTP_PASS` | e-mail por SMTP | Credencial SMTP (no Gmail, uma senha de app) |
| `SMTP_FROM` | e-mail por SMTP | Remetente autorizado, `endereco@dominio` ou `Nome <endereco@dominio>` |
| `N8N_EMAIL_URL` | e-mail pelo n8n | Webhook de produção do fluxo `dofri-email`. Só é usado sem `SMTP_HOST` |
| `WAHA_WEBHOOK_HMAC_KEY` | provedor WAHA | Segredo que você gera; o mesmo no Worker e no `.env` do docker |
| `N8N_OUTBOUND_URL` | provedor WAHA | Webhook de produção do fluxo `dofri-outbound` (envia as respostas) |
| `N8N_OUTBOUND_SECRET` | com os fluxos do n8n | Segredo que você gera; o mesmo no Worker e no `.env` do docker |
| `META_ACCESS_TOKEN` | provedor Meta | developers.facebook.com → seu app → WhatsApp. Use um token permanente de usuário do sistema |
| `META_APP_SECRET` | provedor Meta | Configurações do app → Básico → Chave secreta |
| `META_VERIFY_TOKEN` | provedor Meta | Texto que você gera e repete ao cadastrar o webhook |
| `META_GRAPH_VERSION` | opcional (`[vars]`) | Versão fixada da Graph API |
| `MERCADOPAGO_ACCESS_TOKEN` | para cobrar | mercadopago.com.br/developers → Suas integrações → Credenciais de produção |
| `MERCADOPAGO_WEBHOOK_SECRET` | para cobrar | Mesma aplicação → Webhooks → assinatura secreta |

Só no `.env` do docker: `DOFRI_URL` (URL que o WAHA chama; em produção, igual à `APP_URL`), `DOFRI_BUSINESS_ID` (aparece na tela de conexão), `WAHA_API_KEY` (você gera), `WAHA_DASHBOARD_USERNAME` (padrão `admin`), `WAHA_DASHBOARD_PASSWORD` (você gera) e `MAIL_FROM` (se o e-mail sair pelo n8n).

`OPENROUTER_API_BASE`, `META_API_BASE` e `MERCADOPAGO_API_BASE` existem para os testes apontarem a um servidor local; não defina em produção.

**Produção, em resumo:** `APP_URL` em https (o cookie de sessão sai `Secure`), todos os provedores só por secrets do Worker, nenhuma `*_API_BASE`, e nada de `seed:demo` (o comando se recusa quando `NODE_ENV` ou `DOFRI_ENV` é `production`).

## Deploy

Requisitos: conta na Cloudflare (o plano Workers Paid é o indicado: o hash de senha passa do limite de CPU do plano gratuito) e um domínio.

```bash
npm ci && npm run check && npm test
npx wrangler login
npx wrangler d1 create dofri-db
```

1. No `wrangler.toml`, descomente `database_id` e cole o id que o comando acima mostrou.
2. Ainda no `wrangler.toml`, preencha `APP_URL` e, para usar o seu domínio, acrescente antes do primeiro bloco `[...]`:

   ```toml
   routes = [{ pattern = "atendimento.seudominio.com.br", custom_domain = true }]
   ```

3. Aplique as migrations e publique:

   ```bash
   npx wrangler d1 migrations apply dofri-db --remote
   npm run build        # confere o pacote sem publicar
   npx wrangler deploy
   ```

4. Cadastre só os secrets que for usar (tabela acima), um por um:

   ```bash
   npx wrangler secret put OPENROUTER_API_KEY
   npx wrangler secret put SMTP_HOST
   npx wrangler secret put SMTP_PORT
   npx wrangler secret put SMTP_USER
   npx wrangler secret put SMTP_PASS
   npx wrangler secret put SMTP_FROM
   npx wrangler secret put WAHA_WEBHOOK_HMAC_KEY
   npx wrangler secret put N8N_OUTBOUND_URL
   npx wrangler secret put N8N_OUTBOUND_SECRET
   npx wrangler secret put META_ACCESS_TOKEN
   npx wrangler secret put META_APP_SECRET
   npx wrangler secret put META_VERIFY_TOKEN
   npx wrangler secret put MERCADOPAGO_ACCESS_TOKEN
   npx wrangler secret put MERCADOPAGO_WEBHOOK_SECRET
   ```

5. Crie a sua conta em `<APP_URL>/comecar.html` e teste "Recuperar senha". Se o envio falhar, a tela mostra erro e o motivo fica em `npx wrangler tail`.

Não há cron nem fila para configurar.

### Webhooks

| Provedor | URL | Onde cadastrar | Assinatura conferida |
|---|---|---|---|
| WAHA | `<APP_URL>/api/webhooks/waha?negocio=<id>` | `docker-compose.yml` (já configurado) | `X-Webhook-Hmac` (HMAC-SHA512) |
| Meta | `<APP_URL>/api/webhooks/meta` | Painel do app → WhatsApp → Configuração, campo `messages` | `X-Hub-Signature-256` |
| Mercado Pago | `<APP_URL>/api/webhooks/mercadopago` | Suas integrações → Webhooks, evento **Pagamentos** | `x-signature` |

## WhatsApp: dois provedores

Cada negócio escolhe o provedor em **A assistente → Conexão do WhatsApp** (ou no passo 2 do cadastro).

| | WAHA | Meta Cloud API |
|---|---|---|
| O que é | [WAHA](https://waha.devlike.pro/docs/), gateway self-hosted que usa o WhatsApp Web | API oficial do WhatsApp |
| Para conectar | ler um QR code | conta business verificada na Meta e número cadastrado |
| Risco | conexão **não oficial**: o número pode ser bloqueado | sem risco por conexão não oficial |
| Fora das 24h | o Vozra só deixa enviar um modelo, que sai como texto | só modelo **aprovado pela Meta** (`type: template`) |
| Entrada | `WAHA → Vozra` | `Meta → Vozra` |
| Saída | `Vozra → n8n → WAHA` | `Vozra → Meta` |

![Escolha do provedor de WhatsApp no painel](prints/conexao-1440.png)

### WAHA e n8n (docker compose)

Rode numa VPS ou máquina sempre ligada, depois do deploy e de criar a conta:

1. `cp .env.example .env` e preencha (o identificador do negócio está na tela de conexão).
2. `docker compose up -d` sobe o WAHA (`127.0.0.1:3000`) e o n8n (`127.0.0.1:5678`). De fora da VPS: `ssh -L 3000:127.0.0.1:3000 -L 5678:127.0.0.1:5678 usuario@vps`.
3. No n8n, importe [`n8n/dofri-outbound.json`](n8n/dofri-outbound.json) e ative.
4. Publique o webhook do n8n em HTTPS (proxy reverso ou Cloudflare Tunnel para a porta 5678, expondo só `/webhook/`) e use essa URL em `N8N_OUTBOUND_URL`: o Worker não alcança `localhost`.
5. No painel do WAHA (`/dashboard`), inicie a sessão `default` e leia o QR code.

Para o e-mail sair pelo n8n em vez do SMTP direto: importe também `dofri-email.json`, crie a credencial `SMTP Dofri`, preencha `MAIL_FROM` e defina `N8N_EMAIL_URL`.

Em desenvolvimento, use `DOFRI_URL=http://host.docker.internal:8789`, rode `npm run dev -- --ip 0.0.0.0` e aponte `N8N_OUTBOUND_URL` para `http://localhost:5678/webhook/dofri-outbound`.

As imagens estão fixadas no `docker-compose.yml` (engine NOWEB do WAHA, sem navegador); atualize de propósito e rode os testes. Uma sessão do WAHA atende um negócio.

### Meta Cloud API

1. Crie o app na Meta com o produto WhatsApp e cadastre `META_ACCESS_TOKEN`, `META_APP_SECRET` e `META_VERIFY_TOKEN`.
2. Aponte o webhook para `<APP_URL>/api/webhooks/meta`, com o mesmo token de verificação, e assine o campo `messages`.
3. No Vozra, escolha **Meta Cloud API** e informe o `phone_number_id`.
4. Aprove os modelos no painel da Meta e registre o nome e o idioma de cada um na mesma tela. `{{nome}}` no texto do Vozra corresponde à variável `{{1}}` do modelo.

O D1 guarda só o que não é segredo. Token, app secret e token de verificação são secrets do Worker, então **uma instalação atende um app da Meta**; cada `phone_number_id` pertence a um único negócio.

Limites atuais: só mensagens de texto; o aviso de chamado para o número da equipe é texto livre, então pela Meta só chega se esse número escreveu nas últimas 24 horas. Os provedores são testados com dublês: valide com o seu número antes de abrir para clientes.

## Arquitetura

```
public/                páginas estáticas + JS vanilla (módulos em window.DOFRI) — servidas como assets do Worker; fontes, ícones e marca vêm de scripts/build-assets.mjs
src/index.ts           Hono: monta as rotas e protege as páginas do painel (sem sessão → login)
src/routes/            borda HTTP: valida o corpo com zod e chama os serviços
src/engine/            motor de resposta puro (regras, casamento, IA restrita) — sem acesso a banco
src/providers/         WAHA e Meta Cloud API atrás de uma interface única
src/mail/              SMTP direto (cloudflare:sockets) ou fluxo do n8n
src/services/          casos de uso (conversas, lacunas, respostas, relatórios, eventos)
src/auth/  src/billing/ sessão e senha · planos, parcelas, cancelamento, recibo, Mercado Pago
src/services/export.ts CSV e backup JSON por negócio
src/db/schema.ts       Drizzle ORM sobre D1; migrations/ geradas pelo drizzle-kit
scripts/seed/          dados fictícios do seed opcional (fora do bundle do Worker)
n8n/  docker-compose   fluxos importáveis e stack do WAHA + n8n
```

Decisões que valem saber:

- **Motor sem banco.** `decide()` recebe texto, configuração e respostas e devolve uma decisão. É por isso que o chat de teste e o WhatsApp usam exatamente o mesmo caminho.
- **A IA nunca inventa.** O modelo recebe só as respostas aprovadas e precisa devolver o `answerId` que usou; id desconhecido vira "sem resposta".
- **Lacuna ≠ chamado por regra.** Reclamação, pedido de humano e valor acima do limite chamam a equipe sem poluir o caderno.
- **Painel e servidor aplicam as mesmas regras.** A janela de 24 horas e a confirmação de "resolver" são checadas na API, não só no navegador.
- **Pagamento sem confiar no corpo do webhook.** A assinatura é validada e o pagamento é relido na API do Mercado Pago antes de qualquer baixa; repetir o webhook não soma duas vezes.
- **Telas sem controle morto.** Regras que não são configuráveis (pergunta sem resposta sempre chama a equipe; preço só do que está aprovado) aparecem como aviso, não como interruptor. `/estados.html` virou o **Status do sistema**, lido do ambiente real.

## Testes

```bash
npm run check       # tsc --noEmit + eslint
npm test            # Vitest: unidade e integração contra um D1 em memória (Miniflare)
npm run test:e2e    # Playwright: sobe wrangler dev --local com D1 migrado + seed e dublês de n8n, WAHA, Graph API, OpenRouter e Mercado Pago
npm run screenshots # regenera prints/, public/assets/og.png e os ícones do PWA (npm run dev + seed:demo, com SEED_DEMO_PASSWORD igual nos dois)
npm run assets      # regenera fontes locais, ícones Phosphor e a marca a partir dos pacotes
```

- **Vitest (112 testes):** provedores WAHA e Meta (fixtures, verificação, assinatura, status ignorado, texto × modelo), motor de resposta, chamado × lacuna, janela de 24 horas, sugestões, busca, autenticação (cadastro, expiração, limite de tentativas, redefinição de senha por SMTP e n8n), cliente SMTP, HMAC do WAHA, estados de entrega, estorno, parcelas e pagamento parcial, assinatura do webhook, idempotência da baixa, isolamento entre negócios, jornada completa pelas rotas (resposta aprovada → lacuna → chamado → relatório → exportação → cobrança, cancelamento e recibo) e guarda do seed.
- **Playwright (108 testes):** fluxos completos (escolha do provedor, entrada pelos dois webhooks, resposta na janela, modelo aprovado fora dela, onboarding, login, recuperação de senha pelo n8n, mensagem recebida → resposta com fonte → chamado → assumir → responder → nota → resolver com confirmação, busca, lacuna → resposta, chat de teste, plano parcelado e parcial com webhook) e **qualidade em 1440, 1366, 768 e 390 px** nas 13 telas: sem erro de console, sem rolagem horizontal, sem requisição externa, contraste AA (axe) e alvos de toque ≥ 44 px no celular/tablet. As capturas da execução ficam em `capturas/` (ignorada pelo git).
- Nenhum teste chama serviços externos: provedores, IA e SMTP são servidores de mentira locais.

## Licença

[MIT](LICENSE).

## Identidade e licenças de terceiros

Paleta neutra clara (fundo `#F7F7F9`, superfície `#FFFFFF`, tinta `#14161A`) com um único acento borgonha `#9E1F4E`; Instrument Sans e IBM Plex Mono (OFL) embutidas em `public/fonts/`, ícones do [Phosphor](https://phosphoricons.com) (MIT). As licenças ficam ao lado dos arquivos. Decisões de design em [`docs/diferenciacao.md`](docs/diferenciacao.md).

## Ecossistema

Funciona completo sozinho. Integração declarada, onde há fluxo real: pedido fechado na conversa vira lead/cliente no hub de conversa (Ostiva) (`pedido.criado`, `lead.criado`) e cobrança paga sai como evento assinado pelo barramento de webhooks (Nuncia), por exemplo `cobranca.paga`. WhatsApp é o canal principal. Hoje o produto é conectável pela API HTTP e pelos webhooks de canal/pagamento; o conector entre produtos ainda não está implementado e nenhuma tela depende dele.
