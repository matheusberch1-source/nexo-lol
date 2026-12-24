// Painel sobre o jogo. A mesma página serve ao painel e à janela separada de dicas (#dicas).
const ASIDE = location.hash === '#dicas', FARM = location.hash === '#farm'
let C = null, drawn = '', said = '', lastTip = ''
function beep() { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 740; g.gain.setValueAtTime(.05, a.currentTime); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + .35); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + .36); o.onended = () => a.close() } catch { /* sem som */ } }
const o = document.getElementById('o')
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const n1 = v => v.toFixed(1).replace('.', ','), num = v => Math.round(v).toLocaleString('pt-BR')
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const item = id => C && C.items[id], champ = id => C && C.champions[id]
const pic = (id, cls = '') => { const i = item(id); return i ? `<img class="${cls}" src="${esc(i.img)}" alt="${esc(i.name)}">` : '' }
const face = (id, cls = '') => { const c = champ(id); return c ? `<img class="${cls}" src="${esc(c.img)}" alt="${esc(c.name)}">` : '' }
// Item com o motivo ao lado. Num grupo que já diz o motivo principal, mostra o segundo.
const why = (id, more) => { const i = item(id); return i ? `<span class="why">${pic(id)}<small>${esc(((l => (more && l[1]) || l[0])((i.why || i.name).split(' e '))))}</small></span>` : '' }

const KIND = { Onda: 'route', 'Visão': 'eye', Mapa: 'map', Farm: 'coins', Objetivo: 'crown', 'O que dá para fazer': 'swords', Itens: 'shield', Ouro: 'coins', Luta: 'swords', 'Volta à base': 'house', 'Enquanto espera': 'clock', 'Depois do abate': 'swords', 'Você está na frente': 'trending-up', 'Jogo difícil': 'shield', champ: 'star', foe: 'target' }
// Desenhos de onda: sua torre à esquerda, a inimiga à direita. [suas tropas, tropas inimigas, onde se encontram, legenda]
const WAVES = { freeze: [2, 4, 34, 'Segurar perto da sua torre'], slow: [5, 2, 62, 'Juntar as suas tropas'], crash: [6, 1, 86, 'Empurrar até a torre inimiga'] }
function wave(k) {
  const w = WAVES[k]
  if (!w) return ''
  const dots = (n, x, d, c) => Array.from({ length: n }, (_, i) => `<circle class="${c}" cx="${x + d * (5 + Math.floor(i / 2) * 7)}" cy="${n === 1 ? 15 : i % 2 ? 19 : 11}" r="2.6"/>`).join('')
  return `<div class="wave"><svg viewBox="0 0 120 30" role="img" aria-label="${w[3]}"><path class="lane" d="M8 25H112"/><path class="mine" d="M4 25V11l4-5 4 5v14z"/><path class="foe" d="M108 25V11l4-5 4 5v14z"/>${dots(w[0], w[2], -1, 'mine')}${dots(w[1], w[2], 1, 'foe')}</svg><small>${w[3]}</small></div>`
}
// Regiões onde a visão ajuda em cada fase, no mapa oficial.
const SPOTS = [
  [0, 840, 'Rio, dos dois lados', [[3300, 11300], [11700, 3500], [6300, 8500], [8500, 6300]]],
  [840, 1500, 'Dragão e entradas do rio', [[9866, 4414], [11700, 3500], [8500, 6300], [5007, 10471]]],
  [1500, 1e9, 'Barão e dragão', [[5007, 10471], [3300, 11300], [9866, 4414], [6300, 8500]]]
]
function visionMap(time) {
  const s = SPOTS.find(x => time >= x[0] && time < x[1])
  return `<div class="map"><svg viewBox="0 0 100 100" role="img" aria-label="${s[2]}"><image href="${esc(C.map)}" width="100" height="100"/>${s[3].map(([x, y]) => `<circle cx="${(x / 148.2).toFixed(1)}" cy="${(100 - y / 148.8).toFixed(1)}" r="5"/>`).join('')}</svg><span><b>Visão agora</b><span class="dim">${s[2]}. Use o arbusto ou a entrada mais próxima de onde você está.</span></span></div>`
}
function farmChart(c) {
  const all = [...c.points, ...c.goals], x0 = c.points[0][0], x1 = c.points[c.points.length - 1][0], hi = Math.max(10, ...all.map(p => p[1]))
  const d = l => l.map(([x, y], i) => `${i ? 'L' : 'M'}${((x - x0) / Math.max(1, x1 - x0) * 200).toFixed(1)} ${(56 - y / hi * 52).toFixed(1)}`).join('')
  return `<b class="t">Farm até agora</b><svg class="fchart" viewBox="0 0 200 60" preserveAspectRatio="none" role="img" aria-label="Farm e meta"><path class="goal" d="${d(c.goals)}"/><path class="mine" d="${d(c.points)}"/></svg><div class="legend"><span class="mine">Você</span><span class="goal">Meta</span></div>`
}
const ringOf = (v, max, ok, text, under) => `<div class="ring ${ok ? 'ok' : ''}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27"/><circle class="v" cx="32" cy="32" r="27" stroke-dasharray="${(Math.max(0, Math.min(1, max ? v / max : 1)) * 169.6).toFixed(1)} 170"/></svg><div><b>${text}</b><small>${under}</small></div></div>`
const barOf = (p, ok) => `<svg class="bar" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="t" width="100" height="6"/><rect class="${ok ? 'lg' : 'lw'}" width="${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}" height="6"/></svg>`

