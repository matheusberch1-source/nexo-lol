// Baixa, confere e escolhe versões do app. Uma versão é um único arquivo JSON com os textos do programa.
const fs = require('node:fs'), path = require('node:path')

const SHELL = 1 // aumenta quando a atualização exigir instalar de novo
const isVersion = v => /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v)
const newer = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}
const read = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return {} } }
const stateFile = dir => path.join(dir, 'estado.json')
const write = (dir, s) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(stateFile(dir), JSON.stringify(s)) }

function validate(b) {
  if (!b || !isVersion(b.version) || !Number.isInteger(b.shell) || !b.files || typeof b.files !== 'object') throw new Error('Atualização inválida.')
  for (const [f, t] of Object.entries(b.files)) {
    if (typeof t !== 'string' || !/^(package\.json|src\/([a-z]+\/)?[a-z]+\.(js|css|html))$/.test(f)) throw new Error('Atualização inválida.')
  }
  if (!b.files['src/main/main.js'] || !b.files['src/ui/index.html']) throw new Error('Atualização incompleta.')
  return b
}

async function check(url, current) {
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw new Error('Não consegui procurar atualizações agora.')
  const b = validate(await r.json())
  return newer(b.version, current) ? b : null
}

function install(dir, b) {
  validate(b)
  if (b.shell > SHELL) throw new Error('Esta versão precisa ser instalada de novo pelo instalador.')
  const tmp = path.join(dir, `.${b.version}`), dest = path.join(dir, b.version)
  fs.rmSync(tmp, { recursive: true, force: true })
  for (const [f, t] of Object.entries(b.files)) {
    const p = path.join(tmp, f)
    fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t)
  }
  fs.rmSync(dest, { recursive: true, force: true })
  fs.renameSync(tmp, dest)
  write(dir, { active: b.version })
}

function choose(dir, builtin) {
  const s = read(stateFile(dir)), v = s.active
  if (!v || !isVersion(v) || !newer(v, builtin) || !fs.existsSync(path.join(dir, v, 'src/main/main.js'))) return { version: builtin }
  if (s.trying) { reject(dir, v); return { version: builtin } }
  write(dir, { active: v, trying: !s.confirmed, confirmed: !!s.confirmed })
  return { version: v, root: path.join(dir, v) }
}
const confirm = dir => { const s = read(stateFile(dir)); if (s.active) write(dir, { active: s.active, confirmed: true }) }
const reject = (dir, v) => write(dir, { rejected: v })
const rejected = dir => read(stateFile(dir)).rejected || null

module.exports = { SHELL, newer, validate, check, install, choose, confirm, reject, rejected }
