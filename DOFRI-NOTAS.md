# Dofri — notas da renovação 8/42 (Bazex → Dofri)

## 1. Nome e evidência

- Bazex reprovado na avaliação de nome (sufixo -ex clichê, pronúncia irregular, colisão de busca com a síndrome de Bazex). **Dofri aprovado** (dó-fri, 5 letras).
- `dofri.com.br`: RDAP 404 (aparentemente livre) na checagem; **não registrado**. Busca rápida: só homônimo acadêmico, sem software comercial. **INPI não verificado.**
- Renomeado: UI, landing, README.md/README.en.md, metadados, `package.json`, `wrangler.toml` (Worker `dofri`, banco `dofri-db`), cookie `dofri_session`, cabeçalho `x-dofri-secret`, variáveis do docker (`DOFRI_URL`, `DOFRI_BUSINESS_ID`), fluxos `n8n/dofri-outbound.json` e `n8n/dofri-email.json`, e-mail da demo (`demo@dofri.test`), capturas, testes e docs. Idioma real do app: só pt-BR (não existe seletor, então nenhum foi inventado; README tem EN, sem ES).

## 2. Referências, fonte a fonte

Ver `docs/diferenciacao.md` (Refero "Dialog", React Bits Dock/CircularText/ClickSpark, Scrolltide "Monsoon" parcial, Landingfolio varejo parcial, Navbar Gallery Search Bar, CTA Gallery Call-to-Buy). Todas traduzidas em princípio, código próprio, nada copiado nem comprado.

## 3. Identidade, ícone, fontes

- Paleta "balcão da loja": verde-garrafa `#0B3D2E`, etiqueta `#F2C230` (tinta `#14201B`, AA conferido pelo axe nas 13 telas), papel `#F8F6EF`, traço `#DCD6C4`, secundário `#5A665E`. Sem ameixa, lima, Inter nem CTA preto (o antigo `btn-escuro` agora é verde-garrafa).
- Fontes: Libre Franklin (peso máx. 600, tabular) e JetBrains Mono, de `@fontsource-variable`, copiadas para `public/fonts/` com as licenças OFL. Familjen/Figtree/Inter removidas.
- Ícone: Store do `lucide-static` em verde-garrafa sobre etiqueta amarela com furo (`public/favicon.svg`; mesmo desenho no app, login, landing, README, og, PWA). Ícones de UI só do pacote (`public/js/icones.js`, `public/css/icones-mascara.css`), gerados por `npm run assets` (`scripts/build-assets.mjs`). SVGs artesanais, glifos de texto e o chevron "morph" à mão removidos; `morphicons` nunca entrou. Licença lucide (ISC) em `public/fonts/LICENSE-lucide.txt`.
- Fingerprint 6 dimensões em `projeto.json` (≥ 5/6 contra Tovena e Selpa, 6/6 contra Bivon, Rivta e o Bazex anterior). **Pendência para o orquestrador:** acrescentar a linha do Dofri em `_padrao/fingerprints.md` (não toquei fora do repo).

## 4. Validação da navegação

Faixa de balcão superior (marca, busca central de conversa/cliente, destinos em etiquetas com dock contido, CTA amarelo contextual, conta/sair em menu). Conversas = lista + fio em gaveta sob demanda. Celular 390: barra inferior (Conversas, Respostas, Lacunas, Mais) e conversa em tela cheia com voltar. Justificativa completa em `docs/diferenciacao.md`. Um CTA primário por tela: a faixa mostra o da tela (Testar a Bia, Nova resposta, Salvar alterações, Exportar relatório); na landing o CTA da faixa só aparece quando o do hero e o do fecho estão fora da tela.

## 5. Matriz de funcionalidades (nada removido)

| Função | Estado |
|---|---|
| Respostas aprovadas com fonte, lacunas agrupadas, chamado com resumo, fila, assumir/responder/nota/resolver/devolver/reabrir, janela 24h + modelo, testar assistente, relatórios CSV, planos (à vista, 2–12×, metade, parcial) | mantidos |
| Landing, login, cadastro/onboarding, 404, shell do app, 13 telas | redesenhados |
| Exportar conversas/respostas/lacunas/cobranças (CSV) e backup JSON | **novo** |
| Cancelar cobrança aberta, recibo imprimível (`recibo.html`) | **novo** |
| Guarda do seed em produção; cookie `Secure` só em https | **novo** |

Escopo: não existe entidade pedido/catálogo estruturada (catálogo = respostas aprovadas, pedido = conversa/chamado); nenhum módulo de pedidos foi inventado. **Cancelar/remarcar não se aplica**: não há agenda neste produto.

## 6. Dores sistêmicas corrigidas

