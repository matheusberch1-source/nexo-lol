// Tela da build e conselhos da seleção.
const pick = { page: null, rune: 0, core: 0, vs: null, vsBuild: null, vsError: null, extras: {}, compare: null }
const resetPick = () => Object.assign(pick, { page: null, rune: 0, core: 0, vs: null, vsBuild: null, vsError: null, compare: null })
const arrange = b => ({ ...b, runes: pick.page ? [{ ...pick.page, win: 0, play: 0 }, ...b.runes].slice(0, 5) : [b.runes[pick.rune], ...b.runes.filter((_, i) => i !== pick.rune)].filter(Boolean), core: [b.core[pick.core], ...b.core.filter((_, i) => i !== pick.core)].filter(Boolean) })
const shown = b => (pick.vs && pick.vsBuild) || b
const isFav = id => S.settings.favs.includes(id)
const star = id => `<button class="star ${isFav(id) ? 'on' : ''}" data-fav="${id}" aria-pressed="${isFav(id)}" title="${isFav(id) ? 'Tirar dos favoritos' : 'Favoritar'}" aria-label="Favorito">${ic('star')}</button>`
const face = (id, note, cls = '') => `<div>${img(champ(id))}${esc((champ(id) || {}).name || '?')}${note ? `<br><span class="num ${cls}">${note}</span>` : ''}</div>`
// O mesmo retrato, clicável quando dá para escolher o campeão.
const facePick = (id, note, cls) => { const h = face(id, note, cls); return canPick(id) ? h.replace(/^<div>/, `<button data-pick="${id}">`).replace(/<\/div>$/, '</button>') : h }
const faceBan = (id, note, cls) => { const h = face(id, note, cls); return canBan(id) ? h.replace(/^<div>/, `<button data-ban="${id}">`).replace(/<\/div>$/, '</button>') : h }
const winClass = v => v >= .5 ? 'win' : 'loss'

function loadExtras(b) {
  const k = b.championId + ':' + b.mode
  if (pick.extras[k] !== undefined) return pick.extras[k]
  pick.extras[k] = null
  call('extras', { championId: b.championId, lengths: b.lengths }).then(x => { pick.extras[k] = x; draw() }).catch(() => {})
  return null
}

function champHead(id, b) {
  const c = champ(id) || {}, st = b && b.stats, source = !b ? '' : b.mine ? `Sua build${b.against ? ` contra ${esc(nameOf(b.against))}` : ''}${b.patch ? `, guardada no patch ${esc(b.patch)}` : ''}` : `Fonte: ${esc(b.source)}${b.patch ? `, patch ${esc(b.patch)}` : ''}`
  return `<div class="hero"><div class="who">${img(c)}<div><div class="title"><h1>${esc(c.name)}</h1>${star(id)}</div><p class="sub">${b && b.position ? `<span>${roleIc(b.position)}${POSN[b.position]}</span>` : b ? `<span>${esc(MODEN[b.mode])}</span>` : ''}<span class="dim">${source}</span></p></div></div>
  ${st ? `<div class="tiles">${Number.isInteger(st.tier) ? `<div><small>Nível</small>${tierBadge(st.tier, 'lg')}</div>` : ''}<div><small>Vitória</small><b class="big num">${pc(st.win)}</b></div><div><small>Escolha</small><b class="big num">${pc(st.pick)}</b></div>${st.ban ? `<div><small>Banimento</small><b class="big num">${pc(st.ban)}</b></div>` : ''}</div>` : ''}</div>`
}

