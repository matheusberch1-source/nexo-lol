const test = require('node:test'), assert = require('node:assert/strict')
const G = require('../src/main/post'), X = require('../src/main/patch'), Q = require('../src/main/second')
const st = (o = {}) => ({ win: true, kills: 5, deaths: 3, assists: 7, totalMinionsKilled: 200, neutralMinionsKilled: 10, visionScore: 24, totalDamageDealtToChampions: 20000, goldEarned: 12000, ...o })
const part = (i, champ, lane, role, s) => ({ participantId: i, championId: champ, teamId: i <= 5 ? 100 : 200, timeline: { lane, role }, stats: st(s) })
const lanes = [['TOP', 'SOLO'], ['JUNGLE', 'NONE'], ['MIDDLE', 'SOLO'], ['BOTTOM', 'DUO_CARRY'], ['BOTTOM', 'DUO_SUPPORT']]
const game = { gameId: 7, gameCreation: 1, gameDuration: 1800, participants: Array.from({ length: 10 }, (_, i) => part(i + 1, 100 + i, ...lanes[i % 5], i === 7 ? { kills: 1, goldEarned: 9000 } : {})), participantIdentities: [{ participantId: 3, player: { puuid: 'eu' } }] }
const frame = (t, a, b, events = []) => ({ timestamp: t * 6e4, events, participantFrames: Object.fromEntries(game.participants.map(p => [p.participantId, { participantId: p.participantId, totalGold: p.teamId === 100 ? a : b }])) })
const line = { frames: [frame(0, 500, 500), frame(5, 2000, 1800, [{ type: 'CHAMPION_KILL', victimId: 3, killerId: 8, timestamp: 290000, position: { x: 7435, y: 14870 } }]), frame(10, 4000, 4400)] }

test('partida: posição, adversário, ouro e mortes', () => {
  const v = G.matchView(game, line, { puuid: 'eu' }, [], [{ m: 1, id: 1055 }], 7, true)
  assert.equal(v.position, 'mid'); assert.equal(v.lane.rival.championId, 107)
  assert.deepEqual(v.gold.map(g => g.diff), [0, 1000, -2000]); assert.deepEqual(v.deaths, [{ x: .5, y: 0, m: 4, by: 107 }])
  assert.equal(v.buys.length, 1); assert.deepEqual(v.usual, [])
  assert.equal(G.matchView(game, line, { puuid: 'outro' }, [], [], 7, true), null)
  const s = G.matchView(game, null, { puuid: 'eu' }, [], [], 7, true); assert.equal(s.hasTimeline, false); assert.deepEqual(s.gold, [])
})
test('nota fica entre 0 e 10 e piora com mais mortes', () => {
  const team = game.participants.slice(0, 5), f = s => G.score({ stats: st(s) }, team, 30, 'mid', 7)
  assert.ok(f({ deaths: 1 }).total > f({ deaths: 12 }).total); assert.ok(f({ deaths: 90 }).total >= 0 && f({ kills: 99 }).total <= 10)
  assert.equal(f({ deaths: 12 }).improve[0].title, 'Mortes'); assert.ok(f({ deaths: 12 }).improve.length <= 3)
  assert.ok(!G.score({ stats: st() }, team, 30, 'support', 7).parts.some(p => p.label === 'Farm'))
})
test('elo: escada, sem repetir o mesmo valor', () => {
  const r = (tier, division, lp) => ({ tier, division, lp })
  assert.equal(G.ladder(r('GOLD', 'II', 45)), 1445); assert.ok(G.ladder(r('MASTER', 'I', 0)) > G.ladder(r('DIAMOND', 'I', 99)))
  const l = G.trackElo([], r('GOLD', 'II', 45), 1); assert.equal(G.trackElo(l, r('GOLD', 'II', 45), 2), l); assert.equal(G.trackElo(l, r('GOLD', 'II', 60), 2).length, 2)
})
test('progresso: sequência, recordes e campeões', () => {
  const m = (id, win, o = {}) => ({ id, win, championId: 1, pos: 'mid', k: 3, d: 2, a: 4, csMin: 6, min: 30, vision: 10, ...o })
  const p = G.progress([m(5, false), m(4, false), m(3, true, { k: 20, championId: 2 }), m(2, true), m(9, false, { remake: true }), m(1, true)], { tier: 'GOLD', division: 'II', lp: 45 })
  assert.deepEqual(p.streak, { win: false, now: 2, best: 3 }); assert.equal(p.next, 55)
  assert.equal(p.records[0].value, 20); assert.equal(p.champions[0].games, 4); assert.equal(p.positions[0].games, 5)
  assert.ok(!p.records.some(r => r.label === 'Mais dano em campeões'), 'partidas antigas não têm dano')
  assert.equal(G.progress([], null).streak, null)
})
test('patch: compara com o patch anterior de verdade e diz se melhorou', () => {
  assert.equal(X.previous(['16.24.1', '16.24.0', '16.23.1']), '16.23.1')
  const c = (cd, hp) => ({ A: { key: '1', stats: { hp }, spells: [{ id: 'AQ', cooldown: cd, cooldownBurn: cd.join('/'), cost: [1], costBurn: '1', range: [1], rangeBurn: '1' }] } })
  assert.deepEqual(X.champions(c([9, 8], 600), c([8, 7], 600)), [{ id: 1, good: 1, lines: ['Q, recarga: 9/8 → 8/7'] }])
  assert.equal(X.champions(c([9], 600), c([9], 580))[0].good, -1); assert.deepEqual(X.champions(c([9], 1), c([9], 1)), [])
  const i = (t, d = '') => ({ 10: { name: 'X', gold: { total: t }, description: d, maps: { 11: true } } })
  assert.deepEqual(X.items(i(100), i(120)), [{ id: 10, lines: ['Preço: 100 → 120'] }])
})
test('segunda fonte: lê o formato e escolhe a opção mais usada', () => {
  const b = Q.convert({
    runes: { rune_top_details: '10_9923_ws_9923,8139,8140,8106,8210,8226,5008,5008,5001_1.08_54.34_219#2_8992_zj_8992,8226,8210,8237,8106,8139,5005,5008,5001_5.61_49.74_1134' },
    build: { core_details: '3118,4645_1_5.5_52.1#1,2_2_9_50', starting_details: '1056,2003_1_80_51', shoes_details: '3020_1_70_51', forth_details: '3157_1_20_55', fifth_details: '-1', sixth_details: '' },
    skills: { detaildetails: '1,2,3:60:52@1,3,2,1,1,4_30_53' }, spells: { data_details: '14_4_51_20#4_12_50_60' }
  })
  assert.equal(b.runes[0].perks[0], 8992); assert.equal(b.runes[0].primary, 8200); assert.equal(b.runes[0].sub, 8100); assert.equal(b.runes[0].win, .4974)
  assert.deepEqual(b.core[0].ids, [1, 2]); assert.deepEqual(b.spells, [4, 12]); assert.deepEqual(b.skillMax, ['Q', 'W', 'E']); assert.deepEqual(b.skills, ['Q', 'E', 'W', 'Q', 'Q', 'R'])
  assert.equal(Q.bestLane({ lane_details: 'TOP：1_50_1_T1_3_20#MIDDLE：5_51_2_T1_1_80' }), 'mid')
})
