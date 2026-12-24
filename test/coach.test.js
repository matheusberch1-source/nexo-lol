const test = require('node:test'), assert = require('node:assert/strict')
const K = require('../src/main/coach')
const goals = { csEarly: 6, csGoal: 7, csLate: 8 }, me = { position: 'MIDDLE' }
const ctx = o => ({ me, gold: 0, time: 600, mode: 'ranked', blind: 0, line: null, ...o })
test('meta de farm vira número de tropas', () => {
  assert.deepEqual(K.farm(50, 600, goals), { cs: 50, need: 70, left: 20 }); assert.equal(K.farm(80, 600, goals).left, 0)
})
test('sempre há dica no mapa normal e no ARAM, e nenhuma na Arena', () => {
  for (let t = 0; t < 2400; t += 10) for (const p of ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY', '']) assert.ok(K.tip(ctx({ time: t, me: { position: p } })).text)
  assert.ok(K.tip(ctx({ mode: 'aram' })).text); assert.equal(K.tip(ctx({ mode: null })), null)
})
test('avisos usam o ouro, a visão e o farm do próprio jogador, e alternam com as dicas', () => {
  const c = ctx({ gold: 1500, blind: 200, line: { left: 15 } }); assert.deepEqual(K.alerts(c).map(a => a[0]), ['Volta à base', 'Visão', 'Farm'])
  const seen = new Set(); for (let t = 600; t < 840; t += 30) seen.add(K.tip({ ...c, time: t }).kind)
  assert.ok(seen.has('Volta à base') && seen.has('Farm') && seen.has('Onda')); assert.equal(K.alerts(ctx()).length, 0)
  assert.equal(K.tip(ctx({ me: { ...me, isDead: true } })).kind, 'Enquanto espera')
})
test('inimigo forte sai do placar e traz mais de uma opção de item', () => {
  const it = (name, tags, desc = '') => ({ name, tags, desc, final: true }), items = { 1: it('A', ['Damage', 'Armor']), 2: it('B', ['Damage', 'Armor']), 3: it('C', ['Damage', 'SpellBlock']), 4: it('D', ['Damage'], 'Feridas Dolorosas') }
  const mine = { magic: 1, attack: 9, tags: ['Fighter'] }, champ = { id: 5, key: 'Aatrox', name: 'Aatrox', magic: 2, attack: 8, tags: ['Fighter'] }
  const s = K.strong([{ champ, k: 6, d: 1, a: 0 }, { champ: null, k: 20, d: 0, a: 0 }], mine, items, [])
  assert.deepEqual(s.options.map(o => o.ids), [[1, 2], [4]]); assert.deepEqual(K.strong([{ champ, k: 6, d: 1, a: 0 }], mine, items, [1]).options[0].ids, [2])
  assert.equal(K.strong([{ champ, k: 2, d: 0, a: 9 }], mine, items, []), null)
})
