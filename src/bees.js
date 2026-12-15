// ===== Bees: wild nests, beehives, honey, honeycomb crafts, copper waxing, royal jelly and queens =====
// Wild bee nests hang on oak trunks under the leaves (most in plains, some in forests and swamps). Bees fly out by day to
// sip from flowers near their home and fly back with pollen; every pollinated trip fills the home one honey level (0 to 5).
// At level 5 the nest or hive drips honey: shears give 3 honeycomb, a glass vial gives a honey bottle. Harvesting with no
// campfire under the home (up to 5 blocks below, anything may sit between) makes the bees come out and sting; each bee
// that stings loses its sting and dies soon after. Bees go home at night and in rain.
// Moving bees: the silk-touch axe lifts a nest or hive whole with the bees inside and keeps them calm (go at night or in rain,
// when they are all home); any other break destroys a nest (a hive drops empty) and the bees attack. Holding any flower
// makes nearby bees follow you, a fiber lead leads one bee, and a following bee moves into a home with room within 3 blocks.
// Bees whose home is gone look for a new one with room near flowers. Feed two bees a flower each and they make a young bee.
// Each nest or hive holds 3 bees (5 with a queen). An oak sapling growing with a flower within 2 blocks on its own level
// has a 5% chance to grow a nest with bees (bone meal grows a sapling at once).
// Queens (an addition of this game): royal jelly comes from shearing a full home that holds 3 or more bees (15%, 35% with a
// queen) or from the chemist bench. Feed two bees royal jelly and their young is a queen (one jelly fed: 30%); a queen cell
// (chemist bench) raises one in a home at once. A queen home holds 5 bees, fills twice as fast, gives 4 honeycomb, more royal
// jelly, and its calm bees never mind a harvest. Royal jelly eaten heals a lot.
// Copper: four copper ingots make a copper block, which slowly weathers (exposed, weathered, oxidized). Honeycomb waxes it
// and locks its stage; an axe scrapes the wax off. Honeycomb also makes beehives, candles and honeycomb blocks, and turns
// up in dungeon and ruin chests.
const BZ_LV = 6, BZ_ROOM = 3, BZ_QROOM = 5;
for (let l = 0; l < BZ_LV; l++) defB('bee_nest_' + l, 'Bee nest', { hard: .9, tool: 'axe', drop: null, natural: true, tex: ['nest_top', 'nest_top', 'nest_side' + (l < 2 ? 'a' : l < 5 ? 'b' : 'c')] });
for (let l = 0; l < BZ_LV; l++) defB('beehive_' + l, 'Beehive', { hard: 1, tool: 'axe', drop: null, tex: ['hive_top', 'hive_top', 'hive_side' + (l < 2 ? 'a' : l < 5 ? 'b' : 'c')] });
defB('honeycomb_block', 'Honeycomb block', { hard: .6 });
const BZ_CU = ['Copper block', 'Exposed copper', 'Weathered copper', 'Oxidized copper'];
for (let s = 0; s < 4; s++) defB('copper_block_' + s, BZ_CU[s], { hard: 3, tool: 'pick', tier: 1, tex: 'copper_' + s });
for (let s = 0; s < 4; s++) defB('copper_wax_' + s, 'Waxed ' + BZ_CU[s].replace(' block', '').toLowerCase() + (s ? '' : ' block'), { hard: 3, tool: 'pick', tier: 1, tex: 'copper_' + s });
BLOCKS[B.copper_wax_0].name = 'Waxed copper block';
for (let l = 0; l < BZ_LV; l++) for (const k of ['bee_nest_', 'beehive_']) defI(k + l, BLOCKS[B[k + l]].name, { block: B[k + l], stack: 1, hidden: l > 0 });
for (const k of ['honeycomb_block', ...[0, 1, 2, 3].flatMap(s => ['copper_block_' + s, 'copper_wax_' + s])]) defI(k, BLOCKS[B[k]].name, { block: B[k] });
defI('honeycomb', 'Honeycomb'); defI('honey_bottle', 'Honey bottle', { stack: 16, food: { hunger: 6, heal: 2 } });
defI('royal_jelly', 'Royal jelly', { stack: 16, food: { hunger: 6, heal: 10 } }); defI('queen_cell', 'Queen cell', { stack: 8 });
defI('bone_meal', 'Bone meal'); defI('fiber_lead', 'Fiber lead', { stack: 8 });
defI('silk_axe', 'Silk-touch axe', tl('axe', 3, 5, 4, 300, { gtier: 2 }));
for (const k of ['bee_nest_0', 'beehive_0', 'honeycomb_block', 'honeycomb', 'honey_bottle', 'royal_jelly', 'queen_cell', 'bone_meal', 'fiber_lead', 'silk_axe', 'copper_block_0', 'copper_wax_0']) NEW_KEYS.add(k);
if (typeof gearTier === 'function' && !/ · Tier /.test(ITEMS[I.silk_axe].name)) ITEMS[I.silk_axe].name += ' · Tier II';
{ const R = (out, n, ins, st) => RECIPES.push({ out: I[out], n, ins: ins.map(([k, c]) => [I[k], c]), st });
  R('beehive_0', 1, [['honeycomb', 3], ['planks', 6]], 'bench'); R('candle', 1, [['honeycomb', 1], ['fiber', 1]], 'hand');
  R('honeycomb_block', 1, [['honeycomb', 4]], 'hand'); R('bone_meal', 3, [['bone', 1]], 'hand'); R('fiber_lead', 1, [['fiber', 6]], 'hand');
  R('silk_axe', 1, [['copper_axe', 1], ['fiber', 4], ['hide', 1]], 'bench'); R('copper_block_0', 1, [['copper_ingot', 4]], 'bench');
  R('royal_jelly', 1, [['honey_bottle', 3], ['honeycomb', 2]], 'chem'); R('queen_cell', 1, [['royal_jelly', 2], ['honeycomb', 2], ['vial', 1]], 'chem'); }
const bzHome = id => id >= B.bee_nest_0 && id <= B.beehive_5;
const bzKind = id => id <= B.bee_nest_5 ? 'n' : 'h';
const bzLvl = id => (id - B.bee_nest_0) % BZ_LV;
const bzId = (kind, l) => (kind === 'n' ? B.bee_nest_0 : B.beehive_0) + Math.max(0, Math.min(5, l));
const bzCu = id => id >= B.copper_block_0 && id <= B.copper_block_3;
const bzFlower = id => { const k = BLOCKS[id] && BLOCKS[id].key; return !!k && (/^flower_/.test(k) || k === 'cosmic_bloom'); };
const bzRoom = r => r.q ? BZ_QROOM : BZ_ROOM;
const bzMap = w => w.bees || (w.bees = new Map());
const BZ = { acc: 0, slow: 0, buzzT: 0, dripT: 0, live: new Set(), lines: new Map(), out: new Map() };
const BZ_T = { bee: 1, bee_queen: 1 };

