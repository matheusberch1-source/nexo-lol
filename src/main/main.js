const { app, BrowserWindow, ipcMain, globalShortcut, screen, dialog, Tray, Menu, nativeImage, shell, clipboard, ClipboardItem, Notification } = require('electron')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const L = require('./logic')
const P = require('./select')
const ICON = require('./icon')
const G = require('./post')
const X = require('./patch')
const E = require('./extra')
const K = require('./coach')
const N = require('./count')
const { Client, Catalog, Stats, live, liveGold, liveStats, liveEvents, serverStatus } = require('./sources')
const U = require('../updater')

const UPDATE_URL = (!app.isPackaged && process.env.NEXO_UPDATE) || 'https://raw.githubusercontent.com/matheusberch1-source/nexo-lol/main/update/nexo.json'

const SITE = 'https://matheusberch1-source.github.io/nexo-lol/'

const bool = v => typeof v === 'boolean', oneOf = (...l) => v => l.includes(v), range = (a, b) => v => typeof v === 'number' && v >= a && v <= b
const isKey = v => typeof v === 'string' && /^((Ctrl|Alt|Shift)\+){1,3}([A-Z0-9]|F([1-9]|1[0-2]))$|^F([1-9]|1[0-2])$/.test(v)
// Blocos do painel e em quais estilos cada um aparece.
const BLOCKS = ['me', 'farm', 'tip', 'strong', 'gold', 'items', 'objectives', 'skills', 'map', 'chart']
const isOrder = v => Array.isArray(v) && v.length === BLOCKS.length && BLOCKS.every(b => v.includes(b))
const isSpot = v => v === null || (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite))
const isSkins = v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).length <= 400 && Object.entries(v).every(([k, n]) => /^\d+$/.test(k) && Number.isInteger(n) && n >= 0 && n < 1000)
const isIds = max => v => Array.isArray(v) && v.length <= max && v.every(Number.isInteger)
const ROLES = ['top', 'jungle', 'mid', 'adc', 'support']
const isTop = v => !!v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([k, l]) => ROLES.includes(k) && isIds(3)(l))
const SETTINGS = {
  farmAt: ['hud', oneOf('hud', 'panel')], farmSpot: [null, isSpot], slim: [false, bool], keySlim: ['Ctrl+Shift+V', isKey], top3: [{}, isTop], wish: [[], isIds(300)], foundAlert: [true, bool], wishAlert: [true, bool],
  layout: ['row', oneOf('row', 'column')], oneClick: [false, bool],
  style: ['cards', oneOf('min', 'cards', 'full')], tipsAt: ['panel', oneOf('panel', 'split', 'strip')], tipSpot: [null, isSpot], smart: [false, bool], bigDead: [true, bool], order: [BLOCKS, isOrder], byRole: [true, bool], autoScale: [true, bool],
  tipLevel: ['normal', oneOf('new', 'normal', 'pro')], autoGoal: [true, bool], farmLook: ['ring', oneOf('ring', 'bar')], objRemind: [true, bool], follow: [true, bool], showGold: [true, bool], showObjectives: [true, bool], showMap: [true, bool], showChart: [true, bool], skins: [{}, isSkins], drift: [true, bool],
  autoImport: [false, bool], flashKey: ['F', oneOf('D', 'F')], playerRanks: [false, bool], favs: [[], v => Array.isArray(v) && v.length <= 200 && v.every(Number.isInteger)],
  tier: ['emerald_plus', oneOf('all', 'gold_plus', 'platinum_plus', 'emerald_plus', 'diamond_plus', 'master_plus')],
  csEarly: [6, range(3, 12)], csGoal: [7, range(3, 12)], csLate: [7, range(3, 12)],
  overlay: [true, bool], corner: ['left', oneOf('left', 'right')], display: ['', v => typeof v === 'string'], spot: [null, isSpot],
  scale: [1, range(0.7, 1.6)], opacity: [0.84, range(0.2, 1)], showItems: [true, bool], showExtra: [true, bool], showSkills: [true, bool], showNumbers: [true, bool], hold: [false, bool],
  keyHide: ['Ctrl+Shift+X', isKey], keyCycle: ['Ctrl+Shift+C', isKey], keyHold: ['Ctrl+Shift+Z', isKey],
  theme: ['dark', oneOf('dark', 'light')], accent: ['verde', oneOf('verde', 'dourado', 'roxo', 'vermelho', 'azul')], font: [1, range(1, 1.5)], anim: [true, bool], art: [true, bool],
  tray: [true, bool], startup: [false, bool], popup: [true, bool], recap: [true, bool], region: ['global', oneOf('global', 'br', 'na', 'euw', 'kr', 'lan', 'las', 'jp', 'vn')], light: [false, bool], showTips: [true, bool], showStrong: [true, bool], remind: ['calm', oneOf('off', 'calm', 'normal')], remindSound: [false, bool], champTheme: [false, bool], welcomed: [false, bool]
}
const KEYS = ['keyHide', 'keyCycle', 'keyHold', 'keySlim']
const DEFAULTS = { ...Object.fromEntries(Object.entries(SETTINGS).map(([k, v]) => [k, v[0]])), folder: '' }
const settingsFile = () => path.join(app.getPath('userData'), 'config.json')
let settings = { ...DEFAULTS }
// Grava em um arquivo novo e só depois troca: desligar o PC no meio não apaga o que já estava guardado.
function writeSafe(file, text) {
  fs.writeFileSync(file + '.novo', text)
  try { fs.renameSync(file + '.novo', file) } catch { fs.writeFileSync(file, text); fs.rmSync(file + '.novo', { force: true }) }
}
const saveSettings = () => writeSafe(settingsFile(), JSON.stringify(settings, null, 2))
// Erros de rede e do LoL chegam em inglês técnico; a tela mostra o que aconteceu em português.
function plainError(e) {
  const m = String((e && e.message) || '')
  if (/ECONNREFUSED|ECONNRESET|socket hang up|Tempo esgotado|EPIPE/i.test(m)) return 'O LoL não respondeu. Tente de novo em instantes.'
  if (/fetch failed|aborted|timeout|ENOTFOUND|network/i.test(m) || (e && e.name === 'SyntaxError')) return 'Sem resposta da internet agora. Tente de novo em instantes.'
  if (e && e.status) return 'O LoL não aceitou agora. Tente de novo em instantes.'
  if (/ENOSPC/.test(m)) return 'O disco do PC está cheio. Libere espaço e tente de novo.'
  if (!m || (e && ['TypeError', 'ReferenceError', 'RangeError'].includes(e.name)) || /^E[A-Z]{3,}:/.test(m)) return 'Algo deu errado aqui no Nexo. Tente de novo.'
  return m
}

const client = new Client(() => settings.folder)
let stats, catalog, win, overlay, aside = null, farm = null, tray = null
let overlayHidden = false, holdUntil = 0, quitting = false
const store = name => ({
  file: path.join(app.getPath('userData'), name + '.json'), data: null,
  get() {
    if (this.data) return this.data
    try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')) } catch (e) { if (e.name === 'SyntaxError') { try { fs.renameSync(this.file, this.file + '.ruim') } catch { /* segue sem a cópia */ } } }
    if (!this.data || typeof this.data !== 'object') this.data = {}
    return this.data
  },
  save() { writeSafe(this.file, JSON.stringify(this.data)) }
})
let mine, history, elo, bought, notes, trails, last, reports, shelves, account, games
const state = { phase: null, connected: false, select: null, build: null, buildError: null, imported: null, live: null, players: null, settings, catalogReady: false, catalogVersion: null, catalogError: null, keys: {}, moving: false, cycle: 0, advice: null, finished: null, service: [], notes: {}, matchups: [], foes: null, face: null, version: global.nexo.version, update: null }

const send = () => {
  for (const w of [win, overlay, aside, farm]) {
    if (!w || w.isDestroyed() || (settings.light && w === win && !win.isVisible())) continue
    w.webContents.send('state', state)
  }
}

