let C = null, drawn = ''
const o = document.getElementById('o')
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const pic = (id, cls = '') => { const i = C && C.items[id]; return i ? `<img class="${cls}" src="${esc(i.img)}" alt="${esc(i.name)}">` : '' }
async function show(s) {
  if (s.catalogReady && !C) C = (await window.nexo.call('catalog')).value
  const l = s.live
  if (!l) return
  const b = s.build
  const okCs = l.csMin === null || l.csMin >= l.csGoal
  const line = (label, ids) => ids && ids.length ? `<div class="line"><span class="dim">${label}</span>${ids.map(i => pic(i)).join('')}</div>` : ''
  const items = b && b.core.length ? `<div>${b.core.slice(0, 2).map((c, i) => line('Opção ' + (i + 1), c.ids)).join('')}${line('Botas', b.boots && b.boots.ids)}${line('Final', [...new Set(b.last.flatMap(x => x.ids))].slice(0, 5))}</div>` : ''
  const skills = b && b.skills.length ? `<div><span class="dim">Habilidades: ${esc(b.skillMax.join(' > '))}</span><div class="order">${b.skills.map(k => `<b class="${esc(k[0])}">${esc(k[0])}</b>`).join('')}</div></div>` : ''
  const html = `${items}${skills}<div class="nums"><span><b>${l.kda.join('/')}</b><span class="dim">A/M/A</span></span>${l.support ? '' : `<span><b class="${okCs ? 'good' : 'warn'}">${l.csMin === null ? '–' : l.csMin.toFixed(1).replace('.', ',')}</b><span class="dim">Farm/min, meta ${l.csGoal}</span></span>`}</div>`
  if (html !== drawn) { o.innerHTML = html; drawn = html }
}
window.nexo.onState(show)
window.nexo.call('state').then(r => show(r.value))
