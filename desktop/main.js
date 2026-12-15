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
