// Liga endereços, busca e cliques.
const $ = s => document.querySelector(s), main = $('#tela'), pop = $('#pop')
document.querySelectorAll('[data-ic]').forEach(e => { e.outerHTML = ic(e.dataset.ic) })
const TITLE = { inicio: document.title, baixar: 'Baixar o Nexo', campeoes: 'Campeões · Nexo', melhores: 'Melhores do patch · Nexo', itens: 'Itens · Nexo', runas: 'Runas · Nexo', patch: 'Patch · Nexo' }
try { const t = localStorage.getItem('elo'); if (TIERN[t]) f.tier = t } catch { /* navegador sem armazenamento */ }
let turn = 0, last = ''
const route = () => { const p = location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x) } catch { return '' } }); return TITLE[p[0]] || p[0] === 'campeao' ? p : p[0] ? ['nada'] : ['inicio'] }
async function show(keep) {
  const n = ++turn, [name, ...args] = route(), page = name + '/' + (name === 'campeao' ? args[0] : '')
  if (pop.open) pop.close()
  document.title = TITLE[name] || 'Nexo'
  document.querySelectorAll('header nav a').forEach(a => { const on = a.hash === '#/' + (name === 'campeao' ? 'campeoes' : name); a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current') })
  // Trocar de rota ou aba no mesmo campeão mantém a tela até a nova chegar.
  if (page !== last) { f.rune = 0; main.innerHTML = `<div class="band top">${skel(name === 'patch' ? 8 : 6)}${name === 'patch' ? '<p class="note">Comparando os dois patches. Pode levar alguns segundos.</p>' : ''}</div>`; if (!keep) scrollTo(0, 0) } else main.classList.add('wait')
  let html
  try { await loadCatalog(); html = name === 'nada' ? '<div class="empty"><h1>Página não encontrada</h1><p>O endereço pode ter mudado.</p><a class="btn" href="#/">Ir para o início</a></div>' : await T[name](...args) } catch (e) { console.error(e); html = fail('Não consegui carregar agora') }
  if (n !== turn) return
  main.classList.remove('wait'); main.innerHTML = html
  if (page !== last && last && !keep) main.focus({ preventScroll: true })
  last = page
}
addEventListener('hashchange', () => { if (location.hash === '#tela') return; show() })

let tt
function toast(t) { $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 4000) }
const shut = '<button class="x" data-close aria-label="Fechar">✕</button>'
function open(html, cls = '') { pop.className = cls; pop.innerHTML = shut + html; if (!pop.open) pop.showModal(); pop.scrollTop = 0 }
function itemPop(id) {
  const i = C.items[id]; if (!i) return
  const row = (h, l) => { const g = [...new Set(l)].filter(x => C.items[x] && (h === 'Feito com' || C.items[x].shop)); return g.length ? `<h3>${h}</h3><div class="its">${g.map(itemBtn).join('')}</div>` : '' }
  open(`<div class="champ">${pic(i)}<div><h2>${esc(i.name)}</h2><b class="gold num">${big(i.total)} de ouro</b></div></div><p class="desc">${esc(i.desc)}</p>${row('Feito com', i.from)}${row('Vira', i.into)}`)
}
const runePop = id => { const r = C.runes[id]; if (r) open(`<div class="champ">${pic(r)}<div><h2>${esc(r.name)}</h2><span class="dim">${esc((C.runes[r.tree] || {}).name || '')}</span></div></div><p class="desc">${esc(r.desc || '')}</p>`) }
async function findOpen() { try { await loadCatalog() } catch { return toast('Sem internet agora. Tente de novo.') } open('<input type="search" id="sq" placeholder="Campeão, item ou runa" aria-label="Buscar no site" autocomplete="off"><div id="sr" class="found"></div>', 'search'); finds(''); $('#sq').focus() }
function finds(q) {
  const m = l => l.filter(x => norm(x.name).includes(norm(q))).sort((a, b) => norm(b.name).startsWith(norm(q)) - norm(a.name).startsWith(norm(q)) || a.name.localeCompare(b.name)).slice(0, 7)
  const c = m(Object.values(C.champions)), i = q ? m(Object.values(C.items).filter(x => x.shop)) : [], r = q ? m(Object.values(C.runes).filter(x => x.tree)) : []
  $('#sr').innerHTML = [...c.map(x => `<a href="${cUrl(x.id)}">${pic(x)}<b>${esc(x.name)}</b><small>Campeão</small></a>`), ...i.map(x => `<button data-item="${x.id}">${pic(x)}<b>${esc(x.name)}</b><small>Item</small></button>`), ...r.map(x => `<button data-rune="${x.id}">${pic(x)}<b>${esc(x.name)}</b><small>Runa</small></button>`)].join('') || '<p class="dim">Nada com esse nome.</p>'
}
document.addEventListener('click', async e => {
  if (e.target === pop) return pop.close()
  const b = e.target.closest('button,a'); if (!b) return
  const d = b.dataset
  if (b.classList.contains('skip')) { e.preventDefault(); return main.focus() }
  if (b.id === 'find') return findOpen()
  if (b.tagName === 'A') { if (pop.contains(b)) pop.close(); if (b.hash && b.hash === location.hash) scrollTo(0, 0); return }
  if ('close' in d) return pop.close()
  if (d.item) return itemPop(Number(d.item))
  if (d.rune) return runePop(Number(d.rune))
  if (d.skin) { const [k, n] = d.skin.split(':'); return open(`<img class="full" src="${splash(k, n)}" alt=""><h2>${esc(d.name)}</h2>`, 'skin') }
  if ('again' in d) { last = ''; return show() }
  if (d.opt) { f.rune = Number(d.opt); return show() }
  if ('fpos' in d || 'fcls' in d) { if ('fpos' in d) f.pos = d.fpos; else f.cls = d.fcls; return show() }
  if ('kind' in d) { f.kind = d.kind; return show() }
  if ('share' in d) { const url = location.origin + location.pathname; try { if (navigator.share) await navigator.share({ title: 'Nexo', text: 'Abrir no PC para instalar o Nexo', url }); else { await navigator.clipboard.writeText(url); toast('Link copiado.') } } catch (err) { if (err.name !== 'AbortError') toast(url) } }
})
document.addEventListener('input', e => {
  const v = e.target.value, id = e.target.id
  if (id === 'q') { f.q = v; $('#grid').innerHTML = T.grid() }
  if (id === 'iq') { f.iq = v; $('#igrid').innerHTML = T.items() }
  if (id === 'rq') { f.rq = v; $('#rgrid').innerHTML = T.runeList() }
  if (id === 'sq') finds(v)
})
document.addEventListener('change', e => { if (e.target.id === 'tier') { f.tier = e.target.value; f.rune = 0; try { localStorage.setItem('elo', f.tier) } catch { /* sem armazenamento */ } show() } })
document.addEventListener('keydown', e => {
  if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))) { e.preventDefault(); findOpen() }
  if (e.key === 'Enter' && e.target.id === 'sq') { const x = $('#sr a,#sr button'); if (x) { e.preventDefault(); x.click() } }
})
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.classList.add('gone') }, true)
show()
