// ===== Pumpkin Head: the guardian of the Halloween pumpkin patches =====
// Built by hand from tiny voxel blocks after the concept sheet: a carved pumpkin head that burns from inside, a curling stem
// and vines, a tattered mossy cloak, twig arms with claws and a hanging iron lantern. It moves on the shared auto-rig.
// He stands quietly in his patch. Walk up to him or take a pumpkin and he wakes: claw swipes, a lantern fire burst, roots
// that grab your feet, flaming pumpkins thrown in an arc and a scream that throws you back. Each move has a wind-up.
// His head and lantern are real moving lights: they light the ground and blocks around him (and nearby creatures) with a
// flicker, glow through bloom on PC, and the thrown pumpkins light their path.
// Patches: about half of every 144 x 144 area holds one (from the world seed, nothing extra saved): a fenced field of
// pumpkins and vines, jack-o'-lanterns on the posts, hay bales with candles, a scarecrow, a dead tree hung with cobwebs,
// a little graveyard and low fog at night. Pumpkins break off for keeps; jack-o'-lanterns are crafted from a pumpkin and a torch.
// The title screen has "Meet Pumpkin Head", which starts a world at a patch at midnight.
const PKH = { size: 144, R: 9, show: false, u: .05, told: new Set(), t: 0, proj: [], flash: [], snare: null, fog: new Map(), bar: null, halo: null, fogTex: null, ember: 0 };
MOBDEF.pumpkinhead = { name: 'Pumpkin Head', hp: 130, hw: .45, h: 2.35, speed: 1.5, run: 4.3, kind: 'neutral', dmg: 6, drops: [['pumpkin', 2, 4], ['jack_o_lantern', 1, 1], ['fiber', 2, 4], ['stick', 1, 3]], col: [0xe8701a, 0x4a3426, 0x6a9a2a], snd: 120 };
for (const k of ['pumpkin', 'jack_o_lantern', 'hay_bale', 'pumpkin_vine', 'cobweb', 'old_fence', 'old_fence_z', 'gravestone']) NEW_KEYS.add(k);
ITEMS[B.old_fence_z].hidden = true; ITEMS[B.pumpkin_vine].hidden = true;
RECIPES.push({ out: I.jack_o_lantern, n: 1, ins: [[I.pumpkin, 1], [I.torch, 1]], st: 'bench' }, { out: I.old_fence, n: 4, ins: [[I.planks, 2], [I.stick, 2]], st: 'bench' }, { out: I.hay_bale, n: 1, ins: [[I.wheat !== undefined ? I.wheat : I.fiber, 6]], st: 'hand' });

// ----- pixel art for the new blocks -----
const _pkhArt = buildArt;
buildArt = function () {
  _pkhArt();
  const H = hexRGB, ribs = (x, y, r, base) => { const g = Math.abs(((x + 1) % 5) - 2); let c = jit(H(base), r, .1); c = sh(c, g === 2 ? .72 : g === 1 ? .9 : 1.08); if ((x * 7 + y * 3) % 11 === 0) c = sh(c, 1.12); return c; };
  drawTile('pumpkin_side', (x, y, r) => { let c = ribs(x, y, r, '#e8741c'); if (y === 0 || y === 15) c = sh(c, .78); return c; });
  drawTile('pumpkin_top', (x, y, r) => { const d = Math.hypot(x - 7.5, y - 7.5); if (d < 1.6) return jit(H('#5a3a1c'), r, .15); if (d < 2.6) return jit(H('#3e6a22'), r, .15);
    const a = Math.atan2(y - 7.5, x - 7.5), g = Math.abs(Math.sin(a * 5)); return sh(jit(H('#e07018'), r, .1), g < .25 ? .72 : 1 - d * .015); });
  drawTile('pumpkin_bot', (x, y, r) => sh(jit(H('#c25a12'), r, .1), Math.abs(Math.sin(Math.atan2(y - 7.5, x - 7.5) * 5)) < .25 ? .7 : .9));
  const face = (x, y) => { // 16 x 16: slanted eyes, a nose and a jagged grin
    const eye = (ex, s) => { const lx = (x - ex) * s, ly = 6 - y; return ly >= -2 + Math.abs(lx) * .5 && ly <= 1.5 + lx * .45 && Math.abs(lx) <= 2.5; };
    if (eye(4.5, -1) || eye(10.5, 1)) return 1; if (y >= 7 && y <= 8 && Math.abs(x - 7.5) <= (y - 6.5)) return 1;
    const bot = 12.5 - .05 * (x - 7.5) ** 2, top = bot - 2.4 + .03 * (x - 7.5) ** 2; if (x >= 2 && x <= 13 && y >= top && y <= bot) { if ((x === 5 || x === 10) && y <= top + 1) return 0; if ((x === 7 || x === 8) && y >= bot - 1) return 0; return 1; } return 0; };
  drawTile('jack_face', (x, y, r) => face(x, y) ? jit(H(y > 10 ? '#ffb030' : '#ffd25a'), r, .1) : sh(ribs(x, y, r, '#e06a16'), .92));
  glowTile('jack_face', (x, y) => face(x, y) ? [255, 170, 50] : null);
  drawTile('hay_side', (x, y, r) => { let c = jit(H('#d8b452'), r, .16); if ((x * 3 + y) % 7 === 0) c = sh(c, .75); if (y === 4 || y === 11) c = jit(H('#7a5a2a'), r, .1); return c; });
  drawTile('hay_top', (x, y, r) => { let c = jit(H('#e2c262'), r, .14); if ((x + y * 5) % 6 === 0) c = sh(c, .78); if (x === 4 || x === 11) c = jit(H('#7a5a2a'), r, .1); return c; });
  const cr = fn => (x, y, r) => fn(x, y, r) || [0, 0, 0, 0];
  drawTile('pumpkin_vine', cr((x, y, r) => { const c = 7.5 + Math.sin(y * .55) * 3; if (Math.abs(x - c) < 1) return jit(H('#4a7a22'), r, .2);
    if (y > 9 && Math.hypot(x - 4, y - 12) < 2.5) return jit(H('#5a8e2a'), r, .2); if (y < 8 && Math.hypot(x - 11, y - 5) < 2.2) return jit(H('#5a8e2a'), r, .2); if (x % 5 === 1 && y % 6 === 3) return H('#7aa83a'); }));
  drawTile('cobweb', cr((x, y) => { const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (Math.abs(Math.sin(a * 4)) < .12 || (Math.abs(d % 3 - 1.5) < .35 && d < 8)) return [230, 230, 236, 200]; }));
  drawTile('old_wood', (x, y, r) => { let c = jit(H('#6a5844'), r, .16); if (x % 4 === 0) c = sh(c, .7); if ((y * 5 + x) % 13 === 0) c = jit(H('#4a6a2a'), r, .2); return c; });
  drawTile('grave_stone', (x, y, r) => { let c = jit(H('#7a7a76'), r, .14); c = sh(c, 1 + vn(x, y, 3) * .14); if ((x === 7 || x === 8) && y >= 3 && y <= 10) c = sh(c, .55); if (y === 5 && x >= 5 && x <= 10) c = sh(c, .55);
    if (vn(x + 9, y * 2, 4) > .35) c = jit(H('#5a7a32'), r, .2); return c; });
};