const buildId = b => `${b.championId}:${b.position}:${b.mode}${b.against ? `:vs${b.against}` : ''}`
const listMatchups = () => { state.matchups = Object.values(mine.get()).filter(b => b.against).map(b => ({ championId: b.championId, position: b.position, against: b.against })) }
async function getBuild({ championId, position, mode, against, standard }) {
  const pos = L.toPosition(position)
  if (!standard) {
    const all = mine.get(), hit = all[buildId({ championId, position: pos, mode, against })] || (!pos && !against && mode === 'ranked' && Object.values(all).find(b => b.championId === championId && b.mode === mode && !b.against))
    if (hit) return hit
  }
  try {
    const b = await stats.build(championId, pos, mode, settings.tier, { against })
    if (b.savedAt && mode === 'ranked' && !against) { try { return await stats.second(championId, pos) } catch { /* fica com a guardada */ } }
    if (against && !b.runes.length) throw Object.assign(new Error('Poucas partidas entre esses dois campeões para montar uma build.'), { few: true })
    return b
  } catch (e) {
    if (e.few) throw e
    if (against) throw new Error('Não consegui buscar esse confronto agora.', { cause: e })
    if (mode === 'ranked') { try { return await stats.second(championId, pos) } catch { /* tenta a do próprio LoL */ } }
    try {
      const pages = await client.officialRunes(championId, pos, mode)
      if (pages.length) return { source: 'Riot', championId, position: pos, mode, stats: null, runes: pages, spells: pages[0].spells, core: [], last: [], skills: [], skillMax: [], counters: [], lengths: [] }
    } catch { /* sem cliente aberto */ }
    throw new Error('Não consegui buscar as estatísticas agora.', { cause: e })
  }
}

let ownSpells = false // você trocou os feitiços pelo Nexo nesta seleção
async function importBuild({ build, rune = 0, auto }) {
  const c = catalog.data && catalog.data.champions[build.championId]
  const name = c ? c.name : 'Build'
  const jobs = [['Runas', () => (build.runes[rune] ? client.applyRunes(name, build.runes[rune]) : Promise.reject(new Error('Sem dados de runas.')))]]
  if (build.core.length) jobs.push(['Itens', () => client.applyItems(name, build.championId, build.mode, build)])
  if (state.phase === 'ChampSelect' && !(auto && ownSpells)) jobs.push(['Feitiços', () => client.applySpells(build.spells, settings.flashKey)])
  const out = []
  for (const [what, run] of jobs) {
    try { await run(); out.push({ what, ok: true }) } catch (e) { out.push({ what, ok: false, error: plainError(e) }) }
  }
  if (state.build && state.build.championId === build.championId && state.build.mode === build.mode) { state.build = build; state.cycle = 0 }
  state.imported = { key: buildId(build), results: out }
  send()
  return out
}

let buildKey = null, importing = false, pinned = false // pinned: você trocou a opção pela tecla
function follow(championId, position, mode, locked) {
  if (!championId || !mode) { buildKey = null; state.build = null; state.buildError = null; return }
  const key = `${championId}:${position}:${mode}:${settings.tier}`
  if (key !== buildKey) {
    buildKey = key; state.cycle = 0; pinned = false; state.build = null; state.buildError = null; state.imported = null; send()
    // Sem esperar a internet: a seleção continua sendo lida enquanto a build não chega.
    getBuild({ championId, position, mode }).then(b => { if (buildKey === key) { state.build = b; send() } }, e => {
      if (buildKey === key) { state.buildError = plainError(e); send(); setTimeout(() => { if (buildKey === key) buildKey = null }, 15000) }
    })
  }
  if (!settings.autoImport || !locked || importing || !state.build || state.phase !== 'ChampSelect' || (state.imported && state.imported.key === buildId(state.build))) return
  importing = true
  importBuild({ build: state.build, auto: true }).catch(() => {}).finally(() => { importing = false })
}

let mastery = { at: 0, list: [] }
async function loadMastery() {
  if (!state.connected) return (account.get().me || {}).mastery || []
  if (Date.now() - mastery.at < 600e3) return mastery.list
  const r = await client.get('/lol-champion-mastery/v1/local-player/champion-mastery')
  mastery = { at: Date.now(), list: Array.isArray(r) ? r : r.masteries || [] }
  return mastery.list
}

// Guarda no PC o resumo das partidas, para ter mais histórico do que o LoL mostra.
async function syncHistory() {
  const me = await client.get('/lol-summoner/v1/current-summoner')
  const all = history.get(), id = me.puuid || String(me.summonerId)
  const pages = all[id] && all[id].slice(0, 60).every(m => 'pos' in m) ? 1 : 5
  for (let i = 0; i < pages; i++) {
    const h = await client.get(`/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=${i * 20}&endIndex=${i * 20 + 19}`)
    const got = ((h.games && h.games.games) || []).map(L.matchSummary).filter(Boolean)
    all[id] = L.mergeHistory(all[id], got)
    if (got.length < 20) break
  }
  history.save(); setFace(all[id])
  learnFoes(me, all[id] || []).catch(() => {})
  return { me, matches: all[id] || [] }
}
// Partidas abertas ficam no PC, para rever com o LoL fechado.
function keepGame(v, full) {
  const all = games.get()
  if (!full && all[v.id]) return
  all[v.id] = v
  for (const k of Object.keys(all).sort((a, b) => all[b].when - all[a].when).slice(60)) delete all[k]
  games.save()
}
// O histórico curto do LoL não diz contra quem você jogou. O Nexo abre poucas partidas por vez para descobrir.
let learning = false
async function learnFoes(me, list) {
  if (learning) return
  learning = true
  try {
    for (const m of list.filter(x => x.rift && !x.remake && x.foe === undefined).slice(0, 12)) {
      const g = await client.get(`/lol-match-history/v1/games/${m.id}`), v = G.matchView(g, null, me, [], [], 7, true)
      m.foe = v && v.lane ? v.lane.rival.championId : null
      if (v) keepGame(v)
      await new Promise(ok => setTimeout(ok, 150))
    }
  } finally { learning = false; history.save() }
}

// Campeão que dá a arte e, se você quiser, a cor do app: o primeiro favorito ou o mais jogado.
const hues = new Map()
async function setFace(list) {
  if (!catalog.data) return
  const count = {}; for (const m of (list || recent).slice(0, 60)) count[m.championId] = (count[m.championId] || 0) + 1
  const id = settings.favs[0] || Number(Object.keys(count).sort((a, b) => count[b] - count[a])[0]) || (mastery.list[0] || {}).championId || null
  const c = catalog.data.champions[id]
  if (!c) { state.face = null; return }
  if (!hues.has(id)) {
    hues.set(id, null)
    try { const r = await fetch(c.img, { signal: AbortSignal.timeout(8000) }), i = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer())); if (!i.isEmpty()) hues.set(id, E.hue(i.toBitmap())) } catch { hues.delete(id) }
  }
  state.face = { id, hue: hues.get(id) ?? null }; send()
}
let recent = []
async function readRank(me) {
  const r = rankOf(await client.get('/lol-ranked/v1/current-ranked-stats'))
  if (r) { const all = elo.get(), id = me.puuid || String(me.summonerId), next = G.trackElo(all[id] || [], r, Date.now()); if (next !== all[id]) { all[id] = next; elo.save() } }
  return r
}

