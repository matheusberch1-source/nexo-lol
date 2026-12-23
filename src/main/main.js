const { app, BrowserWindow, ipcMain, globalShortcut, screen, dialog, Tray, Menu, nativeImage } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const L = require('./logic')
const P = require('./select')
const ICON = require('./icon')
const { Client, Catalog, Stats, live } = require('./sources')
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
  tray: [true, bool], startup: [false, bool], popup: [true, bool], light: [false, bool], welcomed: [false, bool]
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
let mine, history
const state = { phase: null, connected: false, select: null, build: null, buildError: null, imported: null, live: null, players: null, settings, catalogReady: false, catalogError: null, keys: {}, moving: false, cycle: 0, advice: null, version: global.nexo.version, update: null }

const send = () => {
  for (const w of [win, overlay]) {
    if (!w || w.isDestroyed() || (settings.light && w === win && !win.isVisible())) continue
    w.webContents.send('state', state)
  }
}

const buildId = b => `${b.championId}:${b.position}:${b.mode}`
async function getBuild({ championId, position, mode, against, standard }) {
  const pos = L.toPosition(position)
  if (!against && !standard) {
    const all = mine.get(), hit = all[`${championId}:${pos}:${mode}`] || (!pos && mode === 'ranked' && Object.values(all).find(b => b.championId === championId && b.mode === mode))
    if (hit) return hit
  }
  try {
    const b = await stats.build(championId, pos, mode, settings.tier, { against })
    if (against && !b.runes.length) throw Object.assign(new Error('Poucas partidas entre esses dois campeões para montar uma build.'), { few: true })
    return b
  } catch (e) {
    if (e.few) throw e
    if (against) throw new Error('Não consegui buscar esse confronto agora.', { cause: e })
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
  const pages = all[id] ? 1 : 5
  for (let i = 0; i < pages; i++) {
    const h = await client.get(`/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=${i * 20}&endIndex=${i * 20 + 19}`)
    const got = ((h.games && h.games.games) || []).map(L.matchSummary).filter(Boolean)
    all[id] = L.mergeHistory(all[id], got)
    if (got.length < 20) break
  }
  history.save()
  return { me, matches: all[id] || [] }
}
let recent = []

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
  if (changed && state.connected && ['None', 'Lobby', 'EndOfGame', 'ChampSelect'].includes(phase)) syncHistory().then(r => { recent = r.matches; adviceKey = null }).catch(() => {})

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
    state.live = L.liveView(data, settings)
    if (!settings.playerRanks) state.players = null
    else if (!state.players && phase === 'InProgress') { try { state.players = await loadPlayers() } catch { /* tenta de novo depois */ } }
  } else state.live = null
  if (!['ChampSelect', 'InProgress', 'GameStart', 'Reconnect'].includes(phase) && !state.live) { buildKey = null; state.build = null; state.buildError = null; state.imported = null; lastSelection = null }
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
function popUp() {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.showInactive(); win.moveTop()
}
const openMain = () => { if (win.isMinimized()) win.restore(); win.show(); win.focus(); send() }
function createWindows() {
  const icon = nativeImage.createFromDataURL(ICON)
  win = new BrowserWindow({ width: 1180, height: 780, minWidth: 900, minHeight: 600, show: false, backgroundColor: settings.theme === 'light' ? '#f3f5f8' : '#10141b', autoHideMenuBar: true, title: 'Nexo', icon, webPreferences: web })
  win.webContents.once('did-finish-load', () => { global.nexo.ready(); win.webContents.setZoomFactor(settings.font); if (!process.argv.includes('--oculto') || !tray) win.show() })
  win.loadFile(path.join(__dirname, '../ui/index.html'))
  win.on('close', e => { if (tray && settings.tray && !quitting) { e.preventDefault(); win.hide() } })
  win.on('closed', () => app.quit())
  // Sessão separada: o tamanho do texto da janela não pode mudar o do painel.
  overlay = new BrowserWindow({ width: 270, height: 360, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, title: 'Nexo na partida', webPreferences: { ...web, partition: 'persist:painel' } })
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
    const w = Math.round(270 * settings.scale), h = Math.round(360 * settings.scale)
    const [x, y] = settings.spot || [settings.corner === 'left' ? 12 : b.width - w - 12, Math.round(b.height * 0.16)]
    overlay.setBounds({ x: b.x + Math.max(0, Math.min(Math.round(x), b.width - w)), y: b.y + Math.max(0, Math.min(Math.round(y), b.height - 60)), width: w, height: h })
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
    mine.save(); buildKey = null; send()
    return mine.get()[buildId(build)]
  },
  dropMine(build) { delete mine.get()[buildId(build)]; mine.save(); buildKey = null; send() },
  import: importBuild,
  async tierlist({ mode, position }) {
    const list = await stats.list(mode, settings.tier)
    return list.map(c => {
      const p = mode === 'ranked' ? (c.positions || []).find(x => x.name.toLowerCase() === position) : null
      const s = mode === 'ranked' ? p && p.stats : c.average_stats
      return s && { id: c.id, tier: s.tier_data.tier, rank: s.tier_data.rank, win: s.win_rate, pick: s.pick_rate, ban: s.ban_rate }
    }).filter(Boolean).sort((a, b) => a.rank - b.rank)
  },
  async profile() {
    const r = await client.get('/lol-ranked/v1/current-ranked-stats').catch(() => null)
    let h = null
    try { h = await syncHistory() } catch { /* mostra o resto mesmo sem histórico */ }
    const me = h ? h.me : await client.get('/lol-summoner/v1/current-summoner')
    const matches = h ? h.matches : history.get()[me.puuid || String(me.summonerId)] || []
    recent = matches
    return { name: me.gameName, tag: me.tagLine, level: me.summonerLevel, rank: r ? rankOf(r) : null, total: matches.length, matches: matches.slice(0, 40), historyError: !h, tips: L.coach(matches, settings.csGoal) }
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
  mine = store('minhas'); history = store('historico')
  createWindows()
  registerKeys()
  const auto = () => findUpdate().catch(() => {})
  auto(); setInterval(auto, 30 * 60e3)
  await loadCatalog()
  loop()
})
app.on('will-quit', () => globalShortcut.unregisterAll())