// ----- the model: rigid micro-voxel parts -----
const PKH_C = { p: [.93, .45, .08], p2: [.84, .36, .05], pd: [.58, .2, .03], ph: [1, .6, .16], st: [.36, .24, .12], st2: [.26, .16, .08],
  v: [.34, .56, .15], v2: [.5, .72, .2], lf: [.42, .66, .17], m: [.38, .56, .16], m2: [.52, .7, .2], cl: [.34, .25, .19], cl2: [.27, .19, .15], cd: [.19, .13, .1], cp: [.36, .29, .32],
  tw: [.44, .28, .14], tw2: [.33, .2, .1], tw3: [.54, .35, .18], rope: [.62, .5, .3], ir: [.2, .2, .23], ir2: [.34, .34, .38], wd: [.4, .26, .13],
  g: [1, .8, .32], g2: [1, .56, .12], lg: [1, .78, .36], lc: [1, .95, .7] };
const PKH_GLOW = new Set(['g', 'g2', 'lg', 'lc']);
function pkhEll(c, cx, cy, cz, rx, ry, rz, key, lo = 0) { for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) {
  const d = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2; if (d <= 1 + hash3(x, y, z, 17) * .12 && d >= lo) { const k = typeof key === 'function' ? key(x, y, z, d) : key; if (k) c.push([x, y, z, k]); } } }