// Compras: o Nexo anota os itens que aparecem na sua bolsa durante a partida.
let game = { id: null, bag: null, buys: [] }
function noteBuys(me, time) {
  if (time < game.time) game = { id: game.id, bag: null, buys: [], report: null }
  game.time = time
  const bag = {}
  for (const i of me.items || []) bag[i.itemID] = (bag[i.itemID] || 0) + (i.count || 1)
  if (game.bag) for (const id in bag) for (let n = game.bag[id] || 0; n < bag[id]; n++) game.buys.push({ m: Math.floor(time / 60), id: Number(id) })
  else game.buys = Object.keys(bag).map(id => ({ m: Math.floor(time / 60), id: Number(id) }))
  game.bag = bag
}
async function matchEnded(id) {
  if (game.report) {
    const all = reports.get(); all[id] = game.report
    for (const k of Object.keys(all).slice(0, -300)) delete all[k]
    reports.save()
  }
  if (game.buys.length) {
    const all = bought.get(); all[id] = game.buys
    for (const k of Object.keys(all).slice(0, -200)) delete all[k]
    bought.save()
  }
  game = { id: null, bag: null, buys: [] }
  for (let i = 0; i < 12; i++) {
    await new Promise(ok => setTimeout(ok, i ? 5000 : 1500))
    try {
      const h = await syncHistory(); recent = h.matches
      if (!recent.some(m => m.id === id)) continue
      readRank(h.me).catch(() => {})
      state.finished = id; send()
      if (settings.recap && settings.popup) popUp()
      return
    } catch { /* o LoL ainda está fechando a partida */ }
  }
}
let statusAt = 0
async function checkService() {
  if (Date.now() - statusAt < 300e3) return
  statusAt = Date.now()
  const region = state.connected ? (await client.get('/riotclient/region-locale').catch(() => ({}))).region : null
  state.service = await serverStatus(region).catch(() => []); send()
}

let adviceKey = null
async function advise(sel, mode) {
  const key = JSON.stringify([sel, mode, settings.favs, settings.tier])
  if (key === adviceKey) return
  adviceKey = key
  const champs = catalog.data ? catalog.data.champions : {}
  const team = [...sel.allies.map(a => a.id), ...(sel.championId ? [sel.championId] : [])]
  const out = { balance: P.balance(team, champs), record: null, picks: null, bans: null, synergy: null, lane: null }
  const set = () => { if (adviceKey === key) { state.advice = { ...out }; send() } }
  const m = await loadMastery().catch(() => [])
  if (sel.championId) out.record = P.record(recent, sel.championId, m.find(x => x.championId === sel.championId), Date.now())
  set()
  if (mode !== 'ranked' || !sel.position) return
  const taken = [...team.filter(id => id !== sel.championId), ...sel.enemies, ...sel.bans], pos = sel.position, tier = settings.tier
  try {
    const list = await stats.list('ranked', tier)
    out.lane = P.guessLane(sel.enemies, pos, list)
    const plays = id => ((list.find(c => c.id === id) || {}).positions || []).some(p => p.name.toLowerCase() === pos)
    const vs = out.lane ? await stats.counters(out.lane, pos, tier).catch(() => null) : null
    out.picks = P.picks(list, pos, taken, vs, settings.favs)
    set()
    const known = [...new Set([...(sel.championId ? [sel.championId] : []), ...settings.favs, ...m.slice(0, 15).map(x => x.championId)])].filter(plays).slice(0, 3)
    const src = await Promise.all(known.map(async id => ({ id, counters: await stats.counters(id, pos, tier).catch(() => []) })))
    out.bans = P.bans(src, [...taken, sel.championId, ...settings.favs])
    const ally = sel.allies.find(a => a.position === P.PARTNER[pos])
    if (ally) out.synergy = { ally: ally.id, list: P.synergies(await stats.synergies(ally.id, ally.position, pos, tier).catch(() => []), taken) }
    set()
  } catch { /* sem estatísticas: fica só o que veio do LoL */ }
}

// O que o Nexo acompanha durante a partida atual.
const newRun = () => ({ time: 0, score: -1, sightAt: 0, points: [], cs10: null, key: '', keyAt: 0, count: new N.Counter(), names: [], goals: null, jungle: false })
let run = newRun()
const details = new Map()
function detail(c) {
  if (!c) return null
  if (!details.has(c.id)) { details.set(c.id, null); catalog.champion(c.id).then(d => details.set(c.id, d)).catch(() => setTimeout(() => details.delete(c.id), 60e3)) }
  return details.get(c.id)
}
function coachNow(data, me, champ, mode) {
  const time = data.gameData.gameTime, cat = catalog.data, s = me.scores, score = Math.floor(s.wardScore || 0), lv = state.live, rift = mode === 'ranked'
  if (time < run.time - 5) run = newRun()
  const role0 = L.toPosition(me.position)
  // O farm oficial anda de 10 em 10; o contador completa o que falta.
  const cs = role0 === 'support' || !rift ? s.creepScore || 0 : run.count.official(s.creepScore || 0)
  run.names = [data.activePlayer.riotIdGameName, data.activePlayer.summonerName, data.activePlayer.riotId, me.riotIdGameName, me.summonerName, me.riotId].filter(Boolean)
  if (score > run.score) { run.score = score; run.sightAt = time }
  const role = L.toPosition(me.position) || (state.build && state.build.position), goals = K.goalsFor(champ ? champ.id : 0, recent, settings), prev = run.points[run.points.length - 1]
  if (!prev || time - prev.t >= 15) run.points.push({ t: Math.round(time), cs: cs })
  if (run.cs10 === null && run.time > 0 && run.time < 600 && time >= 600) run.cs10 = cs
  run.time = time
  const find = p => { const k = String(p.rawChampionName || '').split('_').pop().toLowerCase(); return Object.values(cat.champions).find(c => c.key.toLowerCase() === k || c.name === p.championName) }
  const enemies = data.allPlayers.filter(p => p.team && me.team && p.team !== me.team).map(p => { const x = p.scores || {}; return { champ: find(p), position: p.position, k: x.kills || 0, d: x.deaths || 0, a: x.assists || 0, cs: x.creepScore || 0, items: p.items || [] } })
  const line = rift && role !== 'support' ? K.farm(cs, time, goals) : null
  run.goals = line && goals; run.jungle = role === 'jungle'
  const foe = rift && me.position ? enemies.find(e => e.champ && e.position === me.position) : null
  const gold = data.activePlayer.currentGold || 0, bag = K.bagOf(me.items), b = state.build && champ && state.build.championId === champ.id ? state.build : null
  const option = b ? (settings.follow && !pinned ? K.closest(b, cat.items, bag, state.cycle) : state.cycle) : 0
  const obj = rift ? K.objectives(data, me) : null, lead = s.kills + s.assists / 2 - s.deaths + (foe && line ? (cs - foe.cs) / 15 : 0)
  const own = detail(champ), other = foe && detail(foe.champ), vs = K.against(enemies, champ, b, cat.items, bag)
  const tip = K.tip({ me, gold, time, mode, blind: time - run.sightAt, line, level: settings.tipLevel, obj, objRemind: settings.objRemind, lead, champ: champ && { name: champ.name, tag: champ.tags[0], tips: own && own.tips }, foe: foe && { name: foe.champ.name, tag: foe.champ.tags[0], against: other && other.against } })
  const key = tip ? tip.kind + tip.text.replace(/[\d.]+/g, '') : ''
  if (key !== run.key) { run.key = key; run.keyAt = Date.now() }
  if (rift) game.report = { goal: goals.csGoal, cs10: run.cs10, need10: Math.round(goals.csEarly * 10) }
  Object.assign(lv, {
    id: champ ? champ.id : null, level: me.level || data.activePlayer.level || 1, gold: Math.floor(gold), role, mode, bag: Object.keys(bag).map(Number), option,
    farm: line, csGoal: goalAtNow(goals, time), autoGoal: goals.auto, pace: line ? K.pace(run.points, time, cs) : null, ten: line && role !== 'jungle' ? K.tenMinutes(time, cs, goals, run.cs10) : null,
    rival: foe ? { id: foe.champ.id, name: foe.champ.name, cs: foe.cs, diff: cs - foe.cs } : null, chart: line && run.points.length > 3 ? { points: run.points.filter((_, i) => i % Math.ceil(run.points.length / 60) === 0).map(p => [p.t, p.cs]), goals: run.points.filter((_, i) => i % Math.ceil(run.points.length / 60) === 0).map(p => [p.t, K.farm(0, p.t, goals).need]) } : null,
    vision: rift ? score : null, visionGoal: rift ? K.visionGoal(role, time) : null, dead: me.isDead ? Math.max(0, Math.ceil(me.respawnTimer || 0)) : null,
    tip, tipAt: run.keyAt, next: K.nextItem(b, option, cat.items, bag, gold), strong: vs.strong, team: vs.team, objectives: obj
  })
}
const goalAtNow = (g, time) => L.goalAt(g, time / 60)

