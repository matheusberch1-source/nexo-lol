// Tela inicial, partidas em cartões, conquistas, rivais, trilha, anotações e times.
const CDRAGON = 'https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-static-assets/global/default/images/ranked-emblem/emblem-'
const QUEUE = { 400: 'Normal', 420: 'Solo/Duo', 430: 'Normal', 440: 'Flex', 450: 'ARAM', 480: 'Rápida', 490: 'Rápida', 700: 'Clash', 900: 'URF', 1700: 'Arena' }
const ago = t => { const h = Math.floor((Date.now() - t) / 36e5); return h < 1 ? 'agora há pouco' : h < 24 ? `há ${h} h` : h < 48 ? 'ontem' : h < 24 * 60 ? `há ${Math.floor(h / 24)} dias` : `há ${Math.floor(h / 720)} meses` }
const emblem = r => r ? `<img class="emblem" src="${CDRAGON}${esc(r.tier.toLowerCase())}.png" alt="">` : ''
const skel = (n = 4) => `<div class="skel" role="status"><span class="sr">Buscando…</span>${'<i></i>'.repeat(n)}</div>`
const hintItem = id => { const o = C.items[id]; return o ? `<img class="ico s" src="${esc(o.img)}" alt="${esc(o.name)}" data-hint="i:${id}">` : '' }
const home = { data: null, asked: false, trail: {} }

const matchCard = m => `<button class="mc ${m.remake ? '' : m.win ? 'w' : 'l'}" data-match="${m.id}">${img(champ(m.championId))}<span><b class="${m.remake ? 'dim' : m.win ? 'win' : 'loss'}">${m.remake ? 'Refeita' : m.win ? 'Vitória' : 'Derrota'}</b><small>${QUEUE[m.queueId] || 'Outro modo'} · ${ago(m.when)}</small></span><span><b class="key num">${m.k}/${m.d}/${m.a}</b><small class="num">${n1((m.k + m.a) / Math.max(1, m.d))} KDA</small></span><span class="hidehome"><b class="num">${n1(m.csMin)} farm/min</b><small class="num">${m.vision} de visão</small></span><span class="row">${m.items.map(hintItem).join('')}</span>${ic('chevron-right', 's')}</button>`
const medal = b => `<div class="medal ${b.done ? 'done' : ''}"><span>${ic(b.icon)}</span><b>${b.name}</b><small>${b.desc}</small>${b.done ? '' : bar(b.value, b.goal)}</div>`
const rankCard = p => `<div class="rank">${emblem(p.rank)}<div><b class="big">${esc(rankText(p.rank))}</b>${p.rank ? `${p.progress && p.progress.next !== null ? bar(100 - p.progress.next, 100) : ''}<span class="dim num">${wr(p.rank)} partidas</span>` : '<br><span class="dim">Jogue a Solo/Duo para aparecer aqui.</span>'}</div></div>`

function homeView(title, text, extra = '') {
  if (!home.asked && C) { home.asked = true; call('home').then(p => { if (p && !home.data) { home.data = p; draw() } }).catch(() => {}); if (S.connected) refreshHome() }
  const p = home.data, top = `<div class="hero"><div class="who"><div>${p ? `<p class="dim">${esc(p.name)} #${esc(p.tag)}</p>` : ''}<h1>${title}</h1><p class="sub">${text}</p>${extra}</div></div>${p ? rankCard(p) : ''}</div>`
  if (!p) return top + (S.connected ? skel(3) : '')
  const g = p.progress, won = p.badges ? p.badges.filter(b => b.done).length : 0, near = p.badges ? [...p.badges.filter(b => b.done).slice(0, 2), ...p.badges.filter(b => !b.done).slice(0, 2)] : []
  return top + `<div class="home"><div class="stack"><div><h2>Últimas partidas</h2><div class="mcs">${p.matches.slice(0, 6).map(matchCard).join('') || '<p class="dim">Suas partidas aparecem aqui.</p>'}</div></div></div>
  <div class="stack">${g && g.champions.length ? `<section><h2>Seus campeões</h2>${g.champions.slice(0, 4).map(x => `<button class="mini" data-champ="${x.key}">${img(champ(x.key))}<span><b>${esc(nameOf(x.key))}</b><small class="dim num">${x.games} partida${x.games === 1 ? '' : 's'} · ${n1(x.kda)} KDA</small></span><b class="num ${winClass(x.wins / x.games)}">${Math.round(x.wins / x.games * 100)}%</b></button>`).join('')}</section>` : ''}
  ${(p.trails || []).length ? `<section><h2>Aprendendo</h2>${p.trails.slice(-2).map(id => `<button class="mini" data-trail="${id}">${img(champ(id))}<span><b>${esc(nameOf(id))}</b><small class="dim">Continuar a trilha</small></span>${ic('chevron-right', 's')}</button>`).join('')}</section>` : ''}
  ${near.length ? `<section><h2>Conquistas <span class="dim num">${won} de ${p.badges.length}</span></h2><div class="stack">${near.map(medal).join('')}</div></section>` : ''}
  <section><h2>Dica do dia</h2><p>${TIPS_DAY[Math.floor(Date.now() / 864e5) % TIPS_DAY.length]}</p></section></div></div>`
}
async function refreshHome() { try { home.data = await call('profile'); draw() } catch { /* continua com o que já estava guardado */ } }

