// Regras puras do app: sem rede e sem Electron, para poderem ser testadas.
const { positionOf } = require('./post')
const TAG = 'Nexo'
const POS = { top: 'top', jungle: 'jungle', middle: 'mid', mid: 'mid', bottom: 'adc', adc: 'adc', utility: 'support', support: 'support' }
const toPosition = p => POS[String(p || '').toLowerCase()] || null

function parseLockfile(text) {
  const p = String(text).trim().split(':')
  if (p.length < 5 || !Number(p[2]) || !p[3]) return null
  return { pid: Number(p[1]), port: Number(p[2]), password: p[3] }
}

function installPathFromYaml(text) {
  const m = String(text).match(/product_install_full_path:\s*"?([^"\r\n]+)"?/)
  return m ? m[1].trim() : null
}

const modeOf = gameMode => {
  const m = String(gameMode || '').toUpperCase()
  if (m === 'ARAM' || m === 'KIWI') return 'aram'
  if (m === 'URF' || m === 'ARURF') return 'urf'
  if (m === 'CLASSIC' || m === 'PRACTICETOOL' || m === 'SWIFTPLAY') return 'ranked'
  return null
}

function selectionOf(session) {
  if (!session || !Array.isArray(session.myTeam)) return null
  const me = session.myTeam.find(p => p.cellId === session.localPlayerCellId)
  if (!me) return null
  const enemies = (session.theirTeam || []).map(p => p.championId).filter(id => id > 0)
  const pick = p => p.championId || p.championPickIntent || 0
  const bans = session.bans ? [...(session.bans.myTeamBans || []), ...(session.bans.theirTeamBans || [])].filter(id => id > 0) : []
  const allies = session.myTeam.filter(p => p !== me && pick(p) > 0).map(p => ({ id: pick(p), position: toPosition(p.assignedPosition) }))
  const theirs = (session.theirTeam || []).filter(p => p.championId > 0).map(p => ({ id: p.championId, position: toPosition(p.assignedPosition) }))
  return {
    allies, bans, theirs,
    championId: me.championId || me.championPickIntent || 0,
    locked: me.championId > 0,
    position: toPosition(me.assignedPosition),
    enemies
  }
}

