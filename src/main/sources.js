// Acesso às fontes: cliente do LoL, partida ao vivo, Data Dragon e OP.GG.
const fs = require('node:fs')
const path = require('node:path')
const https = require('node:https')
const crypto = require('node:crypto')
const L = require('./logic')
const X = require('./patch')
const Q = require('./second')

const DDRAGON = process.env.NEXO_DDRAGON || 'https://ddragon.leagueoflegends.com'
const STATS = process.env.NEXO_STATS || 'https://lol-api-champion.op.gg'
const STATS2 = process.env.NEXO_STATS2 || 'https://mlol.qt.qq.com'
const STATUS = process.env.NEXO_STATUS || 'https://lol.secure.dyn.riotcdn.net/channels/public/x/status'
const LIVE_PORT = Number(process.env.NEXO_LIVE_PORT || 2999)

// O jogo usa um certificado próprio. A checagem só é dispensada em 127.0.0.1.
const plain = t => String(t || '').replace(/<br\s*\/?>|<\/li>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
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
    const old = this.cred
    this.cred = this.findCredentials()
    if (!this.cred) { this.last = null; return null }
    if (old && (old.port !== this.cred.port || old.password !== this.cred.password)) this.last = null
    // Uma ou duas respostas perdidas não contam como LoL fechado: a seleção não pode reiniciar por isso.
    try { this.last = await this.get('/lol-gameflow/v1/gameflow-phase'); this.misses = 0 } catch { this.misses = (this.misses || 0) + 1; if (this.misses > 2) this.last = null }
    return this.last ?? null
  }
  request(method, url, body, timeout) {
    if (!this.cred) return Promise.reject(new Error('Abra o cliente do LoL.'))
    return local({ port: this.cred.port, auth: this.cred.password, method, url, body, timeout })
  }
  get(url, timeout) { return this.request('GET', url, undefined, timeout) }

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
const liveGold = () => local({ port: LIVE_PORT, url: '/liveclientdata/activeplayer', timeout: 1000 })
const liveStats = () => local({ port: LIVE_PORT, url: '/liveclientdata/gamestats', timeout: 1000 })
const liveEvents = () => local({ port: LIVE_PORT, url: '/liveclientdata/eventdata', timeout: 1000 })

async function web(url, ms = 12000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) })
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status })
  return r.json()
}

