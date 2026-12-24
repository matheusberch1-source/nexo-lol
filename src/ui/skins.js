// Conta: entra uma vez pela Riot e fica guardada no PC.
const when = t => { const d = new Date(t), day = x => new Date(x).toDateString(), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); return day(t) === day(Date.now()) ? `hoje, às ${h}` : day(t) === day(Date.now() - 864e5) ? `ontem, às ${h}` : `em ${d.toLocaleDateString('pt-BR')}` }
const linkBtn = () => `<button class="primary" data-link>${S.connected ? 'Conectar agora' : 'Entrar com a Riot'}</button>`
const linkCard = why => S.account ? '' : `<section class="gap link"><div>${ic('user')}</div><div><h2>${S.linking ? 'Esperando você entrar no LoL…' : 'Conecte sua conta'}</h2><p>${S.linking ? 'Faça o login na janela da Riot. Quando o LoL abrir, a conta aparece aqui sozinha.' : why}</p><p class="dim">Você entra na janela da própria Riot, só uma vez. O Nexo nunca vê sua senha.</p><div class="row">${linkBtn()}<button class="plain" data-folder>O LoL já está aberto e nada mudou</button></div></div></section>`
function accountDialog() {
  const a = S.account
  if (!a) pop.innerHTML = `${linkCard('Seu elo, suas partidas e suas skins ficam guardados e aparecem mesmo com o LoL fechado.')}<button class="plain" data-close>Fechar</button>`
  else pop.innerHTML = `<h1>${esc(a.name)} <small class="dim">#${esc(a.tag)}</small></h1><p class="good">${ic('circle-check', 's')} Conta conectada</p><p>Nível ${esc(a.level)}, ${a.owned} skin${a.owned === 1 ? '' : 's'}. Atualizada ${when(a.at)}.</p><p class="dim">O Nexo atualiza sozinho quando o LoL abre. Para trocar de conta, entre com a outra no LoL.</p><div class="row end"><button class="plain" data-link>${S.connected ? 'Atualizar agora' : 'Abrir o LoL'}</button><button class="primary" data-close>Pronto</button></div>`
  if (!pop.open) pop.showModal()
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-link],[data-account]')
  if (!b) return
  if ('account' in b.dataset) return accountDialog()
  const was = S.connected; b.disabled = true
  try { await call('link'); toast(was ? 'Conta atualizada.' : 'Abrindo o LoL. Entre com a sua conta.') } catch (err) { toast(err.message) }
  b.disabled = false; if (pop.open) pop.close(); draw()
})
// Coleção de skins, promoções, lista de desejos e maestrias.
const col = { tab: 'owned', q: '', data: null, busy: false, at: 0, on: null, error: false, mastery: null, merr: false }
const priceTag = p => p === undefined ? 'Preço indisponível' : p ? `${p.was ? `<s>${p.was.toLocaleString('pt-BR')}</s> ` : ''}${p.rp.toLocaleString('pt-BR')} RP` : 'Fora da loja'
const wished = id => S.settings.wish.includes(id)
const heart = (id, name) => `<button class="wish ${wished(id) ? 'on' : ''}" data-wish="${id}" aria-pressed="${wished(id)}" title="${wished(id) ? 'Tirar da lista de desejos' : 'Pôr na lista de desejos'}" aria-label="${wished(id) ? 'Tirar' : 'Pôr'} ${esc(name)} ${wished(id) ? 'da' : 'na'} lista de desejos">${ic('heart')}</button>`
function loadShelves(force) {
  const v = `${S.connected}${S.account && S.account.at}`
  if (!S.account || col.busy || (!force && col.on === v)) return
  col.busy = true; col.on = v; col.mastery = null; col.merr = false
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
  return `<p class="dim">${q && all.length ? 'Nenhuma skin com esse nome.' : { owned: 'Você ainda não tem skins.', sales: col.data.old ? 'As promoções guardadas já acabaram. Abra o LoL para ver as novas.' : col.data.store ? 'Nenhuma skin em promoção agora.' : 'A loja do LoL não respondeu. Tente daqui a pouco.', wish: 'Sua lista está vazia. Toque no coração de uma skin para guardar aqui.' }[col.tab]}</p>`
}
function masteryPage() {
  if (!col.mastery) { if (!col.merr) { col.merr = true; call('mastery').then(m => { col.mastery = m; draw() }).catch(() => { setTimeout(() => { col.merr = false }, 15e3) }) } return skel(5) }
  const need = m => [m.left ? `faltam ${m.left.toLocaleString('pt-BR')} pontos` : 'pontos completos', m.marks ? `falta${m.marks === 1 ? '' : 'm'} ${m.marks} marca${m.marks === 1 ? '' : 's'}` : ''].filter(Boolean).join(' e ')
  return col.mastery.length ? `<div class="mast">${col.mastery.map(m => `<button data-champ="${m.championId}">${img(champ(m.championId))}<span><b>${esc(nameOf(m.championId))}</b><small>Nível ${m.level} para ${m.level + 1}: ${need(m)}</small>${bar(m.done * 100, 100)}</span></button>`).join('')}</div>` : '<p class="dim">O LoL ainda não informou suas maestrias.</p>'
}
function skinsHome() {
  if (!S.account) return `<div class="head"><h1 class="grow">Coleção</h1></div>${linkCard('Conecte sua conta para ver suas skins, as promoções e as maestrias.')}`
  loadShelves()
  const d = col.data, n = { owned: d && d.owned.length, sales: d && d.sales.length, wish: S.settings.wish.length }
  const seg = Object.entries({ owned: 'Minhas skins', sales: 'Em promoção', wish: 'Lista de desejos', mastery: 'Maestria perto de subir' }).map(([k, v]) => `<button class="${col.tab === k ? 'on' : ''}" data-ctab="${k}">${v}${n[k] ? ` <span class="num dim">${n[k]}</span>` : ''}</button>`).join('')
  const note = !d ? '' : { owned: `Você tem ${d.owned.length} de ${d.total} skins. Primeiro, as dos campeões que você mais joga.`, sales: 'Primeiro, as dos campeões que você mais joga.', wish: 'Quando uma entrar em promoção, o Nexo avisa com o LoL aberto.' }[col.tab] + (d.old ? ` Guardado ${when(d.at)}.` : '')
  const page = col.tab === 'mastery' ? masteryPage() : d ? `<p class="dim">${note}</p><div class="skins" id="cgrid">${colGrid()}</div>` : col.error ? empty('Não consegui ler suas skins', 'O LoL não respondeu agora.', '<button class="plain" data-cagain>Tentar de novo</button>') : skel(5)
  return `<div class="head"><h1 class="grow">Coleção</h1>${col.tab === 'mastery' ? '' : `<input type="search" id="cq" placeholder="Buscar skin ou campeão" aria-label="Buscar skin" value="${esc(col.q)}">`}</div><div class="seg">${seg}</div>${page}`
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-ctab],[data-wish],[data-show],[data-cagain]')
  if (!b) return
  const d = b.dataset
  if (d.ctab) { if (d.ctab === 'mastery') { col.mastery = null; col.merr = false } col.tab = d.ctab; return tab === 'skins' ? draw() : go('skins') }
  if ('cagain' in d) return loadShelves(true)
  if (d.show) { const id = Number(d.show); openChamp(id, null, 'ranked'); ui.sub = 'skins'; return draw() }
  const id = Number(d.wish), was = wished(id), wish = was ? S.settings.wish.filter(x => x !== id) : [...S.settings.wish, id]
  try { await call('setting', { key: 'wish', value: wish }); S.settings.wish = wish; toast(was ? 'Saiu da lista de desejos.' : 'Na lista de desejos. Aviso quando entrar em promoção.') } catch (err) { return toast(err.message) }
  draw(); loadShelves(true)
})
document.addEventListener('input', e => { if (e.target.id === 'cq') { col.q = e.target.value; const g = $('#cgrid'); if (g) g.innerHTML = colGrid() } })
// Arte que não existe no servidor de imagens: fica só o nome.
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.closest('.skins,.skinrow')) e.target.classList.add('gone') }, true)
