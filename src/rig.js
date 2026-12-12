// ===== Auto-rig: one shared, procedural animation system for creatures built by hand from rigid block parts =====
// A creature declares its parts as pivot groups (body, neck, head, jaw, legs, arms, tail pieces, wings, ears, cape) and the
// rig animates them every frame from their rest pose: a gait chosen by leg count (biped, four-legged walk that turns into a
// trot, six-legged tripod), breathing and body bob, a head that looks at you or glances around, a jaw that opens on the bite,
// a tail and spine that sway with a flick now and then, an attack lunge, a flinch when hit and a fall on death.
// Nothing is skinned: every part stays a rigid block, so the voxel look is unchanged and it stays cheap on phones.
//
// New creatures use it by default:
//   RIG.def('mothling', { tune: { stride: .5, look: .9 }, build(K) {
//     const body = K.part('body', null, 0, .8, 0); K.box(.6, .4, .9, 0, 0, 0, 0x6a5a4a, body);
//     const head = K.part('head', body, 0, .1, -.5); K.box(.3, .3, .3, 0, 0, -.1, 0x6a5a4a, head);
//     for (const s of [-1, 1]) for (const z of [-.3, .3]) K.box(.1, .5, .1, 0, -.25, 0, 0x3a2a1a, K.part('leg', null, .22 * s, .55, z));
//     const t = K.part('tail1', body, 0, .05, .45); K.part('tail2', t, 0, 0, .3); // or K.voxels(cells, palette) for micro-voxel parts
//   } });
// Roles come from part names (leg*, arm*, tail* / t1.., jaw, head, neck, body / torso / spine*, wing*, ear*, cape / cloak);
// tune.roles renames any part. Already-built models (with { g, parts, mats }) are rigged with RIG.attach(model, type, tune).
// A rigged creature behaves like the GLB creatures to the rest of the game (c3dAnimate, c3dOnce, c3dDie, corpses).
const RIG = { defs: {}, mats: {} };
const RIG_TUNE = {
  stride: .6, cadence: 1, armSwing: .7, bob: .03, sway: .03, breathe: .012, breatheRate: 2.2,
  lean: -.03, look: .8, lookUp: .45, tail: 1, tailBase: .25, tailRun: .3, tailRate: 2.4, spine: .06, jawSign: -1, jawWind: .55, jawBite: .7, jawIdle: .05,
  wingFlap: 9, wingFold: .3, ear: .25, cloth: .12, legAxis: 'x', stalk: null, graze: false, roles: {}, pose: null,
};
function rigRole(n) {
  n = n.toLowerCase();
  if (/^(leg|foot|hind|fore)|leg/.test(n)) return 'leg'; if (/arm|hand/.test(n)) return 'arm'; if (/jaw|mouth/.test(n)) return 'jaw';
  if (/neck/.test(n)) return 'neck'; if (/head|skull/.test(n)) return 'head'; if (/^t\d|tail/.test(n)) return 'tail';
  if (/wing/.test(n)) return 'wing'; if (/ear/.test(n)) return 'ear'; if (/cape|cloak|robe/.test(n)) return 'cloth';
  if (/spine/.test(n)) return 'spine'; if (/body|torso|chest|hips|pelvis/.test(n)) return 'body'; return null;
}
// micro-voxel parts: cells [x, y, z, colourKey] become one merged mesh for the solid blocks and one for the glowing ones,
// with hidden inner faces left out and a little shading per face so the blocks read
function rigVoxels(cells, pal, u, glowKeys, seed = 31) {
  const occ = new Map(); for (const c of cells) occ.set(c[0] + ',' + c[1] + ',' + c[2], c);
  const out = { body: [[], [], []], glow: [[], [], []] }, F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], gk = glowKeys || new Set();
  for (const [x, y, z, k] of occ.values()) {
    const glow = gk.has(k), o = glow ? out.glow : out.body, base = pal[k], j = .9 + hash3(x, y, z, seed) * .2;
    for (const n of F) {
      const nb = occ.get((x + n[0]) + ',' + (y + n[1]) + ',' + (z + n[2])); if (nb && gk.has(nb[3]) === glow) continue;
      const sh = glow ? 1 : n[1] > 0 ? 1.15 : n[1] < 0 ? .6 : n[0] ? .85 : .95, col = base.map(v => Math.min(1, v * j * sh));
      const a = n[0] ? 0 : n[1] ? 1 : 2, b1 = (a + 1) % 3, b2 = (a + 2) % 3, s = n[a] > 0 ? 1 : 0, cs = [[0, 0], [1, 0], [1, 1], [0, 1]];
      const vs = cs.map(([p, q]) => { const v = [x, y, z]; v[a] += s; v[b1] += p; v[b2] += q; return v.map(t => t * u); });
      const idx = n[a] > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const i of idx) { o[0].push(...vs[i]); o[1].push(...n); o[2].push(...col); }
    }
  }
  const geo = a => { if (!a[0].length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a[0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a[1], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(a[2], 3)); return g; };
  return { body: geo(out.body), glow: geo(out.glow) };
}
// Wraps a built model in a rig root, finds its joints and their roles, and gives it an animation that the game drives.
RIG.attach = function (model, type, tune) {
  const T = Object.assign({}, RIG_TUNE, tune || {}), g = model.g, root = new THREE.Group();
  while (g.children.length) root.add(g.children[0]); g.add(root);
  g.updateMatrixWorld(true);
  const J = { root, body: [], spine: [], neck: [], head: [], jaw: [], leg: [], arm: [], tail: [], wing: [], ear: [], cloth: [] }, all = [], p = new THREE.Vector3();
  const add = (o, name) => {
    if (!o || !o.isObject3D || all.some(j => j.o === o)) return; const role = name in T.roles ? T.roles[name] : rigRole(name); if (!role || !J[role]) return;
    o.getWorldPosition(p); let depth = 0; for (let q = o; q && q !== root; q = q.parent) depth++;
    const j = { o, name, role, x: p.x, y: p.y, z: p.z, depth, rp: o.position.clone(), rr: o.rotation.clone() }; all.push(j); J[role].push(j);
  };
  for (const k in model.parts) { const v = model.parts[k]; if (Array.isArray(v)) v.forEach((o, i) => add(o, k === 'legs' ? 'leg' + i : k + i)); else add(v, k); }
  for (const k of ['leg', 'arm', 'wing', 'ear']) for (const j of J[k]) j.side = j.x > .01 ? 1 : j.x < -.01 ? -1 : 0;
  J.tail.sort((a, b) => a.depth - b.depth || a.z - b.z); J.spine.sort((a, b) => a.z - b.z);
  // gait: the phase (fraction of a stride) each leg steps at, for a slow walk and for a run
  const L = J.leg, n = L.length, byZ = [...L].sort((a, b) => a.z - b.z);
  if (n === 2) for (const j of L) j.walk = j.run = j.side > 0 ? 0 : .5;
  else if (n === 4) { const front = new Set(byZ.slice(0, 2)); for (const j of L) { const f = front.has(j), l = j.side > 0; j.walk = f ? (l ? .25 : .75) : (l ? 0 : .5); j.run = (f === l) ? 0 : .5; } }
  else { const rows = [...new Set(byZ.map(j => Math.round(j.z * 20)))]; for (const j of L) { const r = rows.indexOf(Math.round(j.z * 20)); j.walk = j.run = ((r + (j.side > 0 ? 1 : 0)) % 2) * .5; } }
  // two-legged creatures swing each arm against the leg on its own side; others with arms follow the front legs
  for (const a of J.arm) { const leg = L.find(j => j.side === a.side) || L[0]; a.ph = leg ? leg.walk + (n === 2 ? .5 : 0) : 0; }
  const anim = { rig: { J, all, T }, type, act: { attack: 1, death: 1, hit: 1, cast: 1 }, cur: 'idle', atkT: 0, bones: {}, eyes: [], e: null,
    wp: 0, t: Math.random() * 9, ph: Math.random() * 6, ly: 0, lp: 0, ty: 0, tp: 0, glance: 1 + Math.random() * 3, habit: null, ht: 0, idle: 3 + Math.random() * 5,
    flick: 2 + Math.random() * 5, fl: 0, crouch: 0, hurt: 0, flinch: 0, fside: 1, dead: -1, dside: 1, once: null, wind: 0, strike: 0 };
  anim.mixer = { update: dt => { if (anim.e) rigStep(anim.e, dt, anim.dead >= 0 ? 0 : Math.hypot(anim.e.vel.x, anim.e.vel.z), MOBDEF[anim.e.type] || {}); } };
  model.anim = anim; return model;
};
// RIG.def creatures: a building kit with pivots, boxes and micro-voxel meshes, shared materials per colour
RIG.make = function (type) {
  const D = RIG.defs[type], g = new THREE.Group(), parts = { legs: [] }, mats = [], own = {};
  const mat = c => own[c] || (own[c] = (() => { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.base = new THREE.Color(c); mats.push(m); return m; })());
  let vm = null; const vmat = () => vm || (vm = (() => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.userData.base = new THREE.Color(1, 1, 1); mats.push(m); return m; })());
  const K = {
    g, parts, mats,
    part(name, par, x, y, z) { const o = new THREE.Group(); o.position.set(x, y, z); (par || g).add(o); if (/^leg$/.test(name)) parts.legs.push(o); else { let k = name, i = 2; while (parts[k]) k = name + i++; parts[k] = o; } return o; },
    box(w, h, d, x, y, z, c, par, glow) { const m = new THREE.Mesh(mobGeo, glow ? (RIG.mats[c] || (RIG.mats[c] = new THREE.MeshBasicMaterial({ color: c }))) : mat(c)); m.scale.set(w, h, d); m.position.set(x, y, z); m.layers.enable(2); (par || g).add(m); return m; },
    voxels(cells, pal, u, glowKeys, par) { const key = type + ':' + cells.length + ':' + u, G = D.cache[key] || (D.cache[key] = rigVoxels(cells, pal, u, glowKeys)); if (G.body) { const m = new THREE.Mesh(G.body, vmat()); m.layers.enable(2); (par || g).add(m); } if (G.glow) (par || g).add(new THREE.Mesh(G.glow, RIG.mats.vglow || (RIG.mats.vglow = new THREE.MeshBasicMaterial({ vertexColors: true })))); return G; },
  };
  D.build(K); return RIG.attach({ g, parts, mats }, type, D.tune);
};
RIG.def = function (type, d) { RIG.defs[type] = Object.assign({ cache: {} }, d); if (d.mob && typeof MOBDEF === 'object') MOBDEF[type] = d.mob; };
const _rigMobModel0 = mobModel;
mobModel = function (type) { return RIG.defs[type] ? RIG.make(type) : _rigMobModel0(type); };
// ----- the motion -----
const rigEase = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
function rigStep(e, dt, sp, d) {
  const a = e.anim, R = a.rig, J = R.J, T = R.T; a.t += dt;
  for (const j of R.all) { j.o.position.copy(j.rp); j.o.rotation.copy(j.rr); }
  J.root.position.set(0, 0, 0); J.root.rotation.set(0, 0, 0);
  const t = a.t, body = J.body[0] || null, head = J.head[0] || null, jaw = J.jaw[0] || null;
  // death: the body tips onto its side, legs kick and go stiff, the head drops and the jaw falls open
  if (a.dead >= 0) {
    a.dead += dt; const u = rigEase(a.dead / .8), kick = Math.max(0, 1 - a.dead / .7);
    J.root.rotation.z = a.dside * 1.4 * u; J.root.position.y = (e.hw || .4) * .55 * u;
    for (const l of J.leg) l.o.rotation.x += Math.sin(a.dead * 22 + l.walk * 6.28) * .35 * kick + .25 * u * (l.z < 0 ? -1 : 1);
    for (const l of J.arm) l.o.rotation.x += .5 * u;
    if (head) head.o.rotation.x -= .45 * u; if (jaw) jaw.o.rotation.x += T.jawSign * .35 * u;
    J.tail.forEach((s, i) => { s.o.rotation.x -= .15 * u; s.o.rotation.y += .2 * u * (i + 1) / J.tail.length * a.dside; });
    if (T.pose) T.pose(e, J, a, dt); return;
  }
  // gait
  const mv = Math.min(1, sp / 2), A = mv * T.stride, run = d.run ? clamp((sp - (d.speed || 2)) / Math.max(.5, d.run - (d.speed || 2)), 0, 1) : 0;
  a.wp += sp * dt * 2.4 * T.cadence; const w = a.wp, TAU = 6.2832;
  const pl = typeof P !== 'undefined' ? P : null, dx = pl ? pl.pos.x - e.pos.x : 99, dz = pl ? pl.pos.z - e.pos.z : 99, dist = Math.hypot(dx, dz);
  // attack: a wind-up (the game's e.wind), the strike (e.lunge), or a one-shot asked for by c3dOnce or the attack cooldown
  if (!e.wind && !e.lunge && a.atkT <= 0 && e.atkCd > (d.boss ? 1.45 : .95)) { a.once = { k: 'attack', t: 0, len: d.boss ? .7 : .45 }; a.atkT = a.once.len; }
  a.atkT -= dt; let wind = e.wind > 0 ? 1 - e.wind / .5 : 0, strike = e.lunge > 0 ? 1 : 0, cast = 0;
  if (a.once) { const o = a.once; o.t += dt; const u = o.t / o.len; if (u >= 1) a.once = null; else if (o.k === 'hit') { a.flinch = .35; a.once = null; } else if (o.k === 'cast') cast = Math.sin(u * Math.PI); else { wind = Math.max(wind, u < .4 ? u / .4 : 0); strike = Math.max(strike, u >= .4 ? Math.sin((u - .4) / .6 * Math.PI) : 0); } }
  a.wind += (wind - a.wind) * Math.min(1, dt * 14); a.strike += (strike - a.strike) * Math.min(1, dt * 18);
  // hit flinch
  if (e.hurtT > a.hurt + .05) { a.flinch = .35; a.fside = Math.random() < .5 ? -1 : 1; } a.hurt = e.hurtT;
  const fl = a.flinch > 0 ? Math.sin((1 - a.flinch / .35) * Math.PI) : 0; a.flinch -= dt;
  J.root.rotation.x -= .22 * fl; J.root.rotation.z += .08 * fl * a.fside;
  // stalking predators crouch low while they close in
  const S = T.stalk; if (S) { a.crouch += ((e.state === 'chase' && dist > 5 ? S.amt : 0) - a.crouch) * Math.min(1, dt * 4); }
  const cr = S ? a.crouch : 0;
  for (const l of J.leg) {
    const ph = TAU * (l.walk + (l.run - l.walk) * run), s = Math.sin(w + ph) * A;
    if (T.legAxis === 'y') l.o.rotation.y += s * .66; else l.o.rotation.x += s;
    if (l.z < 0) l.o.rotation.x += .25 * a.strike * (n2(J) ? 0 : 1); // front legs reach on the strike
    if (cr && l.o.parent === J.root) l.o.position.y -= cr * S.drop;
  }
  for (const r of J.arm) { r.o.rotation.x += -Math.sin(w + TAU * r.ph) * A * T.armSwing + 1.1 * a.wind - .6 * a.strike + 2.2 * cast; r.o.rotation.z += .4 * cast * r.side; }
  if (body) {
    const o = body.o, br = Math.sin(t * T.breatheRate + a.ph) * T.breathe * (1 + run * 1.5);
    o.position.y += Math.abs(Math.sin(w)) * T.bob * mv + br - cr * (S ? S.drop : 0);
    o.rotation.x += clamp(sp * T.lean, -.25, .25) + cr * (S ? S.pitch : 0);
    if (n2(J)) o.rotation.z += Math.sin(w) * T.sway * mv; o.rotation.y += Math.sin(w) * T.sway * .5 * mv;
  }
  J.spine.forEach((s, i) => { s.o.rotation.y += Math.sin(w - i * .8) * T.spine * mv + Math.sin(t * .7 + i) * T.spine * .3; });
  // head: looks at you when you are close and in front, else glances around, with idle habits while standing
  const lim = T.look, rel = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - e.yaw), Math.cos(Math.atan2(-dx, -dz) - e.yaw));
  a.glance -= dt;
  if (e.state === 'flee' || sp > (d.run || 4) * .8) { a.ty = 0; a.tp = 0; }
  else if (pl && dist < 12 && dist > (e.hw || .4) + .6 && Math.abs(rel) < lim + .6) { a.ty = clamp(rel, -lim, lim); a.tp = clamp(Math.atan2(pl.pos.y + 1.5 - (e.pos.y + (e.h || 1) * .85), dist), -T.lookUp, T.lookUp); }
  else if (a.glance <= 0) { a.glance = 1.5 + Math.random() * 3; a.ty = Math.random() < .3 ? 0 : (Math.random() * 2 - 1) * lim * .6; a.tp = (Math.random() * 2 - 1) * .15; }
  let hy = 0, hp = 0, chew = 0, wag = 0;
  if (sp < .25 && e.state !== 'chase') {
    a.idle -= dt;
    if (!a.habit && a.idle <= 0) { const opts = ['look', 'shake'].concat(J.tail.length ? ['tail'] : [], T.graze || d.kind === 'passive' ? ['graze', 'graze'] : ['sniff']); a.habit = opts[Math.floor(Math.random() * opts.length)]; a.ht = 0; a.idle = 4 + Math.random() * 6; }
  } else a.habit = null;
  if (a.habit) {
    a.ht += dt; const k = a.ht;
    if (a.habit === 'look') { const u = k / 3; hy = Math.sin(u * TAU) * lim * .8 * Math.sin(Math.min(1, u) * Math.PI); if (u >= 1) a.habit = null; }
    else if (a.habit === 'sniff') { const u = k / 2.4; hp = -.45 * Math.sin(Math.min(1, u) * Math.PI) + .04 * Math.sin(k * 14) * (u > .2 && u < .8); chew = u > .25 && u < .8 ? .08 * (1 + Math.sin(k * 18)) : 0; if (u >= 1) a.habit = null; }
    else if (a.habit === 'graze') { const u = k / 4, wv = Math.sin(Math.min(1, u) * Math.PI); hp = -.7 * Math.min(1, wv * 2); chew = wv > .6 ? .06 * (1 + Math.sin(k * 10)) : 0; if (u >= 1) a.habit = null; }
    else if (a.habit === 'shake') { const u = k / .7; hy = .35 * Math.sin(k * 26) * (1 - Math.min(1, u)); if (u >= 1) a.habit = null; }
    else if (a.habit === 'tail') { const u = k / 1.2; wag = .5 * Math.sin(k * 16) * (1 - Math.min(1, u)); if (u >= 1) a.habit = null; }
  }
  const kk = Math.min(1, dt * (a.habit ? 3 : 5)); a.ly += ((a.habit ? 0 : a.ty) - a.ly) * kk; a.lp += ((a.habit ? 0 : a.tp) - a.lp) * kk;
  const yaw = a.ly + hy, pitch = a.lp + hp + (S ? cr * S.head : 0) - .2 * a.strike + .15 * a.wind + .3 * fl - .2 * cast, neck = J.neck[0];
  if (neck) { neck.o.rotation.y += yaw * .4; neck.o.rotation.x += pitch * .4; }
  if (head) { head.o.rotation.y += yaw * (neck ? .6 : 1); head.o.rotation.x += pitch * (neck ? .6 : 1) + Math.sin(w * .5) * .04 * mv; if (!neck && body && head.o.parent !== body.o) head.o.position.y += Math.abs(Math.sin(w)) * T.bob * mv; }
  if (jaw) jaw.o.rotation.x += T.jawSign * Math.max(T.jawWind * a.wind, T.jawBite * a.strike, .4 * fl, T.jawIdle + Math.sin(t * 3) * .03 + chew);
  // tail: slow sway that grows with speed, cascading down the pieces, with a quick flick now and then
  if (J.tail.length) {
    a.flick -= dt; if (a.flick <= 0) { a.flick = 2 + Math.random() * 6; a.fl = .5; } a.fl = Math.max(0, a.fl - dt);
    const sw = Math.sin(t * T.tailRate + a.ph + w * .3) * (T.tailBase + Math.min(T.tailRun, sp * .05)) * T.tail + wag + (a.fl > 0 ? .3 * Math.sin(a.fl * 30) * a.fl * 2 : 0), nT = J.tail.length;
    J.tail.forEach((s, i) => { s.o.rotation.y += sw * (nT > 1 ? .5 + .5 * i / (nT - 1) : 1); if (i === 0) s.o.rotation.x += (S ? cr * S.tail : 0) + .15 * a.strike; });
  }
  for (const wg of J.wing) wg.o.rotation.z += wg.side * (sp > 1 || !e.onGround ? Math.sin(t * T.wingFlap) * .7 : -T.wingFold + Math.sin(t * 1.5) * .03);
  for (const ea of J.ear) ea.o.rotation.z += ea.side * (Math.sin(t * 1.1 + ea.x * 9) > .97 ? T.ear : 0);
  for (const c of J.cloth) c.o.rotation.x += sp * .06 + Math.sin(t * 2.2 + w) * .05 + .3 * a.strike;
  if (T.pose) T.pose(e, J, a, dt);
}
const n2 = J => J.leg.length === 2;
// the rest of the game drives creatures through the GLB creature calls; rigged ones answer them here
const _rigAnimate0 = c3dAnimate;
c3dAnimate = function (e, dt, sp, d) { if (e.anim && e.anim.rig) { e.anim.e = e; rigStep(e, dt, sp, d); } else _rigAnimate0(e, dt, sp, d); };
const _rigOnce0 = c3dOnce;
c3dOnce = function (e, k, fit) { const a = e.anim; if (!a || !a.rig) return _rigOnce0(e, k, fit); const len = fit || (k === 'cast' ? 1.2 : k === 'hit' ? .35 : .45); a.once = { k, t: 0, len }; a.atkT = len; return len; };
const _rigDie0 = c3dDie;
c3dDie = function (e) { const a = e.anim; if (!a || !a.rig) return _rigDie0(e); a.e = e; a.dead = 0; a.dside = Math.random() < .5 ? -1 : 1; e.dying = (MOBDEF[e.type] || {}).boss ? 2.4 : 1.4; return true; };