// ----- the bee: a rigged micro-voxel model (fuzzy striped body, big eyes, glassy wings, six legs) -----
function bzEll(cells, cx, cy, cz, rx, ry, rz, key) {
  for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) {
    const d = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2; if (d <= 1) cells.push([x, y, z, typeof key === 'function' ? key(x, y, z, d) : key]); }
}
function bzBuild(K, queen) {
  const u = .028, s = queen ? 1.3 : 1, P = { y: [.98, .76, .16], o: [.86, .56, .1], k: [.1, .08, .07], f: [.78, .62, .3], e: [.06, .05, .09], h: [.9, .9, 1], w: [.86, .93, 1], v: [.62, .74, .86], st: [.2, .16, .12], c: [1, .82, .2], g: [.7, .36, .9], l: [.16, .13, .1] };
  const body = K.part('body', null, 0, .34 * s, 0);
  // abdomen: rounded, with black and gold bands, a darker tip and the sting
  const ab = [], abz = queen ? 7.5 : 5.5; bzEll(ab, 0, 0, abz * .9, 4.2, 4, abz, (x, y, z, d) => { const band = Math.floor((z + 1) / 2.4) % 2; if (d > .82 && (x + y + z) % 3 === 0) return 'f';
    return z > abz * 1.6 ? 'k' : band ? 'k' : (queen && y > 1 ? 'g' : y > 1 ? 'y' : 'o'); });
  ab.push([0, 0, Math.ceil(abz * 1.9), 'st'], [0, 0, Math.ceil(abz * 1.9) + 1, 'st']);
  K.voxels(ab, P, u * s, null, body);
  // thorax: a fuzzy round middle
  const th = []; bzEll(th, 0, .5, -3.2, 3.6, 3.6, 3.4, (x, y, z) => (x * 7 + y * 3 + z * 5) % 4 === 0 ? 'o' : 'f'); K.voxels(th, P, u * s * 1.0001, null, body);
  // head with big compound eyes, a little face and two antennae
  const head = K.part('head', body, 0, .03 * s, -.2 * s), hd = []; bzEll(hd, 0, 0, -2.6, 3, 3, 2.6, (x, y, z) => Math.abs(x) >= 2 && y > -2 ? 'e' : z < -4 && y < 0 ? 'f' : 'k');
  hd.push([1, 1, -5, 'h'], [-2, 1, -5, 'h']);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) hd.push([sx * (1 + (i > 1 ? 1 : 0)), 3 + i, -4 - (i >> 1), 'l']);
  if (queen) for (const [x, z] of [[-2, -3], [1, -3], [-2, 0], [1, 0], [-1, -2], [0, -1]]) hd.push([x, 3, z, 'c'], ...(x === -2 || x === 1 ? [[x, 4, z, 'c']] : []));
  K.voxels(hd, P, u * s * 1.0002, queen ? new Set(['c']) : null, head);
  // wings: thin glassy plates with dark veins, pivoting at the shoulder so the rig flaps them
  for (const sx of [-1, 1]) { const wg = K.part('wing', body, .06 * sx * s, .12 * s, -.07 * s), c = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { if ((i - 4) ** 2 / 20 + (j - 2) ** 2 / 6 > 1.1) continue; c.push([sx > 0 ? i : -i - 1, 0, j - 1, (i === 3 || j === 2) && i > 0 ? 'v' : 'w']); }
    K.voxels(c, P, u * s * (sx > 0 ? 1.0003 : 1.0004), null, wg); wg.rotation.x = -.25; }
  // six thin legs under the thorax
  for (const sx of [-1, 1]) for (const z of [-.13, -.08, -.03]) { const l = K.part('leg', body, .07 * sx * s, -.06 * s, z * s); K.box(.022 * s, .12 * s, .022 * s, 0, -.06 * s, 0, 0x2a2018, l); }
}
RIG.def('bee', { mob: { name: 'Bee', hp: 4, hw: .22, h: .5, speed: 2.2, run: 5, kind: 'neutral', dmg: 2, drops: [], col: [0xf0c030, 0x1a1410, 0xffffff], snd: 880 },
  tune: { stride: .15, wingFlap: 46, look: .5, tail: 0, breathe: .02, bob: .02 }, build: K => bzBuild(K, false) });
RIG.def('bee_queen', { mob: { name: 'Queen bee', hp: 10, hw: .28, h: .6, speed: 2, run: 4, kind: 'neutral', dmg: 2, drops: [], col: [0xb060e0, 0x1a1410, 0xffd040], snd: 620 },
  tune: { stride: .15, wingFlap: 38, look: .5, tail: 0, breathe: .02, bob: .02 }, build: K => bzBuild(K, true) });