let gameMode = null, wearing = null, selectMode = null, lastSelection = null
async function loadPlayers() {
  const s = await client.get('/lol-gameflow/v1/session')
  const teams = [s.gameData.teamOne || [], s.gameData.teamTwo || []]
  return Promise.all(teams.map(t => Promise.all(t.map(async p => {
    const out = { championId: p.championId, name: null, rank: null }
    if (!p.puuid || /^0*(-0*)*$/.test(p.puuid)) return out
    const [sum, rk] = await Promise.allSettled([client.get(`/lol-summoner/v2/summoners/puuid/${p.puuid}`), client.get(`/lol-ranked/v1/ranked-stats/${p.puuid}`)])
    // Quem escolheu ficar oculto não é identificado nem analisado.
    if (!sum.value || !sum.value.gameName || sum.value.privacy === 'PRIVATE') return out
    out.name = sum.value.gameName
    out.rank = rk.value ? rankOf(rk.value) : null
    return out
  }))))
}
function rankOf(r) {
  const q = r.queueMap && r.queueMap.RANKED_SOLO_5x5
  return q && q.tier && q.tier !== 'NONE' ? { tier: q.tier, division: q.division, lp: q.leaguePoints, wins: q.wins, losses: q.losses } : null
}

async function tick() {
  const phase = await client.phase()
  const changed = phase !== state.phase
  state.phase = phase
  state.connected = !!client.cred && phase !== null
  if (changed && phase !== 'InProgress') state.players = null
  if (changed && phase === 'ChampSelect' && settings.popup) popUp()
  if (changed) {
    state.found = phase === 'ReadyCheck'
    if (state.found && settings.foundAlert) { popUp(); if (win && !win.isDestroyed()) win.flashFrame(true) } else if (win && !win.isDestroyed()) win.flashFrame(false)
    if (phase === 'ChampSelect') ownSpells = false
  }
  if (!state.connected) syncAt = 0
  else if (['None', 'Lobby', 'Matchmaking', 'EndOfGame'].includes(phase)) syncAccount().catch(() => {})
  if (state.connected && ['None', 'Lobby', 'Matchmaking', 'EndOfGame'].includes(phase)) checkWish().catch(() => {})
  if (phase === 'InProgress' && !game.id) game.id = ((await client.get('/lol-gameflow/v1/session').catch(() => ({}))).gameData || {}).gameId || null
  if (game.id && ['WaitingForStats', 'PreEndOfGame', 'EndOfGame', 'Lobby', 'None', 'Matchmaking'].includes(phase)) { const id = game.id; game.id = null; matchEnded(id).catch(() => {}) }
  checkService().catch(() => {})
  if (changed && state.connected && ['None', 'Lobby', 'EndOfGame', 'ChampSelect'].includes(phase)) syncHistory().then(r => { recent = r.matches; adviceKey = null; return readRank(r.me) }).catch(() => {})

  if (phase === 'ChampSelect') {
    try {
      if (changed || !selectMode) { gameMode = ((await client.get('/lol-gameflow/v1/session')).map || {}).gameMode; selectMode = L.modeOf(gameMode) || 'other' }
      const session = await client.get('/lol-champ-select/v1/session'), pure = L.selectionOf(session)
      state.select = pure && { ...pure, pick: L.pickAction(session), ban: L.banAction(session), gear: L.gearOf(session), gameMode }
      if (state.select && state.select.pick) state.select.can = await client.get('/lol-champ-select/v1/pickable-champion-ids').catch(() => null)
      if (state.select && state.select.ban && state.select.ban.now) state.select.bannable = await client.get('/lol-champ-select/v1/bannable-champion-ids').catch(() => null)
      const him = state.select && state.select.locked && state.select.gear && state.select.gear.canSkin ? state.select.championId : null
      if (!wearing || wearing.id !== him) {
        const l = him ? L.wardrobe(await client.get('/lol-champ-select/v1/skin-carousel-skins').catch(() => null), him) : []
        wearing = l.length ? { id: him, list: l } : null
      }
      if (state.select) state.select.skins = wearing ? wearing.list : null
      if (state.select) {
        lastSelection = { ...state.select, mode: selectMode }
        state.select.mode = selectMode
        advise(pure, selectMode).catch(() => {})
        follow(state.select.championId, state.select.position, selectMode === 'other' ? null : selectMode, state.select.locked)
      }
    } catch { /* a seleção pode fechar entre as consultas */ }
    const seen = (state.select && state.select.enemies) || []
    state.foes = catalog.data ? E.foes(seen, catalog.data.champions) : null
  } else { state.select = null; selectMode = gameMode = wearing = null; adviceKey = null; state.advice = null }

  let data = null
  if (phase === 'InProgress' || phase === null || phase === 'Reconnect') { try { data = await live() } catch { /* carregando ou fora de partida */ } }
  if (data && data.gameData && data.activePlayer && !data.activePlayer.error) {
    const cat = catalog.data
    const id = p => p.riotId || p.summonerName
    const me = data.allPlayers.find(p => id(p) && id(p) === id(data.activePlayer))
    const key = me && String(me.rawChampionName || '').split('_').pop().toLowerCase()
    const champ = cat && me && Object.values(cat.champions).find(c => c.key.toLowerCase() === key || c.name === me.championName)
    const mode = L.modeOf(data.gameData.gameMode)
    if (champ) {
      const known = lastSelection && lastSelection.championId === champ.id ? lastSelection.position : L.toPosition(me.position)
      follow(champ.id, known, mode, false)
    }
    if (me) noteBuys(me, data.gameData.gameTime)
    state.live = L.liveView(data, settings)
    if (state.live) state.live.remind = E.reminder(data.gameData.gameTime, settings.remind)
    if (cat && me) {
      const other = data.allPlayers.filter(p => p.team && me.team && p.team !== me.team).map(p => { const k = String(p.rawChampionName || '').split('_').pop().toLowerCase(); return Object.values(cat.champions).find(c => c.key.toLowerCase() === k || c.name === p.championName) }).filter(Boolean).map(c => c.id)
      if (other.length) state.foes = E.foes(other, cat.champions)
      if (state.live) coachNow(data, me, champ, mode)
    }
    if (!settings.playerRanks) state.players = null
    else if (!state.players && phase === 'InProgress') { try { state.players = await loadPlayers() } catch { /* tenta de novo depois */ } }
  } else { state.live = null; if (phase !== 'InProgress' && phase !== 'Reconnect' && phase !== null) run = newRun() }
  if (!['ChampSelect', 'InProgress', 'GameStart', 'Reconnect'].includes(phase) && !state.live) { buildKey = null; state.build = null; state.buildError = null; state.imported = null; lastSelection = null; state.foes = null }
  placeOverlay()
  send()
}
// Skins que você tem e o preço das outras, direto do cliente do LoL.
let shop = null
async function prices() {
  if (shop && Date.now() - shop.at < 6e5) return shop.list
  let l = await client.get('/lol-catalog/v1/items/CHAMPION_SKIN', 20000).catch(() => null)
  if (!Array.isArray(l) || !l.length) l = await client.get(`/lol-store/v1/catalog?inventoryType=${encodeURIComponent('["CHAMPION_SKIN"]')}`, 20000).catch(() => null)
  if (!Array.isArray(l) || !l.length) return null
  shop = { at: Date.now(), list: L.skinPrices(l) }
  return shop.list
}
// Conta conectada: o LoL informa uma vez e o Nexo guarda no PC, para funcionar com o jogo fechado.
const showAccount = () => { const a = account.get().me; state.account = a ? { name: a.name, tag: a.tag, level: a.level, at: a.at, owned: a.owned } : null }
let syncing = null, syncAt = 0
function syncAccount(force) {
  if (syncing) return syncing
  if (!state.connected || (!force && Date.now() < syncAt)) return Promise.resolve()
  syncAt = Date.now() + 10 * 60e3
  syncing = (async () => {
    const me = await client.get('/lol-summoner/v1/current-summoner'), id = me.puuid || String(me.summonerId), old = account.get().me, same = old && old.id === id
    if (!same) { mastery.at = 0; shop = null }
    const [all, bag, p, m] = await Promise.all([client.get(`/lol-champions/v1/inventories/${Number(me.summonerId)}/skins-minimal`, 20000).catch(() => null), client.get('/lol-inventory/v2/inventory/CHAMPION_SKIN', 20000).catch(() => null), prices(), loadMastery().catch(() => [])])
    const skins = L.skinList(all, bag, same ? old.skins : null)
    // Logo depois de abrir, o LoL ainda está carregando a coleção: tenta de novo em instantes.
    if (!skins) throw new Error('O LoL ainda está carregando sua coleção. Tente em alguns segundos.')
    account.get().me = { id, name: me.gameName || me.displayName, tag: me.tagLine, level: me.summonerLevel, at: Date.now(), owned: skins.filter(s => !s.isBase && s.ownership.owned).length, skins, prices: p || (same && old.prices) || null, mastery: m.length || !same ? m : old.mastery }
    account.save(); showAccount(); state.linking = false; send()
    if (!same || !last.get().profile) await calls.profile().catch(() => {})
  })().catch(e => { syncAt = Date.now() + 10e3; throw e }).finally(() => { syncing = null })
  return syncing
}
async function readShelf() {
  if (state.connected) await syncAccount().catch(() => {})
  const a = account.get().me
  return a ? { ...L.collection(a.skins, L.savedPrices(a.prices, a.at, Date.now()), a.mastery, settings.wish), at: a.at, old: !state.connected } : null
}
// Abre o LoL pelo programa da Riot, como o atalho da área de trabalho. A senha só é digitada lá.
function openRiot() {
  const found = [process.env.NEXO_RIOT_CLIENT]
  try { const r = JSON.parse(fs.readFileSync(path.join(process.env.ProgramData || 'C:\\ProgramData', 'Riot Games', 'RiotClientInstalls.json'), 'utf8')); found.push(r.rc_live, r.rc_default) } catch { /* fora do lugar comum */ }
  for (const d of 'CDEFG') found.push(`${d}:\\Riot Games\\Riot Client\\RiotClientServices.exe`)
  const exe = found.find(f => typeof f === 'string' && /RiotClientServices\.exe$/i.test(f) && fs.existsSync(f))
  if (!exe) throw new Error('Não achei o programa da Riot neste PC. Abra o LoL você mesmo que o Nexo conecta sozinho.')
  return new Promise((ok, no) => {
    const p = spawn(path.normalize(exe), ['--launch-product=league_of_legends', '--launch-patchline=live'], { detached: true, stdio: 'ignore' })
    p.once('error', () => no(new Error('O Windows não deixou abrir o LoL. Abra você mesmo que o Nexo conecta sozinho.'))); p.once('spawn', () => { p.unref(); ok() })
  })
}
// Skin da sua lista que entrou em promoção: avisa uma vez por promoção.
let wishAt = 0
async function checkWish(force) {
  if (!settings.wish.length || !settings.wishAlert) { state.wishSale = []; return }
  if (!force && Date.now() - wishAt < 20 * 60e3) return
  wishAt = Date.now()
  try {
    const on = (await readShelf()).wish.filter(s => !s.owned && s.price && s.price.was), seen = shelves.get().seen || {}
    state.wishSale = on.map(s => ({ id: s.id, championId: s.championId, name: s.name, rp: s.price.rp, was: s.price.was }))
    const fresh = on.filter(s => seen[s.id] !== String(s.price.until))
    shelves.get().seen = Object.fromEntries(on.map(s => [s.id, String(s.price.until)])); shelves.save(); send()
    if (fresh.length && Notification.isSupported()) { const n = new Notification({ title: 'Skin da sua lista em promoção', body: fresh.map(s => `${s.name}: ${s.price.rp} RP`).join('\n') }); n.on('click', openMain); n.show() }
  } catch { wishAt = Date.now() - 18 * 60e3 }
}
let pending = null
async function findUpdate() {
  pending = await U.check(UPDATE_URL, global.nexo.version)
  // Uma versão que já falhou neste PC não é oferecida de novo.
  if (pending && pending.version === U.rejected(global.nexo.dir)) pending = null
  state.update = pending ? { version: pending.version, notes: pending.notes || [] } : null
  send()
  return !!pending
}
// Entre as leituras completas, olha só o seu ouro, 4 vezes por segundo, para o farm subir de 1 em 1.
async function coinLoop() {
  try {
    if (state.live && state.live.farm && run.goals) {
      const own = run, [p, g] = await Promise.all([liveGold(), liveStats()]), gold = p && p.currentGold, time = g && g.gameTime
      if (own === run && Number.isFinite(gold) && Number.isFinite(time) && state.live && state.live.farm) {
        const c = run.count, gain = c.gold === null ? 0 : gold - c.gold
        const other = gain > 60 ? N.otherGold(((await liveEvents().catch(() => null)) || {}).Events, run.names, time) : false
        const before = c.value
        c.coins(gold, time, run.jungle, other)
        if (c.value !== null && c.value !== before && state.live) { state.live.farm = K.farm(c.value, time, run.goals); send() }
      }
    }
  } catch { /* a leitura completa segue valendo */ }
  setTimeout(coinLoop, state.live ? (settings.light ? 500 : 250) : 3000)
}
async function loop() {
  try { await tick() } catch (e) { console.error(e) }
  setTimeout(loop, state.live || state.phase === 'ChampSelect' ? (settings.light ? 2500 : 1000) : ['Matchmaking', 'ReadyCheck'].includes(state.phase) ? 1000 : 3000)
}

