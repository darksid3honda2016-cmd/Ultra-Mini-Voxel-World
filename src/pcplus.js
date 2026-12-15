// ===== PC: saves you can trust, the settings players expect, captions =====
// Saves: in the Windows app every world is a file in the app data Saves folder, written through a temp file, with
// rolling backups (5 on disk, 2 in a browser). A damaged save falls back to its newest good backup. Autosave runs on
// a timer you choose, on pause, when the window loses focus and when the game closes. Worlds can be copied and
// restored from any backup in the Worlds menu.
// Settings: a full settings screen (video, audio, controls, controller, accessibility, saving), all usable with a controller.
const DISK = typeof window !== 'undefined' && window.umvSave && typeof window.umvSave.write === 'function' ? window.umvSave : null;
const SYS = typeof window !== 'undefined' && window.umvSys ? window.umvSys : null;
const SVX = { keep: DISK ? 5 : 2, every: 6e5, force: false, last: 0, failT: 0 };
const svKey = id => 'umv_w_' + id;
const svOk = t => { if (!t) return false; try { const o = JSON.parse(t); return !!(o && o.player && o.id); } catch (e) { return false; } };
function svWrite(id, text) {
  const force = SVX.force; SVX.force = false;
  if (DISK) { const r = DISK.write(id, text, force, SVX.keep); if (r && !r.ok) console.warn('save failed: ' + r.err); return !!(r && r.ok); }
  const k = svKey(id), now = Date.now(), ls = localStorage, drop = () => { for (let i = 1; i <= SVX.keep; i++) ls.removeItem(k + '~b' + i); };
  try { const prev = ls.getItem(k), last = +(ls.getItem(k + '~t') || 0);
    if (prev && (force || now - last > SVX.every)) { for (let i = SVX.keep; i > 1; i--) { const v = ls.getItem(k + '~b' + (i - 1)); if (v) ls.setItem(k + '~b' + i, v); } ls.setItem(k + '~b1', prev); ls.setItem(k + '~t', String(now)); }
  } catch (e) { drop(); } // browser storage full: the backups make room for the save itself
  try { ls.setItem(k, text); return true; } catch (e) { drop(); try { ls.setItem(k, text); return true; } catch (e2) { return false; } }
}
const svRead = id => DISK ? DISK.read(id) : localStorage.getItem(svKey(id));
function svBackups(id) {
  if (DISK) return DISK.backups(id).map(b => ({ n: b.n, at: b.mtime, size: b.size }));
  const out = []; for (let i = 1; i <= SVX.keep; i++) { const t = localStorage.getItem(svKey(id) + '~b' + i); if (t) { let at = 0; try { at = JSON.parse(t).savedAt || 0; } catch (e) { } out.push({ n: i, at, size: t.length }); } }
  return out;
}
const svReadBak = (id, n) => DISK ? DISK.readBak(id, n) : localStorage.getItem(svKey(id) + '~b' + n);
function svDel(id) { if (DISK) return DISK.del(id); const k = svKey(id); for (const s of ['', '~t', ...Array.from({ length: SVX.keep }, (_, i) => '~b' + (i + 1))]) localStorage.removeItem(k + s); }
// the newest save that reads back as a whole world; tells you when it had to use a backup
function svLoadText(id) {
  const t = svRead(id); if (svOk(t)) return t;
  for (const b of svBackups(id)) { const bt = svReadBak(id, b.n); if (svOk(bt)) { setTimeout(() => toast('The latest save was damaged, so this world loaded from its backup from ' + svAgo(b.at)), 1500); return bt; } }
  return t;
}
const svAgo = t => { if (!t) return 'earlier'; const s = (Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' minutes ago' : s < 129600 ? Math.round(s / 3600) + ' hours ago' : new Date(t).toLocaleString(); };
function svHook() {
  const g = LS.get, s = LS.set, d = LS.del;
  LS.get = k => k.startsWith('umv_w_') ? svLoadText(k.slice(6)) : g(k);
  LS.set = (k, v) => k.startsWith('umv_w_') ? svWrite(k.slice(6), v) : s(k, v);
  LS.del = k => k.startsWith('umv_w_') ? svDel(k.slice(6)) : d(k);
  if (!DISK) return;
  // first run of the app: move worlds saved in the page's own storage into files; rebuild the list from the files if it was lost
  const idx = worldIndex(); let changed = false;
  for (const x of idx) { const lt = localStorage.getItem(svKey(x.id)); if (lt && !DISK.read(x.id)) { if (DISK.write(x.id, lt, true, SVX.keep).ok && DISK.read(x.id) === lt) localStorage.removeItem(svKey(x.id)); } }
  const have = new Set(idx.map(x => x.id));
  for (const f of DISK.list()) if (!have.has(f.id)) { try { const o = JSON.parse(DISK.read(f.id)); idx.push({ id: o.id || f.id, name: o.name || 'World', mode: o.mode || 'survival', day: o.day || 1, played: f.mtime, dead: false, map: '', seed: o.seedText || '' }); changed = true; } catch (e) { } }
  if (changed) setIndex(idx);
}
function svMetaFrom(o, id) { return { id, name: o.name, mode: o.mode, day: o.day || 1, played: Date.now(), dead: false, map: o.mapId && ADV_MAPS[o.mapId] ? ADV_MAPS[o.mapId].name : '', seed: o.mapId ? '' : o.seedText || '' }; }
function svRestore(id, n) {
  const t = svReadBak(id, n); if (!svOk(t)) { toast('That backup could not be read'); return false; }
  SVX.force = true; if (!svWrite(id, t)) { toast('Could not restore: the save could not be written'); return false; }
  const o = JSON.parse(t), idx = worldIndex(), i = idx.findIndex(x => x.id === id); if (i >= 0) Object.assign(idx[i], { day: o.day || 1, played: Date.now() }); setIndex(idx);
  toast('Restored. The save it replaced is now the newest backup'); return true;
}
function svCopy(id) {
  const t = svLoadText(id); if (!svOk(t)) { toast('That world could not be read'); return; }
  const o = JSON.parse(t), nid = 'w' + Date.now().toString(36); o.id = nid; o.name = (o.name || 'World') + ' (copy)';
  if (!svWrite(nid, JSON.stringify(o))) { toast('Could not copy: not enough space'); return; }
  const idx = worldIndex(); idx.unshift(svMetaFrom(o, nid)); setIndex(idx); toast('Copied to a new slot: ' + o.name);
}
// a small "Saving" mark in the corner, and a warning if an autosave fails
function svMark(ok) {
  let m = $('svMark'); if (!m) { document.body.insertAdjacentHTML('beforeend', '<div id="svMark"></div>'); m = $('svMark'); }
  m.textContent = ok ? 'Saved' : 'Save failed'; m.className = ok ? 'on' : 'on bad'; clearTimeout(SVX.mt); SVX.mt = setTimeout(() => m.className = '', 1400);
}
const _svSave = saveGame;
saveGame = function (quiet) {
  if (!quiet) SVX.force = true;
  const ok = _svSave(quiet); if (!game.meta) return ok;
  if (ok) SVX.last = Date.now();
  if (quiet && game.state !== 'title') { svMark(ok); if (!ok && Date.now() - SVX.failT > 60000) { SVX.failT = Date.now(); toast(DISK ? 'Autosave failed: the disk may be full or the Saves folder blocked' : 'Autosave failed: browser storage is full'); } }
  return ok;
};
const _svTitle = toTitle; toTitle = function (save) { if (save) SVX.force = true; return _svTitle(save); };
const _svPause = pauseGame;
pauseGame = function () { const was = game.state; _svPause(); if (was === 'play' && game.state === 'pause') { if (settings.autosave !== 0 && Date.now() - SVX.last > 15000) saveGame(true); const pi = $('pauseInfo'); if (pi && SVX.last) pi.textContent += ' · saved ' + svAgo(SVX.last); } };
function svQuit() { const st = game.state; if (game.meta && (st === 'play' || st === 'ui' || st === 'pause' || st === 'spectate') && !(game.meta.dead && game.meta.hc === 'delete')) { SVX.force = true; saveGame(true); } }
addEventListener('beforeunload', svQuit); addEventListener('pagehide', svQuit);
addEventListener('blur', () => { if (game.meta && game.state === 'play' && settings.autosave !== 0 && Date.now() - SVX.last > 30000) saveGame(true); });

// worlds list: Backups and Copy on every world, and a way to open the Saves folder
const _svList = renderWorldList;
renderWorldList = function () {
  _svList(); $('wlH').classList.add('hide');
  for (const b of $('wlist').querySelectorAll('[data-del]')) b.insertAdjacentHTML('beforebegin', `<button class="btn sm" data-bak="${b.dataset.del}">Backups</button><button class="btn sm" data-copy="${b.dataset.del}">Copy</button>`);
  if (DISK && !$('bSaves')) $('bWorldsBack').insertAdjacentHTML('beforebegin', '<button class="btn" id="bSaves">Open Saves folder</button>');
};
function svBakList(id) {
  const x = worldIndex().find(w => w.id === id), l = svBackups(id); $('wlNone').classList.add('hide');
  $('wlH').classList.remove('hide'); $('wlH').textContent = 'Backups of ' + (x ? x.name : 'this world');
  $('wlist').innerHTML = (l.length ? l.map(b => `<div class="world"><div class="n"><b>Backup ${b.n}</b><small>Saved ${esc(svAgo(b.at))} · ${(b.size / 1024 / 1024).toFixed(1)} MB</small></div><button class="btn sm" data-rest="${id}" data-n="${b.n}">Restore</button></div>`).join('')
    : '<p class="note">No backups yet. A backup is kept each time you save from the pause menu or quit, and every 10 minutes while you play.</p>')
    + '<div class="row" style="margin-top:8px"><button class="btn sm" data-wl="1">Back to your worlds</button></div>';
}
function svWorldClicks(e) {
  const t = e.target.closest('[data-bak],[data-copy],[data-rest],[data-wl],#bSaves'); if (!t) return;
  e.stopPropagation();
  if (t.id === 'bSaves') { DISK.openFolder(); return; }
  if (t.dataset.bak) return svBakList(t.dataset.bak);
  if (t.dataset.copy) { svCopy(t.dataset.copy); return renderWorldList(); }
  if (t.dataset.wl) return renderWorldList();
  if (t.dataset.rest) { if (!t.dataset.sure) { t.dataset.sure = 1; t.textContent = 'Tap again to restore'; t.classList.add('pri'); return; } if (svRestore(t.dataset.rest, +t.dataset.n)) renderWorldList(); }
}

// ---------- audio: separate master, music, sound effect and ambience volumes ----------
const _pcAudio = audioInit;
audioInit = function () {
  const fresh = !AU.ctx; _pcAudio.apply(this, arguments); if (!fresh || !AU.ctx || AU.out) return;
  try {
    if (typeof hdBus === 'function') hdBus();
    const ctx = AU.ctx, out = AU.master, sfxB = ctx.createGain(), ambB = ctx.createGain(); sfxB.connect(out); ambB.connect(out);
    for (const k of ['wind', 'rain', 'water', 'gust', 'fire', 'surf', 'lavaL', 'stream', 'leaves']) if (AU[k] && AU[k].g) { AU[k].g.disconnect(); AU[k].g.connect(ambB); }
    AU.out = out; AU.sfxB = sfxB; AU.ambB = ambB; AU.bus = null;
    Object.defineProperty(AU, 'master', { configurable: true, get() { return AU.bus || sfxB; } });
    pcVolumes();
  } catch (e) { console.error(e); }
};
function pcVolumes() {
  if (!AU.out) return; const r = v => v == null ? 1 : +v;
  AU.out.gain.value = r(settings.vol); AU.sfxB.gain.value = r(settings.sfxVol); AU.ambB.gain.value = r(settings.ambVol); if (AU.mus) AU.mus.gain.value = settings.mus ?? .5; AU.musVol = settings.mus ?? .5;
}
// birdsong, insects, wind and weather made while ambience runs go to the ambience volume
const _pcAmb = ambience;
ambience = function (dt, s) { AU.bus = AU.ambB || null; try { return _pcAmb(dt, s); } finally { AU.bus = null; } };

// ---------- captions for important sounds ----------
const CAPS = { list: [] };
function capAdd(text, x, z) {
  if (!settings.caps || game.state === 'title') return;
  let box = $('caps'); if (!box) { document.body.insertAdjacentHTML('beforeend', '<div id="caps"></div>'); box = $('caps'); }
  box.classList.toggle('big', settings.capSize === 1);
  let side = 0; if (x !== undefined && typeof camera !== 'undefined' && P.pos) { const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz); if (d > 1.5) { const f = camera.getWorldDirection(new THREE.Vector3()), r = (dx * -f.z + dz * f.x) / d, fw = (dx * f.x + dz * f.z) / d; side = fw < -.5 && Math.abs(r) < .5 ? 2 : r > .35 ? 1 : r < -.35 ? -1 : 0; } }
  const lab = (side === -1 ? '◀ ' : '') + text + (side === 1 ? ' ▶' : side === 2 ? ' (behind)' : '');
  let c = CAPS.list.find(q => q.text === text); if (!c) { c = { text, el: document.createElement('div') }; CAPS.list.push(c); box.appendChild(c.el); }
  c.el.textContent = lab; c.t = performance.now();
  while (CAPS.list.length > 6) CAPS.list.shift().el.remove();
}
setInterval(() => { const now = performance.now(); CAPS.list = CAPS.list.filter(c => { if (now - c.t > 3000) { c.el.remove(); return false; } c.el.style.opacity = now - c.t > 2200 ? .45 : 1; return true; }); }, 250);
const MV_CAP = { alert: 'growls', atk: 'attacks', hurt: 'is hurt', death: 'dies', call: 'calls' };
const _pcMV = mobVoice;
mobVoice = function (e, kind) { try { if (settings.caps && e && e.pos && P.pos && e.pos.distanceTo(P.pos) < 32) { const d = MOBDEF[e.type] || {}; capAdd((d.name || e.type) + ' ' + (MV_CAP[kind] || 'makes a sound'), e.pos.x, e.pos.z); } } catch (er) { } return _pcMV(e, kind); };
const SFX_CAP = { boom: 'Explosion', splash: 'Splash', fire: 'Fire catches', hurt: 'You take damage', eat: 'Eating', win: 'Goal complete', craft: 'Crafted' };
const _pcSfx = sfx;
sfx = function (n, mat, blk) { if (settings.caps && SFX_CAP[n]) capAdd(SFX_CAP[n]); return _pcSfx(n, mat, blk); };
const _pcStrike = strike;
strike = function (w, cp) { const r = _pcStrike(w, cp); try { if (WX.bolt && WX.bolt.visible) capAdd('Thunder'); else capAdd('Distant thunder'); } catch (e) { } return r; };

