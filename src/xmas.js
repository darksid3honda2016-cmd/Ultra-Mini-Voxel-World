// ===== Christmas wonderland =====
// Every newer world has a big snowy wonderland 220 to 480 blocks from the centre (its direction, size and outline come from
// the seed) and smaller ones further out; seed 24 is a world that is nothing but Christmas (world.js xmasF).
// - Groves, from the seed, on most 64 x 64 stretches of wonderland: a giant tree (in about half, and always at the heart of
//   the big wonderland), three to seven small trees, presents under every tree, giant candy canes. Each tree has a glowing
//   core that lights the snow round it, a spiral of string lights, baubles and a gold star. Each tree picks its own light
//   show (twinkle, chase, colour cycle, blinking groups) and colours.
// - Lights are drawn as a few instanced meshes for the whole world (bulbs, soft glow halos, baubles, stars), animated on the
//   graphics card, so hundreds of lights cost a handful of draw calls; halos only grow strong at night. The nearest lit
//   tree also lights the ground around it with a moving coloured light.
// - Snow falls in the wonderland. Snowmen hop about and wave at you; reindeer graze in small herds.
// - Santa's sleigh, pulled by reindeer with Rudolph in front, flies over now and then (every few minutes in seed 24, more
//   rarely in other worlds when you are in or near a wonderland). It drops 10 to 12 glowing presents well spread round you:
//   each one streaks down, opens a little parachute and drifts slowly to the ground, then stays lit with a beam of light
//   for 15 minutes. Walk into one to open it. Live presents blink yellow on the mini map and world map (mapMarkAdd).
// - Seed 24 also turns the towns, villages and farms wintry: snow for grass, icing roofs, gingerbread walls on some
//   houses, a decorated giant tree on every town square and lights along every roof.
const XM = { size: 64, told: new Set(), U: { uT: { value: 0 }, uGlow: { value: 1 }, uNight: { value: 0 } }, pool: null, act: '', dirty: true, rt: 0,
  snow: null, santa: null, santaT: 30, gifts: [], gid: 0, spT: 0, near: 0, lightT: 0 };
const UMV_MARKERS = (typeof window !== 'undefined' && window.UMV_MARKERS) || new Map(); if (typeof window !== 'undefined') window.UMV_MARKERS = UMV_MARKERS;
for (const k of ['gift_red', 'gift_blue', 'gift_green', 'candy_cane', 'candy_block', 'ice', 'gingerbread', 'icing', 'xmas_glow']) NEW_KEYS.add(k);
ITEMS[B.xmas_glow].hidden = true; ITEMS[B.gift_blue].hidden = true; ITEMS[B.gift_green].hidden = true;
RECIPES.push({ out: I.candy_block, n: 1, ins: [[I.candy_cane, 4]], st: 'hand' }, { out: I.icing, n: 2, ins: [[I.snowball, 4]], st: 'hand' },
  { out: I.gingerbread, n: 4, ins: [[I.wheat !== undefined ? I.wheat : I.fiber, 3], [I.planks, 2]], st: 'bench' });

// ----- pixel art -----
const _xmArt = buildArt;
buildArt = function () {
  _xmArt();
  const H = hexRGB;
  for (const [nm, c, rb] of [['gift_red', '#c81e2a', '#f2c63a'], ['gift_blue', '#2a4ac8', '#f4f4f4'], ['gift_green', '#1f8a3e', '#e8303a']]) {
    drawTile(nm, (x, y, r) => { if (x === 7 || x === 8) return jit(H(rb), r, .06); let c0 = jit(H(c), r, .07); if ((x + y * 3) % 9 === 0) c0 = sh(c0, 1.2); return c0; });
    drawTile(nm + '_top', (x, y, r) => { const bow = Math.hypot(x - 7.5, y - 7.5) < 2.6 || (Math.abs(x - y) < 1.2 || Math.abs(x + y - 15) < 1.2) && Math.hypot(x - 7.5, y - 7.5) < 5;
      if (x === 7 || x === 8 || y === 7 || y === 8 || bow) return sh(jit(H(rb), r, .06), bow ? 1.1 : 1); return jit(H(c), r, .07); });
  }
  drawTile('candy', (x, y, r) => jit(((x + y + 32) >> 2) % 2 ? H('#f8f6f2') : H('#d4202c'), r, .04));
  drawTile('ice', (x, y, r) => { let c = jit(H('#a8d4f0'), r, .05); const k = Math.abs(((x * 3 + y * 7) % 23) - 11); if (k < 1) c = sh(c, 1.18); if (vn(x, y, 6) > .4) c = sh(c, 1.08); return c; });
  drawTile('gingerbread', (x, y, r) => { let c = jit(H('#a8642a'), r, .1); if (y === 0 || y === 15 || ((x + 1) % 8 === 0 && (y >> 2) % 2 === 0)) c = jit(H('#f6f2ec'), r, .04); else if ((x * 5 + y * 3) % 17 === 0) c = sh(c, .7); return c; });
  drawTile('icing', (x, y, r) => { let c = jit(H('#f8f8fc'), r, .03); if (y > 10 && Math.sin(x * 1.4) * 2 + 12 < y) c = jit(H('#e8a0b8'), r, .06); if (hash3(x, y, 1, 11) < .04) c = [[230, 40, 50], [40, 170, 70], [250, 210, 60]][(x + y) % 3]; return c; });
};

// ----- where the wonderland's heart is (same numbers as World.xmasF) -----
function xmAnchor(w) { if (w.gv >= 6 && w.seed === 1) return [-500, -420]; const S = w.seed, a = hash3(31, 7, 5, S) * 6.2832, D = 220 + hash3(9, 31, 2, S) * 260; return [Math.round(Math.cos(a) * D), Math.round(Math.sin(a) * D)]; }