const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
function lockdown(w) {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', e => e.preventDefault())
  // Se o Windows derrubar a janela, ela volta sozinha.
  w.webContents.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit' && !quitting) setTimeout(() => { if (!w.isDestroyed()) w.webContents.reload() }, 1500) })
}
const barLook = () => (settings.theme === 'light' ? { color: '#f2f4f8', symbolColor: '#3c4657', height: 40 } : { color: '#0b0d12', symbolColor: '#aab3c5', height: 40 })
const bar = () => { try { win.setTitleBarOverlay(barLook()) } catch { /* sistema sem essa barra */ } }
function popUp() {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.showInactive(); win.moveTop()
}
const openMain = () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); send() }
// Sessão separada: o tamanho do texto da janela não pode mudar o do painel.
function panelWindow(hash) {
  const w = new BrowserWindow({ width: 290, height: 700, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, title: hash === 'farm' ? 'Nexo, farm na partida' : hash ? 'Nexo, dicas na partida' : 'Nexo na partida', webPreferences: { ...web, partition: 'persist:painel' } })
  w.on('page-title-updated', e => e.preventDefault())
  w.setIgnoreMouseEvents(!state.moving); w.setAlwaysOnTop(true, 'screen-saver')
  w.loadFile(path.join(__dirname, '../ui/overlay.html'), hash ? { hash } : undefined)
  lockdown(w)
  return w
}
// As dicas ganham uma janela própria só quando ficam separadas ou na faixa do topo.
function wantAside() {
  const on = settings.tipsAt !== 'panel'
  if (on && !aside) aside = panelWindow('dicas')
  if (!on && aside) { const w = aside; aside = null; w.destroy() }
  const hud = settings.farmAt === 'hud'
  if (hud && !farm) farm = panelWindow('farm')
  if (!hud && farm) { const w = farm; farm = null; w.destroy() }
}
function createWindows() {
  const icon = nativeImage.createFromDataURL(ICON)
  win = new BrowserWindow({ width: 1280, height: 820, minWidth: 960, minHeight: 620, show: false, backgroundColor: settings.theme === 'light' ? '#f2f4f8' : '#0b0d12', autoHideMenuBar: true, titleBarStyle: 'hidden', titleBarOverlay: barLook(), title: 'Nexo', icon, webPreferences: web })
  win.webContents.on('did-finish-load', () => win.webContents.setZoomFactor(settings.font))
  win.webContents.once('did-finish-load', () => { global.nexo.ready(); oldVersions(); win.webContents.setZoomFactor(settings.font); if (!process.argv.includes('--oculto') || !tray) win.show() })
  win.loadFile(path.join(__dirname, '../ui/index.html'))
  win.on('close', e => { if (tray && settings.tray && !quitting) { e.preventDefault(); win.hide() } })
  win.on('closed', () => app.quit())
  overlay = panelWindow('')
  lockdown(win)
  try {
    tray = new Tray(icon.resize({ width: 16, height: 16 }))
    tray.setToolTip('Nexo')
    tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Abrir o Nexo', click: openMain }, { label: 'Sair', click: () => app.quit() }]))
    tray.on('click', openMain)
  } catch { tray = null }
}

