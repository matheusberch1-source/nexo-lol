// Mesmo código do app (src/main/patch.js).
const PATCHES = (() => {
// Compara dois patches do Data Dragon e diz o que mudou, em português.
const STAT = { hp: 'Vida', hpperlevel: 'Vida por nível', mp: 'Mana', mpperlevel: 'Mana por nível', movespeed: 'Velocidade', armor: 'Armadura', armorperlevel: 'Armadura por nível', spellblock: 'Resistência mágica', spellblockperlevel: 'Resistência mágica por nível', attackrange: 'Alcance', hpregen: 'Regeneração de vida', hpregenperlevel: 'Regeneração de vida por nível', mpregen: 'Regeneração de mana', mpregenperlevel: 'Regeneração de mana por nível', attackdamage: 'Dano de ataque', attackdamageperlevel: 'Dano de ataque por nível', attackspeed: 'Velocidade de ataque', attackspeedperlevel: 'Velocidade de ataque por nível' }
const sum = l => (l || []).reduce((a, b) => a + b, 0)
const major = v => v.split('.').slice(0, 2).join('.')
const previous = versions => versions.find(v => major(v) !== major(versions[0]))

function champions(old, now) {
  const out = []
  for (const [key, c] of Object.entries(now)) {
    const o = old[key]
    if (!o) { out.push({ id: Number(c.key), good: 1, lines: ['Campeão novo'] }); continue }
    const lines = []; let good = 0
    const add = (label, a, b, up) => { lines.push(`${label}: ${a} → ${b}`); good += up ? 1 : -1 }
    for (const k in STAT) if (o.stats[k] !== c.stats[k]) add(STAT[k], String(o.stats[k]).replace('.', ','), String(c.stats[k]).replace('.', ','), c.stats[k] > o.stats[k])
    c.spells.forEach((s, i) => {
      const p = o.spells[i], n = 'QWER'[i]
      if (!p || p.id !== s.id) return
      if (p.cooldownBurn !== s.cooldownBurn) add(`${n}, recarga`, p.cooldownBurn, s.cooldownBurn, sum(s.cooldown) < sum(p.cooldown))
      if (p.costBurn !== s.costBurn) add(`${n}, custo`, p.costBurn, s.costBurn, sum(s.cost) < sum(p.cost))
      if (p.rangeBurn !== s.rangeBurn) add(`${n}, alcance`, p.rangeBurn, s.rangeBurn, sum(s.range) > sum(p.range))
    })
    if (lines.length) out.push({ id: Number(c.key), good: Math.sign(good), lines })
  }
  return out
}
function items(old, now) {
  const out = [], seen = new Set()
  for (const [id, i] of Object.entries(now)) {
    if (Number(id) > 9999 || !i.maps || !i.maps['11'] || seen.has(i.name)) continue
    const o = old[id], lines = []
    if (!o) lines.push('Item novo')
    else {
      if (o.gold.total !== i.gold.total) lines.push(`Preço: ${o.gold.total} → ${i.gold.total}`)
      if (o.description !== i.description) lines.push('Atributos ou efeito mudaram')
    }
    if (lines.length) { seen.add(i.name); out.push({ id: Number(id), lines }) }
  }
  return out
}

// Diferença de vitória entre dois patches, por campeão e rota.
function movers(old, now) {
  const rows = []
  for (const c of now) for (const p of c.positions || []) {
    const o = ((old.find(x => x.id === c.id) || {}).positions || []).find(x => x.name === p.name)
    if (o && p.stats.pick_rate >= 0.005 && o.stats.pick_rate >= 0.005) rows.push({ id: c.id, position: p.name.toLowerCase(), win: p.stats.win_rate, diff: p.stats.win_rate - o.stats.win_rate })
  }
  rows.sort((a, b) => b.diff - a.diff)
  return { up: rows.filter(r => r.diff > 0).slice(0, 8), down: rows.filter(r => r.diff < 0).slice(-8).reverse() }
}
const PATCH = { previous, major, champions, items, movers }
return PATCH
})()
