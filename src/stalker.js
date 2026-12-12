// ===== Night Stalker: a lone shadow predator built by hand from tiny voxel blocks (charcoal and obsidian body, glowing violet energy) =====
// Rigid block parts (body, head, jaw, four legs, three tail pieces), each one merged mesh for the dark body and one for the glow.
// It moves on the shared auto-rig (rig.js): stalking crouch, gait, look, jaw, tail and death come from there; the glow pulse is its own.
MOBDEF.stalker = { name: 'Night Stalker', hp: 34, hw: .42, h: 1.1, speed: 2.3, run: 6.9, kind: 'hostile', dmg: 5, drops: [['bone', 1, 2], ['hide', 1, 2], ['amethyst', 0, 1]], col: [0x26262e, 0x6a2cc8, 0xb45cff], snd: 180 };
const NSK_JAW = -1; // jaw opens downward
const NSK = { u: .062, glowTex: null, spawnT: 4 };
const NSK_C = { ch: [.16, .16, .19], ch2: [.11, .11, .14], ob: [.22, .2, .3], gr: [.34, .34, .4], dv: [.2, .07, .42], v: [.45, .18, .82], g: [.78, .45, 1], g2: [.93, .78, 1], bone: [.91, .85, .72] };
const NSK_GLOW = new Set(['v', 'g', 'g2']);
// cells: [x, y, z, colourKey] in grid units; returns { body, glow } merged geometries with hidden inner faces left out
function skMesh(cells) { return rigVoxels(cells, NSK_C, NSK.u, NSK_GLOW); }
// part shapes, centred on each part's pivot (grid units; -z is forward)
function skEll(c, cx, cy, cz, rx, ry, rz, key) { for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) { const d = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2; if (d <= 1 + hash3(x, y, z, 7) * .18) c.push([x, y, z, typeof key === 'function' ? key(x, y, z) : key]); } }
const skHide = (x, y, z) => { const h = hash3(x, y, z, 3); return h < .45 ? 'ch' : h < .72 ? 'ch2' : h < .9 ? 'ob' : 'gr'; };
function skParts() {
  const P = {};
  // torso: hunched shoulders, narrower hips, glowing spine plates and violet streaks on the flanks
  const b = []; skEll(b, 0, 0, -1, 4.2, 4.2, 6.5, skHide); skEll(b, 0, .5, 6, 3.4, 3.4, 4.2, skHide);
  for (let z = -7; z <= 9; z += 2) { const top = Math.max(...b.filter(c => c[0] === 0 && c[2] === z).map(c => c[1]), 3), hgt = z < 2 ? 3 : 2;
    for (let k = 1; k <= hgt; k++) b.push([0, top + k, z - (k > 1 ? 1 : 0), k === hgt ? 'g' : 'v']); if (z < 4) { b.push([1, top, z, 'gr'], [-1, top, z, 'gr'], [2, top - 1, z + 1, 'ob'], [-2, top - 1, z + 1, 'ob']); } }
  for (const s of [-1, 1]) for (const [y, z] of [[1, -4], [2, -3], [0, 1], [1, 2], [-1, 5], [0, 6]]) b.push([s * 4 + (s < 0 ? -1 : 0), y, z, 'v']);
  P.body = b;
  // head: wide skull, snout, glowing eyes, horns, fangs; jaw is its own part
  const h = []; skEll(h, 0, 1, 0, 3.4, 3, 3.2, skHide); skEll(h, 0, 0, -3.5, 2.2, 1.8, 2.2, skHide);
  for (const s of [-1, 1]) { const ex = s > 0 ? 2 : -3; h.push([ex, 1, -3, 'g2'], [ex + s, 1, -3, 'g'], [ex, 2, -2, 'v']);
    const hx = s > 0 ? 2 : -3; for (let k = 0; k < 4; k++) h.push([hx + (k > 1 ? s : 0), 4 + k, 1 + (k > 2 ? 1 : 0), k >= 2 ? 'g' : 'dv']);
    h.push([s > 0 ? 1 : -2, -2, -5, 'bone'], [s > 0 ? 1 : -2, -3, -5, 'bone']); }
  for (let z = -1; z <= 3; z++) h.push([0, 4 + (z > 1 ? 0 : 1), z, z === -1 ? 'g' : 'v']);
  P.head = h;
  const j = []; for (let x = -2; x <= 1; x++) for (let z = -5; z <= -1; z++) j.push([x, -1, z, 'ch2']); j.push([-2, 0, -5, 'bone'], [1, 0, -5, 'bone']); P.jaw = j;
  // legs: thick upper leg, paw, four glowing claws
  const leg = (front) => { const l = []; skEll(l, 0, -3, 0, 2, 4, 2.1, skHide); skEll(l, 0, -8, front ? -.5 : .5, 1.6, 2.6, 1.6, skHide);
    for (let x = -2; x <= 1; x++) for (let z = -2; z <= 1; z++) l.push([x, -11, z, 'ch']);
    for (const x of [-2, -1, 0, 1]) { l.push([x, -11, -3, 'v'], [x, -10, -3, 'g'], [x, -11, -4, 'g2']); } l.push([0, -6, front ? -2 : 1, 'v'], [-1, -2, front ? -2 : 2, 'v']); return l; };
  P.legF = leg(true); P.legB = leg(false);
  // tail: three tapering pieces with a glowing ridge, the last curling up
  const tail = (r, len, up) => { const t = []; for (let z = 0; z < len; z++) { const rr = r - z * .12; skEll(t, 0, z * up, z + .5, rr, rr, .8, skHide); t.push([0, Math.round(z * up + rr + .5), z, z % 2 ? 'g' : 'v']); } return t; };
  P.t1 = tail(2.2, 6, 0); P.t2 = tail(1.6, 6, .3); P.t3 = tail(1.1, 6, .9);
  return P;
}
function stalkerModel() {
  if (!NSK.geo) { NSK.geo = {}; const ps = skParts(); for (const k in ps) NSK.geo[k] = skMesh(ps[k]); }
  const u = NSK.u, g = new THREE.Group(), parts = { legs: [] }, mats = [];
  const bm = new THREE.MeshLambertMaterial({ vertexColors: true }); bm.userData.base = new THREE.Color(1, 1, 1); mats.push(bm);
  const gm = new THREE.MeshBasicMaterial({ vertexColors: true }); // the violet energy glows in the dark, so it ignores the light
  const part = (k, x, y, z, par) => { const p = new THREE.Group(); p.position.set(x * u, y * u, z * u); const G = NSK.geo[k]; if (G.body) { const m = new THREE.Mesh(G.body, bm); m.layers.enable(2); p.add(m); } if (G.glow) p.add(new THREE.Mesh(G.glow, gm)); (par || g).add(p); return p; };
  const body = part('body', 0, 12.5, 0); parts.body = body;
  parts.head = part('head', 0, 1.5, -8, body); parts.jaw = part('jaw', 0, -1, -1, parts.head);
  for (const [x, z, k] of [[3, -5, 'legF'], [-3, -5, 'legF'], [2.6, 6, 'legB'], [-2.6, 6, 'legB']]) parts.legs.push(part(k, x, 11, z));
  parts.t1 = part('t1', 0, 1, 9.5, body); parts.t2 = part('t2', 0, 0, 6, parts.t1); parts.t3 = part('t3', 0, 1.8, 6, parts.t2);
  // a soft violet glow around the eyes, so the silhouette reads at night
  if (!NSK.glowTex) { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(235,200,255,1)'); gr.addColorStop(.35, 'rgba(180,92,255,.6)'); gr.addColorStop(1, 'rgba(120,40,220,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); NSK.glowTex = new THREE.CanvasTexture(c); }
  for (const s of [-1, 1]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: NSK.glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set((s > 0 ? 2.5 : -2.5) * u, 1.5 * u, -3.2 * u); sp.scale.setScalar(.22); parts.head.add(sp); }
  parts.t1.rotation.x = .15; parts.t3.rotation.x = -.35; // rest pose: tail hangs, then curls up at the tip
  return RIG.attach({ g, parts, mats }, 'stalker', NSK_TUNE(gm));
}
// auto-rig tuning: no body bob, a low stalking crouch while it closes in, and the violet glow pulsing (brighter on the wind-up)
const NSK_TUNE = gm => ({ bob: .012, sway: 0, lean: 0, jawSign: NSK_JAW, stalk: { amt: .22, drop: 22 * NSK.u, pitch: .25, head: -.5, tail: -.4 },
  pose(e, J, a) { const p = .78 + Math.sin(a.t * 3.1 + a.ph) * .22 + (e.wind > 0 ? .35 : 0) - (a.dead >= 0 ? Math.min(.6, a.dead * .4) : 0); gm.color.setRGB(p, p, p); } });