// ----- art: nests, hives, honeycomb block, copper stages; item icons -----
const _bzArt = buildArt;
buildArt = function () {
  _bzArt();
  const H = hexRGB, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const honey = H('#f0a020'), honeyHi = H('#ffd870'), honeyDk = H('#b86a10');
  // honey runs down from y0 in a few streams; stage 1 = a little seep, 2 = full and dripping
  const drip = (x, y, y0, stage, seed) => { if (!stage) return 0; const len = stage === 2 ? 6 + hash3(x, 1, 0, seed) * 14 : 2 + hash3(x, 1, 0, seed) * 4;
    const on = hash3(x >> 1, 2, 0, seed) < (stage === 2 ? .62 : .35); return on && y >= y0 && y < y0 + len ? (y > y0 + len - 2 ? 2 : 1) : 0; };
  const nestCol = (x, y, r) => { const band = Math.sin((y + Math.sin(x * .45) * 2.2 + hash3(x >> 2, y >> 3, 0, 61) * 2) * .9), n = hash3(x, y, 1, 62);
    let c = mix(H('#c89a52'), H('#e8c278'), .5 + band * .4); if (band < -.75) c = H('#8a6230'); if (n < .06) c = H('#f2d796'); return jit(c, r, .05); };
  const hole = (x, y, cx, cy, rx, ry) => ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2;
  for (const [t, st] of [['a', 0], ['b', 1], ['c', 2]]) {
    drawTile('nest_side' + t, (x, y, r) => { const h = hole(x, y, 16, 15, 4.2, 3.4);
      if (h < .62) return st === 2 ? jit(mix(H('#3a2008'), honeyDk, .35), r, .06) : jit(H('#1e1208'), r, .05); if (h < 1.15) return jit(H('#7a5428'), r, .06);
      const dv = drip(x, y, 18, st, 71) || (st === 2 && y < 4 ? drip(x, y + 0, 0, 1, 72) : 0); if (dv) return jit(dv === 2 ? honeyHi : mix(honey, honeyDk, hash3(x, y, 3, 73) * .4), r, .04);
      if (st && hash3(x >> 2, y >> 2, t.charCodeAt(0), 74) < (st === 2 ? .2 : .08)) return jit(mix(honey, H('#e8c278'), .4), r, .05);
      return nestCol(x, y, r); }, true);
    drawTile('hive_side' + t, (x, y, r) => { const board = y >> 3, edge = (y & 7) === 7 || (y & 7) === 0, seam = (x + board * 11) % 32 === 0;
      if (y >= 18 && y <= 21 && x >= 7 && x <= 24) return st === 2 && y === 21 ? jit(honeyDk, r, .05) : jit(H('#1a1006'), r, .04); // the entrance slot
      if (y < 3) return jit(y === 2 ? H('#6a4420') : H('#a87a44'), r, .05); // the lid
      const dv = drip(x, y, 22, st, 75) || (st === 2 ? drip(x, y, 3, 1, 76) : 0); if (dv && x > 5 && x < 27) return jit(dv === 2 ? honeyHi : honey, r, .04);
      const g = hash3(x, y >> 1, board, 77); let c = mix(H('#c08a4c'), H('#dcaa66'), (Math.sin(x * .6 + board * 2) * .5 + .5) * .6 + g * .2);
      if (edge || seam) c = H('#7a5228'); if (x === 0 || x === 31) c = H('#6a4420'); return jit(c, r, .05); }, true);
  }
  drawTile('nest_top', (x, y, r) => { const d = Math.hypot(x + .5 - 16, y + .5 - 16), ring = Math.sin(d * 1.3 + hash3(x >> 2, y >> 2, 0, 63) * 2);
    return jit(d < 3 ? H('#6a4420') : ring < -.7 ? H('#8a6230') : mix(H('#c89a52'), H('#e8c278'), .5 + ring * .4), r, .05); }, true);
  drawTile('hive_top', (x, y, r) => { const border = x < 2 || y < 2 || x > 29 || y > 29, plank = x >> 3; if (border) return jit(H('#6a4420'), r, .04);
    const g = hash3(plank, y >> 2, 0, 78); return jit((x & 7) === 7 ? H('#7a5228') : mix(H('#c08a4c'), H('#dcaa66'), g), r, .05); }, true);
  // honeycomb block: wax walls round golden hexagon cells, each a slightly different fill
  const hexAt = (x, y) => { const s = 5, h = s * Math.sqrt(3), q = Math.round(x / (s * 1.5)); let best = null, bd = 1e9;
    for (let a = q - 1; a <= q + 1; a++) for (let b = -1; b <= 8; b++) { const cx = a * s * 1.5, cy = b * h + (a & 1 ? h / 2 : 0), d = Math.hypot(x - cx, y - cy); if (d < bd) { bd = d; best = [a, b, cx, cy]; } } return { c: best, d: bd }; };
  drawTile('honeycomb_block', (x, y, r) => { const p = hexAt(x + .5, y + .5), wall = p.d > 3.5; if (wall) return jit(H('#c87a14'), r, .05);
    const f = hash3(p.c[0], p.c[1], 0, 79); return jit(p.d < 1.4 && f > .4 ? honeyHi : mix(H('#f0a828'), H('#e0901a'), f), r, .04); }, true);
  // copper: brushed plates with rivets, going brown, then patchy green, then verdigris
  const cuBase = [H('#d27a4a'), H('#a8704e'), H('#6c9a7c'), H('#4fb49a')], cuDk = [H('#9a4e28'), H('#7a5038'), H('#4a7a5c'), H('#358a74')];
  for (let s = 0; s < 4; s++) drawTile('copper_' + s, (x, y, r) => { const plate = (x === 15 || y === 15), rivet = (x % 15 === 3 || x % 15 === 12) && (y % 15 === 3 || y % 15 === 12);
    const n = hash3(x >> 1, y >> 1, s, 80) * .5 + hash3(x >> 3, y >> 3, s, 81) * .5, green = s === 1 ? n > .82 : s === 2 ? n > .5 : false;
    let c = mix(cuDk[s], cuBase[s], .45 + .4 * Math.sin(x * .7 + y * .1) ** 2 * .5 + n * .3); if (green) c = mix(cuBase[3], cuBase[2], n);
    if (plate) c = sh(c, .72); if (rivet) c = mix(c, [255, 230, 200], s ? .2 : .45); return jit(c, r, .04); }, true);
};
const _bzIcon = itemIcon;
itemIcon = function (id) {
  if (iconCache[id]) return iconCache[id]; const it = ITEMS[id], k = it && it.key; let c = null;
  if (k === 'honeycomb') c = pix(p => { p('#c87a14', [3, 4, 10, 8]); for (const [x, y] of [[4, 5], [8, 5], [6, 8], [10, 8], [4, 10], [8, 10]]) p('#f6b232', [x, y, 3, 2]); p('#ffe08a', [5, 5, 1, 1], [9, 8, 1, 1]); });
  else if (k === 'honey_bottle') c = pix(p => { p('#d8e6ee', [6, 1, 4, 2]); p('#8a5a2a', [6, 0, 4, 1]); p('#c8dce8', [4, 3, 8, 11]); p('#f0a020', [5, 6, 6, 7]); p('#ffd870', [6, 7, 1, 4]); p('#b86a10', [5, 12, 6, 1]); });
  else if (k === 'royal_jelly') c = pix(p => { p('#d8e6ee', [6, 1, 4, 2]); p('#c8dce8', [4, 3, 8, 11]); p('#fff4cc', [5, 6, 6, 7]); p('#ffffff', [6, 7, 1, 3]); p('#e8c84a', [5, 12, 6, 1]); p('#b060e0', [7, 0, 2, 1]); });
  else if (k === 'queen_cell') c = pix(p => { p('#c87a14', [5, 2, 6, 12]); p('#e8a030', [6, 3, 4, 10]); p('#fff4cc', [7, 5, 2, 6]); p('#b060e0', [6, 1, 4, 1]); p('#ffd040', [7, 0, 2, 1]); });
  else if (k === 'bone_meal') c = pix(p => { p('#e8e4d8', [4, 8, 8, 5], [6, 6, 4, 2]); p('#ffffff', [5, 9, 2, 1], [9, 7, 1, 1]); p('#b8b2a0', [4, 12, 8, 1]); });
  else if (k === 'fiber_lead') c = pix(p => { for (let i = 0; i < 10; i++) p(i % 2 ? '#a88a4a' : '#c8aa62', [3 + i, 3 + Math.round(Math.sin(i * .8) * 2) + i * .6, 1, 1]); p('#8a6a3a', [10, 10, 4, 4]); p('#c8aa62', [11, 11, 2, 2]); });
  else if (k === 'silk_axe') c = pix(p => { p('#7a5228', [7, 4, 2, 11]); p('#d27a4a', [3, 2, 6, 5]); p('#f0eee8', [3, 3, 5, 3], [8, 6, 2, 3]); p('#ffffff', [4, 3, 2, 1]); });
  if (!c) return _bzIcon(id); iconCvs[id] = c; return iconCache[id] = c.toDataURL();
};

