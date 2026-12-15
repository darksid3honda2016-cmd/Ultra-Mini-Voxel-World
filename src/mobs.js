// ===== Creatures: definitions, models, AI, spawning, combat; explosions =====
const MOBDEF = {
  deer: { name: 'Deer', hp: 8, hw: .35, h: 1.3, speed: 2.4, run: 6.2, kind: 'passive', drops: [['raw_meat', 1, 2], ['hide', 1, 1]], col: [0x9a6a3e, 0xe8d8bc, 0x3a2a1a], snd: 520 },
  boar: { name: 'Boar', hp: 12, hw: .4, h: .9, speed: 2.2, run: 5.2, kind: 'neutral', dmg: 3, drops: [['raw_meat', 2, 3], ['hide', 1, 1]], col: [0x5a4034, 0x3a2a22, 0xe8e0d0], snd: 160 },
  wolf: { name: 'Wolf', hp: 14, hw: .35, h: .95, speed: 2.6, run: 6.4, kind: 'predator', dmg: 3, drops: [['bone', 1, 2], ['hide', 1, 1]], col: [0x8a8a8e, 0xd0d0d0, 0x222222], snd: 300 },
  husk: { name: 'Husk', hp: 20, hw: .3, h: 1.85, speed: 2.5, run: 3.6, kind: 'hostile', dmg: 3, drops: [['bone', 1, 2], ['flint', 0, 1], ['fiber', 0, 2]], col: [0x5c6e48, 0x3a3428, 0xff5020], snd: 90 },
  crawler: { name: 'Cave crawler', hp: 12, hw: .45, h: .6, speed: 3.2, run: 4.6, kind: 'hostile', dmg: 2, drops: [['bone', 1, 1], ['fiber', 1, 3], ['coal', 0, 2]], col: [0x2e2a30, 0x4a3e50, 0xb0ff60], snd: 700 },
  warden: { name: 'Shrine warden', hp: 90, hw: .55, h: 2.6, speed: 2.1, run: 3.3, kind: 'hostile', dmg: 6, drops: [['ember_core', 1, 1], ['iron_ingot', 3, 5]], col: [0x6a6258, 0x3a352e, 0xffa030], snd: 60, boss: true },
};
const mobs = [];
const mobGeo = new THREE.BoxGeometry(1, 1, 1);
function mobModel(type) {
  const r3 = typeof c3dMake === 'function' && c3dMake(type); if (r3) return r3;
  const d = MOBDEF[type], g = new THREE.Group(), parts = { legs: [] }, mats = [];
  const M = c => { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.base = new THREE.Color(c); mats.push(m); return m; };
  const box = (w, h, dd, x, y, z, c, par) => { const m = new THREE.Mesh(mobGeo, M(c)); m.scale.set(w, h, dd); m.position.set(x, y, z); m.layers.enable(2); (par || g).add(m); return m; };
  const leg = (w, h, x, z, c) => { const p = new THREE.Group(); p.position.set(x, h, z); const m = box(w, h, w, 0, -h / 2, 0, c, p); g.add(p); parts.legs.push(p); return p; };
  const [a, b, e] = d.col;
  if (type === 'deer') { box(.5, .5, 1.0, 0, .95, 0, a); const hd = new THREE.Group(); hd.position.set(0, 1.25, -.5); g.add(hd); box(.28, .5, .28, 0, .1, 0, a, hd); box(.26, .24, .42, 0, .32, -.18, a, hd); box(.06, .06, .06, .1, .36, -.3, e, hd); box(.06, .06, .06, -.1, .36, -.3, e, hd); box(.04, .3, .04, .1, .6, -.1, b, hd); box(.04, .3, .04, -.1, .6, -.1, b, hd); box(.2, .2, .04, .16, .72, -.1, b, hd); box(.2, .2, .04, -.16, .72, -.1, b, hd); parts.head = hd; box(.3, .12, .3, 0, .78, .48, b); for (const [x, z] of [[.17, -.38], [-.17, -.38], [.17, .38], [-.17, .38]]) leg(.12, .72, x, z, a); }
  if (type === 'boar') { box(.62, .55, 1.0, 0, .62, 0, a); const hd = new THREE.Group(); hd.position.set(0, .66, -.55); g.add(hd); box(.46, .42, .36, 0, 0, -.1, a, hd); box(.26, .2, .16, 0, -.06, -.34, 0x8a6a5a, hd); box(.05, .16, .05, .15, .02, -.38, e, hd); box(.05, .16, .05, -.15, .02, -.38, e, hd); box(.06, .06, .02, .14, .1, -.3, 0x111111, hd); box(.06, .06, .02, -.14, .1, -.3, 0x111111, hd); parts.head = hd; box(.3, .12, .6, 0, .94, 0, b); for (const [x, z] of [[.2, -.32], [-.2, -.32], [.2, .32], [-.2, .32]]) leg(.14, .38, x, z, b); }
  if (type === 'wolf') { box(.42, .42, .9, 0, .66, 0, a); const hd = new THREE.Group(); hd.position.set(0, .82, -.5); g.add(hd); box(.36, .32, .3, 0, 0, 0, a, hd); box(.18, .16, .2, 0, -.06, -.22, b, hd); box(.08, .14, .06, .11, .22, .06, a, hd); box(.08, .14, .06, -.11, .22, .06, a, hd); box(.06, .05, .02, .09, .06, -.16, 0xffd040, hd); box(.06, .05, .02, -.09, .06, -.16, 0xffd040, hd); parts.head = hd; box(.12, .12, .4, 0, .8, .58, a).rotation.x = .5; for (const [x, z] of [[.13, -.32], [-.13, -.32], [.13, .32], [-.13, .32]]) leg(.12, .46, x, z, a); }
  if (type === 'husk' || type === 'warden') {
    const s = type === 'warden' ? 1.4 : 1; const body = new THREE.Group(); body.scale.setScalar(s); g.add(body);
    box(.5, .7, .3, 0, 1.1, 0, b, body); const hd = new THREE.Group(); hd.position.set(0, 1.62, 0); body.add(hd); box(.44, .44, .44, 0, 0, 0, a, hd); box(.09, .07, .02, .11, .02, -.23, e, hd); box(.09, .07, .02, -.11, .02, -.23, e, hd); if (type === 'warden') { box(.08, .3, .08, .18, .3, 0, 0x2a2622, hd); box(.08, .3, .08, -.18, .3, 0, 0x2a2622, hd); box(.6, .1, .4, 0, 1.45, 0, 0x2a2622, body); } parts.head = hd;
    for (const x of [.34, -.34]) { const p = new THREE.Group(); p.position.set(x, 1.42, 0); box(.18, .7, .18, 0, -.3, 0, a, p); body.add(p); parts.legs.push(p); p.rotation.x = -1.3; }
    for (const x of [.13, -.13]) { const p = new THREE.Group(); p.position.set(x, .76, 0); box(.2, .76, .22, 0, -.38, 0, b, p); body.add(p); parts.legs.push(p); }
  }
  if (type === 'crawler') { box(.8, .34, .8, 0, .36, 0, a); box(.5, .3, .5, 0, .5, .3, b); const hd = new THREE.Group(); hd.position.set(0, .38, -.46); g.add(hd); box(.4, .28, .26, 0, 0, 0, a, hd); for (const x of [-.12, -.04, .04, .12]) box(.05, .05, .02, x, .06, -.14, e, hd); parts.head = hd; for (const z of [-.25, 0, .25]) for (const sx of [1, -1]) { const p = new THREE.Group(); p.position.set(sx * .38, .4, z); box(.6, .07, .07, sx * .28, -.04, 0, b, p); g.add(p); p.rotation.z = sx * -.55; parts.legs.push(p); } }
  // the block models move on the shared auto-rig (rig.js); the husk's and warden's first two limbs are arms
  if (!parts.legs.length) return { g, parts, mats };
  return RIG.attach({ g, parts, mats }, type, type === 'husk' || type === 'warden' ? { roles: { leg0: 'arm', leg1: 'arm' }, stride: .7, armSwing: .1 } : type === 'crawler' ? { legAxis: 'y', stride: .6 } : null);
}
function spawnMob(type, x, y, z, opt = {}) {
  const d = MOBDEF[type], m = mobModel(type);
  const e = Object.assign({ type, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(), hw: d.hw, h: d.h, step: true, hp: d.hp, yaw: Math.random() * 6.28, state: 'idle', t: 0, atkCd: 1, hurtT: 0, walk: 0, mesh: m.g, parts: m.parts, mats: m.mats, anim: m.anim || null, flee: 0, aggro: 0, home: null }, opt);
  scene.add(m.g); mobs.push(e); return e;
}
function removeMob(e) { const i = mobs.indexOf(e); if (i >= 0) mobs.splice(i, 1); scene.remove(e.mesh); e.mats.forEach(m => m.dispose()); }
// Every creature's shaders are built while the world loads, and one set of its materials is kept, so the first time a
// creature walks into view (or comes back after the last one left) the game doesn't stall to build them.
const MOB_KEEP = new Map();
function prewarmMobs() {
  if (!renderer || !scene || !camera) return; const g = new THREE.Group(), got = [];
  for (const t in MOBDEF) { let m; try { m = mobModel(t); } catch (e) { continue; } if (!m || !m.g) continue; g.add(m.g); got.push([t, m.mats || []]); }
  g.position.set(camera.position.x, -500, camera.position.z); scene.add(g); g.updateMatrixWorld(true);
  try { renderer.compile(scene, camera); } catch (e) { }
  scene.remove(g);
  // and their shadow shader (skinned creatures get their own copy): draw them once into the shadow map, which the next shadow pass redraws anyway
  if (typeof matShM !== 'undefined' && matShM && shadowRT && shadowCam) try {
    g.traverse(o => { if (o.isMesh || o.isSkinnedMesh) o.frustumCulled = false; });
    const ts = new THREE.Scene(), lm = shadowCam.layers.mask; ts.add(g); ts.overrideMaterial = matShM; shadowCam.layers.set(2);
    renderer.setRenderTarget(shadowRT); renderer.render(ts, shadowCam); renderer.setRenderTarget(null); shadowCam.layers.mask = lm; ts.remove(g);
  } catch (e) { renderer.setRenderTarget(null); } for (const [t, mats] of got) { const old = MOB_KEEP.get(t); MOB_KEEP.set(t, mats); if (old) old.forEach(m => m.dispose()); }
}
function clearMobs() { while (mobs.length) removeMob(mobs[0]); if (typeof c3dClearCorpses === 'function') c3dClearCorpses(); }
const _v = new THREE.Vector3();
function pickMob(o, d, maxT) {
  let best = null, bt = maxT;
  for (const e of mobs) { const h = rayBox(o, d, [e.pos.x - e.hw - .1, e.pos.y, e.pos.z - e.hw - .1, e.pos.x + e.hw + .1, e.pos.y + e.h, e.pos.z + e.hw + .1]); if (h && h.t < bt) { bt = h.t; best = e; } }
  return best;
}
function attackMob(e) {
  const it = heldItem(); let dmg = (it && it.tool ? it.tool.dmg : 1) * (1 + gearStats().dmg / 100); if (game.mode === 'creative') dmg = 99;
  if (P.vel.y < -1 && !P.onGround) dmg *= 1.4; // falling strike
  hurtMob(e, dmg, P.pos); hitMarker(e.hp <= 0); if (it && it.tool) wearTool();
  const crit = dmg >= 7 || (P.vel.y < -1 && !P.onGround), sharp = it && it.tool && (it.tool.type === 'sword' || it.tool.type === 'spear'), W = sharp ? SLASH_WORDS : HIT_WORDS;
  comicPop(e.pos.x, e.pos.y + e.h + .25, e.pos.z, e.hp <= 0 ? 'K.O.!' : crit ? 'KRAKOOM!' : W[Math.floor(Math.random() * W.length)], e.hp <= 0 ? 'ko' : crit ? 'crit' : 'hit');
  if (game.mode !== 'creative') comicPop(e.pos.x + .3, e.pos.y + e.h * .6, e.pos.z, '-' + Math.round(dmg), 'dmg');
  if (R().hunger) P.hunger = Math.max(0, P.hunger - .08);
}
function hurtMob(e, dmg, from) {
  e.hp -= dmg; e.hurtT = .3; sfx('hit'); sfx('mob', MOBDEF[e.type].snd);
  burst(e.pos.x, e.pos.y + e.h * .6, e.pos.z, [150, 20, 20], 6, 2.4, .08, .6);
  if (from) { _v.subVectors(e.pos, from).setY(0).normalize(); const kb = MOBDEF[e.type].boss ? 2 : 6; e.vel.x += _v.x * kb; e.vel.z += _v.z * kb; e.vel.y = Math.max(e.vel.y, MOBDEF[e.type].boss ? 2 : 5); }
  const d = MOBDEF[e.type]; if (d.kind === 'passive') e.flee = 6; else e.aggro = 20;
  if (e.hp <= 0) killMob(e, true);
}
function killMob(e, byPlayer) {
  const d = MOBDEF[e.type];
  burst(e.pos.x, e.pos.y + e.h / 2, e.pos.z, [200, 200, 200], 18, 3, .12, .9);
  if (byPlayer) { if (!R().unlimited || true) for (const [k, a, b] of d.drops) { const n = a + Math.floor(Math.random() * (b - a + 1)); if (n > 0) spawnDrop(e.pos.x, e.pos.y + .5, e.pos.z, I[k], n, 0, true); } game.stats.kills++; objEvent('kill', e.type); if (d.boss) { sfx('win'); if (!e.dg && !e.sg) toast('The ' + (e.type === 'warden' ? 'warden' : d.name) + ' falls'); } }
  if (!(e.anim && c3dCorpse(e))) removeMob(e);
}
function canStand(x, y, z) { const w = game.w; return !isOpq(w.get(x, y, z)) && !isOpq(w.get(x, y + 1, z)) && !isLiquid(w.get(x, y, z)) && isOpq(w.get(x, y - 1, z)); }
let spawnT = 0;
function spawnTick(dt) {
  spawnT -= dt; if (spawnT > 0) return; spawnT = .8;
  const w = game.w, cr = R(), cap = MOBILE ? 10 : 16;
  // despawn far
  for (const e of [...mobs]) { const dd = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z); if (dd > game.R * CS + 20 && !e.persist) removeMob(e); else if (!w.loaded(Math.floor(e.pos.x), Math.floor(e.pos.z)) && !e.persist) removeMob(e); }
  if (mobs.filter(e => !e.persist).length >= cap) return;
  const night = game.dayF < .3, hostOK = cr.hostiles !== false && !(game.safeT > 0) && mobs.filter(e => MOBDEF[e.type].kind === 'hostile' || MOBDEF[e.type].kind === 'predator').length < 5;
  const ang = Math.random() * 6.283, dist = 28 + Math.random() * 16, x = Math.floor(P.pos.x + Math.cos(ang) * dist), z = Math.floor(P.pos.z + Math.sin(ang) * dist);
  if (!w.loaded(x, z)) return;
  if (Math.random() < .5) { // surface
    const y = w.topAt(x, z) + 1; if (y < 2 || !canStand(x, y, z)) return; const ground = w.get(x, y - 1, z), bio = w.biomeAt(x, z), lit = w.blockLightAt(x + .5, y + .5, z + .5) > .3;
    const count = t => mobs.filter(e => e.type === t).length;
    if (night && hostOK && !lit && !nearBase(x, z)) { if ((bio === 'forest' || bio === 'taiga' || bio === 'tundra') && Math.random() < .3 && count('wolf') < 2) spawnMob('wolf', x + .5, y, z + .5); else if (count('husk') < 3) spawnMob('husk', x + .5, y, z + .5); }
    else if (!night && (ground === B.grass || ground === B.snow) && Math.random() < .55) { const t = bio === 'forest' && Math.random() < .5 ? 'boar' : bio === 'taiga' && Math.random() < .4 && hostOK ? 'wolf' : 'deer'; if (count(t) < 4) { spawnMob(t, x + .5, y, z + .5); if (t === 'deer' && Math.random() < .5 && canStand(x + 1, y, z)) spawnMob('deer', x + 1.5, y, z + .5); } }
  } else if (hostOK) { // caves
    const yy = Math.floor(P.pos.y) + Math.floor(Math.random() * 16) - 8;
    for (let y = yy; y > yy - 8 && y > 2; y--) if (canStand(x, y, z) && w.skyAt(x, y, z) < .2 && w.blockLightAt(x + .5, y + .5, z + .5) < .2) { if (mobs.filter(e => e.type === 'crawler').length < 3) spawnMob('crawler', x + .5, y, z + .5); break; }
  }
}
function mobLight(e) { const w = game.w, x = Math.floor(e.pos.x), y = Math.floor(e.pos.y + e.h * .7), z = Math.floor(e.pos.z); return clamp(Math.max(w.skyAt(x, y, z) * (.12 + .88 * game.dayL), w.blockLightAt(e.pos.x, e.pos.y + 1, e.pos.z) * 1.1, .06), 0, 1); }
// ----- getting around: look ahead, turn toward a clear way, follow walls, and get unstuck -----
// a cell ahead is blocked if it's a wall the creature can't hop (or has no headroom for), or, for wild animals out for a
// stroll, a long drop or deep water
function mobBlocked(e, ax, az, chase) {
  const w = game.w, y0 = Math.floor(e.pos.y + .05), hh = Math.max(1, Math.ceil(e.h - .05)), r = e.hw + .55, cx = Math.floor(e.pos.x), cz = Math.floor(e.pos.z);
  const fx = Math.floor(e.pos.x + ax * r), fz = Math.floor(e.pos.z + az * r);
  if (fx === cx && fz === cz) return false;
  const low = isOpq(w.get(fx, y0, fz));
  for (let y = y0 + 1; y <= y0 + (low ? hh : hh - 1); y++) if (isOpq(w.get(fx, y, fz))) return true;
  if (low && isOpq(w.get(cx, y0 + hh, cz))) return true;
  if (!low && !chase) {
    let drop = 0; for (let y = y0 - 1; y > y0 - 5 && !isOpq(w.get(fx, y, fz)) && !isLiquid(w.get(fx, y, fz)); y--) drop++;
    if (drop >= 4) return true;
    if (e.state !== 'flee' && !(MOBDEF[e.type] || {}).swim && isLiquid(w.get(fx, y0 - 1, fz)) && isLiquid(w.get(fx, y0 - 2, fz)) && !isLiquid(w.get(cx, y0, cz))) return true;
  }
  return false;
}
function mobClearYaw(e) { for (let i = 0; i < 6; i++) { const a = Math.random() * 6.283; if (!mobBlocked(e, Math.sin(a), Math.cos(a), false)) return a; } return Math.random() * 6.283; }
const STEER_A = [.45, .9, 1.4, 2, 2.6];
function mobSteer(e, tx, tz, spd, dt, chase) {
  const s = e.steer || (e.steer = { t: 0, abs: 0, det: false, side: Math.random() < .5 ? 1 : -1, hold: 0, px: e.pos.x, pz: e.pos.z, chk: .7, stuck: 0 });
  if (!spd || (!tx && !tz)) { s.chk = .7; s.px = e.pos.x; s.pz = e.pos.z; s.stuck = 0; s.det = false; return [tx, tz]; }
  // stuck: it barely moved over the last stretch while trying to go somewhere, so try the other side, hop, and if it keeps
  // happening on a stroll, turn right around
  if ((s.chk -= dt) <= 0) {
    const mv = Math.hypot(e.pos.x - s.px, e.pos.z - s.pz); s.px = e.pos.x; s.pz = e.pos.z; s.chk = .7;
    if (mv < spd * .7 * .22) {
      s.stuck++; s.side = -s.side; s.t = 0; s.det = false; if (e.onGround) e.vel.y = Math.max(e.vel.y, MOBDEF[e.type].boss ? 8 : 7.6);
      if (!chase && s.stuck >= 2) { e.wy = Math.atan2(-tx, -tz) + (Math.random() - .5) * 1.2; e.state = 'wander'; e.t = 2 + Math.random() * 3; tx = Math.sin(e.wy); tz = Math.cos(e.wy); s.stuck = 0; }
    } else s.stuck = 0;
  }
  const base = Math.atan2(tx, tz), free = a => !mobBlocked(e, Math.sin(a), Math.cos(a), chase);
  s.hold -= dt;
  if ((s.t -= dt) <= 0) {
    s.t = .12 + Math.random() * .08;
    // a detour is kept, as a fixed heading, for a moment; then straight is tried again, and if it's still shut the creature
    // keeps turning the same way, so it follows the wall round instead of dithering
    if (!(s.det && s.hold > 0 && free(s.abs))) {
      if (free(base)) s.det = false;
      else { let got = false;
        for (const sd of [s.side, -s.side]) { for (const k of STEER_A) if (free(base + k * sd)) { s.abs = base + k * sd; got = true; if (sd !== s.side) s.side = sd; break; } if (got) break; }
        if (!got) s.abs = base + Math.PI; s.det = true; s.hold = .6;
        if (!chase && e.state === 'wander' && e.wy !== undefined) { e.wy = s.abs; s.det = false; } } // a stroller simply turns to the open way
    }
  }
// keep a little room between creatures so a herd or a pack doesn't jam up
  let ox = 0, oz = 0;
  for (const o of mobs) { if (o === e) continue; const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, r = e.hw + o.hw + .3, d2 = dx * dx + dz * dz; if (d2 < r * r && d2 > 1e-4 && Math.abs(o.pos.y - e.pos.y) < 1.6) { const dd = Math.sqrt(d2), f = (1 - dd / r) * 1.6; ox += dx / dd * f; oz += dz / dd * f; } }
  const a = s.det ? s.abs : base; let x = Math.sin(a) + ox, z = Math.cos(a) + oz; const l = Math.hypot(x, z) || 1; return [x / l, z / l];
}
// a startled animal tells the rest of its herd, and the herd bolts with it
function mobAlarm(e) {
  e.alarmAt = performance.now();
  for (const o of mobs) if (o !== e && !o.tame && o.flee <= 0 && MOBDEF[o.type].kind === 'passive' && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 12) { o.flee = 2.5 + Math.random(); o.fleeWas = true; }
}
function updateMobs(dt) {
  const w = game.w, cr = R();
  if (typeof c3dCorpseTick === 'function') c3dCorpseTick(dt);
  for (const e of [...mobs]) {
    const d = MOBDEF[e.type], bx = Math.floor(e.pos.x), bz = Math.floor(e.pos.z);
    if (!w.loaded(bx, bz)) continue;
    const toP = _v.set(P.pos.x - e.pos.x, 0, P.pos.z - e.pos.z), dist = toP.length() + Math.abs(P.pos.y - e.pos.y) * .5;
    const targetable = !P.dead && !P.spectator && cr.damage && !(game.safeT > 0);
    let tx = 0, tz = 0, spd = 0;
    e.t -= dt; e.atkCd -= dt; e.flee -= dt; e.aggro -= dt; e.hurtT -= dt;
    const hostile = (d.kind === 'hostile' || (d.kind === 'predator' && (game.dayF < .3 || e.aggro > 0)) || (d.kind === 'neutral' && e.aggro > 0)) && targetable;
    const sense = d.boss ? 30 : d.kind === 'hostile' ? 20 : 14;
    if (!hostile || dist > sense * 1.5) e.noticed = false;
    if (hostile && dist < sense) { if (!e.noticed) { e.noticed = true; if (typeof mobVoice === 'function') mobVoice(e, 'atk'); } e.state = 'chase'; tx = toP.x / (toP.length() || 1); tz = toP.z / (toP.length() || 1); spd = d.run;
      const reach = (d.boss ? 2.2 : 1.45) + e.hw, hd = toP.length();
      if (e.wind > 0) { e.wind -= dt; if (e.wind <= 0) { e.lunge = .18; if (hd < reach + .5 && Math.abs(P.pos.y - e.pos.y) < 1.9) damage(d.dmg, 'mob', e.pos); } }
      else if (hd < reach && e.atkCd <= 0 && Math.abs(P.pos.y - e.pos.y) < 1.9) { e.atkCd = d.boss ? 1.6 : 1.1; e.wind = .5; sfx('mob', d.snd); }
      if (e.lunge === .18) { e.lunge = .179; if (d.boss && Math.random() < .5) { sfx('boom'); burst(e.pos.x, e.pos.y + .2, e.pos.z, [255, 150, 40], 26, 5, .14, .8); } }
      if (toP.length() < .7 + e.hw) spd = 0;
    } else if (e.flee > 0 || (d.kind === 'passive' && dist < 5 && Math.hypot(P.vel.x, P.vel.z) > 5)) { e.state = 'flee'; const l = toP.length() || 1; tx = -toP.x / l; tz = -toP.z / l; spd = d.run; if (e.flee <= 0) e.flee = 2; }
    else if (!e.tame && targetable && d.warn && dist < 6) { // a boar stands its ground, grunts a warning, then charges if you keep coming
      e.state = 'idle'; e.warnT = (e.warnT || 0) + dt * (dist < 3.2 ? 1 : .35) * (Math.hypot(P.vel.x, P.vel.z) > 5 ? 2 : 1); e.wy = Math.atan2(toP.x, toP.z);
      { const ty = Math.atan2(-toP.x, -toP.z); let dy = ty - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * 6); }
      if (e.warnT > .3 && !e.warned) { e.warned = true; if (typeof mobVoice === 'function') mobVoice(e, 'alert'); }
      if (e.warnT > 1.6) { e.aggro = 8; e.warnT = 0; e.warned = false; }
    }
    else if (!e.tame && targetable && (d.kind === 'passive' || d.npc) && dist < (d.npc ? 5 : 13) && dist > 2.5 && (e.state !== 'wander' || dist < 9) && (d.npc || !(keys.KeyC || touch.down))) { // notices you: stops and watches
      e.state = 'look'; spd = 0; const ty = Math.atan2(-toP.x, -toP.z); let dy = ty - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * (d.npc ? 4 : 2.5));
      if (e.t <= 0) e.t = 1 + Math.random() * 2;
    }
    else { if (dist > 6) { e.warnT = 0; e.warned = false; } if (e.t <= 0) { e.t = 2 + Math.random() * 5; e.state = Math.random() < .55 ? 'wander' : 'idle'; e.wy = mobClearYaw(e); if (e.home && Math.hypot(e.pos.x - e.home[0], e.pos.z - e.home[2]) > 10) e.wy = Math.atan2(e.home[0] - e.pos.x, e.home[2] - e.pos.z); } if (e.state === 'wander') { tx = Math.sin(e.wy); tz = Math.cos(e.wy); spd = d.speed; } }
    if (e.flee > 0 && !e.fleeWas && d.kind === 'passive') { mobAlarm(e); if (typeof mobVoice === 'function') mobVoice(e, 'alert'); } e.fleeWas = e.flee > 0;
    if (spd) [tx, tz] = mobSteer(e, tx, tz, spd, dt, e.state === 'chase'); else mobSteer(e, 0, 0, 0, dt);
    if (spd) { const ty = Math.atan2(-tx, -tz); let dy = ty - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * 8); }
    const inW = isLiquid(w.get(bx, Math.floor(e.pos.y + .3), bz));
    const k = Math.min(1, dt * (e.onGround ? 10 : 2)); e.vel.x += (tx * spd * (inW ? .5 : 1) - e.vel.x) * k; e.vel.z += (tz * spd * (inW ? .5 : 1) - e.vel.z) * k;
    if (inW) { e.vel.y += (2 - e.vel.y) * Math.min(1, dt * 4); } else e.vel.y -= 27 * dt;
    // avoid walking off cliffs when not chasing
    if (e.state !== 'chase' && spd && e.onGround) { const fx = Math.floor(e.pos.x + tx * .8), fz = Math.floor(e.pos.z + tz * .8); let drop = 0; for (let y = Math.floor(e.pos.y) - 1; y > Math.floor(e.pos.y) - 5 && !isOpq(w.get(fx, y, fz)) && !isLiquid(w.get(fx, y, fz)); y--) drop++; if (drop >= 4) { e.vel.x = e.vel.z = 0; e.t = 0; } }
    const vx = e.vel.x, vz = e.vel.z; moveBody(e, dt, false);
    if (e.onGround && spd && (Math.abs(e.vel.x) < .01 && Math.abs(vx) > .3 || Math.abs(e.vel.z) < .01 && Math.abs(vz) > .3)) e.vel.y = d.boss ? 8 : 7.6;
    if (e.pos.y < -10) { removeMob(e); continue; }
    // husks burn in daylight
    if (e.type === 'husk' && game.dayF > .45 && w.skyAt(bx, Math.floor(e.pos.y + 1.5), bz) > .95 && game.rain < .5) { e.hp -= dt * 3; if (Math.random() < dt * 8) burst(e.pos.x, e.pos.y + 1.6, e.pos.z, [255, 120, 30], 2, 1.2, .1, .5); if (e.hp <= 0) { killMob(e, false); continue; } }
    // animate
    const sp = Math.hypot(e.vel.x, e.vel.z); e.walk += sp * dt * 2.4;
    if (e.anim) c3dAnimate(e, dt, sp, d); else e.parts.legs.forEach((l, i) => { if (e.type === 'husk' || e.type === 'warden') { if (i >= 2) l.rotation.x = Math.sin(e.walk + i * Math.PI) * .7 * Math.min(1, sp / 2); else l.rotation.x = -1.3 + Math.sin(e.walk * .5 + i) * .1 - (e.atkCd > (d.boss ? 1.2 : .8) ? .6 : 0); } else if (e.type === 'crawler') l.rotation.y = Math.sin(e.walk * 1.5 + i) * .4; else l.rotation.x = Math.sin(e.walk + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * .6 * Math.min(1, sp / 2); });
    if (e.parts.head && !e.anim) e.parts.head.rotation.x = e.state === 'look' ? -.15 : e.state === 'idle' && d.kind === 'passive' ? .5 + Math.sin(performance.now() / 600) * .2 : 0;
    e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.yaw;
    if (e.wind > 0 || e.lunge > 0) { const f = e.wind > 0 ? -(1 - e.wind / .5) * .22 : (e.lunge -= dt, .35); e.mesh.position.x -= Math.sin(e.yaw) * f; e.mesh.position.z -= Math.cos(e.yaw) * f; e.mesh.rotation.x = e.wind > 0 ? -.18 * (1 - e.wind / .5) : .12; } else e.mesh.rotation.x = 0;
    const L = mobLight(e); for (const m of e.mats) { m.color.copy(m.userData.base).multiplyScalar(L * 1.25); if (e.hurtT > 0) m.color.lerp(tmpC.setRGB(1, .15, .1), .6); else if (e.wind > 0 && (e.wind * 10 | 0) % 2) m.color.lerp(tmpC.setRGB(1, .55, .1), .45); }
  }
}

