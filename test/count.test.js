const { test } = require('node:test'), assert = require('node:assert')
const { Counter, minions, otherGold } = require('../src/main/count')
test('cada tropa conta 1, mesmo com o ouro passivo junto', () => {
  for (const [g, n] of [[14, 1], [20.5, 1], [21.4, 1], [34, 2], [41, 2], [52, 1], [84, 4], [1, 0], [2.1, 0], [-300, 0]]) assert.equal(minions(g, .25, 130, false), n, String(g))
  assert.equal(minions(90, .25, 200, true), 4)
})
test('sobe de 1 em 1 e acerta na dezena', () => {
  const c = new Counter(); c.official(0); let gold = 100, t = 70, real = 0; c.coins(gold, t)
  for (let i = 0; i < 400; i++) {
    t += .25; gold += .51
    if (i % 7 === 0) { gold += [20, 14, 20, 14, 52][i % 5]; real++ }
    c.coins(gold, t, false, false)
    if (i % 4 === 0) c.official(Math.floor(real / 10) * 10)
    assert.ok(Math.abs(c.value - real) <= 1, `${c.value} de ${real}`)
  }
  assert.ok(real > 50)
})
test('ouro de abate não vira tropa e contagem errada se corrige', () => {
  assert.equal(otherGold([{ EventName: 'ChampionKill', KillerName: 'Eu', EventTime: 99.5 }], ['Eu'], 100), true)
  assert.equal(otherGold([{ EventName: 'ChampionKill', KillerName: 'Ele', Assisters: [], EventTime: 99.5 }], ['Eu'], 100), false)
  const c = new Counter(); c.official(10); c.coins(0, 1); c.coins(300, 1.2, false, true); assert.equal(c.value, 10)
  for (let i = 0; i < 15; i++) c.coins(300 + 20 * (i + 1), 2 + i * .25, false, false)
  assert.equal(c.value, 19); assert.equal(c.official(20), 23); assert.equal(c.official(30), 30)
  assert.equal(c.official(37), 37)
})
