// Textos das dicas da partida: [assunto, dica, por quê (nível iniciante), desenho de onda].
const T = {
  lane: [
    ['Onda', 'Vai voltar à base? Empurre a onda até a torre inimiga antes.', 'A torre mata as suas tropas aos poucos e você perde menos ouro enquanto anda.', 'crash'],
    ['Visão', 'Uma sentinela no rio ou no arbusto da rota mostra o caçador chegando.', 'Com o aviso, você recua antes de ser cercado.'],
    ['Onda', 'Onda perto da sua torre é segura: segure ali, sem deixar a torre bater nas tropas.', 'Dê só o último golpe. O inimigo precisa avançar para farmar.', 'freeze'],
    ['O que dá para fazer', 'Inimigo gastou uma habilidade na onda? É a hora mais segura para trocar dano.', 'Sem a habilidade, ele responde com menos dano.'],
    ['Onda', 'Quer montar uma onda grande? Mate só os magos de trás e deixe as suas tropas juntarem.', 'A onda grande bate na torre e dá tempo para você sair da rota.', 'slow'],
    ['Mapa', 'Rota vizinha em luta? Limpe a sua onda primeiro e depois ajude.', 'Sair com a onda no meio faz você perder ouro e experiência.'],
    ['Farm', 'Tropa de canhão vale mais ouro: guarde um ataque ou habilidade para ela.', 'Ela vem junto com algumas ondas e aguenta mais dano.'],
    ['Visão', 'Sem visão do rio? Fique mais perto da sua torre até ter.', 'Quem avança sem visão é o alvo mais fácil do caçador.']
  ],
  jungle: [
    ['O que dá para fazer', 'Olhe as rotas entre um acampamento e outro: inimigo avançado é boa chance de ajudar.', 'Quanto mais longe da torre ele está, mais difícil escapar.'],
    ['Visão', 'Sentinela na entrada da selva inimiga mostra para que lado o caçador foi.', 'Sabendo o lado dele, seu time joga mais solto no outro.'],
    ['Farm', 'Sem luta à vista? Limpe a selva inteira antes de voltar à base.', 'Acampamento parado é ouro e nível que você não pegou.'],
    ['Mapa', 'Caçador inimigo apareceu de um lado? O outro lado do mapa fica mais livre.', 'Dá para ajudar uma rota ou pegar acampamentos com menos risco.'],
    ['Objetivo', 'Antes de um objetivo, veja se a rota mais próxima consegue chegar junto.', 'Começar sozinho costuma virar luta em desvantagem.'],
    ['Onda', 'Ajudou uma rota? Empurrar a onda com ela faz o inimigo perder tropas.', 'O adversário volta e encontra as tropas já mortas pela torre.', 'crash']
  ],
  support: [
    ['Visão', 'Sentinela de controle no arbusto do rio protege a rota por mais tempo.', 'Ela fica até alguém destruir e ainda revela a visão inimiga.'],
    ['Onda', 'Onda grande chegando na sua torre: ajude a segurar, sem tirar o último golpe do atirador.', 'O ouro do último golpe rende mais com ele.', 'freeze'],
    ['Mapa', 'Atirador voltou à base? Boa hora para colocar visão ou ajudar o meio.', 'Sozinho na rota você ganha pouco e corre risco.'],
    ['Visão', 'Troque de lente quando a rota acabar: tirar visão inimiga ajuda nos objetivos.', 'Sem visão, o inimigo chega atrasado ou entra às cegas.'],
    ['O que dá para fazer', 'Fique entre o inimigo e o atirador quando ele for buscar tropas.', 'Assim o adversário precisa passar por você primeiro.'],
    ['Visão', 'Coloque visão cerca de um minuto antes do próximo objetivo.', 'Dá tempo de o time chegar já sabendo onde o inimigo está.']
  ],
  mid: [
    ['Onda', 'Empurre a rota lateral antes de se juntar ao time: o inimigo precisa ir defender.', 'Enquanto um defende, seu time joga com um a mais.', 'crash'],
    ['Visão', 'Coloque visão cerca de um minuto antes do próximo objetivo.', 'Dá tempo de o time chegar já sabendo onde o inimigo está.'],
    ['Mapa', 'Vários inimigos sumiram do mapa? Evite passar do rio sem visão.', 'Eles podem estar juntos esperando alguém sozinho.'],
    ['O que dá para fazer', 'Ganhou uma luta? Torre, dragão ou selva inimiga: escolha o que estiver mais perto.', 'Abate sem objetivo depois vale pouco.'],
    ['Farm', 'Ondas paradas nas laterais são ouro livre. Pegue as que estiverem do seu lado.', 'É a forma mais segura de alcançar o próximo item.'],
    ['Onda', 'Antes de um objetivo, empurre a rota mais próxima dele.', 'O inimigo escolhe entre perder tropas ou chegar atrasado.', 'slow']
  ],
  late: [
    ['O que dá para fazer', 'Morrer agora custa muito tempo: ande com o time em área sem visão.', 'O renascimento fica longo e uma morte pode decidir a partida.'],
    ['Visão', 'Mantenha uma sentinela de controle perto do barão ou do dragão.', 'Quem enxerga primeiro escolhe se luta ou não.'],
    ['Onda', 'Ondas empurradas nas laterais abrem espaço antes do barão ou do dragão.', 'Alguém do time inimigo precisa sair para limpar.', 'slow'],
    ['Itens', 'Build completa? Um elixir dá força extra na próxima luta.', 'Com os espaços cheios, é o melhor uso do ouro que sobra.'],
    ['Mapa', 'Ganhou a luta? Compare: inibidor, barão ou voltar à base com o ouro.', 'Veja quantos inimigos restam e quanto falta para renascerem.']
  ],
  aram: [
    ['Ouro', 'Você só compra quando morre: com muito ouro guardado, uma troca de vida pode valer.', 'Item novo pode ajudar mais do que ficar com pouca vida.'],
    ['Onda', 'Onda na torre inimiga dá espaço para pegar os kits de cura.', 'O inimigo fica ocupado defendendo.', 'crash'],
    ['O que dá para fazer', 'Kits de cura valem mais para quem está com pouca vida: combine com o time.', 'A cura rende mais para quem perdeu mais vida.'],
    ['Luta', 'Espere a habilidade principal do inimigo sair antes de avançar.', 'Depois dela, há uma janela mais segura.']
  ],
  ahead: [
    ['Você está na frente', 'Use a vantagem em torre e objetivo, não só em abate.', 'Torre e dragão ficam; vantagem de abate some com o tempo.'],
    ['Você está na frente', 'Sua morte vale ouro extra para o inimigo. Avance com visão ou acompanhado.', 'Quem está forte rende mais ouro quando cai.'],
    ['Você está na frente', 'Leve a pressão para a rota mais fraca do seu time.', 'Um segundo jogador forte facilita o resto da partida.']
  ],
  behind: [
    ['Jogo difícil', 'Farm seguro perto da torre recupera mais do que forçar uma luta.', 'Uma onda inteira vale quase um abate e não tem risco.'],
    ['Jogo difícil', 'Procure lutas em que seu time esteja em maior número.', 'Com um a mais, a desvantagem de itens pesa menos.'],
    ['Jogo difícil', 'Um item de defesa pode render mais do que um de dano agora. Compare as opções.', 'Ficar vivo por mais tempo também aumenta seu dano na luta.']
  ],
  // Para os campeões sem dica oficial no material da Riot.
  tag: {
    Assassin: 'Procure alvos sozinhos e tenha uma saída antes de entrar.', Fighter: 'Lute quando as suas habilidades estiverem prontas e recue enquanto voltam.', Mage: 'Jogue no limite do seu alcance e cuide da mana.',
    Marksman: 'Ataque o alvo mais próximo que for seguro e fique perto do time.', Support: 'Guarde uma habilidade para salvar quem causa mais dano.', Tank: 'Comece a luta só quando o time estiver perto.'
  },
  tagFoe: {
    Assassin: 'Fique perto do time ou da torre: ele depende de pegar alguém sozinho.', Fighter: 'Evite trocas longas: lutadores crescem quanto mais a luta dura.', Mage: 'Ande de lado e troque dano logo depois que ele gastar a habilidade principal.',
    Marksman: 'No começo ele é frágil: troque dano quando ele for buscar tropas.', Support: 'Cuidado quando ele sumir da rota: pode estar colocando visão ou ajudando outra.', Tank: 'Não gaste tudo nele se houver um alvo mais frágil ao alcance.'
  }
}
const DRAGON = {
  Fire: ['Infernal', 'mais dano físico e mágico', 'seus golpes explodem em área'], Water: ['do Oceano', 'recupera vida perdida aos poucos', 'causar dano recupera vida e mana'], Earth: ['da Montanha', 'mais armadura e resistência mágica', 'escudo depois de um tempo sem levar dano'],
  Air: ['das Nuvens', 'mais velocidade fora de combate', 'mais velocidade de movimento'], Hextech: ['Hextec', 'habilidades voltam antes e ataques mais rápidos', 'golpes se espalham e causam lentidão'], Chemtech: ['Quimtec', 'mais tenacidade, cura e escudo', 'mais dano e resistência com pouca vida'],
  Elder: ['Ancião', 'dano extra e finaliza inimigos com pouca vida', '']
}
module.exports = { T, DRAGON }