const SHARDS = [[5008, 5005, 5007], [5008, 5010, 5001], [5011, 5013, 5001]]
function runeTree(r, edit) {
  const tree = id => (C.trees || []).find(t => t.id === id), a = tree(r.primary), b = tree(r.sub), all = C.trees || []
  if (!a) return `<div class="row">${r.perks.map((p, i) => SHARD[p] ? `<span class="shard on">${SHARD[p]}</span>` : img(C.runes[p], i === 0 ? 'round key' : 'round', 'r:' + p)).join('')}</div>`
  const cell = id => `<button class="rn ${r.perks.slice(0, 6).includes(id) ? 'on' : ''}" data-perk="${id}" aria-pressed="${r.perks.slice(0, 6).includes(id)}" aria-label="${esc((C.runes[id] || {}).name)}"><img src="${esc((C.runes[id] || {}).img)}" alt=""></button>`
  const styles = (now, side) => edit ? `<div class="styles">${all.filter(t => side === 'a' || t.id !== r.primary).map(t => `<button class="${t.id === now ? 'on' : ''}" data-style="${side}${t.id}" aria-label="${esc(C.runes[t.id].name)}"><img src="${esc(C.runes[t.id].img)}" alt=""></button>`).join('')}</div>` : ''
  const side = (t, k, rows, first) => `<div class="tree">${styles(t.id, k)}<h3><img src="${esc(C.runes[t.id].img)}" alt="">${esc(C.runes[t.id].name)}</h3>${rows.map((l, i) => `<div class="slot ${first && i === 0 ? 'k' : ''}">${l.map(cell).join('')}</div>`).join('')}</div>`
  return `<div class="runes ${edit ? 'editing' : ''}">${side(a, 'a', a.slots, true)}${b ? side(b, 'b', b.slots.slice(1)) : '<div class="tree"></div>'}<div class="tree"><h3>Atributos</h3>${SHARDS.map((l, i) => `<div class="slot"><div>${l.map(p => `<button class="shard ${r.perks[6 + i] === p ? 'on' : ''}" data-shard="${i}:${p}">${SHARD[p]}</button>`).join('')}</div></div>`).join('')}</div></div>`
}
function editRunes(d) {
  const base = tab === 'champs' ? ui.build : S.build, b = shown(base)
  if ('edit' in d) { pick.page = pick.page ? null : JSON.parse(JSON.stringify(b.runes[pick.rune] || b.runes[0])); return draw() }
  if (!pick.page) return d.perk ? explain('r:' + d.perk) : undefined
  const g = pick.page, tree = id => C.trees.find(t => t.id === id), row = id => tree(g.sub).slots.findIndex(l => l.includes(id))
  if (d.style) {
    const id = Number(d.style.slice(1)), t = tree(id)
    if (d.style[0] === 'a') { g.primary = id; g.perks.splice(0, 4, ...t.slots.map(l => l[0])); if (g.sub === id) { const o = C.trees.find(x => x.id !== id); g.sub = o.id; g.perks.splice(4, 2, o.slots[1][0], o.slots[2][0]) } } else { g.sub = id; g.perks.splice(4, 2, t.slots[1][0], t.slots[2][0]) }
  } else if (d.shard) { const [i, p] = d.shard.split(':').map(Number); g.perks[6 + i] = p } else {
    const id = Number(d.perk), i = tree(g.primary).slots.findIndex(l => l.includes(id))
    if (i >= 0) g.perks[i] = id
    else if (!g.perks.slice(4, 6).includes(id)) { if (row(g.perks[5]) === row(id)) g.perks[5] = id; else if (row(g.perks[4]) === row(id)) g.perks[4] = id; else g.perks.splice(4, 2, g.perks[5], id) }
  }
  draw()
}

