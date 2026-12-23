// Conselhos da seleção e listas de itens. Só regras puras; sempre várias opções, nunca uma ordem.
const rate = c => (c.play ? c.win / c.play : 0)
const at = (c, pos) => (c.positions || []).find(p => p.name.toLowerCase() === pos)
const MIN = 100 // partidas mínimas para um confronto contar

function guessLane(enemies, position, list) {
  let best = null
  for (const id of enemies) {
    const p = at(list.find(c => c.id === id) || {}, position)
    if (p && p.stats.role_rate >= 0.25 && (!best || p.stats.role_rate > best.r)) best = { id, r: p.stats.role_rate }
  }
  return best && best.id
}

// enemyCounters: vitórias do inimigo contra cada campeão. A nossa taxa é o complemento.
function picks(list, position, taken, enemyCounters, favs) {
  const pool = list.map(c => ({ c, p: at(c, position) })).filter(x => x.p && !taken.includes(x.c.id))
  const vs = new Map((enemyCounters || []).filter(x => x.play >= MIN).map(x => [x.champion_id, 1 - rate(x)]))
  const row = x => ({ id: x.c.id, win: x.p.stats.win_rate, vs: vs.has(x.c.id) ? vs.get(x.c.id) : null, rank: x.p.stats.tier_data.rank })
  const order = (a, b) => (b.vs ?? -1) - (a.vs ?? -1) || a.rank - b.rank
  const rows = pool.map(row).sort(order)
  return { best: (rows.some(r => r.vs >= 0.5) ? rows.filter(r => r.vs >= 0.5) : rows.filter(r => r.vs === null).length ? rows.filter(r => r.vs === null) : rows).slice(0, 6), favs: rows.filter(r => favs.includes(r.id)).slice(0, 6) }
}

function bans(sources, taken) {
  const by = new Map()
  for (const { id, counters } of sources) {
    for (const c of counters.filter(x => x.play >= MIN && x.champion_id !== id && !taken.includes(x.champion_id))) {
      const win = rate(c), old = by.get(c.champion_id)
      if (win < 0.5 && (!old || win < old.win)) by.set(c.champion_id, { id: c.champion_id, win, against: id })
    }
  }
  return [...by.values()].sort((a, b) => a.win - b.win).slice(0, 5)
}

const PARTNER = { adc: 'support', support: 'adc', jungle: 'mid', mid: 'jungle', top: 'jungle' }
const synergies = (data, taken) => data.filter(x => x.play >= MIN && !taken.includes(x.synergy_champion_id))
  .sort((a, b) => b.win_rate - a.win_rate).slice(0, 5).map(x => ({ id: x.synergy_champion_id, win: x.win_rate }))

function balance(ids, champions) {
  const team = ids.map(i => champions[i]).filter(Boolean)
  if (team.length < 2) return null
  const magic = team.filter(c => c.magic > c.attack).length
  const front = team.some(c => c.tags.includes('Tank'))
  const tips = []
  if (!front) tips.push('Falta alguém resistente na linha de frente.')
  if (team.length >= 3 && !magic) tips.push('Quase todo o dano é físico. Dano mágico ajudaria.')
  if (team.length >= 3 && magic === team.length) tips.push('Quase todo o dano é mágico. Dano físico ajudaria.')
  if (!tips.length) tips.push(team.length < 5 ? 'Equilibrado até aqui.' : 'Time equilibrado.')
  return { magic, physical: team.length - magic, front, tips }
}

const PLAN = {
  Assassin: ['Jogue com calma até ter dano para eliminar alguém.', 'Procure inimigos sozinhos e saia rápido depois.', 'Entre na luta pelo lado, mirando quem causa mais dano.'],
  Fighter: ['Troque golpes quando suas habilidades estiverem prontas.', 'Pressione uma rota e force o inimigo a responder.', 'Entre logo depois da linha de frente e alcance o fundo.'],
  Mage: ['Acerte habilidades de longe e cuide da mana.', 'Empurre a rota e ajude a rota vizinha.', 'Fique atrás do time e use tudo em quem estiver agrupado.'],
  Marksman: ['Priorize o farm e evite trocas ruins.', 'Fique perto do time e derrube torres.', 'Ataque sempre o alvo mais próximo que for seguro.'],
  Support: ['Proteja seu parceiro e controle os arbustos.', 'Coloque visão perto dos objetivos com antecedência.', 'Guarde suas habilidades para salvar quem causa dano.'],
  Tank: ['Absorva dano sem perder muita vida e garanta farm.', 'Comece as lutas quando o time estiver junto.', 'Fique entre o inimigo e quem causa dano no seu time.']
}
function plan(champ, lengths) {
  const lines = [...(PLAN[champ.tags[0]] || PLAN.Fighter)]
  const l = (lengths || []).filter(x => x.win > 0)
  let power = null
  if (l.length >= 3) {
    const d = l[l.length - 1].win - l[0].win
    power = d > 0.02 ? 'Vence mais em partidas longas.' : d < -0.02 ? 'Vence mais em partidas curtas.' : 'Rende parecido em partidas curtas e longas.'
  }
  return { lines, power }
}

function situational(items, champ) {
  const ap = champ.magic > champ.attack, tank = ['Tank', 'Support'].includes(champ.tags[0]) && !ap
  const fits = i => tank ? i.tags.includes('Health') || i.tags.includes('Armor') : i.tags.includes(ap ? 'SpellDamage' : 'Damage')
  const seen = new Set()
  const pool = Object.entries(items).filter(([id, i]) => {
    if (!i.final || Number(id) > 9999 || seen.has(i.name)) return false
    seen.add(i.name); return true
  }).map(([id, i]) => ({ id: Number(id), i }))
  const pick = f => pool.filter(x => f(x.i)).slice(0, 5).map(x => x.id)
  const has = t => i => fits(i) && i.tags.includes(t)
  return [
    ['Contra tanques', tank ? [] : pick(i => fits(i) && (ap ? /\d+%\s+de Penetração Mágica/i : /\d+%\s+de Penetração de Armadura/i).test(i.desc))],
    ['Contra cura', pick(i => fits(i) && /Feridas Dolorosas/i.test(i.desc))],
    ['Contra dano físico', pick(has('Armor'))],
    ['Contra dano mágico', pick(i => fits(i) && (i.tags.includes('SpellBlock') || i.tags.includes('MagicResist')))]
  ].filter(x => x[1].length).map(([label, ids]) => ({ label, ids }))
}

function record(matches, championId, mastery, now) {
  const l = matches.filter(m => m.championId === championId && !m.remake)
  const last = Math.max(0, ...l.map(m => m.when), mastery ? mastery.lastPlayTime || 0 : 0)
  return { games: l.length, wins: l.filter(m => m.win).length, days: last ? Math.floor((now - last) / 864e5) : null }
}

module.exports = { guessLane, picks, bans, synergies, PARTNER, balance, plan, situational, record }
