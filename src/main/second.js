// Segunda fonte de estatísticas (QQ101, servidor chinês), usada só quando o OP.GG falha.
// Leitura do formato adaptada do LeagueAkari, licença MIT.
const LANE = { top: 'TOP', jungle: 'JUNGLE', mid: 'MIDDLE', adc: 'BOTTOM', support: 'SUPPORT' }
const BACK = Object.fromEntries(Object.entries(LANE).map(([a, b]) => [b, a]))
const STYLE = { jm: 8000, zz: 8100, zj: 8100, ws: 8200, qd: 8300, jj: 8400 }
const KEYSTONE = { 8005: 8000, 8008: 8000, 8021: 8000, 8010: 8000, 8112: 8100, 8124: 8100, 8128: 8100, 9923: 8100, 8214: 8200, 8229: 8200, 8230: 8200, 8992: 8200, 8437: 8400, 8439: 8400, 8465: 8400, 8351: 8300, 8360: 8300, 8369: 8300 }
const SKILL = { 1: 'Q', 2: 'W', 3: 'E', 4: 'R' }
const split = (v, s) => (!v || v === '-1' ? [] : v.split(s))
const rows = v => split(v, '#').map(r => r.split('_'))
const ids = v => split(v, ',').map(Number)
const pct = v => (v === '-1' ? 0 : Number(v) / 100)
const payload = r => { if (r.code !== 0) throw new Error('Fonte sem resposta'); return r.data.result === '' ? {} : JSON.parse(r.data.result) }
const options = v => rows(v).map(([i, , pick, win]) => ({ ids: ids(i), pick: pct(pick), win: pct(win), play: 0 })).sort((a, b) => b.pick - a.pick)

const bestLane = d => {
  const l = split(d.lane_details, '#').map(x => { const [p, s] = x.split('：'); return { p, share: Number(s.split('_')[5]) } }).sort((a, b) => b.share - a.share)[0]
  return l ? BACK[l.p] : null
}
function convert({ runes, build, skills, spells }) {
  const g = split(skills.detaildetails, '$')[0], [head, order] = g ? g.split('@') : ['', '']
  const list = { core: options(build.core_details), last: [...options(build.forth_details), ...options(build.fifth_details), ...options(build.sixth_details)] }
  return {
    runes: rows(runes.rune_top_details).sort((a, b) => Number(b[4]) - Number(a[4])).slice(0, 5).map(r => ({ primary: KEYSTONE[r[1]], sub: STYLE[r[2]], perks: ids(r[3]), win: pct(r[5]), play: Number(r[6]) })).filter(r => r.primary && r.sub && r.perks.length === 9),
    spells: (rows(spells.data_details).sort((a, b) => Number(b[3]) - Number(a[3]))[0] || []).slice(0, 2).map(Number),
    starter: options(build.starting_details)[0] || null, boots: options(build.shoes_details)[0] || null,
    core: list.core.slice(0, 5), last: list.last.sort((a, b) => b.pick - a.pick).slice(0, 6),
    skillMax: ids(head.split(':')[0]).map(i => SKILL[i]).filter(k => k && k !== 'R'), skills: order ? ids(order.split('_')[0]).map(i => SKILL[i]) : []
  }
}
async function fetchBuild(web, base, championId, position) {
  const v = await web(`${base}/go/database/versionlist?zone=lol&from=h5`)
  const patch = v.code === 0 && v.data[0] && v.data[0].name
  if (!patch) throw new Error('Fonte sem versão')
  const url = (end, lane) => `${base}/go/battle_info/odp_proxy/lol_101strategy${end}?itier=26&version_id=${encodeURIComponent(patch)}${lane ? `&lane=${lane}` : ''}&championid=${championId}`
  const pos = position || bestLane(payload(await web(url('_newlane'))))
  if (!pos) throw new Error('Fonte sem dados do campeão')
  const [runes, build, skills, spells] = (await Promise.all(['_runeinfo', '_build', '_skill_point', '_skill'].map(e => web(url(e, LANE[pos]))))).map(payload)
  const b = convert({ runes, build, skills, spells })
  if (!b.runes.length || !b.core.length) throw new Error('Fonte sem dados do campeão')
  return { source: 'QQ101', patch, stats: null, counters: [], lengths: [], ...b, championId, position: pos, mode: 'ranked', against: null, savedAt: null }
}
module.exports = { convert, bestLane, fetchBuild }
