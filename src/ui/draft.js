// Seleção de campeão: escolher, banir, banco do ARAM, skin e feitiços. Tudo só com o clique do jogador.
const choose = { q: '', pos: '', busy: false, want: null, slot: null, top: null, tq: '' }
const canPick = id => !!(S.select && S.select.pick && !S.select.locked && (!Array.isArray(S.select.can) || !S.select.can.length || S.select.can.includes(id)))
const canBan = id => !!(S.select && S.select.ban && S.select.ban.now && !S.select.bans.includes(id) && (!Array.isArray(S.select.bannable) || !S.select.bannable.length || S.select.bannable.includes(id)))
const banning = () => !!(S.select && S.select.ban && S.select.ban.now && choose.want !== 'pick')
const topOf = pos => (pos && S.settings.top3[pos]) || []
const inRole = (id, pos) => !!(numbers && numbers[id] && numbers[id].position === pos)
const tile = (c, attr, on, cls = '') => `<button class="${on ? 'on' : ''} ${cls}" ${attr}="${c.id}" aria-pressed="${!!on}"><img src="${esc(c.img)}" loading="lazy" alt=""><span>${esc(c.name)}</span></button>`
function pickList() {
  const ban = banning(), can = ban ? canBan : canPick, now = ban ? S.select.ban.championId : S.select.championId, top = topOf(S.select.position)
  const rank = id => ban ? 0 : top.includes(id) ? 9 - top.indexOf(id) : isFav(id) ? 1 : 0
  const l = Object.values(C.champions).filter(c => can(c.id) && norm(c.name).includes(norm(choose.q)) && (!choose.pos || inRole(c.id, choose.pos))).sort((a, b) => rank(b.id) - rank(a.id) || a.name.localeCompare(b.name))
  return l.map(c => tile(c, ban ? 'data-ban' : 'data-pick', now === c.id)).join('') || '<p class="dim">Nenhum campeão disponível com esse filtro.</p>'
}
// Os três preferidos da rota, sempre no topo da escolha.
function topRow() {
  const pos = S.select.position || choose.pos
  if (!pos || banning()) return ''
  const l = topOf(pos).filter(champ)
  return `<div class="toprow"><b>${roleIc(pos)}Preferidos no ${POSN[pos]}</b>${l.map(id => canPick(id) ? tile(champ(id), 'data-pick', S.select.championId === id) : `<span class="off" title="Indisponível agora">${img(champ(id))}<small>${esc(nameOf(id))}</small></span>`).join('')}<button class="plain" data-top="${pos}">${l.length ? 'Trocar' : 'Escolher três'}</button></div>`
}
function pickView() {
  const s = S.select
  if (!s || !((s.pick && !s.locked) || (s.ban && s.ban.now))) return ''
  loadNumbers()
  const ban = banning(), both = s.ban && s.ban.now && s.pick && !s.locked, c = champ(ban ? s.ban.championId : s.championId)
  const ally = ban && c && s.allies.some(a => a.id === c.id)
  const say = ban ? 'É a sua vez de banir' : s.pick.now ? 'É a sua vez' : s.pick.banning ? 'Fase de banimentos: marque quem você quer jogar' : 'Ainda não é a sua vez: o clique só marca'
  const foot = ban ? (c ? `<b>${esc(c.name)}</b> marcado para banir${ally ? '. <span class="warn">Alguém do seu time quer jogar com ele.</span>' : ''}` : 'Clique em um campeão para marcar o banimento.') : c ? `<b>${esc(c.name)}</b> marcado no LoL` : S.settings.oneClick ? 'Clique em um campeão para escolher.' : 'Clique em um campeão para marcar no LoL.'
  return `<section class="gap picker ${ban ? 'banning' : ''}">${both ? `<div class="seg"><button class="${ban ? 'on' : ''}" data-want="ban">Banir</button><button class="${ban ? '' : 'on'}" data-want="pick">Quero jogar</button></div>` : ''}<div class="ph"><h2>${ban ? 'Banir um campeão' : 'Escolha seu campeão'}</h2><span class="${ban ? 'bad' : s.pick.now ? 'good' : 'dim'}">${say}</span><input type="search" id="pq" placeholder="Buscar campeão" aria-label="Buscar para escolher" value="${esc(choose.q)}"></div>
  ${topRow()}<div class="tabs"><button class="plain ${choose.pos ? '' : 'on'}" data-ppos="">Todos</button>${roleTabs(choose.pos, 'ppos', {})}</div><div class="pgrid" id="pgrid">${pickList()}</div>
  <div class="pf">${c ? img(c) : ''}<span>${foot}</span><button class="primary ${ban ? 'danger' : ''}" data-lock ${c && (ban || s.pick.now) && !choose.busy ? '' : 'disabled'}>${ban ? 'Banir' : 'Confirmar'}${c ? ' ' + esc(c.name) : ''}</button></div></section>`
}
function benchView() {
  const b = S.select && S.select.gear && S.select.gear.bench
  if (!b) return ''
  return `<section class="gap"><h2>Banco do ARAM</h2>${b.length ? `<p class="dim">Clique para trocar pelo seu. Quem clica primeiro leva.</p><div class="pgrid">${b.filter(champ).map(id => tile(champ(id), 'data-bench')).join('')}</div>` : '<p class="dim">Vazio por enquanto. Os campeões que o time trocar aparecem aqui.</p>'}</section>`
}
// Skin e feitiços da partida, direto no LoL.
function gearView() {
  const g = S.select && S.select.gear
  if (!g) return ''
  const known = Object.entries(C.spells).filter(([, s]) => (s.modes || []).includes(S.select.gameMode)).map(([id, s]) => ({ id: Number(id), ...s })).sort((a, b) => a.name.localeCompare(b.name))
  const slot = choose.slot === null ? (g.spells[0] === 4 ? 1 : 0) : choose.slot
  const sp = known.length && g.spells.every(id => id > 0) ? `<section><h2>Feitiços</h2><div class="slots">${g.spells.map((id, i) => `<button class="${i === slot ? 'on' : ''}" data-slot="${i}" aria-pressed="${i === slot}"><kbd>${'DF'[i]}</kbd>${img(C.spells[id])}<span>${esc((C.spells[id] || {}).name || '?')}</span></button>`).join('')}<button class="plain" data-flip>Inverter</button></div><p class="dim">Escolha a tecla e clique no feitiço.</p><div class="spells">${known.map(s => `<button class="${g.spells.includes(s.id) ? 'on' : ''}" data-spell="${s.id}" title="${esc(s.name)}" aria-label="${esc(s.name)}"><img src="${esc(s.img)}" alt=""></button>`).join('')}</div></section>` : ''
  const l = S.select.skins || [], sk = l.length ? `<section class="wear"><h2>Skin da partida</h2><div class="skinrow">${l.map(k => { const on = g.skin === k.id || k.kids.includes(g.skin); return `<button class="${on ? 'on' : ''}" data-wear="${k.id}" aria-pressed="${on}"><img src="${esc(cardOf(S.select.championId, k.num))}" loading="lazy" alt=""><span>${esc(k.name)}</span></button>` }).join('')}</div>${l.length === 1 ? '<p class="dim">Você só tem o visual clássico deste campeão.</p>' : ''}</section>` : ''
  return sp || sk ? `<div class="gear ${sp && sk ? 'two' : ''}">${sk}${sp}</div>` : ''
}
// Preferidos por rota, na tela de Campeões e em uma janela para trocar.
const topsView = () => `<section class="gap"><h2>Seus três preferidos por rota</h2><p class="dim">Aparecem no topo quando você cai na rota.</p><div class="tops">${Object.keys(POSN).map(p => `<button data-top="${p}"><b>${roleIc(p)}${POSN[p]}</b><span>${[0, 1, 2].map(i => { const c = champ(topOf(p)[i]); return c ? img(c) : `<i class="ico">+</i>` }).join('')}</span></button>`).join('')}</div></section>`
const topGrid = () => Object.values(C.champions).filter(c => norm(c.name).includes(norm(choose.tq))).sort((a, b) => inRole(b.id, choose.top) - inRole(a.id, choose.top) || a.name.localeCompare(b.name)).map(c => tile(c, 'data-topadd', topOf(choose.top).includes(c.id))).join('') || '<p class="dim">Nada com esse nome.</p>'
function topDialog() {
  const l = topOf(choose.top)
  pop.innerHTML = `<h1>Preferidos no ${POSN[choose.top]}</h1><div class="toprow">${l.map((id, i) => `<button data-topadd="${id}" title="Tirar ${esc(nameOf(id))}"><b class="num">${i + 1}</b>${img(champ(id))}<small>Tirar</small></button>`).join('') || '<p class="dim">Clique em até três campeões. O primeiro fica na frente.</p>'}</div><p class="warn" id="tmsg" role="status"></p><input type="search" id="tq" placeholder="Buscar campeão" aria-label="Buscar preferido" value="${esc(choose.tq)}"><div class="pgrid" id="tgrid">${topGrid()}</div><button class="primary" data-close>Pronto</button>`
  if (!pop.open) pop.showModal()
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-pick],[data-ban],[data-ppos],[data-lock],[data-want],[data-bench],[data-wear],[data-slot],[data-flip],[data-spell],[data-top],[data-topadd]')
  if (!b) return
  const d = b.dataset
  if ('ppos' in d) { choose.pos = d.ppos; return draw() }
  if (d.want) { choose.want = d.want; return draw() }
  if (d.slot) { choose.slot = Number(d.slot); return draw() }
  if (d.top) { choose.top = d.top; choose.tq = ''; loadNumbers(); topDialog(); return $('#tq').focus() }
  if (d.topadd) {
    const id = Number(d.topadd), l = topOf(choose.top), n = l.includes(id) ? l.filter(x => x !== id) : [...l, id]
    if (n.length > 3) { $('#tmsg').textContent = 'Já são três. Tire um para colocar outro.'; return }
    const y = $('#tgrid').scrollTop, top3 = { ...S.settings.top3, [choose.top]: n }
    try { await call('setting', { key: 'top3', value: top3 }); S.settings.top3 = top3 } catch (err) { return toast(err.message) }
    topDialog(); $('#tgrid').scrollTop = y; return draw()
  }
  if (choose.busy || !S.select) return
  const s = S.select, g = s.gear, run = async (name, arg, ok) => { choose.busy = true; try { await call(name, arg); toast(ok) } catch (err) { toast(err.message) } choose.busy = false; draw() }
  if (d.bench) return run('bench', Number(d.bench), `Troca por ${nameOf(Number(d.bench))} pedida no LoL.`)
  if (d.wear) { const k = s.skins.find(x => x.id === Number(d.wear)); return run('wear', k.id, `${k.name} colocada no LoL.`) }
  if ('flip' in d) return run('spells', [g.spells[1], g.spells[0]], 'Teclas invertidas no LoL.')
  if (d.spell) {
    const id = Number(d.spell), at = choose.slot === null ? (g.spells[0] === 4 ? 1 : 0) : choose.slot, l = [...g.spells]
    if (l[at] === id) return
    if (l[1 - at] === id) l[1 - at] = l[at]
    l[at] = id
    return run('spells', l, `${C.spells[id].name} na tecla ${'DF'[at]}.`)
  }
  // O banimento sempre pede a confirmação, mesmo com "um clique" ligado.
  const ban = 'ban' in d || ('lock' in d && banning()), id = 'lock' in d ? (ban ? s.ban.championId : s.championId) : Number(d.ban || d.pick)
  if (!id) return
  const lock = 'lock' in d || (!ban && S.settings.oneClick && !!(s.pick && s.pick.now))
  return run(ban ? 'ban' : 'pick', { id, lock }, ban ? `${nameOf(id)} ${lock ? 'banido' : 'marcado para banir'} no LoL.` : `${nameOf(id)} ${lock ? 'confirmado' : 'marcado'} no LoL.`)
})
document.addEventListener('input', e => {
  if (e.target.id === 'pq') { choose.q = e.target.value; $('#pgrid').innerHTML = pickList() }
  if (e.target.id === 'tq') { choose.tq = e.target.value; $('#tgrid').innerHTML = topGrid() }
})
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'pq' || e.target.id === 'tq')) { const b = $(e.target.id === 'pq' ? '#pgrid button' : '#tgrid button'); if (b) { e.preventDefault(); b.click() } } })
// Partida encontrada: dois toques curtos, três vezes. Aceitar continua sendo no LoL.
function chime() {
  try {
    const a = new AudioContext(), end = a.currentTime + 2.6
    for (let i = 0; i < 6; i++) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + Math.floor(i / 2) * .85 + (i % 2) * .18; o.frequency.value = i % 2 ? 988 : 659; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .4); o.connect(g).connect(a.destination); o.start(t); o.stop(t + .42) }
    setTimeout(() => a.close(), (end - a.currentTime) * 1000)
  } catch { /* sem som */ }
}
let heard = false
function foundCheck() { if (S.found && !heard && S.settings.foundAlert) chime(); heard = !!S.found }
const foundView = () => S.found ? `<div class="alert found-it" role="status"><b>${ic('bell')}Partida encontrada!</b> Aceite no LoL.</div>` : ''
const wishView = () => (S.wishSale || []).length && !S.select && !S.live ? `<div class="alert sale"><b>Da sua lista, em promoção:</b> ${S.wishSale.map(s => `${esc(s.name)} por ${s.rp.toLocaleString('pt-BR')} RP`).join(', ')}. <button class="plain" data-ctab="wish">Ver</button></div>` : ''
