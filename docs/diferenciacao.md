# Vozra — identidade

## Conceito

Atendimento com fonte: a tela é neutra e quieta, o texto aprovado é o protagonista e um único acento borgonha marca o que pede ação.

## Tokens

Fundo `#F7F7F9`, superfície `#FFFFFF`, tinta `#14161A`, secundário `#555B66`, acento `#9E1F4E` (hover `#82183F`, suave `#FBEAF0`). Status em verde, âmbar e vermelho, sempre com ícone e rótulo. Lista completa em `public/css/tokens.css`.

Instrument Sans na interface e nos títulos (600/700); IBM Plex Mono em preço, horário, contador e código. Raio de 3 a 4 px; pílula só em chip de status; fios de 1 px; sombra curta só em menu, modal, gaveta e toast.

## Navegação

Barra superior branca com busca de conversa/cliente no centro e filete borgonha deslizante no destino ativo. A partir de 1360 px fica em uma linha e os secundários recolhem em "Mais". No celular vira barra inferior (Conversas, Respostas, Lacunas, Mais).

## Movimento

Curva `cubic-bezier(.22, 1, .36, 1)`, só `transform` e `opacity`: 140 a 280 ms. `prefers-reduced-motion` desliga transições e animações.

## Fingerprint

Registrado em `projeto.json`, com a comparação feita.

## Ícones

Marca: `message-square-check` em branco sobre quadrado borgonha (`public/favicon.svg`). Interface: só `lucide-static`, gerado por `npm run assets`.
