// ===== Giant crystal fields and the four gear tiers =====
// Gear tiers: every tool, weapon, shield, bow and armor piece belongs to one of four tiers, shown in its name, its icon (coloured pips)
// and its held-item info: Tier I Crude (wood, flint, stone, fiber, hide), Tier II Forged (copper, bronze), Tier III Tempered (iron),
// Tier IV Mythic (voidsteel, voidheart, prism, boss crowns). A pick's mining power follows its tier: the giant crystals in the crystal
// fields need Tier III (iron) or better. Mining them gives prisms; three prisms make a prism core, which goes into the new Tier IV gear.
// The fields themselves are made in world.js (giantSite, giantFill); the art is drawn here.
const TIER_N = ['', 'I', 'II', 'III', 'IV'], TIER_CLASS = ['', 'Crude', 'Forged', 'Tempered', 'Mythic'], TIER_COL = ['', '#a8a29a', '#e0903a', '#e8eef4', '#c07cff'];
const TIER_MAT = { club: 1, wood: 1, flint: 1, stone: 1, fiber: 1, hide: 1, wooden: 1, bow: 1, chisel: 1, copper: 2, bronze: 2, fine: 2, recurve: 2, iron: 3, precision: 3, voidsteel: 4, voidheart: 4, prism: 4, goat: 4, antler: 4 };
const blockTierN = bt => bt <= 2 ? 1 : Math.min(4, bt - 1); // a block's mining tier as a gear tier
function gearTier(it) {
  if (!it || !(it.tool || it.armor)) return 0; if (it.gtier) return it.gtier;
  const m = it.armor ? it.mat || it.key.split('_')[0] : it.key.split('_')[0]; return TIER_MAT[m] || 0;
}
// ----- prisms, prism cores and the gear that fills each tier -----
for (const g of GIANT) defI(g[0] + '_prism', g[1] + ' prism', { prism: g[0] });
defI('prism_core', 'Prism core');
defI('stone_sword', 'Stone sword', tl('sword', 0, 1, 5, 120));
defI('flint_shears', 'Flint shears', tl('shears', 1, 2.5, 1, 70));
for (const [t, d] of [['scythe', 4], ['sickle', 3], ['hammer', 5], ['hoe', 3], ['knife', 6], ['shears', 1]]) defI('voidsteel_' + t, 'Voidsteel ' + t, tl(t, 5, 10, d, 900));
defI('voidsteel_spear', 'Voidsteel spear', tl('spear', 0, 1, 14, 850, { reach: 5.4 }));
defI('iron_rod', 'Iron fishing rod', tl('rod', 4, 1, 1, 520)); defI('voidsteel_rod', 'Voidsteel fishing rod', tl('rod', 5, 1, 1, 900));
defI('voidsteel_chisel', 'Voidsteel chisel', tl('chisel', 2, 1, 1, 2000, { precise: true }));
defI('recurve_bow', 'Recurve bow', tl('bow', 0, 1, 2, 380)); defI('iron_bow', 'Iron longbow', tl('bow', 0, 1, 3, 560)); defI('prism_bow', 'Prism bow', tl('bow', 0, 1, 4, 900));
defI('bronze_shield', 'Bronze shield', tl('shield', 0, 1, 1, 320, { block: .72 })); defI('voidsteel_shield', 'Voidsteel shield', tl('shield', 0, 1, 3, 900, { block: .9 }));
ARMOR_MAT.voidsteel = ['Heavy', 300, 700, 2, 1, 24, 'dmg', 4];
for (const [s, n] of [['head', 'helm'], ['armor', 'chestplate'], ['legs', 'leggings'], ['feet', 'boots'], ['hands', 'gauntlets']]) defI('voidsteel_' + s, 'Voidsteel ' + n, armI('voidsteel', ['head', 'armor', 'legs', 'feet', 'hands'].indexOf(s)));
for (const k of ['shardrock', 'prism_core', 'stone_sword', 'flint_shears', 'voidsteel_spear', 'iron_rod', 'voidsteel_rod', 'voidsteel_chisel', 'recurve_bow', 'iron_bow', 'prism_bow', 'bronze_shield', 'voidsteel_shield',
  ...GIANT.flatMap(g => ['giant_' + g[0], g[0] + '_prism']), ...['scythe', 'sickle', 'hammer', 'hoe', 'knife', 'shears', 'head', 'armor', 'legs', 'feet', 'hands'].map(t => 'voidsteel_' + t)]) NEW_KEYS.add(k);
{ const R = (out, n, ins, st) => RECIPES.push({ out: I[out], n, ins: ins.map(([k, c]) => [I[k], c]), st });
  for (const g of GIANT) { R('prism_core', 1, [[g[0] + '_prism', 3]], 'hand'); R('giant_' + g[0], 1, [[g[0] + '_prism', 4]], 'bench'); }
  R('stone_sword', 1, [['cobble', 2], ['stick', 1]], 'bench'); R('flint_shears', 1, [['flint', 2], ['fiber', 1]], 'hand');
  for (const t of ['scythe', 'sickle', 'hammer', 'hoe', 'knife', 'shears']) R('voidsteel_' + t, 1, [['voidsteel_ingot', t === 'knife' || t === 'sickle' || t === 'shears' ? 1 : 2], ['prism_core', 1], ['stick', 1]], 'bench');
  R('voidsteel_spear', 1, [['voidsteel_ingot', 1], ['prism_core', 1], ['stick', 3]], 'bench');
  R('iron_rod', 1, [['iron_ingot', 1], ['stick', 3], ['fiber', 2]], 'bench'); R('voidsteel_rod', 1, [['voidsteel_ingot', 1], ['prism_core', 1], ['stick', 3]], 'bench');
  R('voidsteel_chisel', 1, [['voidsteel_ingot', 1], ['prism_core', 1]], 'bench');
  R('recurve_bow', 1, [['bronze_ingot', 1], ['stick', 3], ['fiber', 3]], 'bench'); R('iron_bow', 1, [['iron_ingot', 2], ['stick', 3], ['fiber', 3]], 'bench'); R('prism_bow', 1, [['voidsteel_ingot', 1], ['prism_core', 2], ['stick', 3], ['fiber', 3]], 'bench');
  R('bronze_shield', 1, [['bronze_ingot', 2], ['planks', 2], ['hide', 1]], 'bench'); R('voidsteel_shield', 1, [['voidsteel_ingot', 2], ['prism_core', 1], ['hide', 1]], 'bench');
  for (const [s, n] of [['head', 3], ['armor', 5], ['legs', 4], ['feet', 2], ['hands', 2]]) R('voidsteel_' + s, 1, [['voidsteel_ingot', n], ['prism_core', 1]], 'bench'); }
