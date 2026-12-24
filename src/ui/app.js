const $ = s => document.querySelector(s)
const main = $('#main')
const POSN = { top: 'Topo', jungle: 'Selva', mid: 'Meio', adc: 'Atirador', support: 'Suporte' }
const MODEN = { ranked: "Summoner's Rift", aram: 'ARAM', urf: 'URF' }
const TIERN = { all: 'Todos', gold_plus: 'Ouro ou mais', platinum_plus: 'Platina ou mais', emerald_plus: 'Esmeralda ou mais', diamond_plus: 'Diamante ou mais', master_plus: 'Mestre ou mais' }
const REGION = { global: 'Mundo todo', br: 'Brasil', na: 'América do Norte', euw: 'Europa Oeste', kr: 'Coreia', lan: 'América Latina Norte', las: 'América Latina Sul', jp: 'Japão', vn: 'Vietnã' }
const ELO = { IRON: 'Ferro', BRONZE: 'Bronze', SILVER: 'Prata', GOLD: 'Ouro', PLATINUM: 'Platina', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Mestre', GRANDMASTER: 'Grão-Mestre', CHALLENGER: 'Desafiante' }
const SHARD = { 5001: 'Vida por nível', 5005: 'Velocidade de ataque', 5007: 'Aceleração', 5008: 'Força adaptativa', 5010: 'Velocidade', 5011: 'Vida', 5013: 'Tenacidade' }
let S = null, C = null, tab = 'now', drawn = ''
const ui = { champ: null, sub: 'build', cfg: 'build', pos: null, mode: 'ranked', build: null, err: null, q: '', tpos: 'mid', tmode: 'ranked', tiers: null, profile: null, perr: null, busy: false }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const pc = (v, d = 1) => v == null ? '–' : (v * 100).toFixed(d).replace('.', ',') + '%'
const n1 = v => v.toFixed(1).replace('.', ',')
const img = (o, cls = '', info = '') => o ? `<img class="ico ${cls}" src="${esc(o.img)}" ${info ? '' : `title="${esc(o.name)}"`} alt="${esc(o.name)}"${info ? ` data-info="${info}" role="button" tabindex="0"` : ''}>` : `<span class="ico ${cls}"></span>`
const champ = id => C && C.champions[id]
const item = (id, cls) => img(C.items[id], cls, 'i:' + id)
const rankText = r => r ? `${ELO[r.tier] || r.tier}${['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(r.tier) ? '' : ' ' + r.division} · ${r.lp} PdL` : 'Sem elo'
const wr = r => r && r.wins + r.losses ? `${Math.round(r.wins / (r.wins + r.losses) * 100)}% em ${r.wins + r.losses}` : ''
async function call(name, arg) { const r = await window.nexo.call(name, arg); if (!r.ok) throw new Error(r.error); return r.value }
let tt
function toast(t) { $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 5000) }

