# Nexo
Assistente de LoL para Windows (Electron, sem dependências em execução). Escopo e regras da Riot: `PROMPT.md`. Leia antes de criar função nova.

## Publicar uma versão
O app instalado lê `update/nexo.json` do branch `main` e mostra o botão Atualizar. O que entra ali roda no PC de quem usa.
1. Mude o código e aumente a versão em `package.json`.
2. Rode os testes: `npm test`, `xvfb-run -a node test/e2e.js` e `xvfb-run -a node test/conta-e2e.js`, `xvfb-run -a node test/falhas-e2e.js` e, depois do passo 3, `xvfb-run -a node test/update-e2e.js`.
3. `npm run release -- "O que mudou"` refaz `update/nexo.json` e `Nexo-instalador.zip`.
4. Envie tudo para `main`.

- Arquivos do app: só texto, em `src/` ou `src/pasta/`, nomes com letras minúsculas (o atualizador recusa o resto).
- `src/boot.js` e a versão do Electron só mudam reinstalando. Se uma versão precisar disso, aumente `SHELL` em `src/updater.js`.

O site fica no ramo `gh-pages`: publicar é enviar esse ramo. Teste: `node test/site-e2e.js <pasta ou endereço>`.