// ----- the trees -----
const XM_PAL = [[[1, .12, .1], [.1, 1, .2], [.15, .35, 1], [1, .78, .15], [1, .3, .8]], [[1, .82, .5]], [[1, .15, .12], [1, 1, 1]], [[.3, .6, 1], [.8, .95, 1], [1, 1, 1]], [[1, .78, .15], [1, .12, .1], [.1, 1, .2]]];
const XM_ORN = [[.85, .08, .1], [1, .78, .2], [.8, .82, .9], [.12, .3, .9], [.1, .6, .25], [.7, .1, .6]];
// a decorated tree at (x, gy, z) standing on ground gy; H tall. Lights, baubles and the star go into dec.
function xmTree(S, w, x, gy, z, H, dec, k) {
  const big = H >= 15, R0 = big ? H * .34 : Math.max(2.2, H * .4), base = gy + (big ? 3 : 2), top = gy + H, T = big ? 5 : 3;
  const hs = n => hash3(x, n, z, w.seed + 97 + k), rad = y => { const f = (y - base) / Math.max(1, top - base), q = ((y - base) % T) / T; return Math.max(.6, R0 * (1 - f) * (1 - .26 * q) + .2); };
  for (let y = gy + 1; y < top - 1; y++) { S.put(x, y, z, B.pine_log); if (big && y < gy + H * .7) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (y < gy + H * .35 || (a + b) > 0) S.put(x + a, y, z + b, B.pine_log); }
  for (const f of big ? [.2, .45, .7] : [.45]) S.put(x, gy + Math.max(1, Math.round(H * f)), z, B.xmas_glow);
  for (let y = base; y <= top; y++) { const r = rad(y), ri = Math.ceil(r), q = ((y - base) % T);
    for (let a = -ri; a <= ri; a++) for (let b = -ri; b <= ri; b++) { const d = Math.hypot(a, b); if (d > r + (hash3(x + a, y, z + b, 5) - .5) * .7 || (a === 0 && b === 0 && y < top - 1)) continue;
      S.put(x + a, y, z + b, q === T - 1 && d > r - 1.6 || hash3(x + a, y, z + b, 9) < .12 ? B.snow_leaves : B.pine_leaves); } }
  S.put(x, top + 1, z, B.pine_leaves);
  // lights: one string spiralling up, plus loose bulbs; each bulb remembers the needle block it hangs on
  const pal = XM_PAL[Math.floor(hs(1) * XM_PAL.length)], mode = Math.floor(hs(2) * 4), turns = big ? 5.5 + hs(3) * 2 : 3 + hs(3), N = big ? 220 + Math.floor(H * 4) : 26 + H * 3, ph0 = hs(4) * 6.28;
  const bulb = (u, ang, extra) => { const y = base + u * (top - base) - .5, r = rad(Math.round(y)) + .45 + extra, bx = x + .5 + Math.cos(ang) * r, bz = z + .5 + Math.sin(ang) * r;
    const c = pal[dec.bulbs.length % pal.length], key = pk(Math.floor(x + .5 + Math.cos(ang) * Math.max(0, r - 1.5)), Math.round(y), Math.floor(z + .5 + Math.sin(ang) * Math.max(0, r - 1.5)));
    dec.bulbs.push([bx, y + .5, bz, c[0], c[1], c[2], mode === 1 ? u * 3 : hash3(dec.bulbs.length, 3, x, z) , mode, key]); };
  for (let i = 0; i < N; i++) { const u = i / N; bulb(u, u * turns * 6.283 + ph0, 0); }
  for (let i = 0; i < N * .35; i++) bulb(hash3(i, 1, x, z) * .95, hash3(i, 2, x, z) * 6.283, -.1);
  for (let i = 0, n = big ? 34 + H : 7; i < n; i++) { const u = .05 + hash3(i, 4, x, z) * .85, y = base + u * (top - base), r = rad(Math.round(y)) + .3, a = hash3(i, 5, x, z) * 6.283;
    dec.orn.push([x + .5 + Math.cos(a) * r, y + .2, z + .5 + Math.sin(a) * r, ...XM_ORN[Math.floor(hash3(i, 6, x, z) * XM_ORN.length)], big ? .26 + hash3(i, 7, x, z) * .16 : .17, pk(Math.floor(x + .5 + Math.cos(a) * (r - .8)), Math.floor(y), Math.floor(z + .5 + Math.sin(a) * (r - .8)))]); }
  { const ss = big ? 1.15 : .55; dec.stars.push([x + .5, top + 2.2 + ss * .81, z + .5, ss, hs(5) * 6.28]); } // the star's lowest points sit just above the peak block (top + 1)
  dec.trees.push([x + .5, gy + H * .5, z + .5, H]);
  // presents round the foot of the tree
  const rb = rad(base) + 1.2, ng = big ? 9 : 3 + Math.floor(hs(6) * 3);
  for (let i = 0; i < ng; i++) { const a = i / ng * 6.283 + hs(7) * 3, rr = rb + hash3(i, 8, x, z) * 1.5, gx = Math.round(x + Math.cos(a) * rr), gz = Math.round(z + Math.sin(a) * rr);
    if (w.column(gx, gz).h === gy) S.put(gx, gy + 1, gz, [B.gift_red, B.gift_blue, B.gift_green][Math.floor(hash3(i, 9, x, z) * 3)]); }
  return rad(base);
}
// a giant candy cane, h blocks tall, hooked toward (dx, dz)
function xmCane(S, x, gy, z, h, dx, dz) { for (let y = 1; y <= h; y++) S.put(x, gy + y, z, B.candy_block); S.put(x, gy + h + 1, z, B.candy_block); S.put(x + dx, gy + h + 2, z + dz, B.candy_block); S.put(x + 2 * dx, gy + h + 1, z + 2 * dz, B.candy_block); S.put(x + 2 * dx, gy + h, z + 2 * dz, B.candy_block); }

// ----- groves -----
function xmSite(w, rx, rz) {
  if (!w._xm) w._xm = new Map(); const key = rx + ',' + rz; if (w._xm.has(key)) return w._xm.get(key);
  w._xm.set(key, null); if (stNo(w) || w.gv < 5) return null;
  const [ax, az] = xmAnchor(w), heart = w.seed !== 24 && Math.floor(ax / XM.size) === rx && Math.floor(az / XM.size) === rz;
  let site = null;
  if (heart || stR(w, rx, rz, 81) < (w.seed === 24 ? .5 : .78)) for (let t = 0; t < (heart ? 16 : 6) && !site; t++) {
    const X = heart && t === 0 ? ax : rx * XM.size + 12 + Math.floor(stR(w, rx * 13 + t, rz, 82) * (XM.size - 24)), Z = heart && t === 0 ? az : rz * XM.size + 12 + Math.floor(stR(w, rx, rz * 13 + t, 83) * (XM.size - 24));
    const c = w.column(X, Z); if (c.bio !== 'xmas' || c.h <= SEA || c.h > WH - 22) continue;
    const s = stSurvey(w, X, Z, 8, 4); if (s.wet > .1 || s.hi - s.lo > 6) continue;
    const tn = tnNear(w, X, Z), k = ksNear(w, X, Z); if ((tn && Math.hypot(tn.X - X, tn.Z - Z) < 46) || (k && Math.hypot(k.X - X, k.Z - Z) < 80) || !stFree(w, X, Z, 12)) continue;
    site = xmBuild(w, X, Z, c.h, heart || stR(w, rx, rz, 84) < .5, 'x' + key);
  }
  w._xm.set(key, site); return site;
}
function xmDec(id, X, Z) { return { id, X, Z, bulbs: [], orn: [], stars: [], trees: [] }; }
function xmBuild(w, X, Z, G, giant, id) {
  const S = stB(w), dec = xmDec(id, X, Z), hs = n => hash3(X, n, Z, w.seed + 131), spots = [];
  const ok = (x, z, r) => { const c = w.column(x, z); if (c.bio !== 'xmas' || c.h <= SEA || Math.abs(c.h - G) > 4) return 0; for (const s of spots) if (Math.hypot(s[0] - x, s[1] - z) < s[2] + r + 1) return 0; return c.h; };
  if (giant) { const H = Math.min(WH - 5 - G, 20 + Math.floor(hs(1) * 13)); if (H >= 15) { S.box(X - 6, G + 1, Z - 6, X + 6, G + H + 2, Z + 6, B.air); const r = xmTree(S, w, X, G, Z, H, dec, 0); spots.push([X, Z, r + 2]); } }
  const n = 3 + Math.floor(hs(2) * 5);
  for (let i = 0, k = 1; i < n * 3 && k <= n; i++) { const a = hs(10 + i) * 6.283, d = (spots.length ? 9 : 2) + hs(30 + i) * 16, x = Math.round(X + Math.cos(a) * d), z = Math.round(Z + Math.sin(a) * d), H = 6 + Math.floor(hs(50 + i) * 6), gy = ok(x, z, H * .4 + 1);
    if (!gy || gy + H > WH - 4) continue; S.box(x - 2, gy + 1, z - 2, x + 2, gy + H + 1, z + 2, B.air); spots.push([x, z, xmTree(S, w, x, gy, z, H, dec, k++) + 1]); }
  for (let i = 0, m = 1 + Math.floor(hs(3) * 4); i < m; i++) { const a = hs(70 + i) * 6.283, d = 6 + hs(80 + i) * 18, x = Math.round(X + Math.cos(a) * d), z = Math.round(Z + Math.sin(a) * d), gy = ok(x, z, 2);
    if (!gy) continue; const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(hs(90 + i) * 4)]; xmCane(S, x, gy, z, 4 + Math.floor(hs(95 + i) * 4), dir[0], dir[1]); spots.push([x, z, 2]); }
  S.done(); return dec;
}
const _xmGenerate = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const rx = Math.floor(cx * CS / XM.size), rz = Math.floor(cz * CS / XM.size);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) xmSite(this, rx + a, rz + b);
  return _xmGenerate.call(this, cx, cz, pre);
};
// every decorated thing in a world: groves, and in seed 24 the towns and other buildings
function xmAllDec(w) { const out = []; if (w._xm) for (const s of w._xm.values()) if (s) out.push(s); if (w._xmDec) out.push(...w._xmDec); return out; }

