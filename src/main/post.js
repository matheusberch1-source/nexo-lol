// Leitura de uma partida terminada e do progresso ao longo do tempo. Só regras puras.
const avg = (l, f) => (l.length ? l.reduce((s, x) => s + f(x), 0) / l.length : null)
const cap = v => Math.max(0, Math.min(10, v))

function positionOf(p) {
  const t = p.timeline || {}, lane = String(t.lane || '').toUpperCase(), role = String(t.role || '').toUpperCase()
  if (lane === 'JUNGLE') return 'jungle'
  if (lane === 'TOP') return 'top'
  if (lane === 'MID' || lane === 'MIDDLE') return 'mid'
  if (lane === 'BOTTOM' || lane === 'BOT') return role.includes('SUPPORT') ? 'support' : 'adc'
  return null
}
const csOf = s => (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0)

const TIPS = {
  Farm: 'Tente não perder tropas nos primeiros 10 minutos e volte à rota entre as lutas.',
  Mortes: 'Antes de avançar, veja no mapa quantos inimigos estão sumidos.',
  Visão: 'Compre uma sentinela de controle sempre que voltar à base.',
  'Participação nos abates': 'Acompanhe mais o time quando houver luta por objetivo.',
  'Dano no time': 'Procure causar dano durante a luta inteira, mesmo que seja no alvo mais próximo.'
}

function score(me, team, min, pos, goal) {
  const s = me.stats, sum = f => team.reduce((t, p) => t + (f(p.stats) || 0), 0), n1 = v => v.toFixed(1).replace('.', ',')
  const kills = sum(x => x.kills), dmg = sum(x => x.totalDamageDealtToChampions), kp = kills ? (s.kills + s.assists) / kills : null
  const parts = []
  const add = (label, value, note, w) => parts.push({ label, value: cap(value), note, w })
  add('Mortes', 10 - (s.deaths / min) * 30, `${s.deaths} em ${Math.round(min)} minutos`, 2)
  if (kp !== null) add('Participação nos abates', kp / 0.065, `${Math.round(kp * 100)}% dos abates do time`, 2)
  if (pos !== 'support') {
    if (pos !== null) add('Farm', (csOf(s) / min / goal) * 8.5, `${n1(csOf(s) / min)} por minuto, meta ${n1(goal)}`, 2)
    if (dmg) add('Dano no time', (s.totalDamageDealtToChampions / dmg) * team.length * 6.5, `${Math.round((s.totalDamageDealtToChampions / dmg) * 100)}% do dano do time`, 2)
  }
  if (pos !== null) add('Visão', ((s.visionScore || 0) / min / (pos === 'support' ? 2 : pos === 'jungle' ? 1 : 0.8)) * 8, `${n1((s.visionScore || 0) / min)} por minuto`, 1)
  const total = parts.reduce((t, p) => t + p.value * p.w, 0) / parts.reduce((t, p) => t + p.w, 0)
  const improve = parts.filter(p => p.value < 8).sort((a, b) => a.value - b.value).slice(0, 3).map(p => ({ title: p.label, note: p.note, tip: TIPS[p.label] }))
  return { total: Math.round(total * 10) / 10, parts: parts.map(({ w, ...p }) => ({ ...p, value: Math.round(p.value * 10) / 10 })), improve }
}

