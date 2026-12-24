// Dicas do painel na partida. Usa só o relógio, os números do próprio jogador e o placar que o LoL já mostra.
const { situational } = require('./select')
const { goalAt } = require('./logic')
const T = {
  lane: [
    ['Onda', 'Vai voltar à base? Empurre a onda até a torre inimiga antes: você perde menos tropas.'],
    ['Visão', 'Uma sentinela no rio ou no arbusto da rota mostra o caçador chegando.'],
    ['Onda', 'Onda perto da sua torre é segura: segure ali, sem deixar a torre bater nas tropas.'],
    ['O que dá para fazer', 'Inimigo gastou uma habilidade na onda? É a hora mais segura para trocar dano.'],
    ['Onda', 'Quer montar uma onda grande? Mate só os magos de trás e deixe as suas tropas juntarem.'],
    ['Mapa', 'Rota vizinha em luta? Limpe a sua onda primeiro e depois ajude.'],
    ['Onda', 'Tropa de canhão vale mais ouro: guarde um ataque ou habilidade para ela.'],
    ['Visão', 'Sem visão do rio? Fique mais perto da sua torre até ter.']
  ],
  jungle: [
    ['O que dá para fazer', 'Olhe as rotas entre um acampamento e outro: inimigo avançado é boa chance de ajudar.'],
    ['Visão', 'Sentinela na entrada da selva inimiga mostra para que lado o caçador foi.'],
    ['Farm', 'Sem luta à vista? Limpe a selva inteira antes de voltar à base.'],
    ['Mapa', 'Caçador inimigo apareceu de um lado? O outro lado do mapa fica mais livre.'],
    ['Objetivo', 'Antes de um objetivo, veja se a rota mais próxima consegue chegar junto.'],
    ['Onda', 'Ajudou uma rota? Empurrar a onda com ela faz o inimigo perder tropas.']
  ],
  support: [
    ['Visão', 'Sentinela de controle no arbusto do rio protege a rota por mais tempo.'],
    ['Onda', 'Onda grande chegando na sua torre: ajude a segurar, sem tirar o último golpe do atirador.'],
    ['Mapa', 'Atirador voltou à base? Boa hora para colocar visão ou ajudar o meio.'],
    ['Visão', 'Troque de lente quando a rota acabar: tirar visão inimiga ajuda nos objetivos.'],
    ['O que dá para fazer', 'Fique entre o inimigo e o atirador quando ele for buscar tropas.'],
    ['Visão', 'Coloque visão cerca de um minuto antes do próximo objetivo.']
  ],
  mid: [
    ['Onda', 'Empurre a rota lateral antes de se juntar ao time: o inimigo precisa ir defender.'],
    ['Visão', 'Coloque visão cerca de um minuto antes do próximo objetivo.'],
    ['Mapa', 'Vários inimigos sumiram do mapa? Evite passar do rio sem visão.'],
    ['O que dá para fazer', 'Ganhou uma luta? Torre, dragão ou selva inimiga: escolha o que estiver mais perto.'],
    ['Farm', 'Ondas paradas nas laterais são ouro livre. Pegue as que estiverem do seu lado.'],
    ['Onda', 'Antes de um objetivo, empurre a rota mais próxima dele.']
  ],
  late: [
    ['O que dá para fazer', 'Morrer agora custa muito tempo: ande com o time em área sem visão.'],
    ['Visão', 'Mantenha uma sentinela de controle perto do barão ou do dragão.'],
    ['Onda', 'Ondas empurradas nas laterais abrem espaço antes do barão ou do dragão.'],
    ['Itens', 'Build completa? Um elixir dá força extra na próxima luta.'],
    ['Mapa', 'Ganhou a luta? Compare: inibidor, barão ou voltar à base com o ouro.']
  ],
  aram: [
    ['Ouro', 'Você só compra quando morre: com muito ouro guardado, uma troca de vida pode valer.'],
    ['Onda', 'Onda na torre inimiga dá espaço para pegar os kits de cura.'],
    ['O que dá para fazer', 'Kits de cura valem mais para quem está com pouca vida: combine com o time.'],
    ['Luta', 'Espere a habilidade principal do inimigo sair antes de avançar.']
  ]
}
const EVERY = 30
const pos = r => ({ JUNGLE: 'jungle', UTILITY: 'support' })[r] || 'lane'
// Campeões com cura forte no próprio kit.
const HEAL = ['Aatrox', 'Vladimir', 'Soraka', 'Sylas', 'DrMundo', 'Warwick', 'Yuumi', 'Swain', 'Briar', 'Illaoi', 'Olaf', 'Trundle', 'Sona', 'Nami', 'Zac', 'Fiddlesticks', 'Nasus', 'Samira', 'Maokai']
const list = n => n.toLocaleString('pt-BR')

