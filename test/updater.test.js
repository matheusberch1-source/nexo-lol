const test = require('node:test'), assert = require('node:assert/strict')
const fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const U = require('../src/updater')
const bundle = (version, extra = {}) => ({ version, shell: 1, files: { 'src/main/main.js': '1', 'src/ui/index.html': '2', ...extra } })
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-up-'))

test('compara versões por número', () => { assert.ok(U.newer('1.10.0', '1.9.9')); assert.ok(!U.newer('1.1.0', '1.1.0')) })
test('recusa caminho fora da pasta e arquivo estranho', () => {
  for (const f of ['../x.js', 'src/../../x.js', '/etc/x.js', 'src/a.exe', 'C:\\x.js']) assert.throws(() => U.validate(bundle('1.2.0', { [f]: '' })), f)
  assert.throws(() => U.validate(bundle('../9')))
})
test('versão nova que não confirma abertura é descartada', () => {
  const d = temp(); U.install(d, bundle('1.2.0'))
  assert.equal(U.choose(d, '1.1.0').version, '1.2.0')
  assert.equal(U.choose(d, '1.1.0').version, '1.1.0')
  assert.equal(U.rejected(d), '1.2.0')
})
test('versão confirmada continua; instalador mais novo ganha', () => {
  const d = temp(); U.install(d, bundle('1.2.0')); U.choose(d, '1.1.0'); U.confirm(d)
  assert.equal(U.choose(d, '1.1.0').version, '1.2.0'); assert.equal(U.choose(d, '1.1.0').version, '1.2.0')
  assert.equal(U.choose(d, '1.3.0').version, '1.3.0')
})
test('recusa versão que exige novo instalador', () => assert.throws(() => U.install(temp(), { ...bundle('1.2.0'), shell: 99 })))
