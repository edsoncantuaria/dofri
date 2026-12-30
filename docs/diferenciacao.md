# Vozra — identidade

## Conceito

Atendimento com fonte: a tela é neutra e quieta, o texto aprovado é o protagonista e um único acento borgonha marca o que pede ação.

## Tokens

Fundo `#F7F7F9`, superfície `#FFFFFF`, tinta `#14161A`, secundário `#555B66`, acento `#9E1F4E` (hover `#82183F`, suave `#FBEAF0`). Status em verde, âmbar e vermelho, sempre com ícone e rótulo. Lista completa em `public/css/tokens.css`.

Instrument Sans na interface e nos títulos (600/700); IBM Plex Mono em preço, horário, contador e código. Raio de 3 a 4 px; pílula só em chip de status; fios de 1 px; sombra curta só em menu, modal, gaveta e toast.

## Landing

Hero editorial centralizado sobre um palco com foto de balcão (`public/assets/hero-loja.webp`, Unsplash License) e a conversa de exemplo em formato de celular, sobreposta à direita. Até 900 px a foto fica acima e a conversa abaixo.

## Navegação

Desktop (≥ 960 px): sidebar branca fixa de 232 px com busca, Conversas, Respostas e Lacunas, o grupo "Operação" (Testar, A assistente, Relatórios) e a conta no rodapé; filete borgonha vertical desliza até o destino ativo; o CTA da tela fica no topo direito da área principal. Celular: cabeçalho compacto e barra inferior (Conversas, Respostas, Lacunas, Mais).

## Movimento

Curva `cubic-bezier(.22, 1, .36, 1)`, só `transform` e `opacity`: 140 a 280 ms. Assinatura: a fonte citada é carimbada (220 ms, `scale`/`translateY`/`opacity`) quando uma resposta aprovada aparece. `prefers-reduced-motion` desliga transições e animações.

## Fingerprint

Registrado em `projeto.json`, com a comparação feita.

## Ícones

Marca: `chat-circle-dots` em branco sobre quadrado borgonha (`public/favicon.svg`). Interface: só `@phosphor-icons/core` (peso regular), gerado por `npm run assets`.