// ---------- picture: brightness and colorblind filters ----------
const CB_M = { 1: '1 0 0 0 0 .479 .477 .044 0 0 .597 -.689 1.091 0 0 0 0 0 1 0', 2: '1.437 -.631 .195 0 0 0 1 0 0 0 -.184 .186 .998 0 0 0 0 0 1 0', 3: '.741 -.407 .666 0 0 .075 .585 .34 0 0 0 0 1 0 0 0 0 0 1 0' };
function pcPicture() {
  if (!$('cbDefs')) document.body.insertAdjacentHTML('beforeend', '<svg id="cbDefs" width="0" height="0" style="position:absolute">' + Object.entries(CB_M).map(([k, m]) => `<filter id="cb${k}"><feColorMatrix type="matrix" values="${m}"/></filter>`).join('') + '</svg>');
  const cb = settings.cb > 0 ? `url(#cb${settings.cb})` : '', br = settings.bright && Math.abs(settings.bright - 1) > .01 ? `brightness(${settings.bright})` : '';
  $('gl').style.filter = [cb, br].filter(Boolean).join(' '); const h = $('hud'); if (h) h.style.filter = cb;
}

// ---------- the settings screen ----------
const psSel = (id, opts) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;
const psRng = (id, a, b, s) => `<input id="${id}" type="range" min="${a}" max="${b}" step="${s}" style="padding:0">`;
const PS_TABS = [['vid', 'Video'], ['aud', 'Audio'], ['key', 'Keyboard'], ['pad', 'Controller'], ['acc', 'Accessibility'], ['sav', 'Saving']];
function psHTML(tab) {
  const L = (f, t) => `<label class="f" for="${f}">${t}</label>`;
  if (tab === 'vid') return L('psFov', 'Field of view') + psRng('psFov', 55, 110, 1) + L('psBright', 'Brightness') + psRng('psBright', .6, 1.6, .05)
    + L('psCap', 'Frame rate limit') + psSel('psCap', [[30, '30 fps'], [60, '60 fps'], [90, '90 fps'], [120, '120 fps'], [144, '144 fps'], [165, '165 fps'], [240, '240 fps'], [0, 'No limit']])
    + (SYS ? L('psVsync', 'VSync') + psSel('psVsync', [['1', 'On (smooth, no tearing)'], ['0', 'Off (lowest input delay)']]) + '<p class="note">VSync changes after you restart the game. With VSync on, the frame rate never goes above your screen\'s refresh rate.</p>' : '')
    + L('psFull', 'Display') + psSel('psFull', [['0', 'Window'], ['1', 'Full screen']]) + '<p class="note">F11 also switches full screen. View distance, grass and texture quality are on the main Settings and pause menus.</p>';
  if (tab === 'aud') return L('psVol', 'Master volume') + psRng('psVol', 0, 1, .05) + L('psMus', 'Music') + psRng('psMus', 0, 1, .05) + L('psSfx', 'Sound effects (blocks, tools, creatures, combat)') + psRng('psSfx', 0, 1, .05) + L('psAmb', 'Ambience (wind, rain, birds, water)') + psRng('psAmb', 0, 1, .05);
  if (tab === 'key') return L('psSens', 'Mouse look speed') + psRng('psSens', .3, 2.5, .05) + L('psInv', 'Invert look up and down') + psSel('psInv', [['0', 'Off'], ['1', 'On']])
    + '<p class="note">Pick an action, then press the key you want. Esc cancels. The mouse stays: left mines and attacks, right uses and places, middle picks a block, the wheel and 1 to 9 pick a slot. Esc and Tab keep their jobs.</p>'
    + KACT.map(([a, t]) => `<div class="world psk"><div class="n"><b>${t}</b></div><button class="btn sm" data-kb="${a}">${esc(kbName(KB.bind[a]))}</button></div>`).join('') + '<div class="row" style="margin-top:8px"><button class="btn sm" data-kreset="keys">Reset keys</button></div>';
  if (tab === 'pad') return L('psPadSens', 'Controller look speed') + psRng('psPadSens', .3, 2.5, .05) + L('psInv2', 'Invert look up and down') + psSel('psInv2', [['0', 'Off'], ['1', 'On']])
    + '<p class="note">Pick an action, then press the controller button you want (within 6 seconds). Sticks stay: left moves, right looks. In menus the buttons keep their usual jobs.</p>'
    + PACT.map(([a, t]) => `<div class="world psk"><div class="n"><b>${t}</b></div><button class="btn sm" data-pb="${a}">${PBTN[KB.pad[a]] || 'Button ' + KB.pad[a]}</button></div>`).join('') + '<div class="row" style="margin-top:8px"><button class="btn sm" data-kreset="pad">Reset controller</button></div>';
  if (tab === 'acc') return L('psCb', 'Colorblind mode') + psSel('psCb', [['0', 'Off'], ['1', 'Protanopia (red-weak)'], ['2', 'Deuteranopia (green-weak)'], ['3', 'Tritanopia (blue-weak)']])
    + '<p class="note">Shifts colors in the world and the HUD so reds, greens and blues stay easy to tell apart.</p>'
    + L('psCaps', 'Captions for sounds') + psSel('psCaps', [['0', 'Off'], ['1', 'On']]) + L('psCapSize', 'Caption size') + psSel('psCapSize', [['0', 'Normal'], ['1', 'Large']])
    + '<p class="note">Captions name creatures you can hear, explosions, thunder, fire and damage, with an arrow toward the sound.</p>';
  if (tab === 'sav') return L('psAuto', 'Autosave') + psSel('psAuto', [['0', 'Off (still saves when you pause or quit)'], ['1', 'Every minute'], ['2', 'Every 2 minutes'], ['5', 'Every 5 minutes'], ['10', 'Every 10 minutes']])
    + `<p class="note">${DISK ? 'Worlds are saved as files in your Saves folder. The last 5 saves of each world are kept as backups, one each time you save from the pause menu or quit, and one every 10 minutes while you play.' : 'Worlds are saved in this browser, with the last 2 saves kept as backups.'} In Your worlds, use Backups to bring a world back to an earlier save, or Copy to keep a second slot of a world.</p>`
    + (DISK ? '<div class="row"><button class="btn sm" data-sv="open">Open Saves folder</button></div>' : '') + (game.meta && game.state !== 'title' ? '<div class="row" style="margin-top:6px"><button class="btn sm" data-sv="now">Save now</button></div>' : '');
  return '';
}
const PS = { tab: 'vid', from: 'title' };
function psOpen(from) {
  PS.from = from; if (!$('pcset')) {
    document.body.insertAdjacentHTML('beforeend', `<div id="pcset" class="screen hide"><div class="tab" style="max-width:600px"><h2>Settings</h2><div class="row" id="psTabs" style="margin:8px 0">${PS_TABS.map(([k, t]) => `<button class="btn sm" data-pst="${k}">${t}</button>`).join('')}</div><div id="psBody" style="display:flex;flex-direction:column;align-items:stretch;max-height:58vh;overflow:auto;padding-right:4px"></div><div class="row" style="margin-top:12px"><button class="btn pri" id="bPsBack">Done</button></div></div></div>`);
    $('pcset').addEventListener('click', psClick); $('pcset').addEventListener('input', psInput); $('pcset').addEventListener('change', psInput);
    if (!MENUS.includes('pcset')) MENUS.push('pcset');
  }
  if (from === 'pause') { $('pause').classList.add('hide'); $('pcset').classList.remove('hide'); } else showMenu('pcset');
  psTab(PS.tab);
}
function psClose() { KB.capture = null; PS.wait = null; $('pcset').classList.add('hide'); if (PS.from === 'pause') { $('pause').classList.remove('hide'); syncOld(); } else showMenu('settings'); }
function psTab(t) {
  PS.tab = t; for (const b of $('psTabs').children) b.classList.toggle('pri', b.dataset.pst === t);
  $('psBody').innerHTML = psHTML(t);
  const v = { psFov: settings.fov || 72, psBright: settings.bright || 1, psCap: settings.fpsCap || 0, psVsync: SYS && SYS.getLaunch().vsync === false ? '0' : '1', psFull: document.fullscreenElement ? '1' : '0', psVol: settings.vol, psMus: settings.mus ?? .5, psSfx: settings.sfxVol ?? 1, psAmb: settings.ambVol ?? 1,
    psSens: settings.sens, psInv: String(settings.inv ? 1 : 0), psInv2: String(settings.inv ? 1 : 0), psPadSens: settings.padSens || 1, psCb: String(settings.cb || 0), psCaps: settings.caps ? '1' : '0', psCapSize: String(settings.capSize || 0), psAuto: String(settings.autosave ?? 2) };
  for (const k in v) if ($(k)) $(k).value = v[k];
}
// keep the older copies of these settings (main settings, pause menu, beta settings) in step
function syncOld() {
  const set = (id, v) => { const e = $(id); if (e) e.value = v; };
  set('tVol', settings.vol); set('sVol', settings.vol); set('sMus', settings.mus ?? .5); set('tSens', settings.sens);
  for (const p of ['t', 's']) { set(p + 'fov', settings.fov); set(p + 'inv', settings.inv ? 1 : 0); set(p + 'padSens', settings.padSens); set(p + 'Cap', settings.fpsCap || 0); }
}
function psInput(e) {
  const t = e.target, v = t.value; if (!t.id || !t.id.startsWith('ps')) return;
  switch (t.id) {
    case 'psFov': settings.fov = +v; if (typeof camera !== 'undefined' && camera) { camera.fov = +v; camera.updateProjectionMatrix(); } break;
    case 'psBright': settings.bright = +v; pcPicture(); break;
    case 'psCap': settings.fpsCap = +v; break;
    case 'psVsync': if (SYS) SYS.setLaunch({ vsync: v === '1' }); toast('VSync changes after you restart the game'); break;
    case 'psFull': if (e.type === 'change') { try { if (v === '1') document.documentElement.requestFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); } catch (er) { } } break;
    case 'psVol': settings.vol = +v; AU.vol = +v; pcVolumes(); break;
    case 'psMus': settings.mus = +v; pcVolumes(); break;
    case 'psSfx': settings.sfxVol = +v; pcVolumes(); break;
    case 'psAmb': settings.ambVol = +v; pcVolumes(); break;
    case 'psSens': settings.sens = +v; break;
    case 'psInv': case 'psInv2': settings.inv = +v; break;
    case 'psPadSens': settings.padSens = +v; break;
    case 'psCb': settings.cb = +v; pcPicture(); break;
    case 'psCaps': settings.caps = v === '1'; if (!settings.caps && $('caps')) $('caps').innerHTML = '', CAPS.list = []; break;
    case 'psCapSize': settings.capSize = +v; break;
    case 'psAuto': settings.autosave = +v; break;
    default: return;
  }
  saveSettings(); syncOld();
}
function psClick(e) {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'bPsBack') return psClose();
  if (t.dataset.pst) return psTab(t.dataset.pst);
  if (t.dataset.kreset) { kbReset(t.dataset.kreset); toast(t.dataset.kreset === 'pad' ? 'Controller buttons reset' : 'Keys reset'); return psTab(PS.tab); }
  if (t.dataset.sv === 'open') return DISK && DISK.openFolder();
  if (t.dataset.sv === 'now') { saveGame(false); return; }
  if (t.dataset.kb) { const a = t.dataset.kb; t.textContent = 'Press a key…'; t.classList.add('pri');
    setTimeout(() => { KB.capture = code => { if (code !== 'Escape') { if (/^Digit[1-9]$|^Tab$|^Numpad/.test(code)) toast('That key is kept for slots and menus'); else kbSet(KACT, KB.bind, a, code); } psTab('key'); }; }, 0); return; }
  if (t.dataset.pb) { const a = t.dataset.pb; t.textContent = 'Press a button…'; t.classList.add('pri'); psPadWait(a); }
}
// controller rebinding: watch the raw buttons for one that wasn't already held
function psPadWait(a) {
  if (!PAD_RAW) { toast('No controller found'); return psTab('pad'); }
  const held = new Set(), t0 = performance.now(); let first = true; PS.wait = a;
  const look = () => {
    if (PS.wait !== a) return; const g = [...PAD_RAW()].find(p => p && p.connected);
    if (g) { for (let i = 0; i < g.buttons.length; i++) { const p = g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .5);
      if (first) { if (p) held.add(i); continue; } if (!p) held.delete(i); else if (!held.has(i)) { PS.wait = null; kbSet(PACT, KB.pad, a, i); PAD.prev = []; return psTab('pad'); } } first = false; }
    if (performance.now() - t0 > 6000) { PS.wait = null; toast('No button pressed'); return psTab('pad'); }
    requestAnimationFrame(look);
  };
  look();
}

