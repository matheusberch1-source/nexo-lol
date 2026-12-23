const $ = s => document.querySelector(s)
const main = $('#main')
const POSN = { top: 'Topo', jungle: 'Selva', mid: 'Meio', adc: 'Atirador', support: 'Suporte' }
const MODEN = { ranked: "Summoner's Rift", aram: 'ARAM', urf: 'URF' }
const TIERN = { all: 'Todos', gold_plus: 'Ouro ou mais', platinum_plus: 'Platina ou mais', emerald_plus: 'Esmeralda ou mais', diamond_plus: 'Diamante ou mais', master_plus: 'Mestre ou mais' }
const ELO = { IRON: 'Ferro', BRONZE: 'Bronze', SILVER: 'Prata', GOLD: 'Ouro', PLATINUM: 'Platina', EMERALD: 'Esmeralda', DIAMOND: 'Diamante', MASTER: 'Mestre', GRANDMASTER: 'Grão-Mestre', CHALLENGER: 'Desafiante' }
const SHARD = { 5001: 'Vida por nível', 5005: 'Velocidade de ataque', 5007: 'Aceleração', 5008: 'Força adaptativa', 5010: 'Velocidade', 5011: 'Vida', 5013: 'Tenacidade' }
let S = null, C = null, tab = 'now', drawn = ''
const ui = { rune: 0, champ: null, pos: null, mode: 'ranked', build: null, err: null, q: '', tpos: 'mid', tmode: 'ranked', tiers: null, profile: null, perr: null, busy: false }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const pc = (v, d = 1) => v == null ? '–' : (v * 100).toFixed(d).replace('.', ',') + '%'
const n1 = v => v.toFixed(1).replace('.', ',')
const img = (o, cls = '') => o ? `<img class="ico ${cls}" src="${esc(o.img)}" title="${esc(o.name)}" alt="${esc(o.name)}">` : `<span class="ico ${cls}"></span>`
const champ = id => C && C.champions[id]
const item = (id, cls) => img(C.items[id], cls)
const rankText = r => r ? `${ELO[r.tier] || r.tier}${['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(r.tier) ? '' : ' ' + r.division} · ${r.lp} PdL` : 'Sem elo'
const wr = r => r && r.wins + r.losses ? `${Math.round(r.wins / (r.wins + r.losses) * 100)}% em ${r.wins + r.losses}` : ''
async function call(name, arg) { const r = await window.nexo.call(name, arg); if (!r.ok) throw new Error(r.error); return r.value }
let tt
function toast(t) { $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 5000) }

