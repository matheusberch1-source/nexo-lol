// Guarda o app e as imagens para abrir sem internet. O número muda a cada publicação.
const V = 'nexo-5bf1d8c1c1', PIC = 'nexo-imagens', DATA = 'nexo-dados', SHELL = ["./", "../js/leitor.js", "manifest.webmanifest", "../img/icone.svg", "icone-192.png", "../css/fontes.css", "../css/site.css", "../css/deadlock.css", "../css/movel.css", "../js/icones.js", "../js/dados.js", "../js/patch.js", "../js/telas.js", "../js/nucleo.js", "../js/guia.js", "../js/vistas.js", "../js/site.js", "../js/deadlock.js", "../js/cartao.js", "../js/teste.js", "../js/nuvem.js", "../js/movel.js", "../js/inicio.js", "../css/barlow-400.woff2", "../css/barlow-500.woff2", "../css/barlow-600.woff2", "../css/barlow-condensed-600.woff2", "../css/barlow-condensed-700.woff2"]
const PICS = ['ddragon.leagueoflegends.com', 'assets-bucket.deadlock-api.com', 'raw.communitydragon.org'], NUMS = ['lol-api-champion.op.gg', 'api.deadlock-api.com']
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting())))
addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => ![V, PIC, DATA].includes(k)).map(k => caches.delete(k)))).then(() => clients.claim())))
async function trim(name, max) { const c = await caches.open(name), k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - max))) await c.delete(x) }
const slow = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('demorou')), ms))])
async function fromNet(req, name, ms, max) {
  const c = await caches.open(name), net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()).then(() => max && trim(name, max)).catch(() => {}); return r })
  try { return await slow(net, ms) } catch { return (await c.match(req, { ignoreSearch: name === V })) || net }
}
async function fromShelf(req, name, max) {
  const c = await caches.open(name), had = await c.match(req.url); if (had) return had
  const r = await fetch(req.url, { mode: 'cors', credentials: 'omit' }); if (r.ok) c.put(req.url, r.clone()).then(() => trim(name, max)).catch(() => {}); return r
}
addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET') return
  // Conferência de internet: sempre vai à rede.
  if (u.search === '?sonda') return
  // A conta nunca passa por aqui: vai direto ao servidor.
  if (u.origin === location.origin) return e.respondWith(fromNet(q, V, 4000))
  if (PICS.includes(u.hostname) && !u.pathname.endsWith('.json')) return e.respondWith(fromShelf(q, PIC, 500))
  if (NUMS.includes(u.hostname) && !u.pathname.includes('/players/') && !u.pathname.includes('/matches/') || u.pathname.endsWith('.json') && PICS.includes(u.hostname)) return e.respondWith(fromNet(q, DATA, 12000, 60))
})