// ----- seed 24: wintry towns, villages, farms and castles -----
const XM_ROOF = new Set([B.thatch_roof, B.wood_roof, B.thatch, B.icing]);
const _xmStB = stB;
stB = function (w) {
  const S = _xmStB(w); if (!w || w.seed !== 24 || stNo(w)) return S;
  const put = S.put, done = S.done;
  S.put = (x, y, z, b) => put(x, y, z, b === B.grass ? B.snow : b === B.thatch ? B.icing : b === B.planks && hash3(x >> 3, 1, z >> 3, 24) < .5 ? B.gingerbread : b);
  S.done = () => { // string lights along the eaves of every roof
    const M = new Map(); for (const [x, y, z, b] of S.L) M.set(pk(x, y, z), b);
    const roof = (x, y, z) => XM_ROOF.has(M.get(pk(x, y, z))), dec = xmDec('r' + (S.L[0] ? S.L[0][0] + ',' + S.L[0][2] : 0), S.L[0] ? S.L[0][0] : 0, S.L[0] ? S.L[0][2] : 0); let n = 0;
    for (const [x, y, z, b] of S.L) { if (!XM_ROOF.has(b) || n > 900) continue; const bl = M.get(pk(x, y - 1, z)); if (bl !== undefined && bl !== B.air) continue;
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!roof(x + a, y, z + c) && !roof(x + a, y - 1, z + c)) { const p = XM_PAL[(x * 7 + z * 3) & 3 ? 0 : 1], q = p[(((x + z + y) % p.length) + p.length) % p.length];
        dec.bulbs.push([x + .5 + a * .55, y + .05, z + .5 + c * .55, q[0], q[1], q[2], (x + z) * .13, 1, pk(x, y, z)]); n++; break; } }
    if (dec.bulbs.length) { let sx = 0, sz = 0; for (const q of dec.bulbs) { sx += q[0]; sz += q[2]; } dec.X = sx / dec.bulbs.length; dec.Z = sz / dec.bulbs.length; (w._xmDec || (w._xmDec = [])).push(dec); XM.dirty = true; }
    return done();
  };
  return S;
};
// a decorated giant tree in place of the well on every town square
const _xmTnBuild = tnBuild;
tnBuild = function (w, X, Z, G, id) {
  const t = _xmTnBuild(w, X, Z, G, id); if (w.seed !== 24) return t;
  const S = stB(w), dec = xmDec(id + 'x', X, Z), H = Math.min(WH - 5 - G, 16 + Math.floor(hash3(X, 2, Z, 24) * 5));
  S.box(X - 5, G + 1, Z - 5, X + 5, G + H + 3, Z + 5, B.air); xmTree(S, w, X, G, Z, H, dec, 7);
  for (const [a, b] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) xmCane(S, X + a, G, Z + b, 4, a > 0 ? -1 : 1, 0);
  S.done(); (w._xmDec || (w._xmDec = [])).push(dec); XM.dirty = true; return t;
};
// no pumpkin patches in a wonderland; the wonderland shows snow white on the map
PKH_BAD.add('xmas'); if (typeof BIO_TOP === 'object') BIO_TOP.xmas = 'snow';

// ----- presents hold loot -----
const XM_LOOT = [['iron_ingot', 2, 5, 3], ['gold_ingot', 1, 3, 2], ['silver_ingot', 1, 3, 2], ['cooked_meat', 3, 6, 3], ['bread', 2, 4, 2], ['torch', 6, 12, 2], ['amethyst', 1, 3, 2],
  ['glow_shard', 1, 3, 2], ['candy_cane', 2, 5, 3], ['healing_salve', 1, 2, 2], ['stardust', 1, 2, 1], ['bronze_ingot', 2, 4, 2], ['warming_draught', 1, 2, 2], ['voidheart', 1, 1, .4]];
function xmLoot(n, rich) {
  const L = XM_LOOT.filter(l => I[l[0]] !== undefined), tot = L.reduce((s, l) => s + l[3], 0), out = [];
  for (let i = 0; i < n; i++) { let r = Math.random() * tot; for (const l of L) if ((r -= l[3]) <= 0) { out.push([l[0], l[1] + Math.floor(Math.random() * (l[2] - l[1] + 1 + (rich ? 2 : 0)))]); break; } }
  return out;
}
const _xmDrops = blockDrops;
blockDrops = function (id, x, y, z) {
  if (id === B.gift_red || id === B.gift_blue || id === B.gift_green) { if (typeof burst === 'function') burst(x + .5, y + .5, z + .5, [255, 220, 90], 16, 2.5, .08, 1); tone(880, .15, 'triangle', .05); tone(1320, .2, 'triangle', .04, undefined, .1); return xmLoot(2); }
  return _xmDrops(id, x, y, z);
};

// ----- the light show: a few instanced meshes for every bulb, halo, bauble and star in view -----
const XM_TWK = `float xmTwk(vec2 p, float t) {
  if (p.y < .5) return .45 + .55 * abs(sin(t * 2.3 + p.x * 6.283) * sin(t * 1.3 + p.x * 17.1));
  if (p.y < 1.5) return .15 + .85 * pow(.5 + .5 * sin(p.x * 6.283 - t * 4.5), 3.);
  if (p.y < 2.5) return .65 + .35 * sin(t * 1.8 + p.x * 2.);
  return .25 + .75 * step(.5, fract(t * .55 + floor(p.x * 3.) / 3.)); }`;
function xmPool() {
  if (XM.pool) return XM.pool;
  const cap = PCQ ? { b: 7000, o: 1800, s: 80 } : MOBILE ? { b: 1500, o: 360, s: 24 } : { b: 3500, o: 900, s: 50 }, U = XM.U;
  const inst = (geo, mat, n, attrs) => { for (const [k, s] of attrs) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s)); const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  // bulbs: little glass bulbs that shine brighter than the day around them
  const bm = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: false });
  bm.onBeforeCompile = sh => { sh.uniforms.uT = U.uT; sh.uniforms.uGlow = U.uGlow;
    sh.vertexShader = 'attribute vec2 aP; attribute vec3 aC; uniform float uT; varying float vB; varying vec3 vC;\n' + XM_TWK + '\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = xmTwk(aP, uT); vC = aC;\n if (aP.y > 1.5 && aP.y < 2.5) vC = mix(aC, aC.gbr, .5 + .5 * sin(uT * .8 + aP.x * 6.283));');
    sh.fragmentShader = 'varying float vB; varying vec3 vC; uniform float uGlow;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vC * (.18 + vB * uGlow);'); };
  const bulbs = inst(new THREE.BoxGeometry(.12, .17, .12), bm, cap.b, [['aP', 2], ['aC', 3]]);
  // halos: soft additive glows that face the camera, strong at night and faint by day
  const hm = new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uNight: U.uNight }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec2 aP; attribute vec3 aC; attribute float aS; uniform float uT, uNight; varying vec3 vC; varying vec2 vU; varying float vA;\n' + XM_TWK + `