// ----- blast charges -----
function chargesTick(dt) {
  const w = game.w;
  for (const [k, t] of w.charges) {
    const nt = t - dt; const [x, y, z] = k.split(',').map(Number);
    if (w.get(x, y, z) !== B.charge) { w.charges.delete(k); continue; }
    if (Math.floor(nt * 3) !== Math.floor(t * 3)) { tone(900, .05, 'square', .06); burst(x + .5, y + .6, z + .5, [255, 200, 60], 2, 1, .06, .3); }
    if (nt <= 0) { w.charges.delete(k); explode(x + .5, y + .5, z + .5, 3); } else w.charges.set(k, nt);
  }
}
const BLAST_PROOF = id => { const k = BLOCKS[id].key; return /metal|iron_block|gold_block|steel|bronze_block|crys|crystal|gem|astral|amethyst/.test(k); };
function explode(cx, cy, cz, r) {
  const w = game.w; sfx('boom'); const drops = {}; let shown = 0;
  const R1 = r + 1; for (let x = -R1; x <= R1; x++) for (let y = -R1; y <= R1; y++) for (let z = -R1; z <= R1; z++) {
    const dd = Math.hypot(x, y, z) + hash3(x, y, z, 9) * .8; if (dd > R1) continue;
    const X = Math.floor(cx + x), Y = Math.floor(cy + y), Z = Math.floor(cz + z), id = w.get(X, Y, Z); const b = BLOCKS[id];
    if (id === B.air || isLiquid(id) || !isFinite(b.hard) || id === B.gate || BLAST_PROOF(id)) continue;
    if (dd > r * (1.25 - Math.min(.55, b.hard * .15))) continue; // hard rock gives a smaller crater than sand or dirt
    if (!canEdit(X, Y, Z)) continue;
    if (id === B.charge && !(X === Math.floor(cx) && Y === Math.floor(cy) && Z === Math.floor(cz))) { w.charges.set(pk(X, Y, Z), .25); continue; }
    w.set(X, Y, Z, B.air, { onSpill: it => it.forEach(s => s && spawnDrop(X + .5, Y + .5, Z + .5, s.id, s.n, s.dur, true)) });
    if (shown < (MOBILE ? 5 : 10) && dd > r - 1.6) { shown++; dissolve(X, Y, Z, b, 2.2); }
    if (!R().unlimited && Math.random() < .3) for (const [k, n] of blockDrops(id)) drops[k] = (drops[k] || 0) + n;
  }
  // cracked rim
  for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28, b = Math.random() * 3.14; const X = Math.floor(cx + Math.cos(a) * Math.sin(b) * (r + .6)), Y = Math.floor(cy + Math.cos(b) * (r + .6)), Z = Math.floor(cz + Math.sin(a) * Math.sin(b) * (r + .6)); if (w.get(X, Y, Z) === B.stone || w.get(X, Y, Z) === B.cobble) if (canEdit(X, Y, Z)) w.set(X, Y, Z, B.cracked_stone); }
  burst(cx, cy, cz, [90, 80, 70], 60, 9, .22, 1.6); burst(cx, cy, cz, [255, 160, 50], 30, 6, .16, .6);
  const pd = Math.hypot(P.pos.x - cx, P.pos.y + 1 - cy, P.pos.z - cz);
  if (pd < r * 2.2) damage(Math.round((1 - pd / (r * 2.2)) * 14), 'blast', new THREE.Vector3(cx, cy, cz));
  for (const e of [...mobs]) { const md = Math.hypot(e.pos.x - cx, e.pos.y - cy, e.pos.z - cz); if (md < r * 2.2) hurtMob(e, Math.round((1 - md / (r * 2.2)) * 24), new THREE.Vector3(cx, cy, cz)); }
  for (const k in drops) spawnDrop(cx, cy, cz, I[k], Math.min(drops[k], 16), 0, true);
  if (Object.keys(drops).length) toast('Picked up blast debris');
  game.shake = .6; if (pd < r * 6) padRumble(Math.max(.3, 1 - pd / (r * 6)), .8, 450);
}