// crowns from the bosses are Mythic
for (const k of ['goat_crown', 'antler_crown']) if (I[k] !== undefined) ITEMS[I[k]].gtier = 4;
// every piece of gear shows its tier in its name, so it reads the same in crafting, chests, trades and toasts
for (const it of ITEMS) { const t = gearTier(it); if (t && !/ · Tier /.test(it.name)) it.name += ' · Tier ' + TIER_N[t]; }
TIERC.recurve = '#c08a3a'; TIERC.prism = '#6ae8ff';
// a stronger bow sends a harder arrow
const _gcShoot = cbShoot;
cbShoot = function (kind, from, vel, owner, dmg, item) {
  if (kind === 'arrow' && owner === 'P') { const h = heldItem(); if (h && h.tool && h.tool.type === 'bow') dmg = Math.round(dmg * [1, 1, 1.35, 1.7, 2.1][gearTier(h)]); }
  return _gcShoot.call(this, kind, from, vel, owner, dmg, item);
};
// held info: the tier line replaces the old raw number
const _gcLines = heldLines;
heldLines = function (s) {
  const L = _gcLines(s), it = ITEMS[s.id], t = gearTier(it); if (!t) return L;
  const T = it.tool, line = 'Tier ' + TIER_N[t] + ' ' + TIER_CLASS[t] + (T ? ' ' + T.type + (T.type === 'pick' ? ', mines Tier ' + TIER_N[blockTierN(T.tier)] + ' blocks' : '') + (T.dmg > 1 || T.type === 'sword' ? ', damage ' + T.dmg : '') + (T.block ? ', blocks ' + Math.round(T.block * 100) + '%' : '') : ' armor');
  const i = L.findIndex(l => /, tier \d/.test(l)); if (i >= 0) L[i] = line; else L.unshift(line); return L.slice(0, 7);
};
// icons: one coloured pip per tier in the lower right corner; prisms get a crystal icon
const _gcIcon = itemIcon;
itemIcon = function (id) {
  if (iconCache[id]) return iconCache[id];
  const it = ITEMS[id];
  if (it && (it.prism || it.key === 'prism_core')) { const g = GIANT.find(q => q[0] === it.prism) || GIANT[0], core = !it.prism;
    const c = pix(p => { if (core) { p('#2a2440', [4, 4, 8, 8]); for (const [k, q] of [[0, GIANT[0]], [1, GIANT[2]], [2, GIANT[3]], [3, GIANT[4]]]) p(q[2], [5 + (k & 1) * 3, 5 + (k >> 1) * 3, 3, 3]); p('#ffffff', [7, 7, 2, 2]); return; }
      p(g[4], [5, 12, 6, 2]); p(g[2], [6, 3, 4, 9], [4, 7, 2, 5], [10, 6, 2, 6]); p(g[3], [7, 1, 2, 3], [6, 3, 1, 6], [4, 6, 1, 2], [10, 5, 1, 2]); p('#ffffff', [7, 4, 1, 2]); });
    iconCvs[id] = c; return iconCache[id] = c.toDataURL(); }
  const url = _gcIcon(id), t = gearTier(it), src = iconCvs[id]; if (!t || !src) return url;
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0);
  const u = c.width / 16; for (let k = 0; k < t; k++) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect((14 - k * 3) * u - u * .5, 13.5 * u, 3 * u, 3 * u); x.fillStyle = TIER_COL[t]; x.fillRect((14 - k * 3) * u, 14 * u, 2 * u, 2 * u); }
  iconCvs[id] = c; return iconCache[id] = c.toDataURL();
};
// ----- art: the giant crystals (faceted, with cracks, inner light and bright edges) and dark shardrock -----
const _gcArt = buildArt;
buildArt = function () {
  _gcArt();
  const H = hexRGB, mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // gem faces: a few big wrapped facet cells per tile with bright seams, a slanted sheen band, a soft core and small inclusions
  const cells = GIANT.map((g, k) => Array.from({ length: 6 }, (_, i) => [((i % 3) + .2 + hash3(i, 1, k, 951) * .6) * 32 / 3, ((i / 3 | 0) + .2 + hash3(i, 2, k, 951) * .6) * 16 + (i % 3) * 4, .55 + hash3(i, 3, k, 951) * .6, hash3(i, 4, k, 951) * 6.283]));
  const facet = (x, y, k) => { let d1 = 1e9, d2 = 1e9, c = null; for (const p of cells[k]) { let dx = Math.abs(x + .5 - p[0]), dy = Math.abs(y + .5 - p[1]); dx = Math.min(dx, 32 - dx); dy = Math.min(dy, 32 - dy); const d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; c = p; } else if (d < d2) d2 = d; }
    const gr = ((x - c[0]) * Math.cos(c[3]) + (y - c[1]) * Math.sin(c[3])) / 18; return { edge: d2 - d1 < .85, sh: c[2] + gr * .35 }; };
  const sheen = (x, y, k) => { const u = (x - y * .55 + k * 7) % 32, v = u < 0 ? u + 32 : u; return v > 9 && v < 12.5 ? 1 - Math.abs(v - 10.75) / 1.75 : 0; };
  const incl = (x, y, k) => { const h = hash3(x, y, k, 953); return h < .012 ? 1 : h < .02 ? -1 : 0; };
  GIANT.forEach((g, k) => {
    const body = H(g[2]), tip = H(g[3]), root = H(g[4]);
    drawTile('giant_' + g[0], (x, y, r) => { const f = facet(x, y, k), core = Math.exp(-((x - 15.5) ** 2 + (y - 15.5) ** 2) / 260), i = incl(x, y, k);
      if (i > 0) return tip; if (f.edge) return mixc(body, tip, .8);
      let c = mixc(root, body, Math.min(1, .3 + .55 * f.sh + .2 * core)); c = mixc(c, tip, sheen(x, y, k) * .35); if (i < 0) c = sh(c, .6); return jit(c, r, .03); }, true);
    glowTile('giant_' + g[0], (x, y) => { const f = facet(x, y, k), G = g[5], i = incl(x, y, k), core = Math.exp(-((x - 15.5) ** 2 + (y - 15.5) ** 2) / 200);
      if (i > 0) return [255, 255, 255]; if (f.edge) return G.map(v => Math.min(255, v + 30));
      return G.map(v => v * (.1 + .16 * f.sh + .3 * core + .2 * sheen(x, y, k))); }, true);
  });
  const rockAt = (x, y) => { const n = hash3(x >> 2, y >> 2, 4, 954) * .5 + hash3(x >> 1, y >> 1, 5, 954) * .3 + hash3(x, y, 6, 954) * .2; return n; };
  const glint = (x, y) => hash3(x, y, 7, 955) < .03;
  drawTile('shardrock', (x, y, r) => { if (glint(x, y)) return H(hash3(x, y, 8, 955) < .5 ? '#7ae8ff' : '#c08aff'); const n = rockAt(x, y), seam = Math.abs(((x + y * .6) % 11) - 5.5) < .5 && hash3(x >> 3, y >> 3, 9, 955) < .4;
    return jit(seam ? H('#120e1e') : mixc(H('#1a1a2a'), H('#3a3850'), n), r, .08); }, true);
  glowTile('shardrock', (x, y) => glint(x, y) ? (hash3(x, y, 8, 955) < .5 ? [70, 200, 255] : [170, 100, 255]) : null, true);
};
// ----- creative: travel to the nearest crystal field formation -----
const GC_SEEN = new Set();
function gcFindField(x, z) {
  const w = game.w, G = 44, cx = Math.floor(x / G), cz = Math.floor(z / G);
  for (let R = 0; R < 60; R++) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== R) continue; const s = w.giantSite(cx + a, cz + b); if (s && !GC_SEEN.has(s.X + ',' + s.Z)) return s; }
  return null;
}
function gcGoField() {
  let s = gcFindField(P.pos.x, P.pos.z); if (!s && GC_SEEN.size) { GC_SEEN.clear(); s = gcFindField(P.pos.x, P.pos.z); } if (!s) { toast('No crystal field within 2,600 blocks'); return; } GC_SEEN.add(s.X + ',' + s.Z);
  const x = s.X + s.MR + 14 + .5, z = s.Z + .5;
  $('pause').classList.add('hide'); game.state = 'loading'; $('loading').classList.remove('hide'); $('loadTxt').textContent = 'Travelling to the giant crystal fields';
  P.pos.set(x, WH, z); P.vel.set(0, 0, 0);
  const step = () => {
    stream(x, z, 30); const p = streamDone(x, z); $('loading').querySelector('i').style.width = Math.round(p * 100) + '%';
    if (p < 1) return requestAnimationFrame(step);
    let y = game.w.topAt(Math.floor(x), Math.floor(z)) + 1; while (y < WH - 2 && (isOpq(game.w.get(Math.floor(x), y, Math.floor(z))) || isOpq(game.w.get(Math.floor(x), y + 1, Math.floor(z))))) y++;
    P.pos.set(x, y + .01, z); P.vel.set(0, 0, 0); P.peakY = P.pos.y; P.yaw = Math.PI / 2; P.pitch = .12;
    $('loading').classList.add('hide'); game.state = 'pause'; resume();
    toast('Giant crystal fields. The big crystals need a Tier III pick or better. Press again for the next field');
  };
  step();
}
const _gcPause = pauseGame;
pauseGame = function () {
  const r = _gcPause.apply(this, arguments); let b = $('bGoCrystal');
  if (!b) { b = document.createElement('button'); b.className = 'btn'; b.id = 'bGoCrystal'; b.textContent = 'Go to the giant crystal fields'; b.onclick = gcGoField; const after = $('bGoNyx') || $('bGoKing') || $('bResume'); after.parentNode.insertBefore(b, after.nextSibling); }
  b.classList.toggle('hide', game.mode !== 'creative'); return r;
};
for (const k of ['shardrock', ...GIANT.map(g => 'giant_' + g[0])]) BLOCKS[B[k]].natural = true;
// ----- crystals break into glowing mini gems with a bell chime -----
const GC_GEMCOL = {};
for (const g of GIANT) GC_GEMCOL['giant_' + g[0]] = g[5];
for (const c of CRYS) GC_GEMCOL['crystal_' + c[0]] = hexRGB(c[4]);
Object.assign(GC_GEMCOL, { amethyst_ore: hexRGB('#b46cff'), glow_ore: hexRGB('#3cff6a'), astral_crystal: hexRGB('#4ffff0'), void_crystal: hexRGB('#b46cff') });
for (const b of BLOCKS) if (b.shape === 'pearl') GC_GEMCOL[b.key] = hexRGB('#8ae0ff');
function gcGems(x, y, z, rgb) {
  if (!PT) return; const n = MOBILE ? 8 : 16, c = new THREE.Color();
  for (let k = 0; k < n; k++) {
    const i = PT.i = (PT.i + 1) % PT.N, p = PT.p[i], a = Math.random() * 6.283, sp = 1.2 + Math.random() * 2.2;
    Object.assign(p, { x: x + .3 + Math.random() * .4, y: y + .35 + Math.random() * .4, z: z + .3 + Math.random() * .4, vx: Math.cos(a) * sp, vy: 3 + Math.random() * 3.5, vz: Math.sin(a) * sp,
      d: 0, life: .9 + Math.random() * .8, max: 1.3, sz: .06 + Math.random() * .07, rx: Math.random() * 6, spin: (Math.random() - .5) * 16 });
    const w = Math.random() * .45; c.setRGB((rgb[0] + (255 - rgb[0]) * w) / 255, (rgb[1] + (255 - rgb[1]) * w) / 255, (rgb[2] + (255 - rgb[2]) * w) / 255); PT.m.setColorAt(i, c);
  }
  PT.m.instanceColor.needsUpdate = true;
}
let gcBellT = 0;
function gcBell(rgb) {
  const ctx = AU.ctx; if (!ctx || performance.now() - gcBellT < 70) return; gcBellT = performance.now();
  const t = ctx.currentTime, f0 = [659, 784, 880, 988, 1175, 1319][((rgb[0] >> 6) + (rgb[1] >> 6) * 2 + (rgb[2] >> 6)) % 6] * (.98 + Math.random() * .04);
  for (const [r, v, d] of [[1, .2, 1.9], [2.01, .09, 1.3], [2.76, .07, .9], [4.07, .045, .6], [5.43, .025, .4]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f0 * r;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g).connect(AU.master); if (AU.echo && r === 1) { const s = ctx.createGain(); s.gain.value = .5; g.connect(s).connect(AU.echo); } o.start(t); o.stop(t + d + .05);
  }
  noiseHit(.025, 6500, .05, 'highpass');
}
const _gcBreak = breakBlock;
breakBlock = function (h, ok) {
  const w = game.w, before = w.get(h.x, h.y, h.z); _gcBreak(h, ok);
  const rgb = GC_GEMCOL[BLOCKS[before].key]; if (!rgb || w.get(h.x, h.y, h.z) === before) return;
  gcGems(h.x, h.y, h.z, rgb); gcBell(rgb);
};
// giant crystals can't be broken at all below a Tier III pick: the pick only chips at them and says what it needs
const _gcBT = breakTime;
breakTime = function (id) {
  const r = _gcBT(id), b = BLOCKS[id]; if (!b.giant || r === Infinity || r.ok) return r;
  if (ix.cd <= 0) { toast('You need a Tier III pick or better for ' + b.name.toLowerCase()); ix.cd = 1.5; } return { t: 1e9, ok: false };
};
if (typeof BIO_TOP !== 'undefined') BIO_TOP.crystal = 'shardrock'; // world map shows crystal fields as dark rock
