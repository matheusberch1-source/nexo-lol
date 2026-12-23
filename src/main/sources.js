// Acesso às fontes: cliente do LoL, partida ao vivo, Data Dragon e OP.GG.
const fs = require('node:fs')
const path = require('node:path')
const https = require('node:https')
const L = require('./logic')

const DDRAGON = process.env.NEXO_DDRAGON || 'https://ddragon.leagueoflegends.com'
const STATS = process.env.NEXO_STATS || 'https://lol-api-champion.op.gg'
const LIVE_PORT = Number(process.env.NEXO_LIVE_PORT || 2999)

// O jogo usa um certificado próprio. A checagem só é dispensada em 127.0.0.1.
const agent = new https.Agent({ rejectUnauthorized: false, keepAlive: true, maxSockets: 6 })
function local({ port, method = 'GET', url, body, auth, timeout = 5000 }) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : JSON.stringify(body)
    const headers = { Accept: 'application/json' }
    if (data) { headers['Content-Type'] = 'application/json'; headers['Content-Length'] = Buffer.byteLength(data) }
    if (auth) headers.Authorization = 'Basic ' + Buffer.from('riot:' + auth).toString('base64')
    const req = https.request({ host: '127.0.0.1', port, method, path: url, headers, agent, timeout }, res => {
      const chunks = []
      res.on('data', c => chunks.push(c))
      res.on('error', reject)
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8')
        let json = null
        try { json = text ? JSON.parse(text) : null } catch { /* resposta sem JSON */ }
        if (res.statusCode >= 200 && res.statusCode < 300) return resolve(json)
        reject(Object.assign(new Error((json && json.message) || `HTTP ${res.statusCode}`), { status: res.statusCode }))
      })
    })
    req.on('timeout', () => req.destroy(new Error('Tempo esgotado')))
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}

class Client {
  constructor(getFolder) { this.getFolder = getFolder; this.cred = null }
  folders() {
    const list = [process.env.NEXO_LOL_DIR, this.getFolder()]
    try {
      const f = path.join(process.env.ProgramData || 'C:\\ProgramData', 'Riot Games', 'Metadata', 'league_of_legends.live', 'league_of_legends.live.product_settings.yaml')
      list.push(L.installPathFromYaml(fs.readFileSync(f, 'utf8')))
    } catch { /* arquivo da Riot ausente */ }
    for (const d of 'CDEFG') list.push(`${d}:\\Riot Games\\League of Legends`)
    return [...new Set(list.filter(Boolean))]
  }
  findCredentials() {
    for (const dir of this.folders()) {
      try {
        const c = L.parseLockfile(fs.readFileSync(path.join(dir, 'lockfile'), 'utf8'))
        if (c) return c
      } catch { /* cliente fechado nesta pasta */ }
    }
    return null
  }
  async phase() {
    this.cred = this.findCredentials()
    if (!this.cred) return null
    try { return await this.get('/lol-gameflow/v1/gameflow-phase') } catch { return null }
  }
  request(method, url, body) {
    if (!this.cred) return Promise.reject(new Error('Abra o cliente do LoL.'))
    return local({ port: this.cred.port, auth: this.cred.password, method, url, body })
  }
  get(url) { return this.request('GET', url) }

