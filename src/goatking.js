// ===== The G.O.A.T. King: a crypt boss of the player's own design =====
// A black goat king in gold-trimmed armour and a crown, who rules about half of the crypts from a throne hall with a
// green rune circle and green-fire braziers. Green flame licks around him all the time. His power move: he summons a
// ball of green flame in his hand and hurls it. Below half health he hurls three at once and sends out rings of green
// fire along the floor that you jump over. Killing him puts out his hidden flame (the crypt's saved record), unseals
// his chest and drops his crown, which you can wear.
{ const { key, name, id, ...helm } = ITEMS[I.iron_head]; defI('goat_crown', 'Crown of the G.O.A.T.', Object.assign(helm, { armor: (helm.armor || 2) + 1, adur: (helm.adur || 200) * 2, weight: 1 })); }
CB_ICON.goat_crown = p => { p('#d8a830', [3, 7, 10, 5]); p('#f0c848', [3, 4, 2, 3], [7, 3, 2, 4], [11, 4, 2, 3]); p('#5cff6a', [7, 8, 2, 2], [4, 9, 1, 1], [11, 9, 1, 1]); p('#8a6418', [3, 11, 10, 1]); };
MOBDEF.goat_king = { name: 'G.O.A.T. King', hp: 200, hw: .5, h: 2.6, speed: 2.3, run: 4.4, kind: 'hostile', dmg: 6, drops: [['goat_crown', 1, 1], ['iron_ingot', 4, 7], ['rare_pelt', 1, 2]], col: [0x1a1a1c, 0x141416, 0x2a2a2a], snd: 70, boss: true };
const GK = { fx: null, n: 420, i: 0, life: null, vel: null, col0: null, size: null, circles: new Map(), orbs: [], rings: [], told: {} };
const _gkV = new THREE.Vector3(), _gkM = new THREE.Matrix4(), _gkQ = new THREE.Quaternion(), _gkS = new THREE.Vector3(), _gkC = new THREE.Color(), _gkP = new THREE.Vector3();
const GK_HOT = new THREE.Color(.75, 1, .55), GK_COOL = new THREE.Color(.02, .32, .08);
// ----- green flame: one pool of small glowing cubes shared by the aura, the braziers, the orbs and the rings
function gkFx() {
  if (GK.fx) return GK.fx;
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }), GK.n);
  m.frustumCulled = false; m.renderOrder = 5; GK.life = new Float32Array(GK.n); GK.max = new Float32Array(GK.n); GK.pos = new Float32Array(GK.n * 3); GK.vel = new Float32Array(GK.n * 3); GK.size = new Float32Array(GK.n);
  _gkM.makeScale(0, 0, 0); for (let i = 0; i < GK.n; i++) { m.setMatrixAt(i, _gkM); m.setColorAt(i, GK_HOT); }
  scene.add(m); return GK.fx = m;
}
function gkFlame(x, y, z, vx, vy, vz, size, life) {
  gkFx(); const i = GK.i = (GK.i + 1) % GK.n;
  GK.pos[i * 3] = x; GK.pos[i * 3 + 1] = y; GK.pos[i * 3 + 2] = z; GK.vel[i * 3] = vx; GK.vel[i * 3 + 1] = vy; GK.vel[i * 3 + 2] = vz; GK.size[i] = size; GK.life[i] = GK.max[i] = life;
}
function gkFxTick(dt) {
  const m = GK.fx; if (!m) return; let any = false;
  for (let i = 0; i < GK.n; i++) {
    if (GK.life[i] <= 0) continue; any = true; GK.life[i] -= dt; const k = Math.max(0, GK.life[i] / GK.max[i]);
    GK.vel[i * 3 + 1] += dt * .8; for (let a = 0; a < 3; a++) GK.pos[i * 3 + a] += GK.vel[i * 3 + a] * dt;
    const s = GK.life[i] > 0 ? GK.size[i] * (.35 + .65 * k) : 0; _gkS.set(s, s, s); _gkP.set(GK.pos[i * 3], GK.pos[i * 3 + 1], GK.pos[i * 3 + 2]);
    _gkQ.setFromAxisAngle(_gkV.set(0, 1, 0), i + k * 2); m.setMatrixAt(i, _gkM.compose(_gkP, _gkQ, _gkS)); m.setColorAt(i, _gkC.copy(GK_COOL).lerp(GK_HOT, k * k));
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
// ----- the king himself
function gkHand(e) { if (e._hand === undefined) { e._hand = null; e.mesh.traverse(o => { if (!e._hand && o.isBone && /RightHand$/.test(o.name)) e._hand = o; }); } return e._hand; }
function gkHandPos(e, v) { const h = gkHand(e); if (h) return h.getWorldPosition(v); return v.set(e.pos.x - Math.cos(e.yaw) * .6, e.pos.y + 1.6, e.pos.z + Math.sin(e.yaw) * .6); }
function gkSetup(e) {
  if (e.gk) return; e.gk = { cast: -1, castT: 3.5, ringT: 8, hitCd: 0, phase: 1, thrown: false, fan: 1 }; e.aggro = 999;
  if (e.anim) for (const m of e.anim.eyes || []) { m.userData.base.setRGB(.45, 1, .5); m.userData.open = m.userData.base.clone(); if (m.emissive) m.emissive.setRGB(.25, .9, .3); }
}
function gkFace(e) { e.yaw = Math.atan2(-(P.pos.x - e.pos.x), -(P.pos.z - e.pos.z)); }
function gkCastStart(e) {
  const g = e.gk; g.cast = 0; g.thrown = false; g.fan = g.phase > 1 ? 3 : 1; g.len = typeof c3dOnce === 'function' && e.anim ? c3dOnce(e, 'cast', 1.7) || 1.7 : 1.7;
  tone(110, 1, 'sawtooth', .05, 330); tone(220, .9, 'sine', .04, 660, .1);
}
function gkThrow(e) {
  const g = e.gk, o = gkHandPos(e, new THREE.Vector3()); g.thrown = true; tone(520, .35, 'triangle', .06, 140);
  const tgt = _gkV.set(P.pos.x, P.pos.y + 1, P.pos.z), dist = o.distanceTo(tgt), sp = 13; tgt.addScaledVector(P.vel, dist / sp * .5);
  const base = tgt.clone().sub(o).normalize();
  for (let k = 0; k < g.fan; k++) {
    const a = (k - (g.fan - 1) / 2) * .32, v = base.clone().applyAxisAngle(_gkS.set(0, 1, 0), a).multiplyScalar(sp);
    GK.orbs.push({ pos: o.clone(), vel: v, life: 4, home: k === (g.fan - 1) / 2 ? .7 : 0, owner: e });
  }
}
function gkBoom(p, owner) {
  sfx('boom'); for (let k = 0; k < 26; k++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = 2 + Math.random() * 4; gkFlame(p.x, p.y, p.z, Math.cos(a) * s * Math.sqrt(1 - u * u), u * s + 1, Math.sin(a) * s * Math.sqrt(1 - u * u), .16 + Math.random() * .14, .4 + Math.random() * .4); }
  const d = Math.hypot(P.pos.x - p.x, P.pos.y + .9 - p.y, P.pos.z - p.z); if (d < 2.4 && !P.dead) damage(d < 1.1 ? 7 : 4, 'mob', p.clone());
}
function gkOrbs(dt) {
  const w = game.w;
  for (let i = GK.orbs.length - 1; i >= 0; i--) {
    const o = GK.orbs[i]; o.life -= dt;
    if (o.home > 0) { o.home -= dt; const want = _gkV.set(P.pos.x - o.pos.x, P.pos.y + 1 - o.pos.y, P.pos.z - o.pos.z).normalize().multiplyScalar(o.vel.length()); o.vel.lerp(want, Math.min(1, dt * 2.2)); }
    o.pos.addScaledVector(o.vel, dt);
    for (let k = 0; k < 3; k++) gkFlame(o.pos.x + (Math.random() - .5) * .35, o.pos.y + (Math.random() - .5) * .35, o.pos.z + (Math.random() - .5) * .35, (Math.random() - .5) * .6, .3, (Math.random() - .5) * .6, .2 + Math.random() * .12, .3 + Math.random() * .2);
    gkFlame(o.pos.x, o.pos.y, o.pos.z, 0, 0, 0, .42, .06);
    const hitP = Math.abs(o.pos.x - P.pos.x) < .6 && Math.abs(o.pos.z - P.pos.z) < .6 && o.pos.y > P.pos.y - .2 && o.pos.y < P.pos.y + 2;
    if (hitP || o.life <= 0 || isOpq(w.get(Math.floor(o.pos.x), Math.floor(o.pos.y), Math.floor(o.pos.z)))) { gkBoom(o.pos, o.owner); GK.orbs.splice(i, 1); }
  }
}
// a ring of green fire runs out along the floor from his feet: jump it
function gkRingStart(e) {
  GK.rings.push({ x: e.pos.x, z: e.pos.z, y: e.pos.y, r: .8, hit: false }); tone(70, 1, 'sawtooth', .07, 40); sfx('boom');
  if (!GK.told.ring) { GK.told.ring = 1; toast('Jump over the ring of green fire'); }
}
function gkRings(dt) {
  for (let i = GK.rings.length - 1; i >= 0; i--) {
    const r = GK.rings[i]; r.r += dt * 6.5; const n = Math.ceil(r.r * 3.2);
    for (let k = 0; k < n; k++) if (Math.random() < .45) { const a = Math.random() * 6.283; gkFlame(r.x + Math.cos(a) * r.r, r.y + .15, r.z + Math.sin(a) * r.r, 0, 1.4 + Math.random(), 0, .18 + Math.random() * .1, .35); }
    const d = Math.hypot(P.pos.x - r.x, P.pos.z - r.z);
    if (!r.hit && Math.abs(d - r.r) < .6 && P.pos.y < r.y + .7 && !P.dead) { r.hit = true; damage(5, 'mob', new THREE.Vector3(r.x, r.y, r.z)); }
    if (r.r > 11) GK.rings.splice(i, 1);
  }
}
function gkAura(e, dt) {
  const k = e.gk.phase > 1 ? 1.6 : 1, n = Math.random() < dt * 40 * k ? 2 : 1;
  for (let q = 0; q < n; q++) {
    const a = Math.random() * 6.283, r = .45 + Math.random() * .45, y = Math.random() * e.h * .85;
    gkFlame(e.pos.x + Math.cos(a) * r, e.pos.y + y, e.pos.z + Math.sin(a) * r, Math.cos(a) * .2, .7 + Math.random() * .9, Math.sin(a) * .2, .08 + Math.random() * .08, .45 + Math.random() * .5);
  }
  if (e.gk.cast >= 0 && !e.gk.thrown) { // the orb gathers in his hand
    const h = gkHandPos(e, _gkP), g = Math.min(1, e.gk.cast / (e.gk.len * .55));
    for (let q = 0; q < 3; q++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, rr = .5 * (1.2 - g); gkFlame(h.x + Math.cos(a) * rr, h.y + u * rr, h.z + Math.sin(a) * rr, -Math.cos(a) * rr * 2, -u * rr * 2 + .2, -Math.sin(a) * rr * 2, .1 + g * .12, .25); }
    gkFlame(h.x, h.y, h.z, 0, 0, 0, .12 + g * .32, .05);
  }
}
function gkKing(e, dt) {
  const g = e.gk, d = MOBDEF.goat_king, dist = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z), can = !P.dead && !P.spectator && (game.mode === 'creative' || R().damage && R().hostiles !== false);
  g.hitCd -= dt;
  if (g.phase === 1 && e.hp < d.hp / 2) { g.phase = 2; toast("The G.O.A.T. King's green fire burns hotter"); sfx('boom'); tone(60, 1.4, 'sawtooth', .07, 120); }
  if (g.cast >= 0) {
    g.cast += dt; e.vel.x = e.vel.z = 0; gkFace(e); e.atkCd = 0;
    if (!g.thrown && g.cast >= g.len * .55) gkThrow(e);
    if (g.cast >= g.len) { g.cast = -1; g.castT = (g.phase > 1 ? 3.2 : 5) + Math.random() * 2; }
  } else if (can) {
    g.castT -= dt; g.ringT -= dt;
    if (g.phase > 1 && g.ringT <= 0 && dist < 9) { g.ringT = 7 + Math.random() * 3; gkRingStart(e); if (e.anim && typeof c3dOnce === 'function') c3dOnce(e, 'attack', .9); }
    else if (g.castT <= 0 && dist > 3.5 && dist < 22 && cbSight(e)) gkCastStart(e);
  }
  gkAura(e, dt);
  // he carries his own green light: never darker than his flame
  if (typeof mobLight === 'function') { const L = Math.max(mobLight(e), .7) * 1.25; for (const m of e.mats) { m.color.copy(m.userData.base).multiplyScalar(L); if (e.hurtT > 0) m.color.lerp(_gkC.setRGB(1, .15, .1), .6); } }
}
const _gkHurt = hurtMob;
hurtMob = function (e, dmg, from) {
  const r = _gkHurt(e, dmg, from);
  if (e.type === 'goat_king' && e.gk && e.hp > 0 && e.gk.cast < 0 && e.gk.hitCd <= 0 && dmg >= 4 && typeof c3dOnce === 'function') { e.gk.hitCd = 3; c3dOnce(e, 'hit', .7); }
  return r;
};
const _gkModel = mobModel;
mobModel = function (type) { if (type !== 'goat_king') return _gkModel(type); return (typeof c3dMake === 'function' && c3dMake(type)) || cbHuman(type); };
const _gkUpdateMobs = updateMobs;
updateMobs = function (dt) {
  const casting = mobs.filter(e => e.gk && e.gk.cast >= 0);
  for (const e of casting) mobs.splice(mobs.indexOf(e), 1); // he stands still while he casts, the clip carries him
  _gkUpdateMobs(dt);
  for (const e of casting) if (e.hp > 0 && e.mesh.parent) { mobs.push(e); e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.yaw; if (e.anim) { e.anim.atkT -= dt; e.anim.mixer.update(dt); } }
  for (const e of mobs) if (e.type === 'goat_king') { gkSetup(e); gkKing(e, dt); }
  if (!game.w) return;
  gkSanctums(dt); gksTick(dt); gkOrbs(dt); gkRings(dt); gkFxTick(dt);
};
// the throne halls: rune circle and green fire on the braziers while the king reigns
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
cbLoadData = function (x) { _gkLoad(x); GK.orbs.length = 0; GK.rings.length = 0; for (const id of [...GK.circles.keys()]) gkDropCircle(id); if (GK.life) GK.life.fill(0); };
// ===== The stone gargoyles at the stair mouth of the G.O.A.T. King's crypts =====
// Two still statues of the king himself on pedestals, in weathered grey stone, holding his power-move pose. Nothing on them moves
// but the eyes and the head: walk near and their eyes light green, and their heads turn slowly after you, within a limit, as you pass.
// Leave or get behind them and the heads ease back to the front and the eyes go dark. The king's defeat puts them to sleep for good.
const GKS = new Map(), _gksA = new THREE.Vector3(), _gksUp = new THREE.Vector3(0, 1, 0);
const GKS_STONE = '#include <color_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(.299, .587, .114)); vec3 st = vec3(.2 + l * .5, .2 + l * .49, .18 + l * .44) * (.72 + l * .5); diffuseColor.rgb = mix(diffuseColor.rgb, st, uStone); }';
function gksMake(at, yaw) {
  const o = typeof c3dMake === 'function' && c3dMake('goat_king'); if (!o) return null;
  const st = { pos: new THREE.Vector3(...at), h: 2.6, base: yaw, o, wake: 0, awake: false, look: [0, 0] };
  for (const m of o.mats) {
    const eye = o.anim.eyes.includes(m); m.userData.stone = { value: eye ? 0 : 1 };
    // stone everywhere; the model's own green glow is kept only on the eyes (a small box at the front of the face)
    m.onBeforeCompile = sh => {
      sh.uniforms.uStone = m.userData.stone;
      sh.vertexShader = 'varying vec3 vGkP;\n' + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\nvGkP = position;');
      sh.fragmentShader = 'uniform float uStone;\nvarying vec3 vGkP;\n' + sh.fragmentShader.replace('#include <color_fragment>', GKS_STONE)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= step(.62, vGkP.y) * step(vGkP.y, .73) * step(.48, vGkP.z) * step(abs(vGkP.x - .09), .16);');
    };
    m.customProgramCacheKey = () => 'gkstone'; m.needsUpdate = true; if (m.emissive) m.emissive.setRGB(0, 0, 0);
  }
  o.g.position.copy(st.pos); o.g.rotation.y = yaw; scene.add(o.g);
  // one still pose, taken once: the king raising his green fire
  const a = o.anim; a.mixer.stopAllAction(); const pose = a.act.cast || a.act.idle;
  if (pose) { pose.reset().play(); pose.time = (a.act.cast ? .3 : .2) * pose.getClip().duration; pose.paused = true; a.mixer.update(0); }
  o.g.updateMatrixWorld(true); st.qh = a.bones.head && a.bones.head.quaternion.clone(); st.qn = a.bones.neck && a.bones.neck.quaternion.clone();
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
    const asleep = dgCleared(site);
    for (const st of l) gksOne(st, dt, asleep);
  }
}
function gksOne(st, dt, asleep) {
  const o = st.o, a = o.anim, dx = P.pos.x - st.pos.x, dz = P.pos.z - st.pos.z, dist = Math.hypot(dx, dz);
  const toP = Math.atan2(-dx, -dz), rel = Math.atan2(Math.sin(toP - st.base), Math.cos(toP - st.base)); // where you are, from the way it faces
  const see = !P.dead && !P.spectator && !asleep && Math.abs(P.pos.y - st.pos.y) < 12;
  const want = see && (st.awake ? dist < 22 && Math.abs(rel) < 2 : dist < 15 && Math.abs(rel) < 1.6);
  if (want !== st.awake) { st.awake = want; if (want) { tone(55, .9, 'sawtooth', .035, 40); if (!GK.told.guards) { GK.told.guards = 1; toast('The gargoyles\' eyes follow you'); } } }
  st.wake += ((st.awake ? 1 : 0) - st.wake) * Math.min(1, dt * (st.awake ? 1.5 : .8));
  // the head eases toward you, never past .8 of a turn either way or .3 up and down, at a slow stone pace
  const ty = st.awake ? Math.max(-.8, Math.min(.8, rel)) : 0, tp = st.awake ? Math.max(-.3, Math.min(.3, Math.atan2(P.pos.y + 1.6 - (st.pos.y + 2.4), Math.max(1, dist)))) : 0;
  const ease = (cur, to) => { const d = to - cur, mx = .7 * dt; return cur + Math.max(-mx, Math.min(mx, d * Math.min(1, dt * 2.2))); };
  st.look[0] = ease(st.look[0], ty); st.look[1] = ease(st.look[1], tp);
  const B = a.bones; if (st.qh) B.head.quaternion.copy(st.qh); if (st.qn) B.neck.quaternion.copy(st.qn); o.g.updateMatrixWorld(true);
  const yaw = st.base + st.look[0]; _gksA.set(Math.cos(yaw), 0, -Math.sin(yaw));
  if (typeof c3dTurn === 'function') { c3dTurn(B.neck, _gksUp, st.look[0] * .35); c3dTurn(B.head, _gksUp, st.look[0] * .65); o.g.updateMatrixWorld(true); c3dTurn(B.head, _gksA, st.look[1]); }
  // weathered stone in the world's light; only the eyes glow
  const L = (typeof mobLight === 'function' ? Math.max(mobLight(st) || 0, .25) : 1) * 1.1;
  for (const m of o.mats) {
    if (a.eyes.includes(m)) { m.color.setRGB(.25 + .55 * st.wake, .45 + .55 * st.wake, .25 + .4 * st.wake); if (m.emissive) m.emissive.setRGB(.1 + .3 * st.wake, .35 + .65 * st.wake, .12 + .3 * st.wake); }
    else { m.color.copy(m.userData.base).multiplyScalar(L); if (m.emissive) m.emissive.setRGB(.08 + .3 * st.wake, .3 + .7 * st.wake, .1 + .3 * st.wake); }
  }
  // you can't walk through a statue
  if (dist < .75 && P.pos.y > st.pos.y - 1 && P.pos.y < st.pos.y + 2.6) { const k = (.75 - dist) / (dist || 1); P.pos.x += dx * k; P.pos.z += dz * k; }
}
const _gksLoad = cbLoadData;
cbLoadData = function (x) { _gksLoad(x); for (const id of [...GKS.keys()]) gksDrop(id); };
// ===== Creative mode: a pause-menu button that takes you to the nearest G.O.A.T. King crypt, for testing =====
// Each press goes to the next crypt out from where you are. You land on the field in front of the two guardians.
function gkKingSites() {
  const w = game.w, rx0 = Math.floor(P.pos.x / DG.size), rz0 = Math.floor(P.pos.z / DG.size), out = [];
  for (let a = -10; a <= 10; a++) for (let b = -10; b <= 10; b++) { const s = dgSite(w, rx0 + a, rz0 + b); if (s && s.king) out.push(s); }
  return out.sort((p, q) => Math.hypot(p.sx - P.pos.x, p.sz - P.pos.z) - Math.hypot(q.sx - P.pos.x, q.sz - P.pos.z));
}
function gkGoKing() {
  const all = gkKingSites(); if (!all.length) { toast('No G.O.A.T. King crypt within 1,600 blocks'); return; }
  const fresh = all.filter(s => !GK.visited || !GK.visited.has(s.id)); if (!fresh.length) GK.visited.clear();
  const s = (fresh.length ? fresh : all)[0]; (GK.visited || (GK.visited = new Set())).add(s.id);
  const x = s.sx - 7 + .5, z = s.sz + .5;
  $('pause').classList.add('hide'); game.state = 'loading'; $('loading').classList.remove('hide'); $('loadTxt').textContent = 'Travelling to a G.O.A.T. King crypt';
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
  if (!b) { b = document.createElement('button'); b.className = 'btn'; b.id = 'bGoKing'; b.textContent = 'Go to a G.O.A.T. King crypt'; b.onclick = gkGoKing; const after = $('bResume'); after.parentNode.insertBefore(b, after.nextSibling); }
  b.classList.toggle('hide', game.mode !== 'creative'); return r;
};
