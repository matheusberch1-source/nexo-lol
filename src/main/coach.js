// Leitura da partida para o painel. Usa só o relógio, os números do próprio jogador e o placar que o LoL já mostra.
const { situational } = require('./select')
const { goalAt } = require('./logic')
const { T, DRAGON } = require('./tips')
const EVERY = 30
const pos = r => ({ JUNGLE: 'jungle', UTILITY: 'support' })[r] || 'lane'
// Campeões com cura forte no próprio kit.
const HEAL = ['Aatrox', 'Vladimir', 'Soraka', 'Sylas', 'DrMundo', 'Warwick', 'Yuumi', 'Swain', 'Briar', 'Illaoi', 'Olaf', 'Trundle', 'Sona', 'Nami', 'Zac', 'Fiddlesticks', 'Nasus', 'Samira', 'Maokai']
const list = n => n.toLocaleString('pt-BR')

function farm(cs, time, goals) {
  const mins = time / 60, need = Math.round(goalAt(goals, mins) * mins)
  return { cs, need, left: Math.max(0, need - cs) }
}
// Meta pela sua média com o campeão, um pouco acima. Precisa de 3 partidas.
function goalsFor(id, matches, s) {
  const base = { csEarly: s.csEarly, csGoal: s.csGoal, csLate: s.csLate }
  const l = matches.filter(m => m.championId === id && m.rift && !m.remake && m.min >= 15).slice(0, 10)
  if (!s.autoGoal || l.length < 3) return { ...base, auto: false }
  const g = Math.max(3, Math.min(10, l.reduce((t, m) => t + m.csMin, 0) / l.length * 1.05)), r = v => Math.round(v * 10) / 10
  return { csEarly: r(g * s.csEarly / s.csGoal), csGoal: r(g), csLate: r(g), auto: true }
}
// Ritmo dos últimos 3 minutos comparado com a partida toda.
function pace(points, time, cs) {
  const p = points.find(x => time - x.t <= 180)
  if (!p || time < 300 || time - p.t < 120) return null
  const now = (cs - p.cs) / ((time - p.t) / 60), all = cs / (time / 60)
  return { now, trend: now - all > 0.8 ? 'up' : now - all < -0.8 ? 'down' : 'same' }
}
function tenMinutes(time, cs, goals, cs10) {
  const need = Math.round(goals.csEarly * 10)
  if (time < 90) return null
  if (time < 600) return { need, left: Math.max(0, need - cs), secs: Math.ceil(600 - time) }
  return cs10 !== null && time < 660 ? { need, result: cs10, done: cs10 >= need } : null
}
const visionGoal = (role, time) => Math.floor(time / 60 * (role === 'support' ? 1.5 : role === 'jungle' ? 1 : 0.7))

// Itens
const bagOf = l => (l || []).reduce((b, i) => ({ ...b, [i.itemID]: (b[i.itemID] || 0) + (i.count || 1) }), {})
function missing(id, items, bag, out) {
  const i = items[id]
  if (!i) return 0
  if (bag[id] > 0) { bag[id]--; return 0 }
  const from = (i.from || []).filter(x => items[x])
  const cost = (from.length ? i.total - from.reduce((t, x) => t + items[x].total, 0) : i.total) + from.reduce((t, x) => t + missing(x, items, bag, out), 0)
  if (out) out.push({ id: Number(id), cost })
  return cost
}
const hasBoots = (items, bag) => Object.keys(bag).some(id => items[id] && items[id].tags.includes('Boots') && items[id].total >= 900)
function nextItem(build, option, items, bag, gold) {
  const core = build && build.core[option]
  if (!core) return null
  const boots = build.boots && !hasBoots(items, bag) ? build.boots.ids : [], last = build.last.flatMap(x => x.ids)
  const id = [core.ids[0], ...boots, ...core.ids.slice(1), ...last].find(x => items[x] && !bag[x])
  if (!id) return null
  const parts = [], left = missing(id, items, { ...bag }, parts)
  const fits = parts.filter(p => p.cost > 0 && p.cost <= gold).sort((a, b) => b.cost - a.cost)
  return { id, left: Math.max(0, Math.ceil(left - gold)), total: items[id].total, done: Math.max(0, Math.min(1, (items[id].total - left + gold) / items[id].total)), fits: [...new Set(fits.map(p => p.id))].slice(0, 4) }
}
// Opção de build mais parecida com o que já foi comprado. Peças contam um pouco.
function closest(build, items, bag, now) {
  if (!build || !build.core.length) return 0
  const pts = c => c.ids.reduce((t, id) => { if (bag[id]) return t + 1; const i = items[id]; return t + (i && i.from && i.from.some(x => bag[x]) ? 0.3 : 0) }, 0)
  const l = build.core.map(pts), best = Math.max(...l)
  return best === 0 || l[now] === best ? now : l.indexOf(best)
}