function buildView(b) {
  const c = champ(b.championId)
  const r = b.runes[ui.rune] || b.runes[0]
  const st = b.stats
  const levels = Array.from({ length: 18 }, (_, i) => i)
  const items = (label, e) => e && e.ids.length ? `<div class="row"><span class="label">${label}</span>${e.ids.map(i => item(i)).join('')}<span class="dim num">${e.play ? `${pc(e.win)} em ${e.play.toLocaleString('pt-BR')} partidas` : ''}</span></div>` : ''
  const good = b.counters.filter(x => x.play >= 50), hard = good.slice(0, 6), easy = good.slice(-6).reverse()
  const vs = l => `<div class="vs">${l.map(x => `<div>${img(champ(x.id))}${esc((champ(x.id) || {}).name)}<br><span class="num ${x.win >= .5 ? 'win' : 'loss'}">${pc(x.win)}</span></div>`).join('')}</div>`
  const facing = S.select && S.select.championId === b.championId ? b.counters.filter(x => S.select.enemies.includes(x.id)) : []
  return `<div class="head">${img(c)}<div class="grow"><h1>${esc(c && c.name)}</h1><span class="dim">${esc(b.position ? POSN[b.position] : MODEN[b.mode])}${st ? ` · <span class="num">${pc(st.win)}</span> de vitória no geral` : ''} · Fonte: ${esc(b.source)}${b.patch ? `, patch ${esc(b.patch)}` : ''}</span></div>
    <button class="primary" data-import ${S.connected && !ui.busy ? '' : 'disabled'}>${ui.busy ? 'Enviando…' : S.connected ? 'Enviar para o LoL' : 'Abra o LoL para enviar'}</button></div>
  ${b.source === 'Riot' ? '<p class="warn">As estatísticas estão fora do ar. Estas são as runas recomendadas pelo próprio LoL.</p>' : ''}
  <div class="cols">
  <section class="wide"><h2>Runas</h2><div class="tabs">${b.runes.map((x, i) => `<button class="plain ${i === ui.rune ? 'on' : ''}" data-rune="${i}">Opção ${i + 1}${x.play ? ` · ${pc(x.win)}` : ''}</button>`).join('')}</div>
    ${r ? `<div class="row">${r.perks.map((p, i) => SHARD[p] ? `<span class="shard">${SHARD[p]}</span>` : img(C.runes[p], i === 0 ? 'round key' : 'round')).join('')}</div>` : '<p class="dim">Sem runas para este modo.</p>'}
    ${b.spells.length ? `<div class="row"><span class="label">Feitiços</span>${b.spells.map(i => img(C.spells[i], 's')).join('')}</div>` : ''}</section>
  ${b.core.length ? `<section class="wide"><h2>Itens</h2>${items('Começo', b.starter)}${items('Principais', b.core[0])}${items('Outra opção', b.core[1])}${items('Botas', b.boots)}
    ${b.last.length ? `<div class="row"><span class="label">Final de jogo</span>${[...new Set(b.last.flatMap(x => x.ids))].map(i => item(i)).join('')}</div>` : ''}</section>` : ''}
  ${b.skills.length ? `<section class="wide"><h2>Habilidades</h2><p class="dim">Prioridade: ${esc(b.skillMax.join(' > '))}</p><div class="skills"><b></b>${levels.map(i => `<small class="dim">${i + 1}</small>`).join('')}${['Q', 'W', 'E', 'R'].map(k => `<b>${k}</b>` + levels.map(i => `<span class="${(b.skills[i] || '')[0] === k ? 'on' : ''}">${(b.skills[i] || '')[0] === k ? k : ''}</span>`).join('')).join('')}</div></section>` : ''}
  ${facing.length ? `<section class="wide"><h2>Contra o time inimigo</h2>${vs(facing)}</section>` : ''}
  ${hard.length ? `<section><h2>Mais difíceis</h2>${vs(hard)}</section><section><h2>Mais fáceis</h2>${vs(easy)}</section>` : ''}
  </div>`
}

