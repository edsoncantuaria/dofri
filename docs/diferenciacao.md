# Bazex — diferenciação visual

## Conceito (1 frase)

**A página inteira é um rio de conversa sobre campo ameixa escura: balões com rabicho descem em zigue-zague assimétrico, a resposta aprovada acende em lima e as respostas rápidas são a navegação.**

## Referências pesquisadas

1. **Manychat — WhatsApp** — https://manychat.com//product/whatsapp
   - **Princípio adotado:** promessa em uma frase curta no hero, poucos trabalhos nomeados e conversa real como prova de funcionamento.
   - **Não copiado:** visual claro de marketing social, foto com celular, selos/avaliações e copy de leads/vendas.

2. **Wati — Catálogo e pagamentos no WhatsApp** — https://www.wati.io/lp/whatsapp-catalog-payments/
   - **Princípio adotado:** arco `conversa → catálogo → pedido` dentro do próprio chat, com CTA único.
   - **Não copiado:** métricas, depoimentos, logos de clientes, checkout centralizado e grade corporativa clara.

3. **respond.io — Chatbots para WhatsApp** — https://respond.io/pt/blog/best-whatsapp-chatbots
   - **Princípio adotado:** passagem para atendimento humano com histórico/resumo sem fazer o cliente repetir tudo; lacuna sem resposta aprovada vira registro, nunca chute.
   - **Não copiado:** formato de artigo/comparativo, inbox omnichannel, tabelas de preço e linguagem enterprise genérica.

## Tokens e identidade

- **Campo dominante:** ameixa escura `#2A1530`, fundo profundo `#1E0E24`, superfície ameixa `#41244D`.
- **Acento contido (ação / respondido):** lima `#D7F25C` com tinta `#24102B`.
- **Tintas claras e papel:** creme `#FFF6E8`, secundária `#DECDE6`, papel do catálogo `#FFF3D6`, linha `rgba(255, 246, 232, .20)`.
- **Tipografia local (`public/fonts/` + `public/css/fonts.css`, zero CDN):** `Familjen Grotesk` no display (`letter-spacing: -0.02em`, `line-height: 0.95`) e `Figtree` na interface/corpo.
- **Forma-assinatura:** balão com raio assimétrico `18px 18px 18px 4px` (cliente) / `18px 18px 4px 18px` (Bazex) e rabicho triangular; chips de resposta rápida em pílula.
- **App logado:** sidebar, barra mobile e drawer em campo ameixa `#2A1530` com texto creme, badge da marca em lima com rabicho, item ativo marcado em lima e balões de conversa assimétricos com rabicho (bot em lima, equipe humana em ameixa, cliente claro), mantendo a área de trabalho interna clara e legível.
- **Acabamento:** `theme-color` `#2A1530`, `favicon.svg` balão ameixa/lima, `404.html` na identidade, seleção de texto em lima, scrollbar discreta e meta OG preservada.

## Movimento e microinterações

- **Curva única:** `cubic-bezier(.22, 1, .36, 1)`, apenas `transform` e `opacity`.
- **Respostas rápidas da demo:** ao escolher um chip (`Entrega hoje?`, `Ver catálogo`, `Falar com gente`), o indicador de digitação (3 pontos) acende brevemente e o balão lima entra com rabicho, novo texto e estado (`✓✓ Resposta aprovada`, `✓✓ Catálogo no chat`, `⇢ Atendimento humano`).
- **Catálogo interativo:** alternar os itens de exemplo no balão-papel remonta o balão de pedido em lima em tempo real.
- **Reveal reversível:** `IntersectionObserver` liga e desliga `.visivel` conforme a rolagem.
- **Popover `ⓘ`:** abre/fecha no clique, fecha com `Escape` devolvendo foco ao botão e fecha ao clicar fora.
- **Movimento reduzido:** `@media (prefers-reduced-motion: reduce)` desliga transições/animações e exibe o estado final imediatamente.

## Autoavaliação na régua C1–C14

Pesos: **Design 40%** (C1, C3, C4, C5, C6, C10, C11) · **Usabilidade 30%** (C2, C8, C12, C13, C14) · **Criatividade 20%** (C1, C7) · **Conteúdo 10%** (C9).

| Critério | Itens (0/1/2) | Nota | Justificativa |
|---|---:|---:|---|
| C1 Conceito | 2/2/2 | 10,0 | A conversa é o próprio layout; balões com rabicho e campo ameixa tornam a página inconfundível. |
| C2 Hierarquia | 2/2/2 | 10,0 | Promessa em 1 frase, CTA primário único em lima (`Testar conversa`), apoio curto por seção e detalhes sob demanda (`ⓘ` e `<details>`). |
| C3 Tipografia | 2/2/2 | 10,0 | `Familjen Grotesk` no display (`-0,02em` / `0,95`) + `Figtree` na UI, 100% local em `.woff2`. |
| C4 Cor | 2/2/2 | 10,0 | Campo ameixa `#2A1530` dominante e acento lima `#D7F25C` contido em ação/respondido; contraste AA+ em todos os pares. |
| C5 Espaço/grid | 2/2/1 | 8,3 | Zigue-zague assimétrico sem grade de cards de features; apenas a lista de planos da API usa grid fluido responsivo. |
| C6 Hero | 2/1/2 | 8,3 | Pôster ameixa/lima com rio de conversa interativo na primeira dobra; sem métrica inventada por decisão deliberada. |
| C7 Movimento | 2/2/2 | 10,0 | Digitação → entrada do balão lima com rabicho; reveal reversível no scroll só com `transform`/`opacity`; `prefers-reduced-motion` completo. |
| C8 Microinterações | 2/2/2 | 10,0 | Chips de resposta rápida com estado e digitação, catálogo interativo de exemplo e popover `ⓘ` acessível. |
| C9 Produto real | 2/2/1 | 8,3 | Planos reais carregados via `/api/planos` (`#landing-planos`), FAQ real do produto, rotas `comecar.html`/`entrar.html` e shell do app logado na mesma identidade; conversa demo claramente rotulada como exemplo. |
| C10 Consistência | 2/2 | 10,0 | Mesma família tipográfica, tokens ameixa/lima e balões 18/4 na landing, 404 e navegação do app logado. |
| C11 Acabamento | 2/2 | 10,0 | `theme-color` ameixa, favicon balão ameixa/lima, 404 na identidade, seleção lima, scrollbar discreta e OG preservada. |
| C12 Performance | 2/2/2 | 10,0 | HTML/CSS/JS puros na landing, zero CDN, fontes locais e sem dependência externa em runtime. |
| C13 Mobile | 2/2/2 | 10,0 | Composição própria em 390px (manchete → CTA largura total → rio em coluna única desenhada), zero overflow horizontal. |
| C14 Acessibilidade | 2/2/2 | 10,0 | Contraste AA+ validado, alvos ≥ 44px (inclusive `ⓘ`), foco visível lima, `aria-live`, `aria-pressed` e `prefers-reduced-motion`. |

### Cálculo final

- **Design (40%):** `(10,0 + 10,0 + 10,0 + 8,3 + 8,3 + 10,0 + 10,0) / 7 = 9,51` → `3,81`
- **Usabilidade (30%):** `(10,0 + 10,0 + 10,0 + 10,0 + 10,0) / 5 = 10,00` → `3,00`
- **Criatividade (20%):** `(10,0 + 10,0) / 2 = 10,00` → `2,00`
- **Conteúdo (10%):** `8,30` → `0,83`
- **Nota final:** **9,64 / 10** (acima da meta ≥ 8,8; travas C2, C7, C9 e C13 sem zero).
