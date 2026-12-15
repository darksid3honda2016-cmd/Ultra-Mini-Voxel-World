// Gives the game page read-only access to the structures folder next to the game. Nothing here runs code from those files.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('umvStructs', {
  list: () => ipcRenderer.invoke('structs:list'),
  openFolder: () => ipcRenderer.invoke('structs:open')
});
// World saves live as files in the user's app data folder (Saves), with rolling backups. Plain text in and out only.
const S = (ch, ...a) => ipcRenderer.sendSync(ch, ...a);
contextBridge.exposeInMainWorld('umvSave', {
  write: (id, text, force, keep) => S('save:write', String(id), String(text), !!force, +keep || 5),
  read: id => S('save:read', String(id)),
  list: () => S('save:list'),
  backups: id => S('save:backups', String(id)),
  readBak: (id, n) => S('save:readBak', String(id), +n),
  del: id => S('save:del', String(id)),
  openFolder: () => ipcRenderer.invoke('save:open'),
  folder: () => S('save:folder')
});
// Options that only take effect when the game starts (vsync)
contextBridge.exposeInMainWorld('umvSys', {
  getLaunch: () => S('sys:getLaunch'),
  setLaunch: o => S('sys:setLaunch', JSON.parse(JSON.stringify(o || {})))
});
