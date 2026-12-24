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
  const it = (name, tags, desc = '') => ({ name, tags, desc, final: true, total: 3000 }), items = { 1: it('A', ['Damage', 'Armor']), 2: it('B', ['Damage', 'Armor']), 3: it('C', ['Damage', 'SpellBlock']), 4: { ...it('D', ['Damage'], 'Feridas Dolorosas'), from: [9] }, 9: { ...it('Peça', ['Damage'], 'Feridas Dolorosas'), final: false, total: 800 } }
  const mine = { magic: 1, attack: 9, tags: ['Fighter'] }, champ = { id: 5, key: 'Aatrox', name: 'Aatrox', magic: 2, attack: 8, tags: ['Fighter'] }
  const s = (l, bag = {}) => K.against(l, mine, null, items, bag)
  assert.deepEqual(s([{ champ, k: 6, d: 1, a: 0 }, { champ: null, k: 20, d: 0, a: 0 }]).strong.options.map(o => o.ids), [[1, 2], [4, 9]]); assert.deepEqual(s([{ champ, k: 6, d: 1, a: 0 }], { 1: 1 }).strong.options.map(o => o.ids), [[4, 9]], 'uma opção só não aparece')
  assert.equal(s([{ champ, k: 2, d: 0, a: 9 }]).strong, null)
})
test('time inimigo: reage ao dano e às compras, sem repetir a mesma lista', () => {
  const it = (tags, total = 3000) => ({ name: 'x', tags, desc: '', final: total > 2000, total }), items = { 1: it(['Damage', 'Armor']), 2: it(['Damage', 'Armor']), 5: it(['Health', 'Armor']), 6: it(['CriticalStrike']), 7: it(['Boots', 'Damage'], 1100), 3047: it(['Boots', 'Armor'], 1200), 3111: it(['Boots', 'SpellBlock'], 1250) }
  const mine = { magic: 1, attack: 9, tags: ['Fighter'] }, ad = { magic: 1, attack: 9, tags: ['Marksman'], key: 'X', name: 'X' }, foe = items => ({ champ: ad, k: 1, d: 1, a: 1, items: items.map(itemID => ({ itemID })) })
  const r = K.against([foe([6]), foe([6]), foe([])], mine, { boots: { ids: [7] } }, items, {})
  assert.equal(r.team[0].why, 'Compraram crítico'); assert.ok(r.team[0].ids.length > 1); assert.match(r.team[1].why, /Botas/); assert.deepEqual(r.team[1].ids, [7, 3047, 3111])
  assert.ok(!K.against([foe([]), foe([]), foe([])], mine, { boots: { ids: [7] } }, items, { 7: 1 }).team.some(t => /Botas/.test(t.why)))
})
test('próximo item conta as peças que você já tem e o que cabe no ouro', () => {
  const items = { 1: { total: 300, tags: [] }, 2: { total: 1100, from: [1, 1], tags: [] }, 3: { total: 3000, from: [2, 1], tags: [] }, 4: { total: 1100, tags: ['Boots'] } }, build = { core: [{ ids: [3] }], boots: { ids: [4] }, last: [] }
  assert.equal(K.nextItem(build, 0, items, {}, 0).left, 3000)
  const n = K.nextItem(build, 0, items, { 1: 2 }, 600); assert.equal(n.left, 1800); assert.deepEqual(n.fits, [2, 1])
  assert.equal(K.nextItem(build, 0, items, { 3: 1 }, 0).id, 4); assert.equal(K.nextItem(null, 0, items, {}, 0), null); assert.equal(K.nextItem(build, 0, items, { 3: 1, 4: 1 }, 0), null)
  const two = { core: [{ ids: [3] }, { ids: [9, 8] }] }; assert.equal(K.closest(two, items, { 9: 1 }, 0), 1); assert.equal(K.closest(two, items, {}, 1), 1)
})
test('meta pela sua média, ritmo, desafio de 10 minutos e visão', () => {
  const s = { csEarly: 6, csGoal: 7, csLate: 8, autoGoal: true }, m = csMin => ({ championId: 1, rift: true, min: 30, csMin })
  assert.equal(K.goalsFor(1, [m(6), m(6)], s).csGoal, 7); assert.deepEqual(K.goalsFor(1, [m(6), m(6), m(6)], s), { csEarly: 5.4, csGoal: 6.3, csLate: 6.3, auto: true }); assert.equal(K.goalsFor(1, [m(6), m(6), m(6)], { ...s, autoGoal: false }).csGoal, 7)
  assert.equal(K.pace([{ t: 420, cs: 40 }], 600, 70).trend, 'up'); assert.equal(K.pace([{ t: 420, cs: 65 }], 600, 70).trend, 'down'); assert.equal(K.pace([], 600, 70), null)
  assert.deepEqual(K.tenMinutes(540, 50, s, null), { need: 60, left: 10, secs: 60 }); assert.equal(K.tenMinutes(620, 70, s, 61).done, true); assert.equal(K.tenMinutes(700, 70, s, 61), null); assert.equal(K.tenMinutes(620, 70, s, null), null)
  assert.ok(K.visionGoal('support', 1200) > K.visionGoal('top', 1200))
})
test('objetivos saem só do que o jogo anunciou', () => {
  const me = { riotId: 'Eu#BR1', team: 'ORDER' }, foe = { riotId: 'Mau#1', team: 'CHAOS' }, data = (gameTime, Events, mapTerrain) => ({ gameData: { gameTime, mapTerrain }, allPlayers: [me, foe], events: { Events } })
  assert.deepEqual(K.objectives(data(400, []), me).next, [])
  const ev = [{ EventName: 'DragonKill', EventTime: 400, KillerName: 'Eu', DragonType: 'Fire' }, { EventName: 'TurretKilled', EventTime: 410, TurretKilled: 'Turret_T2_L_03_A' }, { EventName: 'TurretKilled', EventTime: 411, TurretKilled: 'Turret_TChaos_L1_P3_1' }]
  const r = K.objectives(data(420, ev), me); assert.equal(r.us.dragons[0], 'Infernal'); assert.equal(r.us.towers, 2); assert.equal(r.last.ours, true); assert.deepEqual(r.next, [{ name: 'Dragão', secs: 280 }]); assert.equal(r.soul, null)
  assert.match(K.moment({ me, time: 645, mode: 'ranked', obj: K.objectives(data(645, ev), me) })[1], /Dragão volta/); assert.equal(K.moment({ me, time: 645, mode: 'ranked', objRemind: false, obj: K.objectives(data(645, ev), me) }), null)
  const baron = who => [{ EventName: 'BaronKill', EventTime: 1500, KillerName: who }]; assert.deepEqual(K.objectives(data(1600, baron('Eu')), me).buff, { name: 'Barão', secs: 80 }); assert.equal(K.objectives(data(1600, baron('Mau')), me).buff, null, 'bônus do inimigo não é contado')
  assert.equal(K.objectives(data(1600, [...baron('Eu'), { EventName: 'ChampionKill', EventTime: 1550, KillerName: 'Mau', VictimName: 'Eu' }]), me).buff, null)
  assert.equal(K.objectives(data(1500, [], 'Ocean'), me).soul.name, 'do Oceano')
  const kill = K.objectives(data(900, [{ EventName: 'ChampionKill', EventTime: 890, KillerName: 'Eu', VictimName: 'Mau' }]), me); assert.match(K.moment({ me, time: 900, mode: 'ranked', obj: kill })[1], /Opções: .* ou /)
})
test('dicas do campeão, do adversário, da vantagem e por nível', () => {
  const c = o => ctx({ champ: { name: 'Zed', tag: 'Assassin', tips: ['Use a sombra.'] }, foe: { name: 'Ahri', tag: 'Mage', against: ['Desvie do encanto.'] }, ...o }), kinds = o => { const s = new Set(); for (let t = 600; t < 840; t += 30) { const x = K.tip(c({ ...o, time: t })); if (x) s.add(x.kind) } return s }
  assert.ok(kinds().has('Zed') && kinds().has('Contra Ahri')); assert.ok(kinds({ lead: 5 }).has('Você está na frente')); assert.ok(kinds({ lead: -5 }).has('Jogo difícil'))
  assert.ok(![...kinds({ level: 'pro' })].some(k => ['Onda', 'Mapa', 'Farm'].includes(k))); assert.ok(K.tip(ctx({ level: 'new' })).why); assert.equal(K.tip(ctx()).why, null)
  assert.ok(K.tip(ctx({ level: 'pro' })) === null, 'experiente sem aviso fica sem dica'); assert.equal(K.tip(c({ foe: { name: 'Vex', tag: 'Mage', against: [] }, time: 720 })).kind, 'Contra Vex')
})
