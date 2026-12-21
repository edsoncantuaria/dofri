# Dofri — identidade e diferenciação

## Conceito

**Balcão da loja.** Uma faixa verde-garrafa de balcão no topo (marca, busca central, destinos em etiquetas), papel quente no trabalho e uma única cor de etiqueta de preço, o amarelo `#F2C230`, reservada à ação primária e ao selo. Na landing, a prova do produto é uma conversa com um campo de entrada, mensagens que assentam em fila e uma prateleira de etiquetas de preço.

## Fingerprint (6 dimensões, registrado em `projeto.json`)

| Dimensão | Dofri | Tovena | Selpa |
|---|---|---|---|
| Layout | hero verde + prova de conversa com campo + fila que assenta + prateleira horizontal | leque de cartões de canal | prateleira com trilho de ferramentas |
| Tipografia | Libre Franklin + JetBrains Mono | Bricolage + Hanken + Spline Mono | Outfit |
| Cor/campo | verde-garrafa + etiqueta amarela | ameixa + violeta + lima | azul-lagoa |
| Forma | contêineres retos (raio 2), CTA pílula com furo, etiquetas arredondadas com furo e cordão | cartões raio 12 | etiquetas de canto cortado |
| Navegação | faixa de balcão superior com busca central | barra superior ameixa | trilho lateral |
| Movimento | mensagens assentando na rolagem, selo circular, faísca no CTA, dock | leque que abre | trilho |

Diferença em ≥ 4 de 6 contra cada comparável (Tovena 5/6, Selpa 5/6); contra o Bazex anterior, 6/6.

## Referências, uma a uma (princípio adotado, nunca copiado)

- **Refero Styles "Dialog":** showroom neutro com uma cor quente de etiqueta de preço como único acento de ação, display leve e grande, botões em pílula contra contêineres retos → papel neutro, amarelo só na ação primária, manchete em peso 300, CTA pílula e contêineres de raio 2.
- **React Bits Dock, CircularText, ClickSpark:** magnificação contida dos destinos, selo circular girando devagar, faísca no clique → implementados do zero em `transform`/`opacity` (`shell.js`, `index.js`, SVG `textPath`).
- **Scrolltide "Monsoon":** movimento que se acumula como tempo fechando → mensagens que chegam e assentam em fila na rolagem, com os itens se aproximando (seção "Como responde"). Só a ideia, sem o pago.
- **Landingfolio, e-commerce/varejo (parcial):** prova do produto como peça central e um campo de entrada → conversa com campo no hero.
- **Navbar Gallery, Search Bar:** busca como elemento central da barra → `#busca` no centro da faixa, que filtra Conversas e leva a ela das outras telas.
- **CTA Gallery, Call-to-Buy:** verbo + objeto, um primário por tela → "Testar a conversa", "Nova resposta", "Salvar alterações"; a faixa só mostra o CTA contextual da tela e a landing esconde o da faixa enquanto o do hero (ou do fecho) está à vista.

## Tokens

Verde-garrafa `#0B3D2E` (campo), `#072A20`, `#134F3C`; etiqueta `#F2C230` (hover `#F7D55E`) com tinta `#14201B`; papel `#F8F6EF`, superfície `#FFFFFF`, traço `#DCD6C4`, tinta `#14201B`, secundário `#5A665E`. Status por forma e cor (check, relógio, sino). Peso máximo 600, números tabulares, preço e horário em mono. Raio: 2 nos contêineres, 6 nos botões secundários, pílula no CTA e nos destinos.

## Navegação (justificativa)

Comércio e conversas pedem busca e atalhos curtos, não árvore de menus. A faixa de balcão põe a busca de conversa/cliente no centro, os sete destinos reais (Conversas, Respostas, Lacunas, Testar, A assistente, Relatórios, Plano) em etiquetas e a conta num menu secundário. Conversas é lista + fio com contexto sob demanda (gaveta). No celular (390 px) vira barra inferior padrão (Conversas, Respostas, Lacunas, Mais) e a conversa abre em tela cheia com voltar. Difere de trilho/rail, barra grafite, índice, masthead, sidebar de competência, despacho e mesa ameixa.

## Movimento

Curva `cubic-bezier(.22, 1, .36, 1)`, só `transform` e `opacity`, 120–200 ms no feedback e 250–450 ms nas transições. `prefers-reduced-motion`: tudo assentado e estático (testado em `e2e/landing.spec.ts`).

## Ícones e fontes

Marca: ícone Store do lucide em verde-garrafa sobre etiqueta amarela com furo (`public/favicon.svg`, o mesmo desenho no app, login, README e og). Ícones de interface só do pacote `lucide-static`, gerados em `public/js/icones.js` e `public/css/icones-mascara.css` por `npm run assets`. Fontes de pacote `@fontsource-variable`, sem CDN. O chevron de estado dos seletores é o chevron do pacote com rotação; o `morphicons` não é usado.
