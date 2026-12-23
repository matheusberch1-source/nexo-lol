// Ponto de entrada. Abre a versão baixada mais nova; se ela falhar ao abrir, volta para a instalada.
const { app } = require('electron')
const fs = require('node:fs'), path = require('node:path')
const U = require('./updater')

if (process.env.NEXO_DATA) app.setPath('userData', process.env.NEXO_DATA)
if (!app.requestSingleInstanceLock()) app.exit(0)
else {
  const builtin = require('../package.json').version
  const dir = path.join(app.getPath('userData'), 'versoes')
  const pick = U.choose(dir, builtin)
  global.nexo = { version: pick.version, dir, builtin, ready: () => U.confirm(dir) }
  const fallback = e => {
    console.error(e)
    U.reject(dir, pick.version)
    app.relaunch(); app.exit(1)
  }
  if (!pick.root) require('./main/main.js')
  else {
    process.once('uncaughtException', fallback)
    global.nexo.ready = () => { process.removeListener('uncaughtException', fallback); U.confirm(dir) }
    require(path.join(pick.root, 'src/main/main.js'))
  }
}
