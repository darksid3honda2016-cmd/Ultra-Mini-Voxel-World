// Desktop wrapper for the PC copy: one window, the game page from disk, no menu bar.
const { app, BrowserWindow, ipcMain, shell, protocol, net } = require('electron');
const { pathToFileURL } = require('url');
// The game is served from app://game/ so it can read its own texture packs and models (file:// pages can't fetch).
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
const path = require('path');
const fs = require('fs');
// Structures folder next to the game: .json files only, read as text (never run), 2 MB each, 200 files at most.
const structDir = () => path.join(app.isPackaged ? path.dirname(process.execPath) : __dirname, 'structures');
function ensureStructDir() {
  const d = structDir();
  try { fs.mkdirSync(d, { recursive: true }); const r = path.join(d, 'README.txt'); if (!fs.existsSync(r)) fs.writeFileSync(r, 'Put structure .json files here, then press L in the game. See the Structures guide (structures/README.md in the game files) for the format, a Python example and an AI prompt. The game reads these files as data and never runs scripts.\r\n'); } catch (e) { }
  return d;
}
ipcMain.handle('structs:list', () => {
  const d = ensureStructDir(), out = [];
  for (const f of fs.readdirSync(d).filter(f => /\.json$/i.test(f)).slice(0, 200)) {
    try { const p = path.join(d, f), st = fs.statSync(p); if (st.isFile() && st.size <= 2e6) out.push({ name: f.replace(/\.json$/i, ''), text: fs.readFileSync(p, 'utf8') }); } catch (e) { }
  }
  return out;
});
ipcMain.handle('structs:open', () => shell.openPath(ensureStructDir()));
app.commandLine.appendSwitch('ignore-gpu-blocklist');
// ---------- launch options (read before the GPU starts) ----------
const launchFile = () => path.join(app.getPath('userData'), 'launch.json');
const readLaunch = () => { try { return JSON.parse(fs.readFileSync(launchFile(), 'utf8')) || {}; } catch (e) { return {}; } };
if (readLaunch().vsync === false) { app.commandLine.appendSwitch('disable-frame-rate-limit'); app.commandLine.appendSwitch('disable-gpu-vsync'); }
ipcMain.on('sys:getLaunch', e => { e.returnValue = readLaunch(); });
ipcMain.on('sys:setLaunch', (e, o) => { try { const v = Object.assign(readLaunch(), { vsync: o.vsync !== false }); fs.writeFileSync(launchFile(), JSON.stringify(v)); e.returnValue = true; } catch (er) { e.returnValue = false; } });

// ---------- world saves: Saves/<id>.json, backups <id>.bak1 (newest) ... bakN, written via a temp file so a crash can't leave half a save ----------
const saveDir = () => { const d = path.join(app.getPath('userData'), 'Saves'); fs.mkdirSync(d, { recursive: true }); return d; };
const okId = id => /^[\w-]{1,64}$/.test(id);
const sp = (id, ext) => path.join(saveDir(), id + ext);
function writeAtomic(f, text) { const t = f + '.tmp'; const fd = fs.openSync(t, 'w'); try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } fs.renameSync(t, f); }
const BAK_EVERY = 10 * 60 * 1000;
ipcMain.on('save:write', (e, id, text, force, keep) => {
  try {
    if (!okId(id) || typeof text !== 'string') throw new Error('bad save id');
    const f = sp(id, '.json'); keep = Math.max(1, Math.min(10, keep | 0 || 5));
    if (fs.existsSync(f)) { // roll the current save into the backups: always on a manual save or quit, otherwise every 10 minutes
      const b1 = sp(id, '.bak1'), age = fs.existsSync(b1) ? Date.now() - fs.statSync(b1).mtimeMs : Infinity;
      if (force || age > BAK_EVERY) { for (let i = keep; i > 1; i--) { const a = sp(id, '.bak' + (i - 1)); if (fs.existsSync(a)) fs.renameSync(a, sp(id, '.bak' + i)); } fs.copyFileSync(f, b1); const now = new Date(); fs.utimesSync(b1, now, now); }
    }
    writeAtomic(f, text);
    if (fs.statSync(f).size !== Buffer.byteLength(text)) throw new Error('the save on disk is the wrong size');
    e.returnValue = { ok: true };
  } catch (er) { e.returnValue = { ok: false, err: String(er && er.message || er) }; }
});
ipcMain.on('save:read', (e, id) => { try { e.returnValue = okId(id) && fs.existsSync(sp(id, '.json')) ? fs.readFileSync(sp(id, '.json'), 'utf8') : null; } catch (er) { e.returnValue = null; } });
ipcMain.on('save:list', e => { try { e.returnValue = fs.readdirSync(saveDir()).filter(f => /^[\w-]{1,64}\.json$/.test(f)).map(f => { const st = fs.statSync(path.join(saveDir(), f)); return { id: f.slice(0, -5), size: st.size, mtime: st.mtimeMs }; }); } catch (er) { e.returnValue = []; } });
ipcMain.on('save:backups', (e, id) => { const out = []; try { if (okId(id)) for (let i = 1; i <= 10; i++) { const f = sp(id, '.bak' + i); if (fs.existsSync(f)) { const st = fs.statSync(f); out.push({ n: i, size: st.size, mtime: st.mtimeMs }); } } } catch (er) { } e.returnValue = out; });
ipcMain.on('save:readBak', (e, id, n) => { try { e.returnValue = okId(id) && n >= 1 && n <= 10 ? fs.readFileSync(sp(id, '.bak' + (n | 0)), 'utf8') : null; } catch (er) { e.returnValue = null; } });
// deleting a world moves its files to Saves/Deleted, so a mistake can still be undone by hand
ipcMain.on('save:del', (e, id) => { try { if (!okId(id)) throw 0; const dd = path.join(saveDir(), 'Deleted'); fs.mkdirSync(dd, { recursive: true });
  for (const f of fs.readdirSync(saveDir())) if (f === id + '.json' || f.startsWith(id + '.bak')) fs.renameSync(path.join(saveDir(), f), path.join(dd, Date.now() + '-' + f)); e.returnValue = true; } catch (er) { e.returnValue = false; } });
ipcMain.handle('save:open', () => shell.openPath(saveDir()));
ipcMain.on('save:folder', e => { try { e.returnValue = saveDir(); } catch (er) { e.returnValue = ''; } });
app.whenReady().then(() => {
  const root = path.join(__dirname, 'game');
  protocol.handle('app', req => { const u = new URL(req.url), f = path.normalize(path.join(root, decodeURIComponent(u.pathname)));
    if (u.host !== 'game' || !f.startsWith(root + path.sep)) return new Response('not found', { status: 404 });
    return net.fetch(pathToFileURL(f).toString()); });
  const win = new BrowserWindow({ width: 1600, height: 900, backgroundColor: '#000000', autoHideMenuBar: true, title: 'Ultra Mini Voxel World',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, preload: path.join(__dirname, 'preload.js') } });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL('app://game/index.html');
});
app.on('window-all-closed', () => app.quit());