function rivalsView(n) {
  if (!n) return ''
  const row = x => `<button class="mini" data-rival="${x.id}">${img(champ(x.id))}<span><b>${esc(nameOf(x.id))}</b><small class="dim num">${x.wins} de ${x.games} vencidas</small></span><b class="num ${winClass(x.wins / x.games)}">${Math.round(x.wins / x.games * 100)}%</b></button>`
  if (!n.hard.length && !n.easy.length) return `<section class="wide"><h2>Contra quem você sofre</h2><p class="dim">${n.known ? 'Aparece quando você enfrentar o mesmo campeão na rota duas vezes ou mais.' : 'O Nexo está descobrindo contra quem você jogou. Volte aqui daqui a pouco.'}</p></section>`
  return `<section><h2>Contra quem você sofre</h2>${n.hard.map(row).join('') || '<p class="dim">Ninguém por enquanto.</p>'}</section><section><h2>Contra quem você vai bem</h2>${n.easy.map(row).join('') || '<p class="dim">Ninguém por enquanto.</p>'}</section>`
}
const badgesView = l => l && l.length ? `<section class="wide"><h2>Conquistas <span class="dim num">${l.filter(b => b.done).length} de ${l.length}</span></h2><div class="medals">${l.map(medal).join('')}</div></section>` : ''

async function loadTrail(id, arg = {}) { try { home.trail[id] = await call('trail', { id, ...arg }) } catch { home.trail[id] = [] } draw() }
function trailPage(id) {
  const t = home.trail[id]
  if (!t) { home.trail[id] = null; if (home.trailAsk !== id) { home.trailAsk = id; loadTrail(id) } return skel(4) }
  const n = t.filter(s => s.done).length
  return `<section><h2>Trilha de ${esc(nameOf(id))} <span class="dim num">${n} de ${t.length}</span></h2>${bar(n, t.length)}<ol class="steps">${t.map(s => `<li class="${s.done ? 'done' : ''}">${ic(s.done ? 'circle-check' : 'circle')}<span><b>${s.title}</b><small>${s.note}</small></span>${s.manual ? `<button class="plain" data-step-done="${s.key}" data-on="${s.done ? 0 : 1}">${s.done ? 'Desmarcar' : 'Já fiz'}</button>` : ''}</li>`).join('')}</ol><p class="dim">Os passos de partida são marcados sozinhos pelo seu histórico.</p></section>`
}