// ----- world: nests on new and old trees, finding the ones a chunk already has -----
const _bzGen = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const r = _bzGen.call(this, cx, cz, pre), c = this.chunks.get(ck(cx, cz)); if (!c) return r;
  const d = c.d, lo = B.bee_nest_0, hi = B.beehive_5, M = bzMap(this);
  for (let i = 0; i < d.length; i++) { const v = d[i]; if (v < lo || v > hi) continue;
    const lx = i % CS, lz = Math.floor(i / CS) % CS, y = Math.floor(i / (CS * CS)), x = cx * CS + lx, z = cz * CS + lz, k = pk(x, y, z);
    if (!M.has(k)) M.set(k, bzNew(x, y, z, v, bzKind(v) === 'n' ? 2 + (hash3(x, y, z, 4043) < .5 ? 1 : 0) : 0)); }
  return r;
};
function bzNew(x, y, z, id, t) { return { x, y, z, k: bzKind(id), lvl: bzLvl(id), t, q: 0, p: 0, f: -1, fl: [], ft: 0, rest: 1 + Math.random() * 4, ang: 0 }; }
// block changes keep the records in step: a new home gets a record, a removed one loses it; bare copper starts weathering
const _bzSet = World.prototype.set;
World.prototype.set = function (x, y, z, id, opt) {
  const old = this.loaded(x, z) ? this.get(x, y, z) : -1, ok = _bzSet.call(this, x, y, z, id, opt); if (!ok) return ok;
  const k = pk(x, y, z);
  if (bzHome(id)) { const M = bzMap(this); let r = M.get(k); if (!r) M.set(k, r = bzNew(x, y, z, id, 0)); r.k = bzKind(id); r.lvl = bzLvl(id); }
  else if (old >= 0 && bzHome(old)) bzMap(this).delete(k);
  if (bzCu(id) && id !== B.copper_block_3) { const M = bzMap(this); if (!M.has('c' + k)) M.set('c' + k, { cu: 1, x, y, z, p: 0 }); }
  else if (old >= 0 && bzCu(old)) bzMap(this).delete('c' + k);
  return ok;
};
// an oak that grows from a sapling with a flower within 2 blocks on its level may grow a nest with bees
function bzNestOnTree(w, x, y, z) {
  for (let dy = 1; dy < 10; dy++) { if (w.get(x, y + dy, z) !== B.log) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (w.get(x + dx, y + dy, z + dz) !== B.air) continue; const up = w.get(x + dx, y + dy + 1, z + dz); if (!BLOCKS[up].leafy) continue;
      w.set(x + dx, y + dy, z + dz, B.bee_nest_0); const r = bzMap(w).get(pk(x + dx, y + dy, z + dz)); if (r) r.t = 1 + Math.floor(Math.random() * 3); return true; } }
  return false;
}
const _bzGrow = growSapling;
growSapling = function (w, x, y, z) {
  let fl = false; for (let dx = -2; dx <= 2 && !fl; dx++) for (let dz = -2; dz <= 2; dz++) if (bzFlower(w.get(x + dx, y, z + dz))) { fl = true; break; }
  _bzGrow(w, x, y, z);
  if (fl && w.get(x, y, z) === B.log && Math.random() < .05 && bzNestOnTree(w, x, y, z)) toast('A bee nest grew with the tree');
};