// Sua ação de escolha na seleção: de quem é a vez, sem decidir nada pelo jogador.
function pickAction(session) {
  const all = ((session && session.actions) || []).flat().filter(a => a && a.actorCellId === session.localPlayerCellId && !a.completed), a = all.find(x => x.type === 'pick')
  return a ? { id: a.id, now: !!a.isInProgress, banning: all.some(x => x.type === 'ban' && x.isInProgress) } : null
}
function banAction(session) {
  const a = ((session && session.actions) || []).flat().find(x => x && x.actorCellId === session.localPlayerCellId && x.type === 'ban' && !x.completed)
  return a ? { id: a.id, now: !!a.isInProgress, championId: a.championId || 0 } : null
}
// Feitiços, skin e banco do ARAM, como estão na seleção.
function gearOf(session) {
  const me = ((session && session.myTeam) || []).find(p => p.cellId === session.localPlayerCellId)
  if (!me) return null
  const bench = (session.benchChampions || []).map(b => b && b.championId).concat(session.benchChampionIds || []).filter(id => id > 0)
  return { spells: [me.spell1Id || 0, me.spell2Id || 0], skin: me.selectedSkinId || 0, canSkin: session.allowSkinSelection !== false, bench: session.benchEnabled ? [...new Set(bench)] : null }
}
// Só as skins que o LoL deixa usar com o campeão. kids: variações de cor da mesma skin.
const wardrobe = (list, championId) => (Array.isArray(list) ? list : []).filter(s => s && s.championId === championId && !s.disabled && (s.unlocked || s.isBase || (s.ownership && s.ownership.owned))).map(s => ({ id: s.id, num: s.id % 1000, name: s.isBase ? 'Clássico' : s.name, kids: (s.childSkins || []).map(k => k.id) }))
// Coleção, promoções e desejos, a partir do inventário e da loja do jogador.
function collection(list, prices, mastery, wish) {
  const points = Object.fromEntries((mastery || []).map(m => [m.championId, m.championPoints || 0])), by = (a, b) => (points[b.championId] || 0) - (points[a.championId] || 0) || a.id - b.id
  const all = (list || []).filter(s => s && s.id && !s.isBase && s.id % 1000).map(s => ({ id: s.id, championId: s.championId, name: s.name, owned: !!(s.ownership && s.ownership.owned), price: prices ? prices[s.id] || null : undefined }))
  return { owned: all.filter(s => s.owned).sort(by), sales: all.filter(s => !s.owned && s.price && s.price.was).sort(by), wish: all.filter(s => (wish || []).includes(s.id)), total: all.length, store: !!prices }
}
// Junta as duas listas do LoL: todas as skins e o que consta no inventário. null: o LoL ainda não carregou.
function skinList(all, bag, before) {
  const list = (Array.isArray(all) ? all : []).filter(s => s && s.id && s.championId)
  if (!list.length) return null
  const mine = new Set((Array.isArray(bag) ? bag : []).filter(i => i && i.owned !== false && !i.f2p && !i.rental).map(i => i.itemId))
  const out = list.map(s => ({ id: s.id, championId: s.championId, name: s.name, isBase: !!s.isBase, ownership: { owned: !!(s.ownership && s.ownership.owned) || mine.has(s.id) } })), had = l => l.some(s => !s.isBase && s.ownership.owned)
  return before && had(before) && !had(out) ? null : out
}
// Preços guardados: promoção que já acabou volta ao preço cheio.
function savedPrices(prices, at, now) {
  if (!prices) return null
  return Object.fromEntries(Object.entries(prices).map(([id, p]) => { const end = p && Date.parse(p.until); return [id, p && p.was && (Number.isFinite(end) ? end < now : now - at > 864e5) ? { rp: p.was, was: null } : p] }))
}
// Campeões mais perto do próximo nível de maestria.
function nearMastery(list) {
  return (list || []).filter(m => m && m.championId && m.championLevel && Number.isFinite(m.championPointsUntilNextLevel)).map(m => {
    const left = Math.max(0, m.championPointsUntilNextLevel), since = Math.max(0, m.championPointsSinceLastLevel || 0)
    return { championId: m.championId, level: m.championLevel, points: m.championPoints || 0, left, marks: Math.max(0, (m.markRequiredForNextLevel || 0) - (m.tokensEarned || 0)), done: left ? since / (since + left) : 1 }
  }).sort((a, b) => b.done - a.done || a.marks - b.marks || a.left - b.left).slice(0, 12)
}
// Preço em RP de cada skin, pela loja do próprio jogador. null: fora da loja.
function skinPrices(items) {
  const out = {}
  for (const i of items || []) {
    if (!i || !i.itemId) continue
    const rp = l => { const p = (l || []).find(x => x && x.currency === 'RP' && x.cost > 0); return p || null }, base = rp(i.prices), full = base && base.cost, now = Date.now(), live = s => s && !(Date.parse(s.startDate) > now) && !(Date.parse(s.endDate) < now)
    // A promoção pode vir junto do item ou do próprio preço.
    const off = live(i.sale) && rp(i.sale.prices), own = !off && base && live(base.sale) && base.sale.cost > 0, cut = off ? off.cost : own ? base.sale.cost : null
    out[i.itemId] = i.active === false || full === null ? null : cut && cut < full ? { rp: cut, was: full, until: (off ? i.sale : base.sale).endDate || null } : { rp: full, was: null }
  }
  return out
}
function skinShelf(championId, skins, prices) {
  return Object.fromEntries((skins || []).filter(s => Math.floor(s.id / 1000) === championId).map(s => [s.id % 1000, { owned: !!(s.ownership && s.ownership.owned), price: prices ? prices[s.id] || null : undefined }]))
}