// Apaga do PC as versões antigas já substituídas.
function oldVersions() {
  try {
    let active = null; try { active = JSON.parse(fs.readFileSync(path.join(global.nexo.dir, 'estado.json'), 'utf8')).active } catch { /* nunca atualizou */ }
    for (const f of fs.readdirSync(global.nexo.dir)) if (/^\.?\d+\.\d+\.\d+$/.test(f) && f !== global.nexo.version && f !== active) fs.rmSync(path.join(global.nexo.dir, f), { recursive: true, force: true })
  } catch { /* fica para a próxima vez */ }
}
// O atalho da área de trabalho aponta para nexo.ico na pasta instalada; a atualização troca esse arquivo pelo logo atual.
function freshIcon() {
  const f = path.join(app.getAppPath(), 'nexo.ico')
  if (process.platform !== 'win32') return
  try {
    const png = Buffer.from(ICON.split(',')[1], 'base64'), h = Buffer.alloc(22)
    h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(png.length, 14); h.writeUInt32LE(22, 18)
    const ico = Buffer.concat([h, png])
    if (fs.existsSync(f) && !fs.readFileSync(f).equals(ico)) fs.writeFileSync(f, ico)
  } catch { /* pasta protegida: fica o ícone antigo */ }
}
const display = () => screen.getAllDisplays().find(d => String(d.id) === settings.display) || screen.getPrimaryDisplay()
const fit = b => settings.scale * (settings.autoScale ? Math.max(0.8, Math.min(1.6, b.height / 1080)) : 1)
// "Só na hora certa": dica nova, lembrete, base com ouro ou enquanto você renasce.
const timely = l => l.dead != null || !!l.remind || Date.now() - (l.tipAt || 0) < 12000
function placeWindow(w, on, box, spot) {
  if (!w || w.isDestroyed()) return
  if (!on) { if (w.isVisible()) w.hide(); return }
  if (!state.moving || !w.isVisible()) {
    const { bounds: b } = display(), k = fit(b), [x, y, wide, tall] = box(b, k), at = spot || [x, y]
    const top = Math.max(0, Math.min(Math.round(at[1]), b.height - 60))
    w.setBounds({ x: b.x + Math.max(0, Math.min(Math.round(at[0]), b.width - wide)), y: b.y + top, width: wide, height: Math.min(tall, b.height - top) })
    w.webContents.setZoomFactor(k)
  }
  if (!w.isVisible()) w.showInactive()
}
function placeOverlay() {
  const wanted = settings.hold ? Date.now() < holdUntil : !overlayHidden
  const on = state.moving || (settings.overlay && wanted && !!state.live && (!settings.smart || settings.hold || timely(state.live)))
  const big = state.live && state.live.dead != null && settings.bigDead && !settings.slim && settings.tipsAt !== 'strip'
  // O farm fica abaixo do contador do próprio LoL e da linha de FPS, no canto direito de cima.
  placeWindow(farm, on, (b, k) => [b.width - Math.round(236 * k) - 6, Math.round(66 * k), Math.round(236 * k), Math.round((state.moving ? 84 : 56) * k)], settings.farmSpot)
  // O completo e o painel grande usam duas colunas.
  if (settings.layout === 'row') {
    const at = (b, k) => Math.min(Math.round(980 * k), b.width - 16), x = (b, w) => (left0 ? 8 : b.width - w - 8), left0 = settings.corner === 'left'
    placeWindow(overlay, on, (b, k) => [x(b, at(b, k)), left0 || !farm ? 6 : Math.round(128 * k), at(b, k), Math.round(230 * k)], settings.spot)
    placeWindow(aside, on, (b, k) => (settings.tipsAt === 'strip' ? [x(b, Math.round(760 * k)), Math.round(90 * k), Math.round(760 * k), Math.round(76 * k)] : [left0 ? b.width - Math.round(290 * k) - 12 : 12, Math.round(b.height * 0.2), Math.round(290 * k), Math.round(760 * k)]), settings.tipSpot)
    return
  }
  const wide = k => Math.round((big || settings.style === 'full' ? 580 : 290) * k), slim = k => Math.round(290 * k), left = settings.corner === 'left'
  placeWindow(overlay, on, (b, k) => [left ? 12 : b.width - wide(k) - 12, Math.round(b.height * 0.16), wide(k), Math.round(1000 * k)], settings.spot)
  placeWindow(aside, on, (b, k) => (settings.tipsAt === 'strip' ? [Math.round((b.width - 760 * k) / 2), 8, Math.round(760 * k), Math.round(76 * k)] : [left ? b.width - slim(k) - 12 : 12, Math.round(b.height * 0.2), slim(k), Math.round(760 * k)]), settings.tipSpot)
}
function movePanel(on) {
  if (!on && state.moving) {
    const o = overlay.getBounds(), d = screen.getDisplayMatching(o)
    settings.spot = [o.x - d.bounds.x, o.y - d.bounds.y]
    if (aside) { const a = aside.getBounds(); if (screen.getDisplayMatching(a).id === d.id) settings.tipSpot = [a.x - d.bounds.x, a.y - d.bounds.y] }
    if (farm) { const a = farm.getBounds(); if (screen.getDisplayMatching(a).id === d.id) settings.farmSpot = [a.x - d.bounds.x, a.y - d.bounds.y] }
    settings.display = d.id === screen.getPrimaryDisplay().id ? '' : String(d.id)
    saveSettings()
  }
  state.moving = !!on
  for (const w of [overlay, aside, farm]) if (w) w.setIgnoreMouseEvents(!on)
  placeOverlay(); send()
}

const cycle = () => { const n = state.build ? state.build.core.length : 0; if (n) { pinned = true; state.cycle = (state.cycle + 1) % n; send() } }
// O Windows repete o atalho enquanto a tecla fica apertada; o painel some pouco depois da última repetição.
let holdTimer
const holding = () => { holdUntil = Date.now() + 900; placeOverlay(); clearTimeout(holdTimer); holdTimer = setTimeout(placeOverlay, 920) }
function registerKeys() {
  globalShortcut.unregisterAll()
  const act = { keyHide: () => { overlayHidden = !overlayHidden; placeOverlay() }, keyCycle: cycle, keyHold: holding, keySlim: () => { settings.slim = !settings.slim; saveSettings(); placeOverlay(); send() } }
  for (const k of KEYS) {
    if (k === (settings.hold ? 'keyHide' : 'keyHold')) { state.keys[k] = true; continue }
    try { state.keys[k] = globalShortcut.register(settings[k], act[k]) } catch { state.keys[k] = false }
  }
}
function applySetting(key) {
  if (KEYS.includes(key) || key === 'hold') registerKeys()
  if (key === 'corner' || key === 'display') { settings.spot = null; saveSettings() }
  if (key === 'corner' || key === 'display' || key === 'tipsAt') { settings.tipSpot = null; saveSettings() }
  if (key === 'layout') { settings.spot = settings.tipSpot = null; saveSettings() }
  if (['corner', 'display', 'layout', 'farmAt'].includes(key)) { settings.farmSpot = null; saveSettings() }
  if (key === 'tipsAt' || key === 'farmAt') wantAside()
  if (key === 'wish' || key === 'wishAlert') checkWish(true).then(send, () => {})
  if (key === 'follow') pinned = false
  if (key === 'favs') setFace().catch(() => {})
  if (key === 'theme') bar()
  if (key === 'font') win.webContents.setZoomFactor(settings.font)
  if (key === 'startup' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings.startup, args: ['--oculto'] })
}

