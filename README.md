# Sineta

[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-estrito-3178c6)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-f38020)

[English](README.en.md) · **Português**

**Atendente de WhatsApp com IA para pequeno negócio: responde só o que o dono aprovou e toca a sineta quando não sabe.**

A Sineta lê as mensagens que chegam no WhatsApp do negócio e responde usando apenas as **respostas aprovadas** pelo dono, sempre citando a fonte. Quando a pergunta não tem resposta aprovada, quando o cliente pede uma pessoa ou reclama, ou quando o orçamento passa de um valor definido, a assistente para, avisa a equipe com um **resumo da conversa** e a conversa sobe para a fila da sineta. Perguntas sem resposta viram **lacunas** agrupadas no caderno, e cada lacuna vira uma resposta aprovada com um clique.

![Conversas: fila da sineta e conversa aberta](prints/conversas-1440.png)

## O que já funciona

- **Conta e multi-negócio:** cadastro, login (PBKDF2 + cookie `HttpOnly`/`Secure`/`SameSite=Lax`, sessão no D1), limite de tentativas de login, recuperação de senha com link de uso único enviado pelo n8n. Cada conta enxerga só o próprio negócio.
- **Atendimento:** fila da sineta, assumir, responder, nota interna, resolver (com confirmação), devolver para a assistente, reabrir; busca no servidor por nome, telefone e pet; janela de 24 horas do WhatsApp aplicada no painel **e** no servidor (fora dela só modelo aprovado).
- **Motor de resposta:** saudação → regras da sineta → resposta aprovada → IA restrita às respostas aprovadas → sem resposta. Regra da sineta **não** gera lacuna; só pergunta sem resposta gera.
- **Caderno de lacunas:** agrupa perguntas parecidas, conta clientes distintos, vira resposta aprovada ou é ignorada.
- **Testar a assistente:** chat de teste pelo mesmo motor do WhatsApp, marcado como teste, que não envia nada.
- **A assistente:** nome, tom, saudação, horário, regras da sineta e WhatsApp da equipe (recebe um resumo a cada sineta).
- **Relatórios:** calculados dos eventos do período (hoje, 7 e 30 dias), com exportação em CSV.
- **Plano e pagamento:** à vista, parcelado em 2–12×, metade agora e pagamento parcial (o saldo fica registrado). Checkout Pro do Mercado Pago com `installments`, webhook com assinatura validada e pagamento relido na API do provedor. Sem `MERCADOPAGO_ACCESS_TOKEN` a tela diz que o pagamento não está configurado.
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

## Como rodar

Requisitos: Node 22+ e npm. Nada é criado na Cloudflare: o `wrangler dev --local` usa um D1 local.

```bash
npm install
cp .dev.vars.example .dev.vars        # preencha INBOUND_SECRET (qualquer texto longo)
npm run db:migrate:local              # aplica migrations/ no D1 local
npm run seed:demo                     # negócio de demonstração (opcional)
npm run dev                           # http://127.0.0.1:8789
```

Com o `seed:demo`, entre em `http://127.0.0.1:8789/entrar.html` com `demo@sineta.test` / `demo-sineta-2026`. Todos os dados desse negócio são fictícios e aparecem rotulados como **Dados de demonstração**. Sem seed, crie uma conta em `/comecar.html`.

Para ver a assistente responder sem uma chave de IA, ponha `AI_STUB=1` no `.dev.vars` (respondedor determinístico, **só para testes e demonstração**).

### WhatsApp de verdade: dois provedores

Cada negócio escolhe o provedor em **A assistente → Conexão do WhatsApp** (ou no passo 2 do cadastro).

