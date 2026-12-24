// Dados: Data Dragon, da Riot, para nomes e imagens. OP.GG para as estatísticas, lidas pelo navegador de quem visita.
const DD = 'https://ddragon.leagueoflegends.com', OP = 'https://lol-api-champion.op.gg/api/global/champions'
const memo = new Map()
async function web(url, ms = 25000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) })
  if (!r.ok) throw new Error('HTTP ' + r.status)
  return r.json()
}
// Uma busca por endereço enquanto a página está aberta. Se falhar, a próxima tentativa busca de novo.
function once(url, ms) { if (!memo.has(url)) memo.set(url, web(url, ms).catch(e => { memo.delete(url); throw e })); return memo.get(url) }
const plain = t => String(t || '').replace(/<br\s*\/?>|<\/li>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
let C = null
async function loadCatalog() {
  if (C) return C
  const versions = await once(DD + '/api/versions.json'), version = versions[0], base = `${DD}/cdn/${version}`
  const [ch, it, ru, sp] = await Promise.all(['champion', 'item', 'runesReforged', 'summoner'].map(n => once(`${base}/data/pt_BR/${n}.json`)))
  const champions = {}, items = {}, runes = {}, spells = {}, names = new Set()
  for (const c of Object.values(ch.data)) champions[c.key] = { id: Number(c.key), key: c.id, name: c.name, title: c.title, tags: c.tags || [], difficulty: (c.info || {}).difficulty || 0, img: `${base}/img/champion/${c.image.full}` }
  for (const [id, i] of Object.entries(it.data)) {
    // O mesmo item existe com vários números, um por modo. A lista mostra só o do Summoner's Rift.
    const shop = Number(id) < 10000 && !!(i.maps && i.maps['11']) && i.gold.purchasable !== false && i.inStore !== false && !i.requiredChampion && !i.requiredAlly && i.gold.total > 0 && !names.has(i.name)
    if (shop) names.add(i.name)
    items[id] = { id: Number(id), name: plain(i.name), total: i.gold.total, tags: i.tags || [], from: (i.from || []).map(Number), into: (i.into || []).map(Number), desc: plain(i.description), shop, img: `${base}/img/item/${i.image.full}` }
  }
  const trees = ru.map(s => ({ id: s.id, slots: s.slots.map(x => x.runes.map(r => r.id)) }))
  for (const s of ru) { runes[s.id] = { id: s.id, name: s.name, img: `${DD}/cdn/img/${s.icon}` }; for (const slot of s.slots) for (const r of slot.runes) runes[r.id] = { id: r.id, tree: s.id, name: r.name, desc: plain(r.longDesc), img: `${DD}/cdn/img/${r.icon}` } }
  for (const s of Object.values(sp.data)) spells[s.key] = { name: s.name, desc: plain(s.description), img: `${base}/img/spell/${s.image.full}` }
  return C = { version, versions, base, champions, items, runes, spells, trees }
}
const splash = (key, n = 0) => `${DD}/cdn/img/champion/splash/${key}_${n}.jpg`, card = (key, n = 0) => `${DD}/cdn/img/champion/loading/${key}_${n}.jpg`
async function champion(id) {
  const c = C.champions[id], d = (await once(`${C.base}/data/pt_BR/champion/${c.key}.json`)).data[c.key]
  return {
    skins: (d.skins || []).filter(s => !s.parentSkin).map(s => ({ num: s.num, name: s.num ? s.name : 'Clássico' })), tips: (d.allytips || []).map(plain), against: (d.enemytips || []).map(plain), lore: plain(d.lore),
    passive: { name: d.passive.name, desc: plain(d.passive.description), img: `${C.base}/img/passive/${d.passive.image.full}` },
    spells: d.spells.map((s, i) => ({ key: 'QWER'[i], name: s.name, desc: plain(s.description), cooldown: s.cooldownBurn, cost: s.costBurn, range: s.rangeBurn, img: `${C.base}/img/spell/${s.image.full}` }))
  }
}
const list = async (mode, tier, version) => (await once(`${OP}/${mode}?tier=${mode === 'ranked' ? tier : 'all'}${version ? '&version=' + encodeURIComponent(version) : ''}`)).data
const rate = (a, b) => (b ? a / b : 0), byPlay = l => [...(l || [])].sort((a, b) => b.play - a.play)
const mainPos = c => { const p = [...(c && c.positions || [])].sort((a, b) => b.stats.role_rate - a.stats.role_rate)[0]; return p ? p.name.toLowerCase() : null }
// Linhas de "melhores": uma por campeão na rota (ou no ARAM), já em ordem.
async function ranking(mode, pos, tier) {
  return (await list(mode, tier)).map(c => {
    const p = mode === 'ranked' ? (c.positions || []).find(x => x.name.toLowerCase() === pos) : null, s = mode === 'ranked' ? p && p.stats : c.average_stats
    return s && s.tier_data && C.champions[c.id] ? { id: c.id, tier: s.tier_data.tier, rank: s.tier_data.rank, was: s.tier_data.rank_prev_patch, win: s.win_rate, pick: s.pick_rate, ban: s.ban_rate } : null
  }).filter(Boolean).sort((a, b) => a.rank - b.rank)
}
async function build(id, pos, mode, tier) {
  const r = await once(`${OP}/${mode}/${id}/${mode === 'ranked' ? pos : 'none'}?tier=${mode === 'ranked' ? tier : 'all'}`), d = r.data
  if (!d) throw new Error('Sem dados')
  const s = (d.summary || {}).average_stats || null, set = e => e && { ids: e.ids, win: rate(e.win, e.play), play: e.play }, top = (l, n) => byPlay(l).slice(0, n).map(set)
  return {
    patch: r.meta && r.meta.version, stats: s && { win: s.win_rate, pick: s.pick_rate, ban: s.ban_rate, tier: s.tier ?? (s.tier_data || {}).tier, play: s.play },
    runes: byPlay(d.runes).slice(0, 4).map(x => ({ primary: x.primary_page_id, sub: x.secondary_page_id, perks: [...x.primary_rune_ids, ...x.secondary_rune_ids, ...x.stat_mod_ids], win: rate(x.win, x.play), play: x.play })),
    spells: top(d.summoner_spells, 2), starter: top(d.starter_items, 1)[0], boots: top(d.boots, 2), core: top(d.core_items, 4), last: [...new Set(byPlay(d.last_items).flatMap(x => x.ids))].slice(0, 8),
    max: (byPlay(d.skill_masteries)[0] || {}).ids || [], order: (byPlay(d.skills)[0] || {}).order || [],
    lengths: (d.game_lengths || []).filter(g => g.rate != null).map(g => ({ min: g.game_length, win: g.rate > 1 ? g.rate / 100 : g.rate })),
    counters: (d.counters || []).filter(c => c.play >= 50 && C.champions[c.champion_id]).map(c => ({ id: c.champion_id, win: rate(c.win, c.play), play: c.play })).sort((a, b) => a.win - b.win)
  }
}
