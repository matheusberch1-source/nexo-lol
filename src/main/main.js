const { app, BrowserWindow, ipcMain, globalShortcut, screen, dialog, Tray, Menu, nativeImage, shell } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const L = require('./logic')
const P = require('./select')
const ICON = require('./icon')
const G = require('./post')
const X = require('./patch')
const E = require('./extra')
const K = require('./coach')
const { Client, Catalog, Stats, live, serverStatus } = require('./sources')
const U = require('../updater')

const UPDATE_URL = (!app.isPackaged && process.env.NEXO_UPDATE) || 'https://raw.githubusercontent.com/matheusberch1-source/nexo-lol/main/update/nexo.json'

const bool = v => typeof v === 'boolean', oneOf = (...l) => v => l.includes(v), range = (a, b) => v => typeof v === 'number' && v >= a && v <= b
const isKey = v => typeof v === 'string' && /^((Ctrl|Alt|Shift)\+){1,3}([A-Z0-9]|F([1-9]|1[0-2]))$|^F([1-9]|1[0-2])$/.test(v)
const SETTINGS = {
  autoImport: [false, bool], flashKey: ['F', oneOf('D', 'F')], playerRanks: [false, bool], favs: [[], v => Array.isArray(v) && v.length <= 200 && v.every(Number.isInteger)],
  tier: ['emerald_plus', oneOf('all', 'gold_plus', 'platinum_plus', 'emerald_plus', 'diamond_plus', 'master_plus')],
  csEarly: [6, range(3, 12)], csGoal: [7, range(3, 12)], csLate: [7, range(3, 12)],
  overlay: [true, bool], corner: ['left', oneOf('left', 'right')], display: ['', v => typeof v === 'string'], spot: [null, v => v === null || (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite))],
  scale: [1, range(0.7, 1.6)], opacity: [0.84, range(0.2, 1)], mini: [false, bool], showItems: [true, bool], showExtra: [true, bool], showSkills: [true, bool], showNumbers: [true, bool], hold: [false, bool],
  keyHide: ['Ctrl+Shift+X', isKey], keyCycle: ['Ctrl+Shift+C', isKey], keyHold: ['Ctrl+Shift+Z', isKey],
  theme: ['dark', oneOf('dark', 'light')], accent: ['verde', oneOf('verde', 'dourado', 'roxo', 'vermelho', 'azul')], font: [1, range(1, 1.5)], anim: [true, bool], art: [true, bool],
  tray: [true, bool], startup: [false, bool], popup: [true, bool], recap: [true, bool], region: ['global', oneOf('global', 'br', 'na', 'euw', 'kr', 'lan', 'las', 'jp', 'vn')], light: [false, bool], showTips: [true, bool], showStrong: [true, bool], remind: ['calm', oneOf('off', 'calm', 'normal')], remindSound: [false, bool], champTheme: [false, bool], welcomed: [false, bool]
}
const KEYS = ['keyHide', 'keyCycle', 'keyHold']
const DEFAULTS = { ...Object.fromEntries(Object.entries(SETTINGS).map(([k, v]) => [k, v[0]])), folder: '' }
const settingsFile = () => path.join(app.getPath('userData'), 'config.json')
let settings = { ...DEFAULTS }
const saveSettings = () => fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2))

