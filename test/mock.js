// LoL simulado para testes: cliente, partida ao vivo, catálogo e estatísticas fictícias.
const http = require('node:http'), https = require('node:https'), fs = require('node:fs'), path = require('node:path')
const { execFileSync, execFile } = require('node:child_process')
exports.start = async function (dir) {
  const real = process.env.NEXO_REAL_DDRAGON
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=mock', '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem')], { stdio: 'ignore' })
  const tls = { key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) }
  const w = { phase: 'Lobby', mode: 'CLASSIC', session: null, live: null, statsDown: false, log: [], pages: [{ id: 9, name: 'Minha página' }], sets: { accountId: 1, timestamp: 0, itemSets: [{ title: 'Minha lista', uid: 'x' }] } }
  const ids = [238, 103, 157, 64, 22, 412, 122, 99, 11, 51]
  const names = { 238: ['Zed', 'Zed'], 103: ['Ahri', 'Ahri'], 157: ['Yasuo', 'Yasuo'], 64: ['LeeSin', 'Lee Sin'], 22: ['Ashe', 'Ashe'], 412: ['Thresh', 'Thresh'], 122: ['Darius', 'Darius'], 99: ['Lux', 'Lux'], 11: ['MasterYi', 'Master Yi'], 51: ['Caitlyn', 'Caitlyn'] }
  const listen = s => new Promise(r => s.listen(0, '127.0.0.1', () => r(s.address().port)))
  const reply = (res, v, code = 200) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(v === undefined ? '' : JSON.stringify(v)) }
  const body = q => new Promise(r => { let t = ''; q.on('data', c => t += c); q.on('end', () => r(t ? JSON.parse(t) : null)) })
  const lcu = https.createServer(tls, async (q, res) => {
    const u = q.url.split('?')[0], b = await body(q)
    if (q.headers.authorization !== 'Basic ' + Buffer.from('riot:segredo').toString('base64')) return reply(res, { message: 'auth' }, 401)
    if (q.method !== 'GET') w.log.push([q.method, u, b])
    if (u.endsWith('gameflow-phase')) return reply(res, w.phase)
    if (u === '/lol-gameflow/v1/session') return reply(res, { map: { gameMode: w.mode }, gameData: { teamOne: ids.slice(0, 5).map((c, i) => ({ championId: c, puuid: 'p' + i })), teamTwo: ids.slice(5).map((c, i) => ({ championId: c, puuid: 'p' + (i + 5) })) } })
    if (u === '/lol-champ-select/v1/session') return w.session ? reply(res, w.session) : reply(res, {}, 404)
    if (u === '/lol-perks/v1/pages') { if (q.method === 'POST') { const p = { ...b, id: 77 }; w.pages.push(p); return reply(res, p) } return reply(res, w.pages) }
    if (u === '/lol-summoner/v1/current-summoner') return reply(res, { summonerId: 5, puuid: 'eu', gameName: 'Jogador', tagLine: 'BR1', summonerLevel: 210 })
    if (u.startsWith('/lol-item-sets/')) { if (q.method === 'PUT') w.sets = b; return reply(res, w.sets) }
    if (u.startsWith('/lol-summoner/v2')) { const n = Number(u.split('/p').pop()); return reply(res, { gameName: 'Jogador ' + (n + 1), privacy: n === 7 ? 'PRIVATE' : 'PUBLIC' }) }
    if (u.includes('ranked')) return reply(res, { queueMap: { RANKED_SOLO_5x5: { tier: 'GOLD', division: 'II', leaguePoints: 45, wins: 62, losses: 55 } } })
    if (u.includes('champion-mastery')) return reply(res, [{ championId: 103, championPoints: 9e4, lastPlayTime: Date.now() - 40 * 864e5 }, { championId: 157, championPoints: 5e4, lastPlayTime: Date.now() }])
    if (u.includes('match-history')) return reply(res, { games: { games: Array.from({ length: 8 }, (_, i) => ({ gameId: i, gameCreation: Date.now() - 50 * 864e5 - i * 1e6, gameDuration: 1700 + i * 60, queueId: 420, participants: [{ championId: ids[i % 4], timeline: { role: 'SOLO' }, stats: { win: i % 3 > 0, kills: 4 + i, deaths: 5, assists: 7, totalMinionsKilled: 170 + i * 5, neutralMinionsKilled: 8, visionScore: 18, item0: 3142, item1: 3031, item2: 3006 } }] })) } })
    if (u.includes('recommended-pages')) return reply(res, [{ primaryPerkStyleId: 8100, secondaryPerkStyleId: 8000, perks: [8112, 8143].map(id => ({ id })), summonerSpellIds: [4, 14] }])
    if (q.method === 'PUT' || q.method === 'PATCH') return reply(res, undefined, 204)
    reply(res, { message: 'rota ' + u }, 404)
  })
  const live = https.createServer(tls, (q, res) => w.live ? reply(res, w.live) : reply(res, {}, 404))
  // Com NEXO_REAL_DDRAGON, repassa os arquivos verdadeiros do Data Dragon.
  const cache = path.join(require('node:os').tmpdir(), 'nexo-ddragon')
  const passthrough = (u, res) => {
    const f = path.join(cache, encodeURIComponent(u))
    const done = () => { res.writeHead(200, { 'Content-Type': u.endsWith('.json') ? 'application/json' : 'image/png' }); fs.createReadStream(f).pipe(res) }
    if (fs.existsSync(f)) return done()
    fs.mkdirSync(cache, { recursive: true })
    execFile('curl', ['-sfL', '-m', '20', '-o', f, 'https://ddragon.leagueoflegends.com' + u], e => e ? reply(res, {}, 502) : done())
  }
  const web = http.createServer((q, res) => {
    if (real && /^\/(api\/versions|cdn\/)/.test(q.url)) return passthrough(q.url, res)
    const u = q.url.split('?')[0], base = `http://127.0.0.1:${web.address().port}`
    if (u.startsWith('/api/versions')) return reply(res, ['99.1.1'])
    if (u.startsWith('/cdn/') && u.includes('/img/')) { res.writeHead(200, { 'Content-Type': 'image/svg+xml' }); return res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="#456"/></svg>') }
    const image = { full: 'a.png' }
    if (u.endsWith('champion.json')) return reply(res, { data: Object.fromEntries(ids.map(i => [names[i][0], { key: String(i), id: names[i][0], name: names[i][1], tags: ['Assassin'], info: { attack: 9, magic: 1 }, image }])) })
    if (u.endsWith('item.json')) return reply(res, { data: Object.fromEntries([[1055, 450], [2003, 50], [1036, 350], [3142, 2800, ['1036']], [6701, 3000], [3031, 3400], [3006, 1100, [], ['Boots']], [3036, 3000, [], ['Damage']]].map(([i, t, from, tags]) => [i, { name: 'Item ' + i, description: '<b>35%</b> de Penetração de Armadura', maps: { 11: true }, gold: { total: t }, from, tags, image }])) })
    if (u.endsWith('runesReforged.json')) return reply(res, [{ id: 8100, name: 'Dominação', icon: 'a', slots: [{ runes: [{ id: 8112, name: 'Eletrocutar', icon: 'a' }] }, { runes: [{ id: 8143, name: 'Impacto', icon: 'a' }] }] }])
    if (u.endsWith('summoner.json')) return reply(res, { data: { a: { key: '4', name: 'Flash', image }, b: { key: '14', name: 'Incendiar', image } } })
    if (w.statsDown) return reply(res, {}, 500)
    if (u.endsWith('/versions')) return reply(res, { data: ['99.1', '98.9'] })
    if (u.endsWith('/counters')) return reply(res, { data: ids.map((c, i) => ({ champion_id: c, play: 400, win: 170 + i * 8 })) })
    if (u.includes('/synergies/')) return reply(res, { data: ids.slice(4).map((c, i) => ({ synergy_champion_id: c, play: 300, win_rate: .55 - i * .01 })) })
    const old = q.url.includes('version=98.9')
    const m = u.match(/champions\/(\w+)(?:\/(\d+)\/(\w+))?$/), e = (i, play = 900, win = 480) => ({ ids: i, play, win })
    if (m && !m[2]) return reply(res, { data: ids.map((id, i) => { const s = { win_rate: .53 - i * .005, pick_rate: .08, ban_rate: .1, role_rate: .9, tier: 1, tier_data: { tier: Math.floor(i / 2), rank: i + 1 } }; return { id, average_stats: s, positions: [{ name: 'MID', stats: s }] } }) })
    if (m) return reply(res, { meta: { version: '99.1' }, data: {
      summary: { average_stats: { win_rate: old ? .5 : .512, pick_rate: .09, ban_rate: .2, tier: 1 } }, summoner_spells: [e([4, 14])], starter_items: [e([1055, 2003])], boots: [e([3006])], game_lengths: [{ game_length: 0, rate: .48 }, { game_length: 25, rate: .5 }, { game_length: 40, rate: .55 }], core_items: [e(old ? [3142, 6701, 3036] : q.url.includes('target_champion') ? [6701, 3036, 3031] : [3142, 6701, 3031]), e([6701, 3142, 3036], 300, 170)], last_items: [e([3036]), e([3031])],
      runes: [0, 1].map(i => ({ play: 900 - i * 400, win: 470 - i * 210, primary_page_id: 8100, secondary_page_id: 8000, primary_rune_ids: [8112, 8143, 8138, 8135], secondary_rune_ids: [8009, 8014], stat_mod_ids: [5008, 5008, 5001] })),
      skill_masteries: [e(['Q', 'E', 'W'])], skills: [{ play: 9, win: 5, order: 'QWEQQRQEQEREEWW'.split('') }],
      counters: ids.slice(1).map((c, i) => ({ champion_id: c, play: 200, win: 84 + i * 5 })) } })
    reply(res, {}, 404)
  })
  const [lp, gp, wp] = [await listen(lcu), await listen(live), await listen(web)]
  fs.mkdirSync(path.join(dir, 'lol'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'lol', 'lockfile'), `LeagueClient:1:${lp}:segredo:https`)
  const env = { NEXO_LOL_DIR: path.join(dir, 'lol'), NEXO_LIVE_PORT: String(gp), NEXO_STATS: `http://127.0.0.1:${wp}`, NEXO_DATA: path.join(dir, 'data') }
  env.NEXO_DDRAGON = `http://127.0.0.1:${wp}`
  return { w, env, ids, names, close: () => { for (const s of [lcu, live, web]) { s.closeAllConnections(); s.close() } } }
}
