let C = null, drawn = '', said = ''
function beep() { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 740; g.gain.setValueAtTime(.05, a.currentTime); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + .35); o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + .36); o.onended = () => a.close() } catch { /* sem som */ } }
const o = document.getElementById('o')
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const pic = (id, cls = '') => { const i = C && C.items[id]; return i ? `<img class="${cls}" src="${esc(i.img)}" alt="${esc(i.name)}">` : '' }
async function show(s) {
  if (s.catalogReady && !C) C = (await window.nexo.call('catalog')).value
  const f = s.settings, r = document.documentElement
  r.dataset.accent = f.accent; const own = f.champTheme && s.face && s.face.hue !== null; r.dataset.own = own ? 'on' : 'off'; if (own) r.style.setProperty('--hue', s.face.hue); r.style.setProperty('--a', f.opacity); document.body.classList.toggle('moving', s.moving)
  const l = s.live || (s.moving ? { kda: [3, 1, 5], csMin: 7.2, csGoal: f.csGoal, farm: { cs: 72, need: 70, left: 0 }, vision: 8, tip: { kind: 'Onda', text: 'As dicas da partida aparecem aqui.' } } : null)
  if (!l) return
  const b = s.build, full = !f.mini
  const okCs = l.csMin === null || l.csMin >= l.csGoal
  const line = (label, ids, on) => ids && ids.length ? `<div class="line ${on ? 'now' : ''}"><span class="dim">${label}</span>${ids.map(i => pic(i)).join('')}</div>` : ''
  // A primeira linha é a opção escolhida; o atalho passa para a próxima.
  const n = b ? b.core.length : 0, order = Array.from({ length: Math.min(n, 2) }, (_, i) => (s.cycle + i) % n)
  const rows = full && b ? (f.showItems ? order.map((c, i) => line('Opção ' + (c + 1), b.core[c].ids, i === 0 && n > 1)).join('') : '') + (f.showExtra ? line('Botas', b.boots && b.boots.ids) + line('Final', [...new Set(b.last.flatMap(x => x.ids))].slice(0, 5)) : '') : ''
  const skills = full && f.showSkills && b && b.skills.length ? `<div><span class="dim">Habilidades: ${esc(b.skillMax.join(' > '))}</span><div class="order">${b.skills.map(k => `<b class="${esc(k[0])}">${esc(k[0])}</b>`).join('')}</div></div>` : ''
  const nums = f.showNumbers || f.mini ? `<div class="nums"><span><b>${l.kda.join('/')}</b><span class="dim">A/M/A</span></span>${Number.isInteger(l.vision) && !f.mini ? `<span><b>${l.vision}</b><span class="dim">Visão</span></span>` : ''}${l.support ? '' : `<span><b class="${okCs ? 'good' : 'warn'}">${l.csMin === null ? '–' : l.csMin.toFixed(1).replace('.', ',')}</b><span class="dim">${f.mini ? 'Farm/min' : 'por min'}, meta ${l.csGoal}</span></span>`}</div>` : ''
  const fm = l.farm, w = fm ? Math.min(100, fm.need ? fm.cs / fm.need * 100 : 100) : 0
  const goal = fm && !f.mini && f.showNumbers ? `<div class="farm"><span>Farm <b class="${fm.left ? 'warn' : 'good'}">${fm.cs}</b> de ${fm.need}</span><span class="dim">${fm.left ? `faltam ${fm.left}` : 'na meta'}</span><svg viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="t" width="100" height="6"/><rect class="${fm.left ? 'lw' : 'lg'}" width="${w.toFixed(1)}" height="6"/></svg></div>` : ''
  const tip = full && f.showTips && l.tip ? `<div class="tip"><b>${esc(l.tip.kind)}</b>${esc(l.tip.text)}</div>` : ''
  const st = full && f.showStrong && l.strong, face = st && C && C.champions[st.id]
  const strong = st ? `<div class="strong"><div class="who">${face ? `<img src="${esc(face.img)}" alt="">` : ''}<span><b>${esc(st.name)} está forte</b><span class="dim">${st.kda.join('/')} no placar</span></span></div>${st.options.map(x => `<div class="line opt"><span class="dim">${esc(x.why)}: opções</span>${x.ids.map(i => pic(i)).join('')}</div>`).join('')}</div>` : ''
  if (l.remind && l.remind !== said && f.remindSound) beep()
  said = l.remind || ''
  const html = `${l.remind ? `<div class="remind">${esc(l.remind)}</div>` : ''}${s.moving ? '<div class="grab">Arraste para mover</div>' : ''}${nums ? `<div>${nums}${goal}</div>` : ''}${tip}${strong}${rows ? `<div>${rows}</div>` : ''}${skills}`
  if (html !== drawn) { o.innerHTML = html; drawn = html }
}
window.nexo.onState(show)
window.nexo.call('state').then(r => show(r.value))
