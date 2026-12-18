// ===== Phone edition: Minecraft-mobile style touch controls, graphics quality presets, battery saver =====
// Touch: tap the screen to use or place (or hit a creature, or give a block a quick hit), touch and hold to break,
// swipe the hotbar to change slots, push the joystick all the way forward to sprint, tap JUMP twice to fly in creative.
// Every button can be moved and resized (pause menu > Edit controls); the layout is kept on this phone.
// Quality: Low / Medium / High presets set view distance, grass, smooth lighting, sunbeams, weather effects and the
// sharpest resolution the auto resolution may use. Battery saver caps the game at 30 fps at a lower resolution.
const PHN = { aim: null, aimT: 0, in: 0, as: false, jt: 0, sel0: 0, hx: 0, edit: null, drag: null, saved: {} };
// default spot for each button: corner it hangs from (l/r + t/b), centre distance from that corner in px, size in px
const PH_LAY = {
  joy: ['lb', 96, 150, 128], tJump: ['rb', 66, 122, 76], tDown: ['rb', 152, 100, 54], tDodge: ['rb', 152, 172, 50], tBlock: ['rb', 66, 206, 54],
  tUse: ['rb', 236, 112, 60], tMine: ['rb', 240, 196, 72], tSprint: ['lb', 196, 92, 48],
  tPause: ['rt', 32, 30, 44], tView: ['rt', 84, 30, 44], tInv: ['rt', 136, 30, 44], tFly: ['rt', 188, 30, 44], tShape: ['rt', 240, 30, 44],
  tBrush: ['rt', 32, 82, 44], tBSize: ['rt', 84, 82, 44], tBDet: ['rt', 136, 82, 44]
};
// portrait (phone held upright): the same buttons packed so none sit on the joystick or each other
const PH_LAY_P = {
  joy: ['lb', 84, 150, 120], tJump: ['rb', 60, 128, 72], tDown: ['rb', 140, 104, 50], tDodge: ['rb', 204, 112, 46], tBlock: ['rb', 214, 180, 46],
  tUse: ['rb', 60, 214, 60], tMine: ['rb', 146, 200, 72], tSprint: ['lb', 40, 248, 44]
};
const phPort = () => innerHeight > innerWidth, phKey = () => phPort() ? 'tLayP' : 'tLay';
const PH_Q = { low: { dist: 2, grass: 0, smoothL: 0, sunQ: 0, wxQ: 0, res: 1 }, med: { dist: 3, grass: 1, smoothL: 1, sunQ: 1, wxQ: 1, res: 1.25 }, high: { dist: 4, grass: 2, smoothL: 1, sunQ: 1, wxQ: 2, res: 1.5 } };
const phLay = id => (settings[phKey()] && settings[phKey()][id]) || (phPort() && PH_LAY_P[id]) || PH_LAY[id];
function phPlace(el, id) {
  const L = phLay(id); if (!L || !el) return; const s = Math.round(L[3] * (settings.tScale || 1)), [a, x, y] = L, h = a[0] === 'l' ? 'left' : 'right', v = a[1] === 't' ? 'top' : 'bottom';
  const st = el.style; st.left = st.right = st.top = st.bottom = '';
  st[h] = `calc(${x - s / 2}px + env(safe-area-inset-${h}))`; st[v] = `calc(${y - s / 2}px + env(safe-area-inset-${v}))`;
  st.width = st.height = s + 'px'; if (id !== 'joy') st.fontSize = Math.max(9, Math.round(s * .19)) + 'px'; el.dataset.pl = id;
}
function phLayout() { PHN.port = phPort(); for (const id in PH_LAY) { const el = $(id); if (el) phPlace(el, id); } }
// ----- tap / hold on the world -----
const PH_USE = new Set(); // blocks a tap opens or works (chests, doors, stations)
function phUseSet() { if (PH_USE.size) return; for (const [k, id] of Object.entries(B)) if (/chest|barrel|crate|door|bench|kiln|pot|furnace|forge|anvil|bed|rack|campfire|lever|gate|trapdoor|loom|table|altar|station|smoker|cauldron|hive|press|mill|quern|lantern_post|sign/.test(k)) PH_USE.add(id); }
function phTap() {
  const it = heldItem(); phUseSet();
  if (ix.ent) return phHit();
  const use = it && (it.block !== undefined || it.food || it.drink || it.use || it.heal || it.fx || /bucket|seed|sapling|bow|map|book/.test(it.key || ''));
  if (use || (ix.target && PH_USE.has(ix.target.id))) mouse.rPress = true; else phHit();
}
function phHit() { touch.mine = true; setTimeout(() => { if (!PHN.hold && !($('tMine') && $('tMine').classList.contains('on'))) touch.mine = false; }, 150); }
const phVib = ms => { try { if (navigator.vibrate && settings.haptic !== 0) navigator.vibrate(ms); } catch (e) { } };
function phTouchSetup() {
  const gl = $('gl'), T = { id: null, x: 0, y: 0, t: 0, mv: 0, tm: 0 };
  gl.addEventListener('touchstart', e => {
    if (game.state !== 'play' || T.id !== null || document.body.classList.contains('tedit')) return; const t = e.changedTouches[0];
    Object.assign(T, { id: t.identifier, x: t.clientX, y: t.clientY, t: e.timeStamp, mv: 0 }); phAim(t); clearTimeout(PHN.aimT); PHN.hold = false; clearTimeout(T.tm);
    T.tm = setTimeout(() => { if (T.id !== null && T.mv < 14 && game.state === 'play') { PHN.hold = true; touch.mine = true; phVib(8); } }, 260);
  }, { passive: true });
  addEventListener('touchmove', e => {
    for (const t of e.changedTouches) if (t.identifier === T.id) { T.mv = Math.max(T.mv, Math.hypot(t.clientX - T.x, t.clientY - T.y)); if (PHN.hold) phAim(t); else if (T.mv >= 14) PHN.aim = null; }
    if (settings.autoSprint !== 0) { const s = touch.mz > .9 && Math.abs(touch.mx) < .45; if (s !== PHN.as) { PHN.as = s; touch.sprint = s; } }
  }, { passive: true });
  const end = e => {
    for (const t of e.changedTouches) if (t.identifier === T.id) {
      clearTimeout(T.tm); const quick = e.timeStamp - T.t < 260 && T.mv < 14; // event times, so a slow frame can't turn a tap into a hold
      if (PHN.hold) { PHN.hold = false; touch.mine = false; } if (quick && game.state === 'play') phTap(); T.id = null; PHN.aimT = setTimeout(() => { PHN.aim = null; }, 250); }
    if (PHN.as && touch.mz < .9) { PHN.as = false; touch.sprint = false; }
  };
  addEventListener('touchend', end, { passive: true }); addEventListener('touchcancel', end, { passive: true });
  // double tap JUMP to fly where flying is allowed
  $('tJump').addEventListener('touchstart', () => { const n = performance.now(); if (n - PHN.jt < 300 && R().fly && game.state === 'play') { P.fly = !P.fly; toast(P.fly ? 'Flying' : 'Walking'); PHN.jt = 0; } else PHN.jt = n; }, { passive: true });
  // swipe the hotbar to step through the slots
  const hb = $('hotbar');
  hb.addEventListener('touchstart', e => { PHN.hx = e.touches[0].clientX; PHN.sel0 = P.sel; }, { passive: true });
  hb.addEventListener('touchmove', e => {
    const s = Math.max(0, Math.min(8, PHN.sel0 + Math.round((e.touches[0].clientX - PHN.hx) / 34))); e.preventDefault();
    if (s !== P.sel) { P.sel = s; invDirty(); phVib(4); }
  }, { passive: false });
  setInterval(phTick, 300);
}
// the block or creature under your finger is the target while you touch the world (Settings > Touch > Aim)
function phAim(t) { if (settings.touchAim === 0) { PHN.aim = null; return; } PHN.aim = { x: t.clientX / innerWidth * 2 - 1, y: -(t.clientY / innerHeight) * 2 + 1 }; }
const _phV = new THREE.Vector3(), _phE = new THREE.Vector3();
if (MOBILE) {
  const _ld = lookDir; lookDir = function (v) { const r = _ld(v); if (PHN.in && PHN.aim && camera) { camera.getWorldPosition(_phE); v.copy(_phV.set(PHN.aim.x, PHN.aim.y, .5).unproject(camera).sub(_phE).normalize()); } return r; };
  const _ia = interact; interact = function (...a) { PHN.in = 1; try { return _ia(...a); } finally { PHN.in = 0; } };
}
// buttons that only show when they can do something
function phTick() {
  if (!document.body.classList.contains('touch') || document.body.classList.contains('tedit')) return;
  if (PHN.port !== phPort()) phLayout(); else for (const id in PH_LAY) { const el = $(id); if (el && el.dataset.pl !== id) phPlace(el, id); }
  const side = $('sideR'); if (side && !side._ph) { side._ph = 1; side.addEventListener('touchstart', e => { e.preventDefault(); if (game.state === 'play') openInv({}); }, { passive: false }); }
  const it = heldItem(), show = (id, on) => { const el = $(id); if (el) el.style.display = on ? '' : 'none'; };
  show('tFly', game.rules && R().fly); show('tShape', !!(it && it.block !== undefined)); show('tMine', settings.mineBtn !== false); show('tUse', settings.mineBtn !== false); show('tSprint', settings.autoSprint === 0);
}
// ----- moving and resizing buttons -----
function phEditOpen() {
  if (!$('tEdit')) {
    document.body.insertAdjacentHTML('beforeend', `<div id="tEdit"><b>Drag a button to move it. Tap one to resize it.</b><span id="teSel">No button picked</span><input id="teSize" type="range" min="36" max="170" step="2"><button class="btn sm" id="teReset">Reset layout</button><button class="btn sm pri" id="teDone">Done</button></div>`);
    $('teDone').onclick = phEditClose; $('teReset').onclick = () => { settings[phKey()] = {}; saveSettings(); phLayout(); toast('Layout reset'); };
    $('teSize').oninput = () => { const id = PHN.edit; if (!id) return; const L = phLay(id).slice(); L[3] = +$('teSize').value / (settings.tScale || 1); phSet(id, L); };
    const pick = e => { if (!document.body.classList.contains('tedit')) return; if (e.target.closest && e.target.closest('#tEdit')) return; e.stopPropagation(); e.preventDefault(); return true; };
    addEventListener('touchstart', e => { if (!pick(e)) return; const el = e.target.closest && e.target.closest('[data-pl]'); if (!el) return; const t = e.changedTouches[0], r = el.getBoundingClientRect();
      PHN.drag = { el, id: el.dataset.pl, t: t.identifier, dx: t.clientX - (r.left + r.width / 2), dy: t.clientY - (r.top + r.height / 2) }; phEditPick(el.dataset.pl); }, { capture: true, passive: false });
    addEventListener('touchmove', e => { if (!pick(e) || !PHN.drag) return; for (const t of e.changedTouches) if (t.identifier === PHN.drag.t) { const d = PHN.drag, L = phLay(d.id), cx = t.clientX - d.dx, cy = t.clientY - d.dy, W = innerWidth, H = innerHeight;
      const a = (cx < W / 2 ? 'l' : 'r') + (cy < H / 2 ? 't' : 'b'); phSet(d.id, [a, Math.round(a[0] === 'l' ? cx : W - cx), Math.round(a[1] === 't' ? cy : H - cy), L[3]]); } }, { capture: true, passive: false });
    const up = e => { if (!pick(e)) return; PHN.drag = null; }; addEventListener('touchend', up, { capture: true, passive: false }); addEventListener('touchcancel', up, { capture: true, passive: false });
  }
  PHN.saved = {}; for (const id in PH_LAY) { const el = $(id); if (el) { PHN.saved[id] = el.style.display; el.style.display = ''; } }
  if (settings.mineBtn === false) for (const id of ['tMine', 'tUse']) if ($(id)) $(id).style.display = 'none';
  if (settings.autoSprint !== 0 && $('tSprint')) $('tSprint').style.display = 'none';
  PHN.back = $('pcset') && !$('pcset').classList.contains('hide') ? 'pcset' : 'pause'; $('pause').classList.add('hide'); if ($('pcset')) $('pcset').classList.add('hide'); document.body.classList.add('tedit'); PHN.edit = null; $('teSel').textContent = 'No button picked'; $('teSize').disabled = true;
}
function phSet(id, L) { const k = phKey(); settings[k] = Object.assign({}, settings[k], { [id]: L }); saveSettings(); phPlace($(id), id); }
function phEditPick(id) { PHN.edit = id; const el = $(id); $('teSel').textContent = 'Size: ' + (id === 'joy' ? 'JOYSTICK' : (el.textContent || el.title || id).trim().toUpperCase()); $('teSize').disabled = false; $('teSize').value = Math.round(phLay(id)[3] * (settings.tScale || 1)); }
function phEditClose() {
  document.body.classList.remove('tedit'); PHN.drag = null;
  for (const id in PHN.saved) if ($(id)) $(id).style.display = PHN.saved[id];
  if (PHN.back === 'pcset') $('pcset').classList.remove('hide'); else if (game.state === 'pause') $('pause').classList.remove('hide'); phTick();
}
// ----- quality presets and battery saver -----
function phRes() {
  if (typeof RES === 'undefined') return; const q = PH_Q[settings.gfx] || PH_Q.med;
  RES.max = Math.min(devicePixelRatio || 1, settings.batt ? 1 : q.res); if (RES.cur > RES.max && renderer) { RES.cur = RES.max; renderer.setPixelRatio(RES.max); onResize(); }
}
function phQuality(q) {
  const p = PH_Q[q]; if (!p) return; const sl = settings.smoothL; settings.gfx = q;
  Object.assign(settings, { dist: p.dist, sunQ: p.sunQ, wxQ: p.wxQ, smoothL: p.smoothL }); setGrass(p.grass);
  for (const k of ['Dist', 'sunQ', 'wxQ', 'smoothL']) for (const pre of ['t', 's']) { const el = $(pre + k); if (el) el.value = settings[k === 'Dist' ? 'dist' : k]; }
  if (game.w && game.state !== 'title' && game.R !== p.dist) { game.R = p.dist; buildRing(game.R); }
  if (game.w && +sl !== p.smoothL) for (const c of game.w.chunks.values()) c.dirty = true;
  phRes(); saveSettings();
}
function phBattery(on) { settings.batt = !!on; settings.fpsCap = on ? 30 : (settings.fpsCapUser || 0); if (on) settings.sunQ = 0; saveSettings(); phRes(); }
// ----- the Touch tab and the quality rows in Settings -----
if (EDITION === 'phone') {
  const ti = PS_TABS.findIndex(t => t[0] === 'key'); if (ti >= 0 && MOBILE) PS_TABS[ti] = ['key', 'Touch'];
  const _psH = psHTML;
  psHTML = function (tab) {
    const L = (f, t) => `<label class="f" for="${f}">${t}</label>`;
    if (tab === 'key' && MOBILE) return L('psSens', 'Look speed') + psRng('psSens', .3, 2.5, .05) + L('psInv', 'Invert look up and down') + psSel('psInv', [['0', 'Off'], ['1', 'On']])
      + L('phScale', 'Button size') + psRng('phScale', .7, 1.5, .05) + L('phAuto', 'Sprint') + psSel('phAuto', [['1', 'Push the joystick all the way forward'], ['0', 'RUN button']])
      + L('phMine', 'MINE and USE buttons') + psSel('phMine', [['1', 'On'], ['0', 'Off (tap and hold the screen)']]) + L('phAim', 'Aim') + psSel('phAim', [['1', 'Where you touch'], ['0', 'Crosshair only']]) + L('phHap', 'Vibration') + psSel('phHap', [['1', 'On'], ['0', 'Off']])
      + '<p class="note">MINE breaks blocks and hits creatures, USE places blocks, eats and opens things. Or tap the screen to use or place, and touch and hold a block to break it. Swipe the hotbar to change slots. Tap JUMP twice to fly in creative.</p>'
      + '<div class="row"><button class="btn" id="phEdit">Move and resize buttons</button></div>';
    let h = _psH(tab);
    if (tab === 'vid') h = L('phGfx', 'Graphics quality') + psSel('phGfx', [['low', 'Low (smoothest, older phones)'], ['med', 'Medium'], ['high', 'High (newer phones)']])
      + '<p class="note">Sets view distance, grass, smooth lighting, sunbeams, weather effects and sharpness together. You can still change each one in the main Settings.</p>'
      + L('phBatt', 'Battery saver') + psSel('phBatt', [['0', 'Off'], ['1', 'On (30 fps, lower resolution, no sunbeams)']]) + h.replace(/<label class="f" for="psFull">[\s\S]*$/, '');
    return h;
  };
  const _psT = psTab;
  psTab = function (t) {
    const r = _psT(t), v = { phGfx: settings.gfx || 'med', phBatt: settings.batt ? '1' : '0', phScale: settings.tScale || 1, phAuto: settings.autoSprint === 0 ? '0' : '1', phMine: settings.mineBtn === false ? '0' : '1', phHap: settings.haptic === 0 ? '0' : '1', phAim: settings.touchAim === 0 ? '0' : '1' };
    for (const k in v) if ($(k)) $(k).value = v[k];
    if ($('phEdit')) $('phEdit').onclick = phEditOpen; return r;
  };
  const _psO = psOpen;
  psOpen = function (from) {
    _psO(from); const ps = $('pcset'); if (ps._ph) return; ps._ph = 1;
    const on = e => { const t = e.target, v = t.value; switch (t.id) {
      case 'phGfx': phQuality(v); break; case 'phBatt': phBattery(v === '1'); break;
      case 'phScale': settings.tScale = +v; saveSettings(); phLayout(); break; case 'phAuto': settings.autoSprint = +v; saveSettings(); break;
      case 'phMine': settings.mineBtn = v === '1'; saveSettings(); break; case 'phHap': settings.haptic = +v; saveSettings(); break; case 'phAim': settings.touchAim = +v; saveSettings(); break;
      case 'psCap': settings.fpsCapUser = +v; if (settings.batt) { settings.batt = false; if ($('phBatt')) $('phBatt').value = '0'; phRes(); } saveSettings(); break; } };
    ps.addEventListener('change', on); ps.addEventListener('input', e => { if (e.target.id === 'phScale') on(e); });
  };
  const _gdC = gdControls;
  gdControls = function () {
    if (!MOBILE) return _gdC();
    const rows = [['Joystick', 'Move. Push it all the way forward to sprint'], ['Drag the screen', 'Look around'], ['Tap the screen', 'Use or place what you hold, open chests and doors, hit a creature'], ['Touch and hold', 'Break a block'],
      ['JUMP', 'Jump, tap twice to fly in creative'], ['DOWN', 'Sneak, or fly down'], ['DODGE', 'Roll out of the way of an attack'], ['Hotbar', 'Tap a slot or swipe it to change slots'], ['BAG', 'Open your bag and crafting'], ['II', 'Pause menu: settings, guide, achievements, Edit controls']];
    return '<h4>Touch screen</h4>' + rows.map(r => gdEnt('', r[0], r[1])).join('') + '<p class="note">Every button can be moved and resized from the pause menu (Edit controls).</p>' + _gdC();
  };
  const _phMenus = setupMenus;
  setupMenus = function (...a) {
    const r = _phMenus(...a);
    if (settings.gfx == null) { settings.gfx = 'med'; if (settings.smoothL == null) settings.smoothL = 1; saveSettings(); }
    phRes(); if (settings.batt) settings.fpsCap = 30;
    if (MOBILE && $('bPcSetP')) { $('bPcSetP').insertAdjacentHTML('afterend', '<button class="btn" id="bTEdit">Edit controls</button>'); $('bTEdit').onclick = phEditOpen; }
    document.head.insertAdjacentHTML('beforeend', `<style>
body.touch #obj,body.touch #jtrk{top:calc(62px + env(safe-area-inset-top))}
#joy i{left:calc(50% - 25px);top:calc(50% - 25px)}
body.touch #hotbar #sideL{display:none}body.touch #hotbar #sideR{cursor:pointer}
body,#touch{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;overscroll-behavior:none}
#tEdit{display:none;position:fixed;left:50%;top:calc(8px + env(safe-area-inset-top));transform:translateX(-50%);z-index:70;background:rgba(20,18,15,.9);border:2px solid var(--edge);border-radius:12px;padding:8px 12px;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;max-width:94vw;font-size:13px}
#tEdit input{width:140px}#tEdit span{font-weight:800;color:var(--ember2)}
body.touch #tut{pointer-events:none}@media(orientation:portrait){body.touch #hotbar{transform:translateX(-50%) scale(.86);transform-origin:50% 100%}}#gl{touch-action:none}body.tedit #tut{display:none}
body.tedit #tEdit{display:flex}body.tedit #touch{display:block!important;z-index:65}body.tedit #touch .b,body.tedit #joy{outline:2px dashed rgba(255,214,107,.85);outline-offset:3px}
</style>`);
    return r;
  };
  if (MOBILE) { const _st = setupTouch; setupTouch = function (...a) { const r = _st(...a); phLayout(); phTouchSetup(); return r; }; }
}
