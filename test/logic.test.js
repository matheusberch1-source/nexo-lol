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

test('escolha: acha só a sua ação e sabe se é a sua vez', () => {
  const s = { localPlayerCellId: 2, actions: [[{ id: 1, actorCellId: 2, type: 'ban', completed: false, isInProgress: true }], [{ id: 5, actorCellId: 1, type: 'pick', completed: false, isInProgress: true }, { id: 6, actorCellId: 2, type: 'pick', completed: false, isInProgress: false }]] }
  assert.deepEqual(L.pickAction(s), { id: 6, now: false, banning: true }); s.actions[1][1].completed = true; assert.equal(L.pickAction(s), null); assert.equal(L.pickAction({}), null)
})
test('skins: suas, preço, promoção e fora da loja', () => {
  const rp = cost => [{ currency: 'RP', cost }], p = L.skinPrices([{ itemId: 103001, prices: rp(975) }, { itemId: 103002, prices: rp(1350), sale: { endDate: '2999-01-01', prices: rp(675) } }, { itemId: 103003, active: false, prices: rp(520) }, { itemId: 103004, prices: [{ currency: 'IP', cost: 9 }] }, { itemId: 103006, prices: [{ currency: 'RP', cost: 750, sale: { endDate: '2999-01-01', cost: 375 } }] }, { itemId: 103005, prices: rp(1820), sale: { endDate: '2020-01-01', prices: rp(900) } }])
  assert.deepEqual(p, { 103001: { rp: 975, was: null }, 103002: { rp: 675, was: 1350, until: '2999-01-01' }, 103003: null, 103004: null, 103005: { rp: 1820, was: null }, 103006: { rp: 375, was: 750, until: '2999-01-01' } })
  const s = L.skinShelf(103, [{ id: 103001, ownership: { owned: true } }, { id: 103002 }, { id: 104001 }], p); assert.deepEqual(Object.keys(s), ['1', '2']); assert.equal(s[1].owned, true); assert.equal(s[2].price.rp, 675); assert.equal(L.skinShelf(103, [{ id: 103002 }], null)[2].price, undefined)
})

test('banimento: só a sua ação, e só enquanto não confirmou', () => {
  const s = { localPlayerCellId: 2, actions: [[{ id: 1, actorCellId: 1, type: 'ban', isInProgress: true }, { id: 2, actorCellId: 2, type: 'ban', isInProgress: true, championId: 157 }], [{ id: 6, actorCellId: 2, type: 'pick' }]] }
  assert.deepEqual(L.banAction(s), { id: 2, now: true, championId: 157 }); s.actions[0][1].completed = true; assert.equal(L.banAction(s), null); assert.equal(L.banAction(null), null)
})
test('seleção: feitiços, skin, banco e guarda-roupa', () => {
  const s = { localPlayerCellId: 0, myTeam: [{ cellId: 0, spell1Id: 4, spell2Id: 14, selectedSkinId: 103001 }] }
  assert.deepEqual(L.gearOf(s), { spells: [4, 14], skin: 103001, canSkin: true, bench: null })
  assert.deepEqual(L.gearOf({ ...s, benchEnabled: true, benchChampions: [{ championId: 22 }, { championId: 0 }], allowSkinSelection: false }).bench, [22])
  assert.deepEqual(L.wardrobe([{ id: 103000, championId: 103, isBase: true, name: 'Ahri' }, { id: 103001, championId: 103, unlocked: true, name: 'A', childSkins: [{ id: 103040 }] }, { id: 103002, championId: 103, unlocked: false }, { id: 22001, championId: 22, unlocked: true }], 103), [{ id: 103000, num: 0, name: 'Clássico', kids: [] }, { id: 103001, num: 1, name: 'A', kids: [103040] }])
  assert.deepEqual(L.wardrobe(null, 103), [])
})
test('coleção: separa suas, promoções e desejos, com os mais jogados primeiro', () => {
  const k = (id, owned) => ({ id, championId: Math.floor(id / 1000), name: 's' + id, ownership: { owned } }), sale = { rp: 487, was: 975, until: null }
  const c = L.collection([{ ...k(22000, true), isBase: true }, k(22001, true), k(103001, true), k(22002, false), k(103002, false), k(103003, true)], { 22002: sale, 103002: sale, 103003: sale }, [{ championId: 103, championPoints: 9 }], [22002])
  assert.deepEqual(c.owned.map(s => s.id), [103001, 103003, 22001]); assert.deepEqual(c.sales.map(s => s.id), [103002, 22002]); assert.deepEqual(c.wish.map(s => s.id), [22002]); assert.equal(c.total, 5)
  assert.equal(L.collection([k(22002, false)], null, [], [22002]).wish[0].price, undefined)
})
test('maestria: mais perto primeiro, com pontos e marcas que faltam', () => {
  const m = L.nearMastery([{ championId: 1, championLevel: 5, championPointsSinceLastLevel: 100, championPointsUntilNextLevel: 900 }, { championId: 2, championLevel: 9, championPointsSinceLastLevel: 11500, championPointsUntilNextLevel: -500, markRequiredForNextLevel: 2, tokensEarned: 1 }, { championId: 3 }])
  assert.deepEqual(m.map(x => [x.championId, x.left, x.marks, x.done]), [[2, 0, 1, 1], [1, 900, 0, .1]]); assert.deepEqual(L.nearMastery(null), [])
})

test('conta: junta inventário e não troca uma coleção boa por uma vazia', () => {
  const all = [{ id: 103000, championId: 103, name: 'Ahri', isBase: true, ownership: { owned: true } }, { id: 103001, championId: 103, name: 'A' }, { id: 103002, championId: 103, name: 'B' }], own = l => l.filter(s => s.ownership.owned).map(s => s.id)
  const good = L.skinList(all, [{ itemId: 103002, owned: true }, { itemId: 103001, f2p: true }], null); assert.deepEqual(own(good), [103000, 103002])
  assert.equal(L.skinList(all, null, good), null); assert.equal(L.skinList([], [], null), null); assert.deepEqual(own(L.skinList(all, null, null)), [103000])
})
test('preços guardados: promoção vencida volta ao preço cheio', () => {
  const at = Date.parse('2026-01-01'), p = { 1: { rp: 5, was: 9, until: '2026-01-10' }, 2: { rp: 5, was: 9, until: null }, 3: null, 4: { rp: 7, was: null } }
  assert.deepEqual(L.savedPrices(p, at, at + 36e5), p); assert.deepEqual(L.savedPrices(p, at, at + 20 * 864e5), { 1: { rp: 9, was: null }, 2: { rp: 9, was: null }, 3: null, 4: { rp: 7, was: null } }); assert.equal(L.savedPrices(null, 0, 0), null)
})