const pkhCloak = (x, y, z) => { const h = hash3(x, y, z, 5); return h < .08 ? 'm' : h < .5 ? 'cl' : h < .85 ? 'cl2' : 'cd'; };
const pkhBark = (x, y, z) => { const h = hash3(x, y, z, 9); return h < .1 ? 'm' : h < .5 ? 'tw' : h < .85 ? 'tw2' : 'tw3'; };
// the carved face, in grid units from the middle of the pumpkin's front
function pkhCarve(fx, fy) {
  for (const s of [-1, 1]) { const lx = (fx - 2.7 * s) * s, ly = fy - 1.7; if (ly <= 1.2 + lx * .45 && ly >= -1.4 + Math.abs(lx + .2) * .55 && Math.abs(lx) <= 2.2) return true; }
  if (fy >= -1.1 && fy <= .3 && Math.abs(fx) <= .9 - (fy + 1.1) * .5) return true;
  const mb = -3.6 + .075 * fx * fx, mt = mb + 2 - .05 * fx * fx;
  if (Math.abs(fx) <= 4.9 && fy >= mb && fy <= mt) { if ((Math.abs(fx - 1.6) < .7 || Math.abs(fx + 1.6) < .7) && fy > mt - 1) return false; if ((Math.abs(fx - 3.3) < .6 || Math.abs(fx) < .55 || Math.abs(fx + 3.3) < .6) && fy < mb + .9) return false; return true; }
  return false;
}
function pkhParts() {
  const P = {};
  // head: a ribbed pumpkin shell with the face carved through to a burning core, a curling stem, vines and leaves
  const h = [], cy = 6.5, rx = 6.6, ry = 5.4, rz = 6.2;
  pkhEll(h, 0, cy, 0, rx, ry, rz, (x, y, z, d) => {
    const fx = x + .5, fy = y + .5 - cy, fz = z + .5;
    if (d < .45) return null; if (d < .64) return 'g2';
    if (fz < -rz * .3 && pkhCarve(fx, fy)) return null;
    const f = ((Math.atan2(fz, fx) + Math.PI) / (Math.PI * 2) * 12) % 1; if (f < .17) return 'pd';
    return fy > ry * .55 ? 'ph' : hash3(x, y, z, 3) < .45 ? 'p2' : 'p'; });
  // a bright inner wall just behind each carved hole, so the face burns yellow
  for (let x = -6; x <= 6; x++) for (let y = 0; y <= 12; y++) if (pkhCarve(x + .5, y + .5 - cy)) { const zz = -Math.round(rz * Math.sqrt(Math.max(0, 1 - ((x + .5) / rx) ** 2 - ((y + .5 - cy) / ry) ** 2)) * .62); h.push([x, y, zz, 'g']); }
  for (let y = 10; y <= 13; y++) for (const [x, z] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) h.push([x, y, z, y === 10 ? 'st2' : hash3(x, y, z, 4) < .5 ? 'st' : 'st2']);
  for (const [x, y] of [[1, 14], [2, 14], [3, 15], [3, 16], [2, 17], [1, 17], [0, 16], [0, 15]]) h.push([x, y, -1, 'st']);
  for (const side of [1, -1]) for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * 6.283 * .9 + (side > 0 ? .3 : 3.4), y = Math.round(10.5 - t * 8.5), q = Math.max(0, 1 - ((y + .5 - cy) / ry) ** 2);
    const x = Math.round(Math.cos(a) * (rx * Math.sqrt(q) + .6)), z = Math.round(Math.sin(a) * (rz * Math.sqrt(q) + .6)); if (z < -2 && Math.abs(x) < 6) continue;
    h.push([x, y, z, 'v']); if (i % 6 === 3) { const ox = Math.sign(x) || 1; h.push([x + ox, y, z, 'lf'], [x + ox, y + 1, z, 'lf'], [x + ox * 2, y + 1, z, 'v2'], [x + ox, y, z + 1, 'lf']); } }
  for (const [x, y, z] of [[6, 11, 1], [7, 12, 1], [7, 13, 0], [8, 13, 1], [-6, 11, 2], [-7, 12, 2], [-7, 12, 1], [5, 12, 3], [-5, 12, -2]]) h.push([x, y, z, hash3(x, y, z, 6) < .5 ? 'lf' : 'v2']);
  P.head = h;
  // torso: a hunched cloaked body, a mossy mantle over the shoulders, a rope belt and a vine across the chest
  const b = []; pkhEll(b, 0, 7, -.4, 5.2, 7.6, 3.5, (x, y, z, d) => (y <= 2 && y >= 1 && d > .6) ? 'rope' : pkhCloak(x, y, z));
  pkhEll(b, 0, 12.6, .4, 8.4, 2.6, 4.5, (x, y, z) => y >= 13 && hash3(x, y, z, 8) < .55 ? (hash3(x, y, z, 2) < .5 ? 'm' : 'm2') : hash3(x, y, z, 4) < .5 ? 'cp' : 'cl');
  for (let y = 14; y <= 15; y++) for (const [x, z] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) b.push([x, y, z, 'tw2']);
  for (let y = 2; y <= 13; y++) { const x = Math.round(-4.5 + (13 - y) * .8), q = Math.max(0, 1 - (x / 5.2) ** 2 - ((y - 7) / 7.6) ** 2); b.push([x, y, Math.floor(-.4 - 3.5 * Math.sqrt(q)) - 1, y % 3 ? 'v' : 'lf']); }
  P.body = b;
  // the tattered skirt round the hips, and the long cloak down the back
  const sk = []; for (let a = 0; a < 6.283; a += .11) { const x = Math.round(Math.cos(a) * 5.6), z = Math.round(Math.sin(a) * 3.9 - .4), len = 5 + Math.floor(hash3(x, 7, z, 11) * 7) - (z < -2 ? 2 : 0);
    for (let k = 0; k <= len; k++) sk.push([x, -k, z, k === len ? 'cd' : hash3(x, k, z, 12) < .08 ? 'm' : k % 4 === 0 ? 'cl2' : 'cl']); }
  P.cape = sk;
  const ck = []; for (let x = -6; x <= 6; x++) { const len = 10 + Math.floor(hash3(x, 3, 0, 13) * 6); for (let y = 0; y >= -len; y--) { if (hash3(x, y, 1, 14) < .06) continue; ck.push([x, y, 0, y === -len ? 'cd' : hash3(x, y, 0, 15) < .1 ? 'm' : pkhCloak(x, y, 1)]); } }
  P.cloak = ck;
  // arms: twig limbs with a knotted elbow, mossy upper arms, a hand and four long curled claws
  const arm = s => { const a = [];
    for (let y = 0; y >= -12; y--) { const ox = Math.round(-y * .12 * s), oz = y < -6 ? Math.round((y + 6) * .3) : 0;
      for (const [x, z] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) a.push([x + ox, y, z + oz, y > -4 && hash3(x, y, z, 21) < .4 ? 'm' : pkhBark(x, y, z)]);
      if (y === -6) a.push([ox + s, y, 0, 'tw3'], [ox, y, 1, 'tw3']); }
    for (let x = -2; x <= 1; x++) for (let z = -3; z <= -1; z++) a.push([x + s, -13, z - 1, 'tw2']);
    for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) a.push([f - 2 + s, -14 - k, -3 - Math.floor(k * .6), k === 3 ? 'cd' : 'tw']);
    return a; };
  P.armL = arm(-1); P.armR = arm(1);
  // the lantern: an iron frame, glass that burns on every side, a bright core, a wooden base
  const ln = [];
  for (const [x, y] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) ln.push([x, y - 1, 0, 'ir']);
  for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) { ln.push([x, -3, z, 'ir']); if (Math.abs(x) < 2 && Math.abs(z) < 2) ln.push([x, -2, z, 'ir2']);
    for (let y = -9; y <= -4; y++) { const edge = Math.abs(x) === 2 || Math.abs(z) === 2, corner = Math.abs(x) === 2 && Math.abs(z) === 2; ln.push([x, y, z, corner || (edge && y === -4) ? 'ir' : edge ? 'lg' : 'lc']); }
    ln.push([x, -10, z, Math.abs(x) === 2 || Math.abs(z) === 2 ? 'ir' : 'wd']); if (Math.abs(x) < 2 && Math.abs(z) < 2) ln.push([x, -11, z, 'wd']); }
  P.lantern = ln;
  // legs: knotted twig legs on root-like feet with toes reaching forward
  const lg = []; for (let y = -1; y >= -14; y--) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) { if (Math.abs(x) + Math.abs(z) === 2 && hash3(x, y, z, 31) < .5) continue; lg.push([x, y, z, pkhBark(x, y, z)]); }
  for (const [x, z] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) lg.push([x, -8, z, 'tw3']);
  for (let x = -2; x <= 2; x++) for (let z = -3; z <= 2; z++) for (let y = -17; y <= -15; y++) { if (y === -15 && (Math.abs(x) === 2 || Math.abs(z) > 1)) continue; lg.push([x, y, z, y === -15 && hash3(x, y, z, 7) < .5 ? 'm' : 'tw2']); }
  for (const x of [-2, 0, 2]) lg.push([x, -17, -4, 'tw'], [x, -17, -5, 'cd']);
  P.leg = lg;
  return P;
}
function pkhHalo() {
  if (PKH.halo) return PKH.halo; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,230,150,1)'); g.addColorStop(.25, 'rgba(255,150,40,.55)'); g.addColorStop(1, 'rgba(255,90,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (PKH.halo = new THREE.CanvasTexture(c));
}
function pkhSprite(s, op) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pkhHalo(), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); return sp; }
function pumpkinModel() {
  if (!PKH.geo) { PKH.geo = {}; const ps = pkhParts(); for (const k in ps) PKH.geo[k] = rigVoxels(ps[k], PKH_C, PKH.u, PKH_GLOW, 37); }
  const u = PKH.u, g = new THREE.Group(), parts = { legs: [] }, mats = [];
  const bm = new THREE.MeshLambertMaterial({ vertexColors: true }); bm.userData.base = new THREE.Color(1, 1, 1); mats.push(bm);
  const gm = new THREE.MeshBasicMaterial({ vertexColors: true }); // the fire inside ignores the light around it
  const part = (k, x, y, z, par) => { const p = new THREE.Group(); p.position.set(x * u, y * u, z * u); const G = PKH.geo[k]; if (G.body) { const m = new THREE.Mesh(G.body, bm); m.layers.enable(2); p.add(m); } if (G.glow) p.add(new THREE.Mesh(G.glow, gm)); (par || g).add(p); return p; };
  const body = part('body', 0, 17, 0); parts.body = body;
  parts.head = part('head', 0, 15, -.5, body); parts.cape = part('cape', 0, 1, 0, body); parts.cloak = part('cloak', 0, 12, 3.6, body);
  parts.armL = part('armL', -8.3, 12.5, 0, body); parts.armR = part('armR', 8.3, 12.5, 0, body);
  parts.lantern = part('lantern', 1, -13.5, -2.5, parts.armR);
  for (const x of [-2.4, 2.4]) parts.legs.push(part('leg', x, 17, 0));
  const hh = pkhSprite(PCQ ? 1.7 : 1.35, .55); hh.position.set(0, 5.5 * u, -6.8 * u); parts.head.add(hh);
  const lh = pkhSprite(PCQ ? 1.25 : 1, .6); lh.position.set(0, -6.5 * u, 0); parts.lantern.add(lh);
  parts.armL.rotation.z = -.12; parts.armR.rotation.z = .08; parts.armR.rotation.x = -.25; // rest pose: the lantern held a little forward
  const m = RIG.attach({ g, parts, mats }, 'pumpkinhead', PKH_TUNE(gm, hh, lh)); m.parts.headGlow = hh; m.parts.lanternGlow = lh; return m;
}
// a hunched, swaying walk; the lantern swings on its handle; the fire flickers and flares on every wind-up
const PKH_TUNE = (gm, hh, lh) => ({ stride: .42, armSwing: .3, bob: .02, sway: .05, lean: .02, look: .75, lookUp: .3, cloth: .16, breathe: .015,
  pose(e, J, a) {
    const t = a.t + a.ph, k = e.pk || {}, ch = k.charge || 0, dead = a.dead >= 0 ? Math.max(0, 1 - a.dead * .5) : 1;
    const f = (.8 + Math.sin(t * 13.1) * .07 + Math.sin(t * 29.7 + 1.3) * .05 + Math.sin(t * 4.3) * .06) * (1 + ch * .55) * dead;
    e.pkF = f; gm.color.setRGB(Math.min(1.4, f * 1.05), f * (.9 + ch * .1), f * (.85 - ch * .2)); hh.material.opacity = .45 * f; lh.material.opacity = .5 * f;
    const ln = e.parts.lantern; if (ln) { ln.rotation.x = Math.sin(t * 1.9) * .14 - (e.parts.armR.rotation.x + .25) * .7; ln.rotation.z = Math.sin(t * 1.4) * .08; }
    const hd = J.head[0]; if (hd && k.mode === 'scream') hd.o.rotation.x += k.t < .6 ? .5 * k.t / .6 : Math.max(0, .5 - (k.t - .6) * 1.2) - .25 * Math.sin(Math.min(1, (k.t - .6) * 3) * Math.PI);
    if (k.mode === 'throw' && J.arm.length) { const r = J.arm.find(j => j.o === e.parts.armR); if (r) r.o.rotation.x += k.t < .7 ? -2.4 * k.t / .7 : -2.4 + Math.min(2.4, (k.t - .7) * 9); }
    if (k.mode === 'snare' && J.arm.length) for (const j of J.arm) { j.o.rotation.x -= Math.sin(Math.min(1, k.t / .8) * Math.PI * .5) * 1.2; j.o.rotation.z += j.side * .5 * Math.min(1, k.t / .8); }
  } });
