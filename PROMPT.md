# Prompt sênior: Nexo, assistente de League of Legends

**Papel.** Você é engenheiro sênior de apps de desktop e designer de produto, jogador de LoL. Entregue um app de Windows pronto para uso, no nível do Blitz, sem anúncios e sem conta.

**Objetivo.** O jogador abre o Nexo, entra na fila e não precisa mais procurar build em site. O app acompanha cada fase sozinho.

## Funções
1. **Seleção de campeão:** detecta campeão, rota e modo; mostra runas, feitiços, itens, ordem de habilidades, confrontos fáceis e difíceis. Um botão envia runas, feitiços e itens ao jogo. Envio automático opcional.
2. **Durante a partida:** painel transparente que não captura o mouse, com a build fixa (duas opções de itens, botas, final de jogo e ordem de habilidades), farm por minuto e KDA. Atalho para esconder.
3. **Jogadores da partida:** elo e vitórias dos participantes, só depois que a partida começa. Vem desligado; jogadores ocultos não são identificados nem analisados.
4. **Melhores campeões:** lista por rota e por elo, com vitória, escolha e banimento.
5. **Perfil e pós-jogo:** elo, últimas partidas e pontos a melhorar calculados dos números reais.

## Pedidos aprovados (100 ideias, numeração da lista)
- **Feitos na 1.2.0:** 1 a 9, 11, 14, 15, 17, 18, 19, 21 a 28, 30, 50, 57, 81 a 90, 94, 100.
- **Feitos na 1.3.0:** 31 a 38, 41, 43, 45 a 48, 51 a 56, 59, 60, 62 a 68, 95, 96.
- **Feitos na 2.0.0:** visual novo inteiro (20 melhorias: letras, menu com ícones, janela sem borda, arte de fundo, tela inicial, emblema do elo, cartões, árvore de runas, itens em sequência, times lado a lado, níveis coloridos, painel e ajustes novos) e 8 ideias: lembretes pelo relógio, anotações por adversário, runas por adversário, resumo do time inimigo, conquistas, contra quem você sofre, trilha do campeão, cor do seu campeão.
- **Feitos na 2.1.0 (pedido direto):** dicas na partida, meta de farm em tropas, inimigo forte do placar com opções de item.
- **Feitos na 3.0.0 (lista de 70 ideias):** 1, 2, 7, 8, 11 a 38, 41, 44, 48, 51 a 57, 59 a 64, 67 e 68. Padrões escolhidos: logo N dobrado, estilo Cartões, painel sempre na tela, dicas junto do painel. Objetivos usam só eventos já anunciados pelo jogo; bônus só do próprio time; itens e jogadas sempre em opções.
- **Feitos na 3.1.0 (pedido direto):** painel deitado no canto de cima à esquerda, skins que o jogador tem coloridas e as outras em cinza com cadeado e preço, escolha de campeão pelo Nexo.
- **Feitos na 3.2.0 (lista de 20 ideias):** 1 a 6, 8, 9, 10, 12 e 13, e o farm num quadro próprio logo abaixo do farm do LoL. Banir, trocar skin, feitiços e banco do ARAM só com o clique do jogador; banir sempre pede confirmação. O aviso de partida encontrada não aceita a fila.
- **Feitos na 3.3.0 (pedido direto):** conta conectada e guardada no PC: skins, preços, maestrias, elo e partidas aparecem com o LoL fechado. O login acontece no programa da Riot; o Nexo nunca pede nem guarda senha, porque o login oficial da Riot só é liberado a apps aprovados.

## Regras que não se negociam
- Só fontes oficiais do jogo no próprio PC (cliente do LoL e dados ao vivo). Nunca ler memória, injetar código, simular teclado ou mouse.
- Não mostrar recarga de feitiço ou ultimate de inimigo, nem alerta de pico de poder.
- Não ditar decisões na partida: nada de "compre isto" ou "suba agora". Mostrar opções fixas, conhecidas antes do jogo.
- Não mostrar taxa de vitória de aprimoramentos nem de itens da Arena.
- Não revelar nomes escondidos na seleção.
- Não aceitar fila nem escolher campeão sozinho. A escolha só vai para o LoL com o clique do jogador.
- Nunca apagar página de runas ou lista de itens que não foi criada pelo Nexo.
- Nada de dado inventado: se a fonte falhar, avisar; runas caem para a recomendação oficial do cliente.

## Base
- LeagueAkari (MIT): conexão com o cliente e formato das estatísticas.
- hex-aram-assistant (MIT): leitura ao vivo e painel sobre o jogo.
- Data Dragon (Riot): nomes e imagens em português. OP.GG: estatísticas.

## Qualidade
- Leve com o jogo aberto; consulta ao vivo uma vez por segundo, só em partida.
- Português do Brasil, linguagem simples, tema escuro compacto, verde-água, muita arte, legível de relance.
- Lógica testada; fluxo inteiro testado com um cliente do LoL simulado; executável para Windows.

## 3.4.0
- Site em https://matheusberch1-source.github.io/nexo-lol/ (ramo `gh-pages`): baixar o app, campeões, melhores, itens, runas e patch. Botão Site no menu do app.
- Revisão geral: a seleção não espera a internet, falha rápida do LoL não reinicia a build, arquivos gravados com segurança, janela que volta sozinha, catálogo que se renova, partidas já abertas disponíveis com o LoL fechado, erros em português e menu inteiro em janela pequena.

## 3.4.1
- O LoL informa o farm de 10 em 10 (RiotGames/developer-relations issue 416). `src/main/count.js` conta cada tropa pelo ouro e acerta a cada dezena.
- Quadro do farm desce para não cobrir a linha de FPS.
