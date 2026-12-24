const test = require('node:test'), assert = require('node:assert/strict')
const E = require('../src/main/extra'), L = require('../src/main/logic')
const m = (id, win, o = {}) => ({ id, win, championId: 1, k: 3, d: 6, a: 4, csMin: 5, min: 30, vision: 10, ...o })
test('lembretes seguem só o relógio e podem ser desligados', () => {
  assert.equal(E.reminder(300, 'off'), null); assert.match(E.reminder(181, 'calm'), /mapa/); assert.match(E.reminder(240, 'calm'), /sentinela/); assert.equal(E.reminder(300, 'calm'), null); assert.equal(E.reminder(3, 'normal'), null)
})
test('time inimigo: dano e pontos fracos, só com 3 ou mais', () => {
  const c = { 1: { magic: 1, attack: 9, tags: ['Assassin'] }, 2: { magic: 1, attack: 9, tags: ['Marksman'] }, 3: { magic: 9, attack: 1, tags: ['Mage'] }, 4: { magic: 2, attack: 8, tags: ['Assassin'] } }
  assert.equal(E.foes([1, 2], c), null)
  const f = E.foes([1, 2, 3, 4], c); assert.equal(f.physical, 3); assert.match(f.weak[0], /armadura/); assert.ok(f.strong.some(t => /assassinos/.test(t))); assert.ok(f.weak.some(t => /tanque/.test(t)))
})
test('rivais: precisa enfrentar duas vezes e ignora refeitas', () => {
  const n = E.nemesis([m(1, false, { foe: 7 }), m(2, false, { foe: 7 }), m(3, true, { foe: 8 }), m(4, true, { foe: 9 }), m(5, true, { foe: 9 }), m(6, false, { foe: 9, remake: true })])
  assert.deepEqual(n.hard.map(x => x.id), [7]); assert.deepEqual(n.easy.map(x => x.id), [9]); assert.deepEqual(E.nemesis([]), { known: 0, hard: [], easy: [] })
})
test('conquistas: cumpridas primeiro, sem histórico não quebra', () => {
  const b = E.badges([m(1, true, { d: 0, k: 16 }), m(2, true), m(3, true)], [{ v: 100 }, { v: 80 }, { v: 190 }]), by = n => b.find(x => x.name === n)
  assert.ok(by('Embalado').done && by('Matador').done && by('Intocável').done && by('Escalada').done); assert.ok(!by('Imparável').done); assert.ok(b[0].done)
  assert.ok(E.badges([], []).every(x => !x.done && x.value === 0))
})
test('trilha junta o que você marcou com o histórico', () => {
  const t = E.trail(1, [m(1, true, { d: 2 }), m(2, false, { championId: 3 })], { combo: true }, 7), on = k => t.find(s => s.key === k).done
  assert.ok(on('combo') && on('first') && on('win') && on('alive')); assert.ok(!on('skills') && !on('farm') && !on('five'))
})
test('cor dominante: azul puro, e cinza não tem cor', () => {
  const px = (b, g, r) => Buffer.from(Array.from({ length: 256 }, () => [b, g, r, 255]).flat())
  assert.ok(Math.abs(E.hue(px(255, 40, 40)) - 240) <= 5); assert.equal(E.hue(px(120, 120, 120)), null)
})
test('histórico novo não apaga o adversário já descoberto', () => {
  assert.equal(L.mergeHistory([{ id: 1, when: 1, foe: 7 }], [{ id: 1, when: 1, win: true }])[0].foe, 7)
})
test('padrões, desafio e o que você cumpriu', () => {
  const g = (o = {}) => ({ rift: true, min: 30, d: 4, k: 5, a: 6, csMin: 7, vision: 30, pos: 'mid', ...o })
  assert.deepEqual(E.patterns([g()], 7), { games: 1, list: [] }); const p = E.patterns([g({ d: 9 }), g({ d: 8 }), g({ d: 7 }), g(), g()], 7); assert.equal(p.list[0].title, 'Muitas mortes'); assert.equal(p.list[0].times, 3); assert.equal(p.list.length, 1)
  const c = E.challenge([g({ d: 5 }), g({ d: 9 })], 7); assert.equal(c.last.done, true); assert.match(c.text, /Morrer no máximo 5/); assert.equal(E.challenge([], 7), null); assert.match(E.challenge([g({ csMin: 5 })], 7).text, /5,5 de farm/)
  const f = E.followed({ position: 'mid', cs: 210, min: 30, vision: 10, d: 3 }, { goal: 7, cs10: 55, need10: 60 }, 7); assert.deepEqual(f.map(x => x.ok), [true, false, false, true]); assert.equal(E.followed({ position: 'support', cs: 20, min: 30, vision: 60, d: 3 }, null, 7).length, 2)
})
