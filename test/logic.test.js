const test = require('node:test')
const assert = require('node:assert/strict')
const L = require('../src/main/logic')

const game = (over = {}) => ({
  gameData: { gameTime: 600 }, activePlayer: { riotId: 'Eu#BR1' },
  allPlayers: [{ riotId: 'Outro#BR1' }, { riotId: 'Eu#BR1', championName: 'Zed', position: 'MIDDLE', scores: { kills: 1, deaths: 2, assists: 3, creepScore: 65 }, ...over }]
})

test('lockfile e pasta do jogo', () => {
  assert.deepEqual(L.parseLockfile('LeagueClient:123:5555:senha:https'), { pid: 123, port: 5555, password: 'senha' })
  assert.equal(L.parseLockfile('lixo'), null)
  assert.equal(L.installPathFromYaml('a: 1\nproduct_install_full_path: "D:/Jogos/League of Legends"\n'), 'D:/Jogos/League of Legends')
})
const goals = { csEarly: 5, csGoal: 7, csLate: 8 }
test('visão ao vivo usa só o próprio jogador', () => {
  assert.deepEqual(L.liveView(game(), goals), { time: 600, champion: 'Zed', kda: [1, 2, 3], csMin: 6.5, csGoal: 7, support: false })
  assert.equal(L.liveView(game({ position: 'UTILITY' }), goals).support, true)
  assert.equal(L.liveView({ ...game(), activePlayer: {} }, goals), null)
})
test('seleção', () => {
  const s = L.selectionOf({ localPlayerCellId: 1, myTeam: [{ cellId: 1, championId: 0, championPickIntent: 238, assignedPosition: 'utility' }], theirTeam: [{ championId: 103 }, { championId: 0 }] })
  assert.deepEqual(s, { championId: 238, locked: false, position: 'support', enemies: [103], theirs: [{ id: 103, position: null }], allies: [], bans: [] })
})
test('Flash na tecla escolhida', () => {
  assert.deepEqual(L.orderSpells([4, 14], 'F'), [14, 4]); assert.deepEqual(L.orderSpells([14, 4], 'D'), [4, 14]); assert.equal(L.orderSpells([], 'D'), null)
})
test('listas de itens do jogador são preservadas', () => {
  const r = L.mergeSets([{ title: 'Minha' }, { title: 'Nexo: Ahri' }], { title: 'Nexo: Zed' })
  assert.deepEqual(r.map(x => x.title), ['Nexo: Zed', 'Minha'])
})
test('treinador ignora ARAM e partida refeita, e exige 3 partidas', () => {
  const m = { rift: true, remake: false, csMin: 5, d: 8, visionMin: 1, support: false }
  assert.deepEqual(L.coach([m, m, { ...m, rift: false }], 7), [])
  assert.deepEqual(L.coach([m, m, m], 7).map(t => t.ok), [false, false, true])
})
test('meta de farm muda por fase', () => {
  const at = t => L.liveView({ ...game(), gameData: { gameTime: t * 60 } }, goals).csGoal
  assert.deepEqual([at(5), at(10), at(25)], [5, 7, 8])
})
test('histórico junta sem repetir e em ordem', () => {
  assert.deepEqual(L.mergeHistory([{ id: 1, when: 1 }], [{ id: 2, when: 2 }, { id: 1, when: 1 }]).map(m => m.id), [2, 1])
})
