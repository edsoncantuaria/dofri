# Changelog

## Não lançado

### Alterado
- O produto passa a se chamar **Vozra** (antes Dofri): marca, ícone, telas, landing, e-mails, cobranças e nomes dos arquivos exportados (`vozra-*.csv`, `vozra-backup-*.json`). Repositório, subdomínio, Worker, banco, variáveis, cookie e rotas não mudam: atualizar não pede migração.
- Identidade nova: base neutra clara com acento borgonha, Instrument Sans e IBM Plex Mono locais, fios de 1px e raio de 4px; acesso em cartão único.
- Landing: hero editorial centralizado sobre foto real de balcão, com a conversa de exemplo em formato de celular sobreposta (empilhada no celular).
- App no desktop (≥ 960 px): a barra superior dá lugar a uma sidebar fixa de 232 px, com o grupo "Operação", a conta no rodapé e o CTA no topo direito da área principal; o menu "Mais" do desktop deixa de existir. O layout de celular passa a valer até 959 px, e a conversa fica em duas colunas só a partir de 1100 px.
- Ícones: `lucide-static` sai, entra `@phosphor-icons/core` (MIT); novo favicon e ícones do PWA.
- Animação-assinatura: a fonte citada é "carimbada" quando uma resposta aprovada aparece.
- "Plano e pagamento" sai da navegação principal e da folha "Mais" e passa para o menu da conta.
- "A assistente" dividida em abas (Identidade, Horário e regras, WhatsApp), com a aba no endereço.
- Animações só com `transform`/`opacity`; movimento reduzido desliga tudo.

### Adicionado
- Máscara brasileira no telefone da equipe.
- Estado de erro com "Tentar de novo" nas listas quando a rede falha; busca e filtro descartam respostas obsoletas.
- Menu de seções na landing em telas estreitas.

### Segurança
- IP do cliente: `cf-connecting-ip` e, na falta dele, o IP válido mais à direita de `x-forwarded-for`.
- Limite por IP em recuperação e redefinição de senha.

## 1.3.0

### Alterado
- O produto passa a se chamar **Dofri** (antes Bazex, e antes Sineta): marca, ícone, telas, landing, README, e-mails, cobranças e nomes de arquivos exportados.
- Nova identidade "balcão da loja": faixa verde-garrafa no topo com busca central e destinos em etiquetas, papel quente no trabalho, etiqueta amarela só na ação primária. Libre Franklin e JetBrains Mono locais; ícones do lucide.
- Landing nova (prova de conversa com campo de entrada, fila que assenta na rolagem, prateleira de etiquetas, lacuna virando resposta, chamado com resumo, planos da API).
- Renomeados: Worker e banco (`dofri`, `dofri-db`), cookie (`dofri_session`), cabeçalho (`x-dofri-secret`), variáveis do docker (`DOFRI_URL`, `DOFRI_BUSINESS_ID`), fluxos do n8n (`dofri-outbound`, `dofri-email`). **Exige ação em instalações existentes**: recriar/renomear o banco D1, redefinir o cabeçalho no n8n e entrar de novo (a sessão antiga tinha outro nome de cookie).
- Cookie de sessão `Secure` apenas em https.

### Adicionado
- Exportações em CSV de conversas, respostas, lacunas e cobranças e backup JSON da conta.
- Cancelamento de cobrança aberta e recibo de pagamento.
- Guarda do seed de demonstração em produção.

## 1.2.0

## 1.2.0

### Alterado
- O produto passa a se chamar **Dofri**: marca, ícone, telas, e-mails, cobranças, CSV (`dofri-<período>.csv`, coluna `sinetas` agora `chamados`) e documentação.
- A "sineta" vira chamado: o estado da fila é "Aguardando" e a assistente avisa que chamou a equipe.
- Fundo ameixa em todas as telas, forma de balão (raio 16/4) e estados em três cores com ícone e rótulo: respondido (lima), aguardando (lilás) e falha (coral).
- Landing voltada ao comércio do bairro (lojinha, salão, pet shop, lanchonete).
- Identificadores internos (`dofri-db`, Worker, `SINETA_*`, fluxos do n8n, cabeçalho e cookie) não mudam: atualizar não pede migração.

### Corrigido
- No celular, o degradê da barra inferior não cobre mais as páginas que não têm a barra.

## 1.1.0

### Alterado (exige ação em instalações existentes)
- Webhook do WAHA autenticado por HMAC-SHA512 (`X-Webhook-Hmac`), chamado direto pelo WAHA. `INBOUND_SECRET` e o header `x-dofri-secret` na entrada deixaram de existir: defina `WAHA_WEBHOOK_HMAC_KEY`.
- O fluxo `n8n/sineta-inbound.json` foi removido: a resposta da assistente agora sai pelo fluxo `dofri-outbound`. Desative o fluxo antigo e reimporte o de saída.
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