const client = new Client(() => settings.folder)
let stats, catalog, win, overlay, tray = null
let overlayHidden = false, holdUntil = 0, quitting = false
const store = name => ({
  file: path.join(app.getPath('userData'), name + '.json'), data: null,
  get() { if (!this.data) { try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')) } catch { this.data = {} } } return this.data },
  save() { fs.writeFileSync(this.file, JSON.stringify(this.data)) }
})
let mine, history, elo, bought, notes, trails, last
const state = { phase: null, connected: false, select: null, build: null, buildError: null, imported: null, live: null, players: null, settings, catalogReady: false, catalogError: null, keys: {}, moving: false, cycle: 0, advice: null, finished: null, service: [], notes: {}, matchups: [], foes: null, face: null, version: global.nexo.version, update: null }

const send = () => {
  for (const w of [win, overlay]) {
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

async function importBuild({ build, rune = 0 }) {
  const c = catalog.data && catalog.data.champions[build.championId]
  const name = c ? c.name : 'Build'
  const jobs = [['Runas', () => client.applyRunes(name, build.runes[rune])]]
  if (build.core.length) jobs.push(['Itens', () => client.applyItems(name, build.championId, build.mode, build)])
  if (state.phase === 'ChampSelect') jobs.push(['Feitiços', () => client.applySpells(build.spells, settings.flashKey)])
  const out = []
  for (const [what, run] of jobs) {
    try { await run(); out.push({ what, ok: true }) } catch (e) { out.push({ what, ok: false, error: e.message }) }
  }
  if (state.build && state.build.championId === build.championId && state.build.mode === build.mode) { state.build = build; state.cycle = 0 }
  state.imported = { key: buildId(build), results: out }
  send()
  return out
}

let buildKey = null
async function follow(championId, position, mode, locked) {
  if (!championId || !mode) { buildKey = null; state.build = null; state.buildError = null; return }
  const key = `${championId}:${position}:${mode}:${settings.tier}`
  if (key !== buildKey) {
    buildKey = key; state.cycle = 0; state.build = null; state.buildError = null; state.imported = null; send()
    try {
      const b = await getBuild({ championId, position, mode })
      if (buildKey === key) state.build = b
    } catch (e) {
      if (buildKey === key) { state.buildError = e.message; setTimeout(() => { if (buildKey === key) buildKey = null }, 15000) }
    }
  }
  if (settings.autoImport && locked && state.build && !state.imported && state.phase === 'ChampSelect') await importBuild({ build: state.build })
}

let mastery = { at: 0, list: [] }
async function loadMastery() {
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
// O histórico curto do LoL não diz contra quem você jogou. O Nexo abre poucas partidas por vez para descobrir.
let learning = false
async function learnFoes(me, list) {
  if (learning) return
  learning = true
  try {
    for (const m of list.filter(x => x.rift && !x.remake && x.foe === undefined).slice(0, 12)) {
      const g = await client.get(`/lol-match-history/v1/games/${m.id}`), v = G.matchView(g, null, me, [], [], 7, true)
      m.foe = v && v.lane ? v.lane.rival.championId : null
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
  if (time < game.time) game = { id: game.id, bag: null, buys: [] }
  game.time = time
  const bag = {}
  for (const i of me.items || []) bag[i.itemID] = (bag[i.itemID] || 0) + (i.count || 1)
  if (game.bag) for (const id in bag) for (let n = game.bag[id] || 0; n < bag[id]; n++) game.buys.push({ m: Math.floor(time / 60), id: Number(id) })
  else game.buys = Object.keys(bag).map(id => ({ m: Math.floor(time / 60), id: Number(id) }))
  game.bag = bag
}
async function matchEnded(id) {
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

// Guarda quando a pontuação de visão do jogador subiu pela última vez.
let sight = { score: -1, at: 0 }
function coachNow(data, me, champ, mode) {
  const time = data.gameData.gameTime, cat = catalog.data, s = me.scores, score = Math.floor(s.wardScore || 0)
  if (score > sight.score || time < sight.at) sight = { score, at: time }
  const line = mode === 'ranked' && !state.live.support ? K.farm(s.creepScore, time, settings) : null
  const find = p => { const k = String(p.rawChampionName || '').split('_').pop().toLowerCase(); return Object.values(cat.champions).find(c => c.key.toLowerCase() === k || c.name === p.championName) }
  const enemies = data.allPlayers.filter(p => p.team && me.team && p.team !== me.team).map(p => ({ champ: find(p), k: (p.scores || {}).kills || 0, d: (p.scores || {}).deaths || 0, a: (p.scores || {}).assists || 0 }))
  Object.assign(state.live, {
    farm: line, vision: mode === 'ranked' ? score : null,
    tip: settings.showTips ? K.tip({ me, gold: data.activePlayer.currentGold || 0, time, mode, blind: time - sight.at, line }) : null,
    strong: settings.showStrong && ['ranked', 'aram'].includes(mode) ? K.strong(enemies, champ, cat.items, (me.items || []).map(i => i.itemID)) : null
  })
}

let selectMode = null, lastSelection = null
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
  if (phase === 'InProgress' && !game.id) game.id = ((await client.get('/lol-gameflow/v1/session').catch(() => ({}))).gameData || {}).gameId || null
  if (game.id && ['WaitingForStats', 'PreEndOfGame', 'EndOfGame', 'Lobby', 'None', 'Matchmaking'].includes(phase)) { const id = game.id; game.id = null; matchEnded(id).catch(() => {}) }
  checkService().catch(() => {})
  if (changed && state.connected && ['None', 'Lobby', 'EndOfGame', 'ChampSelect'].includes(phase)) syncHistory().then(r => { recent = r.matches; adviceKey = null; return readRank(r.me) }).catch(() => {})

  if (phase === 'ChampSelect') {
    try {
      if (changed || !selectMode) selectMode = L.modeOf((await client.get('/lol-gameflow/v1/session')).map.gameMode) || 'other'
      const pure = L.selectionOf(await client.get('/lol-champ-select/v1/session'))
      state.select = pure && { ...pure }
      if (state.select) {
        lastSelection = { ...state.select, mode: selectMode }
        state.select.mode = selectMode
        advise(pure, selectMode).catch(() => {})
        await follow(state.select.championId, state.select.position, selectMode === 'other' ? null : selectMode, state.select.locked)
      }
    } catch { /* a seleção pode fechar entre as consultas */ }
    const seen = (state.select && state.select.enemies) || []
    state.foes = catalog.data ? E.foes(seen, catalog.data.champions) : null
  } else { state.select = null; selectMode = null; adviceKey = null; state.advice = null }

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
      await follow(champ.id, known, mode, false)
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
  } else state.live = null
  if (!['ChampSelect', 'InProgress', 'GameStart', 'Reconnect'].includes(phase) && !state.live) { buildKey = null; state.build = null; state.buildError = null; state.imported = null; lastSelection = null; state.foes = null }
  placeOverlay()
  send()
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
async function loop() {
  try { await tick() } catch (e) { console.error(e) }
  setTimeout(loop, state.live || state.phase === 'ChampSelect' ? (settings.light ? 2500 : 1000) : 3000)
}

const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
function lockdown(w) {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', e => e.preventDefault())
}
const barLook = () => (settings.theme === 'light' ? { color: '#f2f4f8', symbolColor: '#3c4657', height: 40 } : { color: '#0b0d12', symbolColor: '#aab3c5', height: 40 })
const bar = () => { try { win.setTitleBarOverlay(barLook()) } catch { /* sistema sem essa barra */ } }
function popUp() {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.showInactive(); win.moveTop()
}
const openMain = () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); send() }
function createWindows() {
  const icon = nativeImage.createFromDataURL(ICON)
  win = new BrowserWindow({ width: 1280, height: 820, minWidth: 960, minHeight: 620, show: false, backgroundColor: settings.theme === 'light' ? '#f2f4f8' : '#0b0d12', autoHideMenuBar: true, titleBarStyle: 'hidden', titleBarOverlay: barLook(), title: 'Nexo', icon, webPreferences: web })
  win.webContents.once('did-finish-load', () => { global.nexo.ready(); win.webContents.setZoomFactor(settings.font); if (!process.argv.includes('--oculto') || !tray) win.show() })
  win.loadFile(path.join(__dirname, '../ui/index.html'))
  win.on('close', e => { if (tray && settings.tray && !quitting) { e.preventDefault(); win.hide() } })
  win.on('closed', () => app.quit())
  // Sessão separada: o tamanho do texto da janela não pode mudar o do painel.
  overlay = new BrowserWindow({ width: 290, height: 660, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, title: 'Nexo na partida', webPreferences: { ...web, partition: 'persist:painel' } })
  overlay.setIgnoreMouseEvents(true)
  overlay.setAlwaysOnTop(true, 'screen-saver')
  overlay.loadFile(path.join(__dirname, '../ui/overlay.html'))
  lockdown(win); lockdown(overlay)
  try {
    tray = new Tray(icon.resize({ width: 16, height: 16 }))
    tray.setToolTip('Nexo')
    tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Abrir o Nexo', click: openMain }, { label: 'Sair', click: () => app.quit() }]))
    tray.on('click', openMain)
  } catch { tray = null }
}

const display = () => screen.getAllDisplays().find(d => String(d.id) === settings.display) || screen.getPrimaryDisplay()
function placeOverlay() {
  if (!overlay || overlay.isDestroyed()) return
  const wanted = settings.hold ? Date.now() < holdUntil : !overlayHidden
  const show = state.moving || (settings.overlay && wanted && !!state.live)
  if (!show) { if (overlay.isVisible()) overlay.hide(); return }
  if (!state.moving || !overlay.isVisible()) {
    const { bounds: b } = display()
    const w = Math.round(290 * settings.scale), h = Math.min(b.height, Math.round(660 * settings.scale))
    const [x, y] = settings.spot || [settings.corner === 'left' ? 12 : b.width - w - 12, Math.round(b.height * 0.16)]
    overlay.setBounds({ x: b.x + Math.max(0, Math.min(Math.round(x), b.width - w)), y: b.y + Math.max(0, Math.min(Math.round(y), settings.spot ? b.height - 60 : b.height - h)), width: w, height: h })
    overlay.webContents.setZoomFactor(settings.scale)
  }
  if (!overlay.isVisible()) overlay.showInactive()
}
function movePanel(on) {
  if (!on && state.moving) {
    const o = overlay.getBounds(), d = screen.getDisplayMatching(o)
    settings.spot = [o.x - d.bounds.x, o.y - d.bounds.y]
    settings.display = d.id === screen.getPrimaryDisplay().id ? '' : String(d.id)
    saveSettings()
  }
  state.moving = !!on
  overlay.setIgnoreMouseEvents(!on)
  placeOverlay(); send()
}

const cycle = () => { const n = state.build ? state.build.core.length : 0; if (n) { state.cycle = (state.cycle + 1) % n; send() } }
// O Windows repete o atalho enquanto a tecla fica apertada; o painel some pouco depois da última repetição.
let holdTimer
const holding = () => { holdUntil = Date.now() + 900; placeOverlay(); clearTimeout(holdTimer); holdTimer = setTimeout(placeOverlay, 920) }
function registerKeys() {
  globalShortcut.unregisterAll()
  const act = { keyHide: () => { overlayHidden = !overlayHidden; placeOverlay() }, keyCycle: cycle, keyHold: holding }
  for (const k of KEYS) {
    if (k === (settings.hold ? 'keyHide' : 'keyHold')) { state.keys[k] = true; continue }
    try { state.keys[k] = globalShortcut.register(settings[k], act[k]) } catch { state.keys[k] = false }
  }
}
function applySetting(key) {
  if (KEYS.includes(key) || key === 'hold') registerKeys()
  if (key === 'corner' || key === 'display') { settings.spot = null; saveSettings() }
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
    const me = await client.get('/lol-summoner/v1/current-summoner'), g = await client.get(`/lol-match-history/v1/games/${Number(id)}`)
    const t = await client.get(`/lol-match-history/v1/game-timelines/${Number(id)}`).catch(() => null)
    const v = G.matchView(g, t, me, history.get()[me.puuid || String(me.summonerId)] || [], bought.get()[id], settings.csGoal, L.RIFT.includes(g.queueId))
    if (!v) throw new Error('Não achei você nesta partida.')
    return v
  },
  async tierlist({ mode, position }) {
    const list = await stats.list(mode, settings.tier, settings.region)
    return list.map(c => {
      const p = mode === 'ranked' ? (c.positions || []).find(x => x.name.toLowerCase() === position) : null
      const s = mode === 'ranked' ? p && p.stats : c.average_stats
      return s && { id: c.id, tier: s.tier_data.tier, rank: s.tier_data.rank, win: s.win_rate, pick: s.pick_rate, ban: s.ban_rate }
    }).filter(Boolean).sort((a, b) => a.rank - b.rank)
  },
  async profile() {
    let h = null
    try { h = await syncHistory() } catch { /* mostra o resto mesmo sem histórico */ }
    const me = h ? h.me : await client.get('/lol-summoner/v1/current-summoner')
    const rank = await readRank(me).catch(() => null)
    const matches = h ? h.matches : history.get()[me.puuid || String(me.summonerId)] || []
    recent = matches
    const out = { name: me.gameName, tag: me.tagLine, level: me.summonerLevel, rank, icon: me.profileIconId, elo: (elo.get()[me.puuid || String(me.summonerId)] || []).slice(-200), badges: E.badges(matches, elo.get()[me.puuid || String(me.summonerId)] || []), nemesis: E.nemesis(matches), trails: Object.keys(trails.get()).map(Number), progress: G.progress(matches, rank), total: matches.length, matches: matches.slice(0, 40), historyError: !h, tips: L.coach(matches, settings.csGoal) }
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
  try { return { ok: true, value: await calls[name](arg) } } catch (e) { return { ok: false, error: e.message } }
})

async function loadCatalog() {
  state.catalogError = null
  try { await catalog.load() } catch { if (!catalog.data) state.catalogError = 'Sem internet para baixar campeões e itens.' }
  state.catalogReady = !!catalog.data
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
  } catch { /* primeira abertura */ }
  catalog = new Catalog(app.getPath('userData')); stats = new Stats(app.getPath('userData')); stats.prune()
  mine = store('minhas'); history = store('historico'); elo = store('elo'); bought = store('compras'); notes = store('notas'); trails = store('trilhas'); last = store('perfil')
  state.notes = notes.get(); listMatchups()
  { const p = last.get().profile; if (p) recent = p.matches || [] }
  createWindows()
  registerKeys()
  const auto = () => findUpdate().catch(() => {})
  auto(); setInterval(auto, 30 * 60e3)
  await loadCatalog()
  loop()
})
app.on('will-quit', () => globalShortcut.unregisterAll())