1. Cobrança sem saída: faltava cancelar e recibo; pagamento tardio podia reabrir cobrança cancelada (agora não).
2. Dados presos: só havia CSV de relatório; agora todas as entidades e o backup saem, isolados por negócio e sem credenciais (CSV com prefixo contra injeção de fórmula).
3. Cookie sempre `Secure` quebrava http local em alguns navegadores; agora `Secure` em https.
4. Seed de demonstração podia rodar em qualquer ambiente; agora recusa `production`.
5. Texto visível "regras da sineta" na tela de lacunas; glifo "◐" no avatar da assistente; selo "Demonstração" quebrando a faixa.
6. Duas ações primárias no estado vazio de Respostas (agora a do vazio é secundária).

## 7. Checklist sistêmico (evidência)

| Item | Evidência |
|---|---|
| Jornada landing→cadastro→onboarding→operação→cobrança→relatório→sair | `e2e/auth.spec.ts`, `e2e/landing.spec.ts`, `test/integration/jornada.test.ts` |
| Resposta aprovada responde no Testar e na conversa real citando fonte; lacuna→resposta | `jornada.test.ts` (1º teste), `e2e/atendimento.spec.ts` |
| Fila, assumir/responder/nota/devolver/resolver/reabrir, resumo | `jornada.test.ts`, `atendimento.spec.ts` |
| Modelo fora da janela 24h | `e2e/whatsapp.spec.ts`, `test/integration/whatsapp.test.ts` |
| Parcial/metade, recibo, cancelar sem apagar pagamento, provedor não configurado visível, webhook assinado | `jornada.test.ts` (2º), `e2e/exportar-recibo.spec.ts`, `e2e/plano.spec.ts`, `routes.test.ts` |
| Exportações e backup | `jornada.test.ts`, `e2e/exportar-recibo.spec.ts` |
| Relogar persiste; isolamento 401/404; erro de formulário mantém o digitado | `jornada.test.ts` (3º e 4º), `e2e/auth.spec.ts` |
| Mobile 390 sem rolagem horizontal, alvos ≥ 44 px, contraste AA | `e2e/qualidade.spec.ts` (1440/1366/768/390 × 13 telas) |
| Env de produção documentada, seed recusado, cookie Secure, provedores só env | README (Configuração/Deploy), `test/unit/seed-guard.test.ts` |

## 8. QA (números exatos)

`npm run check` verde (tsc + eslint). `npm test`: 14 arquivos, **106 testes** verdes (eram 100). `npm run build` (wrangler dry-run) ok. `npm run test:e2e`: **89 testes** verdes (eram 78 especificados), sem afrouxar asserção (só locators trocados de `.sidebar` para faixa/menu de conta, e o teste "sidebar cobre a coluna" virou "faixa fixa no topo"). Capturas regeneradas com `npm run screenshots` (landing 1440/390 e app 1440/390) e abertas uma a uma. Contraste AA (axe) e alvos de 44 px passam em 1440, 1366, 768 e 390.

## 9. Pendências (não feitas de propósito)

- Os textos dos planos prometem limites que o produto não impõe (conversas/mês, equipe de até 5, até 3 números, fluxo n8n dedicado). Já era pendência registrada em `docs/decisions.md`; preço e regra não foram mexidos.
- Cobrança continua avulsa (sem recorrência/suspensão).
- Fotos/avatar de contato: o WhatsApp não entrega foto ao Worker, então só existe a foto da assistente.
- Sem GIF de prévia (README usa capturas); sem seletor de idioma no app.
- Push, merge, deploy, domínio e INPI ficam com o orquestrador. Linha do Dofri em `_padrao/fingerprints.md`.
- Renomear o repo no GitHub e, em instalação existente, o banco D1/cabeçalho do n8n (ver CHANGELOG 1.3.0).

## 10. Resíduos internos que ficam

Identificadores de domínio, invisíveis ao usuário, mantidos para não migrar dados: estado `sineta` (fila "Aguardando"), campo `sineta` e `filaSineta` na API, colunas `sineta_reason`, `sineta_at`, `rang_sineta`, evento `sineta_rang`, `tocouSineta`/`motivoSineta`, `SinetaRules`, classes CSS `badge-sineta`/`resumo-sineta`, nome `sineta` nos ícones internos, migrations e snapshots em `migrations/`, e o rótulo `sineta` nos dados do seed. Menções a "Bazex" restam só neste arquivo, em `CHANGELOG.md`, `projeto.json` (`nome_anterior`), `docs/diferenciacao.md`, `e2e/landing.spec.ts` (guarda contra a marca antiga) e no `BAZEX-PROMPT.txt` (não versionado).