// ----- bees in the world -----
const bzNight = () => game.dayF < .32, bzRain = () => game.rain > .4;
function bzExit(w, r) { // where a bee leaves and enters: the first open side of the home
  for (const [dx, dy, dz] of [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, -1, 0], [0, 1, 0]]) { const id = w.get(r.x + dx, r.y + dy, r.z + dz); if (!isOpq(id) && !BLOCKS[id].liquid) return [r.x + .5 + dx * .8, r.y + .35 + dy * .8, r.z + .5 + dz * .8]; }
  return null;
}
function bzSpawn(type, x, y, z, o) {
  const e = spawnMob(type, x, y, z); Object.assign(e, { persist: true, bh: null, s: 'out', tt: 0, ang: 0, love: 0, bcd: 30, atk: 0, tgt: new THREE.Vector3(x, y, z), age: 1, onGround: false }, o || {});
  if (type === 'bee_queen') e.queen = true; if (e.age < 1) bzScale(e, .55); BZ.live.add(e); return e;
}
function bzScale(e, k) { const o = e.anim ? e.mesh.children[0] : e.mesh; o.scale.setScalar(k); e.h = MOBDEF[e.type].h * k; e.hw = MOBDEF[e.type].hw * k; }
function bzGone(e) { e.gone = true; BZ.live.delete(e); bzUnleash(e, false); removeMob(e); }
function bzAngerHome(w, key, r, pos) {
  if (r) { r.ang = 25; r.rest = 0; }
  for (const e of BZ.live) if (!e.queen && (e.bh === key || (pos && e.pos.distanceTo(pos) < 10))) e.ang = 25;
  if (r && r.t > 0) toast('The bees are angry!');
}
function bzCalm(w, r) { if (r.q) return true; for (let k = 1; k <= 5; k++) { const id = w.get(r.x, r.y - k, r.z); if (id === B.campfire || id === B.brazier_lit) return true; } return false; }
function bzHoneyUp(w, r, n) { if (r.lvl >= 5) return; r.lvl = Math.min(5, r.lvl + n); if (w.loaded(r.x, r.z) && bzHome(w.get(r.x, r.y, r.z))) _bzSet.call(w, r.x, r.y, r.z, bzId(r.k, r.lvl)); }
function bzSetLvl(w, r, l) { r.lvl = l; r.p = 0; if (w.loaded(r.x, r.z)) _bzSet.call(w, r.x, r.y, r.z, bzId(r.k, l)); }
// flowers round a home: counted now and then while it is loaded; trips pick one of them
function bzFlowers(w, r) {
  r.fl = []; let n = 0;
  for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) for (let dy = -5; dy <= 2; dy++) if (bzFlower(w.get(r.x + dx, r.y + dy, r.z + dz))) { n++; if (r.fl.length < 10 && Math.random() < .6) r.fl.push([r.x + dx, r.y + dy, r.z + dz]); }
  r.f = n; r.ft = 30;
}
function bzFindHome(w, pos, near, skip) { // a home with room, nearest first
  let best = null, bd = near * near;
  for (const [k, r] of bzMap(w)) { if (r.cu || k === skip || r.t >= bzRoom(r)) continue; const d = (r.x + .5 - pos.x) ** 2 + (r.y + .5 - pos.y) ** 2 + (r.z + .5 - pos.z) ** 2; if (d < bd) { bd = d; best = k; } }
  return best;
}
function bzQueenHome(w, pos, near) { let best = null, bd = near * near; for (const [k, r] of bzMap(w)) { if (r.cu || r.q) continue; const d = (r.x + .5 - pos.x) ** 2 + (r.y - pos.y) ** 2 + (r.z + .5 - pos.z) ** 2; if (d < bd) { bd = d; best = k; } } return best; }
function bzJoin(w, e, key) { // a bee moves into a home for good
  const r = bzMap(w).get(key); if (!r) return false;
  if (e.queen) { if (r.q) return false; r.q = 1; toast('A queen moved into the ' + (r.k === 'n' ? 'nest' : 'hive')); }
  else { if (r.t >= bzRoom(r)) return false; const o = e.bh && bzMap(w).get(e.bh); if (o && e.bh !== key) o.t = Math.max(0, o.t - 1); if (e.bh !== key) r.t++; }
  if (e.leash) addItem(I.fiber_lead, 1); e.leash = false; bzGone(e); r.rest = 3 + Math.random() * 5; sfx('pick'); return true;
}
function bzUnleash(e, give) { const L = BZ.lines.get(e); if (L) { scene.remove(L); L.geometry.dispose(); BZ.lines.delete(e); } if (e.leash && give) spawnDrop(e.pos.x, e.pos.y, e.pos.z, I.fiber_lead, 1, 0, true); e.leash = false; }
const bzHeldFlower = () => { const it = heldItem(); return !!(it && it.block !== undefined && bzFlower(it.block)); };
const _bzV = new THREE.Vector3();
function bzFly(e, dt, spd) {
  const w = game.w, d = _bzV.subVectors(e.tgt, e.pos), L = d.length(), k = Math.min(1, dt * 3.5);
  if (L > .05 && spd > 0) d.multiplyScalar(Math.min(spd, L * 3) / L); else d.set(0, 0, 0);
  // stuck behind something for a moment: climb and swing round it for a second
  if (e.det > 0) { e.det -= dt; if (e.det <= 0) e.pd = undefined; const k2 = 1.6 / Math.max(.01, Math.hypot(d.x, d.z)), sx = -d.z * e.side * k2, sz = d.x * e.side * k2; d.x = sx; d.z = sz; d.y = e.pos.y < e.tgt.y + 2.5 ? 1.6 : 0; }
  else { e.pc = (e.pc || 0) + dt; if (e.pc > 1.5) { if (spd > .5 && L > .8 && e.pd !== undefined && e.pd - L < .3) { e.det = .9; e.side = Math.random() < .5 ? 1 : -1; } e.pd = L; e.pc = 0; } }
  e.t += dt; d.y += Math.sin(e.t * 3 + e.pos.x) * .35;
  e.vel.x += (d.x - e.vel.x) * k; e.vel.y += (d.y - e.vel.y) * k; e.vel.z += (d.z - e.vel.z) * k;
  // fly round blocks: slide along whichever axes are open, and climb or sidestep when boxed in
  const free = (x, y, z) => !isOpq(w.get(Math.floor(x), Math.floor(y + .15), Math.floor(z))), p = e.pos;
  const nx = p.x + e.vel.x * dt, ny = Math.max(1, p.y + e.vel.y * dt), nz = p.z + e.vel.z * dt;
  if (free(nx, ny, nz) || !free(p.x, p.y, p.z)) p.set(nx, ny, nz); // a bee caught inside a block just flies out
  else { let moved = false;
    if (free(nx, p.y, p.z)) { p.x = nx; moved = true; } else e.vel.x *= .2;
    if (free(p.x, p.y, nz)) { p.z = nz; moved = true; } else e.vel.z *= .2;
    if (free(p.x, ny, p.z)) { p.y = ny; moved = moved || Math.abs(e.vel.y) > .2; } else e.vel.y *= .2;
    if (!moved) { e.side = e.side || (Math.random() < .5 ? 1 : -1); const sx = p.x - e.vel.z * e.side * dt * 1.5, sz = p.z + e.vel.x * e.side * dt * 1.5;
      if (free(p.x, p.y + 1, p.z)) p.y += 2 * dt; else if (free(sx, p.y, sz)) { p.x = sx; p.z = sz; } else e.side = -e.side; } }
  if (Math.hypot(e.vel.x, e.vel.z) > .15) { const ty = Math.atan2(-e.vel.x, -e.vel.z); let dy = ty - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * 6); }
}
function bzBee(e, dt, w, M) {
  e.tt -= dt; e.ang -= dt; e.love -= dt; e.bcd -= dt; e.atk -= dt; e.hurtT -= dt;
  if (e.aggro > 0) { e.aggro = 0; if (!e.queen) bzAngerHome(w, e.bh, null, e.pos); }
  if (e.age < 1) { e.age += dt / 600; if (e.age >= 1) bzScale(e, 1); }
  let r = e.bh && M.get(e.bh); if (e.bh && !r) e.bh = null, r = null;
  const pd = e.pos.distanceTo(P.pos), eye = _bzV.set(P.pos.x, P.pos.y + 1.2, P.pos.z), targetable = !P.dead && !P.spectator && R().damage && !(game.safeT > 0);
  if (pd > 64 && !e.leash) { if (!r) BZ.live.delete(e); bzGone(e); return; }
  let spd = MOBDEF[e.type].speed;
  if (e.stung) { e.sd -= dt; e.tgt.set(e.pos.x, e.pos.y - 3, e.pos.z); spd = .8; if (e.sd <= 0) { e.hp = 0; killMob(e, false); return; } }
  else if (e.ang > 0 && targetable) { e.tgt.copy(eye); spd = MOBDEF[e.type].run * 1.2; e.s = 'back';
    if (e.pos.distanceTo(eye) < .95 && e.atk <= 0) { const h0 = P.hp; damage(MOBDEF[e.type].dmg, 'mob', e.pos); e.atk = 1; if (P.hp < h0) { sfx('mob', 1300); if (!e.queen) { e.stung = 1; e.sd = 6 + Math.random() * 4; } } } }
  else if (e.leash || (bzHeldFlower() && pd < 10 && e.love <= 0)) { // following you: a lead or a flower in your hand
    const off = e.id || (e.id = Math.random() * 6.28); e.tgt.set(P.pos.x + Math.cos(off + e.t * .4) * 1.6, P.pos.y + 1.5, P.pos.z + Math.sin(off + e.t * .4) * 1.6);
    spd = pd > 3 ? MOBDEF[e.type].run * (e.leash ? 1.4 : 1) : 1.6; if (e.leash && pd > 12) e.pos.lerp(_bzV.set(P.pos.x, P.pos.y + 1.5, P.pos.z), .5);
    e.jt = (e.jt || 0) - dt; if (e.jt <= 0) { e.jt = .5; const k = e.queen ? bzQueenHome(w, e.pos, 3) : bzFindHome(w, e.pos, 3, e.bh); if (k) { bzJoin(w, e, k); return; } }
  }
  else if (!r || e.queen) { // no home: look for one with room near flowers, otherwise drift round the flowers here
    e.jt = (e.jt || 0) - dt;
    if (e.jt <= 0) { e.jt = 3; const k = e.queen ? bzQueenHome(w, e.pos, 24) : bzFindHome(w, e.pos, 24, null); e.claim = k; }
    const c = e.claim && M.get(e.claim);
    if (c) { const x = bzExit(w, c) || [c.x + .5, c.y + .5, c.z + .5]; e.tgt.set(x[0], x[1], x[2]); if (e.pos.distanceTo(e.tgt) < .9) { if (bzJoin(w, e, e.claim)) return; e.claim = null; } }
    else if (e.tt <= 0) { e.tt = 4 + Math.random() * 4; e.tgt.set(e.pos.x + (Math.random() - .5) * 8, Math.max(e.pos.y - 1, w.topAt(Math.floor(e.pos.x), Math.floor(e.pos.z)) + 2), e.pos.z + (Math.random() - .5) * 8); }
  }
  else if (bzNight() || bzRain() || e.s === 'back') { // home again
    const x = bzExit(w, r); if (!x) { e.s = 'out'; } else { e.tgt.set(x[0], x[1], x[2]); spd = MOBDEF[e.type].speed * 1.3;
      if (e.pos.distanceTo(e.tgt) < .8 || e.pos.distanceTo(_bzV.set(r.x + .5, r.y + .5, r.z + .5)) < 1.15) { if (e.pol && (r.q || Math.random() < .5)) bzHoneyUp(w, r, 1); r.rest = 4 + Math.random() * 6; bzGone(e); return; } }
  }
  else if (e.s === 'out') { const f = r.fl.length ? r.fl[Math.floor(Math.random() * r.fl.length)] : null;
    if (f && bzFlower(w.get(f[0], f[1], f[2]))) { e.tgt.set(f[0] + .5, f[1] + .75, f[2] + .5); e.s = 'go'; e.tt = 20; }
    else { e.tgt.set(r.x + .5 + (Math.random() - .5) * 10, r.y + Math.random() * 2, r.z + .5 + (Math.random() - .5) * 10); e.s = 'wan'; e.tt = 6 + Math.random() * 4; } }
  else if (e.s === 'go') { if (e.pos.distanceTo(e.tgt) < .45) { e.s = 'sip'; e.tt = 2.5 + Math.random() * 2.5; } else if (e.tt <= 0) e.s = 'back'; }
  else if (e.s === 'sip') { spd = .4; if (e.tt <= 0) { e.pol = true; e.s = 'back'; burst(e.pos.x, e.pos.y, e.pos.z, [255, 220, 90], 3, .6, .04, .6); } }
  else if (e.s === 'wan' && e.tt <= 0) e.s = 'back';
  bzFly(e, dt, spd);
  // the look: rig, light, a red tint when angry, a pink one in love, pollen on the legs
  e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.yaw; e.mesh.rotation.x = 0;
  if (e.anim) c3dAnimate(e, dt, Math.hypot(e.vel.x, e.vel.z), MOBDEF[e.type]);
  const Lt = mobLight(e); for (const m of e.mats) { m.color.copy(m.userData.base).multiplyScalar(Lt * 1.25); if (e.hurtT > 0) m.color.lerp(tmpC.setRGB(1, .15, .1), .6); else if (e.ang > 0) m.color.lerp(tmpC.setRGB(1, .35, .2), .25); else if (e.love > 0) m.color.lerp(tmpC.setRGB(1, .55, .8), .25); }
  if (e.pol && Math.random() < dt * 2) burst(e.pos.x, e.pos.y - .05, e.pos.z, [255, 210, 70], 1, .2, .03, .5);
  if (e.leash) { let L = BZ.lines.get(e); if (!L) { L = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xa88a4a })); L.frustumCulled = false; scene.add(L); BZ.lines.set(e, L); }
    const a = L.geometry.attributes.position; a.setXYZ(0, P.pos.x, P.pos.y + 1.1, P.pos.z); a.setXYZ(1, e.pos.x, e.pos.y + .2, e.pos.z); a.needsUpdate = true; }
}
function bzBreed(w, bees) {
  const L = bees.filter(e => e.love > 0 && !e.queen && e.age >= 1); if (L.length < 2) return;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (a.love <= 0 || b.love <= 0 || a.pos.distanceTo(b.pos) > 3) continue;
    a.love = b.love = 0; a.bcd = b.bcd = 300; const roy = (a.royal ? 1 : 0) + (b.royal ? 1 : 0); a.royal = b.royal = 0; const queen = roy === 2 || (roy === 1 && Math.random() < .3);
    const p = a.pos.clone().add(b.pos).multiplyScalar(.5); const r = a.bh && bzMap(w).get(a.bh), room = r && r.t < bzRoom(r);
    const c = bzSpawn(queen ? 'bee_queen' : 'bee', p.x, p.y, p.z, { age: queen ? 1 : 0, bh: !queen && room ? a.bh : null, s: 'back' }); if (!queen && room) r.t++;
    burst(p.x, p.y + .2, p.z, [255, 140, 190], 8, 1.2, .06, .8); sfx('pick'); toast(queen ? 'A queen bee is born! Lead her to a home with no queen' : 'A young bee is born'); return; }
}
function bzTick(dt) {
  const w = game.w; if (!w || !scene) return; const M = bzMap(w);
  for (const e of [...BZ.live]) if (!mobs.includes(e)) { BZ.live.delete(e); bzUnleash(e, true); if (!e.gone && e.bh && !e.queen) { const r = M.get(e.bh); if (r) r.t = Math.max(0, r.t - 1); } }
  const bees = [...BZ.live];
  if (game.state === 'play' || game.state === 'ui') for (const e of bees) if (mobs.includes(e)) bzBee(e, Math.min(dt, .1), w, M);
  BZ.acc += dt; if (BZ.acc < 1) return; const sec = BZ.acc; BZ.acc = 0; BZ.slow += sec;
  const out = new Map(); for (const e of BZ.live) if (e.bh && !e.queen) out.set(e.bh, (out.get(e.bh) || 0) + 1);
  const slow = BZ.slow >= 5; if (slow) BZ.slow = 0;
  const day = !bzNight() && !bzRain(); let nearest = 1e9;
  for (const [k, r] of [...M]) {
    if (r.cu) { // copper weathers about every 20 minutes while its chunk is loaded
      if (!w.loaded(r.x, r.z)) continue; const id = w.get(r.x, r.y, r.z); if (!bzCu(id) || id === B.copper_block_3) { M.delete(k); continue; }
      r.p += sec / 1200; if (r.p >= 1) { r.p = 0; w.set(r.x, r.y, r.z, id + 1); } continue; }
    const live = w.loaded(r.x, r.z);
    if (live) { const id = w.get(r.x, r.y, r.z); if (!bzHome(id)) { M.delete(k); continue; } if (bzLvl(id) !== r.lvl) _bzSet.call(w, r.x, r.y, r.z, bzId(r.k, r.lvl)); r.ft -= sec; if (r.ft <= 0) bzFlowers(w, r); }
    const d = Math.hypot(r.x - P.pos.x, r.z - P.pos.z), inside = Math.max(0, r.t - (out.get(k) || 0)); r.ang -= sec; r.rest -= sec;
    if (live && d < 40 && !P.spectator) { // near you, the bees really fly
      if (r.lvl >= 5 && d < nearest) nearest = d, BZ.drip = r;
      const x = inside > 0 && (r.ang > 0 || (day && r.rest <= 0)) ? bzExit(w, r) : null;
      if (x) { const n = r.ang > 0 ? inside : 1; for (let i = 0; i < n; i++) bzSpawn('bee', x[0], x[1], x[2], { bh: k, s: 'out', ang: r.ang > 0 ? r.ang : 0, tt: 0 }); r.rest = 6 + Math.random() * 8; }
    } else if (slow && day && r.t > 0 && r.lvl < 5 && r.f !== 0) { // far away the honey still fills, at about one level per bee every four minutes
      r.p += 5 * r.t * (r.q ? 2 : 1) / 240; while (r.p >= 1 && r.lvl < 5) { r.p -= 1; r.lvl++; } if (r.lvl >= 5) r.p = 0; if (live) bzHoneyUp(w, r, 0); }
  }
  if (nearest > 20) BZ.drip = null;
  bzBreed(w, bees);
}
// sounds and honey drips near you
function bzFx(dt) {
  if (!game.w || game.state !== 'play') return; BZ.buzzT -= dt; BZ.dripT -= dt;
  if (BZ.buzzT <= 0) { BZ.buzzT = .9 + Math.random() * .8; let near = null, nd = 7; for (const e of BZ.live) { const d = e.pos.distanceTo(P.pos); if (d < nd) { nd = d; near = e; } }
    if (near && AU.ctx) { const v = (1 - nd / 7) * .05, f = near.ang > 0 ? 330 : near.queen ? 170 : 220; tone(f, .5, 'sawtooth', v, f * 1.06); tone(f * 2.01, .45, 'triangle', v * .4, f * 2.1); } }
  const r = BZ.drip; if (r && BZ.dripT <= 0) { BZ.dripT = .35 + Math.random() * .5; burst(r.x + .2 + Math.random() * .6, r.y - .02, r.z + .2 + Math.random() * .6, [240, 160, 30], 1, .1, .05, 1.1); }
}
const _bzUpd = updateMobs;
updateMobs = function (dt) {
  const hold = []; for (let i = mobs.length - 1; i >= 0; i--) if (BZ_T[mobs[i].type] && mobs[i].hp > 0) hold.push(mobs.splice(i, 1)[0]);
  try { _bzUpd(dt); } finally { for (const e of hold) if (!mobs.includes(e)) mobs.push(e); }
  bzTick(dt); bzFx(dt);
};
const _bzClear = clearMobs;
clearMobs = function () { for (const e of BZ.lines.keys()) bzUnleash(e, false); BZ.live.clear(); _bzClear(); };

