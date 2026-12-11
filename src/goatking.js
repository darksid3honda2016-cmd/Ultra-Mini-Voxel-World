// ===== The crypts of the Hollowhorn =====
// About half of the crypts are the lair of the Hollowhorn, a boss of my own design for this world: a towering forest giant of
// dark bark and roots, hung with moss, with an elk-skull face, great antlers and an amber ember burning in its open ribcage.
// The lair has a built entrance with two stone wolves (its hunting hounds) on pedestals, and a throne hall with a green rune
// circle and green fire on its braziers. Its moves: it leaps and slams the floor so a line of roots bursts up toward you; it
// flings amber spore pods that burst; below half health it roars and sends a ring of roots out along the floor to jump.
// Killing it puts out the hidden flame (the crypt's saved record), unseals its chest and drops its antler crown.
// (The old G.O.A.T. crown stays defined so that a crown already in a saved inventory still loads.)
{ const { key, name, id, ...helm } = ITEMS[I.iron_head]; defI('goat_crown', 'Crown of the G.O.A.T.', Object.assign(helm, { armor: (helm.armor || 2) + 1, adur: (helm.adur || 200) * 2, weight: 1 })); }
CB_ICON.goat_crown = p => { p('#d8a830', [3, 7, 10, 5]); p('#f0c848', [3, 4, 2, 3], [7, 3, 2, 4], [11, 4, 2, 3]); p('#5cff6a', [7, 8, 2, 2], [4, 9, 1, 1], [11, 9, 1, 1]); p('#8a6418', [3, 11, 10, 1]); };
const GK = { fx: null, n: 420, i: 0, life: null, vel: null, col0: null, size: null, circles: new Map(), orbs: [], rings: [], told: {} };
const _gkV = new THREE.Vector3(), _gkM = new THREE.Matrix4(), _gkQ = new THREE.Quaternion(), _gkS = new THREE.Vector3(), _gkC = new THREE.Color(), _gkP = new THREE.Vector3();
const GK_HOT = new THREE.Color(.75, 1, .55), GK_COOL = new THREE.Color(.02, .32, .08);
const GK_PAL = [[GK_COOL, GK_HOT], [new THREE.Color(.3, .06, 0), new THREE.Color(1, .82, .4)], [new THREE.Color(.12, .2, .03), new THREE.Color(.85, 1, .45)]]; // green fire, amber ember, moss spore
// ----- green flame: one pool of small glowing cubes shared by the aura, the braziers, the orbs and the rings
function gkFx() {
  if (GK.fx) return GK.fx;
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }), GK.n);
  m.frustumCulled = false; m.renderOrder = 5; GK.life = new Float32Array(GK.n); GK.max = new Float32Array(GK.n); GK.pos = new Float32Array(GK.n * 3); GK.vel = new Float32Array(GK.n * 3); GK.size = new Float32Array(GK.n); GK.pal = new Uint8Array(GK.n);
  _gkM.makeScale(0, 0, 0); for (let i = 0; i < GK.n; i++) { m.setMatrixAt(i, _gkM); m.setColorAt(i, GK_HOT); }
  scene.add(m); return GK.fx = m;
}
function gkFlame(x, y, z, vx, vy, vz, size, life, pal = 0) {
  gkFx(); const i = GK.i = (GK.i + 1) % GK.n;
  GK.pos[i * 3] = x; GK.pos[i * 3 + 1] = y; GK.pos[i * 3 + 2] = z; GK.vel[i * 3] = vx; GK.vel[i * 3 + 1] = vy; GK.vel[i * 3 + 2] = vz; GK.size[i] = size; GK.life[i] = GK.max[i] = life; GK.pal[i] = pal;
}
function gkFxTick(dt) {
  const m = GK.fx; if (!m) return; let any = false;
  for (let i = 0; i < GK.n; i++) {
    if (GK.life[i] <= 0) continue; any = true; GK.life[i] -= dt; const k = Math.max(0, GK.life[i] / GK.max[i]);
    GK.vel[i * 3 + 1] += dt * .8; for (let a = 0; a < 3; a++) GK.pos[i * 3 + a] += GK.vel[i * 3 + a] * dt;
    const s = GK.life[i] > 0 ? GK.size[i] * (.35 + .65 * k) : 0; _gkS.set(s, s, s); _gkP.set(GK.pos[i * 3], GK.pos[i * 3 + 1], GK.pos[i * 3 + 2]);
    _gkQ.setFromAxisAngle(_gkV.set(0, 1, 0), i + k * 2); m.setMatrixAt(i, _gkM.compose(_gkP, _gkQ, _gkS)); m.setColorAt(i, _gkC.copy(GK_PAL[GK.pal[i]][0]).lerp(GK_PAL[GK.pal[i]][1], k * k));
  }
  if (any || m.visible) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
// ----- the rune circle on the throne hall floor, drawn once and turned slowly
function gkRuneTex() {
  if (GK.tex) return GK.tex; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), C = 256;
  x.strokeStyle = '#7dff7a'; x.fillStyle = '#7dff7a'; x.lineCap = 'round'; x.shadowColor = '#3cff50'; x.shadowBlur = 10;
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(C, C, r, 0, 6.283); x.stroke(); };
  ring(246, 6); ring(226, 3); ring(150, 4); ring(132, 2); ring(52, 4);
  const r2 = n => { const r = mulberry32(n); return r; }, rnd = r2(777);
  for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283; x.save(); x.translate(C + Math.cos(a) * 188, C + Math.sin(a) * 188); x.rotate(a + 1.571); x.lineWidth = 3; x.beginPath(); // a rune: a few strokes on a small grid
    for (let s = 0; s < 3; s++) { const p = [[-9, -12], [9, -12], [-9, 0], [9, 0], [0, 12], [0, -12]], a1 = p[Math.floor(rnd() * 6)], a2 = p[Math.floor(rnd() * 6)]; x.moveTo(...a1); x.lineTo(...a2); } x.stroke(); x.restore(); }
  x.lineWidth = 3; for (const off of [0, Math.PI]) { x.beginPath(); for (let k = 0; k <= 3; k++) { const a = off + k / 3 * 6.283 - 1.571; x[k ? 'lineTo' : 'moveTo'](C + Math.cos(a) * 150, C + Math.sin(a) * 150); } x.stroke(); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; x.beginPath(); x.arc(C + Math.cos(a) * 141, C + Math.sin(a) * 141, 7, 0, 6.283); x.fill(); }
  GK.tex = new THREE.CanvasTexture(c); return GK.tex;
}
function gkCircle(site) {
  let o = GK.circles.get(site.id); if (o) return o;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: gkRuneTex(), transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(site.hall[0] + .5, site.hall[1] + .03, site.hall[2] + .5); m.renderOrder = 4; scene.add(m);
  o = { m, t: 0 }; GK.circles.set(site.id, o); return o;
}
function gkDropCircle(id) { const o = GK.circles.get(id); if (!o) return; scene.remove(o.m); o.m.material.dispose(); o.m.geometry.dispose(); GK.circles.delete(id); }
// ----- the Hollowhorn
{ const { key, name, id, ...helm } = ITEMS[I.iron_head]; defI('antler_crown', 'Antler Crown of the Hollowhorn', Object.assign(helm, { armor: (helm.armor || 2) + 1, adur: (helm.adur || 200) * 2, weight: 1 })); }
CB_ICON.antler_crown = p => { p('#e8e0c8', [5, 8, 6, 5]); p('#6a4a2a', [2, 2, 1, 5], [3, 5, 3, 1], [1, 3, 1, 1], [13, 2, 1, 5], [10, 5, 3, 1], [14, 3, 1, 1], [4, 3, 1, 2], [11, 3, 1, 2]); p('#ffb040', [6, 10, 1, 1], [9, 10, 1, 1]); p('#4a7a28', [5, 13, 6, 1]); };
MOBDEF.hollowhorn = { name: 'The Hollowhorn', hp: 220, hw: .55, h: 3.3, speed: 2.1, run: 4, kind: 'hostile', dmg: 7, drops: [['antler_crown', 1, 1], ['iron_ingot', 4, 7], ['rare_pelt', 1, 2]], col: [0x2a1c12, 0x3a5a20, 0xd8d0b8], snd: 55, boss: true };
const HH = { roots: [], spores: [], rings: [], geo: null, mat: null };
function hhRootMesh() {
  if (!HH.geo) { HH.geo = new THREE.ConeGeometry(.22, 1.7, 5); HH.geo.translate(0, .85, 0); HH.mat = new THREE.MeshLambertMaterial({ color: 0x4a3018, emissive: 0x2a0e00 }); }
  const m = new THREE.Mesh(HH.geo, HH.mat); m.frustumCulled = false; scene.add(m); return m;
}
// a root bursts up through the floor at x,z, standing on the first solid block below y
function hhRoot(x, y, z, dmg) {
  const w = game.w; let gy = Math.floor(y); for (let k = 0; k < 4 && !isOpq(w.get(Math.floor(x), gy - 1, Math.floor(z))); k++) gy--;
  if (isOpq(w.get(Math.floor(x), gy, Math.floor(z)))) return;
  const m = hhRootMesh(); m.position.set(x, gy, z); m.rotation.set((Math.random() - .5) * .5, Math.random() * 6.3, (Math.random() - .5) * .5); m.scale.set(1, .01, 1);
  HH.roots.push({ m, t: 0, x, y: gy, z, dmg, hit: false });
  for (let q = 0; q < 5; q++) gkFlame(x + (Math.random() - .5) * .6, gy + .1, z + (Math.random() - .5) * .6, (Math.random() - .5) * 1.5, 1 + Math.random() * 1.5, (Math.random() - .5) * 1.5, .12 + Math.random() * .1, .5, q < 2 ? 1 : 2);
}
function hhRoots(dt) {
  for (let i = HH.roots.length - 1; i >= 0; i--) {
    const r = HH.roots[i]; r.t += dt; const up = Math.min(1, r.t / .12), down = Math.max(0, (r.t - .9) / .35), s = Math.max(.01, up * (1 - down));
    r.m.scale.set(.6 + .4 * s, s * (1 + .1 * Math.sin(r.t * 30) * (1 - up)), .6 + .4 * s);
    if (!r.hit && r.t < .3 && !P.dead && Math.abs(P.pos.x - r.x) < .75 && Math.abs(P.pos.z - r.z) < .75 && P.pos.y < r.y + 1.4 && P.pos.y > r.y - 1) { r.hit = true; damage(r.dmg, 'mob', new THREE.Vector3(r.x, r.y, r.z)); P.vel.y = Math.max(P.vel.y, 6); }
    if (r.t > 1.25) { scene.remove(r.m); HH.roots.splice(i, 1); }
  }
}
// the line of roots it sends toward you when it lands from its leap
function hhRootLine(e) {
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, n = Math.min(14, Math.ceil(d) + 3);
  for (let k = 1; k <= n; k++) HH.rings.push({ delay: k * .07, x: e.pos.x + dx / d * k * 1.05, y: e.pos.y + 1, z: e.pos.z + dz / d * k * 1.05, line: true });
  sfx('boom'); tone(55, .8, 'sawtooth', .07, 35);
  if (!HH.told) { HH.told = 1; toast('Roots burst from the floor toward you: step aside'); }
}
// below half health: a ring of roots runs out along the floor from its feet; jump it
function hhRingStart(e) { HH.rings.push({ ring: true, x: e.pos.x, z: e.pos.z, y: e.pos.y + 1, r: .8, next: .8, hit: false }); tone(48, 1.2, 'sawtooth', .08, 30); sfx('boom'); if (!HH.toldRing) { HH.toldRing = 1; toast('Jump over the ring of roots'); } }
function hhRings(dt) {
  for (let i = HH.rings.length - 1; i >= 0; i--) {
    const r = HH.rings[i];
    if (r.line) { r.delay -= dt; if (r.delay <= 0) { hhRoot(r.x, r.y, r.z, 6); HH.rings.splice(i, 1); } continue; }
    r.r += dt * 5.5;
    while (r.next < r.r) { const n = Math.ceil(r.next * 2.2); for (let k = 0; k < n; k++) { const a = k / n * 6.283 + r.next; hhRoot(r.x + Math.cos(a) * r.next, r.y, r.z + Math.sin(a) * r.next, 5); } r.next += .9; }
    if (r.r > 10) HH.rings.splice(i, 1);
  }
}
// an amber spore pod: lobbed in an arc, bursts on landing in a cloud of embers and spores
function hhSporeThrow(e, n) {
  const o = gkHandPos(e, new THREE.Vector3()); tone(300, .3, 'triangle', .05, 120);
  for (let k = 0; k < n; k++) {
    const a = (k - (n - 1) / 2) * .35, dx = P.pos.x - o.x, dz = P.pos.z - o.z, d = Math.hypot(dx, dz) || 1, t = Math.max(.7, d / 10);
    const ca = Math.cos(a), sa = Math.sin(a), vx = (dx * ca - dz * sa) / t, vz = (dx * sa + dz * ca) / t, vy = (P.pos.y + .5 - o.y) / t + 9 * t / 2;
    HH.spores.push({ pos: o.clone(), vel: new THREE.Vector3(vx, vy, vz), life: 4 });
  }
}
function hhSpores(dt) {
  const w = game.w;
  for (let i = HH.spores.length - 1; i >= 0; i--) {
    const o = HH.spores[i]; o.life -= dt; o.vel.y -= 9 * dt; o.pos.addScaledVector(o.vel, dt);
    gkFlame(o.pos.x, o.pos.y, o.pos.z, 0, 0, 0, .34, .06, 1);
    if (Math.random() < .7) gkFlame(o.pos.x + (Math.random() - .5) * .3, o.pos.y + (Math.random() - .5) * .3, o.pos.z + (Math.random() - .5) * .3, (Math.random() - .5) * .4, .2, (Math.random() - .5) * .4, .14, .4, 2);
    const hitP = Math.abs(o.pos.x - P.pos.x) < .6 && Math.abs(o.pos.z - P.pos.z) < .6 && o.pos.y > P.pos.y - .2 && o.pos.y < P.pos.y + 2;
    if (hitP || o.life <= 0 || isOpq(w.get(Math.floor(o.pos.x), Math.floor(o.pos.y), Math.floor(o.pos.z)))) {
      sfx('boom'); for (let k = 0; k < 24; k++) { const a = Math.random() * 6.283, u = Math.random(), sp = 1.5 + Math.random() * 3; gkFlame(o.pos.x, o.pos.y + .2, o.pos.z, Math.cos(a) * sp, u * 2.5, Math.sin(a) * sp, .14 + Math.random() * .14, .5 + Math.random() * .5, k % 3 ? 2 : 1); }
      const d = Math.hypot(P.pos.x - o.pos.x, P.pos.y + .9 - o.pos.y, P.pos.z - o.pos.z); if (d < 2.3 && !P.dead) damage(d < 1.1 ? 6 : 3, 'mob', o.pos.clone());
      HH.spores.splice(i, 1);
    }
  }
}
function gkHand(e) { if (e._hand === undefined) { e._hand = null; e.mesh.traverse(o => { if (!e._hand && o.isBone && /RightHand$/.test(o.name)) e._hand = o; }); } return e._hand; }
function gkHandPos(e, v) { const h = gkHand(e); if (h) return h.getWorldPosition(v); return v.set(e.pos.x, e.pos.y + 2.2, e.pos.z); }
function hhFace(e) { e.yaw = Math.atan2(-(P.pos.x - e.pos.x), -(P.pos.z - e.pos.z)); }
function hhSetup(e) { if (!e.hh) { e.hh = { act: -1, kind: '', slamT: 4, sporeT: 7, ringT: 8, hitCd: 0, phase: 1, done: false }; e.aggro = 999; } }
function hhStart(e, kind) {
  const h = e.hh; h.act = 0; h.kind = kind; h.done = false;
  h.len = kind === 'slam' ? (typeof c3dOnce === 'function' && e.anim ? c3dOnce(e, 'cast', 2.4) || 2.4 : 2.4) : (typeof c3dOnce === 'function' && e.anim ? c3dOnce(e, 'attack', 1) || 1 : 1);
  if (kind === 'slam') { tone(80, .9, 'sawtooth', .06, 160); sfx('mob', 55); }
}
function hhBoss(e, dt) {
  const h = e.hh, d = MOBDEF.hollowhorn, dist = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z), can = !P.dead && !P.spectator && (game.mode === 'creative' || R().damage && R().hostiles !== false);
  h.hitCd -= dt;
  if (h.phase === 1 && e.hp < d.hp / 2) { h.phase = 2; toast('The Hollowhorn roars and its ember heart blazes'); sfx('boom'); tone(45, 1.6, 'sawtooth', .08, 90); }
  if (h.act >= 0) {
    h.act += dt; e.vel.x = e.vel.z = 0; hhFace(e); e.atkCd = 0;
    if (!h.done && h.act >= h.len * (h.kind === 'slam' ? .58 : .45)) { h.done = true; if (h.kind === 'slam') { hhRootLine(e); if (h.phase > 1) hhSporeThrow(e, 2); } else hhSporeThrow(e, h.phase > 1 ? 3 : 1); }
    if (h.act >= h.len) { h.act = -1; }
  } else if (can) {
    h.slamT -= dt; h.sporeT -= dt; h.ringT -= dt;
    if (h.phase > 1 && h.ringT <= 0 && dist < 9) { h.ringT = 7 + Math.random() * 3; hhRingStart(e); if (e.anim && typeof c3dOnce === 'function') c3dOnce(e, 'attack', .9); }
    else if (h.slamT <= 0 && dist > 2.5 && dist < 16 && cbSight(e)) { h.slamT = (h.phase > 1 ? 4.5 : 6.5) + Math.random() * 2; hhStart(e, 'slam'); }
    else if (h.sporeT <= 0 && dist > 4 && dist < 20 && cbSight(e)) { h.sporeT = (h.phase > 1 ? 4 : 6) + Math.random() * 2; hhStart(e, 'spore'); }
  }
  // the ember in its chest: drifting amber sparks and falling moss
  const chest = _gkP.set(e.pos.x, e.pos.y + e.h * .62, e.pos.z), heat = h.phase > 1 ? 2 : 1;
  if (Math.random() < dt * 14 * heat) gkFlame(chest.x + (Math.random() - .5) * .4, chest.y + (Math.random() - .5) * .4, chest.z + (Math.random() - .5) * .4, (Math.random() - .5) * .4, .6 + Math.random() * .6, (Math.random() - .5) * .4, .07 + Math.random() * .06, .6 + Math.random() * .5, 1);
  if (Math.random() < dt * 5) gkFlame(e.pos.x + (Math.random() - .5) * 1.2, e.pos.y + e.h * (.3 + Math.random() * .6), e.pos.z + (Math.random() - .5) * 1.2, 0, -.9, 0, .06, 1.2, 2);
  if (typeof mobLight === 'function') { const L = Math.max(mobLight(e), .55) * 1.15; for (const m of e.mats) { m.color.copy(m.userData.base).multiplyScalar(L); if (e.hurtT > 0) m.color.lerp(_gkC.setRGB(1, .15, .1), .6); } }
}
const _hhHurt = hurtMob;
hurtMob = function (e, dmg, from) {
  const r = _hhHurt(e, dmg, from);
  if (e.type === 'hollowhorn' && e.hh && e.hp > 0 && e.hh.act < 0 && e.hh.hitCd <= 0 && dmg >= 4 && typeof c3dOnce === 'function') { e.hh.hitCd = 3; c3dOnce(e, 'hit', .7); }
  return r;
};
const _hhModel = mobModel;
mobModel = function (type) { if (type !== 'hollowhorn') return _hhModel(type); return (typeof c3dMake === 'function' && c3dMake(type)) || cbHuman(type); };
const _gkUpdateMobs = updateMobs;
updateMobs = function (dt) {
  for (const e of mobs.slice()) if (e.type === 'goat_king') removeMob(e); // never left over from an older version
  const busy = mobs.filter(e => e.hh && e.hh.act >= 0);
  for (const e of busy) mobs.splice(mobs.indexOf(e), 1); // it stands its ground while it acts, the clip carries it
  _gkUpdateMobs(dt);
  for (const e of busy) if (e.hp > 0 && e.mesh.parent) { mobs.push(e); e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.yaw; if (e.anim) { e.anim.atkT -= dt; e.anim.mixer.update(dt); } }
  for (const e of mobs) if (e.type === 'hollowhorn') { hhSetup(e); hhBoss(e, dt); }
  if (!game.w) return;
  gkSanctums(dt); gksTick(dt); hhRings(dt); hhRoots(dt); hhSpores(dt); gkFxTick(dt);
};
// the throne halls and the entrance: rune circle and green fire on the braziers
function gkSanctums(dt) {
  const w = game.w; if (!w._dg) return;
  for (const site of w._dg.values()) {
    if (!site || !site.king) continue;
    const near = Math.hypot(P.pos.x - site.hall[0], P.pos.z - site.hall[2]) < 48 && Math.abs(P.pos.y - site.hall[1]) < 30;
    if (!near || !w.loaded(site.hall[0], site.hall[2]) || dgCleared(site)) { gkDropCircle(site.id); continue; }
    const c = gkCircle(site); c.t += dt; c.m.rotation.z = c.t * .12; c.m.material.opacity = .55 + .25 * Math.sin(c.t * 2.1);
    for (const b of site.fires) if (Math.random() < dt * 22) gkFlame(b[0] + .3 + Math.random() * .4, b[1] + .9, b[2] + .3 + Math.random() * .4, (Math.random() - .5) * .3, .8 + Math.random() * .8, (Math.random() - .5) * .3, .12 + Math.random() * .1, .5 + Math.random() * .4);
  }
}
const _gkLoad = cbLoadData;
cbLoadData = function (x) { _gkLoad(x); HH.spores.length = 0; HH.rings.length = 0; for (const r of HH.roots) scene.remove(r.m); HH.roots.length = 0; for (const id of [...GK.circles.keys()]) gkDropCircle(id); if (GK.life) GK.life.fill(0); };
// ===== The two stone wolves at the mouth of the Hollowhorn's crypts =====
// Its hunting hounds, carved in weathered, moss-patched granite, sitting up on their pedestals either side of the path and
// facing out across the forecourt. Nothing on them moves but the eyes and the head: walk near and their amber eyes light,
// and their heads turn slowly after you, within a limit, as you pass. Leave or get behind them and they settle back.
const GKS = new Map(), _gksA = new THREE.Vector3(), _gksUp = new THREE.Vector3(0, 1, 0), GKS_EYE = new THREE.Color(1, .62, .22);
function gksMake(at, yaw) {
  const o = typeof c3dMake === 'function' && c3dMake('stone_wolf'); if (!o) return null;
  const st = { pos: new THREE.Vector3(...at), h: 2, base: yaw, o, wake: 0, awake: false, look: [0, 0] };
  o.g.position.copy(st.pos); o.g.rotation.y = yaw; scene.add(o.g);
  const a = o.anim; if (a.mixer.stopAllAction) a.mixer.stopAllAction(); a.mixer.update(0);
  o.g.updateMatrixWorld(true); st.qh = a.bones.head && a.bones.head.quaternion.clone(); st.qn = a.bones.neck && a.bones.neck.quaternion.clone();
  for (const m of o.mats) if (m.emissive) m.emissive.setRGB(0, 0, 0);
  return st;
}
function gksDrop(id) { const l = GKS.get(id); if (!l) return; for (const st of l) { scene.remove(st.o.g); st.o.mats.forEach(m => m.dispose()); } GKS.delete(id); }
function gksTick(dt) {
  const w = game.w; if (!w || !w._dg) return;
  for (const site of w._dg.values()) {
    if (!site || !site.statues || !site.statues.length) continue;
    const near = Math.hypot(P.pos.x - site.sx, P.pos.z - site.sz) < 70;
    if (!near || !w.loaded(site.sx, site.sz)) { gksDrop(site.id); continue; }
    let l = GKS.get(site.id); if (!l) { l = site.statues.map(at => gksMake(at, Math.PI / 2)).filter(Boolean); if (!l.length) continue; GKS.set(site.id, l); }
    const asleep = false;
    for (const st of l) gksOne(st, dt, asleep);
  }
}
function gksOne(st, dt, asleep) {
  const o = st.o, a = o.anim, dx = P.pos.x - st.pos.x, dz = P.pos.z - st.pos.z, dist = Math.hypot(dx, dz);
  const toP = Math.atan2(-dx, -dz), rel = Math.atan2(Math.sin(toP - st.base), Math.cos(toP - st.base)); // where you are, from the way it faces
  const see = !P.dead && !P.spectator && !asleep && Math.abs(P.pos.y - st.pos.y) < 12;
  const want = see && (st.awake ? dist < 22 && Math.abs(rel) < 2 : dist < 15 && Math.abs(rel) < 1.6);
  if (want !== st.awake) { st.awake = want; if (want) { tone(55, .9, 'sawtooth', .035, 40); if (!GK.told.guards) { GK.told.guards = 1; toast('The stone wolves\' eyes follow you'); } } }
  st.wake += ((st.awake ? 1 : 0) - st.wake) * Math.min(1, dt * (st.awake ? 1.5 : .8));
  // the head eases toward you, never past .8 of a turn either way or .3 up and down, at a slow stone pace
  const ty = st.awake ? Math.max(-.8, Math.min(.8, rel)) : 0, tp = st.awake ? Math.max(-.3, Math.min(.3, Math.atan2(P.pos.y + 1.6 - (st.pos.y + 1.8), Math.max(1, dist)))) : 0;
  const ease = (cur, to) => { const d = to - cur, mx = .7 * dt; return cur + Math.max(-mx, Math.min(mx, d * Math.min(1, dt * 2.2))); };
  st.look[0] = ease(st.look[0], ty); st.look[1] = ease(st.look[1], tp);
  const B = a.bones; if (st.qh) B.head.quaternion.copy(st.qh); if (st.qn) B.neck.quaternion.copy(st.qn); o.g.updateMatrixWorld(true);
  const yaw = st.base + st.look[0]; _gksA.set(Math.cos(yaw), 0, -Math.sin(yaw));
  if (typeof c3dTurn === 'function' && B.head) { if (B.neck) c3dTurn(B.neck, _gksUp, st.look[0] * .35); c3dTurn(B.head, _gksUp, st.look[0] * (B.neck ? .65 : 1)); o.g.updateMatrixWorld(true); c3dTurn(B.head, _gksA, st.look[1]); }
  // stone in the world's light; only the eyes (the model's own glow map) light up, amber
  const L = (typeof mobLight === 'function' ? Math.max(mobLight(st) || 0, .25) : 1) * 1.1;
  for (const m of o.mats) { m.color.copy(m.userData.base).multiplyScalar(L); if (m.emissive) m.emissive.copy(GKS_EYE).multiplyScalar(.04 + 1.1 * st.wake); }
  // you can't walk through a statue
  if (dist < .75 && P.pos.y > st.pos.y - 1 && P.pos.y < st.pos.y + 2) { const k = (.75 - dist) / (dist || 1); P.pos.x += dx * k; P.pos.z += dz * k; }
}
const _gksLoad = cbLoadData;
cbLoadData = function (x) { _gksLoad(x); for (const id of [...GKS.keys()]) gksDrop(id); };
// ===== Creative mode: a pause-menu button that takes you to the nearest G.O.A.T. crypt, for testing =====
// Each press goes to the next crypt out from where you are. You land on the field in front of the two guardians.
function gkKingSites() {
  const w = game.w, rx0 = Math.floor(P.pos.x / DG.size), rz0 = Math.floor(P.pos.z / DG.size), out = [];
  for (let a = -10; a <= 10; a++) for (let b = -10; b <= 10; b++) { const s = dgSite(w, rx0 + a, rz0 + b); if (s && s.king) out.push(s); }
  return out.sort((p, q) => Math.hypot(p.sx - P.pos.x, p.sz - P.pos.z) - Math.hypot(q.sx - P.pos.x, q.sz - P.pos.z));
}
function gkGoKing() {
  const all = gkKingSites(); if (!all.length) { toast('No G.O.A.T. crypt within 1,600 blocks'); return; }
  const fresh = all.filter(s => !GK.visited || !GK.visited.has(s.id)); if (!fresh.length) GK.visited.clear();
  const s = (fresh.length ? fresh : all)[0]; (GK.visited || (GK.visited = new Set())).add(s.id);
  const x = s.sx - 7 + .5, z = s.sz + .5;
  $('pause').classList.add('hide'); game.state = 'loading'; $('loading').classList.remove('hide'); $('loadTxt').textContent = 'Travelling to a G.O.A.T. crypt';
  P.pos.set(x, WH, z); P.vel.set(0, 0, 0);
  const step = () => {
    stream(x, z, 30); const p = streamDone(x, z); $('loading').querySelector('i').style.width = Math.round(p * 100) + '%';
    if (p < 1) return requestAnimationFrame(step);
    let y = game.w.topAt(Math.floor(x), Math.floor(z)) + 1; while (y < WH - 2 && (isOpq(game.w.get(Math.floor(x), y, Math.floor(z))) || isOpq(game.w.get(Math.floor(x), y + 1, Math.floor(z))))) y++;
    P.pos.set(x, y + .01, z); P.vel.set(0, 0, 0); P.peakY = P.pos.y; P.yaw = -Math.PI / 2; P.pitch = 0;
    $('loading').classList.add('hide'); game.state = 'pause'; resume();
    toast('The crypt stairs are just past the two guardians. Press again for the next crypt');
  };
  step();
}
const _gkPause = pauseGame;
pauseGame = function () {
  const r = _gkPause.apply(this, arguments); let b = $('bGoKing');
  if (!b) { b = document.createElement('button'); b.className = 'btn'; b.id = 'bGoKing'; b.textContent = 'Go to a G.O.A.T. crypt'; b.onclick = gkGoKing; const after = $('bResume'); after.parentNode.insertBefore(b, after.nextSibling); }
  b.classList.toggle('hide', game.mode !== 'creative'); return r;
};
