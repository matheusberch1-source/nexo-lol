const { app, BrowserWindow, ipcMain, globalShortcut, screen, dialog } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const L = require('./logic')
const { Client, Catalog, Stats, live } = require('./sources')
const U = require('../updater')

const UPDATE_URL = (!app.isPackaged && process.env.NEXO_UPDATE) || 'https://raw.githubusercontent.com/matheusberch1-source/nexo-lol/main/update/nexo.json'

const HOTKEY = 'CommandOrControl+Shift+X'
const DEFAULTS = { autoImport: false, flashKey: 'F', tier: 'emerald_plus', csGoal: 7, overlay: true, playerRanks: false, corner: 'left', scale: 1, folder: '' }
const ALLOWED = {
  autoImport: v => typeof v === 'boolean', overlay: v => typeof v === 'boolean', playerRanks: v => typeof v === 'boolean',
  flashKey: v => ['D', 'F'].includes(v), corner: v => ['left', 'right'].includes(v),
  tier: v => ['all', 'gold_plus', 'platinum_plus', 'emerald_plus', 'diamond_plus', 'master_plus'].includes(v),
  csGoal: v => v >= 3 && v <= 12, scale: v => v >= 0.7 && v <= 1.6
}
const settingsFile = () => path.join(app.getPath('userData'), 'config.json')
let settings = { ...DEFAULTS }
const saveSettings = () => fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2))

const client = new Client(() => settings.folder)
const stats = new Stats()
let catalog, win, overlay
let overlayHidden = false
const state = { phase: null, connected: false, select: null, build: null, buildError: null, imported: null, live: null, players: null, settings, catalogReady: false, catalogError: null, hotkeyOk: true, version: global.nexo.version, update: null }

const send = () => { for (const w of [win, overlay]) if (w && !w.isDestroyed()) w.webContents.send('state', state) }

async function getBuild({ championId, position, mode }) {
  const pos = L.toPosition(position)
  try { return await stats.build(championId, pos, mode, settings.tier) } catch (e) {
    try {
      const pages = await client.officialRunes(championId, pos, mode)
      if (pages.length) return { source: 'Riot', championId, position: pos, mode, stats: null, runes: pages, spells: pages[0].spells, core: [], last: [], skills: [], skillMax: [], counters: [] }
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
  state.imported = { key: `${build.championId}:${build.position}:${build.mode}`, results: out }
  send()
  return out
}

let buildKey = null
async function follow(championId, position, mode, locked) {
  if (!championId || !mode) { buildKey = null; state.build = null; state.buildError = null; return }
  const key = `${championId}:${position}:${mode}:${settings.tier}`
  if (key !== buildKey) {
    buildKey = key; state.build = null; state.buildError = null; state.imported = null; send()
    try {
      const b = await getBuild({ championId, position, mode })
      if (buildKey === key) state.build = b
    } catch (e) {
      if (buildKey === key) { state.buildError = e.message; setTimeout(() => { if (buildKey === key) buildKey = null }, 15000) }
    }
  }
  if (settings.autoImport && locked && state.build && !state.imported && state.phase === 'ChampSelect') await importBuild({ build: state.build })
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

  if (phase === 'ChampSelect') {
    try {
      if (changed || !selectMode) selectMode = L.modeOf((await client.get('/lol-gameflow/v1/session')).map.gameMode) || 'other'
      state.select = L.selectionOf(await client.get('/lol-champ-select/v1/session'))
      if (state.select) {
        lastSelection = { ...state.select, mode: selectMode }
        state.select.mode = selectMode
        await follow(state.select.championId, state.select.position, selectMode === 'other' ? null : selectMode, state.select.locked)
      }
    } catch { /* a seleção pode fechar entre as consultas */ }
  } else { state.select = null; selectMode = null }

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
    state.live = L.liveView(data, settings.csGoal)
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
  setTimeout(loop, state.live || state.phase === 'ChampSelect' ? 1000 : 3000)
}

const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false }
function lockdown(w) {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', e => e.preventDefault())
}
function createWindows() {
  win = new BrowserWindow({ width: 1180, height: 780, minWidth: 900, minHeight: 600, backgroundColor: '#10141b', autoHideMenuBar: true, title: 'Nexo', webPreferences: web })
  win.webContents.once('did-finish-load', () => global.nexo.ready())
  win.loadFile(path.join(__dirname, '../ui/index.html'))
  win.on('closed', () => app.quit())
  overlay = new BrowserWindow({ width: 270, height: 330, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, title: 'Nexo na partida', webPreferences: web })
  overlay.setIgnoreMouseEvents(true)
  overlay.setAlwaysOnTop(true, 'screen-saver')
  overlay.loadFile(path.join(__dirname, '../ui/overlay.html'))
  lockdown(win); lockdown(overlay)
}
function placeOverlay() {
  if (!overlay || overlay.isDestroyed()) return
  const show = settings.overlay && !overlayHidden && !!state.live
  if (!show) { if (overlay.isVisible()) overlay.hide(); return }
  const { bounds: b } = screen.getPrimaryDisplay()
  const w = Math.round(270 * settings.scale), h = Math.round(330 * settings.scale)
  overlay.setBounds({ x: settings.corner === 'left' ? b.x + 12 : b.x + b.width - w - 12, y: b.y + Math.round(b.height * 0.16), width: w, height: h })
  overlay.webContents.setZoomFactor(settings.scale)
  if (!overlay.isVisible()) overlay.showInactive()
}

const calls = {
  state: () => state,
  catalog: () => catalog.data,
  retryCatalog: () => loadCatalog(),
  build: getBuild,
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
    const me = await client.get('/lol-summoner/v1/current-summoner')
    const [r, h] = await Promise.allSettled([client.get('/lol-ranked/v1/current-ranked-stats'), client.get('/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=19')])
    const games = h.value && h.value.games ? h.value.games.games : []
    const matches = games.map(L.matchSummary).filter(Boolean).sort((a, b) => b.when - a.when)
    return { name: me.gameName, tag: me.tagLine, level: me.summonerLevel, rank: r.value ? rankOf(r.value) : null, matches, historyError: h.status === 'rejected', tips: L.coach(matches, settings.csGoal) }
  },
  setting({ key, value }) {
    if (!Object.hasOwn(ALLOWED, key) || !ALLOWED[key](value)) return
    settings[key] = value; saveSettings(); placeOverlay(); send()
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

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } })
app.whenReady().then(async () => {
  try {
    const saved = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))
    for (const k of Object.keys(ALLOWED)) if (ALLOWED[k](saved[k])) settings[k] = saved[k]
    if (typeof saved.folder === 'string') settings.folder = saved.folder
  } catch { /* primeira abertura */ }
  catalog = new Catalog(app.getPath('userData'))
  createWindows()
  state.hotkeyOk = globalShortcut.register(HOTKEY, () => { overlayHidden = !overlayHidden; placeOverlay() })
  const auto = () => findUpdate().catch(() => {})
  auto(); setInterval(auto, 30 * 60e3)
  await loadCatalog()
  loop()
})
app.on('will-quit', () => globalShortcut.unregisterAll())
