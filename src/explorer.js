// ===== Third-person view and the explorer: the player's own one-of-a-kind character =====
// F5, the controller's View / Create button, or the eye button on touch screens cycle: first person, behind the explorer,
// facing the explorer. The camera pulls straight back along your aim, so the crosshair still points where you'd mine
// or hit, and it slides in when a wall is behind you. The explorer is hand-built from block parts on the shared rig:
// a wide-brim field hat with a red band, a feather and brass goggles, a teal travel coat over a sand shirt, an orange
// scarf, a satchel strap, a canvas pack with a bedroll and a little glowing lantern, olive trousers with knee patches,
// laced boots. It walks, runs, jumps, swims, crouches, mines and swings, looks where you look and holds what you hold.
RIG.def('explorer', {
  tune: { stride: .62, armSwing: .55, look: 0, lookUp: 0, bob: .035, sway: .02, breathe: .01, lean: -.04, tail: 0, cloth: 0, roles: { spine: 'spine', gripR: null }, pose: (e, J, a, dt) => expPose(e, J, a, dt) },
  build(K) {
    const SKIN = 0xc99a74, SKIN2 = 0xb08262, HAIR = 0x3a2618, COAT = 0x2f6f6a, COAT2 = 0x225450, SHIRT = 0xd9c6a0, LEATH = 0x6b4423, LEATH2 = 0x8a5a30,
      PANTS = 0x4e5a3a, PANTS2 = 0x3c4630, BOOT = 0x3a2a1e, SOLE = 0x1e1a16, HAT = 0x9a7e52, HAT2 = 0x7e6440, BAND = 0x8a2a20, BRASS = 0xc89a3a, SCARF = 0xd2622a, CANVAS = 0x7a6a4a, ROLL = 0x8a3a2a, GLOVE = 0x5a3a20;
    // legs from the hip: trousers, patched knees, laced boots with a turned cuff
    for (const s of [-1, 1]) {
      const L = K.part('leg', null, .12 * s, .92, 0);
      K.box(.19, .42, .21, 0, -.21, 0, PANTS, L); K.box(.15, .1, .02, 0, -.37, -.11, PANTS2, L); K.box(.18, .2, .2, 0, -.5, 0, PANTS, L);
      K.box(.2, .27, .25, 0, -.74, -.02, BOOT, L); K.box(.215, .05, .21, 0, -.61, 0, LEATH2, L); K.box(.21, .045, .28, 0, -.895, -.03, SOLE, L);
      for (let i = 0; i < 3; i++) K.box(.1, .018, .02, 0, -.67 - i * .055, -.148, 0xd8c8a0, L);
    }
    // hips: belt, buckle, pouches, coat tails
    const body = K.part('body', null, 0, .95, 0);
    K.box(.46, .12, .26, 0, 0, 0, LEATH, body); K.box(.08, .08, .02, 0, 0, -.135, BRASS, body);
    K.box(.1, .12, .09, .2, -.03, -.08, LEATH2, body); K.box(.1, .12, .09, -.2, -.03, -.08, LEATH2, body);
    K.box(.5, .2, .06, 0, -.13, .13, COAT, body); K.box(.12, .2, .2, .2, -.13, .02, COAT, body); K.box(.12, .2, .2, -.2, -.13, .02, COAT, body);
    // chest: open coat over the shirt, pockets, satchel strap, scarf, collar, pack with bedroll and lantern
    const sp = K.part('spine', body, 0, .05, 0);
    K.box(.44, .44, .25, 0, .22, 0, SHIRT, sp);
    K.box(.15, .48, .27, -.155, .22, 0, COAT, sp); K.box(.15, .48, .27, .155, .22, 0, COAT, sp); K.box(.46, .48, .05, 0, .22, .12, COAT, sp);
    K.box(.12, .1, .02, -.155, .12, -.14, COAT2, sp); K.box(.12, .1, .02, .155, .12, -.14, COAT2, sp); K.box(.12, .025, .025, -.155, .17, -.142, COAT2, sp);
    const strap = K.box(.06, .6, .02, 0, .22, -.15, LEATH, sp); strap.rotation.z = .72;
    K.box(.5, .07, .3, 0, .45, 0, COAT2, sp); K.box(.36, .09, .3, 0, .47, -.01, SCARF, sp); K.box(.09, .2, .04, .09, .35, -.15, SCARF, sp);
    K.box(.36, .4, .18, 0, .24, .22, CANVAS, sp); K.box(.38, .11, .2, 0, .41, .22, LEATH, sp); K.box(.06, .2, .02, 0, .3, .315, LEATH2, sp);
    K.box(.46, .12, .12, 0, .5, .29, ROLL, sp); K.box(.47, .03, .13, 0, .5, .29, LEATH, sp);
    K.box(.07, .09, .07, .22, .12, .26, BRASS, sp); K.box(.05, .06, .05, .22, .12, .26, 0xffc060, sp, true);
    // head: face, hair, field hat with band, feather and goggles
    const head = K.part('head', sp, 0, .48, 0);
    K.box(.32, .32, .3, 0, .15, 0, SKIN, head); K.box(.34, .14, .1, 0, .22, .12, HAIR, head); K.box(.02, .12, .2, .165, .2, .04, HAIR, head); K.box(.02, .12, .2, -.165, .2, .04, HAIR, head);
    for (const s of [-1, 1]) { K.box(.06, .05, .02, .075 * s, .17, -.152, 0x1d2a33, head); K.box(.02, .02, .021, .065 * s, .18, -.153, 0xf0f0f0, head); K.box(.085, .022, .02, .075 * s, .215, -.152, HAIR, head); K.box(.03, .07, .05, .17 * s, .14, 0, SKIN2, head); }
    K.box(.05, .07, .05, 0, .12, -.17, SKIN2, head); K.box(.1, .02, .02, 0, .055, -.152, 0x7a4a3a, head);
    K.box(.6, .035, .58, 0, .315, 0, HAT, head); K.box(.36, .17, .34, 0, .41, 0, HAT, head); K.box(.37, .045, .35, 0, .345, 0, BAND, head); K.box(.3, .03, .28, 0, .5, 0, HAT2, head);
    const fth = K.box(.025, .2, .07, .19, .42, .07, 0x3a7a5a, head); fth.rotation.z = -.35;
    K.box(.37, .03, .02, 0, .395, -.18, LEATH, head);
    for (const s of [-1, 1]) { K.box(.09, .07, .04, .075 * s, .395, -.195, BRASS, head); K.box(.06, .045, .01, .075 * s, .395, -.217, 0x9fe0ff, head, true); }
    // arms from the shoulder: coat sleeve, rolled cuff, forearm, glove; the right hand holds what you hold
    for (const s of [-1, 1]) {
      const A = K.part('arm', sp, .3 * s, .4, 0);
      K.box(.15, .3, .16, 0, -.13, 0, COAT, A); K.box(.16, .06, .17, 0, -.3, 0, COAT2, A); K.box(.12, .17, .13, 0, -.41, 0, SKIN, A); K.box(.14, .12, .15, 0, -.54, 0, GLOVE, A);
      if (s > 0) { const g = K.part('gripR', A, 0, -.56, -.04); g.rotation.x = -Math.PI / 2; }
    }
  }
});
const EXP = { mode: 0, m: null, x: null, dist: 0, vid: null, vn: -1, padWas: false, saved: false, cp: new THREE.Vector3(), cr: new THREE.Euler(), tv: null };
function expModel() {
  if (EXP.m) return EXP.m;
  const m = RIG.make('explorer'); EXP.m = m; m.g.visible = false; scene.add(m.g);
  EXP.x = { type: 'explorer', pos: new THREE.Vector3(), vel: new THREE.Vector3(), hw: PW, h: PH, yaw: 0, state: 'idle', onGround: true, hurtT: 0, atkCd: 0, wind: 0, lunge: 0, anim: m.anim, mesh: m.g, parts: m.parts, mats: m.mats, t: 0 };
  return m;
}
function expSetMode(n) {
  EXP.mode = ((n % 3) + 3) % 3; try { LS.set('umv_view', String(EXP.mode)); } catch (e) { }
  if (typeof toast === 'function') toast(['First person view', 'Behind the explorer', 'Facing the explorer'][EXP.mode]);
  if (EXP.tv) EXP.tv.classList.toggle('on', EXP.mode > 0);
}
function expOn() { return EXP.mode > 0 && game.state === 'play' && !P.dead && !P.spectator && !(typeof RIDE !== 'undefined' && RIDE.e); }
// the poses the rig doesn't know: aim, mining and swinging, the jump, swimming, crouching, the sprint lean
function expPose(e, J, a, dt) {
  const head = J.head[0], sp = J.spine[0], arm = J.arm, legs = J.leg, t = a.t;
  if (head) head.o.rotation.x += clamp(e.pitch, -1.1, 1.1) * .75;
  if (sp) sp.o.rotation.x += e.sprint ? -.18 : 0;
  if (e.swim) { // stroke along, body flat in the water
    J.root.rotation.x = -1.25; J.root.position.y = .55; J.root.position.z = .35; if (head) head.o.rotation.x += 1;
    for (const A of arm) A.o.rotation.x = 2.5 + Math.sin(t * 3.4 + (A.side > 0 ? 0 : Math.PI)) * .9;
    for (const L of legs) L.o.rotation.x = Math.sin(t * 9 + (L.side > 0 ? 0 : Math.PI)) * .35;
  } else if (e.air) { // arms out for balance, one knee up
    for (const A of arm) A.o.rotation.z += A.side * .45;
    for (const L of legs) L.o.rotation.x += L.side > 0 ? .55 : -.25;
  }
  if (e.crouch && !e.swim) { J.root.position.y -= .14; if (sp) sp.o.rotation.x -= .35; for (const L of legs) L.o.rotation.x += .25; }
  // the right arm: held out a little when holding something, aimed with the view, and chopping on a mine or a hit
  const R = arm.find(A => A.side > 0);
  if (R && !e.swim) { const s = Math.sin(e.swing * Math.PI); R.o.rotation.x = (e.hold ? .45 : R.o.rotation.x) + s * 1.7 + clamp(e.pitch, -.8, .8) * (e.hold ? .6 : 0); R.o.rotation.z += -s * .15; }
}
// what's in your hand in first person, copied into the explorer's glove
function expHeld() {
  const m = EXP.m, g = m && m.parts.gripR; if (!g || typeof vm === 'undefined' || !vm) return;
  const id = vm.userData.id, n = vm.children.length; if (id === EXP.vid && n === EXP.vn) return; EXP.vid = id; EXP.vn = n;
  while (g.children.length) { const c = g.children[0]; g.remove(c); c.traverse(o => { if (o.material) o.material.dispose(); }); }
  if (id === -1 || id == null || !n) { EXP.x.hold = false; return; }
  vm.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(vm.matrixWorld).invert(), hold = new THREE.Group();
  vm.traverse(o => {
    if (!o.isMesh || !o.geometry) return; const mt = o.material, base = (o.userData.base || mt.color || new THREE.Color(1, 1, 1));
    const nm = new THREE.MeshLambertMaterial({ color: base.clone ? base.clone() : base, map: mt.map || null, vertexColors: !!mt.vertexColors, alphaTest: mt.map ? .4 : 0, side: mt.side });
    nm.userData.base = nm.color.clone(); const c = new THREE.Mesh(o.geometry, nm); new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).decompose(c.position, c.quaternion, c.scale); c.layers.enable(2); hold.add(c);
  });
  // centre the item on the palm and size it to the hand
  const bb = new THREE.Box3().setFromObject(hold), sz = bb.getSize(new THREE.Vector3()), k = Math.min(1.4, .55 / Math.max(.05, sz.x, sz.y, sz.z));
  const ctr = bb.getCenter(new THREE.Vector3()); hold.children.forEach(c => c.position.sub(ctr)); hold.scale.setScalar(k); hold.position.set(0, .12, 0);
  g.add(hold); EXP.x.hold = true;
}
// each frame, after the game has placed the first-person view: pose the explorer at the player
function expTick(dt) {
  const on = expOn(); if (!on) { if (EXP.m) EXP.m.g.visible = false; return; }
  const m = expModel(), x = EXP.x; vm.visible = false; m.g.visible = true; expHeld();
  const u = vm.userData, sneak = keys.KeyC || touch.down, sp = Math.hypot(P.vel.x, P.vel.z);
  x.pos.copy(P.pos); x.vel.copy(P.vel); x.yaw = P.yaw; x.onGround = P.onGround; x.hurtT = P.hurtT || 0; x.pitch = P.pitch; x.swing = Math.sin(clamp(u.swing, 0, 1) * Math.PI) > 0 ? clamp(u.swing, 0, 1) : 0;
  x.swim = !!P.inWater && !P.onGround; x.air = !P.onGround && !x.swim && !P.fly; x.crouch = sneak && !P.fly; x.sprint = sp > 5.2 && P.onGround; x.state = sp > .3 ? 'wander' : 'idle';
  c3dAnimate(x, dt, P.fly ? 0 : sp, { run: 5.6, speed: 4.3 });
  m.g.position.copy(P.pos); m.g.rotation.set(0, P.yaw, 0);
  const L = mobLight(x); for (const mt of m.mats) mt.color.copy(mt.userData.base).multiplyScalar(L * 1.25);
  const hg = m.parts.gripR; if (hg) hg.traverse(o => { if (o.material && o.material.userData.base) o.material.color.copy(o.material.userData.base).multiplyScalar(clamp(L * 1.2, .18, 1)); });
}
const _expVM = updateViewModel; updateViewModel = function (dt, moving, light) { _expVM(dt, moving, light); if (!EXP.saved) { EXP.saved = true; const v = +(LS.get('umv_view') || 0); EXP.mode = v >= 0 && v <= 2 ? v : 0; } try { expTick(dt); } catch (e) { if (!EXP.err) { EXP.err = 1; console.warn('third-person view off:', e); } EXP.mode = 0; if (EXP.m) EXP.m.g.visible = false; } };
// the camera moves only for drawing the frame, so aiming, sounds and everything else still work from your eyes
const _expRF = renderFrame;
renderFrame = function () {
  if (!expOn() || !EXP.m) { EXP.dist = 0; return _expRF(); }
  EXP.cp.copy(camera.position); EXP.cr.copy(camera.rotation);
  const w = game.w, front = EXP.mode === 2, want = MOBILE ? 3.6 : 4.2, f = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation), dir = front ? f : f.clone().negate();
  let lim = want; for (let s = .3; s <= want; s += .15) { const px = camera.position.x + dir.x * s, py = camera.position.y + dir.y * s, pz = camera.position.z + dir.z * s; if (isOpq(w.get(Math.floor(px), Math.floor(py), Math.floor(pz)))) { lim = Math.max(.3, s - .3); break; } }
  EXP.dist = lim < EXP.dist ? lim : EXP.dist + (lim - EXP.dist) * .12;
  camera.position.addScaledVector(dir, EXP.dist);
  if (front) camera.rotation.set(-P.pitch, P.yaw + Math.PI, 0);
  EXP.m.g.visible = EXP.dist > .7; camera.updateMatrixWorld(true);
  try { _expRF(); } finally { camera.position.copy(EXP.cp); camera.rotation.copy(EXP.cr); camera.updateMatrixWorld(true); }
};
// the toggles: F5 on a keyboard, View / Create on a controller, the eye button on touch
addEventListener('keydown', ev => { if (ev.code === 'F5') { ev.preventDefault(); if (game.state === 'play') expSetMode(EXP.mode + 1); } }, true);
(function expPadLoop() {
  try { if (typeof PAD !== 'undefined' && PAD.on && navigator.getGamepads) { const g = navigator.getGamepads()[PAD.idx], b = g && g.buttons[8], p = !!(b && (b.pressed || b.value > .5)), jr = typeof progOn === 'function' && progOn();
    // where the journal is on this button (survival), hold it to switch the view; elsewhere a tap switches it
    if (p && !EXP.padWas) { EXP.padT = performance.now(); EXP.padDone = false; }
    if (p && !EXP.padDone && game.state === 'play' && (!jr || performance.now() - EXP.padT >= 400)) { EXP.padDone = true; expSetMode(EXP.mode + 1); } EXP.padWas = p; } } catch (e) { }
  requestAnimationFrame(expPadLoop);
})();
(function expTouchBtn() {
  const t = document.getElementById('touch'); if (!t) return; const b = document.createElement('div'); b.className = 'b'; b.id = 'tView'; b.title = 'Camera view';
  b.style.cssText = 'right:calc(196px + env(safe-area-inset-right));top:calc(74px + env(safe-area-inset-top));width:50px;height:50px';
  b.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  b.addEventListener('touchstart', ev => { ev.preventDefault(); ev.stopPropagation(); expSetMode(EXP.mode + 1); }, { passive: false });
  b.addEventListener('click', () => expSetMode(EXP.mode + 1)); t.appendChild(b); EXP.tv = b;
})();
