// Tela da build e conselhos da seleção.
const pick = { rune: 0, core: 0, vs: null, vsBuild: null, vsError: null, extras: {}, compare: null }
const resetPick = () => Object.assign(pick, { rune: 0, core: 0, vs: null, vsBuild: null, vsError: null, compare: null })
const arrange = b => ({ ...b, runes: [b.runes[pick.rune], ...b.runes.filter((_, i) => i !== pick.rune)].filter(Boolean), core: [b.core[pick.core], ...b.core.filter((_, i) => i !== pick.core)].filter(Boolean) })
const shown = b => (pick.vs && pick.vsBuild) || b
const isFav = id => S.settings.favs.includes(id)
const star = id => `<button class="star ${isFav(id) ? 'on' : ''}" data-fav="${id}" aria-pressed="${isFav(id)}" title="${isFav(id) ? 'Tirar dos favoritos' : 'Favoritar'}" aria-label="Favorito">★</button>`
const face = (id, note, cls = '') => `<div>${img(champ(id))}${esc((champ(id) || {}).name || '?')}${note ? `<br><span class="num ${cls}">${note}</span>` : ''}</div>`
const winClass = v => v >= .5 ? 'win' : 'loss'

function loadExtras(b) {
  const k = b.championId + ':' + b.mode
  if (pick.extras[k] !== undefined) return pick.extras[k]
  pick.extras[k] = null
  call('extras', { championId: b.championId, lengths: b.lengths }).then(x => { pick.extras[k] = x; draw() }).catch(() => {})
  return null
}

