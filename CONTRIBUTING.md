# Contribuindo

1. `npm install`, `cp .dev.vars.example .dev.vars`, `npm run db:migrate:local`, `npm run seed:demo`, `npm run dev`.
2. Antes de abrir um PR: `npm run check`, `npm test` e `npm run test:e2e` precisam passar.
3. Mudou o schema (`src/db/schema.ts`)? Rode `npm run db:generate` e commite a migration.
4. Arquivos de produção ≤ 300 linhas, uma responsabilidade por arquivo, sem `any`, sem `console.log`, sem TODO. Regra de negócio vai em módulo testável (`src/engine`, `src/services`), não na rota.
5. Texto de interface em português do Brasil, com acentos, e sem controles que não fazem nada.
6. Commits pequenos, mensagem em português descrevendo o porquê.
