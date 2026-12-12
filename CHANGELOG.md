# Changelog

## 1.2.0

### Alterado
- O produto passa a se chamar **Bazex**: marca, ícone, telas, e-mails, cobranças, CSV (`bazex-<período>.csv`, coluna `sinetas` agora `chamados`) e documentação.
- A "sineta" vira chamado: o estado da fila é "Aguardando" e a assistente avisa que chamou a equipe.
- Fundo ameixa em todas as telas, forma de balão (raio 16/4) e estados em três cores com ícone e rótulo: respondido (lima), aguardando (lilás) e falha (coral).
- Landing voltada ao comércio do bairro (lojinha, salão, pet shop, lanchonete).
- Identificadores internos (`sineta-db`, Worker, `SINETA_*`, fluxos do n8n, cabeçalho e cookie) não mudam: atualizar não pede migração.

### Corrigido
- No celular, o degradê da barra inferior não cobre mais as páginas que não têm a barra.

## 1.1.0

### Alterado (exige ação em instalações existentes)
- Webhook do WAHA autenticado por HMAC-SHA512 (`X-Webhook-Hmac`), chamado direto pelo WAHA. `INBOUND_SECRET` e o header `x-sineta-secret` na entrada deixaram de existir: defina `WAHA_WEBHOOK_HMAC_KEY`.
- O fluxo `n8n/sineta-inbound.json` foi removido: a resposta da assistente agora sai pelo fluxo `sineta-outbound`. Desative o fluxo antigo e reimporte o de saída.
- `APP_URL` vem vazia no `wrangler.toml` e o `database_id` vem comentado: preencha antes do deploy.
- `AI_STUB` removido do código de produção.
- O checkout exige também `MERCADOPAGO_WEBHOOK_SECRET`.
- Migration `0002`: id do provedor nas mensagens enviadas.

### Adicionado
- Envio de e-mail direto por SMTP (`SMTP_*`), com o n8n como alternativa.
- Estado de entrega e leitura pelos webhooks do WAHA (`message.ack`) e da Meta (`statuses`); aviso no painel quando a resposta não sai.
- Estorno e contestação do Mercado Pago refletidos na cobrança e no plano.
- Limite de pedidos de redefinição de senha.

### Corrigido
- Assinatura do Mercado Pago quando a requisição vem sem `x-request-id`.
- Link de redefinição não enviado é descartado.
- O seed de demonstração sorteia a senha; não há credencial fixa no código nem no README.
- Prévia de tom da assistente sem preços de exemplo.

## 1.0.0
- Primeira versão.