// O que o item faz por você, em poucas palavras.
function whyItem(tags, desc) {
  const has = t => tags.includes(t), hurt = has('Damage') || has('SpellDamage') || has('AttackSpeed') || has('CriticalStrike')
  const l = [
    /Feridas Dolorosas/i.test(desc) && 'corta a cura', has('MagicPenetration') && 'fura resistência mágica', has('ArmorPenetration') && 'fura armadura',
    has('Armor') && 'segura dano físico', (has('SpellBlock') || has('MagicResist')) && 'segura dano mágico', has('Tenacity') && 'menos tempo preso', has('CriticalStrike') && 'mais crítico',
    (has('LifeSteal') || has('SpellVamp')) && 'recupera vida', has('AttackSpeed') && 'ataca mais rápido', has('SpellDamage') && 'mais dano mágico', has('Damage') && 'mais dano físico', !hurt && has('Health') && 'mais vida', (has('AbilityHaste') || has('CooldownReduction')) && 'habilidades voltam antes', has('Boots') && 'mais velocidade'
  ].filter(Boolean)
  return l.slice(0, 2).join(' e ')
}
const SCHEMA = 6
class Catalog {
  constructor(dir) { this.file = path.join(dir, 'catalogo.json'); this.data = null }
  cached() {
    if (!this.data) { try { const d = JSON.parse(fs.readFileSync(this.file, 'utf8')); if (d && d.schema === SCHEMA) this.data = d } catch { /* primeira abertura */ } }
    return this.data
  }
  async load() {
    this.cached()
    const [version] = await web(`${DDRAGON}/api/versions.json`)
    if (this.data && this.data.version === version && this.data.schema === SCHEMA) return this.data
    const base = `${DDRAGON}/cdn/${version}`
    const [ch, it, ru, sp] = await Promise.all(['champion', 'item', 'runesReforged', 'summoner'].map(n => web(`${base}/data/pt_BR/${n}.json`, 45000)))
    const champions = {}, items = {}, runes = {}, spells = {}, trees = ru.map(s => ({ id: s.id, slots: s.slots.map(x => x.runes.map(r => r.id)) }))
    for (const c of Object.values(ch.data)) champions[c.key] = { id: Number(c.key), key: c.id, name: c.name, title: c.title || '', tags: c.tags || [], attack: (c.info || {}).attack || 0, magic: (c.info || {}).magic || 0, difficulty: (c.info || {}).difficulty || 0, img: `${base}/img/champion/${c.image.full}`, art: `${DDRAGON}/cdn/img/champion/splash/${c.id}_0.jpg`, card: `${DDRAGON}/cdn/img/champion/loading/${c.id}_0.jpg` }
    for (const [id, i] of Object.entries(it.data)) items[id] = { name: i.name, total: i.gold.total, why: whyItem(i.tags || [], plain(i.description)), from: (i.from || []).map(Number), tags: i.tags || [], desc: plain(i.description), final: !!(i.maps && i.maps['11']) && i.gold.purchasable !== false && i.inStore !== false && !(i.into || []).length && !i.requiredChampion && i.gold.total >= 2000, img: `${base}/img/item/${i.image.full}` }
    for (const s of ru) {
      runes[s.id] = { name: s.name, img: `${DDRAGON}/cdn/img/${s.icon}` }
      s.slots.forEach((slot, n) => slot.runes.forEach(r => { runes[r.id] = { name: r.name, desc: plain(r.longDesc), img: `${DDRAGON}/cdn/img/${r.icon}`, keystone: n === 0 } }))
    }
    for (const s of Object.values(sp.data)) spells[s.key] = { modes: s.modes || [], name: s.name, img: `${base}/img/spell/${s.image.full}` }
    this.data = { schema: SCHEMA, map: `${base}/img/map/map11.png`, version, champions, items, runes, spells, trees }
    this.details = new Map()
    try { fs.writeFileSync(this.file, JSON.stringify(this.data)) } catch { /* disco cheio não impede o uso */ }
    return this.data
  }
  async champion(id) {
    this.details ||= new Map()
    if (this.details.has(id)) return this.details.get(id)
    const c = this.data.champions[id], base = `${DDRAGON}/cdn/${this.data.version}`
    const d = (await web(`${base}/data/pt_BR/champion/${c.key}.json`)).data[c.key]
    const out = {
      id, skins: (d.skins || []).filter(s => !s.parentSkin).map(s => ({ num: s.num, name: s.num ? s.name : 'Clássico' })), tips: (d.allytips || []).map(plain), against: (d.enemytips || []).map(plain),
      passive: { name: d.passive.name, desc: plain(d.passive.description), img: `${base}/img/passive/${d.passive.image.full}` },
      spells: d.spells.map((s, i) => ({ key: 'QWER'[i], name: s.name, desc: plain(s.description), cooldown: s.cooldownBurn, cost: s.costBurn, range: s.rangeBurn, img: `${base}/img/spell/${s.image.full}` }))
    }
    this.details.set(id, out)
    return out
  }
  async patch() {
    const versions = await web(`${DDRAGON}/api/versions.json`), now = versions[0], before = X.previous(versions)
    const file = path.join(path.dirname(this.file), 'patch.json')
    try { const s = JSON.parse(fs.readFileSync(file, 'utf8')); if (s.now === now && s.before === before) return s } catch { /* primeira comparação */ }
    const get = (v, n) => web(`${DDRAGON}/cdn/${v}/data/pt_BR/${n}.json`, 60000)
    const [a, b, c, d] = await Promise.all([get(before, 'championFull'), get(now, 'championFull'), get(before, 'item'), get(now, 'item')])
    const out = { now, before, champions: X.champions(a.data, b.data), items: X.items(c.data, d.data) }
    fs.writeFileSync(file, JSON.stringify(out))
    return out
  }
}