const _pkhModel0 = mobModel;
mobModel = function (type) { return type === 'pumpkinhead' ? pumpkinModel() : _pkhModel0(type); };

// ----- moving lights: up to four go to the world shader each frame -----
const PKH_L = [], _pkV = new THREE.Vector3();
function pkhLight(x, y, z, r, cr, cg, cb) { PKH_L.push([x, y, z, r, cr, cg, cb]); }
const PKH_HOOKS = []; // other features add their moving lights here (xmas.js)
function pkhLights(dt) {
  PKH_L.length = 0; for (const f of PKH_HOOKS) f(dt);
  for (const e of mobs) if (e.type === 'pumpkinhead' && e.parts.headGlow) { const f = e.pkF || .8;
    e.parts.headGlow.getWorldPosition(_pkV); pkhLight(_pkV.x, _pkV.y, _pkV.z, 7.5, 1 * f, .45 * f, .1 * f);
    e.parts.lanternGlow.getWorldPosition(_pkV); pkhLight(_pkV.x, _pkV.y, _pkV.z, 8.5, 1.1 * f, .6 * f, .2 * f); }
  for (const p of PKH.proj) pkhLight(p.pos.x, p.pos.y, p.pos.z, 6, 1.3, .55, .12);
  for (let i = PKH.flash.length - 1; i >= 0; i--) { const o = PKH.flash[i]; o.t += dt; const k = 1 - o.t / o.life; if (k <= 0) { PKH.flash.splice(i, 1); continue; } pkhLight(o.x, o.y, o.z, o.r, o.c[0] * k, o.c[1] * k, o.c[2] * k); }
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  PKH_L.sort((a, b) => ((a[0] - cx) ** 2 + (a[1] - cy) ** 2 + (a[2] - cz) ** 2) - ((b[0] - cx) ** 2 + (b[1] - cy) ** 2 + (b[2] - cz) ** 2));
  for (let i = 0; i < 4; i++) { const L = PKH_L[i]; if (L) { UNI.uDP.value[i].set(L[0], L[1], L[2], L[3]); UNI.uDC.value[i].set(L[4], L[5], L[6]); } else { UNI.uDP.value[i].set(0, -999, 0, .001); UNI.uDC.value[i].set(0, 0, 0); } }
  // creatures standing in that light pick it up too (Pumpkin Head himself is lit by his own lantern)
  if (PKH_L.length) for (const e of mobs) { let r = 0, g = 0, b = 0; for (const L of PKH_L) { const d = Math.hypot(L[0] - e.pos.x, L[1] - e.pos.y - e.h * .5, L[2] - e.pos.z), fa = Math.max(0, 1 - d / L[3]); if (fa > 0) { r += L[4] * fa * fa; g += L[5] * fa * fa; b += L[6] * fa * fa; } }
    if (r + g + b > .01) for (const m of e.mats) { const B0 = m.userData.base; if (B0) m.color.add(tmpC.setRGB(B0.r * r * .8, B0.g * g * .8, B0.b * b * .8)); } }
}