// ----- using things on bees, homes, copper and saplings -----
const bzEnc = (bees, lvl, q) => 1000 + bees + lvl * 4 + q * 32, bzDec = d => d >= 1000 ? { bees: (d - 1000) & 3, lvl: ((d - 1000) >> 2) & 7, q: ((d - 1000) >> 5) & 1 } : null;
const _bzUse = useAction;
useAction = function () {
  const w = game.w, it = heldItem(), h = ix.target, e = ix.ent; if (!w || P.spectator) return _bzUse();
  if (e && BZ_T[e.type] && BZ.live.has(e)) {
    if (it && it.key === 'fiber_lead' && !e.leash) { e.leash = true; useHeld(); toast('The bee is on the lead. Walk it to a nest or hive with room'); sfx('pick'); return; }
    if (e.leash) { bzUnleash(e, false); addItem(I.fiber_lead, 1); toast('You let the bee go'); return; }
    if (it && (it.key === 'royal_jelly' || (it.block !== undefined && bzFlower(it.block)))) {
      if (e.queen) return toast('The queen only wants a home with no queen');
      if (e.age < 1) return toast('This bee is too young to breed'); if (e.bcd > 0) return toast('This bee needs a rest before it breeds again');
      e.love = 25; if (it.key === 'royal_jelly') e.royal = 1; useHeld(); burst(e.pos.x, e.pos.y + .3, e.pos.z, [255, 140, 190], 5, .8, .05, .8); sfx('eat');
      toast(it.key === 'royal_jelly' ? 'The bee takes the royal jelly. Feed another bee nearby' : 'The bee takes the flower. Feed another bee nearby'); return; }
    return toast((e.queen ? 'Queen bee' : e.age < 1 ? 'Young bee' : 'Bee') + ': a flower makes it breed, a lead leads it, holding a flower lures it');
  }
  if (h && !e) {
    const id = h.id;
    if (bzHome(id)) { const k = pk(h.x, h.y, h.z), r = bzMap(w).get(k) || (bzMap(w).set(k, bzNew(h.x, h.y, h.z, id, 0)), bzMap(w).get(k)), home = r.k === 'n' ? 'nest' : 'hive';
      if (it && it.tool && it.tool.type === 'shears' || it && it.key === 'vial') {
        if (r.lvl < 5) return toast('Not full yet: honey ' + r.lvl + ' of 5');
        const calm = bzCalm(w, r), at = bzExit(w, r) || [h.x + .5, h.y + 1, h.z + .5];
        if (it.key === 'vial') { useHeld(); addItem(I.honey_bottle, 1); sfx('pick'); }
        else { spawnDrop(at[0], at[1], at[2], I.honeycomb, r.q ? 4 : 3, 0, true); wearTool(); sfx('dig', 'shovel');
          if (r.t >= 3 && Math.random() < (r.q ? .35 : .15)) { spawnDrop(at[0], at[1], at[2], I.royal_jelly, 1, 0, true); toast('Royal jelly!'); } }
        bzSetLvl(w, r, 0); burst(h.x + .5, h.y + .5, h.z + .5, [240, 160, 30], 8, 1.2, .06, .8);
        if (!calm) bzAngerHome(w, k, r, new THREE.Vector3(h.x + .5, h.y + .5, h.z + .5)); else if (r.t) toast('The smoke keeps the bees calm');
        return; }
      if (it && it.key === 'queen_cell') { if (r.q) return toast('This ' + home + ' already has a queen'); if (r.t < 1) return toast('A queen cell needs at least one bee in the ' + home);
        r.q = 1; useHeld(); burst(h.x + .5, h.y + .5, h.z + .5, [190, 110, 240], 12, 1.4, .07, 1); sfx('win'); return toast('A queen hatched in the ' + home + '. It now holds 5 bees and fills twice as fast'); }
      if (!it || it.block === undefined) return toast((r.k === 'n' ? 'Bee nest' : 'Beehive') + ': ' + r.t + ' of ' + bzRoom(r) + ' bees' + (r.q ? ', a queen' : '') + ', honey ' + r.lvl + ' of 5' + (bzCalm(w, r) ? ', calmed by smoke' : ''));
    }
    if (it && it.key === 'honeycomb' && bzCu(id)) { if (!canEdit(h.x, h.y, h.z, true)) return; w.set(h.x, h.y, h.z, B.copper_wax_0 + (id - B.copper_block_0)); useHeld(); burst(h.x + .5, h.y + .6, h.z + .5, [255, 225, 130], 10, 1, .05, .8); sfx('pick'); return toast('Waxed: this copper stays as it is'); }
    if (it && it.tool && it.tool.type === 'axe' && id >= B.copper_wax_0 && id <= B.copper_wax_3) { if (!canEdit(h.x, h.y, h.z, true)) return; w.set(h.x, h.y, h.z, B.copper_block_0 + (id - B.copper_wax_0)); wearTool(); sfx('dig', 'pick'); vm.userData.swing = 1; return toast('You scrape the wax off'); }
    if (it && it.key === 'bone_meal' && id === B.sapling) { if (!canEdit(h.x, h.y, h.z, true)) return; useHeld(); burst(h.x + .5, h.y + .4, h.z + .5, [120, 220, 90], 10, 1, .05, .8); sfx('pick');
      growSapling(w, h.x, h.y, h.z); w.regrow.delete(pk(h.x, h.y, h.z)); if (w.get(h.x, h.y, h.z) === B.sapling) toast('It needs open sky to grow'); return; }
  }
  if (it && it.key === 'honey_bottle') { if (P.hunger < 20 || P.hp < 20) { P.hunger = Math.min(20, P.hunger + 6); P.hp = Math.min(20, P.hp + 2); useHeld(); if (!R().unlimited) addItem(I.vial, 1); sfx('eat'); toast('Sweet honey'); } return; }
  if (it && it.key === 'royal_jelly') { if (P.hunger < 20 || P.hp < 20) { P.hunger = Math.min(20, P.hunger + 6); P.hp = Math.min(20, P.hp + 10); useHeld(); sfx('eat'); toast('Royal jelly: you feel restored'); } return; }
  return _bzUse();
};
// placing a nest or hive brings back the bees, honey and queen it was lifted with
const _bzPlace = place;
place = function (h) {
  const s = held(), info = s && (ITEMS[s.id].key === 'bee_nest_0' || ITEMS[s.id].key === 'beehive_0') ? bzDec(s.dur || 0) : null, ok = _bzPlace(h);
  if (ok && info) { const w = game.w, x = h.x + h.n[0], y = h.y + h.n[1], z = h.z + h.n[2], r = bzMap(w).get(pk(x, y, z));
    if (r) { r.t = info.bees; r.q = info.q; bzSetLvl(w, r, info.lvl); r.rest = 2; if (info.bees) toast(info.bees + (info.bees > 1 ? ' bees settle' : ' bee settles') + ' into their new home'); } }
  return ok;
};
// breaking a home: the silk-touch axe lifts it whole with the bees calm inside; anything else wrecks a nest (a hive drops
// empty) and every bee comes out to sting
const _bzBreak = breakBlock;
breakBlock = function (h, ok) {
  const w = game.w, id = h.id; if (!bzHome(id)) return _bzBreak(h, ok);
  const k = pk(h.x, h.y, h.z), r = bzMap(w).get(k) || bzNew(h.x, h.y, h.z, id, 0), it = heldItem(), out = [...BZ.live].filter(e => e.bh === k && !e.queen).length, inside = Math.max(0, r.t - out);
  _bzBreak(h, ok); if (w.get(h.x, h.y, h.z) === id) return;
  const at = new THREE.Vector3(h.x + .5, h.y + .5, h.z + .5);
  for (const e of BZ.live) if (e.bh === k) e.bh = null; // bees still out look for a new home
  if (it && it.key === 'silk_axe') { spawnDrop(at.x, at.y, at.z, I[r.k === 'n' ? 'bee_nest_0' : 'beehive_0'], 1, bzEnc(inside, r.lvl, r.q), true);
    if (inside) toast('Lifted whole: ' + inside + (inside > 1 ? ' bees are' : ' bee is') + ' calm inside'); return; }
  if (r.k === 'h') spawnDrop(at.x, at.y, at.z, I.beehive_0, 1, 0, true); else if (r.lvl >= 5) spawnDrop(at.x, at.y, at.z, I.honeycomb, 1, 0, true);
  for (let i = 0; i < inside; i++) bzSpawn('bee', at.x, at.y, at.z, { ang: 25 });
  if (r.q) bzSpawn('bee_queen', at.x, at.y, at.z, {});
  for (const e of BZ.live) if (e.pos.distanceTo(at) < 12 && !e.queen) e.ang = 25;
  if (inside || out) toast('The bees are angry! A silk-touch axe at night would have kept them calm');
};
// what you hold or look at says what it holds
const _bzLines = heldLines;
heldLines = function (s) { const L = _bzLines(s), k = ITEMS[s.id].key; if ((k === 'bee_nest_0' || k === 'beehive_0')) { const d = bzDec(s.dur || 0); L.unshift(d ? d.bees + ' bees inside, honey ' + d.lvl + ' of 5' + (d.q ? ', a queen' : '') : 'Empty'); } return L; };
const _bzInteract = interact;
interact = function (dt) {
  _bzInteract(dt); const h = ix.target, w = game.w; if (!w) return;
  if (ix.ent && BZ_T[ix.ent.type]) { const e = ix.ent; $('hint').textContent = (e.queen ? 'Queen bee' : e.age < 1 ? 'Young bee' : 'Bee') + (e.ang > 0 ? ' (angry)' : '') + (e.leash ? ' · Use: let go' : ' · Use a flower: breed · Use a lead: lead it'); }
  else if (h && !ix.ent && bzHome(h.id)) { const r = bzMap(w).get(pk(h.x, h.y, h.z)); if (r) $('hint').textContent = (r.k === 'n' ? 'Bee nest' : 'Beehive') + ' · ' + r.t + '/' + bzRoom(r) + ' bees' + (r.q ? ' + queen' : '') + ' · honey ' + r.lvl + '/5' + (r.lvl >= 5 ? ' · Use shears or a vial' : ''); }
};
// honeycomb in dungeon and ruin chests (this world's trial chambers)
const _bzLoot = rollLoot;
rollLoot = function (key) {
  const out = _bzLoot(key), w = game.w; if (!w || !w.genChests.has(key) || (game.map && game.map.loot)) return out;
  if (hash3(strSeed(key) | 0, 3, 7, w.seed) < .3) { const i = out.findIndex(s => !s); if (i >= 0) out[i] = { id: I.honeycomb, n: 1 + Math.floor(hash3(strSeed(key) | 0, 4, 7, w.seed) * 3) }; }
  return out;
};
