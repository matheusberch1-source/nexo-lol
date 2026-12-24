# Nexo
Assistente de League of Legends para Windows: build na seleção de campeão, envio de runas, itens e feitiços, painel sobre o jogo, melhores campeões, análise da partida, progresso, resumo do patch e área de treino.

- `npm install` e `npm start`: abrir em desenvolvimento
- `npm test`: testes da lógica
- `xvfb-run -a node test/e2e.js`: fluxo completo com LoL simulado (com `NEXO_REAL_DDRAGON=1`, usa o catálogo real)
- `npm run dist`: gera `dist/Nexo-<versão>.exe`
- `npm run release -- "O que mudou"`: prepara a atualização e o instalador

**Instalar:** baixe `Nexo-instalador.zip`, extraia tudo e abra `Instalar Nexo`.

O escopo e as regras estão em `PROMPT.md`.