// ----- the patches -----
const PKH_BAD = new Set(['desert', 'beach', 'swamp', 'volcanic', 'ocean', 'cosmic']);
function pkhSite(w, rx, rz) {
  if (!w._pkh) w._pkh = new Map(); const key = rx + ',' + rz; if (w._pkh.has(key)) return w._pkh.get(key);
  w._pkh.set(key, null); let site = null; const near0 = PKH.show && Math.abs(rx) <= 1 && Math.abs(rz) <= 1;
  if (!stNo(w) && (near0 || stR(w, rx, rz, 61) < .5)) for (let t = 0; t < (near0 ? 16 : 6) && !site; t++) {
    const X = rx * PKH.size + 22 + Math.floor(stR(w, rx * 17 + t, rz, 62) * (PKH.size - 44)), Z = rz * PKH.size + 22 + Math.floor(stR(w, rx, rz * 17 + t, 63) * (PKH.size - 44));
    const s = stSurvey(w, X, Z, 13, 3); if (s.wet > 0 || s.hi - s.lo > (near0 ? 8 : 6) || s.med > WH - 24 || s.med <= SEA + 1 || PKH_BAD.has(s.bio)) continue;
    const k = ksNear(w, X, Z), tn = tnNear(w, X, Z), rn = rnSite(w, Math.floor(X / RUIN.size), Math.floor(Z / RUIN.size));
    if ((k && Math.hypot(k.X - X, k.Z - Z) < 90) || (tn && Math.hypot(tn.X - X, tn.Z - Z) < 60) || (rn && Math.hypot(rn.X - X, rn.Z - Z) < 30) || !stFree(w, X, Z, 18)) continue;
    site = pkhBuild(w, X, Z, s.med, 'p' + key);
  }
  w._pkh.set(key, site); return site;
}
function pkhBuild(w, X, Z, G, id) {
  const S = stB(w), R = PKH.R, hs = (a, b, n) => hash3(X + a, n, Z + b, w.seed + 71), jacks = [];
  const jack = (x, y, z) => { S.put(x, y, z, B.jack_o_lantern); jacks.push([x + .5, y + .5, z + .5]); };
  stFlat(S, w, X - R - 6, Z - R - 6, X + R + 6, Z + R + 6, G, 4);
  for (let a = -R - 6; a <= R + 6; a++) for (let b = -R - 6; b <= R + 6; b++) { const x = X + a, z = Z + b, inside = Math.abs(a) <= R && Math.abs(b) <= R, row = (b + R) % 3 === 1;
    if (inside) S.put(x, G, z, row ? (hs(a, b, 1) < .5 ? B.mud : B.dirt) : hs(a, b, 2) < .3 ? B.roots : B.grass);
    else if (Math.max(Math.abs(a), Math.abs(b)) > R + 1) { const r = hs(a, b, 3); if (r < .07) S.put(x, G + 1, z, B.deadbush); else if (r < .2) S.put(x, G + 1, z, B.tallgrass); else if (r < .23) S.put(x, G + 1, z, B.pumpkin_vine); else if (r < .245) S.put(x, G + 1, z, B.pumpkin); } }
  // the field: rows of pumpkins on curling vines, a few already carved, the middle kept clear for its keeper
  for (let a = -R + 1; a <= R - 1; a++) for (let b = -R + 1; b <= R - 1; b++) { if (Math.abs(a) <= 1 && Math.abs(b) <= 1) continue; if (a === 0 && b > 0) continue;
    const x = X + a, z = Z + b, r = hs(a, b, 4); if ((b + R) % 3 === 1) { if (r < .07) jack(x, G + 1, z); else if (r < .46) S.put(x, G + 1, z, B.pumpkin); else if (r < .8) S.put(x, G + 1, z, B.pumpkin_vine); }
    else if (r < .12) S.put(x, G + 1, z, B.pumpkin_vine); else if (r < .16) S.put(x, G + 1, z, B.tallgrass); }
  for (let b = 2; b <= R + 5; b++) S.put(X, G, Z + b, B.gravel);
  // a weathered fence all round, jack-o'-lanterns on the corner and gate posts, a few boards fallen out
  for (let a = -R - 1; a <= R + 1; a++) for (const b of [-R - 1, R + 1]) { if (b > 0 && Math.abs(a) <= 1) continue; S.put(X + a, G + 1, Z + b, hs(a, b, 5) < .07 ? B.air : B.old_fence); }
  for (let b = -R; b <= R; b++) for (const a of [-R - 1, R + 1]) S.put(X + a, G + 1, Z + b, hs(a, b, 5) < .07 ? B.air : B.old_fence_z);
  for (const [a, b] of [[-R - 1, -R - 1], [R + 1, -R - 1], [-R - 1, R + 1], [R + 1, R + 1], [-2, R + 1], [2, R + 1]]) { S.put(X + a, G + 1, Z + b, B.log); S.put(X + a, G + 2, Z + b, B.log); jack(X + a, G + 3, Z + b); }
  for (const [a, b] of [[-R, -R], [R, -R], [-R, R], [R, R]]) S.put(X + a, G + 1, Z + b, B.cobweb);
  // hay bales with candles in two corners, a scarecrow on its post in a third
  for (const [a, b, n] of [[R - 1, -R + 1, 3], [R - 2, -R + 1, 2], [R - 1, -R + 2, 1], [-R + 1, R - 1, 2], [-R + 2, R - 1, 1]]) for (let k = 0; k < n; k++) S.put(X + a, G + 1 + k, Z + b, B.hay_bale);
  S.put(X + R - 1, G + 4, Z - R + 1, B.candle); jack(X + R - 2, G + 3, Z - R + 1); S.put(X + R - 1, G + 2, Z - R + 2, B.candle); S.put(X - R + 1, G + 3, Z + R - 1, B.candle); jack(X - R + 2, G + 2, Z + R - 1);
  { const a = -R + 2, b = -R + 2; S.put(X + a, G + 1, Z + b, B.log); S.put(X + a, G + 2, Z + b, B.log); S.put(X + a, G + 3, Z + b, B.hay_bale); S.put(X + a - 1, G + 3, Z + b, B.log_x); S.put(X + a + 1, G + 3, Z + b, B.log_x); jack(X + a, G + 4, Z + b); S.put(X + a + 1, G + 2, Z + b, B.cobweb); }
  // a little graveyard behind the field: mossy headstones, candles, fresh mounds
  for (const a of [-6, -3, 3, 6]) { const b = -R - 4; S.put(X + a, G + 1, Z + b, B.gravestone); S.put(X + a, G + 2, Z + b, hs(a, b, 6) < .5 ? B.candle : B.air); S.put(X + a, G, Z + b + 1, B.mud); S.put(X + a, G, Z + b + 2, B.mud); }
  jack(X, G + 1, Z - R - 4); S.put(X - 1, G + 1, Z - R - 5, B.candle); S.put(X + 1, G + 1, Z - R - 5, B.candle);
  // a dead tree hung with cobwebs and a jack-o'-lantern
  { const x = X + R + 4, z = Z + R + 3; for (let y = G + 1; y <= G + 6; y++) S.put(x, y, z, B.log); S.put(x + 1, G + 5, z, B.log_x); S.put(x + 2, G + 6, z, B.log_x); S.put(x - 1, G + 4, z, B.log_x); S.put(x, G + 6, z + 1, B.log_z); S.put(x, G + 7, z + 1, B.log_z);
    S.put(x + 1, G + 4, z, B.cobweb); S.put(x - 1, G + 3, z, B.cobweb); S.put(x + 2, G + 5, z, B.cobweb); jack(x + 1, G + 1, z + 1); }
  S.done(); return { id, X, Z, G, R, jacks };
}
// make sure a chunk's patches are known before it is built (after the castles, towns and wayside places they keep clear of)
const _pkhGenerate = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const x = cx * CS, z = cz * CS, rx = Math.floor(x / PKH.size), rz = Math.floor(z / PKH.size);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) pkhSite(this, rx + a, rz + b);
  return _pkhGenerate.call(this, cx, cz, pre);
};
const pkhIn = (s, x, z, m = 1) => Math.abs(x - s.X - .5) <= s.R + m && Math.abs(z - s.Z - .5) <= s.R + m;