const _mobModel0 = mobModel;
mobModel = function (type) { return type === 'stalker' ? stalkerModel() : _mobModel0(type); };
// it melts into shadow at dawn
function stalkerTick(dt) {
  const w = game.w; if (!w) return;
  for (const e of [...mobs]) {
    if (e.type !== 'stalker') continue;
    if (game.dayF > .42) { e.fade = (e.fade || 0) + dt; if (Math.random() < dt * 14) burst(e.pos.x + (Math.random() - .5) * .8, e.pos.y + Math.random() * 1.1, e.pos.z + (Math.random() - .5) * .8, [90, 40, 160], 2, 1.4, .09, .7); if (e.fade > 1.6) { burst(e.pos.x, e.pos.y + .6, e.pos.z, [70, 30, 120], 30, 3, .12, 1); removeMob(e); } }
  }
  // one at a time, at night, far from light and from your base
  NSK.spawnT -= dt; if (NSK.spawnT > 0) return; NSK.spawnT = 7;
  const cr = R(); if (game.dayF >= .3 || cr.hostiles === false || game.safeT > 0 || P.spectator || P.dead || mobs.some(e => e.type === 'stalker')) return;
  if (mobs.filter(e => MOBDEF[e.type].kind === 'hostile' || MOBDEF[e.type].kind === 'predator').length >= 5 || Math.random() > .3) return;
  const a = Math.random() * 6.283, d = 28 + Math.random() * 16, x = Math.floor(P.pos.x + Math.cos(a) * d), z = Math.floor(P.pos.z + Math.sin(a) * d);
  if (!w.loaded(x, z)) return; const y = w.topAt(x, z) + 1; if (y < 2 || !canStand(x, y, z) || w.blockLightAt(x + .5, y + .5, z + .5) > .3 || nearBase(x, z)) return;
  const e = spawnMob('stalker', x + .5, y, z + .5); e.ph = Math.random() * 6;
}
const _chargesTick1 = chargesTick;
chargesTick = function (dt) { _chargesTick1(dt); stalkerTick(dt); };