function buildView(base, head = true) {
  const b = shown(base), r = pick.page || b.runes[pick.rune] || b.runes[0]
  const x = loadExtras(base), levels = Array.from({ length: 18 }, (_, i) => i), info = more.info[b.championId]
  if (!info) loadInfo(b.championId)
  const res = e => e.play ? `<span class="res num"><b class="${winClass(e.win)}">${pc(e.win)}</b><br><span class="dim">${e.play.toLocaleString('pt-BR')} partidas</span></span>` : ''
  const stop = (label, ids) => ids && ids.length ? `<div class="stop"><small>${label}</small><div class="row">${ids.map(i => item(i)).join('')}</div></div>` : ''
  const good = b.counters.filter(y => y.play >= 50), hard = good.filter(y => y.win < .5).slice(0, 6), easy = good.filter(y => y.win >= .5).slice(-6).reverse()
  const vs = l => `<div class="vs">${l.map(y => face(y.id, pc(y.win), winClass(y.win))).join('')}</div>`
  const enemies = S.select && S.select.championId === b.championId ? S.select.enemies : S.foes && S.build === base ? S.foes.ids : []
  const facing = b.counters.filter(y => enemies.includes(y.id)), arrow = ic('chevron-right')
  const others = Object.values(C.champions).filter(y => y.id !== b.championId).sort((p, q) => p.name.localeCompare(q.name))
  const kept = S.matchups.filter(m => m.championId === b.championId && m.position === b.position && m.against !== pick.vs && (!enemies.length || enemies.includes(m.against))), icon = k => { const s = info && info.spells && info.spells['QWER'.indexOf(k)]; return s ? `<img src="${esc(s.img)}" alt="${k}">` : `<b>${k}</b>` }
  const path = [stop('Começo', b.starter && b.starter.ids), b.core.length ? `<div class="cores">${b.core.map((e, i) => `<label class="stop"><input type="radio" name="core" value="${i}" ${i === pick.core ? 'checked' : ''}><b>Opção ${i + 1}</b><span class="row">${e.ids.map(y => item(y)).join(ic('chevron-right', 's'))}</span>${res(e)}</label>`).join('')}</div>` : '', stop('Botas', b.boots && b.boots.ids), stop('Final de jogo', [...new Set(b.last.flatMap(y => y.ids))].slice(0, 6))].filter(Boolean)
  return `${head ? champHead(b.championId, b) : ''}
  ${b.source === 'Riot' ? '<p class="warn">As estatísticas estão fora do ar. Estas são as runas recomendadas pelo próprio LoL.</p>' : ''}
  ${b.source === 'QQ101' ? '<p class="warn">O OP.GG não respondeu. Estes números são da QQ101, do servidor chinês.</p>' : ''}
  ${b.savedAt ? `<p class="warn">Sem conexão com as estatísticas. Esta build foi guardada em ${new Date(b.savedAt).toLocaleDateString('pt-BR')}.</p>` : ''}
  <div class="tabs"><button class="primary" data-import ${S.connected && !ui.busy ? '' : 'disabled'}>${ui.busy ? 'Enviando…' : S.connected ? 'Enviar para o LoL' : 'Abra o LoL para enviar'}</button>
  ${b.runes.length && b.source !== 'Riot' ? `${b.mode === 'ranked' ? `<select id="vs" aria-label="Build contra um adversário"><option value="">Contra qualquer adversário</option>${enemies.length ? `<optgroup label="Time inimigo">${enemies.map(i => `<option value="${i}" ${pick.vs === i ? 'selected' : ''}>Contra ${esc(nameOf(i))}</option>`).join('')}</optgroup>` : ''}<optgroup label="Todos">${others.filter(y => !enemies.includes(y.id)).map(y => `<option value="${y.id}" ${pick.vs === y.id ? 'selected' : ''}>Contra ${esc(y.name)}</option>`).join('')}</optgroup></select>` : ''}
    <button class="plain" data-save>${pick.vs && pick.vsBuild ? `Guardar contra ${esc(nameOf(pick.vs))}` : 'Guardar como minha'}</button>${b.mine ? '<button class="plain" data-drop>Voltar para a padrão</button>' : ''}` : ''}
  ${kept.slice(0, 4).map(m => `<button class="plain on" data-usevs="${m.against}">Suas runas contra ${esc(nameOf(m.against))}</button>`).join('')}</div>
  ${pick.vs && pick.vsError ? `<p class="warn">${esc(pick.vsError)} Abaixo está a build geral.</p>` : pick.vs && !pick.vsBuild ? '<p class="dim">Buscando a build desse confronto…</p>' : ''}
  <div class="cols">
  ${pick.vs ? noteEditor(pick.vs) : ''}
  <section class="wide"><div class="head"><h2 class="grow">Runas</h2>${(C.trees || []).length && r ? `<button class="plain ${pick.page ? 'on' : ''}" data-edit>${ic('pencil', 's')}${pick.page ? 'Cancelar' : 'Montar minhas runas'}</button>` : ''}</div>${pick.page ? '<p class="dim">Clique para trocar. Depois envie para o LoL ou guarde.</p>' : `<div class="tabs">${b.runes.map((y, i) => `<button class="plain ${i === pick.rune ? 'on' : ''}" data-rune="${i}">Opção ${i + 1}${y.play ? ` · ${pc(y.win)}` : ''}</button>`).join('')}</div>`}
    ${r ? runeTree(r, !!pick.page) : '<p class="dim">Sem runas para este modo.</p>'}
    ${b.spells.length ? `<br><div class="row"><span class="label">Feitiços</span>${b.spells.map(i => img(C.spells[i])).join('')}</div>` : ''}</section>
  ${b.core.length ? `<section class="wide"><h2>Itens</h2><div class="path">${path.join(arrow)}</div></section>` : ''}
  ${b.skills.length ? `<section class="wide"><h2>Habilidades</h2><div class="prio">${b.skillMax.map(k => `<span>${icon(k)}${info && info.spells ? `<b>${k}</b>` : ''}</span>`).join(arrow)}</div><div class="skills"><i></i>${levels.map(i => `<small class="dim num">${i + 1}</small>`).join('')}${['Q', 'W', 'E', 'R'].map(k => icon(k) + levels.map(i => `<span class="${(b.skills[i] || '')[0] === k ? (k === 'R' ? 'on ult' : 'on') : ''}">${(b.skills[i] || '')[0] === k ? k : ''}</span>`).join('')).join('')}</div></section>` : ''}
  ${x ? `<section><h2>Plano de jogo</h2><ol class="plan">${x.plan.lines.map((l, i) => `<li><b>${['Começo', 'Meio', 'Fim'][i]}</b>${esc(l)}</li>`).join('')}</ol>${x.plan.power ? `<p class="good">${x.plan.power}</p>` : ''}</section>` : ''}
  ${x && x.items.length && b.mode !== 'urf' ? `<section><h2>Itens por situação</h2>${x.items.map(l => `<div class="row"><span class="label">${l.label}</span>${l.ids.map(i => item(i)).join('')}</div>`).join('')}<br><p class="dim">Combinam com o campeão. Não são estatística.</p></section>` : ''}
  ${facing.length ? `<section class="wide"><h2>Contra o time inimigo</h2>${vs(facing)}</section>` : ''}
  ${hard.length ? `<section><h2>Mais difíceis</h2>${vs(hard)}</section>` : ''}${easy.length ? `<section><h2>Mais fáceis</h2>${vs(easy)}</section>` : ''}
  ${b.mode === 'ranked' && b.position && b.core.length ? `<section class="wide"><h2>O que mudou no patch</h2>${compareView(b)}</section>` : ''}
  </div>`
}