// ----- his behaviour -----
function pkhWake(e, why) {
  const k = e.pk; e.aggro = 30; if (k.angry) return; k.angry = true; k.mode = 'scream'; k.t = 0; k.hit = false; k.cd = 1.2;
  toast(why === 'take' ? 'Pumpkin Head saw you take from his patch' : 'Pumpkin Head wakes'); tone(180, .9, 'sawtooth', .06, 520);
}
function pkhPush(e, f) { const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, l = Math.hypot(dx, dz) || 1; P.vel.x += dx / l * f; P.vel.z += dz / l * f; P.vel.y = Math.max(P.vel.y, f * .45); }
function pkhFireRing(x, y, z, r, n) { for (let i = 0; i < n; i++) { const a = i / n * 6.283; gkFlame(x + Math.cos(a) * r * .5, y + .3, z + Math.sin(a) * r * .5, Math.cos(a) * r * 1.4, .8 + Math.random(), Math.sin(a) * r * 1.4, .1, .7, 0); } }
function pkhAI(e, dt) {
  const s = e.pkS, k = e.pk || (e.pk = { mode: '', t: 0, cd: 2, charge: 0, angry: false }), cr = R(); if (!s) return;
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz), dy = Math.abs(P.pos.y - e.pos.y), can = !P.dead && !P.spectator && cr.damage && !(game.safeT > 0);
  const away = Math.hypot(P.pos.x - s.X - .5, P.pos.z - s.Z - .5), home = Math.hypot(e.pos.x - s.X - .5, e.pos.z - s.Z - .5);
  const face = () => { const ty = Math.atan2(-dx, -dz); let a = ty - e.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); e.yaw += a * Math.min(1, dt * 7); };
  // he wakes when you come close in his patch, and lets you go once you are well away
  if (!k.angry && can && dist < 5 && dy < 3 && pkhIn(s, P.pos.x, P.pos.z, 3)) pkhWake(e, 'near');
  if (k.angry && (away > s.R + 16 || P.dead || !can && !k.mode)) { k.angry = false; k.mode = ''; e.aggro = 0; if (!P.dead) toast('Pumpkin Head goes back to his patch'); }
  if (k.angry) e.aggro = Math.max(e.aggro, 3); else { e.aggro = 0; e.hp = Math.min(MOBDEF.pumpkinhead.hp, e.hp + dt * 3);
    if (home > 3) { e.vel.x += (s.X + .5 - e.pos.x) / home * dt * 6; e.vel.z += (s.Z + .5 - e.pos.z) / home * dt * 6; } else if (Math.hypot(e.vel.x, e.vel.z) < .3) e.yaw += Math.atan2(Math.sin(Math.PI - e.yaw), Math.cos(Math.PI - e.yaw)) * Math.min(1, dt); }
  k.charge += ((k.mode && !k.hit ? 1 : 0) - k.charge) * Math.min(1, dt * 6);
  if (k.mode) { k.t += dt; e.atkCd = Math.max(e.atkCd, .5); e.vel.x *= .5; e.vel.z *= .5; }
  if (k.mode === 'scream') { // head thrown back, then a shriek that throws you off your feet
    face(); if (k.t < .6 && Math.random() < dt * 30) burst(e.pos.x, e.pos.y + 2.1, e.pos.z, [255, 150, 40], 1, 1.2, .07, .5);
    if (!k.hit && k.t >= .6) { k.hit = true; comicPop(e.pos.x, e.pos.y + 2.8, e.pos.z, 'SHRIEEEK!', 'crit'); tone(900, .6, 'sawtooth', .07, 140); tone(620, .7, 'square', .04, 90, .05); game.shake = .45;
      for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; burst(e.pos.x + Math.cos(a) * 1.2, e.pos.y + 1.6, e.pos.z + Math.sin(a) * 1.2, [255, 170, 60], 1, 5, .09, .6); }
      PKH.flash.push({ x: e.pos.x, y: e.pos.y + 2, z: e.pos.z, r: 11, c: [1.6, .8, .2], t: 0, life: .5 }); if (can && dist < 7 && dy < 3) { damage(3, 'mob', e.pos); pkhPush(e, 9); } }
    if (k.t > 1.2) { k.mode = ''; k.t = 0; }
  } else if (k.mode === 'burst') { // lantern raised high, a red ring on the ground, then a wave of fire
    face(); if (!k.hit && Math.random() < dt * 25) gkFlame(e.pos.x + (Math.random() - .5) * .4, e.pos.y + 2.4, e.pos.z + (Math.random() - .5) * .4, 0, 1.5, 0, .08, .5, 0);
    if (!k.hit && k.t >= .85) { k.hit = true; sfx('boom'); pkhFireRing(e.pos.x, e.pos.y, e.pos.z, 3.2, 28); burst(e.pos.x, e.pos.y + .5, e.pos.z, [255, 120, 20], 24, 4, .12, .8); game.shake = .3;
      PKH.flash.push({ x: e.pos.x, y: e.pos.y + 1.2, z: e.pos.z, r: 13, c: [2.4, 1.1, .25], t: 0, life: .6 }); if (can && dist < 4.6 && dy < 2.4) { damage(9, 'mob', e.pos); pkhPush(e, 7); } }
    if (k.t > 1.4) { k.mode = ''; k.t = 0; }
  } else if (k.mode === 'snare') { // roots break the ground under you and hold your feet
    face(); if (!k.hit && Math.random() < dt * 20) burst(k.at.x + (Math.random() - .5) * 1.6, k.at.y + .1, k.at.z + (Math.random() - .5) * 1.6, [90, 140, 40], 1, 1.5, .08, .5);
    if (!k.hit && k.t >= .85) { k.hit = true; sfx('mob', 90); burst(k.at.x, k.at.y + .4, k.at.z, [80, 120, 40], 18, 3, .1, .8);
      if (can && Math.hypot(P.pos.x - k.at.x, P.pos.z - k.at.z) < 1.9 && Math.abs(P.pos.y - k.at.y) < 1.5) { damage(4, 'mob', e.pos); pkhRoots(P.pos.x, P.pos.y, P.pos.z, 1.6); toast('Roots hold your feet'); } else pkhRoots(k.at.x, k.at.y, k.at.z, .6); }
    if (k.t > 1.2) { k.mode = ''; k.t = 0; }
  } else if (k.mode === 'throw') { // a burning pumpkin lobbed from his claw
    face(); if (!k.hit && k.t >= .7) { k.hit = true; pkhThrow(e); }
    if (k.t > 1.1) { k.mode = ''; k.t = 0; }
  } else if (k.angry && can) {
    k.cd -= dt; k.screamCd = (k.screamCd || 9) - dt;
    if (k.cd <= 0) { const pick = (m, cd) => { k.mode = m; k.t = 0; k.hit = false; k.cd = cd + Math.random() * 1.2; };
      if (k.screamCd <= 0 && dist < 8) { pick('scream', 2.2); k.screamCd = 12 + Math.random() * 6; tone(140, .6, 'sawtooth', .05, 420); }
      else if (dist < 4.6 && dy < 2.4 && Math.random() < .6) { pick('burst', 2.6); bsWarn(e.pos, 4.6, .85); e.anim && (e.anim.once = { k: 'cast', t: 0, len: 1.1 }); tone(90, .8, 'sawtooth', .05, 200); }
      else if (dist >= 4 && dist < 13 && dy < 3 && Math.random() < .5) { pick('snare', 2.8); k.at = P.pos.clone(); bsWarn(k.at, 1.9, .85); tone(70, .8, 'triangle', .07, 50); }
      else if (dist >= 6 && dist < 22) { pick('throw', 2.4); tone(220, .5, 'sawtooth', .04, 330); }
      else k.cd = .4; }
  }
}
// the root snare: green twisting roots round your feet for a moment, and you can't walk out of them
const PKH_RM = new THREE.MeshLambertMaterial({ color: 0x4a6a24 }), PKH_RM2 = new THREE.MeshLambertMaterial({ color: 0x5a3a1c });
function pkhRoots(x, y, z, hold) {
  const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + Math.random() * .4, r = .35 + Math.random() * .2, m = new THREE.Mesh(mobGeo, i % 2 ? PKH_RM : PKH_RM2);
    m.scale.set(.09, .7 + Math.random() * .5, .09); m.position.set(Math.cos(a) * r, .3, Math.sin(a) * r); m.rotation.set(Math.sin(a) * -.5, 0, Math.cos(a) * .5); g.add(m); }
  g.position.set(x, Math.floor(y + .01), z); g.scale.y = .05; scene.add(g); PKH.snare = { g, t: 0, hold, x, z, on: hold > 1 };
}
const _pkhUpdatePlayer = updatePlayer;
updatePlayer = function (dt) {
  _pkhUpdatePlayer(dt); const s = PKH.snare; if (!s) return;
  s.t += dt; s.g.scale.y = Math.min(1, s.t / .2) * (s.t > s.hold ? Math.max(0, 1 - (s.t - s.hold) / .3) : 1); s.g.rotation.y += dt * .6;
  if (s.on && s.t < s.hold && !P.dead) { P.pos.x += (s.x - P.pos.x) * Math.min(1, dt * 12); P.pos.z += (s.z - P.pos.z) * Math.min(1, dt * 12); P.vel.x *= .1; P.vel.z *= .1; }
  if (s.t > s.hold + .3) { scene.remove(s.g); PKH.snare = null; }
};
// thrown pumpkins: a little carved pumpkin, burning, that bursts into fire where it lands
function pkhBall() {
  if (!PKH.ball) { const c = []; pkhEll(c, 0, 0, 0, 3.2, 2.7, 3.2, (x, y, z, d) => d < .5 ? 'g2' : (z < -1 && pkhCarve((x + .5) * 2, (y + .5) * 2)) ? null : (((Math.atan2(z + .5, x + .5) + 3.14) / 6.283 * 10) % 1 < .2 ? 'pd' : 'p'));
    c.push([0, 3, 0, 'st'], [0, 4, 0, 'st']); PKH.ball = rigVoxels(c, PKH_C, .065, PKH_GLOW, 41);
    PKH.ballM = [new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x401000 }), new THREE.MeshBasicMaterial({ vertexColors: true })]; }
  const g = new THREE.Group(); g.add(new THREE.Mesh(PKH.ball.body, PKH.ballM[0])); if (PKH.ball.glow) g.add(new THREE.Mesh(PKH.ball.glow, PKH.ballM[1])); g.add(pkhSprite(.9, .6)); return g;
}
function pkhThrow(e) {
  const g = pkhBall(); e.parts.armR.getWorldPosition(_pkV); const from = _pkV.clone(); from.y += .3;
  const lead = Math.min(.6, from.distanceTo(P.pos) / 22), tx = P.pos.x + P.vel.x * lead, ty = P.pos.y + .6, tz = P.pos.z + P.vel.z * lead;
  const T = clamp(Math.hypot(tx - from.x, tz - from.z) / 11, .55, 1.5), G0 = 16, vel = new THREE.Vector3((tx - from.x) / T, (ty - from.y) / T + .5 * G0 * T, (tz - from.z) / T);
  g.position.copy(from); scene.add(g); PKH.proj.push({ g, pos: g.position, vel, t: 0, G0 }); sfx('mob', 140);
}
function pkhProj(dt) {
  const w = game.w;
  for (let i = PKH.proj.length - 1; i >= 0; i--) { const p = PKH.proj[i]; p.t += dt; p.vel.y -= p.G0 * dt; p.pos.addScaledVector(p.vel, dt); p.g.rotation.x += dt * 7; p.g.rotation.y += dt * 4;
    if (Math.random() < dt * 40) gkFlame(p.pos.x, p.pos.y, p.pos.z, -p.vel.x * .1, .6, -p.vel.z * .1, .08, .45, 0);
    const hitP = Math.hypot(P.pos.x - p.pos.x, P.pos.y + .9 - p.pos.y, P.pos.z - p.pos.z) < .9, hitB = w && isOpq(w.get(Math.floor(p.pos.x), Math.floor(p.pos.y - .15), Math.floor(p.pos.z)));
    if (!hitP && !hitB && p.t < 3.5) continue;
    scene.remove(p.g); PKH.proj.splice(i, 1); sfx('boom'); pkhFireRing(p.pos.x, p.pos.y, p.pos.z, 2.2, 18); burst(p.pos.x, p.pos.y + .3, p.pos.z, [255, 130, 30], 20, 4, .11, .8); burst(p.pos.x, p.pos.y + .3, p.pos.z, [230, 110, 20], 10, 3, .16, 1.1);
    PKH.flash.push({ x: p.pos.x, y: p.pos.y + .8, z: p.pos.z, r: 10, c: [2.2, 1, .2], t: 0, life: .7 });
    const d = Math.hypot(P.pos.x - p.pos.x, P.pos.y + .9 - p.pos.y, P.pos.z - p.pos.z), cr = R(); if (d < 2.6 && cr.damage && !P.dead) damage(Math.round(9 * (1 - d / 3.2)) + 1, 'mob', p.pos);
  }
}
// low fog drifting over the patch at night, and embers rising from the jack-o'-lanterns
function pkhFogTex() { if (PKH.fogTex) return PKH.fogTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (PKH.fogTex = new THREE.CanvasTexture(c)); }
function pkhFog(s, dt, dd) {
  let f = PKH.fog.get(s.id);
  if (dd > 80) { if (f) { for (const o of f) { scene.remove(o.sp); o.sp.material.dispose(); } PKH.fog.delete(s.id); } return; }
  if (!f) { f = []; const n = PCQ ? 16 : 9; for (let i = 0; i < n; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pkhFogTex(), color: 0xb8c0d0, transparent: true, depthWrite: false, opacity: 0 }));
      const sc = 5 + Math.random() * 4; sp.scale.set(sc * 1.6, sc * .5, 1); f.push({ sp, a: Math.random() * 6.283, r: Math.random() * (s.R + 4), sp0: .05 + Math.random() * .08, y: s.G + 1.1 + Math.random() * .7 }); scene.add(sp); } PKH.fog.set(s.id, f); }
  const night = clamp((.42 - game.dayF) / .3, 0, 1) * (1 - game.rain * .5);
  for (const o of f) { o.a += o.sp0 * dt; o.sp.position.set(s.X + .5 + Math.cos(o.a) * o.r, o.y + Math.sin(o.a * 3) * .15, s.Z + .5 + Math.sin(o.a) * o.r); o.sp.material.opacity = .05 + .3 * night; o.sp.visible = night > .05 || dd < 30; }
  if (night > .2 && s.jacks.length && dd < 40) { PKH.ember -= dt; if (PKH.ember < 0) { PKH.ember = .18; const j = s.jacks[Math.floor(Math.random() * s.jacks.length)]; burst(j[0], j[1] + .35, j[2], [255, 150, 40], 1, .5, .05, 1.4); } }
}
// a health bar along the top while he fights you
function pkhBar(e) {
  let el = PKH.bar;
  if (!e) { if (el) el.style.display = 'none'; return; }
  if (!el) { el = PKH.bar = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 54px);transform:translateX(-50%);width:min(66vw,400px);z-index:20;pointer-events:none;text-align:center;font-family:Cinzel,serif;color:#ffd9a0;font-size:14px;letter-spacing:.06em;text-shadow:0 2px 4px #000';
    el.innerHTML = '<div>Pumpkin Head, Keeper of the Patch</div><div style="margin-top:4px;height:10px;border:1px solid #c86a1a;background:rgba(20,10,4,.7);border-radius:3px;overflow:hidden"><div style="height:100%;width:100%;background:linear-gradient(#ff9a2a,#a84a08)"></div></div>'; document.body.appendChild(el); }
  el.style.display = ''; el.lastChild.firstChild.style.width = Math.max(0, e.hp / MOBDEF.pumpkinhead.hp * 100) + '%';
}
const _pkhUpdateMobs = updateMobs;
updateMobs = function (dt) {
  _pkhUpdateMobs(dt); let fight = null;
  for (const e of mobs) if (e.type === 'pumpkinhead' && e.hp > 0) { pkhAI(e, dt); if (e.pk && e.pk.angry && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 30) fight = e; }
  pkhProj(dt); pkhLights(dt); pkhBar(fight);
};
// keepers come and go with the player; one killed stays gone until the next day
let pkhT = 0;
function pkhTick(dt) {
  const w = game.w; if (!w || !w._pkh || P.spectator) return;
  for (const s of w._pkh.values()) if (s) pkhFog(s, dt, Math.hypot(P.pos.x - s.X, P.pos.z - s.Z));
  pkhT -= dt; if (pkhT > 0) return; pkhT = .5;
  for (const s of w._pkh.values()) { if (!s) continue; const dd = Math.hypot(P.pos.x - s.X, P.pos.z - s.Z), e = mobs.find(m => m.type === 'pumpkinhead' && m.pkId === s.id);
    if (dd < 30 && !PKH.told.has(s.id)) { PKH.told.add(s.id); toast(e || dd > 60 ? 'A pumpkin patch. Something tall stands very still among the pumpkins' : 'A pumpkin patch, lit by carved pumpkins'); }
    if (e) { if (dd > 90) removeMob(e); continue; }
    if (dd > 56 || (w._pkhDead && w._pkhDead.get(s.id) === game.day) || !w.loaded(s.X, s.Z)) continue;
    const ne = spawnMob('pumpkinhead', s.X + .5, s.G + 1, s.Z + .5, { persist: true, home: [s.X, s.G + 1, s.Z] }); if (ne) { ne.pkId = s.id; ne.pkS = s; ne.yaw = Math.PI; } }
}
const _pkhSpawnTick = spawnTick;
spawnTick = function (dt) { _pkhSpawnTick(dt); pkhTick(dt); };
const _pkhKill = killMob;
killMob = function (e, byPlayer) {
  if (e.type === 'pumpkinhead' && game.w) { if (!game.w._pkhDead) game.w._pkhDead = new Map(); game.w._pkhDead.set(e.pkId, game.day);
    toast('Pumpkin Head falls apart into the soil. The patch is quiet until tomorrow'); pkhFireRing(e.pos.x, e.pos.y, e.pos.z, 2.5, 24); PKH.flash.push({ x: e.pos.x, y: e.pos.y + 1.5, z: e.pos.z, r: 12, c: [2, .9, .2], t: 0, life: 1.2 }); }
  return _pkhKill(e, byPlayer);
};
// taking a pumpkin (or a jack-o'-lantern) from a guarded patch wakes him
const _pkhBreak = breakBlock;
breakBlock = function (h, ok) {
  const id = h && h.id, r = _pkhBreak(h, ok);
  if ((id === B.pumpkin || id === B.jack_o_lantern) && game.w && game.w.get(h.x, h.y, h.z) !== id && game.w._pkh) for (const s of game.w._pkh.values()) if (s && pkhIn(s, h.x + .5, h.z + .5, 2)) {
    const e = mobs.find(m => m.type === 'pumpkinhead' && m.pkId === s.id && m.hp > 0); if (e) { e.pk = e.pk || { mode: '', t: 0, cd: 2, charge: 0, angry: false }; pkhWake(e, 'take'); } }
  return r;
};