const noteEditor = id => `<section class="wide"><h2>Sua anotação sobre ${esc(nameOf(id))}</h2><textarea data-note="${id}" maxlength="2000" placeholder="Ex.: respeitar o nível 3, comprar redução de cura cedo" aria-label="Anotação sobre ${esc(nameOf(id))}">${esc(S.notes[id] || '')}</textarea><small class="dim">Guarda sozinha. Aparece quando você enfrentar esse campeão.</small></section>`
function notesFor(ids) {
  const l = ids.filter(id => S.notes[id])
  return l.length ? `<section class="gap"><h2>Suas anotações para esta partida</h2>${l.map(id => `<div class="mini">${img(champ(id))}<span><b>${esc(nameOf(id))}</b>${esc(S.notes[id])}</span><button class="plain" data-rival="${id}">Editar</button></div>`).join('')}</section>` : ''
}
function foesView() {
  const f = S.foes
  if (!f) return ''
  const total = f.physical + f.magic
  return `<section class="gap"><h2>Time inimigo</h2><div class="cols"><div><div class="row">${f.ids.map(id => img(champ(id))).join('')}</div><br><div class="meter"><span>Dano físico</span><b class="num">${f.physical} de ${total}</b>${bar(f.physical, total)}</div><div class="meter"><span>Dano mágico</span><b class="num">${f.magic} de ${total}</b>${bar(f.magic, total)}</div></div><div>${f.weak.length ? `<b class="good">Pontos fracos</b><ul class="changes">${f.weak.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}${f.strong.length ? `<b class="warn">Cuidado</b><ul class="changes">${f.strong.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}</div></div></section>`
}
function teamsView() {
  const s = S.select, order = Object.keys(POSN), at = p => (p ? order.indexOf(p) : 9)
  const card = (p, me) => `<div class="pickc ${me ? 'me' : ''}">${p && p.id && champ(p.id) ? `<img src="${esc(champ(p.id).card)}" alt=""><span>${esc(nameOf(p.id))}</span>` : ic('user')}${p ? roleIc(p.position) : ''}</div>`
  const mine = [{ id: s.championId, position: s.position, me: true }, ...s.allies].sort((a, b) => at(a.position) - at(b.position)), fill = l => [...l, ...Array(Math.max(0, 5 - l.length)).fill(null)].slice(0, 5)
  return `<div class="teams"><div class="side ally" aria-label="Seu time">${fill(mine).map(p => card(p, p && p.me)).join('')}</div><b>VS</b><div class="side foe" aria-label="Time inimigo">${fill(s.theirs || []).map(p => card(p)).join('')}</div></div>`
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-trail],[data-rival],[data-step-done]')
  if (!b) return
  const d = b.dataset
  if (d.trail) return openChamp(Number(d.trail), null, 'ranked').then(() => { ui.sub = 'trail'; draw() })
  if (d.stepDone) return loadTrail(ui.champ, { step: d.stepDone, done: d.on === '1' })
  if (d.rival) { const id = Number(d.rival); more.note = id; pop.innerHTML = `${noteEditor(id)}<div class="row end"><button class="plain" data-champ="${id}">Ver ${esc(nameOf(id))}</button><button class="primary" data-close>Pronto</button></div>`; if (!pop.open) pop.showModal() }
})
document.addEventListener('change', e => { if (e.target.dataset.note) call('note', { id: Number(e.target.dataset.note), text: e.target.value }).then(() => toast('Anotação guardada.')).catch(err => toast(err.message)) })

// Explicação ao passar o mouse.
let hintFor = null
document.addEventListener('mouseover', e => {
  const t = e.target.closest && e.target.closest('[data-info],[data-hint],[data-perk]'), h = $('#hint')
  if (t === hintFor) return
  hintFor = t
  const ref = t && (t.dataset.info || t.dataset.hint || 'r:' + t.dataset.perk), [k, id] = ref ? ref.split(':') : [], o = ref && C && (k === 'i' ? C.items[id] : C.runes[id])
  if (!o || pop.open) return h.classList.remove('on')
  h.innerHTML = `<div class="champ">${img(o, k === 'i' ? 's' : 's round')}<div><b>${esc(o.name)}</b>${k === 'i' ? `<br><small class="warn num">${o.total.toLocaleString('pt-BR')} de ouro</small>` : ''}</div></div><p>${esc(o.desc || '')}</p>`
  const r = t.getBoundingClientRect(), w = 320, q = h.offsetHeight
  h.style.left = Math.max(100, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'
  h.style.top = (r.top - q - 10 > 44 ? r.top - q - 10 : Math.min(innerHeight - q - 8, r.bottom + 10)) + 'px'
  h.classList.add('on')
})
// Sem internet, a arte some em vez de aparecer quebrada.
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = 'hidden' }, true)