const empty = (h, p, extra = '') => `<div class="empty"><h1>${h}</h1><p class="dim">${p}</p>${extra}</div>`
function playersView() {
  const col = (t, name) => `<section><h2>${name}</h2><table>${t.map(p => `<tr><td><div class="champ">${img(champ(p.championId), 's')}<div>${esc((champ(p.championId) || {}).name || '?')}<br><small class="dim">${p.name ? esc(p.name) : 'Nome oculto'}</small></div></div></td><td>${p.name ? esc(rankText(p.rank)) : ''}</td><td class="num dim">${wr(p.rank)}</td></tr>`).join('')}</table></section>`
  return `<div class="cols">${col(S.players[0], 'Time azul')}${col(S.players[1], 'Time vermelho')}</div><br>`
}
const service = () => (S.service || []).length ? `<div class="alert"><b>${esc(S.service[0].kind)} no servidor:</b> ${esc(S.service[0].title)}${S.service[0].more ? `<br><small class="dim">${esc(S.service[0].more.slice(0, 260))}</small>` : ''}</div>` : ''
const views = {
  match: () => matchPage(),
  patch: () => patchPage(),
  learn: () => learnPage(),
  skins: () => skinsHome(),
  now() { return service() + foundView() + wishView() + (S.select ? teamsView() + pickView() + benchView() + gearView() : '') + views.main() },
  main() {
    const b = S.build
    if (S.players || S.live || ['GameStart', 'InProgress', 'Reconnect'].includes(S.phase)) return notesFor(S.foes ? S.foes.ids : []) + foesView() + (S.players ? playersView() : '') + (b ? buildView(b) : S.live ? empty('Partida em andamento', S.buildError || 'Buscando a build do seu campeão.') : empty('Carregando a partida', 'O painel aparece sobre o jogo quando ela começar.'))
    if (S.select) {
      const tips = adviceView() + notesFor(S.select.enemies) + foesView()
      if (b) return tips + buildView(b)
      if (tips || S.select.pick || S.select.ban || S.select.gear) return tips + (S.select.championId ? `<p class="dim">${esc(S.buildError || (S.select.mode === 'other' ? 'O Nexo ainda não tem builds para este modo.' : 'Buscando a build…'))}</p>` : '')
      if (S.buildError) return empty('Sem estatísticas', S.buildError + ' Vou tentar de novo sozinho.')
      if (S.select.mode === 'other') return empty('Modo sem estatísticas', 'O Nexo ainda não tem builds para este modo.')
      return S.select.championId ? empty('Buscando a build', 'Só um instante.') : empty('Escolha seu campeão', 'A build aparece aqui assim que você selecionar.')
    }
    const last = S.finished ? `<button class="plain" data-match="${S.finished}">Ver o resumo da última partida</button>` : ''
    if (S.connected) return homeView(S.phase === 'Matchmaking' ? 'Na fila' : 'Pronto para jogar', 'Na seleção de campeão, a build aparece aqui sozinha.', last)
    return S.account ? homeView(`Olá, ${esc(S.account.name)}`, 'Sua conta está conectada. O LoL está fechado, e na seleção de campeão a build aparece aqui sozinha.', `<button class="plain" data-link>Abrir o LoL</button> ${last}`) : homeView('Bem-vindo ao Nexo', 'Builds, dicas na partida e a sua coleção num lugar só.')
  },
  champs() {
    if (ui.champ) {
      const on = ui.mode === 'aram' ? 'aram' : ui.pos || (ui.build && ui.build.position), seg = Object.entries({ build: 'Build', skills: 'Habilidades', duel: 'Confronto', trail: 'Trilha', skins: 'Skins' })
      const page = ui.sub === 'skills' ? skillsPage(ui.champ) : ui.sub === 'duel' ? duelPage(ui.champ) : ui.sub === 'trail' ? trailPage(ui.champ) : ui.sub === 'skins' ? skinsPage(ui.champ) : ui.build ? buildView(ui.build, false) : ui.err ? empty('Sem estatísticas', esc(ui.err), '<button class="plain" data-again>Tentar de novo</button>') : skel()
      return `<div class="tabs"><button class="plain" data-back>${ic('chevron-left', 's')}Voltar</button>${roleTabs(on, 'pos', { aram: 'ARAM' })}</div>${champHead(ui.champ, ui.build && ui.sub === 'build' ? shown(ui.build) : ui.build)}<div class="seg">${seg.map(([k, v]) => `<button class="${ui.sub === k ? 'on' : ''}" data-sub="${k}">${v}</button>`).join('')}</div>${page}`
    }
    return `<div class="head"><h1 class="grow">Campeões</h1><input type="search" id="q" placeholder="Buscar campeão" aria-label="Buscar campeão" value="${esc(ui.q)}"></div><div class="tabs">${Object.entries(CLASS).map(([k, v]) => `<button class="plain ${more.cls === k ? 'on' : ''}" data-cls="${k}" aria-pressed="${more.cls === k}">${v}</button>`).join('')}<button class="plain ${more.easy ? 'on' : ''}" data-easy aria-pressed="${more.easy}">Fáceis de aprender</button></div>${topsView()}<div class="grid" id="grid">${gridHtml()}</div>`
  },
  tiers() {
    const t = ui.tiers
    const sel = (id, name, o, v) => `<select id="${id}" aria-label="${name}">${Object.entries(o).map(([k, t]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`
    return `<div class="head"><h1 class="grow">Melhores do patch</h1>${ui.tmode === 'duos' ? '' : sel('region', 'Região', REGION, S.settings.region)}${sel('tier', 'Elo', TIERN, S.settings.tier)}</div>
    <div class="tabs">${roleTabs(ui.tmode === 'ranked' ? ui.tpos : ui.tmode, 'tpos', { aram: 'ARAM', duos: 'Duplas' })}</div>
    ${ui.tmode === 'duos' ? duosPage() : ui.err ? empty('Sem estatísticas', esc(ui.err), '<button class="plain" data-tagain>Tentar de novo</button>') : !t ? skel(7) : `<table><tr><th class="num">#</th><th>Nível</th><th>Campeão</th><th>Vitória</th><th class="num">Escolha</th><th class="num">Banimento</th></tr>${t.map((x, i) => `<tr class="click" data-champ="${x.id}"><td class="num dim">${i + 1}</td><td>${tierBadge(x.tier)}</td><td><div class="champ">${img(champ(x.id))}<b>${esc(nameOf(x.id))}</b></div></td><td>${winBar(x.win)}</td><td class="num">${pc(x.pick)}</td><td class="num">${pc(x.ban)}</td></tr>`).join('')}</table>`}`
  },
  profile() {
    const p = ui.profile
    if (!S.connected && !S.account) return `<div class="head"><h1 class="grow">Perfil</h1></div>${linkCard('Conecte sua conta para ver seu elo e suas partidas.')}`
    if (ui.perr) return empty('Não consegui abrir seu perfil', esc(ui.perr), '<button class="plain" data-pagain>Tentar de novo</button>')
    if (!p) return skel(5)
    return `<div class="pchead">${playerCard(p)}<div class="row">${S.connected ? `<button class="plain" data-pagain>${ic('refresh-cw', 's')}Atualizar</button>` : `<span class="dim">Guardado ${when(S.account.at)}</span>`}<button class="plain" data-share>${ic('download', 's')}Copiar cartão</button></div></div>
    ${p.tips.length ? `<section class="gap"><h2>Suas últimas partidas em números</h2>${p.tips.map(t => `<div class="row"><b class="label ${t.ok ? 'good' : 'warn'}">${t.title}</b>${t.text}</div>`).join('')}</section>` : ''}
    ${progressView(p)}${p.historyError ? '<p class="warn">O LoL não entregou o histórico agora. Abaixo está o que o Nexo já guardou.</p>' : ''}<h2 class="part">Partidas</h2>${p.total ? `<p class="dim">${p.total} guardadas no seu PC. ${p.total > 40 ? 'Abaixo, as 40 últimas.' : ''}</p>` : ''}<div class="mcs">${p.matches.map(matchCard).join('')}</div>`
  },
  config: () => configView()
}
const roleTabs = (on, attr, extra) => Object.entries({ ...POSN, ...extra }).map(([k, v]) => `<button class="plain ${on === k ? 'on' : ''}" data-${attr}="${k}">${roleIc(k)}${v}</button>`).join('')
const tierBadge = (t, cls = '') => Number.isInteger(t) ? `<span class="badge t${t} ${cls}">${['S+', 'S', 'A', 'B', 'C', 'D'][t] || 'D'}</span>` : '<span class="dim">–</span>'
// A barra parte do meio, que é 50%, e vai até 6 pontos para cada lado.
const winBar = v => { const d = Math.max(-6, Math.min(6, (v - .5) * 100)), w = Math.abs(d) / 6 * 50; return `<span class="wr"><b class="num">${pc(v)}</b><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect class="bgd" width="100" height="8"/><rect class="${d >= 0 ? 'pos' : 'neg'}" x="${(d >= 0 ? 50 : 50 - w).toFixed(1)}" width="${w.toFixed(1)}" height="8"/><line class="mid" x1="50" x2="50" y1="0" y2="8"/></svg></span>` }
let bgNow = ''
// Arte com a skin que você escolheu para o campeão.
const artOf = (id, n = S.settings.skins[id] || 0) => (champ(id) || { art: '' }).art.replace(/_0\.jpg$/, `_${n}.jpg`)
const cardOf = (id, n = S.settings.skins[id] || 0) => (champ(id) || { card: '' }).card.replace(/_0\.jpg$/, `_${n}.jpg`)
function backdrop() {
  const face = S.face && S.face.id, b = S.build && (S.select || S.live) && S.build.championId
  const id = !C || !S.settings.art || S.settings.light ? null : tab === 'champs' ? ui.champ : tab === 'match' ? ui.match && ui.match.championId : tab === 'now' ? b || (S.select && S.select.championId) || face : tab === 'profile' ? face : null
  const src = id && champ(id) ? artOf(id) : '', el = $('#bg'), m = tab === 'match' && ui.match
  el.dataset.result = m && !m.remake ? (m.win ? 'win' : 'loss') : ''
  if (src === bgNow) return
  bgNow = src; el.classList.remove('on')
  if (!src) return
  const i = new Image(); i.alt = ''; i.onload = () => { if (bgNow === src) { el.replaceChildren(i); el.classList.add('on') } }; i.src = src
}
// Vitória e nível de cada campeão, buscados uma vez.
let numbers = null
function loadNumbers() { if (numbers) return; numbers = {}; call('numbers').then(n => { numbers = n; const g = $('#grid'); if (g && !ui.champ) { g.innerHTML = gridHtml(); drawn = '' } draw() }).catch(() => { setTimeout(() => { numbers = null; if (tab === 'champs' || (S && S.select)) loadNumbers() }, 60e3) }) }
const cardNumbers = id => { const n = numbers && numbers[id]; return n ? `<em>${tierBadge(n.tier)}<b class="num">${pc(n.win)}</b><small>de vitória${POSN[n.position] ? `, ${POSN[n.position]}` : ''}</small></em>` : '' }
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const gridHtml = () => Object.values(C.champions).filter(c => norm(c.name).includes(norm(ui.q)) && (!more.cls || c.tags.includes(more.cls)) && (!more.easy || (c.difficulty > 0 && c.difficulty <= 4))).sort((a, b) => isFav(b.id) - isFav(a.id) || a.name.localeCompare(b.name)).map(c => `<div>${star(c.id)}<button class="cc" data-champ="${c.id}"><img src="${esc(cardOf(c.id))}" loading="lazy" alt="">${cardNumbers(c.id)}<span>${esc(c.name)}</span></button></div>`).join('') || '<p class="dim">Nenhum campeão encontrado.</p>'