// ----- "Meet Pumpkin Head": a world that starts at a patch, at midnight -----
const _pkhFind = findLand;
findLand = function (w, x0, z0, test) {
  if (!PKH.show) return _pkhFind(w, x0, z0, test);
  let best = null; for (let r = 0; r <= 2 && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const s = pkhSite(w, a, b); if (s && (!best || Math.hypot(s.X, s.Z) < Math.hypot(best.X, best.Z))) best = s; }
  PKH.showSite = best; return best ? [best.X, best.Z + best.R + 7] : _pkhFind(w, x0, z0, test);
};
const _pkhStart = startWorld;
startWorld = function (...a) {
  PKH.proj.length = PKH.flash.length = 0; for (const f of PKH.fog.values()) for (const o of f) scene.remove(o.sp); PKH.fog.clear(); PKH.told.clear(); if (PKH.snare) { scene.remove(PKH.snare.g); PKH.snare = null; }
  const after = () => { if (!PKH.show) return; PKH.show = false; game.time = SZN.daylight + (1 - SZN.daylight) * .5; game.safeT = 4; P.yaw = 0; P.pitch = -.08;
    give(I.iron_sword, 1, true); give(I.torch, 8, true); give(I.cooked_meat, 6, true); toast('Pumpkin Head guards the patch ahead. Walk in, or take a pumpkin, to wake him'); };
  const r = _pkhStart(...a); if (r && r.then) return r.then(v => { after(); return v; }, er => { PKH.show = false; throw er; }); after(); return r;
};
{ const ref = document.getElementById('bBuild');
  if (ref) { const b = document.createElement('button'); b.className = 'mbtn'; b.id = 'bPumpkin';
    b.innerHTML = '<span class="mi"><svg viewBox="0 0 24 24"><path d="M12 6.5c-1-2.3.3-4 2.2-4.2" stroke="#6a4a1c" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="12" cy="14" rx="9.5" ry="7.5" fill="#e8741c" stroke="#5a2a08" stroke-width="1.3"/><path d="M8.5 7.5c-1.5 3-1.5 10 0 13M15.5 7.5c1.5 3 1.5 10 0 13" stroke="#b4500e" stroke-width="1.1" fill="none"/><path d="M6.5 11.5l3 1.2-2.4 1.6zM17.5 11.5l-3 1.2 2.4 1.6zM6.8 16.2c2 2.6 8.4 2.6 10.4 0l-1.6.6-1-1-1.3 1-1.3-1-1.3 1-1-1z" fill="#ffd25a"/></svg></span><span class="ml">Meet Pumpkin Head<small>Start at his Halloween patch at midnight</small></span>';
    ref.after(b);
    b.onclick = async () => { audioInit(); PKH.show = true; const seedText = normSeed('pumpkin hollow ' + (worldIndex().length + 1));
      const cfg = { id: 'w' + Date.now().toString(36), name: 'Pumpkin Hollow', mode: 'survival', R: settings.dist, hc: 'spectate', seedText, seed: seedOf(seedText) };
      try { await startWorld(cfg); } catch (er) { console.error(er); PKH.show = false; $('loading').classList.add('hide'); showMenu('title'); toast('Could not start: ' + er.message); } }; } }