| | WAHA | Meta Cloud API |
|---|---|---|
| O que é | [WAHA](https://waha.devlike.pro/docs/), gateway self-hosted que usa o WhatsApp Web | API oficial do WhatsApp |
| Para conectar | ler um QR code | conta business verificada na Meta e número cadastrado |
| Risco | conexão **não oficial**: o número pode ser bloqueado | sem risco por conexão não oficial |
| Fora das 24h | a Sineta só deixa enviar um modelo, que sai como texto | só modelo **aprovado pela Meta** (`type: template`) |
| Caminho | `WhatsApp ⇄ WAHA ⇄ n8n ⇄ Sineta` | `WhatsApp ⇄ Meta ⇄ Sineta` (sem n8n) |

![Escolha do provedor de WhatsApp no painel](prints/conexao-1440.png)

No código, os dois ficam atrás da mesma interface (`src/providers/`): verificação, leitura da entrada, envio de texto, envio de modelo e capacidades. O WAHA passa pelo n8n porque um Worker na Cloudflare não alcança um WAHA numa rede privada; a Meta fala direto com o Worker.

#### WAHA

1. `cp .env.example .env` e preencha os segredos (os mesmos `INBOUND_SECRET` e `N8N_OUTBOUND_SECRET` do `.dev.vars`, mais `WAHA_API_KEY` e a senha do painel).
2. `docker compose up -d` sobe o WAHA (`127.0.0.1:3000`) e o n8n (`127.0.0.1:5678`).
3. No n8n, importe os fluxos de [`n8n/`](n8n): `sineta-inbound.json` (evento `message` do WAHA → `POST /api/webhooks/waha` → `POST /api/sendText`), `sineta-outbound.json` (resposta do painel → `POST /api/sendText`) e `sineta-email.json` (e-mail de redefinição de senha). Crie a credencial SMTP `SMTP Sineta` e ative os três.
4. No `.dev.vars`, aponte `N8N_OUTBOUND_URL` e `N8N_EMAIL_URL` para os webhooks (já estão no `.dev.vars.example`). O identificador do negócio (`SINETA_BUSINESS_ID`) aparece na tela de conexão.
5. No painel do WAHA (`http://127.0.0.1:3000/dashboard`), inicie a sessão `default` e leia o QR code.

As chamadas à API do WAHA levam o header `X-Api-Key`. A imagem está fixada em `devlikeapro/waha:noweb-2026.11.1`: o engine NOWEB conecta por WebSocket, sem navegador, e gasta menos memória que o WEBJS, mantendo o mesmo evento `message` e o mesmo `/api/sendText` que a Sineta usa. **Para atualizar o WAHA**, troque a tag no `docker-compose.yml` de propósito, leia o changelog e rode os testes.

O evento `message` não garante o nome de quem enviou; quando o engine não manda, o contato aparece com o número. Quem chega com ID oculto (`@lid`) aparece como "Número oculto".

#### Meta Cloud API

1. Crie o app na Meta com o produto WhatsApp e cadastre os secrets do Worker: `wrangler secret put META_ACCESS_TOKEN`, `META_APP_SECRET` e `META_VERIFY_TOKEN` (localmente, no `.dev.vars`).
2. No painel da Meta, aponte o webhook para `<APP_URL>/api/webhooks/meta` (precisa de HTTPS público), use o mesmo token de verificação e assine o campo `messages`.
3. Na Sineta, escolha **Meta Cloud API** e informe o `phone_number_id`.
4. Aprove os modelos no painel da Meta e registre o nome e o idioma de cada um na mesma tela. `{{nome}}` no texto da Sineta corresponde à variável `{{1}}` do modelo.

A entrada valida `X-Hub-Signature-256` (HMAC-SHA256 do corpo cru) em tempo constante, ignora status de entrega e não processa duas vezes a mesma mensagem. O envio usa a Graph API na versão fixada em `META_GRAPH_VERSION` (`wrangler.toml`).

**Onde ficam os segredos:** o D1 guarda só o que não é segredo (provedor, `phone_number_id` e nomes de modelo). Token, app secret e token de verificação são secrets do Worker, então **uma instalação atende um app da Meta**; cada `phone_number_id` pertence a um único negócio.

Limites atuais: só mensagens de texto; o aviso da sineta para o número da equipe é texto livre, então pela Meta só chega se esse número escreveu nas últimas 24 horas. Os dois provedores são testados com dublês: nenhum número real foi pareado neste repositório.

## Variáveis de ambiente

Segredos locais ficam em `.dev.vars` (ignorado pelo git); em produção, `wrangler secret put`. Os arquivos `.dev.vars.example` e `.env.example` têm só os nomes.

| Variável | Obrigatória | Para que serve |
|---|---|---|
| `INBOUND_SECRET` | sim | Segredo do header `x-sineta-secret` que o n8n envia em `POST /api/webhooks/waha` |
| `APP_URL` | sim (`wrangler.toml`) | URL pública do app; entra nos links de e-mail e nos retornos do pagamento |
| `OPENROUTER_API_KEY` | para IA | Chave do OpenRouter. Sem ela só valem as respostas aprovadas com palavra-chave batendo |
| `OPENROUTER_MODEL` | não | Modelo (padrão `inclusionai/ling-3.0-flash`) |
| `N8N_OUTBOUND_URL` | para responder pelo painel | Webhook do fluxo `sineta-outbound` |
| `N8N_EMAIL_URL` | para redefinir senha | Webhook do fluxo `sineta-email`. Sem ele a tela mostra erro claro |
| `N8N_OUTBOUND_SECRET` | com os dois acima | Segredo que a Sineta envia ao n8n no header `x-sineta-secret` |
| `META_ACCESS_TOKEN` | provedor Meta | Token Bearer da Graph API (secret do Worker) |
| `META_APP_SECRET` | provedor Meta | Valida `X-Hub-Signature-256` (secret do Worker) |
| `META_VERIFY_TOKEN` | provedor Meta | Verificação do webhook (secret do Worker) |
| `META_GRAPH_VERSION` | não (`wrangler.toml`) | Versão fixada da Graph API |
| `WAHA_API_KEY` | provedor WAHA (`.env`) | Header `X-Api-Key` da API do WAHA |
| `WAHA_DASHBOARD_USERNAME` / `WAHA_DASHBOARD_PASSWORD` | provedor WAHA (`.env`) | Acesso ao painel e ao Swagger do WAHA |
| `MERCADOPAGO_ACCESS_TOKEN` | para cobrar | Token do Mercado Pago. Sem ele: "pagamento não configurado neste ambiente" |
| `MERCADOPAGO_WEBHOOK_SECRET` | para confirmar pagamento | Segredo da assinatura `x-signature` do webhook |
| `AI_STUB` | não | `1` troca a IA por um respondedor determinístico (testes e demonstração) |
| `MERCADOPAGO_API_BASE` / `META_API_BASE` | não | Só testes: apontam para um servidor local |

## Arquitetura

```
public/                páginas estáticas + JS vanilla (módulos em window.SINETA) — servidas como assets do Worker
src/index.ts           Hono: monta as rotas e protege as páginas do painel (sem sessão → login)
src/routes/            borda HTTP: valida o corpo com zod e chama os serviços
src/engine/            motor de resposta puro (regras, casamento, IA restrita) — sem acesso a banco
src/providers/         WAHA e Meta Cloud API atrás de uma interface única
src/services/          casos de uso (conversas, lacunas, respostas, relatórios, eventos)
src/auth/  src/billing/ sessão e senha · planos, parcelas, Mercado Pago
src/db/schema.ts       Drizzle ORM sobre D1; migrations/ geradas pelo drizzle-kit
n8n/  docker-compose   fluxos importáveis e stack local do WAHA + n8n
```

Decisões que valem saber:

- **Motor sem banco.** `decide()` recebe texto, configuração e respostas e devolve uma decisão. É por isso que o chat de teste e o WhatsApp usam exatamente o mesmo caminho.
- **A IA nunca inventa.** O modelo recebe só as respostas aprovadas e precisa devolver o `answerId` que usou; id desconhecido vira "sem resposta".
- **Lacuna ≠ sineta por regra.** Reclamação, pedido de humano e valor acima do limite tocam a sineta sem poluir o caderno.
- **Painel e servidor aplicam as mesmas regras.** A janela de 24 horas e a confirmação de "resolver" são checadas na API, não só no navegador.
- **Pagamento sem confiar no corpo do webhook.** A assinatura é validada e o pagamento é relido na API do Mercado Pago antes de qualquer baixa; repetir o webhook não soma duas vezes.
- **Telas sem controle morto.** Regras que não são configuráveis (pergunta sem resposta sempre toca a sineta; preço só do que está aprovado) aparecem como aviso, não como interruptor. `/estados.html` virou o **Status do sistema**, lido do ambiente real.

## Como faria o deploy (apenas documentado)

Nada disso foi executado neste repositório.

1. `npx wrangler d1 create sineta-db` e troque o `database_id` do `wrangler.toml` pelo id retornado.
2. `npx wrangler d1 migrations apply sineta-db --remote`.
3. Defina `APP_URL` com o domínio final e cadastre os segredos: `wrangler secret put INBOUND_SECRET` (idem `OPENROUTER_API_KEY`, `N8N_OUTBOUND_URL`, `N8N_EMAIL_URL`, `N8N_OUTBOUND_SECRET`, `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` e, para a Meta, `META_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN`).
4. `npm run build` valida o pacote (`wrangler deploy --dry-run`); `npx wrangler deploy` publica.
5. No Mercado Pago, aponte o webhook para `<APP_URL>/api/webhooks/mercadopago`. O n8n e o WAHA ficam numa VPS própria com `docker compose`.

## Testes

```bash
npm run check       # tsc --noEmit + eslint
npm test            # Vitest: unidade e integração contra um D1 em memória (Miniflare)
npm run test:e2e    # Playwright: sobe wrangler dev --local com D1 migrado + seed e dublês de n8n, WAHA, Graph API e Mercado Pago
npm run screenshots # regenera prints/ (precisa de npm run dev + seed:demo)
```

- **Vitest (82 testes):** provedores WAHA e Meta (fixtures, verificação, assinatura, status ignorado, texto × modelo), motor de resposta, sineta × lacuna, janela de 24 horas, sugestões, busca, autenticação (cadastro, expiração, limite de tentativas, redefinição de senha), parcelas e pagamento parcial, assinatura do webhook, idempotência da baixa, isolamento entre negócios.
- **Playwright (75 testes):** fluxos completos (escolha do provedor, entrada pelos dois webhooks, resposta na janela, modelo aprovado fora dela, onboarding, login, recuperação de senha pelo n8n, mensagem recebida → resposta com fonte → sineta → assumir → responder → nota → resolver com confirmação, busca, lacuna → resposta, chat de teste, plano parcelado e parcial com webhook) e **qualidade em 1440, 1366, 768 e 390 px** nas 13 telas: sem erro de console, sem rolagem horizontal, sem requisição externa, contraste AA (axe) e alvos de toque ≥ 44 px no celular/tablet. As capturas da execução ficam em `capturas/` (ignorada pelo git).
- A IA nos testes é o `AI_STUB`; nenhum teste chama o OpenRouter.

## Licença

[MIT](LICENSE).