const calls = {
  state: () => state,
  catalog: () => catalog.data,
  retryCatalog: () => loadCatalog(),
  build: getBuild,
  displays: () => screen.getAllDisplays().map((d, i) => ({ id: d.id === screen.getPrimaryDisplay().id ? '' : String(d.id), name: `Monitor ${i + 1} (${d.size.width} × ${d.size.height})${d.id === screen.getPrimaryDisplay().id ? ', principal' : ''}` })),
  movePanel,
  extras({ championId, lengths }) {
    const c = catalog.data && catalog.data.champions[championId]
    return c ? { plan: P.plan(c, lengths), items: P.situational(catalog.data.items, c) } : null
  },
  async compare({ championId, position }) {
    const [, before] = await stats.versions()
    if (!before) throw new Error('Não achei o patch passado.')
    const [now, old] = await Promise.all([stats.build(championId, position, 'ranked', settings.tier), stats.build(championId, position, 'ranked', settings.tier, { version: before })])
    return { before, now, old }
  },
  saveMine(build) {
    mine.get()[buildId(build)] = { ...build, mine: true, savedAt: null }
    mine.save(); listMatchups(); if (!build.against) buildKey = null; send()
    return mine.get()[buildId(build)]
  },
  dropMine(build) { delete mine.get()[buildId(build)]; mine.save(); listMatchups(); buildKey = null; send() },
  note({ id, text }) {
    const all = notes.get(), t = String(text || '').slice(0, 2000).trim()
    if (!catalog.data || !catalog.data.champions[id]) throw new Error('Campeão desconhecido.')
    if (t) all[id] = t; else delete all[id]
    notes.save(); state.notes = all; send()
  },
  trail({ id, step, done }) {
    const all = trails.get()
    if (E.MANUAL.includes(step)) { all[id] = { ...all[id], [step]: !!done }; trails.save() }
    return E.trail(id, recent, all[id] || {}, settings.csGoal)
  },
  dropTrail(id) { delete trails.get()[id]; trails.save() },
  home: () => last.get().profile || null,
  import: importBuild,
  champion: id => catalog.champion(id),
  async patch() {
    const [official, moves] = await Promise.allSettled([catalog.patch(), (async () => {
      const [now, before] = await stats.versions()
      return { now, before, ...X.movers(await stats.list('ranked', settings.tier, 'global', before), await stats.list('ranked', settings.tier)) }
    })()])
    if (official.status === 'rejected' && moves.status === 'rejected') throw new Error('Não consegui comparar os patches agora.')
    return { official: official.value || null, moves: moves.value || null }
  },
  site: () => shell.openExternal(SITE),
  notes: () => shell.openExternal('https://www.leagueoflegends.com/pt-br/news/tags/patch-notes/'),
  async matchup({ a, b, position }) {
    const [data, da, db] = await Promise.all([stats.counters(a, position, settings.tier), catalog.champion(a), catalog.champion(b)])
    const row = data.find(x => x.champion_id === b)
    return { a, b, position, play: row ? row.play : 0, win: row && row.play ? row.win / row.play : null, tips: da.tips, against: db.against }
  },
  async duos() {
    const list = await stats.list('ranked', settings.tier)
    const adcs = list.map(c => ({ id: c.id, p: (c.positions || []).find(x => x.name === 'ADC') })).filter(x => x.p).sort((x, y) => x.p.stats.tier_data.rank - y.p.stats.tier_data.rank).slice(0, 12)
    const out = []
    for (let i = 0; i < adcs.length; i += 4) out.push(...(await Promise.all(adcs.slice(i, i + 4).map(x => stats.synergies(x.id, 'adc', 'support', settings.tier).then(l => l.map(s => ({ adc: x.id, support: s.synergy_champion_id, win: s.win_rate, play: s.play }))).catch(() => [])))).flat())
    if (!out.length) throw new Error('Sem dados de duplas')
    return out.filter(x => x.play >= 300).sort((x, y) => y.win - x.win).slice(0, 20)
  },
  async match(id) {
    if (!state.connected) { const v = games.get()[Number(id)]; if (v) return { ...v, followed: [], challenge: null, old: true }; throw new Error('Esta partida ainda não foi guardada. Abra o LoL para ver os detalhes.') }
    const me = await client.get('/lol-summoner/v1/current-summoner'), g = await client.get(`/lol-match-history/v1/games/${Number(id)}`)
    const t = await client.get(`/lol-match-history/v1/game-timelines/${Number(id)}`).catch(() => null)
    const v = G.matchView(g, t, me, history.get()[me.puuid || String(me.summonerId)] || [], bought.get()[id], settings.csGoal, L.RIFT.includes(g.queueId))
    if (!v) throw new Error('Não achei você nesta partida.')
    keepGame(v, true)
    const all = history.get()[me.puuid || String(me.summonerId)] || []
    return { ...v, followed: v.remake || !v.rift ? [] : E.followed(v, reports.get()[id], settings.csGoal), challenge: all.length && all[0].id === v.id ? E.challenge(all, settings.csGoal) : null }
  },
  async tierlist({ mode, position }) {
    const list = await stats.list(mode, settings.tier, settings.region)
    return list.map(c => {
      const p = mode === 'ranked' ? (c.positions || []).find(x => x.name.toLowerCase() === position) : null
      const s = mode === 'ranked' ? p && p.stats : c.average_stats
      return s && { id: c.id, tier: s.tier_data.tier, rank: s.tier_data.rank, win: s.win_rate, pick: s.pick_rate, ban: s.ban_rate }
    }).filter(Boolean).sort((a, b) => a.rank - b.rank)
  },
  // Escolhe o campeão no LoL. Só roda com o clique do jogador.
  async pick({ id, lock }) {
    if (!catalog.data || !catalog.data.champions[id]) throw new Error('Campeão desconhecido.')
    const session = await client.get('/lol-champ-select/v1/session').catch(() => { throw new Error('A seleção de campeão não está aberta.') }), a = L.pickAction(session)
    if (!a) throw new Error(((session.actions || []).flat()).some(x => x && x.type === 'pick') ? 'Você já confirmou seu campeão.' : 'Neste modo o campeão é escolhido pelo LoL.')
    if (lock && !a.now) throw new Error('Ainda não é a sua vez. Deixei o campeão marcado.')
    const can = await client.get('/lol-champ-select/v1/pickable-champion-ids').catch(() => null)
    if (Array.isArray(can) && can.length && !can.includes(id)) throw new Error('Esse campeão não está disponível agora.')
    await client.request('PATCH', `/lol-champ-select/v1/session/actions/${a.id}`, { championId: id, completed: !!lock }).catch(() => { throw new Error('O LoL não aceitou essa escolha. Tente pelo jogo.') })
    if (state.select) { state.select.championId = id; if (lock) { state.select.locked = true; state.select.pick = null } send() }
  },
  // Marca o banimento no LoL; lock confirma. Só com o clique do jogador.
  async ban({ id, lock }) {
    if (!catalog.data || !catalog.data.champions[id]) throw new Error('Campeão desconhecido.')
    const session = await client.get('/lol-champ-select/v1/session').catch(() => { throw new Error('A seleção de campeão não está aberta.') }), a = L.banAction(session)
    if (!a || !a.now) throw new Error('Agora não é hora de banir.')
    const can = await client.get('/lol-champ-select/v1/bannable-champion-ids').catch(() => null)
    if (Array.isArray(can) && can.length && !can.includes(id)) throw new Error('Esse campeão não pode ser banido agora.')
    await client.request('PATCH', `/lol-champ-select/v1/session/actions/${a.id}`, { championId: id, completed: !!lock }).catch(() => { throw new Error('O LoL não aceitou esse banimento. Tente pelo jogo.') })
    if (state.select && state.select.ban) { if (lock) state.select.ban = null; else state.select.ban.championId = id; send() }
  },
  async wear(id) {
    if (!wearing || !wearing.list.some(s => s.id === id || s.kids.includes(id))) throw new Error('Essa skin não está liberada para você.')
    await client.request('PATCH', '/lol-champ-select/v1/session/my-selection', { selectedSkinId: id }).catch(() => { throw new Error('O LoL não aceitou a skin. Tente pelo jogo.') })
    if (state.select && state.select.gear) { state.select.gear.skin = id; send() }
  },
  async spells([a, b]) {
    const ok = id => catalog.data && catalog.data.spells[id] && (catalog.data.spells[id].modes || []).includes(gameMode)
    if (state.phase !== 'ChampSelect' || a === b || !ok(a) || !ok(b)) throw new Error('Esses feitiços não servem neste modo.')
    await client.request('PATCH', '/lol-champ-select/v1/session/my-selection', { spell1Id: a, spell2Id: b }).catch(() => { throw new Error('O LoL não aceitou esse feitiço. Ele pode exigir um nível maior.') })
    ownSpells = true
    if (state.select && state.select.gear) { state.select.gear.spells = [a, b]; send() }
  },
  async bench(id) {
    if (!state.select || !state.select.gear || !(state.select.gear.bench || []).includes(id)) throw new Error('Esse campeão já saiu do banco.')
    await client.request('POST', `/lol-champ-select/v1/session/bench/swap/${Number(id)}`).catch(() => { throw new Error('Não deu para trocar. Outra pessoa pode ter pego antes.') })
  },
  shelf: readShelf,
  async mastery() { return L.nearMastery(await loadMastery()) },
  async skins(id) {
    if (state.connected) await syncAccount().catch(() => {})
    const a = account.get().me
    if (!a) throw new Error('Conecte sua conta.')
    return { list: L.skinShelf(Number(id), a.skins, L.savedPrices(a.prices, a.at, Date.now())), store: !!a.prices }
  },
  async link() {
    if (state.connected) return syncAccount(true)
    await openRiot(); state.linking = true; send()
  },
  // Vitória e nível de cada campeão na rota principal, para mostrar ao passar o mouse.
  async numbers() {
    return Object.fromEntries((await stats.list('ranked', settings.tier)).map(c => { const p = [...(c.positions || [])].sort((a, b) => b.stats.role_rate - a.stats.role_rate || b.stats.pick_rate - a.stats.pick_rate)[0]; return p && [c.id, { win: p.stats.win_rate, tier: p.stats.tier_data ? p.stats.tier_data.tier : null, position: L.toPosition(p.name) }] }).filter(Boolean))
  },
  async shareCard({ x, y, width, height }) {
    if (![x, y, width, height].every(Number.isFinite) || width < 50 || height < 50) throw new Error('Não consegui copiar o cartão.')
    const i = await win.webContents.capturePage({ x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) })
    if (i.isEmpty()) throw new Error('Não consegui copiar o cartão.')
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([i.toPNG()], { type: 'image/png' }) })])
  },
  async profile() {
    let h = null
    try { h = await syncHistory() } catch { /* mostra o resto mesmo sem histórico */ }
    const me = h ? h.me : await client.get('/lol-summoner/v1/current-summoner')
    const rank = await readRank(me).catch(() => null)
    const matches = h ? h.matches : history.get()[me.puuid || String(me.summonerId)] || []
    recent = matches
    const out = { name: me.gameName, tag: me.tagLine, level: me.summonerLevel, rank, icon: me.profileIconId, elo: (elo.get()[me.puuid || String(me.summonerId)] || []).slice(-200), badges: E.badges(matches, elo.get()[me.puuid || String(me.summonerId)] || []), nemesis: E.nemesis(matches), patterns: E.patterns(matches, settings.csGoal), challenge: E.challenge(matches, settings.csGoal), trails: Object.keys(trails.get()).map(Number), progress: G.progress(matches, rank), total: matches.length, matches: matches.slice(0, 40), historyError: !h, tips: L.coach(matches, settings.csGoal) }
    last.get().profile = out; last.save()
    return out
  },
  setting({ key, value }) {
    if (!Object.hasOwn(SETTINGS, key) || !SETTINGS[key][1](value)) throw new Error(KEYS.includes(key) ? 'Use Ctrl, Alt ou Shift com uma letra ou número, ou uma tecla de F1 a F12.' : 'Ajuste inválido.')
    if (KEYS.includes(key) && KEYS.some(k => k !== key && settings[k] === value)) throw new Error('Esse atalho já é usado em outra função do Nexo.')
    settings[key] = value; saveSettings(); applySetting(key); placeOverlay(); send()
  },
  findUpdate,
  update() {
    if (!pending) return
    if (state.live || ['ChampSelect', 'GameStart', 'InProgress', 'Reconnect'].includes(state.phase)) throw new Error('Termine a partida antes de atualizar.')
    U.install(global.nexo.dir, pending)
    app.relaunch(); app.quit()
  },
  async folder() {
    const r = await dialog.showOpenDialog(win, { properties: ['openDirectory'], title: 'Escolha a pasta League of Legends' })
    if (!r.canceled) { settings.folder = r.filePaths[0]; saveSettings(); send() }
  }
}
ipcMain.handle('call', async (_e, name, arg) => {
  if (!Object.hasOwn(calls, name)) throw new Error('Ação desconhecida')
  try { return { ok: true, value: await calls[name](arg) } } catch (e) { return { ok: false, error: plainError(e) } }
})