  async applyRunes(name, rune) {
    const pages = await this.get('/lol-perks/v1/pages')
    const mine = pages.find(p => L.isOurs(p.name))
    const page = L.runePage(name, rune)
    if (mine) {
      await this.request('PUT', `/lol-perks/v1/pages/${mine.id}`, { ...page, id: mine.id })
      await this.request('PUT', '/lol-perks/v1/currentpage', mine.id)
      return
    }
    try { await this.request('POST', '/lol-perks/v1/pages', page) } catch (e) {
      if (/max/i.test(e.message)) throw new Error('Suas páginas de runas estão cheias. Apague uma no LoL e tente de novo.')
      throw e
    }
  }
  async applyItems(name, championId, mode, build) {
    const me = await this.get('/lol-summoner/v1/current-summoner')
    const url = `/lol-item-sets/v1/item-sets/${me.summonerId}/sets`
    const cur = await this.get(url)
    if (!cur || !Array.isArray(cur.itemSets)) throw new Error('Não consegui ler suas listas de itens.')
    await this.request('PUT', url, { ...cur, itemSets: L.mergeSets(cur.itemSets, L.itemSet(name, championId, mode, build)) })
  }
  applySpells(ids, flashKey) {
    const o = L.orderSpells(ids, flashKey)
    if (!o) return Promise.reject(new Error('Feitiços sem dados.'))
    return this.request('PATCH', '/lol-champ-select/v1/session/my-selection', { spell1Id: o[0], spell2Id: o[1] })
  }
  async officialRunes(championId, position, mode) {
    const pos = { mid: 'MIDDLE', adc: 'BOTTOM', support: 'UTILITY', top: 'TOP', jungle: 'JUNGLE' }[position] || 'NONE'
    const list = await this.get(`/lol-perks/v1/recommended-pages/champion/${championId}/position/${pos}/map/${mode === 'aram' ? 12 : 11}`)
    return (list || []).slice(0, 3).map(p => ({
      primary: p.primaryPerkStyleId, sub: p.secondaryPerkStyleId, perks: p.perks.map(x => x.id), spells: p.summonerSpellIds || []
    }))
  }
}

const live = () => local({ port: LIVE_PORT, url: '/liveclientdata/allgamedata', timeout: 2500 })

async function web(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000) })
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status })
  return r.json()
}

class Catalog {
  constructor(dir) { this.file = path.join(dir, 'catalogo.json'); this.data = null }
  async load() {
    try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')) } catch { /* primeira abertura */ }
    const [version] = await web(`${DDRAGON}/api/versions.json`)
    if (this.data && this.data.version === version) return this.data
    const base = `${DDRAGON}/cdn/${version}`
    const [ch, it, ru, sp] = await Promise.all(['champion', 'item', 'runesReforged', 'summoner'].map(n => web(`${base}/data/pt_BR/${n}.json`)))
    const champions = {}, items = {}, runes = {}, spells = {}
    for (const c of Object.values(ch.data)) champions[c.key] = { id: Number(c.key), key: c.id, name: c.name, img: `${base}/img/champion/${c.image.full}` }
    for (const [id, i] of Object.entries(it.data)) items[id] = { name: i.name, total: i.gold.total, from: i.from || [], boots: (i.tags || []).includes('Boots'), img: `${base}/img/item/${i.image.full}` }
    for (const s of ru) {
      runes[s.id] = { name: s.name, img: `${DDRAGON}/cdn/img/${s.icon}` }
      s.slots.forEach((slot, n) => slot.runes.forEach(r => { runes[r.id] = { name: r.name, img: `${DDRAGON}/cdn/img/${r.icon}`, keystone: n === 0 } }))
    }
    for (const s of Object.values(sp.data)) spells[s.key] = { name: s.name, img: `${base}/img/spell/${s.image.full}` }
    this.data = { version, champions, items, runes, spells }
    fs.writeFileSync(this.file, JSON.stringify(this.data))
    return this.data
  }
}

class Stats {
  constructor() { this.cache = new Map() }
  async get(url) {
    const hit = this.cache.get(url)
    if (hit && Date.now() - hit.at < 3600e3) return hit.v
    const v = await web(STATS + url)
    this.cache.set(url, { at: Date.now(), v })
    return v
  }
  async list(mode, tier) {
    const r = await this.get(`/api/global/champions/${mode}?tier=${mode === 'ranked' ? tier : 'all'}`)
    return r.data
  }
  async build(championId, position, mode, tier) {
    let pos = position
    if (mode === 'ranked') {
      if (!pos) pos = L.mainPosition((await this.list(mode, tier)).find(c => c.id === championId))
    } else pos = 'none'
    const r = await this.get(`/api/global/champions/${mode}/${championId}/${pos}?tier=${mode === 'ranked' ? tier : 'all'}`)
    return { ...L.normalizeBuild(r.data, r.meta), championId, position: mode === 'ranked' ? pos : null, mode }
  }
}

module.exports = { Client, Catalog, Stats, live }
