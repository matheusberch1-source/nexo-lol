// Prepara uma versão: node tools/release.js "O que mudou" "Outra mudança"
const fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const { execFileSync } = require('node:child_process')
const U = require('../src/updater')
process.chdir(path.join(__dirname, '..'))
const { version } = require('../package.json')
const notes = process.argv.slice(2)
if (!notes.length) { console.error('Diga o que mudou.'); process.exit(1) }
const files = {}
for (const f of ['package.json', ...fs.readdirSync('src', { recursive: true }).map(f => 'src/' + f.split(path.sep).join('/')).filter(f => fs.statSync(f).isFile()).sort()]) files[f] = fs.readFileSync(f, 'utf8')
fs.writeFileSync('update/nexo.json', JSON.stringify(U.validate({ version, shell: U.SHELL, notes, files }), null, 1) + '\n')

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-zip-')), root = path.join(tmp, 'Nexo')
fs.cpSync('src', path.join(root, 'app/src'), { recursive: true })
for (const f of ['package.json', 'LICENSE', 'NOTICE.md']) fs.copyFileSync(f, path.join(root, 'app', f))
fs.copyFileSync('build/nexo.ico', path.join(root, 'app/nexo.ico'))
for (const f of fs.readdirSync('installer')) fs.copyFileSync(path.join('installer', f), path.join(root, f))
fs.rmSync('Nexo-instalador.zip', { force: true })
execFileSync('zip', ['-qrX', path.resolve('Nexo-instalador.zip'), 'Nexo'], { cwd: tmp })
fs.rmSync(tmp, { recursive: true })
console.log(`Versão ${version} pronta.`)