const PLATFORM = { BR: 'br1', NA: 'na1', EUW: 'euw1', EUNE: 'eun1', LAN: 'la1', LAS: 'la2', LA1: 'la1', LA2: 'la2', OCE: 'oc1', OC1: 'oc1', KR: 'kr', JP: 'jp1', TR: 'tr1', RU: 'ru' }
async function serverStatus(region) {
  const id = PLATFORM[String(region || 'BR').toUpperCase()]
  if (!id) return []
  const s = await web(`${STATUS}/${id}.json`)
  const text = l => { const t = (l || []).find(x => /^pt/i.test(x.locale)) || (l || []).find(x => /^en/i.test(x.locale)) || (l || [])[0]; return t ? plain(t.content) : '' }
  return [...(s.incidents || []).map(x => [x, 'Problema']), ...(s.maintenances || []).map(x => [x, x.maintenance_status === 'scheduled' ? 'Manutenção marcada' : 'Manutenção'])]
    .map(([x, kind]) => ({ kind, title: text(x.titles), more: text(((x.updates || [])[0] || {}).translations) })).filter(x => x.title)
}

class Stats {
  constructor(dir) { this.dir = path.join(dir, 'estatisticas'); this.cache = new Map() }
  // Guarda cada resposta no PC. Sem internet, usa a última guardada e avisa pelo campo "saved".
  async get(url) {
    const hit = this.cache.get(url)
    if (hit && Date.now() - hit.at < 3600e3) return hit
    const file = path.join(this.dir, crypto.createHash('sha1').update(url).digest('hex') + '.json')
    try {
      const r = { at: Date.now(), v: await web(STATS + url) }
      this.cache.set(url, r)
      try { fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(file, JSON.stringify(r)) } catch { /* disco cheio não impede o uso */ }
      return r
    } catch (e) {
      try { const r = JSON.parse(fs.readFileSync(file, 'utf8')); return { ...r, saved: true } } catch { throw e }
    }
  }
  prune() {
    try { for (const f of fs.readdirSync(this.dir)) { const p = path.join(this.dir, f); if (Date.now() - fs.statSync(p).mtimeMs > 45 * 864e5) fs.rmSync(p) } } catch { /* pasta ainda não existe */ }
  }
  async list(mode, tier, region = 'global', version = '') { return (await this.get(`/api/${region}/champions/${mode}?tier=${mode === 'ranked' ? tier : 'all'}${version ? `&version=${encodeURIComponent(version)}` : ''}`)).v.data }
  second(id, pos) { return Q.fetchBuild(web, STATS2, id, pos) }
  async counters(id, pos, tier) { return (await this.get(`/api/global/champions/ranked/${id}/${pos}/counters?tier=${tier}`)).v.data }
  async synergies(id, pos, other, tier) { return (await this.get(`/api/global/champions/ranked/${id}/${pos}/synergies/${other}?tier=${tier}`)).v.data }
  async versions() { return (await this.get('/api/global/champions/ranked/versions')).v.data }
  async build(championId, position, mode, tier, { against, version } = {}) {
    let pos = position
    if (mode === 'ranked') {
      if (!pos) pos = L.mainPosition((await this.list(mode, tier)).find(c => c.id === championId))
    } else pos = 'none'
    const extra = (against ? `&target_champion=${against}` : '') + (version ? `&version=${encodeURIComponent(version)}` : '')
    const r = await this.get(`/api/global/champions/${mode}/${championId}/${pos}?tier=${mode === 'ranked' ? tier : 'all'}${extra}`)
    return { ...L.normalizeBuild(r.v.data, r.v.meta), championId, position: mode === 'ranked' ? pos : null, mode, against: against || null, savedAt: r.saved ? r.at : null }
  }
}

module.exports = { Client, Catalog, Stats, live, liveGold, liveStats, liveEvents, serverStatus }