function draw() {
  if (!S) return
  look(); backdrop()
  document.querySelectorAll('nav button').forEach(b => { const on = b.dataset.tab === (tab === 'match' ? 'profile' : tab); b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false') })
  $('#status').className = 'status' + (S.connected || S.live || S.account ? ' ok' : '')
  $('#status').textContent = (S.account ? `${S.account.name} #${S.account.tag} · ` : S.connected ? '' : 'Entrar · ') + (S.live ? 'Em partida' : S.connected ? 'LoL conectado' : 'LoL fechado')
  const up = S.update ? `<b>Versão ${esc(S.update.version)} disponível</b><ul>${S.update.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul><button data-update>Atualizar</button>` : ''
  if ($('#update').innerHTML !== up) $('#update').innerHTML = up
  $('#update').hidden = !up
  let html
  try { html = C ? views[tab]() : S.catalogError ? empty('Sem internet', S.catalogError, '<button class="plain" data-catalog>Tentar de novo</button>') : skel(4) } catch (e) { console.error(e); html = empty('Esta tela teve um problema', 'O resto do Nexo continua funcionando. Volte ao Início ou tente de novo daqui a pouco.', '<button class="plain" data-tab="now">Ir para o Início</button>') }
  // Não apaga o que está sendo escrito.
  if (document.activeElement && document.activeElement.tagName === 'TEXTAREA' && main.contains(document.activeElement)) return
  if (html === drawn) return
  // Mantém a busca e a rolagem da lista de escolha enquanto a seleção muda.
  const el = document.activeElement, box = el && el.type === 'search' && main.contains(el) ? '#' + el.id : null, q = box && el.selectionStart, y = $('#pgrid') ? $('#pgrid').scrollTop : 0
  main.innerHTML = html; drawn = html
  if ($('#pgrid')) $('#pgrid').scrollTop = y
  if (box && $(box)) { $(box).focus(); $(box).setSelectionRange(q, q) }
}
async function openChamp(id, pos, mode) {
  if (ui.champ !== id || tab !== 'champs') { ui.sub = 'build'; more.vs = null; more.vsData = null }
  Object.assign(ui, { champ: id, pos, mode, build: null, err: null }); resetPick(); tab = 'champs'; draw()
  try { const b = await call('build', { championId: id, position: pos, mode }); if (ui.champ === id && ui.pos === pos && ui.mode === mode) ui.build = b } catch (e) { if (tab === 'champs' && ui.champ === id && ui.pos === pos && ui.mode === mode) ui.err = e.message }
  draw()
  if (ui.sub === 'duel' && more.vs) loadDuel(more.vs)
}
let tierReq = 0
async function loadTiers() {
  const r = ++tierReq
  if (ui.tmode === 'duos') return loadDuos()
  ui.tiers = null; ui.err = null; draw()
  try { const t = await call('tierlist', { mode: ui.tmode, position: ui.tpos }); if (r === tierReq) ui.tiers = t } catch { if (r === tierReq) ui.err = 'Não consegui buscar as estatísticas agora.' }
  draw()
}
async function loadProfile() {
  ui.profile = null; ui.perr = null; draw()
  try { ui.profile = home.data = await call(S.connected ? 'profile' : 'home'); if (!ui.profile) ui.perr = 'Abra o LoL uma vez para guardar suas partidas.' } catch (e) { ui.perr = e.message }
  draw()
}
function go(t) {
  tab = t; ui.err = null; resetPick()
  if (S.settings.anim) { main.classList.remove('in'); void main.offsetWidth; main.classList.add('in') }
  if (t === 'champs') { ui.champ = null; loadNumbers() }
  if (t === 'now' && S.connected) refreshHome()
  draw(); main.scrollTop = 0
  if (t === 'tiers') loadTiers()
  if (t === 'profile' && (S.connected || S.account)) loadProfile()
  if (t === 'patch' && !more.patch) loadPatch()
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-tab],[data-import],[data-rune],[data-champ],[data-pos],[data-tpos],[data-back],[data-again],[data-tagain],[data-pagain],[data-folder],[data-catalog],[data-update],[data-find],[data-fav],[data-info],[data-save],[data-drop],[data-compare],[data-move],[data-key],[data-close],[data-step],[data-search],[data-perk],[data-shard],[data-style],[data-edit],[data-usevs]')
  if (!b) return
  const d = b.dataset
  if (d.tab) return go(d.tab)
  if ('rune' in d) { pick.rune = Number(d.rune); pick.page = null; return draw() }
  if (d.perk || d.shard || d.style || 'edit' in d) return editRunes(d)
  if (d.usevs) return setVs(Number(d.usevs))
  if (d.info) return explain(d.info)
  if ('close' in d) return pop.close()
  if ('search' in d) return openSearch()
  if (d.step) { step += Number(d.step); if (step > 2) { step = 0; return pop.close() } return welcome() }
  if (d.fav) { const id = Number(d.fav), f = S.settings.favs; return call('setting', { key: 'favs', value: f.includes(id) ? f.filter(x => x !== id) : [...f, id] }).catch(err => toast(err.message)) }
  if ('move' in d) return call('movePanel', !S.moving).catch(err => toast(err.message))
  if (d.key) { askingKey = d.key; b.blur(); return draw() }
  if ('save' in d || 'drop' in d) {
    const live = tab !== 'champs', base = live ? S.build : ui.build
    try {
      if ('save' in d && pick.vs && pick.vsBuild) { pick.vsBuild = await call('saveMine', arrange(pick.vsBuild)); Object.assign(pick, { rune: 0, core: 0, page: null }); toast(`Guardada para jogar contra ${(champ(pick.vs) || {}).name}.`); return draw() }
      if ('drop' in d && pick.vs && pick.vsBuild && pick.vsBuild.mine) { const id = pick.vs; await call('dropMine', pick.vsBuild); toast('Voltou para a build padrão.'); return setVs(id) }
      if ('save' in d) { const mine = await call('saveMine', arrange(shown(base))); if (!live) ui.build = mine; toast('Guardada. O Nexo vai usar esta para o campeão nesta rota.') }
      else { await call('dropMine', base); if (!live) return openChamp(ui.champ, ui.pos, ui.mode); toast('Voltou para a build padrão.') }
    } catch (e) { toast(e.message) }
    resetPick(); return draw()
  }
  if ('compare' in d) {
    const x = tab === 'champs' ? ui.build : S.build, k = { id: x.championId, pos: x.position }
    pick.compare = k; draw()
    try { Object.assign(k, await call('compare', { championId: k.id, position: k.pos })) } catch { k.error = 'Não consegui comparar agora.' }
    return draw()
  }
  if (d.champ && pop.open) pop.close()
  if (d.champ) return openChamp(Number(d.champ), tab === 'tiers' && ui.tmode === 'ranked' ? ui.tpos : null, tab === 'tiers' ? ui.tmode : 'ranked')
  if (d.pos) return openChamp(ui.champ, d.pos === 'aram' ? null : d.pos, d.pos === 'aram' ? 'aram' : 'ranked')
  if (d.tpos) { if (['aram', 'duos'].includes(d.tpos)) ui.tmode = d.tpos; else { ui.tmode = 'ranked'; ui.tpos = d.tpos } return loadTiers() }
  if ('back' in d) return go('champs')
  if ('again' in d) return openChamp(ui.champ, ui.pos, ui.mode)
  if ('tagain' in d) return loadTiers()
  if ('pagain' in d) return loadProfile()
  if ('update' in d) { try { await call('update') } catch (e) { toast(e.message) } return }
  if ('find' in d) { try { toast(await call('findUpdate') ? 'Tem versão nova. Clique em Atualizar, no menu.' : 'Você já tem a versão mais nova.') } catch { toast('Não consegui procurar atualizações agora.') } return }
  if ('folder' in d) return call('folder')
  if ('catalog' in d) return call('retryCatalog')
  if ('import' in d) {
    const build = arrange(shown(tab === 'champs' ? ui.build : S.build))
    ui.busy = true; draw()
    try { const r = await call('import', { build }); toast(r.map(x => x.ok ? `${x.what}: enviado` : `${x.what}: ${x.error}`).join('\n')) } catch (err) { toast(err.message) }
    if (tab !== 'champs') resetPick()
    ui.busy = false; draw()
  }
})
main.addEventListener('keydown', e => { if (['Enter', ' '].includes(e.key) && e.target.dataset.info) { e.preventDefault(); explain(e.target.dataset.info) } })
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; $('#grid').innerHTML = gridHtml() } })
document.addEventListener('change', async e => {
  if (['tier', 'region'].includes(e.target.id)) { try { await call('setting', { key: e.target.id, value: e.target.value }) } catch (err) { return toast(err.message) } return loadTiers() }
  if (e.target.name === 'core') { pick.core = Number(e.target.value); return draw() }
  if (e.target.id === 'vs') return setVs(Number(e.target.value) || null)
  const k = e.target.dataset.set
  if (!k) return
  const v = e.target.type === 'checkbox' ? e.target.checked : ['scale', 'csEarly', 'csGoal', 'csLate', 'opacity', 'font'].includes(k) ? Number(e.target.value) : e.target.value
  call('setting', { key: k, value: v }).catch(err => toast(err.message))
})
async function setVs(id) {
  const base = tab === 'champs' ? ui.build : S.build
  Object.assign(pick, { vs: id, vsBuild: null, vsError: null, rune: 0, core: 0, page: null }); draw()
  if (!id) return
  try { const v = await call('build', { championId: base.championId, position: base.position, mode: base.mode, against: id }); if (pick.vs === id) pick.vsBuild = v } catch (err) { if (pick.vs === id) Object.assign(pick, { vsError: err.message, vsBuild: { ...base, against: id, mine: false } }) }
  draw()
}
let lastImport = null
async function onState(s) {
  const was = S
  S = s
  if (s.catalogReady && (!C || C.version !== s.catalogVersion)) C = await call('catalog')
  if (was && s.select && !was.select) { tab = 'now'; resetPick(); Object.assign(choose, { q: '', pos: '', want: null, slot: null }) }
  else if (s.found && !(was && was.found)) tab = 'now'
  else if (tab === 'now' && was && (was.build && was.build.championId) !== (s.build && s.build.championId)) resetPick()
  foundCheck()
  if (!was && !s.settings.welcomed) welcome()
  if (s.connected && !(was && was.connected) && home.asked) refreshHome()
  if (was && s.finished && s.finished !== was.finished) refreshHome()
  if (was && s.finished && s.finished !== was.finished && s.settings.recap && !s.select && !s.live) openMatch(s.finished)
  if (tab === 'profile' && s.connected && !(was && was.connected)) loadProfile()
  const k = JSON.stringify(s.imported)
  if (s.imported && k !== lastImport && !ui.busy) toast(s.imported.results.map(x => x.ok ? `${x.what}: enviado` : `${x.what}: ${x.error}`).join('\n'))
  lastImport = k
  draw()
}
