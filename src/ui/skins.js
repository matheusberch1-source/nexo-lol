// Coleção de skins, promoções, lista de desejos e maestrias.
const col = { tab: 'owned', q: '', data: null, busy: false, at: 0, on: null, error: false, mastery: null, merr: false }
const priceTag = p => p === undefined ? 'Preço indisponível' : p ? `${p.was ? `<s>${p.was.toLocaleString('pt-BR')}</s> ` : ''}${p.rp.toLocaleString('pt-BR')} RP` : 'Fora da loja'
const wished = id => S.settings.wish.includes(id)
const heart = (id, name) => `<button class="wish ${wished(id) ? 'on' : ''}" data-wish="${id}" aria-pressed="${wished(id)}" title="${wished(id) ? 'Tirar da lista de desejos' : 'Pôr na lista de desejos'}" aria-label="${wished(id) ? 'Tirar' : 'Pôr'} ${esc(name)} ${wished(id) ? 'da' : 'na'} lista de desejos">${ic('heart')}</button>`
function loadShelves(force) {
  if (col.busy || (!force && col.on === S.connected && Date.now() - col.at < 12e4)) return
  col.busy = true; col.on = S.connected
  call('shelf').then(d => { col.data = d; col.error = false }).catch(() => { col.error = true }).then(() => { col.busy = false; col.at = Date.now(); draw() })
}
const daysLeft = t => { const h = (Date.parse(t) - Date.now()) / 36e5; return !(h > 0) || h > 24 * 90 ? '' : h < 24 ? 'acaba hoje' : `faltam ${Math.floor(h / 24)} dia${h < 48 ? '' : 's'}` }
function skinCard(s) {
  const p = s.price, off = p && p.was ? Math.round((1 - p.rp / p.was) * 100) : 0, end = off ? daysLeft(p.until) : ''
  return `<div><button data-show="${s.championId}" class="${s.owned || col.tab === 'sales' ? '' : 'no'}"><img src="${esc(cardOf(s.championId, s.id % 1000))}" loading="lazy" alt="">${off ? `<em class="num">-${off}%</em>` : s.owned ? '' : `<i>${ic('lock')}</i>`}<span>${esc(s.name)}<small class="num">${s.owned ? (col.tab === 'wish' ? 'Você já tem' : esc(nameOf(s.championId))) : priceTag(p)}</small>${end ? `<small class="dim">${end}</small>` : ''}</span></button>${s.owned && col.tab !== 'wish' ? '' : heart(s.id, s.name)}</div>`
}
function colGrid() {
  const all = col.tab === 'wish' ? col.data.wish.filter(s => wished(s.id)) : col.data[col.tab], q = norm(col.q)
  const l = all.filter(s => champ(s.championId) && norm(s.name + ' ' + nameOf(s.championId)).includes(q))
  if (l.length) return l.map(skinCard).join('')
  return `<p class="dim">${q && all.length ? 'Nenhuma skin com esse nome.' : { owned: 'Você ainda não tem skins.', sales: col.data.old ? 'Abra o LoL para ver as promoções de agora.' : col.data.store ? 'Nenhuma skin em promoção agora.' : 'A loja do LoL não respondeu. Tente daqui a pouco.', wish: 'Sua lista está vazia. Toque no coração de uma skin para guardar aqui.' }[col.tab]}</p>`
}
function masteryPage() {
  if (!S.connected && !col.mastery) return '<p class="dim">Abra o LoL para ver suas maestrias.</p>'
  if (!col.mastery) { if (!col.merr) { col.merr = true; call('mastery').then(m => { col.mastery = m; draw() }).catch(() => { setTimeout(() => { col.merr = false }, 15e3) }) } return skel(5) }
  const need = m => [m.left ? `faltam ${m.left.toLocaleString('pt-BR')} pontos` : 'pontos completos', m.marks ? `falta${m.marks === 1 ? '' : 'm'} ${m.marks} marca${m.marks === 1 ? '' : 's'}` : ''].filter(Boolean).join(' e ')
  return col.mastery.length ? `<div class="mast">${col.mastery.map(m => `<button data-champ="${m.championId}">${img(champ(m.championId))}<span><b>${esc(nameOf(m.championId))}</b><small>Nível ${m.level} para ${m.level + 1}: ${need(m)}</small>${bar(m.done * 100, 100)}</span></button>`).join('')}</div>` : '<p class="dim">O LoL ainda não informou suas maestrias.</p>'
}
function skinsHome() {
  loadShelves()
  const d = col.data, n = { owned: d && d.owned.length, sales: d && d.sales.length, wish: S.settings.wish.length }
  const seg = Object.entries({ owned: 'Minhas skins', sales: 'Em promoção', wish: 'Lista de desejos', mastery: 'Maestria perto de subir' }).map(([k, v]) => `<button class="${col.tab === k ? 'on' : ''}" data-ctab="${k}">${v}${n[k] ? ` <span class="num dim">${n[k]}</span>` : ''}</button>`).join('')
  const note = !d ? '' : d.old ? 'LoL fechado: esta é a última lista que o Nexo viu.' : { owned: `Você tem ${d.owned.length} de ${d.total} skins. Primeiro, as dos campeões que você mais joga.`, sales: 'Primeiro, as dos campeões que você mais joga.', wish: 'Quando uma entrar em promoção, o Nexo avisa com o LoL aberto.' }[col.tab]
  const page = col.tab === 'mastery' ? masteryPage() : d ? `<p class="dim">${note}</p><div class="skins" id="cgrid">${colGrid()}</div>` : col.error ? empty('Não consegui ler suas skins', 'O LoL não respondeu agora.', '<button class="plain" data-cagain>Tentar de novo</button>') : col.busy ? skel(5) : empty('Abra o LoL', 'Sua coleção vem do cliente do jogo.')
  return `<div class="head"><h1 class="grow">Coleção</h1>${col.tab === 'mastery' ? '' : `<input type="search" id="cq" placeholder="Buscar skin ou campeão" aria-label="Buscar skin" value="${esc(col.q)}">`}</div><div class="seg">${seg}</div>${page}`
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-ctab],[data-wish],[data-show],[data-cagain]')
  if (!b) return
  const d = b.dataset
  if (d.ctab) { if (d.ctab === 'mastery' && S.connected) { col.mastery = null; col.merr = false } col.tab = d.ctab; return tab === 'skins' ? draw() : go('skins') }
  if ('cagain' in d) return loadShelves(true)
  if (d.show) { const id = Number(d.show); openChamp(id, null, 'ranked'); ui.sub = 'skins'; return draw() }
  const id = Number(d.wish), was = wished(id), wish = was ? S.settings.wish.filter(x => x !== id) : [...S.settings.wish, id]
  try { await call('setting', { key: 'wish', value: wish }); S.settings.wish = wish; toast(was ? 'Saiu da lista de desejos.' : 'Na lista de desejos. Aviso quando entrar em promoção.') } catch (err) { return toast(err.message) }
  draw(); loadShelves(true)
})
document.addEventListener('input', e => { if (e.target.id === 'cq') { col.q = e.target.value; const g = $('#cgrid'); if (g) g.innerHTML = colGrid() } })
// Arte que não existe no servidor de imagens: fica só o nome.
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.closest('.skins,.skinrow')) e.target.classList.add('gone') }, true)
