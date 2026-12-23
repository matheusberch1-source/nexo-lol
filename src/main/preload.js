const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('nexo', {
  call: (name, arg) => ipcRenderer.invoke('call', name, arg),
  onState: cb => ipcRenderer.on('state', (_e, s) => cb(s))
})