function compareView(b) {
  const k = pick.compare
  if (!k || k.id !== b.championId || k.pos !== b.position) return '<button class="plain" data-compare>Comparar com o patch passado</button>'
  if (k.error) return `<p class="warn">${esc(k.error)}</p>`
  if (!k.now) return '<p class="dim">Comparando…</p>'
  const { now, old } = k, d = now.stats && old.stats ? now.stats.win - old.stats.win : null
  const a = now.core[0] ? now.core[0].ids : [], z = old.core[0] ? old.core[0].ids : []
  const added = a.filter(i => !z.includes(i)), gone = z.filter(i => !a.includes(i))
  const ra = now.runes[0] && now.runes[0].perks[0], rz = old.runes[0] && old.runes[0].perks[0]
  return `${d === null ? '' : `<p>Vitória: <b class="${d >= 0 ? 'win' : 'loss'}">${d >= 0 ? '+' : '−'}${n1(Math.abs(d * 100))} ponto${Math.abs(d * 100) >= 2 ? 's' : ''}</b> desde o patch ${esc(k.before)}.</p>`}
  ${added.length ? `<div class="row"><span class="label">Itens que entraram</span>${added.map(i => item(i)).join('')}</div>` : ''}${gone.length ? `<div class="row"><span class="label">Itens que saíram</span>${gone.map(i => item(i)).join('')}</div>` : ''}
  ${ra !== rz && ra && rz ? `<div class="row"><span class="label">Runa principal</span>${img(C.runes[rz], 'round', 'r:' + rz)}<span class="dim">virou</span>${img(C.runes[ra], 'round', 'r:' + ra)}</div>` : ''}
  ${!added.length && !gone.length && ra === rz ? '<p class="dim">Os itens principais e a runa principal continuam os mesmos.</p>' : ''}`
}

// Aparece durante a escolha, acima da build.
function adviceView() {
  const a = S.advice, s = S.select
  if (!a || !s) return ''
  const list = (l, f) => `<div class="vs">${l.map(f).join('')}</div>`, out = []
  if (a.record && s.championId) {
    const r = a.record, name = esc((champ(s.championId) || {}).name)
    const old = r.days !== null && r.days >= 21
    if (r.games || old) out.push(`<section class="wide slim">${r.games ? `<b>Você com ${name}:</b> <span class="num">${r.wins} vitória${r.wins === 1 ? '' : 's'} em ${r.games} partida${r.games === 1 ? '' : 's'} (${Math.round(r.wins / r.games * 100)}%)</span>. ` : ''}${old ? `<span class="warn">Faz ${r.days} dias que você não joga com esse campeão.</span>` : ''}</section>`)
  }
  if (!s.locked && a.picks) {
    const lane = a.lane && champ(a.lane)
    if (a.picks.favs.length) out.push(`<section><h2>Seus favoritos nesta rota</h2>${list(a.picks.favs, p => facePick(p.id, pc(p.vs ?? p.win), winClass(p.vs ?? p.win)))}</section>`)
    out.push(`<section class="${a.picks.favs.length ? '' : 'wide'}"><h2>${lane ? `Boas opções contra ${esc(lane.name)}` : 'Boas opções para a rota'}</h2>${list(a.picks.best, p => facePick(p.id, pc(p.vs ?? p.win), winClass(p.vs ?? p.win)))}${lane ? '<p class="dim">Adversário da rota estimado pela posição mais comum.</p>' : ''}</section>`)
    if (a.synergy && a.synergy.list.length) out.push(`<section><h2>Combinam com ${esc((champ(a.synergy.ally) || {}).name)}</h2>${list(a.synergy.list, p => facePick(p.id, pc(p.win), winClass(p.win)))}</section>`)
    if (a.bans && a.bans.length) out.push(`<section><h2>Opções de banimento</h2>${list(a.bans, p => faceBan(p.id, `atrapalha ${esc((champ(p.against) || {}).name)}`, 'dim'))}</section>`)
  }
  if (a.balance) out.push(`<section class="wide slim"><b>Seu time:</b> ${a.balance.physical} de dano físico, ${a.balance.magic} de dano mágico. ${a.balance.tips.map(esc).join(' ')}</section>`)
  return out.length ? `<div class="advice">${out.join('')}</div>` : ''
}
