# Deferred Items — 14-01

- `npm run web:lint` não concluiu: ESLint 10.0.0 falha ao carregar `apps/web/eslint.config.js` com `TypeError: Plugin "." not found` antes de analisar qualquer arquivo. O arquivo de configuração não foi modificado por este plano; `npm run web:build` passou. Fora do escopo de 14-01.