void main() { vec4 c = modelViewMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float b = xmTwk(aP, uT), d = -c.z;
  if (d < .4) { gl_Position = vec4(2., 2., 2., 1.); vA = 0.; vC = vec3(0.); vU = vec2(0.); return; } // behind or at the camera: skip, or the quad smears across the screen
  vC = aC; if (aP.y > 1.5 && aP.y < 2.5) vC = mix(aC, aC.gbr, .5 + .5 * sin(uT * .8 + aP.x * 6.283));
  c.xy += position.xy * aS * (.55 + .45 * b); vU = position.xy * 2.; vA = b * (.12 + .88 * uNight) * clamp(1. - (d - 40.) / 100., 0., 1.); gl_Position = projectionMatrix * c; }`,
    fragmentShader: 'varying vec3 vC; varying vec2 vU; varying float vA;\nvoid main() { float r = dot(vU, vU), a = exp(-r * 4.) * vA; if (a < .004) discard; gl_FragColor = vec4(vC * a, a); }' });
  const halos = inst(new THREE.PlaneGeometry(1, 1), hm, Math.round(cap.b * (MOBILE ? .6 : 1)), [['aP', 2], ['aC', 3], ['aS', 1]]); halos.renderOrder = 6; halos.count0 = halos.instanceMatrix.count;
  // baubles: glossy balls that sway a little on their branches
  const om = PCQ ? new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 90, specular: 0x666666 }) : new THREE.MeshLambertMaterial({ color: 0xffffff });
  om.onBeforeCompile = sh => { sh.uniforms.uT = U.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.x += sin(uT * 1.4 + instanceMatrix[3].x * .9 + instanceMatrix[3].z) * .25;\n#endif'); };
  const orn = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, PCQ ? 2 : 1), om, cap.o); orn.frustumCulled = false; orn.count = 0; for (let i = 0; i < cap.o; i++) orn.setColorAt(i, tmpC.setRGB(1, 1, 1)); scene.add(orn);
  // stars: five-pointed, gold, turning slowly on top of every tree
  const sh5 = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, r = i % 2 ? .42 : 1; i ? sh5.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh5.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const sg = new THREE.ExtrudeGeometry(sh5, { depth: .22, bevelEnabled: false }); sg.translate(0, 0, -.11);
  const stars = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0xffd23a }), cap.s); stars.frustumCulled = false; stars.count = 0; scene.add(stars);
  return XM.pool = { cap, bulbs, halos, orn, stars, sl: [] };
}
const _xmM = new THREE.Matrix4(), _xmQ = new THREE.Quaternion(), _xmS = new THREE.Vector3(), _xmP = new THREE.Vector3(), _xmE = new THREE.Euler();
function xmFill(list) {
  const P0 = xmPool(), { bulbs, halos, orn, stars, cap } = P0, ba = bulbs.geometry.attributes, ha = halos.geometry.attributes; let nb = 0, nh = 0, no = 0; P0.sl.length = 0;
  for (const d of list) {
    for (const q of d.bulbs) { if (nb >= cap.b) break; _xmM.makeRotationY(q[6] * 7); _xmM.setPosition(q[0], q[1], q[2]); bulbs.setMatrixAt(nb, _xmM); ba.aP.setXY(nb, q[6], q[7]); ba.aC.setXYZ(nb, q[3], q[4], q[5]); nb++;
      if (nh < halos.count0) { _xmM.makeTranslation(q[0], q[1], q[2]); halos.setMatrixAt(nh, _xmM); ha.aP.setXY(nh, q[6], q[7]); ha.aC.setXYZ(nh, q[3] * .55, q[4] * .55, q[5] * .55); ha.aS.setX(nh, .85); nh++; } }
    for (const q of d.orn) { if (no >= cap.o) break; _xmS.setScalar(q[6]); _xmM.compose(_xmP.set(q[0], q[1], q[2]), _xmQ.identity(), _xmS); orn.setMatrixAt(no, _xmM); orn.setColorAt(no, tmpC.setRGB(q[3], q[4], q[5])); no++; }
    for (const q of d.stars) { if (P0.sl.length >= cap.s) break; P0.sl.push(q); if (nh < halos.count0) { _xmM.makeTranslation(q[0], q[1], q[2]); halos.setMatrixAt(nh, _xmM); ha.aP.setXY(nh, q[4], 2); ha.aC.setXYZ(nh, 1, .75, .25); ha.aS.setX(nh, q[3] * 5); nh++; } }
  }
  bulbs.count = nb; halos.count = nh; orn.count = no; stars.count = P0.sl.length;
  for (const m of [bulbs, halos]) { m.instanceMatrix.needsUpdate = true; for (const k in m.geometry.attributes) if (m.geometry.attributes[k].isInstancedBufferAttribute) m.geometry.attributes[k].needsUpdate = true; }
  orn.instanceMatrix.needsUpdate = true; if (orn.instanceColor) orn.instanceColor.needsUpdate = true;
}
function xmDecor(dt) {
  const w = game.w; if (!w) return; const P0 = xmPool();
  const t = XM.U.uT.value += dt, night = clamp((.42 - (game.dayF ?? .5)) / .3, 0, 1); XM.U.uNight.value = night; XM.U.uGlow.value = 1.15 + night * .9;
  XM.rt -= dt; if (XM.rt <= 0) { XM.rt = .6; const R = PCQ ? 150 : MOBILE ? 95 : 120, px = P.pos.x, pz = P.pos.z;
    const list = xmAllDec(w).map(d => [d, Math.hypot(d.X - px, d.Z - pz)]).filter(a => a[1] < R + 30).sort((a, b) => a[1] - b[1]).map(a => a[0]);
    const key = list.map(d => d.id).join('|'); if (key !== XM.act || XM.dirty) { XM.act = key; XM.dirty = false; xmFill(list); XM.near = list; } }
  const S = P0.stars; for (let i = 0; i < P0.sl.length; i++) { const q = P0.sl[i]; _xmQ.setFromEuler(_xmE.set(0, t * .6 + q[4], 0)); _xmS.setScalar(q[3]); _xmM.compose(_xmP.set(q[0], q[1] + Math.sin(t * 1.5 + q[4]) * .08, q[2]), _xmQ, _xmS); S.setMatrixAt(i, _xmM); }
  if (P0.sl.length) S.instanceMatrix.needsUpdate = true;
  S.material.color.setRGB(1, .82 + .1 * Math.sin(t * 3), .23).multiplyScalar(1 + night * .6);
}
// a bulb, bauble or star goes as soon as nothing of the tree is left next to it (cutting needles, logs or the peak)
const _xmBreak = breakBlock;
function xmHeld(w, x, y, z, r) {
  for (let a = Math.floor(x - r); a <= Math.floor(x + r); a++) for (let c = Math.floor(z - r); c <= Math.floor(z + r); c++) for (let b = Math.floor(y - r); b <= Math.floor(y + r); b++) {
    const id = w.get(a, b, c); if (BLOCKS[id].leafy || id === B.pine_log || id === B.xmas_glow || XM_ROOF.has(id)) return true; }
  return false;
}
breakBlock = function (h, ok) {
  const r = _xmBreak(h, ok); const w = game.w;
  if (h && w && w.get(h.x, h.y, h.z) !== h.id && (BLOCKS[h.id].leafy || h.id === B.pine_log || h.id === B.xmas_glow || XM_ROOF.has(h.id))) {
    const near = q => Math.abs(q[0] - h.x - .5) < 4.5 && Math.abs(q[1] - h.y - .5) < 4.5 && Math.abs(q[2] - h.z - .5) < 4.5;
    for (const d of xmAllDec(w)) if (Math.abs(d.X - h.x) < 48 && Math.abs(d.Z - h.z) < 48) { const n0 = d.bulbs.length + d.orn.length + d.stars.length;
      d.bulbs = d.bulbs.filter(q => !near(q) || xmHeld(w, q[0], q[1], q[2], 1.6));
      d.orn = d.orn.filter(q => !near(q) || xmHeld(w, q[0], q[1], q[2], 1.6));
      d.stars = d.stars.filter(q => Math.abs(q[0] - h.x - .5) > 3 || Math.abs(q[2] - h.z - .5) > 3 || xmHeld(w, q[0], q[1] - 2.2 - q[3], q[2], 1.2));
      if (d.bulbs.length + d.orn.length + d.stars.length !== n0) { XM.dirty = true; XM.rt = 0; } } }
  return r;
};
// the nearest lit tree throws coloured, slowly changing light over the snow at night
function xmLights() {
  const n = clamp((.42 - (game.dayF ?? .5)) / .3, 0, 1); if (n < .05 || !XM.near) return; const t = XM.U.uT.value; let k = 0;
  for (const d of XM.near) for (const tr of d.trees) { if (k >= 2) break; const r = tr[3] > 14 ? 16 : 8, f = n * (.75 + .25 * Math.sin(t * 2.1 + tr[0]));
    pkhLight(tr[0], tr[1] - tr[3] * .25, tr[2], r, f * (.9 + .5 * Math.sin(t * .7)), f * (.5 + .4 * Math.sin(t * .7 + 2.1)), f * (.4 + .5 * Math.sin(t * .7 + 4.2))); k++; }
  for (const g of XM.gifts) if (g.ph !== 'fly') pkhLight(g.m.position.x, g.m.position.y + .5, g.m.position.z, 6, .9 * g.f, .7 * g.f, .25 * g.f);
}
PKH_HOOKS.push(xmLights);

// ----- falling snow in the wonderland -----
function xmSnow(dt, inX) {
  if (!XM.snow) { const n = PCQ ? 2600 : MOBILE ? 700 : 1400, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Vector3() }, uT: XM.U.uT, uA: { value: 0 }, uPx: { value: renderer.getPixelRatio() * (PCQ ? 1 : .85) } }, transparent: true, depthWrite: false,
      vertexShader: `uniform vec3 uC; uniform float uT, uA, uPx; varying float vA;
