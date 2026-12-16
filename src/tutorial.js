// ===== First-play tutorial (PC): a short, skippable walk through the basics =====
// The first time you play Survival or Hardcore on this PC, a small card at the top of the screen walks you through
// looking, moving, jumping, mining, the bag, crafting, placing and eating. Each step clears itself when you do it.
// The prompts follow what you play with: keys and mouse, or DualSense / Xbox buttons. Press T or use the pause menu
// to skip it, and replay it any time from the pause menu.
const TUT = { on: false, i: 0, t: 0, a: 0, b: 0, yaw: 0, pitch: 0, x: 0, z: 0, hunger: 0, jump: false, done: 0 };
const tuK = s => `<kbd>${s}</kbd>`, tuP = i => `<kbd class="pad">${padLabel(i)}</kbd>`, tuPad = () => typeof PAD !== 'undefined' && PAD.on;
const TUT_STEPS = [
  { t: 'Look around', m: () => 'Drag on the right side of the screen to look around.', k: () => 'Move the ' + tuK('mouse') + ' to look around.', p: () => 'Use the ' + tuK('right stick') + ' to look around.',
    go: () => { TUT.yaw = P.yaw; TUT.pitch = P.pitch; TUT.a = 0; }, ok: () => { TUT.a += Math.abs(P.yaw - TUT.yaw) + Math.abs(P.pitch - TUT.pitch); TUT.yaw = P.yaw; TUT.pitch = P.pitch; return TUT.a > 2; } },
  { t: 'Walk', m: () => 'Walk with the ' + tuK('joystick') + '. Push it all the way forward to sprint.', k: () => 'Walk with ' + tuK('W') + tuK('A') + tuK('S') + tuK('D') + '.', p: () => 'Walk with the ' + tuK('left stick') + '. Click it in (' + tuP(10) + ') to sprint.',
    go: () => { TUT.x = P.pos.x; TUT.z = P.pos.z; TUT.a = 0; }, ok: () => { TUT.a += Math.hypot(P.pos.x - TUT.x, P.pos.z - TUT.z); TUT.x = P.pos.x; TUT.z = P.pos.z; return TUT.a > 6; } },
  { t: 'Jump', m: () => 'Tap ' + tuK('JUMP') + ' to jump up a block.', k: () => 'Press ' + tuK('Space') + ' to jump up a block.', p: () => 'Press ' + tuP(0) + ' to jump up a block.',
    go: () => { TUT.jump = false; }, ok: () => TUT.jump || touch.jump || (typeof PAD !== 'undefined' && PAD.jump) },
  { t: 'Mine a block', m: () => 'Hold ' + tuK('MINE') + ' while looking at a block, or touch and hold the block itself, to break it. Trees give logs.', k: () => 'Look at a block and hold ' + tuK('left click') + ' to break it. Trees give logs.', p: () => 'Look at a block and hold ' + tuP(7) + ' to break it. Trees give logs.',
    go: () => { TUT.a = achN('break'); TUT.b = 0; }, ok: () => TUT.b > 0 },
  { t: 'Open your bag', m: () => 'Tap ' + tuK('BAG') + ' at the end of the hotbar to open your bag.', k: () => 'Press ' + tuK('E') + ' or ' + tuK('Tab') + ' to open your bag.', p: () => 'Press ' + tuP(3) + ' to open your bag.',
    ok: () => game.state === 'ui' && $('inv') && !$('inv').classList.contains('hide') },
  { t: 'Craft something', m: () => 'In the bag, tap a recipe you can make, like planks from a log. Your workbench and forge unlock more.', k: () => 'In the bag, click a recipe you can make, like planks from a log. Your workbench and forge unlock more.', p: () => 'In the bag, steer the pointer with the ' + tuK('left stick') + ' and press ' + tuP(0) + ' on a recipe, like planks from a log.',
    go: () => { TUT.b = 0; }, ok: () => TUT.b > 0 },
  { t: 'Place a block', m: () => 'Close the bag, tap a block on the hotbar (or swipe the hotbar), then tap ' + tuK('USE') + ' or the screen to place it.', k: () => 'Close the bag, pick a block with ' + tuK('1') + '-' + tuK('9') + ' or the ' + tuK('mouse wheel') + ', then ' + tuK('right click') + ' to place it.', p: () => 'Close the bag, pick a block with ' + tuP(4) + ' ' + tuP(5) + ', then press ' + tuP(6) + ' to place it.',
    go: () => { TUT.b = 0; }, ok: () => TUT.b > 0 },
  { t: 'Eat', m: () => 'Pick food on the hotbar and tap the screen to eat. Keep your hunger bar up.', k: () => 'Hold food on the hotbar and ' + tuK('right click') + ' to eat. Keep your hunger bar up.', p: () => 'Hold food on the hotbar and press ' + tuP(6) + ' to eat. Keep your hunger bar up.',
    go: () => { TUT.hunger = P.hunger; TUT.t = 0; if (I.berries !== undefined && !P.inv.some(s => s && ITEMS[s.id] && ITEMS[s.id].food)) give(I.berries, 3, true); },
    ok: () => { const up = P.hunger > TUT.hunger + .1; TUT.hunger = Math.min(TUT.hunger, P.hunger); return up || (P.hunger >= 19.5 && TUT.t > 14); }, full: () => P.hunger >= 19.5 ? ' You are full now, so this step clears by itself.' : '' },
  { t: 'You are ready', m: () => 'Your goals are in the journal, and the Beginner guide and Achievements are in the pause menu (' + tuK('II') + ').', k: () => 'Press ' + tuK('J') + ' for the journal, which tracks your goals. The Beginner guide and Achievements are in the pause menu (' + tuK('Esc') + ').', p: () => 'Press ' + tuP(8) + ' for the journal, which tracks your goals. The Beginner guide and Achievements are in the pause menu (' + tuP(9) + ').',
    ok: () => TUT.t > 9 }
];
function tutStart() {
  if (!$('tut')) return; TUT.on = true; TUT.i = 0; TUT.t = 0; const s = TUT_STEPS[0]; if (s.go) s.go(); tutDraw(true);
}
function tutEnd(skipped) {
  TUT.on = false; LS.set('umv_tut', skipped ? 'skipped' : 'done'); const el = $('tut'); if (el) el.classList.remove('on');
  if (!skipped) { achUnlock('student'); sfx('win'); } else toast('Tutorial skipped. You can replay it from the pause menu');
  tutBtns();
}
function tutDraw(force) {
  const el = $('tut'), s = TUT_STEPS[TUT.i]; if (!el || !s) return;
  const h = `<small>Tutorial · ${TUT.i + 1} of ${TUT_STEPS.length}</small><b>${s.t}</b><span>${(tuPad() ? s.p : MOBILE && s.m ? s.m : s.k)()}${s.full ? s.full() : ''}</span><em>${TUT_STEPS.map((x, i) => `<i class="${i < TUT.i ? 'd' : i === TUT.i ? 'c' : ''}"></i>`).join('')}</em><u>${tuPad() || MOBILE ? 'Skip from the pause menu' : 'Press ' + tuK('T') + ' to skip'}</u>`;
  if (force || el._h !== h) { el.innerHTML = h; el._h = h; } el.classList.add('on');
}
function tutTick(dt) {
  if (!TUT.on) {
    // start once per PC, on the first Survival or Hardcore world, a moment after you land
    if (TUT.done || game.state !== 'play' || !progOn() || P.spectator || P.dead) return;
    if (LS.get('umv_tut')) { TUT.done = 1; return; }
    TUT.t += dt; if (TUT.t > 2.5) { TUT.done = 1; tutStart(); }
    return;
  }
  if (game.state === 'title') { TUT.on = false; $('tut').classList.remove('on'); return; }
  const el = $('tut'); el.classList.toggle('dim', game.state === 'pause');
  if (game.state !== 'play' && game.state !== 'ui') return;
  TUT.t += dt; const s = TUT_STEPS[TUT.i];
  if (s.ok()) {
    TUT.i++; TUT.t = 0;
    if (TUT.i >= TUT_STEPS.length) return tutEnd(false);
    const n = TUT_STEPS[TUT.i]; if (n.go) n.go(); if (typeof tone === 'function') { tone(880, .18, 'sine', .06); tone(1318.5, .25, 'sine', .05, null, .08); }
  }
  tutDraw();
}
// count what happens while a step waits
const _tuObj = objEvent;
objEvent = function (type, val) {
  if (TUT.on) { const s = TUT_STEPS[TUT.i] && TUT_STEPS[TUT.i].t; if ((type === 'break' && s === 'Mine a block') || (type === 'craft' && s === 'Craft something') || (type === 'place' && s === 'Place a block')) TUT.b++; }
  return _tuObj(type, val);
};
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.code === 'Space') TUT.jump = true;
  if (e.code === 'KeyT' && TUT.on && game.state === 'play') tutEnd(true);
});
// pause menu: Skip tutorial while it runs, Replay tutorial after
function tutBtns() {
  const b = $('bPTut'); if (!b) return;
  b.textContent = TUT.on ? 'Skip tutorial' : 'Replay tutorial'; b.style.display = progOn() ? '' : 'none';
}
function tutSetup() {
  if (TUT.built || !document.getElementById('pause')) return; TUT.built = true;
  document.head.insertAdjacentHTML('beforeend', `<style>#tut{position:absolute;left:50%;top:calc(64px + env(safe-area-inset-top));transform:translate(-50%,-12px);opacity:0;transition:opacity .3s,transform .3s;pointer-events:none;z-index:30;
width:min(460px,92vw);background:rgba(16,15,22,.86);border:1px solid rgba(255,211,106,.55);border-radius:10px;padding:9px 14px 8px;text-align:center;box-shadow:0 6px 20px #0007}
#tut.on{opacity:1;transform:translate(-50%,0)}#tut.dim{opacity:.35}#tut small{display:block;font-size:11px;color:#e8cf8f;letter-spacing:.06em;text-transform:uppercase}#tut b{display:block;font-size:17px;margin:2px 0}
#tut span{display:block;font-size:13.5px;line-height:1.45;color:#e9e4d8}#tut kbd{display:inline-block;min-width:18px;padding:0 6px;margin:0 2px;border:1px solid #8f8aa6;border-bottom-width:3px;border-radius:5px;background:#2a2834;font:700 12px/18px system-ui,sans-serif;color:#fff}
#tut kbd.pad{border-radius:9px;background:#1f2b45;border-color:#7da2ff}#tut em{display:flex;gap:5px;justify-content:center;margin:7px 0 3px}#tut em i{width:7px;height:7px;border-radius:50%;background:#555}#tut em i.d{background:#7bd36a}#tut em i.c{background:#ffd36a}
#tut u{display:block;text-decoration:none;font-size:11px;color:#a9a4bd}</style>`);
  ($('hud') || document.body).insertAdjacentHTML('beforeend', '<div id="tut"></div>');
  const ref = $('bPAch') || $('bPGuide') || $('bPHelp'); if (ref) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'bPTut'; ref.after(b); b.onclick = () => { if (TUT.on) tutEnd(true); else { resume(); TUT.done = 1; tutStart(); } tutBtns(); }; }
}
setTimeout(tutSetup, 2);
const _tuPause = pauseGame;
pauseGame = function () { _tuPause(); tutBtns(); };
const _tuHUD = updateHUD;
updateHUD = function (dt) { _tuHUD(dt); try { tutTick(dt); } catch (e) { } };