const pct = (a, b) => (b ? a / b : 0)
const best = list => [...(list || [])].sort((a, b) => b.play - a.play)[0] || null

function normalizeBuild(raw, meta) {
  const runes = [...(raw.runes || [])].sort((a, b) => b.play - a.play).slice(0, 5).map(r => ({
    primary: r.primary_page_id, sub: r.secondary_page_id,
    perks: [...r.primary_rune_ids, ...r.secondary_rune_ids, ...r.stat_mod_ids],
    win: pct(r.win, r.play), play: r.play
  }))
  const items = e => e && { ids: e.ids, win: pct(e.win, e.play), play: e.play }
  const top = (l, n) => [...(l || [])].sort((a, b) => b.play - a.play).slice(0, n).map(items)
  const counters = (raw.counters || []).filter(c => c.play > 0).map(c => ({ id: c.champion_id, win: pct(c.win, c.play), play: c.play }))
  const s = raw.summary || {}
  return {
    source: 'OP.GG', patch: meta && meta.version,
    stats: s.average_stats ? { win: s.average_stats.win_rate, pick: s.average_stats.pick_rate, ban: s.average_stats.ban_rate, tier: s.average_stats.tier } : null,
    runes,
    spells: (best(raw.summoner_spells) || {}).ids || [],
    starter: items(best(raw.starter_items)),
    boots: items(best(raw.boots)),
    core: top(raw.core_items, 5),
    last: top(raw.last_items, 6),
    skillMax: (best(raw.skill_masteries) || {}).ids || [],
    lengths: (raw.game_lengths || []).filter(g => g.rate != null).map(g => ({ min: g.game_length, win: g.rate > 1 ? g.rate / 100 : g.rate })),
    skills: (best(raw.skills) || {}).order || [],
    counters: counters.sort((a, b) => a.win - b.win)
  }
}

function mainPosition(overview) {
  const list = (overview && overview.positions) || []
  const p = [...list].sort((a, b) => b.stats.role_rate - a.stats.role_rate)[0]
  return p ? p.name.toLowerCase() : 'mid'
}

const runePage = (name, r) => ({ name: `${TAG}: ${name}`, primaryStyleId: r.primary, subStyleId: r.sub, selectedPerkIds: r.perks, current: true })
const isOurs = title => String(title || '').startsWith(`${TAG}: `)

function itemSet(name, championId, mode, b) {
  const block = (type, ids) => ids && ids.length ? { type, hideIfSummonerSpell: '', showIfSummonerSpell: '', items: ids.map(id => ({ id: String(id), count: 1 })) } : null
  const maps = mode === 'aram' ? [12] : [11]
  const blocks = [
    block('Começo', b.starter && b.starter.ids),
    ...b.core.map((c, i) => block(i ? `Outra opção (${Math.round(c.win * 100)}% de vitória)` : 'Itens principais', c.ids)),
    block('Botas', b.boots && b.boots.ids),
    block('Final de jogo', [...new Set(b.last.flatMap(x => x.ids))])
  ].filter(Boolean)
  return {
    title: `${TAG}: ${name}`, uid: `nexo-${championId}`, type: 'custom', mode: 'any', map: 'any',
    associatedChampions: [championId], associatedMaps: maps, blocks,
    preferredItemSlots: [], sortrank: 0, startedFrom: 'blank'
  }
}
const mergeSets = (current, ours) => [ours, ...(current || []).filter(s => !isOurs(s.title))]

const FLASH = 4
function orderSpells(ids, flashKey) {
  if (!ids || ids.length !== 2) return null
  const [a, b] = ids
  if (a !== FLASH && b !== FLASH) return [a, b]
  const other = a === FLASH ? b : a
  return flashKey === 'D' ? [FLASH, other] : [other, FLASH]
}