void main() { vec3 b = vec3(44., 28., 44.), o = position * b; o.y -= uT * (1.1 + position.x * .6); o.x += sin(uT * .7 + position.z * 20.) * 1.2 + uT * .4;
  vec3 p = uC + mod(o - uC + b * .5, b) - b * .5; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z;
  gl_PointSize = uPx * (2.2 + position.y * 2.4) * 22. / max(d, 1.); vA = uA * clamp(1. - d / 30., 0., 1.); }`,
      fragmentShader: 'varying float vA; void main() { vec2 q = gl_PointCoord - .5; float a = (1. - smoothstep(.2, .5, length(q))) * vA; if (a < .01) discard; gl_FragColor = vec4(1., 1., 1., a); }' });
    XM.snow = new THREE.Points(g, m); XM.snow.frustumCulled = false; XM.snow.renderOrder = 7; scene.add(XM.snow); }
  const u = XM.snow.material.uniforms; u.uC.value.copy(camera.position); u.uA.value += ((inX ? .85 : 0) - u.uA.value) * Math.min(1, dt * .6); XM.snow.visible = u.uA.value > .01;
}

// ----- creatures: snowmen, reindeer and Santa, all built from blocks on the shared auto-rig -----
const xmBall = (cells, cx, cy, cz, r, key, fn) => { for (let x = Math.floor(cx - r); x <= cx + r; x++) for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let z = Math.floor(cz - r); z <= cz + r; z++) if ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 <= r * r) cells.push([x, y, z, fn ? fn(x, y, z) : key]); };
const XM_SNOW = { s: [.95, .97, 1], s2: [.86, .9, .97], s3: [.78, .83, .93] }, xmSnowK = (x, y, z) => { const h = hash3(x, y, z, 3); return h < .6 ? 's' : h < .9 ? 's2' : 's3'; };
RIG.def('snowman', { mob: { name: 'Snowman', hp: 10, hw: .38, h: 1.75, speed: 1.1, run: 2.4, kind: 'passive', drops: [['snowball', 3, 6], ['stick', 1, 2]], col: [0xf2f6fc, 0x222222, 0xe8701a], snd: 600 },
  tune: { stride: 0, bob: .04, sway: .08, breathe: .02, look: .9, lookUp: .4, armSwing: .5, cloth: .25 },
  build(K) { const u = .06, body = K.part('body', null, 0, 0, 0), c1 = [], c2 = [], c3 = [];
    xmBall(c1, 0, 5.4, 0, 5.4, 0, xmSnowK); K.voxels(c1, XM_SNOW, u, null, body);
    const spine = K.part('spine', body, 0, .58, 0); xmBall(c2, 0, 3.9, 0, 4.1, 0, xmSnowK); K.voxels(c2, XM_SNOW, u, null, spine);
    for (const y of [.18, .3, .42]) K.box(.06, .06, .05, 0, y, -.24 + Math.abs(y - .3) * .2, 0x1a1a1a, spine);
    const head = K.part('head', spine, 0, .5, 0); xmBall(c3, 0, 3, 0, 3, 0, xmSnowK); K.voxels(c3, XM_SNOW, u, null, head);
    for (const s of [-1, 1]) K.box(.05, .05, .04, .07 * s, .24, -.17, 0x111111, head);
    K.box(.04, .04, .16, 0, .18, -.24, 0xe8701a, head); K.box(.03, .03, .08, 0, .18, -.34, 0xf08a2a, head);
    for (let i = -2; i <= 2; i++) K.box(.03, .03, .03, i * .04, .1 - Math.abs(i) * -.012, -.165, 0x1a1a1a, head);
    K.box(.32, .03, .32, 0, .37, 0, 0x151515, head); K.box(.2, .24, .2, 0, .5, 0, 0x151515, head); K.box(.205, .05, .205, 0, .41, 0, 0xc81e2a, head); K.box(.05, .05, .02, .06, .42, -.105, 0x1f8a3e, head);
    K.box(.36, .08, .36, 0, .03, 0, 0xc81e2a, head);
    const cape = K.part('cape', spine, .1, .5, -.17); K.box(.08, .26, .03, 0, -.13, 0, 0xc81e2a, cape); K.box(.081, .03, .031, 0, -.08, 0, 0x2a9a4a, cape); K.box(.081, .03, .031, 0, -.2, 0, 0x2a9a4a, cape);
    for (const s of [-1, 1]) { const a = K.part('arm', spine, .22 * s, .3, 0); a.rotation.z = -.5 * s; K.box(.035, .42, .035, 0, .2, 0, 0x5a3a1c, a); K.box(.025, .12, .025, .04 * s, .36, 0, 0x5a3a1c, a); K.box(.025, .1, .025, -.03 * s, .3, 0, 0x4a2a12, a); }
  } });
function xmDeer(K, rudolph, harness) {
  const body = K.part('body', null, 0, .95, 0); K.box(.42, .42, .95, 0, 0, 0, 0x8a5a36, body); K.box(.4, .2, .9, 0, -.16, 0, 0xc8a884, body); K.box(.3, .26, .14, 0, .02, .5, 0xf0e6d6, body);
  const neck = K.part('neck', body, 0, .14, -.42); neck.rotation.x = .5; K.box(.2, .5, .22, 0, .2, -.04, 0x7a4e2e, neck); K.box(.16, .3, .1, 0, .12, -.14, 0xf0e6d6, neck);
  const head = K.part('head', neck, 0, .46, -.06); K.box(.22, .22, .3, 0, 0, -.08, 0x8a5a36, head); K.box(.15, .14, .16, 0, -.04, -.28, 0x6a4428, head);
  K.box(.07, .07, .06, 0, -.01, -.37, rudolph ? 0xff2018 : 0x1a1210, head, rudolph);
  for (const s of [-1, 1]) { K.box(.03, .04, .03, .08 * s, .05, -.2, 0x111111, head); const ear = K.part('ear', head, .12 * s, .08, 0); K.box(.12, .05, .06, .05 * s, 0, 0, 0x7a4e2e, ear);
    const an = 0xcab08a; K.box(.04, .3, .04, .06 * s, .24, .02, an, head); K.box(.04, .04, .2, .06 * s, .38, .08, an, head); K.box(.16, .04, .04, .13 * s, .32, .01, an, head); K.box(.04, .18, .04, .2 * s, .4, .01, an, head); K.box(.04, .14, .04, .06 * s, .46, .16, an, head); }
  for (const s of [-1, 1]) for (const z of [-.34, .34]) { const l = K.part('leg', null, .14 * s, .78, z); K.box(.1, .44, .1, 0, -.2, 0, 0x6a4428, l); K.box(.075, .36, .075, 0, -.58, 0, 0x5a3a22, l); K.box(.09, .06, .1, 0, -.77, -.01, 0x1a1210, l); }
  const t = K.part('tail', body, 0, .12, .48); K.box(.1, .12, .1, 0, 0, .04, 0xf4ece0, t);
  if (harness) { K.box(.46, .08, .1, 0, .08, -.2, 0xb01820, body); K.box(.25, .06, .3, 0, .22, -.25, 0xb01820, neck); for (const x of [-.12, 0, .12]) K.box(.06, .06, .06, x, .14, -.34, 0xffd040, neck, true); K.box(.44, .06, .06, 0, .26, .1, 0x6a3a1a, body); }
}
RIG.def('reindeer', { mob: { name: 'Reindeer', hp: 14, hw: .38, h: 1.6, speed: 2.2, run: 6.4, kind: 'passive', drops: [['raw_meat', 1, 3], ['hide', 1, 2]], col: [0x8a5a36, 0xf0e6d6, 0x1a1210], snd: 420 },
  tune: { stride: .55, graze: true, look: .6 }, build: K => xmDeer(K, false, false) });
RIG.def('sleigh_deer', { mob: { name: 'Reindeer', hp: 14, hw: .38, h: 1.6, speed: 2, run: 8, kind: 'passive', drops: [], col: [0x8a5a36, 0xf0e6d6, 0x1a1210], snd: 420 }, tune: { stride: .8, look: 0 }, build: K => xmDeer(K, false, true) });
RIG.def('rudolph', { mob: { name: 'Rudolph', hp: 14, hw: .38, h: 1.6, speed: 2, run: 8, kind: 'passive', drops: [], col: [0x8a5a36, 0xf0e6d6, 0xff2018], snd: 420 }, tune: { stride: .8, look: 0 }, build: K => xmDeer(K, true, true) });
RIG.def('santa', { mob: { name: 'Santa Claus', hp: 60, hw: .4, h: 1.8, speed: 1, run: 2, kind: 'passive', drops: [], col: [0xc81e2a, 0xf6f2ec, 0x1a1a1a], snd: 140 }, tune: { look: .7, armSwing: .4 },
  build(K) { const R = 0xc81e2a, W = 0xf6f2ec, body = K.part('body', null, 0, .9, 0);
    K.box(.62, .6, .5, 0, .1, 0, R, body); K.box(.66, .12, .54, 0, -.14, 0, 0x1a1a1a, body); K.box(.14, .12, .04, 0, -.14, -.28, 0xffd040, body, true); K.box(.12, .62, .04, 0, .12, -.26, W, body); K.box(.66, .08, .54, 0, -.24, 0, W, body);
    const head = K.part('head', body, 0, .44, 0); K.box(.34, .32, .32, 0, .12, 0, 0xf0c8a8, head); K.box(.36, .26, .1, 0, -.02, -.16, W, head); K.box(.3, .1, .06, 0, .06, -.2, W, head); K.box(.07, .06, .05, 0, .12, -.18, 0xe88a8a, head);
    for (const s of [-1, 1]) { K.box(.05, .04, .03, .07 * s, .2, -.165, 0x2a2a3a, head); K.box(.1, .03, .03, .08 * s, .25, -.165, W, head); }
    K.box(.38, .08, .36, 0, .3, 0, W, head); K.box(.3, .18, .3, 0, .42, .02, R, head); K.box(.2, .14, .2, 0, .54, .1, R, head); K.box(.1, .1, .1, 0, .6, .22, W, head);
    for (const s of [-1, 1]) { const a = K.part('arm', body, .38 * s, .32, 0); K.box(.16, .46, .16, 0, -.2, 0, R, a); K.box(.18, .08, .18, 0, -.42, 0, W, a); K.box(.13, .12, .13, 0, -.5, 0, 0x1a1a1a, a);
      const l = K.part('leg', null, .15 * s, .62, 0); K.box(.2, .42, .2, 0, -.2, 0, R, l); K.box(.22, .18, .28, 0, -.5, -.04, 0x1a1a1a, l); }
  } });
// snowmen and reindeer live in the wonderland; snowmen hop and wave
const _xmSpawn = spawnTick;
spawnTick = function (dt) {
  _xmSpawn(dt); const w = game.w; if (!w || stNo(w) || P.spectator) return; XM.spT -= dt; if (XM.spT > 0) return; XM.spT = 2.5;
  if (w.column(Math.floor(P.pos.x), Math.floor(P.pos.z)).bio !== 'xmas') return; const s24 = w.seed === 24;
  const cnt = t => mobs.filter(e => e.type === t && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 70).length;
  const spot = () => { for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, d = 18 + Math.random() * 26, x = Math.floor(P.pos.x + Math.cos(a) * d), z = Math.floor(P.pos.z + Math.sin(a) * d);
    if (!w.loaded(x, z) || w.column(x, z).bio !== 'xmas') continue; const y = w.topAt(x, z); if (y > SEA && w.get(x, y, z) === B.snow && w.get(x, y + 1, z) === B.air) return [x + .5, y + 1, z + .5]; } return null; };
  if (cnt('snowman') < (s24 ? 4 : 3)) { const p = spot(); if (p) spawnMob('snowman', ...p); }
  if (cnt('reindeer') < (s24 ? 4 : 3) && Math.random() < .5) { const p = spot(); if (p) for (let i = 0, n = 2 + Math.floor(Math.random() * 2); i < n; i++) spawnMob('reindeer', p[0] + (i - 1) * 1.6, p[1], p[2] + (i % 2) * 1.4); }
};
const _xmUpdateMobs = updateMobs;
updateMobs = function (dt) {
  _xmUpdateMobs(dt); const t = XM.U.uT.value;
  for (const e of mobs) if (e.type === 'snowman' && e.hp > 0 && e.parts) {
    const sp = Math.hypot(e.vel.x, e.vel.z); e.xh = (e.xh || 0) + dt * (sp > .2 ? 7 : 0); if (sp > .2) e.mesh.position.y += Math.abs(Math.sin(e.xh)) * .16;
    const near = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) < 7, arm = e.parts.arm2 || e.parts.arm; if (near && arm) { arm.rotation.z = -2.3 + Math.sin(t * 9) * .35; }
    if (near && !e.xmHi) { e.xmHi = 1; tone(660, .12, 'sine', .04); tone(880, .14, 'sine', .035, undefined, .12); }
    if (!near) e.xmHi = 0;
  }
  xmDecor(dt); xmSanta(dt); xmGifts(dt);
  const w = game.w; if (w) xmSnow(dt, w.column(Math.floor(P.pos.x), Math.floor(P.pos.z)).bio === 'xmas' && !w.layer);
};

// ----- Santa's sleigh -----
function xmFake(type) { const m = mobModel(type); return { type, pos: new THREE.Vector3(), vel: new THREE.Vector3(0, 0, -8), hw: .38, h: 1.6, hp: 10, yaw: 0, state: 'walk', t: 0, atkCd: 1, hurtT: 0, walk: 0, mesh: m.g, parts: m.parts, mats: m.mats, anim: m.anim, onGround: true, wind: 0, lunge: 0 }; }
function xmSleighModel() {
  const g = new THREE.Group(), M = c => new THREE.MeshLambertMaterial({ color: c }), bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(mobGeo, m); o.scale.set(w, h, d); o.position.set(x, y, z); g.add(o); return o; };
  const red = M(0xb8141e), gold = new THREE.MeshBasicMaterial({ color: 0xffc83a }), wood = M(0x5a3418);
  bx(1.3, .5, 2.2, 0, .55, 0, red); bx(1.3, .9, .3, 0, .9, 1.0, red); bx(1.36, .08, 2.26, 0, .82, 0, gold); bx(1.1, .2, .7, 0, .9, .55, M(0x7a1018));
  const fr = bx(1.3, .5, .3, 0, .75, -1.15, red); fr.rotation.x = -.5; bx(1.36, .08, .34, 0, 1.0, -1.25, gold);
  for (const s of [-1, 1]) { bx(.08, .08, 2.8, .55 * s, .05, -.1, gold); bx(.08, .5, .08, .55 * s, .28, .6, gold); bx(.08, .5, .08, .55 * s, .28, -.6, gold); const c = bx(.08, .08, .5, .55 * s, .2, -1.55, gold); c.rotation.x = .9; }
  const sk = M(0x8a5a2e); bx(.95, .7, .8, 0, 1.25, .55, sk); bx(.75, .3, .6, 0, 1.7, .55, sk); bx(.3, .15, .3, 0, 1.92, .55, M(0x6a3a1a));
  for (const [x, y, z, c] of [[-.32, 1.5, .25, 0x1f8a3e], [.3, 1.55, .4, 0x2a4ac8], [.05, 1.68, .7, 0xc81e2a], [-.2, 1.45, .85, 0xffc83a]]) { bx(.24, .22, .24, x, y, z, M(c)); bx(.25, .05, .05, x, y + .1, z, gold); }
  return g;
}
function xmSantaStart() {
  const w = game.w, a = Math.random() * 6.283, dx = Math.cos(a), dz = Math.sin(a), off = (Math.random() - .5) * 30;
  const cx = P.pos.x - dz * off, cz = P.pos.z + dx * off, alt = Math.max(w.topAt(Math.floor(P.pos.x), Math.floor(P.pos.z)) + 30, SEA + 42);
  const g = new THREE.Group(), sleigh = xmSleighModel(); g.add(sleigh);
  const santa = xmFake('santa'); santa.mesh.position.set(0, .35, .35); santa.mesh.rotation.y = 0; g.add(santa.mesh);
  const deer = [], n = PCQ ? 8 : 4; for (let i = 0; i < n; i++) { const r = i === n - 1 ? xmFake('rudolph') : xmFake('sleigh_deer'), row = Math.floor(i / 2); r.mesh.position.set(i === n - 1 ? 0 : (i % 2 ? .55 : -.55), .2, -3 - row * 2.1 - (i === n - 1 && n % 2 ? 0 : 0)); r.ph = Math.random() * 6; g.add(r.mesh); deer.push(r); }
  if (n % 2 === 0) deer[n - 1].mesh.position.set(0, .2, -3 - Math.floor((n - 1) / 2) * 2.1 - 2.1);
  const reinM = new THREE.MeshBasicMaterial({ color: 0x6a3a1a }); for (const d of deer) { const p = d.mesh.position, l = Math.hypot(p.x, 1.3 - .7, p.z + 1.3), o = new THREE.Mesh(mobGeo, reinM); o.scale.set(.03, .03, l); o.position.set(p.x / 2, (1.2 + .9) / 2, (p.z - 1.3) / 2); o.lookAt(p.x, 1.2, p.z); o.position.y = 1.05; g.add(o); }
  const nose = pkhSprite(1.4, .9); nose.material.color.setRGB(1, .15, .1); const rn = deer[deer.length - 1]; rn.mesh.add(nose); nose.position.set(0, 1.55, -1.05);
  g.position.set(cx - dx * 190, alt, cz - dz * 190); g.rotation.y = Math.atan2(dx, dz) + Math.PI; scene.add(g);
  // where the presents land: 10 to 12 spots well apart, 35 to 130 m round you
  const tg = [], N = 10 + Math.floor(Math.random() * 3);
  for (let k = 0; k < 400 && tg.length < N; k++) { const r = 35 + Math.random() * 95, b = Math.random() * 6.283, x = Math.floor(P.pos.x + Math.cos(b) * r), z = Math.floor(P.pos.z + Math.sin(b) * r);
    if (tg.some(q => Math.hypot(q[0] - x, q[1] - z) < 26 - k / 40) || !w.loaded(x, z)) continue; const y = w.topAt(x, z); if (y <= SEA || isWaterB(w.get(x, y, z)) || isWaterB(w.get(x, y + 1, z)) || w.get(x, y, z) === B.lava) continue; tg.push([x + .5, z + .5, y + 1]); }
  tg.forEach((q, i) => q.push(.25 + i / tg.length * .45));
  XM.santa = { g, deer, santa, dx, dz, s: 0, len: 380, sp: 15, tg, jt: 0 };
  toast("Santa's sleigh is flying over! Watch where the presents land"); xmJingle();
}
function xmJingle() { const E = 659, G = 784, C = 523, D = 587, n = [E, E, E, 0, E, E, E, 0, E, G, C, D, E]; n.forEach((f, i) => f && tone(f, .16, 'triangle', .045, undefined, i * .19)); for (let i = 0; i < 12; i++) tone(2400 + (i % 3) * 300, .05, 'square', .012, undefined, i * .21 + .1); }
function xmSanta(dt) {
  const w = game.w; if (!w) return;
  const S = XM.santa;
  if (!S) { if (stNo(w) || P.dead) return; const s24 = w.seed === 24, bio = w.column(Math.floor(P.pos.x), Math.floor(P.pos.z)).bio;
    const nearX = s24 || bio === 'xmas' || XM.near && XM.near.some(d => d.trees.length && Math.hypot(d.X - P.pos.x, d.Z - P.pos.z) < 110);
    if (!nearX) { XM.santaT = Math.max(XM.santaT, 20); return; } XM.santaT -= dt; if (XM.santaT <= 0) { XM.santaT = s24 ? 170 + Math.random() * 80 : 360 + Math.random() * 180; xmSantaStart(); } return; }
  S.s += S.sp * dt; const u = S.s / S.len, t = XM.U.uT.value;
  S.g.position.x += S.dx * S.sp * dt; S.g.position.z += S.dz * S.sp * dt; S.g.position.y += Math.sin(t * 1.3) * .02;
  S.g.rotation.z = Math.sin(t * .9) * .06;
  for (const d of S.deer) { d.mesh.position.y = .2 + Math.sin(t * 6 + d.ph) * .12; c3dAnimate(d, dt, 7, MOBDEF[d.type]); d.mesh.rotation.y = 0; if (d.parts.legs) d.parts.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + i * 1.6 + d.ph) * .9; }); }
  c3dAnimate(S.santa, dt, 0, MOBDEF.santa); S.santa.mesh.rotation.y = 0; if (S.santa.parts.legs) S.santa.parts.legs.forEach(l => { l.rotation.x = -1.45; });
  const arm = S.santa.parts.arm2 || S.santa.parts.arm; if (arm) arm.rotation.z = -2.5 + Math.sin(t * 7) * .4;
  S.jt -= dt; if (S.jt <= 0) { S.jt = .07; burst(S.g.position.x - S.dx * 1.6, S.g.position.y + .3, S.g.position.z - S.dz * 1.6, [255, 230, 140], 2, .6, .07, 1.6); }
  for (const q of S.tg) if (!q.done && u >= q[3]) { q.done = 1; xmGiftLaunch(S.g.position.x, S.g.position.y + 1, S.g.position.z, q); }
  if (u > .5 && !S.ho) { S.ho = 1; tone(150, .3, 'sawtooth', .05, 140); tone(150, .3, 'sawtooth', .05, 140, .4); tone(120, .5, 'sawtooth', .05, 100, .8); toast('Ho ho ho! Merry Christmas!'); }
  if (u >= 1) { scene.remove(S.g); for (const d of [...S.deer, S.santa]) d.mats.forEach(m => m.dispose()); XM.santa = null; }
}

// ----- the presents he drops -----
const XM_GC = [[0xc81e2a, 0xf2c63a], [0x2a4ac8, 0xf4f4f4], [0x1f8a3e, 0xe8303a], [0x8a2ac8, 0xf2c63a], [0xf2c63a, 0xc81e2a]];
function xmGiftMesh(i) {
  const [c, rc] = XM_GC[i % XM_GC.length], g = new THREE.Group(), bm = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .4 }), rm = new THREE.MeshBasicMaterial({ color: rc });
  const bx = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(mobGeo, m); o.scale.set(w, h, d); o.position.set(x, y, z); g.add(o); return o; };
  bx(.62, .5, .62, 0, .25, 0, bm); bx(.68, .1, .68, 0, .52, 0, bm); bx(.1, .52, .64, 0, .27, 0, rm); bx(.64, .52, .1, 0, .27, 0, rm); for (const s of [-1, 1]) { const b = bx(.2, .14, .08, .1 * s, .64, 0, rm); b.rotation.z = .5 * s; }
  const halo = pkhSprite(2.2, .8); halo.material.color.setHex(rc); halo.position.y = .35; g.add(halo);
  const chute = new THREE.Group(), cm = new THREE.MeshLambertMaterial({ color: 0xf4f4f4, side: THREE.DoubleSide }), cm2 = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide });
  for (let k = 0; k < 8; k++) { const seg = new THREE.Mesh(new THREE.SphereGeometry(1.1, 2, 6, k / 8 * 6.283, 6.283 / 8, 0, Math.PI / 2), k % 2 ? cm : cm2); chute.add(seg); }
  const lm = new THREE.MeshBasicMaterial({ color: 0xdddddd }); for (let k = 0; k < 4; k++) { const a = k * 1.571 + .78, o = new THREE.Mesh(mobGeo, lm); o.scale.set(.02, 1.5, .02); o.position.set(Math.cos(a) * .5, 1.2, Math.sin(a) * .5); o.rotation.set(Math.sin(a) * .55, 0, -Math.cos(a) * .55); chute.add(o); }
  chute.position.y = 1.4; chute.scale.setScalar(.01); g.add(chute);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.28, .45, 36, 10, 1, true), new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 18; g.add(beam);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.6, .8, 24), new THREE.MeshBasicMaterial({ color: rc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .05; g.add(ring);
  return { g, bm, halo, chute, beam, ring, rc };
}
function xmGiftLaunch(x, y, z, q) {
  const id = 'xg' + (++XM.gid), m = xmGiftMesh(XM.gid); m.g.position.set(x, y, z); scene.add(m.g);
  XM.gifts.push({ id, m: m.g, k: m, ph: 'fly', t: 0, a: new THREE.Vector3(x, y, z), b: new THREE.Vector3(q[0], q[2] + 22, q[1]), gx: q[0], gz: q[1], gy: q[2], life: 900, f: 1, spark: 0 });
  UMV_MARKERS.set(id, { x: q[0], z: q[1] }); if (typeof mapMarkAdd === 'function') mapMarkAdd(id, q[0], q[1], '#ffd400');
  tone(1200, .25, 'triangle', .03, 1800);
}
function xmGiftEnd(g, i, open) {
  scene.remove(g.m); g.m.traverse(o => { if (o.material) o.material.dispose(); if (o.geometry && o.geometry !== mobGeo) o.geometry.dispose(); }); XM.gifts.splice(i, 1);
  UMV_MARKERS.delete(g.id); if (typeof mapMarkRemove === 'function') mapMarkRemove(g.id);
  const p = g.m.position; burst(p.x, p.y + .4, p.z, open ? [255, 220, 90] : [200, 220, 255], open ? 30 : 14, open ? 4 : 2, .1, 1.2);
  if (open) { for (const [k, n] of xmLoot(3, true)) give(I[k], n); tone(784, .15, 'triangle', .05); tone(988, .15, 'triangle', .05, undefined, .12); tone(1319, .3, 'triangle', .05, undefined, .24); toast('You opened a present from Santa!'); }
}
function xmGifts(dt) {
  const t = XM.U.uT.value;
  for (let i = XM.gifts.length - 1; i >= 0; i--) { const g = XM.gifts[i], k = g.k, p = g.m.position; g.t += dt;
    const pulse = .5 + .5 * Math.sin(t * 5 + i); k.bm.emissiveIntensity = .3 + pulse * .7; k.halo.material.opacity = .5 + pulse * .4; k.halo.scale.setScalar(1.8 + pulse * .8);
    g.spark -= dt; const sp = g.spark <= 0; if (sp) g.spark = g.ph === 'land' ? .5 : .06;
    if (g.ph === 'fly') { const u = Math.min(1, g.t / 2.6), e = u * u * (3 - 2 * u); p.lerpVectors(g.a, g.b, e); p.y += Math.sin(u * Math.PI) * 12; g.m.rotation.y += dt * 6; g.m.rotation.x = Math.sin(t * 7) * .4;
      if (sp) burst(p.x, p.y + .3, p.z, [255, 200 + Math.random() * 55, 80], 3, 1, .09, .9); if (u >= 1) { g.ph = 'fall'; g.t = 0; } }
    else if (g.ph === 'fall') { k.chute.scale.setScalar(Math.min(1, g.t * 1.5)); p.y -= dt * 1.35; p.x = g.gx + Math.sin(g.t * .9) * .9; p.z = g.gz + Math.cos(g.t * .7) * .6; g.m.rotation.y += dt * .6; g.m.rotation.x = Math.sin(t * 1.6) * .12; g.m.rotation.z = Math.cos(t * 1.3) * .12;
      if (sp) burst(p.x, p.y + .2, p.z, [255, 240, 150], 2, .4, .06, 1.2);
      const gy = game.w ? game.w.topAt(Math.floor(p.x), Math.floor(p.z)) + 1 : g.gy; if (p.y <= gy) { p.set(g.gx, gy, g.gz); g.gy = gy; g.ph = 'land'; g.t = 0; g.m.rotation.set(0, g.m.rotation.y, 0); burst(p.x, p.y + .2, p.z, [255, 255, 255], 18, 2.5, .09, 1); tone(520, .2, 'triangle', .04, 780); } }
    else { k.chute.scale.setScalar(Math.max(.001, 1 - g.t * 1.2)); k.chute.position.y = 1.4 - Math.min(1.3, g.t * 1.4); g.life -= dt; p.y = g.gy + Math.abs(Math.sin(t * 2.2 + i)) * .08; g.m.rotation.y += dt * .5;
      const blink = g.life < 60 ? (Math.sin(t * 12) > 0 ? 1 : .2) : 1; k.beam.material.opacity = (.12 + pulse * .12) * blink; k.beam.scale.x = k.beam.scale.z = 1 + pulse * .3;
      const rp = (t * .6 + i * .3) % 1; k.ring.scale.setScalar(1 + rp * 3); k.ring.material.opacity = (1 - rp) * .6 * blink; g.f = (.6 + pulse * .4) * blink;
      if (sp) burst(p.x + (Math.random() - .5) * .6, p.y + .7, p.z + (Math.random() - .5) * .6, [255, 230, 120], 2, .5, .06, 1.4);
      if (g.life <= 0) { xmGiftEnd(g, i, false); continue; }
      if (!P.dead && Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < 1.7 && Math.abs(P.pos.y - p.y) < 2.6) { xmGiftEnd(g, i, true); continue; } }
  }
}
// everything resets with a new world
const _xmStart = startWorld;
startWorld = function (...a) {
  if (XM.santa) { scene.remove(XM.santa.g); XM.santa = null; } for (let i = XM.gifts.length - 1; i >= 0; i--) xmGiftEnd(XM.gifts[i], i, false);
  XM.santaT = 30; XM.act = ''; XM.near = 0; XM.dirty = true; return _xmStart(...a);
};
// every world's special places, for checks and maps: the wonderland's heart, and the nearest pumpkin patch
function specialPlaces(w, R = 6) {
  const out = { xmas: null, pumpkin: null, crystal: null }, near = (a, b) => !a || Math.hypot(b[0], b[1]) < Math.hypot(a[0], a[1]);
  const [ax, az] = xmAnchor(w); out.xmas = w.seed === 24 ? [0, 0] : [ax, az];
  for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const s = pkhSite(w, a, b); if (s && near(out.pumpkin, [s.X, s.Z])) out.pumpkin = [s.X, s.Z]; }
  return out;
}