const power = e => e.k + e.a / 2 + 1
// Inimigo forte, dano do time todo, itens que eles compraram e botas. Sempre opções; quem escolhe é o jogador.
function against(enemies, mine, build, items, bag) {
  const known = enemies.filter(e => e.champ)
  if (!mine || !known.length) return { strong: null, team: [] }
  const all = situational(items, mine), used = new Set()
  const get = (label, why, boots) => {
    if (used.has(label)) return null
    const r = all.find(x => x.label === label), found = r ? r.ids : []
    // Botas de defesa entram quando há poucas opções, para nunca sobrar um caminho só.
    const ids = [...new Set([...found, ...(boots && found.length < 3 && items[boots] && !hasBoots(items, bag) ? [boots] : [])])].filter(i => !bag[i]).slice(0, 4)
    // Contra cura, a peça barata também é uma escolha válida. Com uma opção só, o grupo não aparece.
    if (ids.length < 2) for (const p of ids.concat(found).flatMap(i => items[i].from || [])) if (items[p] && /Feridas Dolorosas/i.test(items[p].desc) && !bag[p] && !ids.includes(p)) ids.push(p)
    if (ids.length < 2) return null
    used.add(label); return { why, ids }
  }
  const magic = e => e.champ.magic > e.champ.attack
  const top = known.filter(e => e.k >= 3 && e.k - e.d >= 2).sort((a, b) => power(b) - b.d - power(a) + a.d)[0]
  const strong = top ? { id: top.champ.id, name: top.champ.name, kda: [top.k, top.d, top.a], options: [
    top.champ.tags[0] === 'Tank' ? get('Contra tanques', 'Tem muita vida') : get(magic(top) ? 'Contra dano mágico' : 'Contra dano físico', magic(top) ? 'Dano mágico' : 'Dano físico', magic(top) ? 3111 : 3047),
    HEAL.includes(top.champ.key) ? get('Contra cura', 'Se cura muito') : null
  ].filter(Boolean) } : null
  const team = [], sum = known.reduce((t, e) => t + power(e), 0), ap = known.filter(magic).reduce((t, e) => t + power(e), 0) / sum
  // O que eles já compraram, pelo placar.
  const have = (n, f) => known.filter(e => (e.items || []).some(i => items[i.itemID] && items[i.itemID].total >= 900 && f(items[i.itemID]))).length >= n
  if (have(2, i => i.tags.includes(mine.magic > mine.attack ? 'SpellBlock' : 'Armor') && !i.tags.includes('Boots'))) team.push(get('Contra tanques', mine.magic > mine.attack ? 'Compraram resistência mágica' : 'Compraram armadura'))
  if (have(2, i => i.tags.includes('LifeSteal') || i.tags.includes('SpellVamp'))) team.push(get('Contra cura', 'Compraram roubo de vida'))
  if (have(2, i => i.tags.includes('CriticalStrike'))) team.push(get('Contra dano físico', 'Compraram crítico', 3047))
  if (known.length >= 3) {
    if (ap >= 0.6) team.push(get('Contra dano mágico', 'O time causa mais dano mágico', 3111))
    else if (ap <= 0.4) team.push(get('Contra dano físico', 'O time causa mais dano físico', 3047))
  }
  if (!hasBoots(items, bag) && known.length >= 3) {
    const own = build && build.boots ? build.boots.ids[0] : null, ids = [...new Set([own, ap > 0.5 ? 3111 : 3047, ap > 0.5 ? 3047 : 3111])].filter(i => items[i])
    if (ids.length > 1) team.push({ why: 'Botas: da build, contra físico ou mágico', ids })
  }
  return { strong, team: team.filter(Boolean).slice(0, 2) }
}

// Objetivos que o próprio jogo anunciou.
function objectives(data, me) {
  const ev = (data.events && data.events.Events) || [], names = p => [p.riotId, p.riotIdGameName, p.summonerName, String(p.riotId || '').split('#')[0]].filter(Boolean)
  const teamOf = n => (data.allPlayers.find(p => names(p).includes(n)) || {}).team
  const time = data.gameData.gameTime, zero = () => ({ towers: 0, dragons: [], barons: 0 }), us = zero(), them = zero(), side = t => (t === me.team ? us : them)
  let dragon = null, baron = null, last = null, buff = null, kill = null
  for (const e of ev) {
    const at = e.EventTime, team = teamOf(e.KillerName)
    if (e.EventName === 'TurretKilled') side(/_T(1|100|Order)_/i.test(e.TurretKilled) ? 'CHAOS' : 'ORDER').towers++
    if (e.EventName === 'DragonKill') {
      dragon = at; if (team) side(team).dragons.push(e.DragonType)
      if (time - at < 40) last = { type: e.DragonType, ours: team === me.team, count: team ? side(team).dragons.filter(x => x !== 'Elder').length : 0 }
      if (e.DragonType === 'Elder' && team === me.team) buff = { name: 'Ancião', until: at + 150, at }
    }
    if (e.EventName === 'BaronKill') { baron = at; if (team) side(team).barons++; if (team === me.team) buff = { name: 'Barão', until: at + 180, at } }
    if (e.EventName === 'ChampionKill') {
      const mine = names(me)
      if (buff && mine.includes(e.VictimName) && at > buff.at) buff = null
      if (mine.includes(e.KillerName) || (e.Assisters || []).some(a => mine.includes(a))) kill = at
    }
  }
  const soul = [us, them].some(s => s.dragons.filter(x => x !== 'Elder').length >= 4)
  const next = [dragon !== null && ['Dragão' + (soul ? ' Ancião' : ''), dragon + (soul ? 360 : 300)], baron !== null && ['Barão', baron + 360]].filter(Boolean).map(([name, at]) => ({ name, secs: Math.round(at - time) })).filter(x => x.secs > 0)
  // O terreno só mostra o elemento da alma depois que o jogo muda o mapa.
  const land = { Infernal: 'Fire', Ocean: 'Water', Mountain: 'Earth', Cloud: 'Air' }[(data.gameData.mapTerrain || '')] || data.gameData.mapTerrain, d = DRAGON[land]
  const named = s => ({ ...s, dragons: s.dragons.map(x => (DRAGON[x] || [x])[0]) })
  return { us: named(us), them: named(them), next, last, soul: d ? { name: d[0], effect: d[2] } : null, buff: buff && buff.until > time ? { name: buff.name, secs: Math.round(buff.until - time) } : null, kill: kill !== null && time - kill < 20 }
}