// Só dados do próprio jogador, já visíveis na tela dele. A build no painel é fixa e com opções:
// as regras da Riot não permitem apps que ditam decisões durante a partida.
// Metas de farm por fase: até 10 minutos, de 10 a 20 e depois de 20.
const goalAt = (s, mins) => (mins < 10 ? s.csEarly : mins < 20 ? s.csGoal : s.csLate)
function mergeHistory(old, fresh) {
  const by = new Map((old || []).map(m => [m.id, m]))
  for (const m of fresh) by.set(m.id, { ...by.get(m.id), ...m })
  return [...by.values()].sort((a, b) => b.when - a.when).slice(0, 3000)
}

function liveView(data, goals) {
  const ap = data.activePlayer
  if (!ap || !Array.isArray(data.allPlayers)) return null
  const id = p => p.riotId || p.summonerName
  const me = data.allPlayers.find(p => id(p) && id(p) === id(ap))
  if (!me) return null
  const mins = data.gameData.gameTime / 60
  const { kills, deaths, assists, creepScore } = me.scores
  return { time: data.gameData.gameTime, champion: me.championName, kda: [kills, deaths, assists], csMin: mins >= 1 ? creepScore / mins : null, csGoal: goalAt(goals, mins), support: toPosition(me.position) === 'support' }
}

const RIFT = [400, 420, 430, 440, 480, 490, 700]
function matchSummary(g) {
  const p = g.participants && g.participants[0]
  if (!p) return null
  const s = p.stats
  const min = g.gameDuration / 60
  const cs = (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0)
  return {
    id: g.gameId, when: g.gameCreation, championId: p.championId, queueId: g.queueId, rift: RIFT.includes(g.queueId), win: !!s.win,
    remake: g.gameDuration < 300, k: s.kills, d: s.deaths, a: s.assists, cs, csMin: min ? cs / min : 0,
    vision: s.visionScore || 0, visionMin: min ? (s.visionScore || 0) / min : 0, min,
    items: [0, 1, 2, 3, 4, 5].map(i => s[`item${i}`]).filter(Boolean),
    support: /SUPPORT/.test((p.timeline || {}).role || ''), pos: RIFT.includes(g.queueId) ? positionOf(p) : null, dmg: s.totalDamageDealtToChampions || 0
  }
}

function coach(matches, csGoal) {
  const m = matches.filter(x => x.rift && !x.remake).slice(0, 10)
  if (m.length < 3) return []
  const avg = (l, f) => l.reduce((s, x) => s + f(x), 0) / l.length
  const n = v => v.toFixed(1).replace('.', ',')
  const tips = []
  const lane = m.filter(x => !x.support)
  if (lane.length >= 3) {
    const cs = avg(lane, x => x.csMin)
    tips.push({ ok: cs >= csGoal, title: 'Farm', text: `Média de ${n(cs)} por minuto. Sua meta é ${n(csGoal)}.` })
  }
  const d = avg(m, x => x.d)
  tips.push({ ok: d <= 6, title: 'Mortes', text: `Média de ${n(d)} por partida. ${d <= 6 ? 'Continue assim.' : 'Tente ficar em 6 ou menos.'}` })
  const v = avg(m, x => x.visionMin)
  tips.push({ ok: v >= 0.8, title: 'Visão', text: `Média de ${n(v)} por minuto. ${v >= 0.8 ? 'Bom controle do mapa.' : 'Compre mais sentinelas de controle.'}` })
  return tips
}

module.exports = { pickAction, banAction, gearOf, wardrobe, collection, skinList, savedPrices, nearMastery, skinPrices, skinShelf, TAG, RIFT, toPosition, parseLockfile, installPathFromYaml, modeOf, selectionOf, normalizeBuild, mainPosition, runePage, isOurs, itemSet, mergeSets, orderSpells, liveView, mergeHistory, matchSummary, coach, goalAt }