// ---------- hook it all into the menus ----------
const _pcMenus = setupMenus;
setupMenus = function (...a) {
  const r = _pcMenus(...a);
  svHook();
  if (settings.caps === undefined) settings.caps = false;
  for (const id of ['tVol', 'sVol']) { const l = document.querySelector(`label[for="${id}"]`); if (l) l.textContent = 'Master volume'; const el = $(id); if (el) { const o = el.oninput; el.oninput = () => { o && o(); pcVolumes(); }; } }
  const sm = $('sMus'); if (sm) { const o = sm.oninput; sm.oninput = () => { o && o(); pcVolumes(); }; }
  $('bSetBack').insertAdjacentHTML('beforebegin', '<button class="btn" id="bPcSet">More settings: video, audio, keys, controller, accessibility, saving</button>');
  $('bPcSet').onclick = () => psOpen('title');
  $('bPHelp').insertAdjacentHTML('afterend', '<button class="btn" id="bPcSetP">Settings</button>');
  $('bPcSetP').onclick = () => psOpen('pause');
  $('worlds').addEventListener('click', svWorldClicks, true);
  pcPicture();
  document.head.insertAdjacentHTML('beforeend', `<style>
#svMark{position:fixed;right:14px;top:12px;z-index:40;font:800 12px/1 system-ui,sans-serif;color:var(--bone);background:rgba(20,18,15,.7);border:1px solid var(--edge);border-radius:8px;padding:6px 9px;opacity:0;transition:opacity .3s;pointer-events:none}
#svMark.on{opacity:1}#svMark.bad{color:#ff8a7a}
#caps{position:fixed;right:14px;bottom:calc(170px + env(safe-area-inset-bottom));z-index:30;display:flex;flex-direction:column;align-items:flex-end;gap:3px;pointer-events:none}
#caps div{background:rgba(0,0,0,.72);color:#fff;font:700 14px/1.25 system-ui,sans-serif;padding:3px 9px;border-radius:4px;transition:opacity .4s}
#caps.big div{font-size:20px;padding:5px 12px}
#pcset .psk{padding:6px 10px}#pcset .psk .btn{min-width:150px}
</style>`);
  return r;
};