let catalogTimer
async function loadCatalog() {
  let ok = true
  if (catalog.cached()) { state.catalogReady = true; state.catalogVersion = catalog.data.version; send() }
  try { await catalog.load(); state.catalogError = null } catch { ok = false; if (!catalog.data) state.catalogError = 'Sem internet para baixar campeões e itens. Vou tentar de novo sozinho.' }
  // Sem internet tenta a cada minuto; com tudo certo, procura patch novo a cada 6 horas.
  clearTimeout(catalogTimer); catalogTimer = setTimeout(loadCatalog, ok ? 6 * 3600e3 : 60e3)
  state.catalogReady = !!catalog.data; state.catalogVersion = catalog.data && catalog.data.version
  setFace().catch(() => {})
  send()
}

app.on('second-instance', () => { if (win) openMain() })
app.on('before-quit', () => { quitting = true })
app.whenReady().then(async () => {
  try {
    const saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))
    for (const k of Object.keys(SETTINGS)) if (SETTINGS[k][1](saved[k])) settings[k] = saved[k]
    if (typeof saved.folder === 'string') settings.folder = saved.folder
    // Quem vem da versão com painel em pé começa com a barra deitada, no canto de cima.
    if (!saved.layout) Object.assign(settings, { spot: null, tipSpot: null, corner: 'left', tipsAt: 'panel' })
    if (saved.mini === true && !saved.style) settings.style = 'min'
  } catch { /* primeira abertura */ }
  catalog = new Catalog(app.getPath('userData')); stats = new Stats(app.getPath('userData')); stats.prune()
  mine = store('minhas'); history = store('historico'); elo = store('elo'); bought = store('compras'); notes = store('notas'); trails = store('trilhas'); last = store('perfil'); reports = store('relatos')
  state.notes = notes.get(); listMatchups()
  { const p = last.get().profile; if (p) recent = p.matches || [] }
  shelves = store('colecao'); account = store('conta'); games = store('partidas')
  // Quem já abriu a Coleção na versão anterior começa com a conta conectada.
  { const o = shelves.get().last, p = last.get().profile; if (!account.get().me && o && o.owned && p) { account.get().me = { id: null, name: p.name, tag: p.tag, level: p.level, at: o.at, owned: o.owned.length, skins: o.owned.map(s => ({ id: s.id, championId: s.championId, name: s.name, ownership: { owned: true } })), prices: null, mastery: [] }; account.save() } }
  showAccount(); if (process.platform === 'win32') app.setAppUserModelId('app.nexo.lol')
  createWindows(); wantAside(); freshIcon()
  registerKeys()
  const auto = () => findUpdate().catch(() => {})
  auto(); setInterval(auto, 30 * 60e3)
  // A leitura do LoL começa já, sem esperar a internet.
  loop(); coinLoop(); await loadCatalog()
})
app.on('will-quit', () => globalShortcut.unregisterAll())