// Avisos que dependem só do próprio jogador.
function alerts({ gold, time, mode, blind, line }) {
  const out = []
  if (mode !== 'ranked') return out
  if (gold >= 1300) out.push(['Volta à base', `Você tem ${list(Math.floor(gold))} de ouro. Dá para voltar e comprar, de preferência com a onda empurrada.`])
  if (time >= 240 && blind >= 180) out.push(['Visão', `Sua visão não sobe há ${Math.floor(blind / 60)} min. Rio, arbustos e entrada da selva são bons lugares.`])
  if (line && time >= 180 && line.left >= 10) out.push(['Farm', `Faltam ${line.left} tropas para a sua meta. Ondas nas laterais ajudam a recuperar.`])
  return out
}
// O que acabou de acontecer vem antes das dicas gerais.
function moment({ me, time, mode, obj, objRemind }) {
  if (me.isDead) return ['Enquanto espera', 'Veja os itens dos inimigos no placar e decida a próxima compra.']
  if (!obj || mode !== 'ranked') return null
  const soon = objRemind !== false && obj.next.find(n => n.secs <= 60 && n.secs > 40)
  if (soon) return ['Objetivo', `${soon.name} volta em cerca de 1 minuto. Boa hora para visão, onda empurrada ou voltar à base.`]
  if (obj.last && DRAGON[obj.last.type]) { const d = DRAGON[obj.last.type]; return ['Objetivo', `Dragão ${d[0]} para ${obj.last.ours ? 'o seu time' : 'o inimigo'}: ${d[1]}.${obj.last.count === 3 ? ' Falta 1 para a alma.' : ''}`] }
  if (obj.kill) return ['Depois do abate', time < 840 ? 'Opções: empurrar a onda, bater na torre, colocar visão ou voltar à base.' : time < 1500 ? 'Opções: torre mais próxima, dragão, selva inimiga ou visão.' : 'Opções: barão, dragão, inibidor ou voltar à base com o ouro.']
  return null
}
const short = l => (l || []).filter(t => t.length <= 190)
function tip(ctx) {
  const { me, time, mode, level = 'normal', champ, foe, lead = 0 } = ctx, slot = Math.floor(time / EVERY), turn = Math.floor(slot / 5)
  const base = mode === 'aram' ? T.aram : mode !== 'ranked' ? null : time < 840 ? T[pos(me.position)] : time < 1500 ? T.mid : T.late
  if (!base) return null
  const now = moment(ctx), at = l => l[turn % l.length]
  const warn = alerts(ctx), state = mode !== 'ranked' || time < 300 ? [] : lead >= 3 ? T.ahead : lead <= -3 ? T.behind : []
  const mine = champ ? (short(champ.tips).length ? short(champ.tips) : [T.tag[champ.tag]].filter(Boolean)).map(t => [champ.name, t]) : []
  const versus = foe && mode === 'ranked' ? (short(foe.against).length ? short(foe.against) : [T.tagFoe[foe.tag]].filter(Boolean)).map(t => ['Contra ' + foe.name, t]) : []
  const turns = [warn, level === 'pro' ? versus : base, mine, state.length ? state : warn, versus]
  let l = turns[slot % 5]
  // Experiente vê só avisos, campeão e adversário; sem nada disso, o painel fica sem dica.
  if (!l.length) l = level === 'pro' ? [warn, versus, mine].find(x => x.length) || [] : base
  const pick = now || (l.length ? (l === base ? base[slot % base.length] : l === warn ? warn[(turn * 2 + (slot % 5 === 3)) % warn.length] : at(l)) : null)
  if (!pick) return null
  const [kind, text, why, wave] = pick
  return { kind, text, why: level === 'new' && why ? why : null, wave: wave || null, tag: kind === (champ || {}).name ? 'champ' : versus.length && kind.startsWith('Contra ') ? 'foe' : kind }
}

module.exports = { farm, goalsFor, pace, tenMinutes, visionGoal, bagOf, nextItem, closest, against, objectives, alerts, moment, tip }