function matchView(game, timeline, who, history, buys, goal, rift) {
  const idt = (game.participantIdentities || []).find(i => i.player && ((who.puuid && i.player.puuid === who.puuid) || (who.summonerId && i.player.summonerId === who.summonerId)))
  const me = idt && game.participants.find(p => p.participantId === idt.participantId)
  if (!me) return null
  const min = Math.max(1, game.gameDuration / 60), pos = rift ? positionOf(me) : null, s = me.stats
  const team = game.participants.filter(p => p.teamId === me.teamId)
  const rivals = pos ? game.participants.filter(p => p.teamId !== me.teamId && positionOf(p) === pos) : []
  const rival = rivals.length === 1 ? rivals[0] : null
  const frames = (timeline && timeline.frames) || [], mine = new Set(team.map(p => p.participantId))
  const gold = frames.map(f => {
    const v = Object.values(f.participantFrames || {})
    return { m: Math.round(f.timestamp / 6e4), diff: v.reduce((t, x) => t + (mine.has(x.participantId) ? x.totalGold : -x.totalGold), 0) }
  })
  const events = frames.flatMap(f => f.events || [])
  const champ = id => (game.participants.find(p => p.participantId === id) || {}).championId || null
  const deaths = events.filter(e => e.type === 'CHAMPION_KILL' && e.victimId === me.participantId && e.position)
    .map(e => ({ x: e.position.x / 14870, y: 1 - e.position.y / 14870, m: Math.floor(e.timestamp / 6e4), by: champ(e.killerId) }))
  const bought = events.filter(e => e.type === 'ITEM_PURCHASED' && e.participantId === me.participantId).map(e => ({ m: Math.floor(e.timestamp / 6e4), id: e.itemId }))
  const past = history.filter(m => m.rift === rift && !m.remake && m.id !== game.gameId).slice(0, 20)
  const row = p => ({ championId: p.championId, k: p.stats.kills, d: p.stats.deaths, a: p.stats.assists, cs: csOf(p.stats), gold: p.stats.goldEarned || 0, dmg: p.stats.totalDamageDealtToChampions || 0, taken: p.stats.totalDamageTaken || 0, heal: p.stats.totalHeal || 0, me: p === me })
  const early = deaths.filter(d => d.m < 10).length
  const sc = score(me, team, min, pos, goal)
  if (early >= 2 && sc.improve.length < 3) sc.improve.push({ title: 'Começo da partida', note: `${early} mortes antes dos 10 minutos`, tip: 'Jogue mais perto da sua torre até ter visão do rio.' })
  return {
    id: game.gameId, when: game.gameCreation, min, win: !!s.win, remake: game.gameDuration < 300, rift, position: pos, vision: s.visionScore || 0, ...row(me),
    score: sc, gold: gold.length > 2 ? gold : [], deaths: rift ? deaths : [], hasTimeline: frames.length > 0,
    usual: past.length >= 3 ? [['Farm por minuto', csOf(s) / min, avg(past, m => m.csMin), 1], ['Mortes', s.deaths, avg(past, m => m.d), -1], ['Visão por minuto', (s.visionScore || 0) / min, avg(past, m => m.visionMin), 1], ['Abates e assistências', s.kills + s.assists, avg(past, m => m.k + m.a), 1]].map(([label, now, usual, good]) => ({ label, now, usual, better: (now - usual) * good >= 0 })) : [],
    lane: rival ? { me: row(me), rival: row(rival) } : null, team: team.map(row), foes: game.participants.filter(p => p.teamId !== me.teamId).map(row),
    buys: bought.length ? bought : buys || []
  }
}

const TIER = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND']
const DIV = { IV: 0, III: 1, II: 2, I: 3 }
const ladder = r => (TIER.includes(r.tier) ? TIER.indexOf(r.tier) * 400 + (DIV[r.division] || 0) * 100 + r.lp : 2800 + r.lp)
function trackElo(list, r, now) {
  const last = list[list.length - 1], v = ladder(r)
  return last && last.v === v ? list : [...list, { t: now, v, tier: r.tier, division: r.division, lp: r.lp }].slice(-1000)
}

function progress(matches, rank) {
  const l = matches.filter(m => !m.remake), group = key => {
    const by = new Map()
    for (const m of l) { const k = key(m); if (k) by.set(k, [...(by.get(k) || []), m]) }
    return [...by].map(([k, g]) => ({ key: k, games: g.length, wins: g.filter(m => m.win).length, kda: g.reduce((t, m) => t + m.k + m.a, 0) / Math.max(1, g.reduce((t, m) => t + m.d, 0)), csMin: avg(g, m => m.csMin) }))
  }
  let now = 0; for (const m of l) { if (m.win !== l[0].win) break; now++ }
  let best = 0, run = 0; for (const m of l) { run = m.win ? run + 1 : 0; best = Math.max(best, run) }
  const top = (label, f, only = () => true) => { const g = l.filter(only).filter(m => Number.isFinite(f(m))); if (!g.length) return null; const m = g.reduce((a, b) => (f(b) > f(a) ? b : a)); return f(m) > 0 ? { label, value: f(m), championId: m.championId, id: m.id } : null }
  return {
    champions: group(m => m.championId).sort((a, b) => b.games - a.games || b.wins - a.wins).slice(0, 10),
    positions: group(m => m.pos).sort((a, b) => b.games - a.games),
    streak: l.length ? { win: l[0].win, now, best } : null,
    records: [top('Mais abates', m => m.k), top('Mais assistências', m => m.a), top('Melhor farm por minuto', m => m.csMin, m => m.min >= 15), top('Mais dano em campeões', m => m.dmg), top('Maior visão', m => m.vision)].filter(Boolean),
    next: rank ? (TIER.includes(rank.tier) ? Math.max(0, 100 - rank.lp) : null) : null
  }
}

module.exports = { positionOf, score, matchView, ladder, trackElo, progress }