function farm(cs, time, goals) {
  const mins = time / 60, need = Math.round(goalAt(goals, mins) * mins)
  return { cs, need, left: Math.max(0, need - cs) }
}

// Avisos que dependem só do próprio jogador.
function alerts({ me, gold, time, mode, blind, line }) {
  const out = []
  if (me.isDead) return [['Enquanto espera', 'Veja os itens dos inimigos no placar e decida a próxima compra.']]
  if (mode !== 'ranked') return out
  if (gold >= 1300) out.push(['Volta à base', `Você tem ${list(Math.floor(gold))} de ouro. Dá para voltar e comprar, de preferência com a onda empurrada.`])
  if (time >= 240 && blind >= 180) out.push(['Visão', `Sua visão não sobe há ${Math.floor(blind / 60)} min. Rio, arbustos e entrada da selva são bons lugares.`])
  if (line && time >= 180 && line.left >= 10) out.push(['Farm', `Faltam ${line.left} tropas para a sua meta. Ondas nas laterais ajudam a recuperar.`])
  return out
}

function tip(ctx) {
  const { me, time, mode } = ctx, slot = Math.floor(time / EVERY)
  const pool = mode === 'aram' ? T.aram : mode !== 'ranked' ? null : time < 840 ? T[pos(me.position)] : time < 1500 ? T.mid : T.late
  if (!pool) return null
  const a = alerts(ctx)
  const [kind, text] = a.length && (me.isDead || slot % 2) ? a[Math.floor(slot / 2) % a.length] : pool[Math.floor(slot / (a.length ? 2 : 1)) % pool.length]
  return { kind, text }
}

// O inimigo mais forte pelo placar, com opções de item. Quem escolhe é o jogador.
function strong(enemies, mine, items, owned) {
  const top = enemies.filter(e => e.champ && e.k >= 3 && e.k - e.d >= 2).sort((a, b) => b.k + b.a / 2 - b.d - (a.k + a.a / 2 - a.d))[0]
  if (!top || !mine) return null
  const c = top.champ, magic = c.magic > c.attack, all = situational(items, mine)
  // Botas de defesa (Passos de Mercúrio, Passos Blindados) entram quando o campeão tem poucas opções, para nunca sobrar um caminho só.
  const get = (label, why, boots) => {
    const r = all.find(x => x.label === label), found = r ? r.ids : []
    const ids = [...new Set([...found, ...(boots && found.length < 3 && items[boots] ? [boots] : [])])].filter(i => !owned.includes(i)).slice(0, 4)
    return ids.length ? { why, ids } : null
  }
  const options = [
    c.tags[0] === 'Tank' ? get('Contra tanques', 'Tem muita vida') : get(magic ? 'Contra dano mágico' : 'Contra dano físico', magic ? 'Dano mágico' : 'Dano físico', magic ? 3111 : 3047),
    HEAL.includes(c.key) ? get('Contra cura', 'Se cura muito') : null
  ].filter(Boolean)
  return { id: c.id, name: c.name, kda: [top.k, top.d, top.a], options }
}

module.exports = { farm, tip, strong, alerts }
