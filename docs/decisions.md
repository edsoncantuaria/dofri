# Decisões de produção

| Decisão | Motivo |
|---|---|
| O WAHA chama o Worker direto, com HMAC | É a assinatura oficial do provedor e cobre o corpo cru. Repassar pelo n8n reescreveria o corpo e trocaria a assinatura por um segredo estático. |
| Toda saída passa por `src/providers/`, inclusive a resposta automática | Um só caminho grava resultado e id da mensagem; os webhooks de entrega atualizam pelo id. |
| O n8n continua na saída do WAHA | O Worker não alcança um WAHA em rede privada. |
| Cliente SMTP próprio sobre `cloudflare:sockets` | Evita dependência. Exige TLS (465) ou STARTTLS; texto puro só para relay no próprio host. |
| `SMTP_HOST` tem prioridade sobre `N8N_EMAIL_URL` | Um transporte por instalação, sem queda silenciosa de um para o outro: SMTP incompleto é erro. |
| Falha de e-mail responde 503 | Quem pediu não recebe um "ok" falso. Durante uma indisponibilidade, um e-mail sem conta ainda responde 200; o limite de pedidos reduz o uso disso para descobrir contas. |
| Cobrança = soma dos pagamentos aprovados | Webhooks repetidos, fora de ordem e estornos chegam ao mesmo total. |
| Sem checkout sem o segredo do webhook | Cobrar sem conseguir confirmar deixaria o cliente pago e o sistema pendente. |
| Dublês só nos testes | A IA, a Graph API e o Mercado Pago são trocados por URL base em variáveis usadas apenas pelos testes. |
| `database_id` comentado e `APP_URL` vazia | São da conta de quem instala; nada inventado no repositório. |
| A troca de nome para Dofri não renomeia identificadores internos | Banco, Worker, `SINETA_*`, fluxos do n8n, cabeçalho, cookie e colunas `sineta_*` quebrariam instalações existentes. Só o que o usuário lê mudou. |

## Pendências de produto (não alteradas)

- Os planos em `src/billing/plans.ts` anunciam limites de conversas, equipe de até 5 pessoas, equipe ilimitada, até 3 números e fluxo n8n dedicado. O sistema tem um usuário e um número por negócio e não conta conversas. Ajustar os textos ou implementar antes de vender os planos.
- A cobrança é avulsa; não há recorrência nem suspensão por falta de pagamento.
