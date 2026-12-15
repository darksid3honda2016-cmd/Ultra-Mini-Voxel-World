// Gives the game page read-only access to the structures folder next to the game. Nothing here runs code from those files.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('umvStructs', {
  list: () => ipcRenderer.invoke('structs:list'),
  openFolder: () => ipcRenderer.invoke('structs:open')
});