const empty = (h, p, extra = '') => `<div class="empty"><h1>${h}</h1><p class="dim">${p}</p>${extra}</div>`
function playersView() {
  const col = (t, name) => `<section><h2>${name}</h2><table>${t.map(p => `<tr><td><div class="champ">${img(champ(p.championId), 's')}<div>${esc((champ(p.championId) || {}).name || '?')}<br><small class="dim">${p.name ? esc(p.name) : 'Nome oculto'}</small></div></div></td><td>${p.name ? esc(rankText(p.rank)) : ''}</td><td class="num dim">${wr(p.rank)}</td></tr>`).join('')}</table></section>`
  return `<div class="cols">${col(S.players[0], 'Time azul')}${col(S.players[1], 'Time vermelho')}</div><br>`
}
const views = {
  now() {
    const b = S.build
    if (S.players || S.live || ['GameStart', 'InProgress', 'Reconnect'].includes(S.phase)) return (S.players ? playersView() : '') + (b ? buildView(b) : S.live ? empty('Partida em andamento', S.buildError || 'Buscando a build do seu campeão.') : empty('Carregando a partida', 'O painel aparece sobre o jogo quando ela começar.'))
    if (S.select) {
      if (b) return buildView(b)
      if (S.buildError) return empty('Sem estatísticas', S.buildError + ' Vou tentar de novo sozinho.')
      if (S.select.mode === 'other') return empty('Modo sem estatísticas', 'O Nexo ainda não tem builds para este modo.')
      return S.select.championId ? empty('Buscando a build', 'Só um instante.') : empty('Escolha seu campeão', 'A build aparece aqui assim que você selecionar.')
    }
    if (S.connected) return empty(S.phase === 'Matchmaking' ? 'Na fila' : 'Pronto para jogar', 'Entre numa partida. Na seleção de campeão, a build aparece aqui sozinha.')
    return empty('Abra o LoL', 'O Nexo se conecta sozinho quando o cliente estiver aberto. Se já está aberto e nada mudou, mostre onde o jogo está instalado.', '<button class="plain" data-folder>Escolher pasta do LoL</button>')
  },
  champs() {
    if (ui.champ) return `<div class="tabs"><button class="plain" data-back>Voltar</button>${Object.entries(POSN).map(([k, v]) => `<button class="plain ${ui.mode === 'ranked' && (ui.pos || (ui.build && ui.build.position)) === k ? 'on' : ''}" data-pos="${k}">${v}</button>`).join('')}<button class="plain ${ui.mode === 'aram' ? 'on' : ''}" data-pos="aram">ARAM</button></div>` + (ui.build ? buildView(ui.build) : ui.err ? empty('Sem estatísticas', esc(ui.err), '<button class="plain" data-again>Tentar de novo</button>') : '<p class="dim">Buscando a build…</p>')
    return `<div class="head"><h1 class="grow">Campeões</h1><input type="search" id="q" placeholder="Buscar campeão" aria-label="Buscar campeão" value="${esc(ui.q)}"></div><div class="grid" id="grid">${gridHtml()}</div>`
  },
  tiers() {
    const t = ui.tiers
    return `<div class="head"><h1 class="grow">Melhores do patch</h1><select id="tier" aria-label="Elo">${Object.entries(TIERN).map(([k, v]) => `<option value="${k}" ${S.settings.tier === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="tabs">${Object.entries({ ...POSN, aram: 'ARAM' }).map(([k, v]) => `<button class="plain ${(ui.tmode === 'aram' ? 'aram' : ui.tpos) === k ? 'on' : ''}" data-tpos="${k}">${v}</button>`).join('')}</div>
    ${ui.err ? empty('Sem estatísticas', esc(ui.err), '<button class="plain" data-tagain>Tentar de novo</button>') : !t ? '<p class="dim">Buscando…</p>' : `<table><tr><th class="num">#</th><th>Campeão</th><th>Nível</th><th class="num">Vitória</th><th class="num">Escolha</th><th class="num">Banimento</th></tr>${t.map((x, i) => `<tr class="click" data-champ="${x.id}"><td class="num dim">${i + 1}</td><td><div class="champ">${img(champ(x.id), 's')}${esc((champ(x.id) || {}).name || '?')}</div></td><td class="${x.tier <= 1 ? 'good' : 'dim'}">${x.tier === 0 ? 'OP' : x.tier ?? '–'}</td><td class="num">${pc(x.win)}</td><td class="num">${pc(x.pick)}</td><td class="num">${pc(x.ban)}</td></tr>`).join('')}</table>`}`
  },
  profile() {
    const p = ui.profile
    if (!S.connected) return empty('Abra o LoL', 'Seu elo e suas partidas vêm do cliente do jogo.')
    if (ui.perr) return empty('Não consegui abrir seu perfil', esc(ui.perr), '<button class="plain" data-pagain>Tentar de novo</button>')
    if (!p) return '<p class="dim">Lendo suas partidas…</p>'
    return `<div class="head"><div class="grow"><h1>${esc(p.name)} <span class="dim">#${esc(p.tag)}</span></h1><span class="dim">Nível ${esc(p.level)}</span></div><div><b>${esc(rankText(p.rank))}</b><br><span class="dim num">${wr(p.rank)}</span></div><button class="plain" data-pagain>Atualizar</button></div>
    ${p.tips.length ? `<section><h2>Suas últimas partidas em números</h2>${p.tips.map(t => `<div class="row"><b class="label ${t.ok ? 'good' : 'warn'}">${t.title}</b>${t.text}</div>`).join('')}</section><br>` : ''}
    ${p.historyError ? '<p class="warn">O LoL não entregou o histórico agora.</p>' : `<table><tr><th>Campeão</th><th>Resultado</th><th class="num">A/M/A</th><th class="num">Farm</th><th class="num">Visão</th><th>Itens</th></tr>${p.matches.map(m => `<tr><td><div class="champ">${img(champ(m.championId), 's')}${esc((champ(m.championId) || {}).name || '?')}</div></td><td class="${m.remake ? 'dim' : m.win ? 'win' : 'loss'}">${m.remake ? 'Refeita' : m.win ? 'Vitória' : 'Derrota'}</td><td class="num">${m.k}/${m.d}/${m.a}</td><td class="num">${m.cs} <span class="dim">(${n1(m.csMin)})</span></td><td class="num">${m.vision}</td><td><div class="row">${m.items.map(i => item(i, 's')).join('')}</div></td></tr>`).join('')}</table>`}`
  },
  config() {
    const s = S.settings
    const chk = (k, t, d) => `<label class="set"><b>${t}</b><input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}><small>${d}</small></label>`
    const sel = (k, t, d, o) => `<label class="set"><b>${t}</b><select data-set="${k}">${Object.entries(o).map(([v, n]) => `<option value="${v}" ${String(s[k]) === v ? 'selected' : ''}>${n}</option>`).join('')}</select><small>${d}</small></label>`
    return `<h1>Ajustes</h1>
    ${chk('autoImport', 'Enviar a build sozinho', 'Ao confirmar o campeão, envia runas, itens e feitiços sem precisar clicar.')}
    ${sel('flashKey', 'Flash na tecla', 'Usado ao enviar os feitiços.', { D: 'D', F: 'F' })}
    ${chk('overlay', 'Painel durante a partida', S.hotkeyOk ? 'Ctrl + Shift + X esconde ou mostra. O LoL precisa estar no modo Sem Bordas.' : 'O atalho Ctrl + Shift + X já está em uso por outro programa. O LoL precisa estar no modo Sem Bordas.')}
    ${chk('playerRanks', 'Elo dos jogadores da partida', 'Mostra o elo depois que a partida começa. As regras da Riot para apps são restritas nesse ponto, por isso vem desligado. Quem está oculto continua oculto.')}
    ${sel('corner', 'Lado do painel', 'Onde ele fica na tela.', { left: 'Esquerda', right: 'Direita' })}
    ${sel('scale', 'Tamanho do painel', 'Aumente se estiver difícil de ler.', { 0.8: 'Pequeno', 1: 'Normal', 1.2: 'Grande', 1.5: 'Muito grande' })}
    ${sel('csGoal', 'Meta de farm por minuto', 'O painel compara seu farm com esta meta.', { 5: '5', 6: '6', 7: '7', 8: '8', 9: '9' })}
    <div class="set"><b>Pasta do LoL</b><button class="plain" data-folder>Escolher</button><small>${esc(s.folder || 'Encontrada automaticamente')}</small></div>
    <div class="set"><b>Versão ${esc(S.version)}</b><button class="plain" data-find>Procurar atualização</button><small>O Nexo também procura sozinho.</small></div>
    <br><p class="dim">Estatísticas: OP.GG. Nomes e imagens: Data Dragon, da Riot Games.</p>
    <p class="dim">Nexo isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.</p>`
  }
}
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const gridHtml = () => Object.values(C.champions).filter(c => norm(c.name).includes(norm(ui.q))).sort((a, b) => a.name.localeCompare(b.name)).map(c => `<button data-champ="${c.id}">${img(c)}${esc(c.name)}</button>`).join('') || '<p class="dim">Nenhum campeão com esse nome.</p>'

function draw() {
  if (!S) return
  document.querySelectorAll('nav button').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false') })
  $('#status').className = 'status' + (S.connected || S.live ? ' ok' : '')
  $('#status').textContent = S.live ? 'Em partida' : S.connected ? 'LoL conectado' : 'LoL fechado'
  const up = S.update ? `<b>Versão ${esc(S.update.version)} disponível</b><ul>${S.update.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul><button data-update>Atualizar</button>` : ''
  if ($('#update').innerHTML !== up) $('#update').innerHTML = up
  $('#update').hidden = !up
  const html = C ? views[tab]() : S.catalogError ? empty('Sem internet', S.catalogError, '<button class="plain" data-catalog>Tentar de novo</button>') : '<p class="dim">Baixando campeões e itens…</p>'
  if (html !== drawn) { main.innerHTML = html; drawn = html }
}
async function openChamp(id, pos, mode) {
  Object.assign(ui, { champ: id, pos, mode, build: null, err: null, rune: 0 }); tab = 'champs'; draw()
  try { const b = await call('build', { championId: id, position: pos, mode }); if (ui.champ === id && ui.pos === pos && ui.mode === mode) ui.build = b } catch (e) { ui.err = e.message }
  draw()
}
let tierReq = 0
async function loadTiers() {
  const r = ++tierReq
  ui.tiers = null; ui.err = null; draw()
  try { const t = await call('tierlist', { mode: ui.tmode, position: ui.tpos }); if (r === tierReq) ui.tiers = t } catch { if (r === tierReq) ui.err = 'Não consegui buscar as estatísticas agora.' }
  draw()
}
async function loadProfile() {
  ui.profile = null; ui.perr = null; draw()
  try { ui.profile = await call('profile') } catch (e) { ui.perr = e.message }
  draw()
}
function go(t) {
  tab = t; ui.err = null; ui.rune = 0
  if (t === 'champs') ui.champ = null
  draw(); main.scrollTop = 0
  if (t === 'tiers') loadTiers()
  if (t === 'profile' && S.connected) loadProfile()
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-tab],[data-import],[data-rune],[data-champ],[data-pos],[data-tpos],[data-back],[data-again],[data-tagain],[data-pagain],[data-folder],[data-catalog],[data-update],[data-find]')
  if (!b) return
  const d = b.dataset
  if (d.tab) return go(d.tab)
  if ('rune' in d) { ui.rune = Number(d.rune); return draw() }
  if (d.champ) return openChamp(Number(d.champ), tab === 'tiers' && ui.tmode === 'ranked' ? ui.tpos : null, tab === 'tiers' ? ui.tmode : 'ranked')
  if (d.pos) return openChamp(ui.champ, d.pos === 'aram' ? null : d.pos, d.pos === 'aram' ? 'aram' : 'ranked')
  if (d.tpos) { if (d.tpos === 'aram') ui.tmode = 'aram'; else { ui.tmode = 'ranked'; ui.tpos = d.tpos } return loadTiers() }
  if ('back' in d) return go('champs')
  if ('again' in d) return openChamp(ui.champ, ui.pos, ui.mode)
  if ('tagain' in d) return loadTiers()
  if ('pagain' in d) return loadProfile()
  if ('update' in d) { try { await call('update') } catch (e) { toast(e.message) } return }
  if ('find' in d) { try { toast(await call('findUpdate') ? 'Tem versão nova. Clique em Atualizar, no menu.' : 'Você já tem a versão mais nova.') } catch { toast('Não consegui procurar atualizações agora.') } return }
  if ('folder' in d) return call('folder')
  if ('catalog' in d) return call('retryCatalog')
  if ('import' in d) {
    const build = tab === 'champs' ? ui.build : S.build
    ui.busy = true; draw()
    try { const r = await call('import', { build, rune: ui.rune }); toast(r.map(x => x.ok ? `${x.what}: enviado` : `${x.what}: ${x.error}`).join('\n')) } catch (err) { toast(err.message) }
    ui.busy = false; draw()
  }
})
document.addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; $('#grid').innerHTML = gridHtml() } })
document.addEventListener('change', async e => {
  if (e.target.id === 'tier') { await call('setting', { key: 'tier', value: e.target.value }); return loadTiers() }
  const k = e.target.dataset.set
  if (!k) return
  const v = e.target.type === 'checkbox' ? e.target.checked : ['scale', 'csGoal'].includes(k) ? Number(e.target.value) : e.target.value
  call('setting', { key: k, value: v })
})
let lastImport = null
async function onState(s) {
  const was = S
  S = s
  if (s.catalogReady && !C) C = await call('catalog')
  if (was && s.select && !was.select) { tab = 'now'; ui.rune = 0 }
  if (tab === 'profile' && s.connected && !(was && was.connected)) loadProfile()
  const k = JSON.stringify(s.imported)
  if (s.imported && k !== lastImport && !ui.busy) toast(s.imported.results.map(x => x.ok ? `${x.what}: enviado` : `${x.what}: ${x.error}`).join('\n'))
  lastImport = k
  draw()
}
window.nexo.onState(onState)
call('state').then(onState)
