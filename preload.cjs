const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('workbenchPet', {
  configure: value => ipcRenderer.send('pet:configure',value),
  task: value => ipcRenderer.send('pet:task',value),
  act: value => ipcRenderer.send('pet:act',value),
  listen: handler => ipcRenderer.on('pet:state',(_event,state)=>handler(state)),
  changed: handler => ipcRenderer.on('pet:enabled',(_event,enabled)=>handler(enabled))
});
