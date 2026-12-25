// Guarda o app e as imagens para abrir sem internet. O número muda a cada publicação.
const V = 'nexo-8d236039f7', PIC = 'nexo-imagens', DATA = 'nexo-dados2', READY = 'nexo-pronto', PACK = 'nexo-pacote', SHELL = ["./", "../js/leitor.js", "../js/guarda.js", "manifest.webmanifest", "../img/icone.svg", "icone-192.png", "../css/app-tudo.css", "../js/app-tudo.js", "../css/barlow-400.woff2", "../css/barlow-500.woff2", "../css/barlow-600.woff2", "../css/barlow-condensed-600.woff2", "../css/barlow-condensed-700.woff2"]
const PICS = ['ddragon.leagueoflegends.com', 'assets-bucket.deadlock-api.com', 'raw.communitydragon.org'], NUMS = ['lol-api-champion.op.gg', 'api.deadlock-api.com']
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())))
addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => ![V, PIC, DATA, READY, PACK].includes(k)).map(k => caches.delete(k)))).then(() => clients.claim())))
// Limpar a lista custa caro: só de vez em quando.
const count = {}
async function trim(name, max) { if ((count[name] = (count[name] || 0) + 1) % 40) return; const c = await caches.open(name), k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - max))) await c.delete(x) }
const slow = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('demorou')), ms))])
// Os arquivos do app saem do aparelho, sem esperar a internet. A versão nova chega por este arquivo.
async function fromApp(req) {
  const c = await caches.open(V), had = await c.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true }); return had || fetch(req)
}
async function fromNet(req) {
  const c = await caches.open(V), net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()).catch(() => {}); return r })
  try { return await slow(net, 4000) } catch { return (await c.match(req, { ignoreSearch: true })) || net }
}
// Números: mostra os guardados na hora e busca os novos por trás. Com mais de um dia, tenta a internet primeiro.
// O endereço muda todo dia por causa da data; aqui ela vira "há quantos dias", para o número guardado continuar valendo.
const sameDay = u => u.replace(/(_unix_timestamp=)(\d+)/g, (m, k, t) => k + 'd' + Math.round(Date.now() / 864e5 - t / 86400))
async function fromData(e) {
  const q = e.request, key = sameDay(q.url), c = await caches.open(DATA), had = await c.match(key), age = had ? Date.now() - Number(had.headers.get('x-t')) : Infinity, force = q.cache === 'no-store' || q.cache === 'reload'
  if (had && !force && age < 6e5) return had
  const net = fetch(q).then(async r => { if (!r.ok) return r; const b = await r.blob(), h = { 'Content-Type': 'application/json', 'x-t': String(Date.now()) }; await c.put(key, new Response(b, { headers: h })).then(() => trim(DATA, 80)).catch(() => {}); return new Response(b, { headers: h }) })
  if (had && !force && age < 864e5) { e.waitUntil(net.catch(() => {})); return had }
  try { return await slow(net, had ? 4000 : 25000) } catch (x) { if (had) return had; throw x }
}
// O pacote guardado por js/pacote.js. O que faltar vem da rede (ou de dentro do app Android).
async function fromPack(req) { return (await (await caches.open(PACK)).match(req.url)) || fetch(req) }
async function fromShelf(req) {
  const p = await (await caches.open(PACK)).match(req.url); if (p) return p
  const c = await caches.open(PIC), had = await c.match(req.url); if (had) return had
  const r = await fetch(req.url, { mode: 'cors', credentials: 'omit' }); if (r.ok) c.put(req.url, r.clone()).then(() => trim(PIC, 700)).catch(() => {}); return r
}
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return
  // Conferência de internet: sempre vai à rede.
  if (u.search === '?sonda') return
  // A conta nunca passa por aqui: vai direto ao servidor.
  if (u.origin === location.origin) return e.respondWith(u.pathname.includes('/img/') ? fromShelf(q) : u.pathname.includes('/dados/') && q.cache !== 'no-store' ? fromPack(q) : q.cache === 'no-store' ? fromNet(q) : fromApp(q))
  if (PICS.includes(u.hostname) && !u.pathname.endsWith('.json')) return e.respondWith(fromShelf(q))
  if (NUMS.includes(u.hostname) && !u.pathname.includes('/players/') && !u.pathname.includes('/matches/') || u.pathname.endsWith('.json') && PICS.includes(u.hostname)) return e.respondWith(fromData(e))
})