// Exemplo mostrado enquanto você move o painel fora de uma partida.
const sample = f => ({ time: 600, kda: [3, 1, 5], csMin: 7.2, csGoal: f.csGoal, level: 9, role: 'mid', mode: 'ranked', bag: [], option: 0, farm: { cs: 72, need: 70, left: 0 }, vision: 8, visionGoal: 7, dead: null, tip: { kind: 'Onda', tag: 'Onda', text: 'As dicas da partida aparecem aqui.', wave: 'slow' }, team: [] })

const block = {
  me(s, l, f) {
    if (!f.showNumbers) return ''
    const sup = l.role === 'support' && f.byRole
    const third = sup || l.csMin === null ? (Number.isInteger(l.vision) ? `<span><b class="${l.vision >= l.visionGoal ? 'good' : 'warn'}">${l.vision}</b><small>visão, meta ${l.visionGoal}</small></span>` : '') : `<span><b class="${l.csMin >= l.csGoal ? 'good' : 'warn'}">${n1(l.csMin)}</b><small>por min, meta ${n1(l.csGoal)}</small></span>`
    return `<div class="me">${l.id ? `<span class="pt">${face(l.id)}<i>${l.level}</i></span>` : ''}<span><b>${l.kda.join('/')}</b><small>A/M/A</small></span>${third}</div>${l.dead !== null && l.dead !== undefined ? `<div class="back">${ic('clock', 's')}Volta em <b>${l.dead}s</b></div>` : ''}${l.objectives && l.objectives.buff ? `<div class="back on">${ic('crown', 's')}Bônus do ${esc(l.objectives.buff.name)}: <b>${clock(l.objectives.buff.secs)}</b></div>` : ''}`
  },
  farm(s, l, f, style) {
    if (!f.showNumbers || !l.mode) return ''
    const sup = l.role === 'support' && f.byRole, m = l.farm
    if (sup || !m) {
      if (!Number.isInteger(l.vision) || l.visionGoal === null) return ''
      const left = Math.max(0, l.visionGoal - l.vision)
      return `<div class="farm">${ringOf(l.vision, l.visionGoal, !left, l.vision, 'visão')}<div><b class="${left ? 'warn' : 'good'}">${left ? `faltam ${left} de visão` : 'Visão na meta'}</b><small>Meta de agora: ${l.visionGoal}</small></div></div>`
    }
    const side = [], up = l.pace && { up: ['good', 'Ritmo acelerou'], down: ['warn', 'Ritmo caiu'], same: ['', 'Ritmo igual'] }[l.pace.trend]
    if (up) side.push(`<small class="${up[0]}">${up[1]}: ${n1(l.pace.now)}/min</small>`)
    if (l.rival) side.push(`<small>${face(l.rival.id, 'xs')}<span class="${l.rival.diff >= 0 ? 'good' : 'warn'}">${l.rival.diff > 0 ? '+' : l.rival.diff < 0 ? '−' : ''}${Math.abs(l.rival.diff)}</span> contra ${esc(l.rival.name)}</small>`)
    const v = l.visionGoal !== null && Number.isInteger(l.vision) ? Math.max(0, l.visionGoal - l.vision) : null
    if (v !== null && style !== 'min') side.push(`<small>${ic('eye', 's')}Visão ${l.vision} de ${l.visionGoal}</small>`)
    const ten = l.ten && style !== 'min' ? (l.ten.result !== undefined ? `<div class="ten ${l.ten.done ? 'done' : ''}">${ic(l.ten.done ? 'trophy' : 'target', 's')}10 minutos: ${l.ten.result} de ${l.ten.need}. ${l.ten.done ? 'Desafio cumprido!' : 'Na próxima vai.'}</div>` : `<div class="ten">${ic('target', 's')}Desafio dos 10 min: ${l.ten.left ? `faltam ${l.ten.left}` : 'já cumprido'}<b>${clock(l.ten.secs)}</b></div>`) : ''
    const head = `<b class="${m.left ? 'warn' : 'good'}">${m.left ? `faltam ${m.left}` : 'Farm na meta'}</b>`, info = `<div>${head}<small>Meta de agora: ${m.need}${l.autoGoal ? ' (sua média)' : ''}</small>${side.join('')}</div>`
    return (f.farmLook === 'bar' ? `<div class="farm flat">${info}<b class="n">${m.cs}</b>${barOf(m.need ? m.cs / m.need : 1, !m.left)}</div>` : `<div class="farm">${ringOf(m.cs, m.need, !m.left, m.cs, 'farm')}${info}</div>`) + ten
  },
  tip(s, l, f) {
    const t = f.showTips && l.tip
    return t ? `<div class="tipin">${ic(KIND[t.tag] || KIND[t.kind] || 'zap')}<div><b>${esc(t.kind)}</b>${esc(t.text)}${t.why ? `<small class="because">${esc(t.why)}</small>` : ''}${wave(t.wave)}</div></div>` : ''
  },
  strong(s, l, f) {
    if (!f.showStrong || (!l.strong && !(l.team || []).length)) return ''
    const st = l.strong, opts = x => `<div class="opt"><small>${esc(x.why)}: opções</small><div class="whys">${x.ids.map(i => why(i, !x.why.startsWith('Botas'))).join('')}</div></div>`
    return (st ? `<div class="who">${face(st.id)}<span><b>${esc(st.name)} está forte</b><small>${st.kda.join('/')} no placar</small></span></div>${st.options.map(opts).join('')}` : '') + (l.team || []).map(opts).join('')
  },
  gold(s, l, f) {
    const n = f.showGold && l.next, i = n && item(n.id)
    return i ? `<div class="next">${pic(n.id)}<div><b>${esc(i.name)}</b><small>${n.left ? `Faltam ${num(n.left)} de ouro` : 'Já dá para comprar'}${i.why ? `, ${esc(i.why)}` : ''}</small>${barOf(n.done, !n.left)}</div></div>${n.left && n.fits.length ? `<div class="fits"><small>Cabe agora</small>${n.fits.map(x => pic(x)).join('')}</div>` : ''}` : ''
  },
  objectives(s, l, f) {
    const b = f.showObjectives && l.objectives
    if (!b) return ''
    const row = (t, x, cls) => `<tr class="${cls}"><th>${t}</th><td>${x.towers}</td><td>${x.dragons.length}</td><td>${x.barons}</td></tr>`
    const kinds = b.us.dragons.length ? `<small>Seus dragões: ${b.us.dragons.map(esc).join(', ')}</small>` : ''
    return `<table><tr><th></th><td>Torres</td><td>Dragões</td><td>Barão</td></tr>${row('Seu time', b.us, 'us')}${row('Inimigo', b.them, 'them')}</table>${kinds}${b.soul ? `<small>Alma ${esc(b.soul.name)}: ${esc(b.soul.effect)}</small>` : ''}${f.objRemind ? b.next.map(n => `<small>${esc(n.name)} volta em cerca de <b>${clock(n.secs)}</b></small>`).join('') : ''}`
  },
  items(s, l, f) {
    const b = s.build
    if (!b) return ''
    const have = new Set(l.bag || []), n = b.core.length, at = l.option || 0, own = i => pic(i, (l.bag || []).length ? (have.has(i) ? 'got' : 'miss') : '')
    const line = (label, ids, on) => ids && ids.length ? `<div class="line ${on ? 'now' : ''}"><small>${label}</small>${ids.map(own).join('')}</div>` : ''
    // A primeira linha é a opção em uso; o atalho passa para a próxima.
    const order = Array.from({ length: Math.min(n, 2) }, (_, i) => (at + i) % n)
    return (f.showItems ? order.map((c, i) => line('Opção ' + (c + 1), b.core[c].ids, i === 0 && n > 1)).join('') : '') + (f.showExtra ? line('Botas', b.boots && b.boots.ids) + line('Final', [...new Set(b.last.flatMap(x => x.ids))].slice(0, 5)) : '')
  },
  skills(s, l, f) { const b = s.build; return f.showSkills && b && b.skills.length ? `<small>Habilidades: ${esc(b.skillMax.join(' > '))}</small><div class="order">${b.skills.map((k, i) => `<b class="${esc(k[0])} ${i === l.level ? 'cur' : ''}">${esc(k[0])}</b>`).join('')}</div>` : '' },
  map: (s, l, f) => (f.showMap && C && l.mode === 'ranked' ? visionMap(l.time || 0) : ''),
  chart: (s, l, f) => (f.showChart && l.chart ? farmChart(l.chart) : '')
}
// Blocos de cada estilo. Quando falta altura, os de baixo saem primeiro.
const STYLE = { min: ['me', 'farm', 'tip'], cards: ['me', 'farm', 'tip', 'strong', 'gold', 'items', 'objectives', 'skills'], full: ['me', 'farm', 'tip', 'strong', 'gold', 'items', 'objectives', 'map', 'skills', 'chart'] }
const SPLIT = ['tip', 'strong', 'objectives', 'map']
function blocksFor(s, l, f, style) {
  if (f.farmAt === 'hud') return blocksOf(s, l, f, style).filter(b => b !== 'farm')
  return blocksOf(s, l, f, style)
}
function blocksOf(s, l, f, style) {
  let keep = STYLE[style], order = f.order
  if (f.byRole && style === 'cards') {
    if (l.role === 'support') { keep = [...keep, 'map']; order = ['me', 'farm', 'tip', 'map', ...order.filter(b => !['me', 'farm', 'tip', 'map'].includes(b))] }
    if (l.role === 'jungle') order = ['me', 'farm', 'tip', 'objectives', ...order.filter(b => !['me', 'farm', 'tip', 'objectives'].includes(b))]
  }
  if (f.slim) keep = ['farm', 'tip']
  if (f.tipsAt === 'split') keep = keep.filter(b => SPLIT.includes(b) === ASIDE)
  if (f.tipsAt === 'strip') keep = ASIDE ? [] : keep.filter(b => b !== 'tip')
  return order.filter(b => keep.includes(b))
}
// Barra deitada: os mesmos dados em peças baixas. A segunda fileira só entra no Completo e enquanto você renasce.
// Os números do farm (ou da visão, no suporte), para a barra e para o quadro abaixo do farm do LoL.
function farmOf(l, f) {
  if (!f.showNumbers || !l.mode) return null
  const sup = l.role === 'support' && f.byRole, m = !sup && l.farm
  if (!m && (!Number.isInteger(l.vision) || l.visionGoal === null)) return null
  const v = m ? m.cs : l.vision, need = m ? m.need : l.visionGoal, left = Math.max(0, need - v)
  const sub = m && l.ten && l.ten.result === undefined && l.ten.secs <= 120 ? `10 min em ${clock(l.ten.secs)}` : m && l.rival ? `${l.rival.diff > 0 ? '+' : l.rival.diff < 0 ? '−' : ''}${Math.abs(l.rival.diff)} contra ${esc(l.rival.name)}` : m ? '' : 'visão'
  return { v, need, left, sub, what: m ? 'farm' : 'visão' }
}
function hud(l, f) {
  const m = farmOf(l, f)
  return m ? `<div class="b hud"><div><span><b class="n">${m.v}</b> de ${m.need}</span><b class="${m.left ? 'warn' : 'good'}">${m.left ? `faltam ${m.left}` : 'na meta'}</b><small>${m.sub}</small></div>${barOf(m.need ? m.v / m.need : 1, !m.left)}</div>` : ''
}
const bit = {
  me: (s, l, f) => (f.showNumbers ? `${l.id ? `<span class="pt">${face(l.id)}<i>${l.level}</i></span>` : ''}<span><b class="n">${l.kda.join('/')}</b><small>${l.dead != null ? `volta em ${l.dead}s` : l.objectives && l.objectives.buff ? `${esc(l.objectives.buff.name)} ${clock(l.objectives.buff.secs)}` : l.csMin != null && l.role !== 'support' ? `${n1(l.csMin)} por min` : 'A/M/A'}</small></span>` : ''),
  farm(s, l, f) { const m = farmOf(l, f); return m ? `${ringOf(m.v, m.need, !m.left, m.v, m.what)}<span><b class="${m.left ? 'warn' : 'good'}">${m.left ? `faltam ${m.left}` : 'na meta'}</b><small>${m.sub && m.sub !== 'visão' ? m.sub : `meta ${m.need}`}</small></span>` : '' },
  tip(s, l, f) { const t = f.showTips && l.tip; return t ? `${ic(KIND[t.tag] || KIND[t.kind] || 'zap')}<p><b>${esc(t.kind)}</b> ${esc(t.text)}</p>` : '' },
  strong(s, l, f) {
    const st = f.showStrong && l.strong, g = (st && st.options[0]) || (f.showStrong && (l.team || [])[0])
    return st || g ? `<span>${st ? `<small class="fo">${face(st.id, 'xs')}${esc(st.name)} ${st.kda.join('/')}</small>` : `<small>${esc(g.why)}</small>`}${g ? `<span class="im">${g.ids.map(i => pic(i)).join('')}</span>` : '<small>está forte</small>'}</span>` : ''
  },
  gold(s, l, f) { const n = f.showGold && l.next; return n && item(n.id) ? `${pic(n.id)}<span><b>${n.left ? num(n.left) : 'Dá para comprar'}</b><small>${n.left ? 'de ouro faltando' : 'próximo item'}</small>${barOf(n.done, !n.left)}</span>` : '' },
  items(s, l, f) { const b = s.build, c = b && f.showItems && b.core[l.option || 0], have = new Set(l.bag || []); return c ? `<span><small>Opção ${(l.option || 0) + 1}</small><span class="im">${c.ids.map(i => pic(i, have.size ? (have.has(i) ? 'got' : 'miss') : '')).join('')}</span></span>` : '' }
}
function row(s, l, f, style, dead) {
  const jungle = l.role === 'jungle' && f.byRole, first = style === 'min' ? ['me', 'farm', 'tip'] : ['me', 'farm', 'tip', 'gold', 'strong', 'items'], under = ['items', 'objectives', 'skills', 'map']
  const out = [...(f.tipsAt === 'panel' ? [] : ['tip']), ...(f.farmAt === 'hud' ? ['farm'] : []), ...(f.slim ? ['me', 'gold', 'strong', 'items'] : [])], list = f.order.filter(b => first.includes(b) && !out.includes(b))
  const one = list.map(b => { const h = bit[b](s, l, f); return h ? `<div class="b b-${b}" data-b="${b}">${h}</div>` : '' }).join('')
  const two = f.slim ? [] : dead || style === 'full' ? f.order.filter(b => under.includes(b)) : jungle && style === 'cards' ? ['objectives'] : []
  const more = two.map(b => { const h = block[b](s, l, f, style); return h ? `<div class="b b-${b}" data-b="${b}">${h}</div>` : '' }).join('')
  return `<div class="r">${one}</div>${more ? `<div class="r two">${more}</div>` : ''}`
}
function strip(l, f) {
  const m = f.farmAt === 'hud' || (l.role === 'support' && f.byRole) ? null : l.farm, t = f.showTips && l.tip
  return `<div class="strip">${m ? `<span class="${m.left ? 'warn' : 'good'}"><b>${m.cs}</b>${m.left ? ` faltam ${m.left}` : ' na meta'}</span>` : f.farmAt !== 'hud' && Number.isInteger(l.vision) ? `<span><b>${l.vision}</b> de ${l.visionGoal} de visão</span>` : ''}${t ? `<span class="t">${ic(KIND[t.tag] || KIND[t.kind] || 'zap', 's')}<span><b>${esc(t.kind)}</b> ${esc(t.text)}</span></span>` : ''}</div>`
}
async function show(s) {
  if (s.catalogReady && !C) C = (await window.nexo.call('catalog')).value
  const f = s.settings, r = document.documentElement
  r.dataset.accent = f.accent; const own = f.champTheme && s.face && s.face.hue !== null; r.dataset.own = own ? 'on' : 'off'; if (own) r.style.setProperty('--hue', s.face.hue); r.style.setProperty('--a', f.opacity); r.dataset.anim = f.anim && !f.light ? 'on' : 'off'; document.body.classList.toggle('moving', s.moving)
  const l = s.live || (s.moving ? sample(f) : null)
  if (!l) return
  if (FARM) {
    document.body.className = ['farmbox', s.moving && 'moving'].filter(Boolean).join(' ')
    const h = `${s.moving ? '<div class="grab">Arraste para mover</div>' : ''}${hud(l, f)}`
    if (h !== drawn) { o.innerHTML = h; drawn = h }
    return
  }
  const dead = !f.slim && l.dead !== null && l.dead !== undefined && f.bigDead && f.tipsAt !== 'strip', style = dead ? 'full' : f.style
  const flat = f.layout === 'row' && !ASIDE
  document.body.className = [flat && 'flat', s.moving && 'moving', dead && 'dead', 'st-' + style, ASIDE && 'aside', ASIDE && f.tipsAt === 'strip' && 'top'].filter(Boolean).join(' ')
  if (!ASIDE && l.remind && l.remind !== said && f.remindSound) beep()
  said = l.remind || ''
  const list = blocksFor(s, l, f, style)
  const html = `${l.remind && ASIDE === (f.tipsAt !== 'panel') ? `<div class="remind">${esc(l.remind)}</div>` : ''}${s.moving ? '<div class="grab">Arraste para mover</div>' : ''}${ASIDE && f.tipsAt === 'strip' ? strip(l, f) : flat ? row(s, l, f, style === 'full' && f.style !== 'full' ? f.style : style, dead) : list.map(b => { const h = block[b](s, l, f, style); return h ? `<div class="b b-${b}" data-b="${b}">${h}</div>` : '' }).join('')}`
  if (html === drawn) return
  o.innerHTML = html; drawn = html
  const key = l.tip ? l.tip.kind + l.tip.text.replace(/\d+/g, '') : ''
  if (key !== lastTip) { lastTip = key; const t = o.querySelector('.b-tip,.strip .t'); if (t) t.classList.add('new') }
  if (flat) {
    // Falta largura: saem as últimas peças, menos você, farm e dica.
    for (const r of o.querySelectorAll('.r')) while (r.scrollWidth > r.clientWidth + 1) { const e = [...r.children].reverse().find(x => r.classList.contains('two') || !['me', 'farm', 'tip'].includes(x.dataset.b)); if (!e) break; e.remove() }
    return
  }
  for (const b of [...list].reverse()) {
    if (o.scrollHeight <= innerHeight) break
    const e = o.querySelector(`[data-b=${b}]`)
    if (e && !['me', 'farm', 'tip'].includes(b)) e.remove()
  }
}
let last = null
addEventListener('resize', () => { drawn = ''; if (last) show(last) })
window.nexo.onState(s => { last = s; show(s) })
window.nexo.call('state').then(r => { last = r.value; show(r.value) })