function buildView(base) {
  const b = shown(base), c = champ(b.championId), r = b.runes[pick.rune] || b.runes[0], st = b.stats
  const x = loadExtras(base), levels = Array.from({ length: 18 }, (_, i) => i)
  const items = (label, e) => e && e.ids.length ? `<div class="row"><span class="label">${label}</span>${e.ids.map(i => item(i)).join('')}<span class="dim num">${e.play ? `${pc(e.win)} em ${e.play.toLocaleString('pt-BR')} partidas` : ''}</span></div>` : ''
  const good = b.counters.filter(y => y.play >= 50), hard = good.filter(y => y.win < .5).slice(0, 6), easy = good.filter(y => y.win >= .5).slice(-6).reverse()
  const vs = l => `<div class="vs">${l.map(y => face(y.id, pc(y.win), winClass(y.win))).join('')}</div>`
  const enemies = S.select && S.select.championId === b.championId ? S.select.enemies : []
  const facing = b.counters.filter(y => enemies.includes(y.id))
  const others = Object.values(C.champions).filter(y => y.id !== b.championId).sort((p, q) => p.name.localeCompare(q.name))
  const source = b.mine ? `Sua build${b.patch ? `, guardada no patch ${esc(b.patch)}` : ''}` : `Fonte: ${esc(b.source)}${b.patch ? `, patch ${esc(b.patch)}` : ''}`
  return `<div class="head hero">${S.settings.art && !S.settings.light && c ? `<img class="art" src="${esc(c.art)}" alt="">` : ''}${img(c)}<div class="grow"><h1>${esc(c && c.name)} ${star(b.championId)}</h1><span class="dim">${esc(b.position ? POSN[b.position] : MODEN[b.mode])}${st ? ` · <span class="num">${pc(st.win)}</span> de vitória no geral` : ''} · ${source}</span></div>
    <button class="primary" data-import ${S.connected && !ui.busy ? '' : 'disabled'}>${ui.busy ? 'Enviando…' : S.connected ? 'Enviar para o LoL' : 'Abra o LoL para enviar'}</button></div>
  ${b.source === 'Riot' ? '<p class="warn">As estatísticas estão fora do ar. Estas são as runas recomendadas pelo próprio LoL.</p>' : ''}
  ${b.source === 'QQ101' ? '<p class="warn">O OP.GG não respondeu. Estes números são da QQ101, do servidor chinês.</p>' : ''}
  ${b.savedAt ? `<p class="warn">Sem conexão com as estatísticas. Esta build foi guardada em ${new Date(b.savedAt).toLocaleDateString('pt-BR')}.</p>` : ''}
  ${b.runes.length && b.source !== 'Riot' ? `<div class="tabs">
    ${b.mode === 'ranked' ? `<select id="vs" aria-label="Build contra um adversário"><option value="">Contra qualquer adversário</option>${enemies.length ? `<optgroup label="Time inimigo">${enemies.map(i => `<option value="${i}" ${pick.vs === i ? 'selected' : ''}>Contra ${esc((champ(i) || {}).name)}</option>`).join('')}</optgroup>` : ''}<optgroup label="Todos">${others.filter(y => !enemies.includes(y.id)).map(y => `<option value="${y.id}" ${pick.vs === y.id ? 'selected' : ''}>Contra ${esc(y.name)}</option>`).join('')}</optgroup></select>` : ''}
    <button class="plain" data-save>Guardar como minha</button>${base.mine ? '<button class="plain" data-drop>Voltar para a padrão</button>' : ''}</div>` : ''}
  ${pick.vs && !pick.vsBuild ? `<p class="${pick.vsError ? 'warn' : 'dim'}">${pick.vsError ? esc(pick.vsError) + ' Abaixo está a build geral.' : 'Buscando a build desse confronto…'}</p>` : ''}
  <div class="cols">
  <section class="wide"><h2>Runas</h2><div class="tabs">${b.runes.map((y, i) => `<button class="plain ${i === pick.rune ? 'on' : ''}" data-rune="${i}">Opção ${i + 1}${y.play ? ` · ${pc(y.win)}` : ''}</button>`).join('')}</div>
    ${r ? `<div class="row">${r.perks.map((p, i) => SHARD[p] ? `<span class="shard">${SHARD[p]}</span>` : img(C.runes[p], i === 0 ? 'round key' : 'round', 'r:' + p)).join('')}</div>` : '<p class="dim">Sem runas para este modo.</p>'}
    ${b.spells.length ? `<div class="row"><span class="label">Feitiços</span>${b.spells.map(i => img(C.spells[i], 's')).join('')}</div>` : ''}</section>
  ${b.core.length ? `<section class="wide"><h2>Itens</h2><p class="dim">Toque num item ou numa runa para ver o que faz. A opção marcada é a que vai para o LoL e para o painel.</p>${items('Começo', b.starter)}
    ${b.core.map((e, i) => `<div class="row"><label class="label opt"><input type="radio" name="core" value="${i}" ${i === pick.core ? 'checked' : ''}>Opção ${i + 1}</label>${e.ids.map(y => item(y)).join('')}<span class="dim num">${e.play ? `${pc(e.win)} em ${e.play.toLocaleString('pt-BR')} partidas` : ''}</span></div>`).join('')}
    ${items('Botas', b.boots)}${b.last.length ? `<div class="row"><span class="label">Final de jogo</span>${[...new Set(b.last.flatMap(y => y.ids))].map(i => item(i)).join('')}</div>` : ''}</section>` : ''}
  ${x && x.items.length && b.mode !== 'urf' ? `<section><h2>Itens por situação</h2><p class="dim">Opções que combinam com o campeão. Não são estatística.</p>${x.items.map(l => `<div class="row"><span class="label">${l.label}</span>${l.ids.map(i => item(i, 's')).join('')}</div>`).join('')}</section>` : ''}
  ${x ? `<section><h2>Plano de jogo</h2><ol class="plan">${x.plan.lines.map((l, i) => `<li><b>${['Começo', 'Meio', 'Fim'][i]}</b>${esc(l)}</li>`).join('')}</ol>${x.plan.power ? `<p class="good">${x.plan.power}</p>` : ''}</section>` : ''}
  ${b.skills.length ? `<section class="wide"><h2>Habilidades</h2><p class="dim">Prioridade: ${esc(b.skillMax.join(' > '))}</p><div class="skills"><b></b>${levels.map(i => `<small class="dim">${i + 1}</small>`).join('')}${['Q', 'W', 'E', 'R'].map(k => `<b>${k}</b>` + levels.map(i => `<span class="${(b.skills[i] || '')[0] === k ? 'on' : ''}">${(b.skills[i] || '')[0] === k ? k : ''}</span>`).join('')).join('')}</div></section>` : ''}
  ${b.mode === 'ranked' && b.position && b.core.length ? `<section class="wide"><h2>O que mudou no patch</h2>${compareView(b)}</section>` : ''}
  ${facing.length ? `<section class="wide"><h2>Contra o time inimigo</h2>${vs(facing)}</section>` : ''}
  ${hard.length ? `<section><h2>Mais difíceis</h2>${vs(hard)}</section>` : ''}${easy.length ? `<section><h2>Mais fáceis</h2>${vs(easy)}</section>` : ''}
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
    if (a.picks.favs.length) out.push(`<section><h2>Seus favoritos nesta rota</h2>${list(a.picks.favs, p => face(p.id, pc(p.vs ?? p.win), winClass(p.vs ?? p.win)))}</section>`)
    out.push(`<section class="${a.picks.favs.length ? '' : 'wide'}"><h2>${lane ? `Boas opções contra ${esc(lane.name)}` : 'Boas opções para a rota'}</h2>${list(a.picks.best, p => face(p.id, pc(p.vs ?? p.win), winClass(p.vs ?? p.win)))}${lane ? '<p class="dim">Adversário da rota estimado pela posição mais comum.</p>' : ''}</section>`)
    if (a.synergy && a.synergy.list.length) out.push(`<section><h2>Combinam com ${esc((champ(a.synergy.ally) || {}).name)}</h2>${list(a.synergy.list, p => face(p.id, pc(p.win), winClass(p.win)))}</section>`)
    if (a.bans && a.bans.length) out.push(`<section><h2>Opções de banimento</h2>${list(a.bans, p => face(p.id, `atrapalha ${esc((champ(p.against) || {}).name)}`, 'dim'))}</section>`)
  }
  if (a.balance) out.push(`<section class="wide slim"><b>Seu time:</b> ${a.balance.physical} de dano físico, ${a.balance.magic} de dano mágico. ${a.balance.tips.map(esc).join(' ')}</section>`)
  return out.length ? `<div class="cols advice">${out.join('')}</div>` : ''
}
