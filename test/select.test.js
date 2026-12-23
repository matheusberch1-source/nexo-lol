const test = require('node:test'), assert = require('node:assert/strict')
const P = require('../src/main/select')
const c = (id, pos, rank, rr = .9) => ({ id, positions: [{ name: pos, stats: { win_rate: .5, role_rate: rr, tier_data: { rank } } }] })
const list = [c(1, 'MID', 1), c(2, 'MID', 2), c(3, 'MID', 3), c(4, 'TOP', 1), c(5, 'MID', 9, .1)]

test('adversário da rota: ignora quem raramente joga ali', () => {
  assert.equal(P.guessLane([4, 5], 'mid', list), null); assert.equal(P.guessLane([4, 2], 'mid', list), 2)
})
test('sugestões invertem a vitória do inimigo e tiram os ocupados', () => {
  const r = P.picks(list, 'mid', [2], [{ champion_id: 3, play: 200, win: 80 }, { champion_id: 1, play: 200, win: 120 }, { champion_id: 5, play: 3, win: 0 }], [1])
  assert.deepEqual(r.best.map(x => [x.id, x.vs]), [[3, .6]]); assert.deepEqual(r.favs.map(x => x.id), [1])
})
test('banimentos: só quem vence o seu campeão, sem repetir', () => {
  const r = P.bans([{ id: 1, counters: [{ champion_id: 7, play: 200, win: 90 }, { champion_id: 8, play: 200, win: 120 }, { champion_id: 9, play: 200, win: 60 }] }, { id: 2, counters: [{ champion_id: 7, play: 200, win: 80 }] }], [9])
  assert.deepEqual(r, [{ id: 7, win: .4, against: 2 }])
})
test('equilíbrio do time', () => {
  const ch = { 1: { magic: 1, attack: 9, tags: ['Assassin'] }, 2: { magic: 2, attack: 9, tags: ['Marksman'] }, 3: { magic: 9, attack: 1, tags: ['Tank'] } }
  assert.equal(P.balance([1], ch), null); assert.equal(P.balance([1, 2, 1], ch).tips.length, 2); assert.equal(P.balance([1, 2, 3], ch).tips[0], 'Equilibrado até aqui.')
})
test('itens por situação combinam com o campeão e não repetem', () => {
  const it = (name, tags, desc = '') => ({ name, tags, desc, final: true })
  const items = { 1: it('Vazio', ['SpellDamage'], '40% de Penetração Mágica'), 2: it('Lorde', ['Damage'], '35% de Penetração de Armadura'), 3: it('Véu', ['SpellDamage', 'SpellBlock']), 223: it('Véu', ['SpellDamage', 'SpellBlock']), 663003: it('Outro', ['SpellDamage', 'Armor']) }
  assert.deepEqual(P.situational(items, { magic: 9, attack: 1, tags: ['Mage'] }), [{ label: 'Contra tanques', ids: [1] }, { label: 'Contra dano mágico', ids: [3] }])
})
test('seu histórico com o campeão', () => {
  const d = 864e5, r = P.record([{ championId: 1, win: true, when: d }, { championId: 1, win: false, when: 0, remake: true }], 1, { lastPlayTime: 5 * d }, 30 * d)
  assert.deepEqual(r, { games: 1, wins: 1, days: 25 }); assert.equal(P.record([], 2, null, 1).days, null)
})
