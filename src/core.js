// ===== Ultra Mini Voxel: core (math, noise, block + item registry, procedural art) =====
const CS = 16, WH = 64, SEA = 22, MN = 4, MF = 16; // chunk size, world height, sea level, micro subdivisions per metre (25 cm)
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash3(x, y, z, s) { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// a well-mixed 2D hash for sparse placement: hash3 is close to linear in x and z, so a low threshold on it picks points along straight lines
function hashQ(x, z, s) { let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function strSeed(s) { if (/^-?\d+$/.test(s)) return parseInt(s) | 0; let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h | 0; }

// --- Simplex noise (Gustavson), seeded ---
function makeNoise(seed) {
  const r = mulberry32(seed), p = new Uint8Array(512), perm = [];
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
  const g3 = [1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1];
  const F2 = .5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6, F3 = 1 / 3, G3 = 1 / 6;
  function n2(x, y) {
    const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G2;
    const x0 = x - i + t, y0 = y - j + t, i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255; let n = 0, tt, g;
    tt = .5 - x0 * x0 - y0 * y0; if (tt > 0) { g = (p[ii + p[jj]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x0 + g3[g + 1] * y0); }
    tt = .5 - x1 * x1 - y1 * y1; if (tt > 0) { g = (p[ii + i1 + p[jj + j1]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x1 + g3[g + 1] * y1); }
    tt = .5 - x2 * x2 - y2 * y2; if (tt > 0) { g = (p[ii + 1 + p[jj + 1]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x2 + g3[g + 1] * y2); }
    return 70 * n;
  }
  function n3(x, y, z) {
    const s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s), t = (i + j + k) * G3;
    const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t; let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
    else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3, x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3, x3 = x0 - 1 + .5, y3 = y0 - 1 + .5, z3 = z0 - 1 + .5;
    const ii = i & 255, jj = j & 255, kk = k & 255; let n = 0, tt, g;
    tt = .6 - x0 * x0 - y0 * y0 - z0 * z0; if (tt > 0) { g = (p[ii + p[jj + p[kk]]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x0 + g3[g + 1] * y0 + g3[g + 2] * z0); }
    tt = .6 - x1 * x1 - y1 * y1 - z1 * z1; if (tt > 0) { g = (p[ii + i1 + p[jj + j1 + p[kk + k1]]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x1 + g3[g + 1] * y1 + g3[g + 2] * z1); }
    tt = .6 - x2 * x2 - y2 * y2 - z2 * z2; if (tt > 0) { g = (p[ii + i2 + p[jj + j2 + p[kk + k2]]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x2 + g3[g + 1] * y2 + g3[g + 2] * z2); }
    tt = .6 - x3 * x3 - y3 * y3 - z3 * z3; if (tt > 0) { g = (p[ii + 1 + p[jj + 1 + p[kk + 1]]] % 12) * 3; tt *= tt; n += tt * tt * (g3[g] * x3 + g3[g + 1] * y3 + g3[g + 2] * z3); }
    return 32 * n;
  }
  function fbm2(x, y, o = 4) { let a = 1, f = 1, s = 0, m = 0; for (let i = 0; i < o; i++) { s += a * n2(x * f, y * f); m += a; a *= .5; f *= 2; } return s / m; }
  return { n2, n3, fbm2 };
}

// ===== Blocks =====
const BLOCKS = [], B = {};
const TILES = {}; let tileCount = 0;
const tile = n => (n in TILES) ? TILES[n] : (TILES[n] = tileCount++);
function defB(key, name, o = {}) {
  const d = Object.assign({ key, name, solid: true, opaque: true, cutout: false, liquid: false, shape: 'cube', hard: 1, tool: null, tier: 0, light: 0, drop: key }, o);
  const t = o.tex || key; let f;
  if (typeof t === 'string') f = [t, t, t, t, t, t];
  else if (t.length === 3) f = [t[2], t[2], t[0], t[1], t[2], t[2]]; // [top,bottom,side]
  else f = t;
  d.faces = f.map(tile); d.id = BLOCKS.length; BLOCKS.push(d); B[key] = d.id; return d;
}
defB('air', 'Air', { solid: false, opaque: false, shape: 'none', drop: null });
defB('bedrock', 'Bedrock', { hard: Infinity, drop: null });
defB('stone', 'Stone', { hard: 4, tool: 'pick', tier: 1, drop: 'cobble' });
defB('cobble', 'Cobblestone', { hard: 4, tool: 'pick', tier: 1 });
defB('dirt', 'Dirt', { hard: 1, tool: 'shovel' });
defB('grass', 'Grass block', { hard: 1.1, tool: 'shovel', drop: 'dirt', tex: ['grass_top', 'dirt', 'grass_side'] });
defB('sand', 'Sand', { hard: .9, tool: 'shovel' });
defB('gravel', 'Gravel', { hard: 1.1, tool: 'shovel' });
defB('clay', 'Clay', { hard: 1.2, tool: 'shovel' });
defB('sandstone', 'Sandstone', { hard: 3.2, tool: 'pick', tier: 1 });
defB('snow', 'Snowy dirt', { hard: 1, tool: 'shovel', drop: 'dirt', tex: ['snow', 'dirt', 'snow_side'] });
defB('water', 'Water', { solid: false, opaque: false, liquid: true, shape: 'liquid', hard: Infinity, drop: null, lvl: 0 });
for (let i = 1; i <= 4; i++) defB('flow' + i, 'Water', { solid: false, opaque: false, liquid: true, shape: 'liquid', hard: Infinity, drop: null, tex: 'water', lvl: i });
defB('log', 'Log', { hard: 2.6, tool: 'axe', tex: ['log_top', 'log_top', 'log_side'] });
defB('log_x', 'Log', { hard: 2.6, tool: 'axe', drop: 'log', tex: ['log_side_r', 'log_side_r', 'log_side_r', 'log_side_r', 'log_top', 'log_top'].map((t, i) => i < 2 ? 'log_top' : t) });
defB('log_z', 'Log', { hard: 2.6, tool: 'axe', drop: 'log', tex: ['log_side_r', 'log_side_r', 'log_side', 'log_side', 'log_top', 'log_top'] });
BLOCKS[B.log_x].faces = ['log_top', 'log_top', 'log_side_r', 'log_side_r', 'log_side_r', 'log_side_r'].map(tile);
defB('leaves', 'Leaves', { opaque: false, cutout: true, hard: .35, drop: null });
defB('pine_leaves', 'Pine needles', { opaque: false, cutout: true, hard: .35, drop: null });
defB('planks', 'Planks', { hard: 2, tool: 'axe' });
defB('plank_slab', 'Plank slab', { opaque: false, shape: 'slab', hard: 1.5, tool: 'axe', tex: 'planks' });
defB('moss_stone', 'Mossy stone', { hard: 4, tool: 'pick', tier: 1, drop: 'cobble' });
defB('lichen_stone', 'Lichen stone', { hard: 4, tool: 'pick', tier: 1, drop: 'cobble' });
defB('cracked_stone', 'Cracked stone', { hard: 3, tool: 'pick', tier: 1, drop: 'cobble' });
defB('coal_ore', 'Coal ore', { hard: 5, tool: 'pick', tier: 1, drop: 'coal' });
defB('copper_ore', 'Copper ore', { hard: 6, tool: 'pick', tier: 2 });
defB('iron_ore', 'Iron ore', { hard: 7, tool: 'pick', tier: 3 });
defB('brick', 'Brick', { hard: 5, tool: 'pick', tier: 1 });
defB('glass', 'Glass', { opaque: false, cutout: true, hard: .5, drop: null });
// stained glass: see-through coloured panes in lead frames; torch, lava and lamp light that passes through takes the pane's colour (light slot glassTint)
const SGLASS = [['red', [222, 58, 52], 10, [['red_dye', 1]]], ['amber', [238, 150, 48], 11, [['red_dye', 1], ['yellow_dye', 1]]], ['yellow', [242, 214, 66], 12, [['yellow_dye', 1]]],
  ['green', [78, 190, 88], 13, [['yellow_dye', 1], ['blue_dye', 1]]], ['blue', [66, 118, 232], 14, [['blue_dye', 1]]], ['purple', [162, 88, 222], 15, [['red_dye', 1], ['blue_dye', 1]]]];
for (const [c, , h] of SGLASS) defB('stained_glass_' + c, c[0].toUpperCase() + c.slice(1) + ' stained glass', { opaque: false, cutout: true, hard: .5, drop: null, glassTint: h, tex: 'sglass_' + c });
defB('concrete', 'Concrete', { hard: 6, tool: 'pick', tier: 1 });
defB('metal_block', 'Iron block', { hard: 8, tool: 'pick', tier: 3 });
defB('thatch', 'Thatch', { hard: .7 });
const plant = { solid: false, opaque: false, cutout: true, shape: 'cross', hard: 0.05 };
defB('tallgrass', 'Tall grass', Object.assign({}, plant, { drop: null }));
defB('flower_red', 'Red poppy', plant); defB('flower_yellow', 'Sunbell', plant); defB('flower_blue', 'Blue cornflower', plant);
defB('berry_bush', 'Berry bush', Object.assign({}, plant, { hard: .3 }));
defB('bush_empty', 'Picked bush', Object.assign({}, plant, { hard: .3, drop: 'berry_bush' }));
defB('deadbush', 'Dead bush', Object.assign({}, plant, { drop: 'stick' }));
// sea grass grows on lake and sea floors; it counts as water (so the water around it stays whole) and sways in the current
defB('seagrass', 'Sea grass', Object.assign({}, plant, { liquid: true, lvl: 0, hard: .05, drop: null }));
defB('cactus', 'Cactus', { hard: .8, tex: ['cactus_top', 'cactus_top', 'cactus_side'] });
defB('torch', 'Torch', Object.assign({}, plant, { shape: 'torch', light: 12 }));
defB('campfire', 'Campfire', { solid: false, opaque: false, shape: 'campfire', hard: 1, tool: 'axe', light: 14, tex: 'log_side' });
defB('mud', 'Mud', { hard: .7, tool: 'shovel' });
defB('basalt', 'Basalt', { hard: 5, tool: 'pick', tier: 1 });
defB('ash', 'Volcanic ash', { hard: .6, tool: 'shovel' });
defB('magma', 'Lava rock', { hard: 4, tool: 'pick', tier: 1 });
// lava: same flow rules as water but slower and shorter; only one cell in nine registers as a light, the rest glow in the shader
defB('lava', 'Lava', { solid: false, opaque: false, liquid: true, lava: true, shape: 'liquid', hard: Infinity, drop: null, lvl: 0, light: 10, lightSparse: true });
for (let i = 1; i <= 3; i++) defB('lflow' + i, 'Lava', { solid: false, opaque: false, liquid: true, lava: true, shape: 'liquid', hard: Infinity, drop: null, tex: 'lava', lvl: i, light: 10, lightSparse: true });
defB('obsidian', 'Volcanic glass', { hard: 10, tool: 'pick', tier: 2 });
defB('jungle_leaves', 'Jungle leaves', { opaque: false, cutout: true, hard: .35, drop: null });
defB('fern', 'Fern', Object.assign({}, plant, { drop: null }));
defB('reeds', 'Reeds', Object.assign({}, plant, { drop: 'reeds' }));
defB('vine', 'Vine', Object.assign({}, plant, { drop: null }));
defB('wildfire', 'Fire', Object.assign({}, plant, { hard: 0, light: 11, drop: null }));
defB('table', 'Table', { opaque: false, shape: 'boxes', hard: 1.5, tool: 'axe', tex: 'planks', boxes: [[0, .82, 0, 1, 1, 1], [.06, 0, .06, .2, .82, .2], [.8, 0, .06, .94, .82, .2], [.06, 0, .8, .2, .82, .94], [.8, 0, .8, .94, .82, .94]] });
defB('chair', 'Chair', { opaque: false, shape: 'boxes', hard: 1.2, tool: 'axe', tex: 'planks', boxes: [[.15, .42, .15, .85, .52, .85], [.15, .52, .74, .85, 1, .85], [.17, 0, .17, .29, .42, .29], [.71, 0, .17, .83, .42, .29], [.17, 0, .71, .29, .42, .83], [.71, 0, .71, .83, .42, .83]] });
defB('bookshelf', 'Bookshelf', { hard: 1.6, tool: 'axe', tex: ['planks', 'planks', 'bookshelf'] });
defB('barrel', 'Barrel', { hard: 2, tool: 'axe', tex: ['barrel_top', 'barrel_top', 'barrel_side'] });
defB('crate', 'Storage crate', { hard: 2, tool: 'axe', tex: ['crate', 'crate', 'crate'] });
defB('rug', 'Rug', { solid: false, opaque: false, shape: 'mat', hard: .3, tex: 'rug' });
defB('spikes', 'Spike trap', Object.assign({}, plant, { hard: 1.5, tool: 'pick', drop: 'spikes' }));
defB('palisade', 'Palisade', { opaque: false, shape: 'boxes', hard: 2.4, tool: 'axe', tex: ['palisade_top', 'palisade_top', 'log_side'], boxes: [[.12, 0, .12, .88, 1, .88]] });
defB('dart_turret', 'Dart turret', { hard: 3, tool: 'pick', tier: 1, tex: ['turret_top', 'cobble', 'turret_side'] });
defB('alarm_bell', 'Alarm bell', { solid: false, opaque: false, shape: 'lantern', hard: .8, tex: 'bell' });
defB('workbench', 'Workbench', { hard: 2, tool: 'axe', tex: ['bench_top', 'planks', 'bench_side'] });
defB('kiln', 'Forge', { hard: 4, tool: 'pick', tier: 1, light: 6, tex: ['kiln_top', 'cobble', 'kiln_side', 'kiln_side', 'kiln_front', 'kiln_side'] });
BLOCKS[B.kiln].faces = ['kiln_side', 'kiln_side', 'kiln_top', 'cobble', 'kiln_front', 'kiln_front'].map(tile);
defB('chest', 'Chest', { hard: 2, tool: 'axe' });
BLOCKS[B.chest].faces = ['chest_side', 'chest_side', 'chest_top', 'chest_top', 'chest_front', 'chest_front'].map(tile);
for (const k of ['door_cx', 'door_cz', 'door_ox', 'door_oz']) defB(k, 'Door', { opaque: false, shape: 'door', hard: 1.8, tool: 'axe', drop: 'door', tex: 'door', solid: k[5] === 'c' || true });
defB('roots', 'Rooted dirt', { hard: 1.2, tool: 'shovel', drop: 'dirt' });
defB('brazier', 'Brazier', { hard: Infinity, tex: ['brazier_top', 'cobble', 'brazier_side'], drop: null });
defB('brazier_lit', 'Lit brazier', { hard: Infinity, shape: 'brazier', light: 15, tex: ['brazier_lit', 'cobble', 'brazier_side'], drop: null });
defB('gate', 'Iron bars', { opaque: false, cutout: true, hard: Infinity, drop: null });
defB('lantern', 'Lantern', { solid: false, opaque: false, shape: 'lantern', hard: .8, light: 15 });
defB('micro', 'Carved block', { opaque: false, shape: 'micro', hard: .4, drop: null });
defB('charge', 'Blast charge', { solid: false, opaque: false, shape: 'charge', hard: 0.05 });
defB('pine_log', 'Pine log', { hard: 2.6, tool: 'axe', drop: 'log', tex: ['log_top', 'log_top', 'pine_side'] });
defB('stone_bricks', 'Stone bricks', { hard: 4.5, tool: 'pick', tier: 1 });
defB('mossy_bricks', 'Mossy stone bricks', { hard: 4.5, tool: 'pick', tier: 1 });
defB('cracked_bricks', 'Cracked stone bricks', { hard: 3.5, tool: 'pick', tier: 1 });
defB('chemist_bench', 'Chemist bench', { hard: 2, tool: 'axe', tex: ['chem_top', 'planks', 'chem_side'] });
defB('drying_rack', 'Meat drying rack', { opaque: false, cutout: true, hard: 1, tool: 'axe', tex: ['rack_top', 'rack_top', 'rack_side'] });
defB('bed', 'Bed', { opaque: false, shape: 'slab', hard: 1, tool: 'axe', tex: ['bed_top', 'planks', 'bed_side'] });
defB('bedroll', 'Bedroll', { opaque: false, shape: 'mat', hard: .4, tex: 'bedroll' });
for (const [k, n] of [['red', 'Red'], ['yellow', 'Yellow'], ['blue', 'Blue']]) defB('concrete_' + k, n + ' concrete', { hard: 6, tool: 'pick', tier: 1 });
// base building: foundations claim the ground (no hostile spawns nearby), walls and roofs make a shelter that keeps out cold and rain
defB('foundation', 'Stone foundation', { hard: 6, tool: 'pick', tier: 1, tex: ['fnd_top', 'fnd_top', 'fnd_side'] });
defB('log_wall', 'Log wall', { hard: 3, tool: 'axe', tex: ['log_top', 'log_top', 'log_wall'] });
defB('wood_roof', 'Shingle roof', { opaque: false, shape: 'slab', hard: 1.5, tool: 'axe', tex: ['shingles', 'planks', 'shingles'] });
defB('thatch_roof', 'Thatch roof', { opaque: false, shape: 'slab', hard: .7, tex: 'thatch' });
defB('tin_ore', 'Tin ore', { hard: 6, tool: 'pick', tier: 2 });
// rare glowing crystal veins deep underground, and the lamps made from their shards
defB('glow_ore', 'Emerald ore', { hard: 8, tool: 'pick', tier: 4, drop: 'glow_shard' });
defB('glow_lamp', 'Glow lamp', { hard: 1.5, tool: 'pick', light: 15 });
// the deep layer near the bottom of the world: dark, hard deepstone with the rarest ore
defB('deepstone', 'Deepstone', { hard: 7, tool: 'pick', tier: 1 });
defB('voidsteel_ore', 'Voidsteel ore', { hard: 12, tool: 'pick', tier: 4 });
// farming: till dirt or grass with a shovel, plant wheat seeds, keep the soil wet
defB('farmland', 'Farmland', { hard: .6, tool: 'shovel', drop: 'dirt', tex: ['farmland', 'dirt', 'dirt'] });
defB('farmland_wet', 'Watered farmland', { hard: .6, tool: 'shovel', drop: 'dirt', tex: ['farmland_wet', 'dirt', 'dirt'] });
for (let i = 0; i < 4; i++) defB('wheat_' + i, i === 3 ? 'Ripe wheat' : 'Wheat sprouts', Object.assign({}, plant, { drop: null, tex: 'wheat' + i }));

const isOpq = id => { const d = BLOCKS[id]; return d.opaque && d.shape === 'cube'; };
const isLiquid = id => BLOCKS[id].liquid;
// ores glow where they are open to the air: radius and light colour slot (0 is torch warm, 7 is lava)
// Crystal nodes: glowing clusters (not ore) found on open ground and in caves. [key, body, tip, root, glow, light colour slot, name, what it is for]
const CRYS = [['ember', '#ff7a2a', '#ffe2b8', '#7a1e08', '#ff6a1a', 7, 'Ember'], ['frost', '#8fdcff', '#f4fdff', '#2a6f9a', '#9fe8ff', 3, 'Frost'], ['verdant', '#4fe86a', '#e4ffe8', '#14692a', '#6dff8a', 8, 'Verdant'], ['storm', '#ffd93a', '#fffbe2', '#8a6a08', '#ffe066', 9, 'Storm'], ['void', '#9a5cff', '#f1e4ff', '#3a1478', '#b46cff', 6, 'Void']];
for (const c of CRYS) { defB('crystal_' + c[0], c[6] + ' crystal node', { solid: false, opaque: false, shape: 'crystal', hard: 2.4, tool: 'pick', tier: 1, light: 7, lightHue: c[5], drop: c[0] + '_crystal', tex: 'crys_' + c[0] });
  defB('lamp_' + c[0], c[6] + ' crystal lamp', { hard: 1.5, tool: 'pick', light: 14, lightHue: c[5] }); }
defB('amethyst_ore', 'Amethyst ore', { hard: 8, tool: 'pick', tier: 3, drop: 'amethyst' }); // always appended last: saved worlds keep block numbers
defB('gold_ore', 'Gold ore', { hard: 7, tool: 'pick', tier: 3 }); defB('silver_ore', 'Silver ore', { hard: 7, tool: 'pick', tier: 3 });
defB('stardust_ore', 'Stardust ore', { hard: 10, tool: 'pick', tier: 4, drop: 'stardust' }); defB('voidheart_ore', 'Voidheart ore', { hard: 14, tool: 'pick', tier: 5, drop: 'voidheart' });
defB('gold_block', 'Gold block', { hard: 6, tool: 'pick', tier: 2 }); defB('silver_block', 'Silver block', { hard: 6, tool: 'pick', tier: 2 }); defB('star_lamp', 'Star lamp', { hard: 1.5, tool: 'pick', light: 15 });
// cosmic pearls: rare glowing nodes by the sea. Dry ones sit on certain beaches; the _w twins sit under water (they count as water, like sea grass)
for (const [k, n, w] of [['pearl_node', 'Cosmic pearl', 0], ['pearl_cluster', 'Cosmic pearl cluster', 0], ['pearl_node_w', 'Cosmic pearl', 1], ['pearl_cluster_w', 'Cosmic pearl cluster', 1]])
  defB(k, n, Object.assign({ solid: false, opaque: false, shape: 'pearl', cluster: k.includes('cluster'), hard: 1.8, tool: 'pick', tier: 1, light: 6, lightHue: 6, drop: 'cosmic_pearl', tex: 'crys_pearl' }, w ? { liquid: true, lvl: 0 } : {}));
defB('pearl_lamp', 'Pearl lamp', { hard: 1.5, tool: 'pick', light: 15 });
defB('autumn_leaves', 'Autumn leaves', { opaque: false, cutout: true, hard: .35, drop: null }); defB('snow_leaves', 'Snowy needles', { opaque: false, cutout: true, hard: .35, drop: null });
defB('mushroom', 'Mushroom', Object.assign({}, plant)); defB('snow_cap', 'Snow', { solid: false, opaque: false, shape: 'mat', hard: .1, tex: 'snow', drop: 'snowball' });
defB('xmas_tree', 'Christmas tree', { opaque: false, shape: 'xmas', hard: 1.2, tool: 'axe', light: 10, lightHue: 9, tex: 'xmas_needle' });
// builder foliage and nature blocks: solid, so the chisel can carve and place them at every size down to 1 mm
for (const [k, n] of [['dense_leaves', 'Dense leaves'], ['pine_foliage', 'Pine foliage'], ['autumn_red', 'Red autumn leaves'], ['autumn_orange', 'Orange autumn leaves'], ['autumn_gold', 'Gold autumn leaves'], ['snowy_foliage', 'Snowy foliage']]) defB(k, n, { hard: .4 });
defB('moss_block', 'Moss block', { hard: .5, tool: 'shovel' }); defB('packed_snow', 'Packed snow', { hard: .6, tool: 'shovel' }); defB('bark_block', 'Bark block', { hard: 2.4, tool: 'axe', tex: 'log_side' });
// the cosmic well: glowing wood, leaves, moss and flora, and crystal you can carve and mine one tiny cube at a time
defB('cosmic_wood', 'Cosmic wood', { hard: 2.8, tool: 'axe', tex: 'cosmic_bark' }); defB('cosmic_leaves', 'Cosmic leaves', { opaque: false, cutout: true, hard: .35, drop: null });
defB('cosmic_moss', 'Cosmic moss', { hard: 1, tool: 'shovel', drop: 'dirt', tex: ['cosmic_moss', 'dirt', 'cosmic_moss_side'] }); defB('cosmic_vine', 'Glowvine', Object.assign({}, plant, { drop: null }));
defB('cosmic_bloom', 'Starbloom', Object.assign({}, plant, { light: 10, lightHue: 6 })); defB('cosmic_fern', 'Nebula fern', Object.assign({}, plant));
defB('astral_crystal', 'Astral crystal', { hard: 2.2, tool: 'pick', tier: 1, light: 9, lightHue: 5 }); defB('void_crystal', 'Void crystal', { hard: 2.2, tool: 'pick', tier: 1, light: 9, lightHue: 6 });
// a young oak from fallen leaves; it grows into a tree over half a day (faster while you're away)
defB('sapling', 'Oak sapling', Object.assign({}, plant, { hard: .1 }));
// water now spreads up to 7 blocks from its source, like the classic block games
for (let i = 5; i <= 7; i++) defB('flow' + i, 'Water', { solid: false, opaque: false, liquid: true, shape: 'liquid', hard: Infinity, drop: null, tex: 'water', lvl: i });
// a beeswax candle: a small warm light for tables, shelves and sills (the towns and the castle are full of them)
defB('candle', 'Candle', { solid: false, opaque: false, shape: 'candle', hard: .2, light: 9 });
// Halloween pumpkin patches (pumpkin.js): pumpkins, jack-o'-lanterns, hay bales, pumpkin vines, cobwebs, weathered fences and gravestones
defB('pumpkin', 'Pumpkin', { opaque: false, shape: 'boxes', hard: .9, tool: 'axe', tex: ['pumpkin_top', 'pumpkin_bot', 'pumpkin_side'], boxes: [[.07, 0, .07, .93, .8, .93]] });
defB('jack_o_lantern', "Jack-o'-lantern", { opaque: false, shape: 'boxes', hard: .9, tool: 'axe', light: 11, lightHue: 2, tex: ['pumpkin_top', 'pumpkin_bot', 'jack_face'], boxes: [[.07, 0, .07, .93, .8, .93]] });
defB('hay_bale', 'Hay bale', { hard: .8, tool: 'axe', tex: ['hay_top', 'hay_top', 'hay_side'] });
defB('pumpkin_vine', 'Pumpkin vine', Object.assign({}, plant, { drop: null }));
defB('cobweb', 'Cobweb', Object.assign({}, plant, { hard: .4, drop: 'fiber' }));
defB('old_fence', 'Old fence', { opaque: false, shape: 'boxes', hard: 1.4, tool: 'axe', tex: 'old_wood', boxes: [[.4, 0, .4, .6, 1.05, .6], [0, .58, .44, 1, .72, .56], [0, .2, .44, 1, .34, .56]] });
defB('old_fence_z', 'Old fence', { opaque: false, shape: 'boxes', hard: 1.4, tool: 'axe', drop: 'old_fence', tex: 'old_wood', boxes: [[.4, 0, .4, .6, 1.05, .6], [.44, .58, 0, .56, .72, 1], [.44, .2, 0, .56, .34, 1]] });
defB('gravestone', 'Gravestone', { opaque: false, shape: 'boxes', hard: 3, tool: 'pick', tier: 1, tex: 'grave_stone', boxes: [[.08, 0, .28, .92, .14, .72], [.18, .14, .38, .82, .82, .62], [.3, .82, .38, .7, .96, .62]] });
// leaves are drawn as clusters of micro-cubes up close, logs get raised bark ridges and root flares
for (const k of ['leaves', 'pine_leaves', 'jungle_leaves', 'autumn_leaves', 'snow_leaves', 'cosmic_leaves']) BLOCKS[B[k]].leafy = true; for (const k of ['log', 'pine_log', 'cosmic_wood']) BLOCKS[B[k]].bark = true;
// crystal spikes that grow out of the gem ores: [key, body, tip, root, glow]
const GEMS = [['emerald', '#2fd25a', '#d8ffe2', '#0a5a22', '#3cff6a'], ['amethyst', '#9a52ff', '#f0deff', '#3a1478', '#b46cff'], ['gold', '#f0b52a', '#fff4b0', '#7a4a08', '#ffcc3a'], ['silver', '#c8d2dc', '#ffffff', '#5a6470', '#dff2ff'], ['bronze', '#c8702c', '#ffc890', '#5a2a0a', '#ff8a3a'], ['coal', '#1a1b20', '#8a9ab8', '#050506', '#3a4a6a'], ['stardust', '#7a4cff', '#f4e8ff', '#1a0a4a', '#9a6cff'], ['voidheart', '#3a7cff', '#e8fbff', '#0a0a3a', '#5ae8ff'], ['pearl', '#6a5aff', '#ffffff', '#1a0a4a', '#8ae0ff']];
for (const [k, s, h] of [['coal_ore', 3.5, 1], ['copper_ore', 4.5, 2], ['tin_ore', 4.5, 3], ['iron_ore', 4.5, 4], ['glow_ore', 6, 8], ['amethyst_ore', 6, 6], ['gold_ore', 4.5, 9], ['silver_ore', 4.5, 3], ['stardust_ore', 7, 6], ['voidheart_ore', 8, 5], ['voidsteel_ore', 5, 6]]) BLOCKS[B[k]].oreLight = { s, h };
for (const k of ['lava', 'lflow1', 'lflow2', 'lflow3']) BLOCKS[B[k]].lightHue = 7;
const isDoor = id => id >= B.door_cx && id <= B.door_oz;

// ===== Items =====
const ITEMS = [], I = {};
function defI(key, name, o = {}) { const d = Object.assign({ key, name, stack: 64 }, o); d.id = ITEMS.length; ITEMS.push(d); I[key] = d.id; return d; }
// block items first, same ids as blocks
for (const b of BLOCKS) defI(b.key, b.name, { block: b.id });
ITEMS[B.air].hidden = true;
for (const k of ['water', 'flow1', 'flow2', 'flow3', 'flow4', 'flow5', 'flow6', 'flow7', 'log_x', 'log_z', 'bush_empty', 'door_cz', 'door_ox', 'door_oz', 'brazier_lit', 'micro', 'charge', 'bedrock', 'seagrass', 'lflow1', 'lflow2', 'lflow3']) ITEMS[B[k]].hidden = true;
ITEMS[B.door_cx].hidden = true;
const tl = (type, tier, power, dmg, dur, extra) => Object.assign({ stack: 1, tool: { type, tier, power, dmg, dur } }, extra || {});
defI('stick', 'Stick'); defI('flint', 'Flint'); defI('fiber', 'Plant fiber'); defI('snowball', 'Snowball'); defI('hide', 'Hide'); defI('bone', 'Bone');
defI('coal', 'Coal'); defI('copper_ingot', 'Copper ingot'); defI('iron_ingot', 'Iron ingot'); defI('moss_clump', 'Moss clump', { use: 'moss' });
defI('ember_core', 'Ember core'); for (const c of CRYS) defI(c[0] + '_crystal', c[6] + ' crystal', { crys: c[0] }); defI('cooling_tonic', 'Cooling tonic', { use: 'fx', fx: 'cool', stack: 16 }); defI('relic', 'Shrine relic', { stack: 1 });
defI('berries', 'Berries', { food: { hunger: 3, heal: 0 } });
defI('raw_meat', 'Raw meat', { food: { hunger: 3, heal: 0 } });
defI('cooked_meat', 'Roast meat', { food: { hunger: 8, heal: 3 } });
defI('bandage', 'Fiber bandage', { use: 'heal', heal: 6 });
defI('door', 'Wooden door', { door: true });
defI('blast_charge', 'Blast charge', { block: B.charge });
defI('club', 'Wooden club', tl('club', 0, 1, 4, 80));
defI('flint_axe', 'Flint axe', tl('axe', 1, 2.4, 3, 70));
defI('flint_pick', 'Flint pick', tl('pick', 1, 2.5, 2, 70));
defI('stone_pick', 'Stone pick', tl('pick', 2, 3.6, 3, 150));
defI('stone_axe', 'Stone axe', tl('axe', 2, 3.6, 4, 150));
defI('stone_shovel', 'Stone shovel', tl('shovel', 2, 3.6, 2, 150));
defI('stone_spear', 'Stone spear', tl('spear', 0, 1, 6, 130, { reach: 4.8 }));
defI('copper_pick', 'Copper pick', tl('pick', 3, 5, 4, 260));
defI('copper_axe', 'Copper axe', tl('axe', 3, 5, 5, 260));
defI('copper_sword', 'Copper sword', tl('sword', 0, 1, 7, 240));
defI('iron_pick', 'Iron pick', tl('pick', 4, 7, 5, 520));
defI('iron_axe', 'Iron axe', tl('axe', 4, 7, 6, 520));
defI('iron_sword', 'Iron sword', tl('sword', 0, 1, 9, 500));
defI('iron_shovel', 'Iron shovel', tl('shovel', 4, 7, 3, 520));
defI('iron_spear', 'Iron spear', tl('spear', 0, 1, 10, 480, { reach: 5 }));
// bronze sits between copper and iron: copper and tin mixed at the bench, cast at the forge
defI('tin_ingot', 'Tin ingot'); defI('bronze_mix', 'Bronze blend'); defI('bronze_ingot', 'Bronze ingot');
defI('bronze_pick', 'Bronze pick', tl('pick', 3, 6, 4, 380));
defI('bronze_axe', 'Bronze axe', tl('axe', 3, 6, 6, 380));
defI('bronze_shovel', 'Bronze shovel', tl('shovel', 3, 6, 3, 380));
defI('bronze_sword', 'Bronze sword', tl('sword', 0, 1, 8, 360));
defI('bronze_spear', 'Bronze spear', tl('spear', 0, 1, 8, 340, { reach: 5 }));
// gathering tools in three tiers (flint, bronze, iron); a higher tier reaches wider and lasts longer
for (const [m, tr, pw, du, nm] of [['flint', 1, 2.5, 70, 'Flint'], ['bronze', 3, 6, 380, 'Bronze'], ['iron', 4, 7, 520, 'Iron']]) {
  defI(m + '_scythe', nm + ' scythe', tl('scythe', tr, pw, 3, du));
  defI(m + '_sickle', nm + ' sickle', tl('sickle', tr, pw, 2, du));
  defI(m + '_hammer', nm + ' hammer', tl('hammer', tr, pw, 4, du));
  defI(m + '_hoe', nm + ' hoe', tl('hoe', tr, pw, 2, du));
  defI(m + '_knife', nm + ' knife', tl('knife', tr, pw, 4, du));
}
defI('bronze_shears', 'Bronze shears', tl('shears', 3, 6, 1, 380)); defI('iron_shears', 'Iron shears', tl('shears', 4, 7, 1, 520));
defI('wood_rod', 'Fishing rod', tl('rod', 1, 1, 1, 90)); defI('bronze_rod', 'Bronze fishing rod', tl('rod', 3, 1, 1, 300));
// fish change with the biome, the season and the time of day; all of them cook into a fillet
defI('glow_shard', 'Emerald'); defI('amethyst', 'Amethyst'); defI('gold_ingot', 'Gold ingot'); defI('silver_ingot', 'Silver ingot'); defI('stardust', 'Stardust'); defI('voidheart', 'Voidheart'); defI('cosmic_compass', 'Cosmic compass', { use: 'cosmic', stack: 1 }); defI('cosmic_pearl', 'Cosmic pearl'); defI('voidheart_pick', 'Voidheart pick', tl('pick', 5, 15, 8, 1800)); defI('voidheart_sword', 'Voidheart sword', tl('sword', 0, 1, 19, 1600)); defI('voidsteel_ingot', 'Voidsteel ingot');
defI('voidsteel_pick', 'Voidsteel pick', tl('pick', 5, 10, 6, 900)); defI('voidsteel_axe', 'Voidsteel axe', tl('axe', 5, 10, 8, 900));
defI('voidsteel_shovel', 'Voidsteel shovel', tl('shovel', 5, 10, 4, 900)); defI('voidsteel_sword', 'Voidsteel sword', tl('sword', 0, 1, 13, 850));
for (const [k, n, h] of [['perch', 'Perch', 2], ['trout', 'Trout', 2], ['sea_bass', 'Sea bass', 3], ['catfish', 'Catfish', 3], ['salmon', 'Salmon', 3], ['golden_koi', 'Golden koi', 4]]) defI(k, n, { food: { hunger: h, heal: k === 'golden_koi' ? 6 : 0 } });
defI('cooked_fish', 'Cooked fish', { food: { hunger: 7, heal: 2 } });
defI('wheat_seeds', 'Wheat seeds'); defI('wheat', 'Wheat'); defI('dough', 'Dough');
defI('bread', 'Bread', { food: { hunger: 7, heal: 1 } });
defI('chisel', 'Chisel', tl('chisel', 0, 1, 1, 400));
defI('fine_chisel', 'Fine chisel', tl('chisel', 1, 1, 1, 700, { fine: true }));
defI('precision_chisel', 'Precision chisel', tl('chisel', 2, 1, 1, 900, { precise: true }));
// armor: four pieces per material (head, chest, legs, feet); the older *_armor item is the chest piece
// Gear works like survival games with weight classes: each piece has an armor value, weight, cold and heat resistance, durability and a small bonus.
// [class, armor for a full set, durability, cold per piece, heat per piece, weight for a full set, bonus kind, bonus per piece]
const ARMOR_MAT = { fiber: ['Light', 30, 90, 0, 3, 4, 'cool', 6], hide: ['Light', 70, 150, 4, -1, 7, 'stam', 4], copper: ['Medium', 150, 260, 1, -1, 16, 'dmg', 2], iron: ['Heavy', 240, 440, 1, -2, 28, 'dmg', 3] };
const ARMOR_SLOTS = [['head', .15], ['chest', .33], ['legs', .24], ['feet', .14], ['hands', .14]];
const armI = (m, si) => { const a = ARMOR_MAT[m], f = ARMOR_SLOTS[si][1]; return { stack: 1, armor: Math.round(a[1] * f), adur: a[2], slot: si, mat: m, wclass: a[0], cold: a[3], heat: a[4], weight: Math.round(a[5] * f * 10) / 10, bonus: a[6], bonusN: a[7] }; };
defI('hide_armor', 'Hide tunic', armI('hide', 1));
defI('copper_armor', 'Copper chestplate', armI('copper', 1));
defI('iron_armor', 'Iron chestplate', armI('iron', 1));
for (const [k, n] of [['raise', 'Raise'], ['dig', 'Lower'], ['smooth', 'Smooth'], ['flatten', 'Flatten'], ['paint', 'Paint'], ['moss', 'Moss'], ['cracks', 'Cracks'], ['chip', 'Chip']]) defI('brush_' + k, n + ' brush', { stack: 1, brush: k, creative: true });
defI('kelp', 'Sea grass');
defI('jerky', 'Jerky', { food: { hunger: 6, heal: 1 } });
defI('vial', 'Glass vial'); defI('bucket', 'Iron bucket', { stack: 16 }); defI('lava_bucket', 'Lava bucket', { stack: 1 }); defI('water_bucket', 'Water bucket', { stack: 1 });
defI('healing_salve', 'Healing salve', { use: 'heal', heal: 10, stack: 16 });
defI('stamina_tonic', 'Stamina tonic', { use: 'fx', fx: 'stam', stack: 16 });
defI('warming_draught', 'Warming draught', { use: 'fx', fx: 'warm', stack: 16 });
defI('night_tonic', 'Night-sight tonic', { use: 'fx', fx: 'night', stack: 16 });
for (const c of ['red', 'yellow', 'blue']) defI(c + '_dye', c[0].toUpperCase() + c.slice(1) + ' dye');
for (const [m, M] of [['hide', 'Hide'], ['copper', 'Copper'], ['iron', 'Iron']]) {
  defI(m + '_head', M + (m === 'hide' ? ' cap' : ' helmet'), armI(m, 0)); defI(m + '_legs', M + ' leggings', armI(m, 2)); defI(m + '_feet', M + ' boots', armI(m, 3));
}
defI('water_vial', 'Water vial', { use: 'drink', drink: 7, stack: 16 });
defI('hide_hands', 'Hide gloves', armI('hide', 4)); defI('copper_hands', 'Copper gauntlets', armI('copper', 4)); defI('iron_hands', 'Iron gauntlets', armI('iron', 4));
defI('fiber_head', 'Straw hat', armI('fiber', 0)); defI('fiber_armor', 'Woven shirt', armI('fiber', 1)); defI('fiber_legs', 'Woven trousers', armI('fiber', 2)); defI('fiber_feet', 'Sandals', armI('fiber', 3)); defI('fiber_hands', 'Woven wraps', armI('fiber', 4));
const ARMOR_KEYS = it => it.mat ? [it.mat + '_head', it.mat + '_armor', it.mat + '_legs', it.mat + '_feet', it.mat + '_hands'] : [];
const maxDur = it => it.tool ? it.tool.dur : it.armor ? it.adur || 120 : 0;
// item keys added in this release; older saves did not have them (used to map old item ids)
const NEW_KEYS = new Set([...CRYS.flatMap(c => ['crystal_' + c[0], 'lamp_' + c[0], c[0] + '_crystal']), 'cooling_tonic', 'amethyst', 'amethyst_ore', 'gold_ore', 'silver_ore', 'stardust_ore', 'voidheart_ore', 'voidheart', 'pearl_node', 'pearl_cluster', 'pearl_node_w', 'pearl_cluster_w', 'pearl_lamp', 'cosmic_pearl', 'autumn_leaves', 'snow_leaves', 'mushroom', 'snow_cap', 'xmas_tree', 'cosmic_wood', 'cosmic_leaves', 'cosmic_moss', 'cosmic_vine', 'cosmic_bloom', 'cosmic_fern', 'astral_crystal', 'void_crystal', 'cosmic_compass', 'dense_leaves', 'pine_foliage', 'autumn_red', 'autumn_orange', 'autumn_gold', 'snowy_foliage', 'moss_block', 'packed_snow', 'bark_block', 'snowball', 'voidheart_pick', 'voidheart_sword', 'gold_block', 'silver_block', 'star_lamp', 'gold_ingot', 'silver_ingot', 'stardust', 'bucket', 'lava_bucket', 'water_bucket', 'lava', 'lflow1', 'lflow2', 'lflow3', 'obsidian', 'table', 'chair', 'bookshelf', 'barrel', 'crate', 'rug', 'spikes', 'palisade', 'dart_turret', 'alarm_bell', 'mud', 'basalt', 'ash', 'magma', 'jungle_leaves', 'fern', 'reeds', 'vine', 'wildfire', 'deepstone', 'voidsteel_ore', 'voidsteel_ingot', 'voidsteel_pick', 'voidsteel_axe', 'voidsteel_shovel', 'voidsteel_sword', 'glow_ore', 'glow_lamp', 'glow_shard', 'flint_scythe', 'flint_sickle', 'flint_hammer', 'flint_hoe', 'flint_knife', 'bronze_scythe', 'bronze_sickle', 'bronze_hammer', 'bronze_hoe', 'bronze_knife', 'iron_scythe', 'iron_sickle', 'iron_hammer', 'iron_hoe', 'iron_knife', 'bronze_shears', 'iron_shears', 'wood_rod', 'bronze_rod', 'perch', 'trout', 'sea_bass', 'catfish', 'salmon', 'golden_koi', 'cooked_fish', 'tin_ore', 'farmland', 'farmland_wet', 'wheat_0', 'wheat_1', 'wheat_2', 'wheat_3', 'iron_shovel', 'iron_spear', 'tin_ingot', 'bronze_mix', 'bronze_ingot', 'bronze_pick', 'bronze_axe', 'bronze_shovel', 'bronze_sword', 'bronze_spear', 'wheat_seeds', 'wheat', 'dough', 'bread', 'foundation', 'log_wall', 'wood_roof', 'thatch_roof', 'chemist_bench', 'drying_rack', 'bed', 'bedroll', 'concrete_red', 'concrete_yellow', 'concrete_blue', 'kelp', 'jerky', 'vial', 'healing_salve', 'stamina_tonic', 'warming_draught', 'night_tonic', 'red_dye', 'yellow_dye', 'blue_dye',
  'hide_head', 'hide_legs', 'hide_feet', 'copper_head', 'copper_legs', 'copper_feet', 'iron_head', 'iron_legs', 'iron_feet', 'water_vial', 'hide_hands', 'copper_hands', 'iron_hands', 'fiber_head', 'fiber_armor', 'fiber_legs', 'fiber_feet', 'fiber_hands']);

// recipes go in a shapeless grid: each filled slot gives one item per craft, so a recipe needs as many slots as items.
// hand = 2x2 grid (4 items at most), bench = workbench 3x3 (also makes hand recipes), chem = chemist bench 3x3
const RECIPES = [
  ['planks', 4, [['log', 1]], 'hand'], ['stick', 4, [['planks', 2]], 'hand'], ['workbench', 1, [['planks', 4]], 'hand'],
  ['club', 1, [['log', 1], ['stick', 1]], 'hand'], ['flint_axe', 1, [['flint', 1], ['stick', 1], ['fiber', 2]], 'hand'],
  ['torch', 1, [['stick', 1], ['fiber', 2]], 'hand'], ['torch', 4, [['stick', 1], ['coal', 1]], 'hand'],
  ['campfire', 1, [['log', 2], ['stick', 1], ['flint', 1]], 'hand'], ['bandage', 1, [['fiber', 4]], 'hand'], ['chisel', 1, [['flint', 1], ['stick', 1]], 'hand'],
  ['thatch', 2, [['fiber', 3]], 'hand'], ['cobble', 1, [['stone', 1]], 'hand'], ['stone_bricks', 4, [['stone', 4]], 'hand'], ['mossy_bricks', 1, [['stone_bricks', 1], ['moss_clump', 1]], 'hand'],
  ['sandstone', 1, [['sand', 4]], 'hand'], ['bedroll', 1, [['hide', 2], ['fiber', 2]], 'hand'],
  ['flint_pick', 1, [['flint', 2], ['stick', 1], ['fiber', 2]], 'bench'], ['fine_chisel', 1, [['iron_ingot', 1], ['stick', 1]], 'bench'], ['precision_chisel', 1, [['iron_ingot', 2], ['copper_ingot', 1]], 'bench'],
  ['stone_pick', 1, [['cobble', 3], ['stick', 2]], 'bench'], ['stone_axe', 1, [['cobble', 2], ['stick', 2]], 'bench'], ['stone_shovel', 1, [['cobble', 1], ['stick', 2]], 'bench'],
  ['stone_spear', 1, [['flint', 1], ['stick', 3], ['fiber', 2]], 'bench'],
  ['bronze_mix', 4, [['copper_ingot', 3], ['tin_ingot', 1]], 'bench'], ['bronze_pick', 1, [['bronze_ingot', 3], ['stick', 2]], 'bench'], ['bronze_axe', 1, [['bronze_ingot', 2], ['stick', 2]], 'bench'],
  ['bronze_shovel', 1, [['bronze_ingot', 1], ['stick', 2]], 'bench'], ['bronze_sword', 1, [['bronze_ingot', 2], ['stick', 1]], 'bench'], ['bronze_spear', 1, [['bronze_ingot', 1], ['stick', 3]], 'bench'],
  ['iron_shovel', 1, [['iron_ingot', 1], ['stick', 2]], 'bench'], ['iron_spear', 1, [['iron_ingot', 1], ['stick', 3]], 'bench'], ['dough', 1, [['wheat', 3]], 'hand'],
  ['flint_scythe', 1, [['flint', 3], ['stick', 3]], 'bench'], ['flint_sickle', 1, [['flint', 2], ['stick', 1], ['fiber', 1]], 'hand'], ['flint_hammer', 1, [['flint', 3], ['stick', 1]], 'hand'], ['flint_hoe', 1, [['flint', 2], ['stick', 3]], 'bench'], ['flint_knife', 1, [['flint', 1], ['stick', 1], ['fiber', 1]], 'hand'], ['bronze_scythe', 1, [['bronze_ingot', 3], ['stick', 3]], 'bench'], ['bronze_sickle', 1, [['bronze_ingot', 2], ['stick', 1], ['fiber', 1]], 'bench'], ['bronze_hammer', 1, [['bronze_ingot', 3], ['stick', 1]], 'bench'], ['bronze_hoe', 1, [['bronze_ingot', 2], ['stick', 3]], 'bench'], ['bronze_knife', 1, [['bronze_ingot', 1], ['stick', 1], ['fiber', 1]], 'bench'], ['iron_scythe', 1, [['iron_ingot', 3], ['stick', 3]], 'bench'], ['iron_sickle', 1, [['iron_ingot', 2], ['stick', 1], ['fiber', 1]], 'bench'], ['iron_hammer', 1, [['iron_ingot', 3], ['stick', 1]], 'bench'], ['iron_hoe', 1, [['iron_ingot', 2], ['stick', 3]], 'bench'], ['iron_knife', 1, [['iron_ingot', 1], ['stick', 1], ['fiber', 1]], 'bench'], ['bronze_shears', 1, [['bronze_ingot', 2]], 'bench'], ['iron_shears', 1, [['iron_ingot', 2]], 'bench'], ['wood_rod', 1, [['stick', 3], ['fiber', 2]], 'bench'], ['bronze_rod', 1, [['bronze_ingot', 1], ['stick', 3], ['fiber', 2]], 'bench'],
  ['chest', 1, [['planks', 8]], 'bench'], ['door', 1, [['planks', 6]], 'bench'], ['plank_slab', 6, [['planks', 3]], 'bench'],
  ['kiln', 1, [['cobble', 7], ['clay', 2]], 'bench'], ['chemist_bench', 1, [['planks', 4], ['cobble', 3], ['glass', 1]], 'bench'],
  ['drying_rack', 1, [['stick', 4], ['fiber', 3]], 'bench'], ['bed', 1, [['planks', 3], ['hide', 3], ['fiber', 3]], 'bench'],
  ['fiber_head', 1, [['fiber', 3], ['stick', 1]], 'bench'], ['fiber_armor', 1, [['fiber', 7]], 'bench'], ['fiber_legs', 1, [['fiber', 5]], 'bench'], ['fiber_feet', 1, [['fiber', 2], ['hide', 1]], 'bench'], ['fiber_hands', 1, [['fiber', 2]], 'bench'],
  ['hide_hands', 1, [['hide', 2]], 'bench'], ['copper_hands', 1, [['copper_ingot', 2], ['fiber', 1]], 'bench'], ['iron_hands', 1, [['iron_ingot', 2], ['fiber', 1]], 'bench'],
  ['hide_head', 1, [['hide', 3]], 'bench'], ['hide_armor', 1, [['hide', 5], ['fiber', 2]], 'bench'], ['hide_legs', 1, [['hide', 4], ['fiber', 2]], 'bench'], ['hide_feet', 1, [['hide', 2], ['fiber', 1]], 'bench'],
  ['copper_pick', 1, [['copper_ingot', 3], ['stick', 2]], 'bench'], ['copper_axe', 1, [['copper_ingot', 2], ['stick', 2]], 'bench'], ['copper_sword', 1, [['copper_ingot', 2], ['stick', 1]], 'bench'],
  ['copper_head', 1, [['copper_ingot', 3], ['hide', 1]], 'bench'], ['copper_armor', 1, [['copper_ingot', 6], ['hide', 2]], 'bench'], ['copper_legs', 1, [['copper_ingot', 5], ['hide', 1]], 'bench'], ['copper_feet', 1, [['copper_ingot', 2], ['hide', 1]], 'bench'],
  ['iron_pick', 1, [['iron_ingot', 3], ['stick', 2]], 'bench'], ['iron_axe', 1, [['iron_ingot', 2], ['stick', 2]], 'bench'], ['iron_sword', 1, [['iron_ingot', 2], ['stick', 1]], 'bench'],
  ['iron_head', 1, [['iron_ingot', 3], ['hide', 1]], 'bench'], ['iron_armor', 1, [['iron_ingot', 6], ['hide', 2]], 'bench'], ['iron_legs', 1, [['iron_ingot', 5], ['hide', 1]], 'bench'], ['iron_feet', 1, [['iron_ingot', 2], ['hide', 1]], 'bench'],
  ['metal_block', 1, [['iron_ingot', 4]], 'bench'], ['lantern', 1, [['iron_ingot', 1], ['torch', 1]], 'bench'], ['candle', 3, [['torch', 1], ['fiber', 1]], 'bench'], ['glow_lamp', 2, [['glow_shard', 2], ['glass', 2]], 'bench'], ['table', 1, [['planks', 4], ['stick', 2]], 'bench'], ['chair', 2, [['planks', 3], ['stick', 2]], 'bench'], ['bookshelf', 1, [['planks', 4], ['fiber', 3]], 'bench'], ['barrel', 1, [['planks', 5], ['copper_ingot', 1]], 'bench'], ['crate', 1, [['planks', 6], ['iron_ingot', 1]], 'bench'], ['rug', 2, [['hide', 2], ['flower_red', 1]], 'bench'],
  ['spikes', 3, [['flint', 3], ['stick', 2]], 'bench'], ['palisade', 4, [['log', 2], ['flint', 1]], 'bench'], ['dart_turret', 1, [['cobble', 4], ['bronze_ingot', 1], ['flint', 2]], 'bench'], ['alarm_bell', 1, [['copper_ingot', 2], ['tin_ingot', 1], ['stick', 1]], 'bench'], ['voidsteel_pick', 1, [['voidsteel_ingot', 3], ['stick', 2]], 'bench'], ['voidsteel_axe', 1, [['voidsteel_ingot', 2], ['stick', 2]], 'bench'], ['voidsteel_sword', 1, [['voidsteel_ingot', 2], ['stick', 1]], 'bench'], ['voidsteel_shovel', 1, [['voidsteel_ingot', 1], ['stick', 2]], 'bench'], ['lantern', 2, [['ember_core', 1], ['copper_ingot', 1]], 'bench'],
  ['blast_charge', 2, [['coal', 2], ['flint', 1], ['clay', 1], ['fiber', 1]], 'bench'], ['concrete', 4, [['gravel', 2], ['sand', 2], ['clay', 1]], 'bench'],
  ['foundation', 2, [['cobble', 4]], 'bench'], ['log_wall', 2, [['log', 3]], 'bench'], ['wood_roof', 4, [['planks', 2], ['stick', 2]], 'bench'], ['thatch_roof', 4, [['thatch', 2]], 'hand'],
  ['concrete_red', 8, [['concrete', 8], ['red_dye', 1]], 'bench'], ['concrete_yellow', 8, [['concrete', 8], ['yellow_dye', 1]], 'bench'], ['concrete_blue', 8, [['concrete', 8], ['blue_dye', 1]], 'bench'],
  ['vial', 3, [['glass', 1]], 'chem'], ['healing_salve', 1, [['vial', 1], ['flower_red', 1], ['kelp', 1], ['fiber', 1]], 'chem'], ['bandage', 3, [['fiber', 2], ['flower_yellow', 1]], 'chem'],
  ['stamina_tonic', 1, [['vial', 1], ['flower_yellow', 2], ['berries', 1]], 'chem'], ['warming_draught', 1, [['vial', 1], ['cactus', 1], ['flower_red', 1], ['coal', 1]], 'chem'],
  ['night_tonic', 1, [['vial', 1], ['flower_blue', 2], ['kelp', 1]], 'chem'],
  ['warming_draught', 2, [['ember_crystal', 1], ['water_vial', 1]], 'chem'], ['cooling_tonic', 2, [['frost_crystal', 1], ['water_vial', 1]], 'chem'], ['healing_salve', 2, [['verdant_crystal', 1], ['water_vial', 1]], 'chem'],
  ['stamina_tonic', 2, [['storm_crystal', 1], ['water_vial', 1]], 'chem'], ['night_tonic', 2, [['void_crystal', 1], ['water_vial', 1]], 'chem'],
  ['bucket', 1, [['iron_ingot', 3]], 'bench'],
  ...CRYS.map(c => ['lamp_' + c[0], 2, [[c[0] + '_crystal', 1], ['glass', 2]], 'bench']), ['lamp_void', 2, [['amethyst', 2], ['glass', 2]], 'bench'], ['gold_block', 1, [['gold_ingot', 4]], 'bench'], ['dense_leaves', 4, [['fiber', 4]], 'hand'], ['pine_foliage', 2, [['dense_leaves', 2], ['stick', 1]], 'hand'], ['autumn_red', 2, [['dense_leaves', 2], ['red_dye', 1]], 'hand'], ['autumn_gold', 2, [['dense_leaves', 2], ['yellow_dye', 1]], 'hand'], ['autumn_orange', 2, [['dense_leaves', 2], ['red_dye', 1], ['yellow_dye', 1]], 'hand'], ['snowy_foliage', 2, [['pine_foliage', 2], ['snowball', 1]], 'hand'], ['packed_snow', 1, [['snowball', 4]], 'hand'], ['moss_block', 1, [['moss_clump', 4]], 'hand'], ['bark_block', 4, [['log', 1]], 'hand'], ['cosmic_compass', 1, [['gold_ingot', 2], ['stardust', 1], ['glass', 1], ['amethyst', 1]], 'bench'], ...CRYS.map(c => ['xmas_tree', 1, [['log', 2], ['pine_leaves', 4], ['gold_ingot', 1], [c[0] + '_crystal', 2]], 'bench']), ['silver_block', 1, [['silver_ingot', 4]], 'bench'], ['star_lamp', 4, [['stardust', 1], ['glass', 4]], 'bench'], ['pearl_lamp', 2, [['cosmic_pearl', 1], ['silver_ingot', 2], ['glass', 1]], 'bench'], ['voidheart_pick', 1, [['voidheart', 2], ['voidsteel_ingot', 3], ['stick', 2]], 'bench'], ['voidheart_sword', 1, [['voidheart', 2], ['voidsteel_ingot', 2], ['stick', 1]], 'bench'],
  ['red_dye', 2, [['flower_red', 1]], 'chem'], ['yellow_dye', 2, [['flower_yellow', 1]], 'chem'], ['blue_dye', 2, [['flower_blue', 1]], 'chem'],
  ...SGLASS.map(([c, , , d]) => ['stained_glass_' + c, 4, [['glass', 4], ...d], 'bench']),
].map(([o, n, ins, st]) => ({ out: I[o], n, ins: ins.map(([k, c]) => [I[k], c]), st }));
const STATIONS = { hand: 'Hands', bench: 'Workbench', chem: 'Chemist bench', kiln: 'Forge', fire: 'Campfire', rack: 'Drying rack' };
// forge: input -> [output, count, seconds]; fuel: items smelted per piece of fuel
const SMELT_T = 8, SMELT = {}, FUEL = {}, COOK = {}, DRY = {};
for (const [a, o, n, t] of [['log', 'coal', 1, 8], ['copper_ore', 'copper_ingot', 1, 10], ['iron_ore', 'iron_ingot', 1, 12], ['tin_ore', 'tin_ingot', 1, 10], ['gold_ore', 'gold_ingot', 1, 12], ['silver_ore', 'silver_ingot', 1, 12], ['voidsteel_ore', 'voidsteel_ingot', 1, 16], ['bronze_mix', 'bronze_ingot', 1, 12], ['dough', 'bread', 1, 6], ['perch', 'cooked_fish', 1, 5], ['trout', 'cooked_fish', 1, 5], ['sea_bass', 'cooked_fish', 1, 5], ['catfish', 'cooked_fish', 1, 5], ['salmon', 'cooked_fish', 1, 5], ['sand', 'glass', 1, 8], ['clay', 'brick', 1, 8], ['cobble', 'stone', 1, 8], ['raw_meat', 'cooked_meat', 1, 6], ['kelp', 'fiber', 1, 4]]) SMELT[I[a]] = [I[o], n, t];
for (const [a, f] of [['coal', 8], ['log', 2], ['planks', 1.5], ['plank_slab', .75], ['stick', .5], ['fiber', .25], ['thatch', .5], ['ember_core', 32], ['ember_crystal', 24], ['chest', 1.5], ['workbench', 1.5]]) FUEL[I[a]] = f;
// campfire cooks one item per slot; it also slowly chars logs into coal. The drying rack turns raw meat into jerky.
for (const [a, o, t] of [['raw_meat', 'cooked_meat', 15], ['dough', 'bread', 18], ['perch', 'cooked_fish', 12], ['trout', 'cooked_fish', 12], ['sea_bass', 'cooked_fish', 12], ['catfish', 'cooked_fish', 12], ['salmon', 'cooked_fish', 12], ['golden_koi', 'cooked_fish', 12], ['log', 'coal', 60], ['kelp', 'fiber', 20]]) COOK[I[a]] = [I[o], t];
DRY[I.raw_meat] = [I.jerky, 90];
// creative tabs
const CAT_TABS = ['Building', 'Nature', 'Stations', 'Tools', 'Food', 'Materials'];
function itemCat(it) {
  const k = it.key;
  if (it.tool || it.armor || it.brush) return 'Tools';
  if (it.food || it.use) return 'Food';
  if (['workbench', 'kiln', 'chemist_bench', 'drying_rack', 'campfire', 'chest', 'bed', 'bedroll', 'torch', 'lantern', 'door', 'blast_charge'].includes(k)) return 'Stations';
  if (it.block !== undefined) return BLOCKS[it.block].natural || BLOCKS[it.block].shape === 'cross' || ['leaves', 'pine_leaves', 'jungle_leaves', 'autumn_leaves', 'snow_leaves', 'water'].includes(k) ? 'Nature' : 'Building';
  return 'Materials';
}

// ===== Procedural pixel art =====
const TS = 32, ATW = 16; // tile px, atlas tiles per row
const atlas = document.createElement('canvas'); atlas.width = atlas.height = TS * ATW;
const actx = atlas.getContext('2d');
const tileAvg = [], tileCov = [], tileGrid = [];
function hexRGB(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
const glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = TS * ATW; { const g = glowCv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, glowCv.width, glowCv.height); }
// what a tile gives off in the dark: fn(x, y) on the 16 grid returns [r, g, b] or null
function glowTile(name, fn, hi) { const i = tile(name), g = glowCv.getContext('2d'), img = g.createImageData(TS, TS);
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const c = hi ? fn(x, y) : fn(x >> 1, y >> 1), o = (y * TS + x) * 4; if (c) { img.data[o] = Math.min(255, c[0]); img.data[o + 1] = Math.min(255, c[1]); img.data[o + 2] = Math.min(255, c[2]); } img.data[o + 3] = 255; }
  g.putImageData(img, (i % ATW) * TS, Math.floor(i / ATW) * TS); }
function drawTile(name, fn, hi) {
  const i = tile(name), img = actx.createImageData(TS, TS), r = mulberry32(i * 977 + 13);
  let ar = 0, ag = 0, ab = 0, an = 0;
  for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
    const c = hi ? fn(x, y, r) : fn(x >> 1, y >> 1, r); const o = (y * TS + x) * 4;
    img.data[o] = clamp(c[0], 0, 255); img.data[o + 1] = clamp(c[1], 0, 255); img.data[o + 2] = clamp(c[2], 0, 255); img.data[o + 3] = c[3] === undefined ? 255 : c[3];
    if (img.data[o + 3] > 100) { ar += c[0]; ag += c[1]; ab += c[2]; an++; }
  }
  // the grass block's dirt is the dirt block's own pixels: below the turf in each column, copy the dirt tile that was just drawn
  if (name === 'dirt') drawTile.dirt = img.data.slice();
  else if (name === 'grass_side' && drawTile.dirt && drawTile.dirt.length === img.data.length) { const D = drawTile.dirt, d = img.data;
    for (let x = 0; x < TS; x++) { let last = -1; for (let y = 0; y < (TS * .75 | 0); y++) { const o = (y * TS + x) * 4; if (d[o + 1] > d[o] + 6 && d[o + 1] > d[o + 2] + 6) last = y; }
      for (let y = last + 1; y < TS; y++) { const o = (y * TS + x) * 4; d[o] = D[o]; d[o + 1] = D[o + 1]; d[o + 2] = D[o + 2]; d[o + 3] = D[o + 3]; } } }
  actx.putImageData(img, (i % ATW) * TS, Math.floor(i / ATW) * TS);
  tileAvg[i] = an ? [ar / an, ag / an, ab / an] : [128, 128, 128]; tileCov[i] = an / (TS * TS);
  // 4x4 colour grid of the tile, used when a broken block dissolves into mini voxels
  const g = []; for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) { let r0 = 0, g0 = 0, b0 = 0, n0 = 0;
    for (let y = gy * 8; y < gy * 8 + 8; y++) for (let x = gx * 8; x < gx * 8 + 8; x++) { const o = (y * TS + x) * 4; if (img.data[o + 3] > 100) { r0 += img.data[o]; g0 += img.data[o + 1]; b0 += img.data[o + 2]; n0++; } }
    g.push(n0 ? [r0 / n0, g0 / n0, b0 / n0, n0 / 64] : [0, 0, 0, 0]); }
  tileGrid[i] = g;
}
const vn = (() => { const nz = makeNoise(4242); return (x, y, s) => nz.n2(x / s, y / s); })();
const sh = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const jit = (c, r, a) => sh(c, 1 + (r() - .5) * a);
function voronoi(seedN, n, x, y) { const rr = mulberry32(seedN); let best = 9, second = 9, id = 0; for (let i = 0; i < n; i++) { const px = rr() * 16, py = rr() * 16; for (const ox of [-16, 0, 16]) for (const oy of [-16, 0, 16]) { const d = Math.hypot(x - px - ox, y - py - oy); if (d < best) { second = best; best = d; id = i; } else if (d < second) second = d; } } return { d: second - best, id }; }
function crackAt(seedN, x, y, n) { const rr = mulberry32(seedN); for (let k = 0; k < n; k++) { let cx = rr() * 16, cy = rr() * 16; for (let s = 0; s < 9; s++) { if (Math.round(cx) === x && Math.round(cy) === y) return true; cx += rr() * 2 - 1; cy += rr() * 2 - .3; } } return false; }
function buildArt() {
  const STONE = hexRGB('#86837d'), DIRT = hexRGB('#7a5232'), GR = hexRGB('#5f9a3a'), SAND = hexRGB('#dcc98e'), BARK = hexRGB('#5a3d22'), WOOD = hexRGB('#b0844c');
  const stone = (x, y, r) => { let c = jit(STONE, r, .14); c = sh(c, 1 + vn(x + 3, y, 5) * .12); if (crackAt(5, x, y, 2)) c = sh(c, .68); return c; };
  drawTile('stone', stone);
  drawTile('bedrock', (x, y, r) => jit(hexRGB(r() < .5 ? '#2c2a29' : '#4a4644'), r, .3));
  const cob = (x, y, r, tint) => { const v = voronoi(77, 7, x, y); let c = jit(hexRGB(['#7d7a74', '#8e8a83', '#6f6c66', '#9a958c'][v.id % 4]), r, .12); if (v.d < 1.3) c = hexRGB('#3e3b37'); return tint ? tint(c, x, y, r) : c; };
  drawTile('cobble', cob);
  drawTile('moss_stone', (x, y, r) => cob(x, y, r, (c, x, y, r) => vn(x, y + 9, 4) > .05 ? jit(hexRGB(r() < .3 ? '#5c8a34' : '#4c7a2c'), r, .2) : c));
  drawTile('lichen_stone', (x, y, r) => { const c = stone(x, y, r); return vn(x * 2, y * 2 + 40, 3) > .45 ? jit(hexRGB('#c4c25a'), r, .2) : c; });
  drawTile('cracked_stone', (x, y, r) => { const c = stone(x, y, r); return crackAt(91, x, y, 6) ? sh(c, .45) : c; });
  const dirt = (x, y, r) => { let c = jit(DIRT, r, .2); if (r() < .06) c = hexRGB('#9a8a74'); return sh(c, 1 + vn(x, y, 4) * .1); };
  drawTile('dirt', dirt);
  drawTile('roots', (x, y, r) => (crackAt(13, x, y, 4) ? jit(hexRGB('#c9a777'), r, .1) : dirt(x, y, r)));
  drawTile('grass_top', (x, y, r) => { let c = jit(GR, r, .22); c = sh(c, 1 + vn(x, y, 3) * .15); if (r() < .05) c = hexRGB('#86c050'); return c; });
  drawTile('grass_side', (x, y, r) => { const edge = 3 + ((hash3(x, 0, 0, 3) * 3) | 0); return y < edge ? sh(jit(GR, r, .2), y === edge - 1 ? .8 : 1) : dirt(x, y, r); });
  drawTile('snow', (x, y, r) => jit(hexRGB('#eef3f7'), r, .06));
  drawTile('snow_side', (x, y, r) => { const edge = 3 + ((hash3(x, 0, 0, 7) * 2) | 0); return y < edge ? jit(hexRGB('#eef3f7'), r, .06) : dirt(x, y, r); });
  drawTile('sand', (x, y, r) => { let c = jit(SAND, r, .08); if ((y + Math.round(Math.sin(x * .7) * 1.2)) % 5 === 0) c = sh(c, .93); return c; });
  drawTile('sandstone', (x, y, r) => { let c = jit(hexRGB('#d2b97a'), r, .06); if (y % 5 === 0) c = sh(c, .82); if (y % 5 === 1) c = sh(c, 1.06); return c; });
  drawTile('gravel', (x, y, r) => { const v = voronoi(31, 11, x, y); let c = jit(hexRGB(['#8a857f', '#6b6763', '#a39d94', '#7a6f66'][v.id % 4]), r, .14); if (v.d < .9) c = hexRGB('#4a4642'); return c; });
  drawTile('clay', (x, y, r) => { let c = jit(hexRGB('#9ea7b3'), r, .05); if ((x + y * 3) % 11 === 0) c = sh(c, .9); return c; });
  drawTile('water', (x, y, r) => { let c = jit(hexRGB('#2f74c0'), r, .06); if (Math.sin(x * .8 + y * .35) > .92) c = hexRGB('#7fb4ea'); return [...c, 190]; });
  drawTile('log_side', (x, y, r) => { let c = jit(BARK, r, .15); if ((x + ((hash3(0, y >> 2, 0, 1) * 3) | 0)) % 4 === 0) c = sh(c, .7); return c; });
  drawTile('pine_side', (x, y, r) => { let c = jit(hexRGB('#4a3020'), r, .15); if ((x * 2 + (y >> 1)) % 5 === 0) c = sh(c, .65); return c; });
  drawTile('log_side_r', (x, y, r) => { let c = jit(BARK, r, .15); if ((y + ((hash3(x >> 2, 0, 0, 1) * 3) | 0)) % 4 === 0) c = sh(c, .7); return c; });
  drawTile('log_top', (x, y, r) => { const d = Math.hypot(x - 7.5, y - 7.5); if (d > 7) return jit(BARK, r, .15); return jit(sh(WOOD, Math.floor(d) % 2 ? .82 : 1), r, .06); });
  const leaf = col => (x, y, r) => { if (r() < .14) return [0, 0, 0, 0]; let c = jit(hexRGB(col), r, .3); return sh(c, 1 + vn(x, y, 2) * .2); };
  // leaves: overlapping leaf clusters with soft shading and a few see-through gaps (tileable, low noise)
  const leafHi = (col, seedN, needle) => { const rr = mulberry32(seedN), L = []; for (let i = 0; i < (needle ? 46 : 30); i++) L.push([rr() * 32, rr() * 32, needle ? 1.2 + rr() * .8 : 3 + rr() * 2.6, needle ? 3.5 + rr() * 2.5 : 2.2 + rr() * 1.8, rr() * Math.PI, .82 + rr() * .3]);
    const base = hexRGB(col);
    return (x, y, r) => { let best = null, bd = 9;
      for (const l of L) for (const ox of [-32, 0, 32]) for (const oy of [-32, 0, 32]) { const dx = x + .5 - l[0] - ox, dy = y + .5 - l[1] - oy, ca = Math.cos(l[4]), sa = Math.sin(l[4]); const u = (dx * ca + dy * sa) / l[2], v = (-dx * sa + dy * ca) / l[3], q = u * u + v * v; if (q < 1 && q < bd + .35) { if (!best || l[1] + oy < best[1] + 99) { best = [l, u, v, q, oy]; bd = q; } } }
      if (!best) { const h = hash3(x >> 1, y >> 1, seedN, 4); return h < .5 ? [0, 0, 0, 0] : sh(base, .42); }
      const [l, u, v, q] = best; let c = sh(base, l[5] * (1.12 - q * .38 - v * .1)); if (Math.abs(v) < .14 && !needle) c = sh(c, .86); return jit(c, r, .06); }; };
  drawTile('leaves', leafHi('#4a8a2e', 71, false), true); drawTile('pine_leaves', leafHi('#2f6440', 72, true), true);
  const planks = (x, y, r) => { let c = jit(WOOD, r, .07); if (y % 4 === 3) c = sh(c, .62); if (x === ((y >> 2) * 5 + 3) % 16) c = sh(c, .7); if ((x + y * 7) % 13 === 0) c = sh(c, .9); return c; };
  drawTile('planks', planks);
  // ores: chunky pixel flecks on stone, each with a bright highlight and a deeper edge; the glow map carries
  // the light they give off in the dark, plus a faint halo on the stone right around each fleck
  const SHAPES = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [2, 0], [1, -1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[0, 0], [1, 0], [2, 0], [2, -1], [3, -1]], [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1], [2, 1]], [[0, 0], [0, 1]]];
  const oreLayout = (seed, n) => { const g = new Int8Array(256), r = mulberry32(seed * 7919 + 3); let placed = 0;
    for (let t = 0; t < 400 && placed < n; t++) { const sh0 = SHAPES[(r() * SHAPES.length) | 0], fx = r() < .5, bx = 1 + ((r() * 12) | 0), by = 2 + ((r() * 11) | 0);
      const cells = sh0.map(([a, b]) => [bx + (fx ? 3 - a : a), by + b]); if (cells.some(([x, y]) => x < 1 || y < 1 || x > 14 || y > 14)) continue;
      if (cells.some(([x, y]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = g[(y + dy) * 16 + x + dx]; if (q > 0 && q < 4) return true; } return false; })) continue;
      cells.forEach(([x, y], k) => g[y * 16 + x] = k === 0 ? 2 : k === cells.length - 1 && cells.length > 2 ? 3 : 1); placed++; }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (g[y * 16 + x]) continue; let d = 9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X > 15 || Y > 15) continue; const q = g[Y * 16 + X]; if (q > 0 && q < 4) d = Math.min(d, Math.max(Math.abs(dx), Math.abs(dy))); } if (d === 1) g[y * 16 + x] = 4; else if (d === 2) g[y * 16 + x] = 5; }
    return g; };
  const oreTile = (name, seed, n, c, hi, lo, glow, gs = 1) => { const L = oreLayout(seed, n), C = hexRGB(c), H = hexRGB(hi), D = hexRGB(lo), G = hexRGB(glow);
    drawTile(name, (x, y, r) => { const q = L[y * 16 + x]; return q === 1 ? jit(C, r, .05) : q === 2 ? jit(H, r, .03) : q === 3 ? jit(D, r, .05) : q === 4 ? sh(stone(x, y, r), .8) : stone(x, y, r); });
    glowTile(name, (x, y) => { const q = L[y * 16 + x], k = q === 1 ? 1 : q === 2 ? 1.15 : q === 3 ? .7 : q === 4 ? .16 : q === 5 ? .06 : 0; if (!k) return null; const w = q === 2 ? .45 : 0; return G.map(v => (v + (255 - v) * w) * k * gs); }); };
  oreTile('coal_ore', 3, 8, '#2b2623', '#4d433c', '#141110', '#ff8f3a', .4);
  oreTile('copper_ore', 4, 7, '#e07a32', '#ffbe82', '#97461a', '#ff8a3a');
  oreTile('iron_ore', 6, 6, '#d9a782', '#f8dcc2', '#a06d4d', '#ffb98a');
  oreTile('voidsteel_ore', 17, 5, '#9a64ff', '#e6d2ff', '#55289e', '#b46cff');
  oreTile('glow_ore', 13, 7, '#3ff0dc', '#e0fffa', '#14988a', '#4ffff0');
  oreTile('tin_ore', 9, 6, '#cfd8e0', '#ffffff', '#8b97a3', '#bfe8ff');
  drawTile('deepstone', (x, y, r) => { let c = jit(hexRGB('#4b4a52'), r, .1); if ((y + (x >> 2)) % 5 === 0) c = sh(c, .82); return c; });
  drawTile('glow_lamp', (x, y, r) => (x < 1 || x > 14 || y < 1 || y > 14) ? hexRGB('#4a5a60') : jit(hexRGB((x * 3 + y) % 7 ? '#9ffcf0' : '#e8fffb'), r, .08));
  const furrow = (base, wet) => (x, y, r) => { let c = jit(hexRGB(base), r, .14); if (y % 4 === 0) c = sh(c, .62); else if (y % 4 === 1) c = sh(c, .82); if (wet && r() < .04) c = sh(c, 1.3); return c; };
  drawTile('farmland', furrow('#7a5a3c'));
  drawTile('farmland_wet', furrow('#4e3824', true));
  for (let i = 0; i < 4; i++) drawTile('wheat' + i, (x, y, r) => { const top = 15 - (4 + i * 3.5); for (const bx of [2, 5, 8, 11, 14]) { if (x === bx && y > top) return jit(hexRGB(i === 3 ? '#c9a63a' : i === 2 ? '#a7b048' : '#6fae3e'), r, .15); if (i >= 2 && Math.abs(x - bx) <= 1 && y > top - 3 && y <= top + 1) return jit(hexRGB(i === 3 ? '#e2c25a' : '#b9c25c'), r, .18); } return [0, 0, 0, 0]; });
  drawTile('brick', (x, y, r) => { const row = y >> 2, off = row % 2 ? 4 : 0; if (y % 4 === 3 || (x + off) % 8 === 7) return jit(hexRGB('#c8c0b2'), r, .05); return jit(hexRGB('#a24a32'), r, .12); });
  for (const [c, k] of SGLASS) drawTile('sglass_' + c, (x, y) => (x === 0 || y === 0 || x === 15 || y === 15 || (x === 7 && y > 0) || (y === 8 && x < 7)) ? [56, 56, 62, 255]
    : (x - y === 3 || x - y === 5) && x > 8 && x < 14 && y < 8 ? [Math.min(255, k[0] + 70), Math.min(255, k[1] + 70), Math.min(255, k[2] + 70), 215] : [k[0] * (.9 + ((x * 7 + y * 13) % 5) * .03) | 0, k[1] * (.9 + ((x * 5 + y * 11) % 5) * .03) | 0, k[2], 128]);
  drawTile('glass', (x, y, r) => (x === 0 || y === 0 || x === 15 || y === 15) ? [210, 228, 235, 255] : (x - y === 3 || x - y === 5) && x > 3 && x < 12 ? [255, 255, 255, 200] : [200, 230, 240, 45]);
  drawTile('concrete', (x, y, r) => jit(hexRGB('#b8b6b0'), r, .04));
  drawTile('metal_block', (x, y, r) => { let c = jit(hexRGB('#b9c0c6'), r, .04); if (x === 0 || y === 0) c = sh(c, 1.15); if (x === 15 || y === 15) c = sh(c, .7); if ((x === 2 || x === 13) && (y === 2 || y === 13)) c = hexRGB('#6d757c'); return c; });
  drawTile('fnd_side', (x, y, r) => { let c = jit(hexRGB('#8d8a84'), r, .1); if (y % 8 === 0 || (x + ((y >> 3) % 2) * 4) % 8 === 0) c = hexRGB('#5c5953'); if (y >= 14) c = sh(c, .8); return c; });
  drawTile('fnd_top', (x, y, r) => { let c = jit(hexRGB('#9a968e'), r, .08); if (x === 0 || y === 0 || x === 15 || y === 15) c = hexRGB('#5c5953'); else if (x === 1 || y === 1) c = sh(c, 1.15); return c; });
  drawTile('log_wall', (x, y, r) => { const k = x % 4; let c = jit(hexRGB('#8a5a32'), r, .12); if (k === 0) c = hexRGB('#4a2e18'); else if (k === 1) c = sh(c, 1.18); else if (k === 3) c = sh(c, .82); if (hash3(x >> 2, y >> 3, 0, 9) < .2 && y % 8 === 3 && k === 2) c = sh(c, .6); return c; });
  drawTile('shingles', (x, y, r) => { const row = y >> 2, off = (row % 2) * 2; let c = jit(hexRGB(row % 3 ? '#7a4630' : '#6a3c28'), r, .1); if (y % 4 === 3) c = hexRGB('#3a2016'); else if ((x + off) % 4 === 0) c = sh(c, .72); return c; });
  drawTile('thatch', (x, y, r) => { let c = jit(hexRGB('#c9a54e'), r, .12); if ((x + y * 2) % 4 === 0) c = sh(c, .78); if (y % 6 === 5) c = sh(c, .7); return c; });
  const cross = fn => (x, y, r) => { const c = fn(x, y, r); return c || [0, 0, 0, 0]; };
  drawTile('tallgrass', cross((x, y, r) => { for (const bx of [3, 6, 8, 11, 13]) { const lean = Math.round((15 - y) * ((bx % 3) - 1) * .15); if (x === bx + lean && y > 3 + (bx * 7) % 5) return jit(hexRGB(bx % 2 ? '#5f9a3a' : '#79b04a'), r, .2); } }));
  const flower = col => cross((x, y, r) => { if (x === 8 && y > 6) return hexRGB('#3f7d2a'); if ((x === 6 || x === 10) && y === 11) return hexRGB('#4f8d34'); const d = Math.hypot(x - 8, y - 5); if (d < 1) return hexRGB('#f3d34a'); if (d < 3.2) return jit(hexRGB(col), r, .1); });
  drawTile('flower_red', flower('#d9332b')); drawTile('flower_yellow', flower('#f0b72c')); drawTile('flower_blue', flower('#4a6fe0'));
  const bush = berry => cross((x, y, r) => { const d = Math.hypot(x - 8, (y - 9) * 1.2); if (d > 7) return; if (berry && hash3(x, y, 0, 11) < .12) return hexRGB('#c8233a'); return r() < .12 ? null : jit(hexRGB('#2f6a2a'), r, .3); });
  drawTile('berry_bush', bush(true)); drawTile('bush_empty', bush(false));
  drawTile('seagrass', cross((x, y, r) => { for (const bx of [2, 5, 7, 10, 12, 14]) { const sw = Math.round(Math.sin(y * .5 + bx) * 1.2); if (x === bx + sw && y > 1 + (bx * 5) % 6) return jit(hexRGB(bx % 3 ? '#3f8a5a' : '#5aa86a'), r, .25); } }));
  drawTile('deadbush', cross((x, y, r) => { if (crackAt(17, x, 15 - y, 4) && y > 3) return jit(hexRGB('#8a6a3a'), r, .2); }));
  drawTile('mud', (x, y, r) => { let c = jit(hexRGB('#5a4330'), r, .14); if (r() < .08) c = hexRGB('#3f3024'); if ((x * 7 + y * 3) % 11 === 0) c = sh(c, 1.18); return c; });
  drawTile('basalt', (x, y, r) => { let c = jit(hexRGB('#3a383d'), r, .1); if (x % 5 === 0) c = sh(c, .75); if (y % 7 === 3) c = sh(c, 1.15); return c; });
  drawTile('ash', (x, y, r) => jit(hexRGB(r() < .1 ? '#8b8781' : '#6d6a66'), r, .1));
  { const T = 6.2832 / 16; drawTile('lava', (x, y, r) => { const a = Math.sin((x + .5) * T + 1.3 * Math.sin((y + .5) * T * 2)), b = Math.sin((y + .5) * T * 2 + 1.1 * Math.sin((x + .5) * T) + .7), v = (a + b) / 2;
    return jit(hexRGB(v > .58 ? '#3e1610' : v > .42 ? '#9a2a0e' : Math.abs(v + .2) < .1 ? '#ffe07a' : v < -.55 ? '#ffa733' : '#f25a16'), r, .06); }); }
  drawTile('obsidian', (x, y, r) => { const s = crackAt(43, x, y, 5); return jit(hexRGB(s ? '#5b3f7a' : r() < .06 ? '#3a2c4a' : '#17121e'), r, .08); });
  drawTile('magma', (x, y, r) => { const crack = crackAt(41, x, y, 6) || crackAt(42, x, y, 4); return crack ? jit(hexRGB(r() < .4 ? '#ffd35a' : '#ff7a1e'), r, .12) : jit(hexRGB('#2c2424'), r, .14); });
  glowTile('magma', (x, y) => crackAt(41, x, y, 6) || crackAt(42, x, y, 4) ? [255, 110, 30] : null);
  drawTile('jungle_leaves', leafHi('#2f8a28', 73, false), true);
  drawTile('fern', cross((x, y, r) => { const yy = 15 - y; for (const [bx, lean] of [[4, -1], [8, 0], [12, 1]]) { const cx = bx + Math.round(yy * lean * .25); if (yy > 1 && yy < 14 && Math.abs(x - cx) <= (yy % 3 === 0 ? 2 : 0)) return jit(hexRGB(yy % 3 ? '#3f8f34' : '#5aae46'), r, .15); } }));
  drawTile('sapling', cross((x, y, r) => { const yy = 15 - y; if (Math.abs(x - 8) < 1 && yy < 9) return jit(hexRGB('#6a4a2a'), r, .12); const dx = x - 8, dy = yy - 10; if (dx * dx + dy * dy * 1.6 < 18 + (r * 8 | 0)) return jit(hexRGB(dy > 0 ? '#5aae46' : '#3f8f34'), r, .18); }));
  drawTile('reeds', cross((x, y, r) => { for (const bx of [3, 7, 10, 13]) if (x === bx) { if (y < 5 && bx % 2) return jit(hexRGB('#6b4a2a'), r, .15); if (y > 2) return jit(hexRGB('#7a9a46'), r, .18); } }));
  drawTile('vine', cross((x, y, r) => { const c = 7 + Math.round(Math.sin(y * .7) * 2); if (Math.abs(x - c) < 1 || ((y % 4 === 1) && Math.abs(x - c) < 3)) return jit(hexRGB('#3c7a2a'), r, .2); }));
  drawTile('wildfire', cross((x, y, r) => { const yy = 15 - y, w = Math.max(0, 7 - yy * .45 + Math.sin(x * 1.3 + yy) * 1.2); if (Math.abs(x - 7.5) < w) return hexRGB(yy < 4 ? '#ffe27a' : yy < 9 ? '#ff9a2a' : '#e2471a').concat(255); }));
  drawTile('cactus_side', (x, y, r) => { let c = jit(hexRGB('#3f8a3c'), r, .1); if (x % 4 === 1) c = sh(c, .78); if (x % 4 === 3 && y % 5 === 2) c = hexRGB('#e8e2b0'); return c; });
  drawTile('cactus_top', (x, y, r) => jit(hexRGB(Math.hypot(x - 7.5, y - 7.5) < 5 ? '#6ab04f' : '#3f8a3c'), r, .1));
  drawTile('torch', cross((x, y, r) => { // iron-caged torch: flame, cage with embers, wrapped handle, iron pommel
    if (y < 6) { const w = (6 - y) * .55 - Math.abs(x - 7.5) + vn(x, y, 2) * 1.6 + 2.2; if (w > 1.2) return hexRGB(w > 3.2 ? '#fff2a8' : w > 2.2 ? '#ffb030' : '#ff5a1a'); return; }
    if (y < 9) { if (x < 5 || x > 10) return; if (y === 6 || y === 8 || x === 5 || x === 10 || x === 7) return hexRGB(y === 6 ? '#6a6e74' : '#4a4d52'); return hexRGB(r() < .5 ? '#ff9a30' : '#ffd060'); }
    if (x < 7 || x > 8) return; if (y === 15) return hexRGB('#3a3d42'); if (y === 12) return hexRGB('#5a5e64');
    return hexRGB((x + y) % 3 === 0 ? '#c9a66b' : x === 7 ? '#8a6236' : '#6a4a2a'); }));
  drawTile('torch_wood', (x, y, r) => { let c = jit(hexRGB('#7a5232'), r, .12); if (x % 5 === 2) c = sh(c, .8); if ((x + y * 2) % 9 < 2 && ((y >> 2) % 2 === 0)) c = jit(hexRGB('#c9a66b'), r, .08); return c; });
  drawTile('torch_iron', (x, y, r) => { let c = jit(hexRGB('#50545a'), r, .1); if (y < 2) c = sh(c, 1.25); if (y > 13) c = sh(c, .7); if (x % 8 === 4 && y % 8 === 4) c = hexRGB('#8a8e94'); return c; });
  drawTile('embers', (x, y, r) => { const v = vn(x, y, 3); return jit(hexRGB(v > .3 ? '#ffd060' : v > -.2 ? '#ff8a2a' : '#c83a1a'), r, .15); });
  drawTile('fire', cross((x, y, r) => { const w = (15 - y) * .45 - Math.abs(x - 7.5) + vn(x, y, 2) * 2; if (w > 2.5) return hexRGB(w > 4.5 ? '#fff0a0' : w > 3.4 ? '#ffb030' : '#ff5a1a'); }));
  drawTile('bench_top', (x, y, r) => { const c = planks(x, y, r); if (x === 0 || y === 0 || x === 15 || y === 15) return sh(c, .6); if ((x === 4 || x === 11) && y > 2 && y < 13) return hexRGB('#5a4a3a'); return c; });
  drawTile('bench_side', (x, y, r) => { const c = planks(x, y, r); if (y < 3) return sh(c, .75); if ((x > 2 && x < 6 && y > 5 && y < 12)) return hexRGB(y < 8 ? '#a7a7a7' : '#6a4a2a'); return c; });
  drawTile('kiln_side', (x, y, r) => cob(x, y, r));
  drawTile('kiln_top', (x, y, r) => Math.hypot(x - 7.5, y - 7.5) < 4 ? jit(hexRGB('#2a2522'), r, .2) : cob(x, y, r));
  drawTile('kiln_front', (x, y, r) => { if (x > 3 && x < 12 && y > 7 && y < 14) return y > 11 ? jit(hexRGB('#ff8a2a'), r, .3) : hexRGB('#1a1614'); return cob(x, y, r); });
  drawTile('chest_side', (x, y, r) => { const c = planks(x, y, r); return (x === 0 || x === 15 || y === 0 || y === 15) ? sh(c, .55) : c; });
  drawTile('chest_top', (x, y, r) => { const c = planks(x, y, r); return (x === 0 || x === 15 || y === 0 || y === 15) ? sh(c, .55) : c; });
  drawTile('chest_front', (x, y, r) => { const c = planks(x, y, r); if (x === 0 || x === 15 || y === 0 || y === 15 || y === 6) return sh(c, .55); if (x >= 7 && x <= 8 && y >= 5 && y <= 8) return hexRGB('#d8c070'); return c; });
  drawTile('bookshelf', (x, y, r) => { const c = planks(x, y, r); if (y === 0 || y === 7 || y === 8 || y === 15 || x === 0 || x === 15) return sh(c, .6); const b = (x >> 1) % 4; return jit(hexRGB(['#8a2e2a', '#2e4f8a', '#3f7a3a', '#c9a66b'][(b + (y > 7 ? 2 : 0)) % 4]), r, .15); });
  drawTile('barrel_side', (x, y, r) => { let c = planks(y, x, r); if (y === 2 || y === 13) c = hexRGB('#4a4a50'); if (x % 4 === 0) c = sh(c, .7); return c; });
  drawTile('barrel_top', (x, y, r) => { const d = Math.hypot(x - 7.5, y - 7.5); return d > 7 ? hexRGB('#4a4a50') : sh(planks(x, y, r), d > 6 ? .7 : 1); });
  drawTile('crate', (x, y, r) => { const c = planks(x, y, r); if (x < 2 || x > 13 || y < 2 || y > 13 || Math.abs(x - y) < 1.5) return sh(c, .72); return c; });
  drawTile('rug', (x, y, r) => { const e = Math.min(x, y, 15 - x, 15 - y); return jit(hexRGB(e < 1 ? '#e8c36a' : e < 3 ? '#7a1e24' : (x + y) % 6 < 2 ? '#e8c36a' : '#a8323a'), r, .08); });
  drawTile('spikes', cross((x, y, r) => { const yy = 15 - y; for (const bx of [2, 7, 12]) { const w = Math.max(0, 2.2 - yy * .22); if (yy < 10 && Math.abs(x - bx - 1) < w) return jit(hexRGB(yy > 6 ? '#d8dde2' : '#7a7e84'), r, .1); } }));
  drawTile('palisade_top', (x, y, r) => jit(hexRGB(Math.hypot(x - 7.5, y - 7.5) < 3 ? '#c9a66b' : '#7a5232'), r, .12));
  drawTile('turret_side', (x, y, r) => { let c = jit(hexRGB('#77736d'), r, .1); if (x === 0 || x === 15 || y === 0 || y === 15) c = sh(c, .6); if (y >= 6 && y <= 9 && x >= 6 && x <= 9) c = hexRGB('#141414'); return c; });
  drawTile('turret_top', (x, y, r) => { let c = jit(hexRGB('#77736d'), r, .1); if (Math.hypot(x - 7.5, y - 7.5) < 4) c = hexRGB('#3a3a40'); return c; });
  drawTile('bell', (x, y, r) => jit(hexRGB(y < 3 ? '#6a4a2a' : '#d8a93a'), r, .12));
  drawTile('chem_top', (x, y, r) => { const c = planks(x, y, r); if (x === 0 || y === 0 || x === 15 || y === 15) return sh(c, .6); if (x > 2 && x < 6 && y > 2 && y < 7) return hexRGB(y < 4 ? '#e8e8f0' : '#c8233a'); if (x > 8 && x < 12 && y > 3 && y < 8) return hexRGB(y < 5 ? '#e8e8f0' : '#3a7ad0'); if (x > 5 && x < 10 && y > 9 && y < 13) return jit(hexRGB('#8a8780'), r, .1); return c; });
  drawTile('chem_side', (x, y, r) => { const c = planks(x, y, r); if (y < 3) return sh(c, .75); if (x > 2 && x < 5 && y > 5 && y < 12) return hexRGB(y < 8 ? '#d8e8f0' : '#7ee05a'); if (x > 9 && x < 13 && y > 6 && y < 12) return hexRGB(y < 8 ? '#d8e8f0' : '#e0c040'); return c; });
  drawTile('rack_side', (x, y, r) => { if (x < 2 || x > 13 || y < 2) return jit(hexRGB('#7a5232'), r, .12); if (y === 4) return hexRGB('#c9b27a'); if (y > 4 && y < 12 && (x === 4 || x === 5 || x === 8 || x === 9 || x === 11)) return jit(hexRGB(y > 9 ? '#8a3a2a' : '#b04a3a'), r, .15); return [0, 0, 0, 0]; });
  drawTile('rack_top', (x, y, r) => (x < 2 || x > 13 || y < 2 || y > 13 || y === 7) ? jit(hexRGB('#7a5232'), r, .12) : [0, 0, 0, 0]);
  drawTile('bed_top', (x, y, r) => { if (x === 0 || x === 15 || y === 0 || y === 15) return sh(planks(x, y, r), .7); if (y < 5) return jit(hexRGB('#efe6d2'), r, .04); let c = jit(hexRGB('#b0303a'), r, .06); if (y === 5 || (x + y) % 7 === 0) c = sh(c, .82); return c; });
  drawTile('bed_side', (x, y, r) => { if (y > 7) return planks(x, y, r); if (y === 7) return sh(planks(x, y, r), .7); return jit(hexRGB(x < 4 ? '#efe6d2' : '#a02a34'), r, .06); });
  drawTile('bedroll', (x, y, r) => { let c = jit(hexRGB('#8a6a44'), r, .08); if (y === 4 || y === 11) c = hexRGB('#c9b27a'); if (x === 0 || x === 15 || y === 0 || y === 15) c = sh(c, .7); return c; });
  for (const [k, h] of [['red', '#b8342c'], ['yellow', '#d8b030'], ['blue', '#2f5fb0']]) drawTile('concrete_' + k, (x, y, r) => jit(hexRGB(h), r, .04));
  drawTile('door', (x, y, r) => { let c = jit(hexRGB('#9c7040'), r, .07); if (x % 5 === 0) c = sh(c, .7); if (x === 0 || x === 15 || y === 0 || y === 15) c = sh(c, .55); if (x === 12 && y === 8) c = hexRGB('#2a2a2a'); return c; });
  drawTile('brazier_side', (x, y, r) => { const c = cob(x, y, r); return y < 3 ? sh(c, 1.2) : c; });
  drawTile('brazier_top', (x, y, r) => (x < 2 || y < 2 || x > 13 || y > 13) ? cob(x, y, r) : jit(hexRGB('#2a2522'), r, .3));
  drawTile('brazier_lit', (x, y, r) => (x < 2 || y < 2 || x > 13 || y > 13) ? cob(x, y, r) : jit(hexRGB(r() < .5 ? '#ff7a2a' : '#ffd060'), r, .2));
  drawTile('gate', (x, y, r) => (x % 5 === 2 || y === 1 || y === 14) ? jit(hexRGB('#5a5f66'), r, .15) : [0, 0, 0, 0]);
  drawTile('lantern', (x, y, r) => (x < 2 || x > 13 || y < 2 || y > 13) ? hexRGB('#3a3d42') : jit(hexRGB('#ffc860'), r, .12));
  drawTile('candle', (x, y, r) => { const drip = (x === 3 && y < 6) || (x === 11 && y < 4) || (x === 7 && y < 9); return jit(hexRGB(drip ? '#fff6dc' : y < 2 ? '#f4e2b8' : '#e8d2a0'), r, .06); });
  drawTile('candle_flame', (x, y) => { const d = Math.hypot(x - 7.5, (y - 9) * .7); return hexRGB(d < 2.5 ? '#fff6c8' : d < 5 ? '#ffc040' : '#ff7a1a'); });
  drawTile('charge', (x, y, r) => { if (y < 3 && x > 6 && x < 9) return hexRGB('#ddd'); return jit(hexRGB((x + y) % 6 < 2 ? '#c8372d' : '#6a2a1a'), r, .1); });
  // ---- 32 px high-detail materials: 1 m block built from 3 cm texels with material layers, fine cracks and moss ----
  const N2 = (x, y, sc) => vn(x, y, sc);
  const crackSet = (seed, n, len) => { const rr = mulberry32(seed), S = new Set(); for (let k = 0; k < n; k++) { let x = rr() * 32, y = rr() * 32, a = rr() * 6.28; for (let t = 0; t < len; t++) { S.add(((Math.round(x) + 32) % 32) + ((Math.round(y) + 32) % 32) * 32); a += (rr() - .5) * 1.1; x += Math.cos(a); y += Math.sin(a); if (rr() < .08) { S.add(((Math.round(x + 1) + 32) % 32) + ((Math.round(y) + 32) % 32) * 32); } } } return S; };
  const brickAt = (x, y, rowH, bw) => { const row = Math.floor(y / rowH), off = row % 2 ? bw / 2 : 0, xx = (x + off) % 32, col = Math.floor(xx / bw); return { id: row * 7 + col, lx: xx % bw, ly: y % rowH, row, col, rowH, bw }; };
  const MOSS = ['#4f7f2a', '#5e9a34', '#3f6a24', '#6fae3e', '#87c24a'].map(hexRGB);
  const mossMask = (x, y, seed, amt, mortar) => N2(x * .9 + seed, y * .9, 7) * .55 + N2(x + seed * 3, y, 2.6) * .35 + (1 - y / 32) * .35 + (mortar ? .25 : 0) + amt;
  const mossCol = (x, y, r, m) => { let c = MOSS[(r() * 5) | 0]; c = jit(c, r, .25); if (m < .62) c = sh(c, .72); if (N2(x * 3, y * 3, 1.3) > .55) c = sh(c, 1.18); return c; };
  const stoneBrick = (opt) => { const cr = crackSet(opt.seed || 1, opt.cracks || 2, opt.clen || 9); return (x, y, r) => {
    const b = brickAt(x, y, 8, 16), mortar = b.lx === 0 || b.ly === 0;
    let c; if (mortar) c = jit(hexRGB('#4a4740'), r, .2); else {
      const tone = .86 + hash3(b.id, 3, opt.seed || 1, 5) * .26; c = sh(jit(hexRGB('#8d8a83'), r, .16), tone * (1 + N2(x, y, 3) * .1));
      if (b.ly === 1) c = sh(c, 1.14); else if (b.ly === 7) c = sh(c, .76); if (b.lx === 1) c = sh(c, 1.06); else if (b.lx === 15) c = sh(c, .84);
      if (r() < .05) c = sh(c, .8); if (cr.has(x + y * 32)) c = sh(c, .42); }
    if (opt.moss) { const m = mossMask(x, y, opt.seed || 1, opt.moss - 1, mortar); if (m > .55) return mossCol(x, y, r, m); }
    return c; }; };
  drawTile('stone_bricks', stoneBrick({ seed: 11, cracks: 2, clen: 7 }), true);
  drawTile('mossy_bricks', stoneBrick({ seed: 12, cracks: 3, clen: 9, moss: 1.04 }), true);
  drawTile('cracked_bricks', stoneBrick({ seed: 13, cracks: 9, clen: 14 }), true);
  const stoneCr = crackSet(5, 3, 10);
  const stoneHi = (x, y, r) => { let c = jit(STONE, r, .12); const st = N2(x * .25, y * 1.6, 4); c = sh(c, 1 + st * .13 + N2(x, y, 6) * .08); if (r() < .06) c = sh(c, r() < .5 ? 1.18 : .8); if (stoneCr.has(x + y * 32)) c = sh(c, .58); return c; };
  drawTile('stone', stoneHi, true);
  const vor32 = (seedN, n) => { const rr = mulberry32(seedN), pts = []; for (let i = 0; i < n; i++) pts.push([rr() * 32, rr() * 32]); return (x, y) => { let b = 1e9, s2 = 1e9, id = 0; for (let i = 0; i < n; i++) for (const ox of [-32, 0, 32]) for (const oy of [-32, 0, 32]) { const d = Math.hypot(x + .5 - pts[i][0] - ox, y + .5 - pts[i][1] - oy); if (d < b) { s2 = b; b = d; id = i; } else if (d < s2) s2 = d; } return { d: s2 - b, id }; }; };
  const cobV = vor32(203, 11);
  const cobHi = (x, y, r) => { const v = cobV(x, y); let c = jit(hexRGB(['#7d7a74', '#8e8a83', '#6f6c66', '#9a958c', '#85827a'][v.id % 5]), r, .12); c = sh(c, 1 + N2(x, y, 2) * .08); if (v.d < 1.3) c = jit(hexRGB('#57534c'), r, .15); else if (v.d < 2.4) c = sh(c, .82); else if (v.d > 6) c = sh(c, 1.08); return c; };
  drawTile('cobble', cobHi, true); drawTile('kiln_side', cobHi, true);
  drawTile('moss_stone', (x, y, r) => { const v = cobV(x, y), m = mossMask(x, y, 21, .02, v.d < 2.4); return m > .55 ? mossCol(x, y, r, m) : cobHi(x, y, r); }, true);
  const crk = crackSet(91, 7, 14);
  drawTile('cracked_stone', (x, y, r) => { const c = stoneHi(x, y, r); return crk.has(x + y * 32) ? sh(c, .38) : c; }, true);
  drawTile('lichen_stone', (x, y, r) => { const c = stoneHi(x, y, r); const l = N2(x * 1.3, y * 1.3 + 40, 3); return l > .52 && r() < .75 ? jit(hexRGB(l > .66 ? '#c9c46a' : '#a9a85a'), r, .18) : c; }, true);
  const dirtHi = (x, y, r) => { let c = jit(DIRT, r, .18); c = sh(c, 1 + N2(x, y, 4) * .12); const pb = N2(x * 2.2, y * 2.2, 1.6); if (pb > .62) c = jit(hexRGB('#9a8a74'), r, .15); else if (pb < -.6) c = sh(c, .75); return c; };
  drawTile('dirt', dirtHi, true);
  const grassTop = (x, y, r) => { let c = jit(GR, r, .24); c = sh(c, 1 + N2(x, y, 3) * .14 + N2(x * 2, y * 2, 1.2) * .08); const bl = hash3(x, y, 1, 8); if (bl < .07) c = hexRGB('#8cc656'); else if (bl > .95) c = sh(c, .72); return c; };
  drawTile('grass_top', grassTop, true);
  drawTile('grass_side', (x, y, r) => { const edge = 6 + Math.round(N2(x * 2, 0, 3) * 3 + hash3(x, 0, 0, 3) * 4); if (y < edge) return sh(jit(GR, r, .2), y >= edge - 1 ? .72 : 1 - y * .012); if (y === edge && hash3(x, 1, 0, 9) < .4) return sh(jit(GR, r, .2), .62); return dirtHi(x, y, r); }, true);
  // ---- realistic soil and turf: lit pebbles, clods, mineral specks, streaked blades and a ragged turf edge ----
  const pebR = mulberry32(4711), PEB = []; for (let i = 0; i < 20; i++) PEB.push([pebR() * 32, pebR() * 32, .8 + pebR() * pebR() * 2.3, hexRGB(['#8f7f68', '#7a6c5a', '#a08f78', '#635a4e', '#86765f'][i % 5])]);
  const pebAt = (x, y) => { let best = null; for (const p of PEB) { let dx = x + .5 - p[0], dy = y + .5 - p[1]; dx -= Math.round(dx / 32) * 32; dy -= Math.round(dy / 32) * 32; const d = Math.hypot(dx, dy) / p[2]; if (d < 1.35 && (!best || d < best.d)) best = { d, dx: dx / p[2], dy: dy / p[2], c: p[3] }; } return best; };
  const dirtReal = (x, y, r) => { let c = jit(DIRT, r, .12); c = sh(c, .9 + N2(x * .7, y * .7, 5) * .17 + N2(x * 2.6, y * 2.6, 1.4) * .09); if (N2(x * 1.3 + 17, y * 1.3, 3) < -.42) c = sh(c, .76);
    const pb = pebAt(x, y); if (pb) { if (pb.d < 1) { c = jit(pb.c, r, .1); c = sh(c, 1.12 - (pb.dx + pb.dy) * .22 - pb.d * pb.d * .18); } else if (pb.dx + pb.dy > 0) c = sh(c, .66); }
    if (r() < .018) c = sh(c, 1.45); return c; };
  drawTile('dirt', dirtReal, true);
  const GRD = hexRGB('#3f7426'), GRL = hexRGB('#93c95a');
  const grassReal = (x, y, r) => { const st = N2(x * 1.9, y * .38, 1.2) * .5 + .5, tip = hash3(x, y >> 1, 2, 8); let k = clamp(st * .85 + N2(x, y, 4) * .25 + (tip > .9 ? .3 : 0), 0, 1);
    let c = [GRD[0] + (GRL[0] - GRD[0]) * k, GRD[1] + (GRL[1] - GRD[1]) * k, GRD[2] + (GRL[2] - GRD[2]) * k]; if (tip < .06) c = sh(c, .62); return jit(c, r, .08); };
  drawTile('grass_top', grassReal, true);
  drawTile('grass_side', (x, y, r) => { const edge = 5 + Math.round(N2(x * 2.3, 0, 3) * 2.5 + hash3(x, 0, 0, 3) * 3) + (hash3(x, 2, 0, 5) < .3 ? 4 : 0); if (y < edge) return sh(grassReal(x, y, r), y >= edge - 2 ? .7 : 1 - y * .015); if (y < edge + 2) return sh(dirtReal(x, y, r), .6); return dirtReal(x, y, r); }, true);
  // grass tufts (cut-out blades) that stand on grass blocks and lean with the wind
  for (const [nm, sd, nb] of [['grass_tuft_a', 51, 15], ['grass_tuft_b', 52, 12]]) { const rr = mulberry32(sd), buf = new Array(1024).fill(null);
    for (let i = 0; i < nb; i++) { const x0 = 2 + rr() * 28, h = 14 + rr() * 17, lean = (rr() - .5) * 12, w0 = 1.2 + rr() * 1.2, tone = .75 + rr() * .45;
      for (let yy = 0; yy < h; yy++) { const t = yy / h, cx = x0 + lean * t * t, hw = w0 * (1 - t) + .25; for (let xx = Math.floor(cx - hw); xx <= Math.ceil(cx + hw); xx++) { if (xx < 0 || xx > 31 || Math.abs(xx + .5 - cx) > hw) continue; const py = 31 - yy;
        const g = [GRD[0] * .7 + (GRL[0] * 1.05 - GRD[0] * .7) * t, GRD[1] * .7 + (GRL[1] * 1.05 - GRD[1] * .7) * t, GRD[2] * .7 + (GRL[2] * 1.05 - GRD[2] * .7) * t]; buf[py * 32 + xx] = sh(g, tone * (xx + .5 < cx ? 1.08 : .9)); } } }
    drawTile(nm, (x, y, r) => buf[y * 32 + x] ? [...buf[y * 32 + x], 255] : [0, 0, 0, 0], true); }
  for (const [k, base, hi] of CRYS) { const B0 = hexRGB(base), H0 = hexRGB(hi); drawTile('lamp_' + k, (x, y, r) => { const e = Math.min(x, y, 31 - x, 31 - y); if (e < 3) return jit(hexRGB(e === 0 ? '#2c2c30' : '#55565c'), r, .1);
    const d = Math.hypot(x - 15.5, y - 15.5); if ((x === 15 || x === 16 || y === 15 || y === 16) && d > 7) return jit(hexRGB('#45464c'), r, .1); const t = Math.max(0, 1 - d / 14); return jit([B0[0] + (H0[0] - B0[0]) * t, B0[1] + (H0[1] - B0[1]) * t, B0[2] + (H0[2] - B0[2]) * t], r, .06); }, true); }
  // ore crystals: six faceted sides, dark root to a bright tip, with a glow map of their own
  for (const [k, base, hi, lo, gl] of [...CRYS, ...GEMS]) { const B0 = hexRGB(base), H0 = hexRGB(hi), L0 = hexRGB(lo), G0 = hexRGB(gl), FAC = [1.08, .9, .72, .62, .76, .96];
    drawTile('crys_' + k, (x, y, r) => { const f = Math.min(5, Math.floor(x / 5.34)), fx = x - f * 5.34, t = 1 - y / 31; let c = t < .5 ? [L0[0] + (B0[0] - L0[0]) * t * 2, L0[1] + (B0[1] - L0[1]) * t * 2, L0[2] + (B0[2] - L0[2]) * t * 2] : [B0[0] + (H0[0] - B0[0]) * (t - .5) * 2, B0[1] + (H0[1] - B0[1]) * (t - .5) * 2, B0[2] + (H0[2] - B0[2]) * (t - .5) * 2];
      c = sh(c, FAC[f]); if (fx < .9) c = sh(H0, .95); if (hash3(x, y, f, 31) < .012) c = H0; return jit(c, r, .05); }, true);
    glowTile('crys_' + k, (x, y) => { const t = 1 - y / 31, f = Math.floor(x / 5.34), e = (x - f * 5.34 < .9 ? 1.25 : 1) * (.2 + .5 * t); return [G0[0] * e, G0[1] * e, G0[2] * e]; }, true); }
  const planksHi = (x, y, r) => { const row = y >> 3, ly = y & 7, seam = ((row * 13 + 5) % 32); let c = jit(sh(WOOD, .92 + hash3(row, 0, 0, 4) * .14), r, .06); c = sh(c, 1 + N2(x * .25, y * 2 + row * 9, 2) * .1); if (ly === 7) c = sh(c, .55); else if (ly === 0) c = sh(c, 1.1); if (x === seam) c = sh(c, .6); if ((x === (seam + 2) % 32 || x === (seam + 29) % 32) && ly === 3) c = hexRGB('#4a3a2a'); return c; };
  drawTile('planks', planksHi, true);
  drawTile('log_side', (x, y, r) => { let c = jit(BARK, r, .14); const rid = N2(x * 1.8, y * .12, 1.2); c = sh(c, 1 + rid * .28); if (hash3(x, y >> 2, 0, 6) < .05) c = sh(c, .6); if (N2(x, y + 70, 5) > .5) c = jit(hexRGB('#4f7a2e'), r, .25); return c; }, true);
  drawTile('brick', (x, y, r) => { const b = brickAt(x, y, 8, 16); if (b.lx === 0 || b.ly === 0) return jit(hexRGB('#c8c0b2'), r, .06); let c = sh(jit(hexRGB('#a24a32'), r, .12), .88 + hash3(b.id, 2, 2, 3) * .24); if (b.ly === 1) c = sh(c, 1.12); if (b.ly === 7) c = sh(c, .8); return c; }, true);
  drawTile('sand', (x, y, r) => { let c = jit(SAND, r, .08); const rp = Math.sin(x * .38 + N2(x, y, 6) * 3 + y * .9); if (rp > .82) c = sh(c, .9); if (r() < .03) c = sh(c, 1.12); return c; }, true);
  drawTile('gravel', (x, y, r) => { const v = voronoi(31, 16, x / 2, y / 2); let c = jit(hexRGB(['#8a857f', '#6b6763', '#a39d94', '#7a6f66'][v.id % 4]), r, .14); if (v.d < .6) c = hexRGB('#45413d'); else if (v.d > 2) c = sh(c, 1.08); return c; }, true);
  // ---- realistic natural blocks: each tile lit from the upper left so relief reads the same way on every block ----
  const lit = (c, v) => sh(c, 1 + v); // v > 0 catches light, v < 0 falls in shadow
  const rockReal = (base, seed, vein) => (x, y, r) => { let c = jit(hexRGB(base), r, .07); const lay = N2(x * .35 + seed, y * 1.4, 5), m = N2(x * 1.1, y * 1.1 + seed, 2.2);
    c = lit(c, lay * .12 + m * .09); const sl = N2(x * .6 + 1, y * .6 + seed + 1, 3) - N2(x * .6, y * .6 + seed, 3); c = lit(c, -sl * .35); if (Math.abs(N2(x * .9 + seed * 3, y * .9, 3.5)) < .03 * vein) c = sh(c, .62);
    if (r() < .03) c = sh(c, r() < .5 ? 1.12 : .85); return c; };
  drawTile('stone', rockReal('#85827c', 7, 1), true);
  drawTile('sand', (x, y, r) => { let c = jit(SAND, r, .1); const rp = Math.sin(x * .42 + y * .95 + N2(x, y, 5) * 2.4); c = lit(c, rp * .07 + N2(x * 3, y * 3, 1) * .06); if (r() < .04) c = jit(hexRGB(r() < .5 ? '#f2e4b4' : '#a8946a'), r, .1); return c; }, true);
  drawTile('sandstone', (x, y, r) => { const band = Math.floor((y + N2(x, 0, 6) * 2.5) / 6), ly = (y + N2(x, 0, 6) * 2.5) - band * 6; let c = jit(hexRGB(['#d6bd7e', '#cdb171', '#dcc58a'][((band % 3) + 3) % 3]), r, .07);
    c = lit(c, N2(x * 2, y * 2, 1.5) * .06); if (ly < .8) c = sh(c, 1.12); else if (ly > 5.2) c = sh(c, .78); return c; }, true);
  drawTile('clay', (x, y, r) => { let c = jit(hexRGB('#9ba6b2'), r, .05); c = lit(c, N2(x * .6, y * .6, 4) * .1 + N2(x * 2, y * 2, 1.3) * .04); if (N2(x * 1.5 + 9, y * 1.5, 3) > .6) c = sh(c, .86); return c; }, true);
  drawTile('snow', (x, y, r) => { let c = jit(hexRGB('#eef3f8'), r, .03); c = lit(c, N2(x * .5, y * .5, 5) * .04); if (N2(x * .5, y * .5, 5) < -.45) c = [c[0] * .96, c[1] * .98, c[2]]; if (r() < .012) c = [255, 255, 255]; return c; }, true);
  drawTile('log_side', (x, y, r) => { const fx = x + N2(x * .1, y * .09, 3) * 3, fur = Math.abs(Math.sin(fx * .62)); let c = jit(BARK, r, .1); c = lit(c, (fur - .6) * .5 + N2(x, y * .3, 2) * .08); if (fur < .18) c = sh(c, .55);
    if (hash3(x >> 1, y >> 2, 3, 9) < .04) c = jit(hexRGB('#5c6b34'), r, .2); return c; }, true);
  drawTile('log_top', (x, y, r) => { const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy) + N2(x, y, 4) * .8; if (d > 14.5) return lit(jit(BARK, r, .12), -.15); if (d > 13.3) return jit(hexRGB('#8a6a43'), r, .08);
    let c = jit(hexRGB('#c49a62'), r, .05); const ring = Math.sin(d * 1.25); c = sh(c, .92 + ring * .1 - d * .006); if (ring > .8) c = sh(c, .74); if (Math.abs(Math.atan2(dy, dx) - .7) < .05 && d > 4) c = sh(c, .62); return c; }, true);
  // Mini-voxel makeover: natural and building blocks are rebuilt on the engine's own 16x16 pixel grid, each pixel a tiny voxel. Clumps
  // get a lit edge where they rise above their neighbours and a shaded edge where they drop away, so faces read as built from small cubes,
  // crisp at any distance. Colours come from the drawn tile, so each block keeps its look, and the glow map follows the same cells.
  { const VOX = ['stone', 'cobble', 'sand', 'gravel', 'sandstone', 'clay', 'snow', 'snow_side', 'log_side', 'log_side_r', 'log_top', 'planks', 'basalt', 'ash', 'mud', 'deepstone',
      'brick', 'stone_bricks', 'mossy_bricks', 'cracked_bricks', 'moss_stone', 'cracked_stone', 'lichen_stone', 'obsidian', 'kiln_side', 'bedrock', 'thatch', 'shingles', 'roots', 'farmland', 'farmland_wet', 'cactus_side', 'cactus_top', 'pine_side',
      'tin_ore', 'iron_ore', 'voidsteel_ore'];
    const C = 2, N = TS / C, gctx = glowCv.getContext('2d'), lum = c => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
    for (const nm of VOX) { if (!(nm in TILES)) continue; const i = TILES[nm], tx = (i % ATW) * TS, ty = Math.floor(i / ATW) * TS;
      const img = actx.getImageData(tx, ty, TS, TS), d = img.data, gi = gctx.getImageData(tx, ty, TS, TS), gd = gi.data; let mr = 0, mg = 0, mb = 0;
      for (let o = 0; o < d.length; o += 4) { mr += d[o]; mg += d[o + 1]; mb += d[o + 2]; } const np = TS * TS; mr /= np; mg /= np; mb /= np;
      const cell = [], glow = [];
      for (let cy = 0; cy < N; cy++) for (let cx = 0; cx < N; cx++) { let r = 0, g = 0, b = 0, h = [0, 0, 0];
        for (let y = cy * C; y < cy * C + C; y++) for (let x = cx * C; x < cx * C + C; x++) { const o = (y * TS + x) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2]; for (let k = 0; k < 3; k++) h[k] = Math.max(h[k], gd[o + k]); }
        const n = C * C; cell.push([mr + (r / n - mr) * 1.18, mg + (g / n - mg) * 1.18, mb + (b / n - mb) * 1.18]); glow.push(h); }
      const L = cell.map(lum), at = (x, y) => L[((y + N) % N) * N + ((x + N) % N)];
      for (let cy = 0; cy < N; cy++) for (let cx = 0; cx < N; cx++) { const j = cy * N + cx, l = L[j];
        // a cell brighter than the one above-left catches light; one darker than the one below-right sits in its shadow
        const up = l - (at(cx, cy - 1) + at(cx - 1, cy)) / 2, dn = l - (at(cx, cy + 1) + at(cx + 1, cy)) / 2, k = 1 + clamp(up / 255, -.12, .12) * .9 + clamp(dn / 255, -.12, .12) * .5;
        const c = cell[j];
        for (let y = cy * C; y < cy * C + C; y++) for (let x = cx * C; x < cx * C + C; x++) { const o = (y * TS + x) * 4, e = (y === cy * C && up > 6 ? 1.07 : 1) * (y === cy * C + C - 1 && dn > 6 ? .93 : 1);
          d[o] = clamp(c[0] * k * e, 0, 255); d[o + 1] = clamp(c[1] * k * e, 0, 255); d[o + 2] = clamp(c[2] * k * e, 0, 255); d[o + 3] = 255; gd[o] = glow[j][0]; gd[o + 1] = glow[j][1]; gd[o + 2] = glow[j][2]; } }
      actx.putImageData(img, tx, ty); gctx.putImageData(gi, tx, ty);
      tileAvg[i] = [mr, mg, mb]; const gr = []; for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) { let r0 = 0, g0 = 0, b0 = 0; for (let y = gy * 8; y < gy * 8 + 8; y++) for (let x = gx * 8; x < gx * 8 + 8; x++) { const o = (y * TS + x) * 4; r0 += d[o]; g0 += d[o + 1]; b0 += d[o + 2]; } gr.push([r0 / 64, g0 / 64, b0 / 64, 1]); } tileGrid[i] = gr; } }
  // ---- art pass: our own clod-built dirt, turf that hangs over the edges, emerald ore and lava rock ----
  {
    const W = 32, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], H = hexRGB;
    // split the tile into rectangular clods (wraps cleanly from tile to tile)
    const clods = (seed, mn, mx) => { const rr = mulberry32(seed), out = [], cell = new Int16Array(W * W);
      const cut = (x, y, w, h) => { if ((w > mx || h > mx || (rr() < .55 && (w >= mn * 2 || h >= mn * 2))) && (w >= mn * 2 || h >= mn * 2)) {
          if (w >= h && w >= mn * 2) { const s = mn + ((rr() * (w - mn * 2 + 1)) | 0); cut(x, y, s, h); cut(x + s, y, w - s, h); return; }
          if (h >= mn * 2) { const s = mn + ((rr() * (h - mn * 2 + 1)) | 0); cut(x, y, w, s); cut(x, y + s, w, h - s); return; } }
        const k = out.length; out.push({ x, y, w, h, v: rr(), q: rr() }); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) cell[j * W + i] = k; };
      cut(0, 0, W, W); return { out, at: (x, y) => { const c = out[cell[y * W + x]]; return { c, dx: x - c.x, dy: y - c.y } } }; };
    const bevel = (c, dx, dy, w, h, hi, lo) => dx === w - 1 || dy === h - 1 ? sh(c, lo) : dx === 0 || dy === 0 ? sh(c, hi) : dx === w - 2 || dy === h - 2 ? sh(c, (1 + lo) / 2 + .06) : c;
    const DIRTC = ['#b8682e', '#a05826', '#c97a3a', '#8c4a20', '#ad622c', '#d08848'].map(H), STONEC = ['#8d8882', '#77736d', '#a19b92', '#6a6661'].map(H);
    const DC = clods(9101, 3, 9), dirtArt = (x, y, r) => { const { c, dx, dy } = DC.at(x, y), stone = c.q < .2;
      let col = stone ? STONEC[(c.v * 4) | 0] : DIRTC[(c.v * 6) | 0]; col = jit(col, r, stone ? .14 : .2);
      if (!stone && hash3(x >> 1, y >> 1, 7, 31) < .22) col = sh(col, .84); if (stone && hash3(x, y, 3, 32) < .18) col = sh(col, 1.18);
      return bevel(col, dx, dy, c.w, c.h, stone ? 1.24 : 1.2, .42); };
    drawTile('dirt', dirtArt, true);
    // turf: dense crossing blades, a few white flowers
    const GD = H('#2a5e17'), GM = H('#4c9a26'), GL = H('#9ee04a'), gbuf = new Array(W * W).fill(null), gr = mulberry32(7310);
    for (let i = 0; i < W * W; i++) gbuf[i] = sh(GD, .85 + gr() * .3);
    for (let b = 0; b < 170; b++) { const x0 = gr() * W, y0 = gr() * W, a = gr() * 6.283, L = 3 + gr() * 6, tone = .8 + gr() * .4;
      for (let s = 0; s <= L; s += .5) { const t = s / L, px = ((Math.floor(x0 + Math.cos(a) * s) % W) + W) % W, py = ((Math.floor(y0 + Math.sin(a) * s) % W) + W) % W; gbuf[py * W + px] = sh(t < .5 ? mix(GD, GM, t * 2) : mix(GM, GL, (t - .5) * 2), tone); } }
    const FL = []; for (let f = 0; f < 4; f++) FL.push([2 + ((gr() * 28) | 0), 2 + ((gr() * 28) | 0)]);
    for (const [fx, fy] of FL) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) gbuf[(fy + dy) * W + fx + dx] = H('#f6f4ea'); gbuf[fy * W + fx] = H('#f0c832'); }
    drawTile('grass_top', (x, y, r) => jit(gbuf[y * W + x], r, .06), true);
    // grass side: turf hangs over the top with drooping blades and the odd vine, deep shadow under it
    const edge = new Int8Array(W), vine = new Int8Array(W); for (let x = 0; x < W; x++) { edge[x] = 6 + ((hash3(x, 0, 0, 41) * 4) | 0) + (hash3(x >> 1, 1, 0, 42) < .3 ? 3 : 0); vine[x] = hash3(x >> 1, 2, 0, 43) < .12 ? 10 + ((hash3(x, 3, 0, 44) * 10) | 0) : 0; }
    drawTile('grass_side', (x, y, r) => { const e = edge[x];
      if (y < e) { const t = y / e, st = hash3(x, 0, 5, 45); return jit(sh(t < .6 ? mix(GM, GL, t / .6) : mix(GL, GM, (t - .6) / .4), .82 + st * .3), r, .08); }
      if (vine[x] && y < e + vine[x]) return (y - e) % 3 === 1 ? jit(GL, r, .1) : jit(GM, r, .1);
      const c = dirtArt(x, y, r); return y < e + 2 ? sh(c, .5 + (y - e) * .2) : c; }, true);
    // emerald ore: dark fractured stone, mossy seams, faceted emerald crystals
    const SC = clods(5201, 2, 7), STN = ['#3b3d3f', '#2f3133', '#47494b', '#35373a'].map(H), CR = [];
    { const cr = mulberry32(5202); for (let k = 0; k < 5; k++) CR.push({ x: 4 + cr() * 24, y: 4 + cr() * 24, a: cr() * 3.14, L: 4 + cr() * 4.5, w: 1.8 + cr() * 1.6 }); }
    const gem = (x, y) => { for (const g of CR) { let dx = x + .5 - g.x, dy = y + .5 - g.y; const ca = Math.cos(g.a), sa = Math.sin(g.a), u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
        if (Math.abs(v) <= g.w && Math.abs(u) + Math.abs(v) * g.L * .5 / g.w <= g.L) return { u: u / g.L, v: v / g.w }; } return null; };
    const EM = [H('#0a5e22'), H('#16a83c'), H('#3cf06a'), H('#c9ffd6')];
    const emer = (x, y, r) => { const gm = gem(x, y);
      if (gm) { const f = gm.v < -.35 ? 2 : gm.v > .35 ? 1 : 3; let c = EM[f]; if (Math.abs(gm.u) > .62) c = mix(c, EM[3], .35); if (Math.abs(gm.v) > .85 || Math.abs(gm.u) > .93) c = EM[0]; return jit(c, r, .06); }
      const { c, dx, dy } = SC.at(x, y); let col = jit(STN[(c.v * 4) | 0], r, .16); if ((dx === c.w - 1 || dy === c.h - 1) && hash3(x, y, 1, 51) < .35) return jit(H('#3f7a2a'), r, .2);
      return bevel(col, dx, dy, c.w, c.h, 1.3, .5); };
    drawTile('glow_ore', emer, true);
    glowTile('glow_ore', (x, y) => { const gm = gem(x, y); if (!gm) return null; const k = Math.abs(gm.v) > .85 ? .35 : gm.v > .35 ? .7 : 1; return [50 * k, 255 * k, 90 * k]; }, true);
    // amethyst ore: grey stone laced with violet veins, purple crystals
    const AC = clods(5301, 2, 7), ASTN = ['#6c6870', '#5a5660', '#7c7882', '#4c4852'].map(H), CRA = [];
    { const cr = mulberry32(5302); for (let k = 0; k < 6; k++) CRA.push({ x: 3 + cr() * 26, y: 3 + cr() * 26, a: cr() * 3.14, L: 3.5 + cr() * 5, w: 1.6 + cr() * 1.8 }); }
    const gemA = (x, y) => { for (const g of CRA) { const dx = x + .5 - g.x, dy = y + .5 - g.y, ca = Math.cos(g.a), sa = Math.sin(g.a), u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
        if (Math.abs(v) <= g.w && Math.abs(u) + Math.abs(v) * g.L * .5 / g.w <= g.L) return { u: u / g.L, v: v / g.w }; } return null; };
    const AM = [H('#2c0e5e'), H('#6a2ccc'), H('#a066ff'), H('#efdcff')], vein = (x, y) => { const { c, dx, dy } = AC.at(x, y); return (dx === c.w - 1 || dy === c.h - 1) && hash3(x, y, 4, 71) < .55; };
    drawTile('amethyst_ore', (x, y, r) => { const gm = gemA(x, y);
      if (gm) { const f = gm.v < -.35 ? 2 : gm.v > .35 ? 1 : 3; let c = AM[f]; if (Math.abs(gm.u) > .62) c = mix(c, AM[3], .35); if (Math.abs(gm.v) > .85 || Math.abs(gm.u) > .93) c = AM[0]; return jit(c, r, .06); }
      if (vein(x, y)) return jit(H('#8a44f0'), r, .15); const { c, dx, dy } = AC.at(x, y); return bevel(jit(ASTN[(c.v * 4) | 0], r, .14), dx, dy, c.w, c.h, 1.28, .5); }, true);
    glowTile('amethyst_ore', (x, y) => { const gm = gemA(x, y); if (gm) { const k = Math.abs(gm.v) > .85 ? .35 : gm.v > .35 ? .7 : 1; return [180 * k, 100 * k, 255 * k]; } return vein(x, y) ? [120, 50, 220] : null; }, true);
    // lava rock: raised black basalt blocks with molten seams of orange and yellow between them
    const LC = clods(6301, 4, 12), molten = (x, y, r) => { const n = hash3(x >> 1, y >> 1, 0, 61) * .5 + hash3(x, y, 0, 62) * .5; return jit(n > .86 ? H('#ffc94a') : n > .45 ? H('#ff6a14') : H('#c8320c'), r, .08); };
    const rockAt = (x, y) => { const { c, dx, dy } = LC.at(x, y); if (c.q < .06) return null; const sx = dx === c.w - 1, sy = dy === c.h - 1; // thin molten seams along one edge of each basalt slab, broken in places
      return (sx || sy) && hash3(x >> 1, y >> 1, 3, 64) < .78 ? null : { c, dx, dy, w: c.w, h: c.h }; };
    drawTile('magma', (x, y, r) => { const k = rockAt(x, y); if (!k) return molten(x, y, r);
      let col = jit(['#2a2626', '#1f1c1c', '#363131'].map(H)[(k.c.v * 3) | 0], r, .18); if (hash3(x, y, 2, 63) < .015) return H('#e0561a');
      return bevel(col, k.dx, k.dy, k.w, k.h, 1.55, .55); }, true);
    glowTile('magma', (x, y) => { const k = rockAt(x, y); if (k) return hash3(x, y, 2, 63) < .015 ? [200, 70, 10] : null; const n = hash3(x >> 1, y >> 1, 0, 61) * .5 + hash3(x, y, 0, 62) * .5; return [235, 70 + n * 90, 15 + n * 25]; }, true);
    // crystal-cluster ores in one shared style: fractured stone, veins, embedded nuggets, faceted crystals that glow in the dark
    const gemOre = (nm, seed, stn, gc, nCr, veinC, nugC, glowC, veinGlow, star, ex) => { const OC = clods(seed, 2, 7), CL = [], cr = mulberry32(seed + 1);
      for (let k = 0; k < nCr; k++) CL.push({ x: 3 + cr() * 26, y: 3 + cr() * 26, a: cr() * 3.14, L: 3.5 + cr() * 5, w: 1.6 + cr() * 1.8, c: (cr() * gc.length) | 0 });
      const at = (x, y) => { for (const g of CL) { const dx = x + .5 - g.x, dy = y + .5 - g.y, ca = Math.cos(g.a), sa = Math.sin(g.a), u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
          if (Math.abs(v) <= g.w && Math.abs(u) + Math.abs(v) * g.L * .5 / g.w <= g.L) return { u: u / g.L, v: v / g.w, p: gc[g.c] }; } return null; };
      const vn = (x, y) => { const { c, dx, dy } = OC.at(x, y); return (dx === c.w - 1 || dy === c.h - 1) && c.q < .2 && c.w + c.h > 6; }, nug = (x, y) => hash3(x >> 1, y >> 1, 9, seed) < .045;
      const sp = (x, y) => star && hash3(x, y, 5, seed + 2) < .09;
      drawTile(nm, (x, y, r) => { const gm = at(x, y);
        if (gm) { const P = gm.p, f = gm.v < -.35 ? 2 : gm.v > .35 ? 1 : 3; let c = P[f]; if (Math.abs(gm.u) > .62) c = mix(c, P[3], .35); if (Math.abs(gm.v) > .85 || Math.abs(gm.u) > .93) c = P[0]; if (sp(x, y)) c = H('#ffffff'); return jit(c, r, .06); }
        if (ex) { const e = ex.d(x, y, r); if (e) return e; } if (vn(x, y)) return jit(veinC, r, .15); if (nug(x, y)) return jit(hash3(x, y, 1, seed) < .5 ? nugC : sh(nugC, 1.3), r, .1);
        if (star && hash3(x, y, 6, seed) < .02) return [...gc[(hash3(x, y, 7, seed) * gc.length) | 0][3], 255];
        const { c, dx, dy } = OC.at(x, y); return bevel(jit(stn[(c.v * stn.length) | 0], r, .14), dx, dy, c.w, c.h, 1.3, .5); }, true);
      glowTile(nm, (x, y) => { const gm = at(x, y); if (gm) { if (sp(x, y)) return [255, 255, 255]; const k = Math.abs(gm.v) > .85 ? .35 : gm.v > .35 ? .7 : 1, q = gm.p[2]; return [q[0] * k, q[1] * k, q[2] * k]; }
        if (ex) { const e = ex.g(x, y); if (e) return e; } if (vn(x, y) && veinGlow) return veinGlow; if (nug(x, y)) return glowC; return null; }, true); };
    const pal = (...h) => h.map(H), CHAR = pal('#2a2b2e', '#222326', '#333438', '#1c1d20');
    gemOre('gold_ore', 7101, CHAR, [pal('#5a3404', '#c07a10', '#ffc832', '#fff2a8')], 6, H('#e0a020'), H('#ffcf3a'), [200, 150, 30], [150, 100, 10]);
    gemOre('silver_ore', 7201, CHAR, [pal('#3a424c', '#9aa6b2', '#e6eef6', '#ffffff')], 6, H('#c8d4e0'), H('#e8f0f8'), [150, 170, 190], [80, 95, 110]);
    gemOre('copper_ore', 7301, pal('#33302c', '#2a2724', '#3c3833', '#24211e'), [pal('#4a1e06', '#a8521c', '#e88a3a', '#ffcf9a'), pal('#4a2a08', '#b07020', '#f0a040', '#ffe0a8')], 6, H('#d0702c'), H('#e8904a'), [220, 110, 40], [180, 80, 20]);
    gemOre('coal_ore', 7401, pal('#3a3c40', '#303236', '#44464a', '#2a2c30'), [pal('#050506', '#121318', '#262a36', '#46526a')], 6, H('#111214'), H('#0c0c0e'), null, null);
    gemOre('stardust_ore', 7501, pal('#0c0a16', '#110e1e', '#08070f', '#15122a'), [pal('#0a1a6a', '#2a6cff', '#7ae8ff', '#e8fbff'), pal('#2a0a6a', '#7a3cff', '#c08aff', '#f4e8ff'), pal('#5a0a4a', '#d02aa8', '#ff7ae0', '#ffe0f6'), pal('#5a3a04', '#d09a10', '#ffd84a', '#fff4c0')], 8, H('#9a5aff'), H('#ffd84a'), [255, 210, 80], [140, 70, 255], true);
    // voidheart ore: nebula clouds and tiny galaxy cores sealed in dark stone, molten-gold energy veins, blue/violet/magenta/cyan crystals
    { const gr = mulberry32(7611), GX = []; for (let k = 0; k < 3; k++) GX.push({ x: 4 + gr() * 24, y: 4 + gr() * 24, R: 2 + gr() * 1.6, c: k });
      const NEB = pal('#1a3a9a', '#5a1a8a', '#8a1a6a', '#0a6a8a'), GC = [[90, 200, 255], [200, 90, 255], [255, 80, 200]];
      const neb = (x, y) => { const a = hash3(x >> 3, y >> 3, 0, 91), b = hash3((x + 4) >> 3, (y + 4) >> 3, 0, 92), n = (a + b) / 2; return n > .55 ? { n, c: NEB[((a * 7 + b * 3) * 4 | 0) % 4] } : null; };
      const gal = (x, y) => { for (const g of GX) { const dx = x + .5 - g.x, dy = y + .5 - g.y, d = Math.hypot(dx, dy); if (d < g.R + 1.2) { const an = Math.atan2(dy, dx) + d * 1.3, arm = Math.cos(an * 2) > .3; return { d: d / g.R, arm, g }; } } return null; };
      gemOre('voidheart_ore', 7601, pal('#0e0c18', '#141224', '#0a0912', '#1a1630'), [pal('#0a2a8a', '#2a7cff', '#8ad8ff', '#eefcff'), pal('#2a0a7a', '#7a3cff', '#c08aff', '#f6eaff'), pal('#6a0a5a', '#e02ab8', '#ff8ae6', '#ffe6f8'), pal('#04484a', '#18c8d8', '#7af6ff', '#e6ffff')], 6, H('#ffb02a'), H('#ffd060'), [255, 190, 60], [255, 150, 30], true,
        { d: (x, y, r) => { const q = gal(x, y); if (q) { if (q.d < .45) return jit(H('#ffffff'), r, .04); if (q.d < 1 && q.arm) return jit(mix(H('#9ae8ff'), H('#c070ff'), q.d), r, .1); if (q.d < 1) return jit(H('#1a0a3a'), r, .1); }
            const nb = neb(x, y); if (nb && hash3(x, y, 8, 93) < .75) return jit(sh(nb.c, .6 + (nb.n - .55) * 1.6), r, .12); return null; },
          g: (x, y) => { const q = gal(x, y); if (q && q.d < .45) return [255, 255, 255]; if (q && q.d < 1 && q.arm) return GC[q.g.c];
            const nb = neb(x, y); if (nb && hash3(x, y, 8, 93) < .75) { const c = nb.c, k = (nb.n - .55) * 1.4; return [c[0] * k, c[1] * k, c[2] * k]; } return null; } }); }
    drawTile('crys_voidheart', (x, y, r) => { if (hash3(x, y, 3, 78) < .06) return [255, 255, 255, 255]; if (x % 8 === 4 && hash3(x, y >> 2, 1, 79) < .3) return [255, 200, 60, 255];
      const P = ['#2a7cff', '#18c8d8', '#7a3cff', '#e02ab8'].map(H), k = ((y + (x >> 3) * 3) >> 3) % 4, f = x % 8 < 2 ? .7 : x % 8 > 5 ? 1.25 : 1; return jit(sh(P[k], f), r, .08); }, true);
    glowTile('crys_voidheart', (x, y) => { if (hash3(x, y, 3, 78) < .06) return [255, 255, 255]; if (x % 8 === 4 && hash3(x, y >> 2, 1, 79) < .3) return [255, 200, 60]; return [[60, 130, 255], [40, 220, 240], [150, 70, 255], [240, 60, 200]][((y + (x >> 3) * 3) >> 3) % 4]; }, true);
    // the stardust crystals that grow out of the block: shifting colours with trapped star specks
    drawTile('crys_stardust', (x, y, r) => { if (hash3(x, y, 3, 77) < .07) return [255, 255, 255, 255]; const P = ['#2a6cff', '#7a3cff', '#d02aa8', '#ffc832'].map(H), k = ((y + (x >> 3) * 5) >> 3) % 4, f = x % 8 < 2 ? .7 : x % 8 > 5 ? 1.25 : 1; return jit(sh(P[k], f), r, .08); }, true);
    glowTile('crys_stardust', (x, y) => { if (hash3(x, y, 3, 77) < .07) return [255, 255, 255]; return [[60, 120, 255], [140, 70, 255], [230, 60, 190], [255, 200, 60]][((y + (x >> 3) * 5) >> 3) % 4]; }, true);
    // cosmic pearl skin: a swirling galaxy with a golden core, nebula bands and star specks (wraps round a sphere)
    drawTile('crys_pearl', (x, y, r) => { const u = (x + .5) / 32, v = (y + .5) / 32, cy = Math.abs(v - .5) * 2, sw = Math.sin(u * 12.566 + v * 9 + Math.sin(v * 7) * 2);
      if (hash3(x, y, 5, 88) < .05) return [255, 255, 255, 255]; if (cy < .14 && (sw > .2 || cy < .07)) return jit(cy < .07 ? H('#fff0a0') : H('#ffc030'), r, .06);
      const P = pal('#2a6cff', '#7a3cff', '#d02aa8', '#18c8d8'), k = ((u * 4 + v * 2 + (sw > 0 ? 1 : 0)) | 0) % 4; return jit(sh(mix(P[k], H('#140a3a'), Math.min(1, cy * .9)), .8 + (sw > .5 ? .45 : 0)), r, .06); }, true);
    glowTile('crys_pearl', (x, y) => { const u = (x + .5) / 32, v = (y + .5) / 32, cy = Math.abs(v - .5) * 2, sw = Math.sin(u * 12.566 + v * 9 + Math.sin(v * 7) * 2);
      if (hash3(x, y, 5, 88) < .05) return [255, 255, 255]; if (cy < .14 && (sw > .2 || cy < .07)) return [255, 210, 90]; const k = ((u * 4 + v * 2 + (sw > 0 ? 1 : 0)) | 0) % 4, f = (1 - cy) * (sw > .5 ? 1 : .45);
      return [[60, 120, 255], [140, 70, 255], [230, 60, 190], [40, 210, 230]][k].map(c => c * f); }, true);
    drawTile('pearl_lamp', (x, y, r) => { if (x < 3 || y < 3 || x > 28 || y > 28) return jit(H((x + y) % 4 ? '#c8d0d8' : '#eef2f6'), r, .05); const d = Math.hypot(x - 15.5, y - 15.5); if (d < 4) return jit(H('#fff0a0'), r, .05); return jit(sh(H(['#5a3ae0', '#38d8ff', '#d040c0'][((((Math.atan2(y - 15.5, x - 15.5) + d * .4) * 1.5) | 0) % 3 + 3) % 3]), 1.1 - d * .02), r, .08); }, true);
    // autumn, snowy and festive foliage, mushrooms, gift wrap and candy cane stripes
    { const AL = leafHi('#d0682a', 74, false), SL = leafHi('#2f6440', 75, true), XL = leafHi('#1f5a2a', 76, true), op = c => c.length === 4 && c[3] === 0;
      drawTile('autumn_leaves', (x, y, r) => { const c = AL(x, y, r); if (op(c)) return c; const k = hash3(x >> 2, y >> 2, 1, 74), T = k < .33 ? [1.15, .5, .4] : k < .7 ? [1, 1, 1] : [1.12, 1.18, .45]; return [Math.min(255, c[0] * T[0]), Math.min(255, c[1] * T[1]), Math.min(255, c[2] * T[2])]; }, true);
      drawTile('snow_leaves', (x, y, r) => { const c = SL(x, y, r); if (op(c)) return c; return y < 11 + hash3(x, 0, 2, 75) * 7 && hash3(x >> 1, y >> 1, 3, 75) < .8 ? jit(H('#eef4fa'), r, .05) : c; }, true);
      drawTile('xmas_needle', (x, y, r) => { const c = XL(x, y, r); return op(c) ? jit(H('#163f1e'), r, .1) : c; }, true); 
      const solid = (L, bg, T) => (x, y, r) => { const c = L(x, y, r); const d = op(c) ? jit(H(bg), r, .12) : c; return T ? [Math.min(255, d[0] * T[0]), Math.min(255, d[1] * T[1]), Math.min(255, d[2] * T[2])] : d; }, GL = leafHi('#4a9a34', 77, false);
      drawTile('dense_leaves', solid(GL, '#24521c'), true); drawTile('pine_foliage', solid(XL, '#163f1e', [1.05, 1.08, 1.1]), true);
      drawTile('autumn_red', solid(AL, '#5a1c10', [1.12, .48, .38]), true); drawTile('autumn_orange', solid(AL, '#5e2a10'), true); drawTile('autumn_gold', solid(AL, '#5e4612', [1.1, 1.2, .42]), true);
      drawTile('snowy_foliage', (x, y, r) => { const c = solid(SL, '#183a24')(x, y, r); return hash3(x >> 1, y >> 1, 4, 78) < .45 ? jit(H('#eef4fa'), r, .05) : c; }, true);
      drawTile('packed_snow', (x, y, r) => { let c = jit(H('#e6edf4'), r, .04); if ((y + (hash3(x >> 3, 0, 9, 79) * 4 | 0)) % 8 === 0) c = sh(c, .9); return c; }, true);
      drawTile('moss_block', (x, y, r) => { const n = hash3(x >> 1, y >> 1, 6, 80); return jit(H(n < .3 ? '#3f7a26' : n < .8 ? '#4f8f2e' : '#6aa83a'), r, .14); }, true); }
    { // cosmic well: indigo bark with veins of light, blue and violet leaves, glowing moss and flora, faceted crystal
      const vein = (x, y) => { const v = Math.abs(Math.sin(x * .55 + Math.sin(y * .23) * 2.4 + N2(x * .2, y * .2, 7) * 3)); return v < .06 ? 1 : v < .12 ? .45 : 0; };
      drawTile('cosmic_bark', (x, y, r) => { const fx = x + N2(x * .1, y * .09, 9) * 3, fur = Math.abs(Math.sin(fx * .6)); let c = jit(mix(H('#4a3024'), H('#3a2848'), N2(x * .07, y * .05, 4) * .5 + .5), r, .1); c = lit(c, (fur - .55) * .55); const v = vein(x, y); return v ? mix(c, H(v > .5 ? '#7ae8ff' : '#9a6cff'), .55 + v * .4) : c; }, true);
      glowTile('cosmic_bark', (x, y) => { const v = vein(x, y); return v ? (v > .5 ? [90, 200, 255] : [110, 60, 200]) : null; }, true);
      const CL = leafHi('#5a6cf0', 81, false);
      drawTile('cosmic_leaves', (x, y, r) => { const c = CL(x, y, r); if (c.length === 4 && c[3] === 0) return c; const k = hash3(x >> 2, y >> 2, 2, 81); return k < .4 ? [c[0] * 1.25, c[1] * .55, c[2] * 1.1] : k < .55 ? [c[0] * .5, c[1] * 1.3, c[2] * 1.15] : c; }, true);
      glowTile('cosmic_leaves', (x, y) => { const c = CL(x, y, () => .5); return c.length === 4 ? null : hash3(x, y, 3, 82) < .07 ? [200, 160, 255] : [c[0] * .1, c[1] * .1, c[2] * .16]; }, true);
      const speck = (x, y) => hash3(x, y, 4, 83) < .05;
      drawTile('cosmic_moss', (x, y, r) => speck(x, y) ? H(hash3(x, y, 5, 83) < .5 ? '#9af0ff' : '#e0a0ff') : jit(H(hash3(x >> 1, y >> 1, 6, 83) < .5 ? '#1e3a44' : '#2c2452'), r, .14), true);
      glowTile('cosmic_moss', (x, y) => speck(x, y) ? (hash3(x, y, 5, 83) < .5 ? [120, 220, 255] : [210, 120, 255]) : [6, 5, 16], true);
      drawTile('cosmic_moss_side', (x, y, r) => y < 7 + hash3(x, 0, 7, 84) * 5 ? (speck(x, y) ? H('#9af0ff') : jit(H('#2e3276'), r, .14)) : jit(H('#5a4030'), r, .12), true);
      glowTile('cosmic_moss_side', (x, y) => y < 7 + hash3(x, 0, 7, 84) * 5 && speck(x, y) ? [120, 220, 255] : null, true);
      const vine = (x, y) => { for (const [cx, w] of [[9, 1.4], [21, 1.2]]) { const xx = cx + Math.sin(y * .35 + cx) * 2.5; if (Math.abs(x + .5 - xx) < w) return 1; if (Math.abs(x + .5 - xx - 2) < 1.5 && (y + cx) % 7 === 0) return 2; } return 0; };
      drawTile('cosmic_vine', (x, y, r) => { const v = vine(x, y); return v === 1 ? jit(H('#3a4ab0'), r, .12) : v === 2 ? H('#c8f4ff') : [0, 0, 0, 0]; }, true);
      glowTile('cosmic_vine', (x, y) => vine(x, y) === 2 ? [140, 230, 255] : vine(x, y) ? [30, 40, 110] : null, true);
      const bloom = (x, y) => { const dx = x + .5 - 16, dy = y + .5 - 12, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (d < 2.2) return 3; if (d < 8 * (.55 + .45 * Math.abs(Math.cos(a * 2.5)))) return 2; if (Math.abs(x + .5 - 16) < 1 && y > 14) return 1; return 0; };
      drawTile('cosmic_bloom', (x, y, r) => { const b = bloom(x, y); return b === 3 ? H('#fff4c0') : b === 2 ? jit(mix(H('#d070ff'), H('#70e0ff'), hash3(x >> 1, y >> 1, 8, 85)), r, .08) : b === 1 ? jit(H('#3a5ab0'), r, .1) : [0, 0, 0, 0]; }, true);
      glowTile('cosmic_bloom', (x, y) => { const b = bloom(x, y); return b === 3 ? [255, 240, 180] : b === 2 ? [180, 120, 255] : null; }, true);
      const fern = (x, y) => { for (const [bx, a] of [[8, -.5], [16, 0], [24, .5]]) { const t = 31 - y, xx = bx + a * t + Math.sin(t * .2) * 2; if (t > 4 && t < 28 && Math.abs(x + .5 - xx) < 1) return 1; if (t > 8 && t < 27 && Math.abs(x + .5 - xx) < 4 - t / 9 && (t + x) % 3 === 0) return 2; } return 0; };
      drawTile('cosmic_fern', (x, y, r) => { const f = fern(x, y); return f === 1 ? jit(H('#2a3a90'), r, .1) : f === 2 ? jit(H(hash3(x, y, 9, 86) < .2 ? '#8af0ff' : '#4a6ae0'), r, .1) : [0, 0, 0, 0]; }, true);
      glowTile('cosmic_fern', (x, y) => fern(x, y) === 2 ? [40, 90, 200] : null, true);
      for (const [nm, a, b, g] of [['astral_crystal', '#38d8ff', '#e8fcff', [80, 200, 255]], ['void_crystal', '#8a4cff', '#f0e0ff', [150, 80, 255]]]) {
        const facet = (x, y) => { const q = hash3(((x + y * .5) / 7) | 0, (y / 9) | 0, 3, 87); const e = (x + y * .5) % 7 < 1 || y % 9 < 1; return e ? 2 : q < .5 ? 1 : 0; };
        drawTile(nm, (x, y, r) => { const f = facet(x, y); return f === 2 ? H(b) : jit(sh(H(a), f ? 1.1 : .55), r, .06); }, true);
        glowTile(nm, (x, y) => { const f = facet(x, y); return f === 2 ? [255, 255, 255] : g.map(v => v * (f ? .5 : .18)); }, true); } }
    drawTile('mushroom', (x, y, r) => { for (const [cx, cy, R] of [[11, 17, 6.5], [23, 22, 4.5]]) { const dx = x + .5 - cx, dy = y + .5 - cy;
        if (dy < 0 && dx * dx + dy * dy * 2.2 < R * R) return jit(hash3(x >> 1, y >> 1, 5, 91) < .18 ? H('#f6f0e4') : sh(H('#d0281e'), 1.1 + dy / R * .3), r, .06);
        if (dy >= 0 && Math.abs(dx) < R * .28 && y < 31) return jit(H('#efe4cc'), r, .06); } return [0, 0, 0, 0]; }, true);
    for (const [nm, c] of [['gift_red', '#c8202a'], ['gift_blue', '#2a4ac8']]) drawTile(nm, (x, y, r) => (x >> 1) === 7 || (y >> 1) === 7 || (x >> 1) === 8 || (y >> 1) === 8 ? jit(H('#f0c030'), r, .06) : jit(H(c), r, .08), true);
    drawTile('candy', (x, y, r) => jit(((x + y) >> 2) % 2 ? H('#f6f4f0') : H('#d0202a'), r, .05), true);
    // polished metal blocks and the star lamp
    const plate = (base) => (x, y, r) => { const B = H(base), b = x % 16 === 0 || y % 16 === 0 ? 1.25 : x % 16 === 15 || y % 16 === 15 ? .6 : 1, gl = (x + y) % 23 < 3 ? 1.18 : 1; return jit(sh(B, b * gl), r, .04); };
    drawTile('gold_block', plate('#e8b830'), true); drawTile('silver_block', plate('#c8d0d8'), true);
    drawTile('star_lamp', (x, y, r) => { if (x < 2 || y < 2 || x > 29 || y > 29) return jit(H('#20183a'), r, .1); if (hash3(x, y, 1, 81) < .12) return [...['#7ae8ff', '#c08aff', '#ff7ae0', '#ffd84a'].map(H)[(hash3(x, y, 2, 81) * 4) | 0], 255]; return jit(H('#3a2a7a'), r, .1); }, true);
    // grass tufts for the top, one with flowers, and a hanging fringe for exposed grass edges
    const tuft = (nm, sd, nb, flowers) => { const rr = mulberry32(sd), buf = new Array(W * W).fill(null);
      for (let i = 0; i < nb; i++) { const x0 = 2 + rr() * 28, h = 12 + rr() * 19, lean = (rr() - .5) * 14, w0 = 1 + rr() * 1.3, tone = .78 + rr() * .42;
        for (let yy = 0; yy < h; yy++) { const t = yy / h, cx = x0 + lean * t * t, hw = w0 * (1 - t) + .25; for (let xx = Math.floor(cx - hw); xx <= Math.ceil(cx + hw); xx++) { if (xx < 0 || xx > 31 || Math.abs(xx + .5 - cx) > hw) continue;
          buf[(31 - yy) * W + xx] = sh(t < .5 ? mix(GD, GM, t * 2) : mix(GM, GL, (t - .5) * 2), tone * (xx + .5 < cx ? 1.08 : .9)); } }
        if (flowers && i % 6 === 0) { const fx = Math.round(x0 + lean), fy = Math.round(31 - h); if (fx > 1 && fx < 30 && fy > 1) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) buf[(fy + dy) * W + fx + dx] = H('#f6f4ea'); buf[fy * W + fx] = H('#f0c832'); } } }
      drawTile(nm, (x, y) => buf[y * W + x] ? [...buf[y * W + x], 255] : [0, 0, 0, 0], true); };
    tuft('grass_tuft_a', 51, 22); tuft('grass_tuft_b', 52, 18); tuft('grass_tuft_f', 53, 18, true); tuft('grass_fringe', 54, 30);
  }
  for (let s = 0; s < 4; s++) drawTile('crack' + s, (x, y) => crackAt(200 + s, x, y, 2 + s * 3) ? [20, 15, 10, 220] : [0, 0, 0, 0]);
}

// water texture (own, tiled with world UVs)
function makeWaterCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const im = x.createImageData(64, 64); const nz = makeNoise(99);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const v = nz.n2(i / 9, j / 9) * .5 + nz.n2(i / 4, j / 4) * .25; const o = (j * 64 + i) * 4; const l = v > .35 ? 1.35 : 1 + v * .2; im.data[o] = 40 * l; im.data[o + 1] = 110 * l; im.data[o + 2] = 185 * l; im.data[o + 3] = 175; }
  x.putImageData(im, 0, 0); return c;
}

// ===== Icons =====
const iconCache = {}, iconCvs = {};
function tileCanvas(t) { const c = document.createElement('canvas'); c.width = c.height = TS; c.getContext('2d').drawImage(atlas, (t % ATW) * TS, Math.floor(t / ATW) * TS, TS, TS, 0, 0, TS, TS); return c; }
function pix(draw) { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); const p = (col, ...rects) => { x.fillStyle = col; for (const [a, b, w, h] of rects) x.fillRect(a, b, w || 1, h || 1); }; draw(p, x); return c; }
const TIERC = { voidheart: '#38d8ff', voidsteel: '#8a5cf0', bronze: '#c08a3a', flint: '#4a4a52', stone: '#8a8780', copper: '#d0773a', iron: '#d8dde2' };
function toolIcon(type, mat) {
  const h = TIERC[mat] || '#999', hd = '#6a4a2a';
  return pix(p => {
    const handle = () => { for (let i = 0; i < 10; i++) p(hd, [3 + i, 12 - i]); for (let i = 0; i < 9; i++) p('#8a6236', [4 + i, 12 - i]); };
    if (type === 'pick') { handle(); p(h, [6, 1, 6, 2], [4, 2, 2, 2], [12, 2, 2, 2], [3, 4, 1, 2], [14, 4, 1, 2]); }
    else if (type === 'axe') { handle(); p(h, [9, 1, 4, 6], [13, 2, 1, 4], [8, 2, 1, 3]); }
    else if (type === 'shovel') { handle(); p(h, [11, 1, 4, 4], [10, 2, 1, 2]); }
    else if (type === 'sword') { for (let i = 0; i < 9; i++) p(h, [5 + i, 10 - i, 2, 2]); p('#e8e8e8', [6, 9]); p(hd, [2, 12, 3, 3], [4, 10, 1, 4], [2, 9, 4, 1]); }
    else if (type === 'spear') { for (let i = 0; i < 11; i++) p(hd, [2 + i, 14 - i]); p(h, [12, 1, 3, 3], [13, 0, 2, 1], [11, 3, 2, 1]); p('#c9b27a', [10, 5, 2, 2]); }
    else if (type === 'club') { for (let i = 0; i < 7; i++) p(hd, [2 + i, 14 - i]); p('#9a6a36', [8, 2, 6, 6], [9, 1, 4, 1], [14, 4, 1, 3]); p('#6a4a2a', [10, 4, 2, 2]); }
    else if (type === 'scythe') { for (let i = 0; i < 12; i++) p(hd, [3 + i * .9 | 0, 14 - i]); p(h, [5, 1, 9, 2], [3, 2, 3, 2], [2, 4, 2, 1]); }
    else if (type === 'sickle') { for (let i = 0; i < 4; i++) p(hd, [3 + i, 13 - i, 2, 1]); p(h, [7, 3, 2, 6], [8, 2, 4, 2], [11, 3, 2, 3], [12, 6, 1, 2]); }
    else if (type === 'hammer') { handle(); p(h, [9, 1, 6, 4]); p('#555', [9, 1, 1, 4]); }
    else if (type === 'hoe') { handle(); p(h, [10, 1, 5, 2], [13, 3, 2, 2]); }
    else if (type === 'knife') { p(hd, [2, 11, 4, 3]); for (let i = 0; i < 7; i++) p(h, [6 + i, 10 - i, 2, 2]); p('#eee', [8, 8]); }
    else if (type === 'shears') { p(h, [7, 2, 2, 7], [10, 2, 2, 7]); p(hd, [4, 9, 4, 4], [10, 9, 4, 4]); p('#222', [5, 10, 2, 2], [11, 10, 2, 2]); }
    else if (type === 'rod') { for (let i = 0; i < 13; i++) p(hd, [2 + i, 14 - i]); for (let i = 0; i < 9; i++) p('#ddd', [14, 2 + i]); p(mat === 'bronze' ? h : '#c8372d', [13, 11, 3, 2]); }
    else if (type === 'chisel') { for (let i = 0; i < 6; i++) p(hd, [3 + i, 13 - i, 2, 2]); p('#8a8a92', [9, 4, 2, 2], [10, 3, 2, 2], [11, 2, 2, 2], [12, 1, 2, 2]); }
  });
}
function itemIcon(id) {
  if (iconCache[id]) return iconCache[id];
  const it = ITEMS[id]; let c;
  if (it.block !== undefined && it.key !== 'blast_charge') {
    const b = BLOCKS[it.block];
    if (b.shape === 'cross' || b.shape === 'torch' || b.shape === 'none') c = tileCanvas(b.faces[0]);
    else {
      c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      const top = tileCanvas(b.faces[2]), side = tileCanvas(b.faces[4]), side2 = tileCanvas(b.faces[0]);
      const sy = b.shape === 'slab' ? .5 : b.shape === 'mat' ? .25 : 1;
      x.setTransform(.85, .45, -.85, .45, 16, 1 + (1 - sy) * 14); x.drawImage(top, 0, 0);
      x.setTransform(.85, .45, 0, .95 * sy, 2.4, 8.2 + (1 - sy) * 14); x.drawImage(side, 0, 0); x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, 16, 16);
      x.setTransform(.85, -.45, 0, .95 * sy, 16, 15.4 + (1 - sy) * 14); x.drawImage(side2, 0, 0); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 0, 16, 16);
    }
  } else if (it.key.endsWith('bucket')) { const f = it.key === 'lava_bucket' ? ['#ff7a1e', '#ffd35a'] : it.key === 'water_bucket' ? ['#2f6fd0', '#8fc8ff'] : null; c = pix(p => { p('#6a6e74', [3, 5, 10, 1], [4, 6, 1, 8], [11, 6, 1, 8], [5, 13, 6, 1]); p('#aeb3ba', [5, 6, 6, 7]); p('#8a8f96', [4, 2, 1, 3], [11, 2, 1, 3], [5, 1, 6, 1]); if (f) p(f[0], [5, 6, 6, 3]), p(f[1], [6, 6, 3, 1]); });
  } else if (it.crys) { const cr = CRYS.find(q => q[0] === it.crys), [b0, h0, l0] = [cr[1], cr[2], cr[3]]; c = pix(p => { p(l0, [7, 12, 3, 3], [4, 11, 2, 3], [11, 10, 2, 4]); p(b0, [7, 4, 3, 8], [4, 7, 2, 4], [11, 6, 2, 4]); p(h0, [8, 2, 1, 3], [7, 4, 1, 6], [4, 6, 1, 2], [11, 5, 1, 2]); });
  } else if (it.tool) { const m = it.key.split('_')[0]; c = toolIcon(it.tool.type, m === 'club' || m === 'wood' ? 'wood' : m); }
  else {
    const k = it.key;
    c = pix(p => {
      if (k === 'stick') { for (let i = 0; i < 12; i++) p('#8a6236', [2 + i, 13 - i]); }
      else if (k === 'flint') p('#3a3a42', [5, 4, 6, 8], [4, 6, 1, 5], [11, 5, 2, 5]), p('#6a6a78', [6, 5, 2, 2]);
      else if (k === 'fiber') { for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) p(i % 2 ? '#8fb04a' : '#6f9a3a', [4 + i * 2 + (j > 6 ? 1 : 0), 2 + j]); p('#c9b27a', [3, 8, 10, 2]); }
      else if (k === 'hide') p('#a8774a', [3, 3, 10, 10], [2, 5, 1, 6], [13, 5, 1, 6], [5, 2, 6, 1], [5, 13, 6, 1]), p('#8a5a32', [6, 6, 3, 3]);
      else if (k === 'bone') p('#efe6d2', [4, 7, 8, 2], [2, 5, 3, 3], [2, 9, 3, 2], [11, 5, 3, 3], [11, 9, 3, 2]);
      else if (k === 'coal') p('#222', [4, 5, 8, 7], [5, 4, 5, 9]), p('#555', [6, 6, 2, 1]);
      else if (k.endsWith('ingot')) { const col = k[0] === 'c' ? ['#d0773a', '#f0a060'] : k[0] === 'b' ? ['#a8742c', '#e0b060'] : k[0] === 't' ? ['#a9b0b6', '#e4e8ea'] : k[0] === 'v' ? ['#5a32b0', '#a07cff'] : k[0] === 'g' ? ['#d8a020', '#ffe27a'] : ['#c0c6cc', '#eef2f5']; p(col[0], [2, 7, 12, 5]); p(col[1], [4, 5, 10, 2]); }
      else if (['perch', 'trout', 'sea_bass', 'catfish', 'salmon', 'golden_koi', 'cooked_fish'].includes(k)) { const c = { perch: ['#7a9a4a', '#d8c060'], trout: ['#8a9aa0', '#d88a8a'], sea_bass: ['#5a7a9a', '#c8d8e0'], catfish: ['#5a5040', '#9a8a6a'], salmon: ['#c87050', '#f0b090'], golden_koi: ['#f0b020', '#fff0a0'], cooked_fish: ['#9a5a2a', '#d0904a'] }[k]; p(c[0], [3, 6, 9, 5], [12, 5, 2, 7]); p(c[1], [4, 9, 7, 1]); p('#111', [5, 7, 1, 1]); }
      else if (k === 'bronze_mix') p('#d0773a', [3, 7, 6, 5]), p('#c0c6cc', [9, 8, 4, 4]), p('#a8742c', [5, 5, 6, 3]);
      else if (k === 'wheat_seeds') { for (const [x, y] of [[4, 6], [7, 4], [10, 7], [6, 9], [9, 11], [12, 4]]) p('#c9a63a', [x, y, 2, 2]); }
      else if (k === 'wheat') { for (let i = 0; i < 3; i++) { for (let j = 0; j < 7; j++) p('#b08a30', [5 + i * 3, 8 + j]); p('#e2c25a', [4 + i * 3, 2, 3, 6]); } }
      else if (k === 'dough') p('#efe0c0', [3, 6, 10, 6], [5, 5, 6, 1]), p('#d8c49a', [4, 10, 8, 2]);
      else if (k === 'bread') p('#b8742c', [2, 6, 12, 6], [4, 5, 8, 1]), p('#e0a050', [4, 6, 2, 1], [8, 6, 2, 1], [12, 7, 1, 1]);
      else if (k === 'moss_clump') p('#4c7a2c', [3, 6, 10, 7], [5, 4, 6, 2]), p('#6fa040', [5, 6, 3, 2], [9, 8, 2, 2]);
      else if (k === 'ember_core') p('#ff5a1a', [5, 4, 6, 8], [4, 6, 8, 4]), p('#ffd060', [7, 6, 2, 3]);
      else if (k === 'amethyst') p('#9a52ff', [6, 2, 4, 12], [4, 6, 8, 5]), p('#ecd8ff', [7, 4, 1, 6]);
      else if (k === 'cosmic_pearl') p('#2a1a6a', [5, 3, 6, 10], [3, 5, 10, 6], [4, 4, 8, 8]), p('#5a3ae0', [5, 5, 6, 6], [4, 6, 8, 4]), p('#d040c0', [5, 9, 3, 2], [9, 5, 2, 2]), p('#38d8ff', [9, 8, 2, 2], [6, 5, 2, 1]), p('#ffd040', [7, 7, 2, 2]), p('#ffffff', [5, 4, 2, 1], [11, 10, 1, 1], [4, 9, 1, 1]);
      else if (k === 'voidheart') p('#1a1040', [4, 4, 8, 8]), p('#7a3cff', [5, 5, 6, 6]), p('#38d8ff', [6, 6, 4, 4]), p('#ffffff', [7, 7, 2, 2]), p('#ffc832', [3, 7, 1, 2], [12, 7, 1, 2]);
      else if (k === 'stardust') p('#5a3ad8', [4, 5, 8, 7], [6, 3, 4, 11]), p('#ff5ad8', [5, 6, 2, 2]), p('#ffd84a', [9, 9, 2, 2]), p('#7ae8ff', [8, 5, 1, 1], [6, 10, 1, 1]);
      else if (k === 'cosmic_compass') p('#8a6a1a', [3, 3, 10, 10]), p('#f0c030', [4, 4, 8, 8]), p('#1a1040', [5, 5, 6, 6]), p('#7a3cff', [7, 6, 2, 2], [6, 8, 1, 1]), p('#38d8ff', [8, 7, 1, 4]), p('#ffffff', [7, 8, 1, 1]);
      else if (k === 'snowball') p('#c8d4e0', [4, 5, 8, 7], [5, 4, 6, 9]), p('#f4f8fc', [5, 5, 6, 5], [6, 4, 4, 7]), p('#ffffff', [6, 5, 2, 2]);
      else if (k === 'glow_shard') p('#2fd25a', [6, 2, 4, 12], [4, 6, 8, 5]), p('#d4ffe0', [7, 4, 1, 6]);
      else if (k === 'relic') p('#3fd0c0', [6, 2, 4, 12], [4, 5, 8, 6]), p('#b8fff4', [7, 4, 1, 4]);
      else if (k === 'berries') p('#c8233a', [4, 7, 3, 3], [8, 8, 3, 3], [6, 4, 3, 3], [9, 4, 3, 3]), p('#3f7d2a', [7, 2, 2, 2]);
      else if (k === 'raw_meat') p('#d0505a', [3, 5, 10, 7]), p('#efc0c0', [5, 7, 4, 2]), p('#efe6d2', [12, 6, 2, 2]);
      else if (k === 'cooked_meat') p('#8a4a22', [3, 5, 10, 7]), p('#b8703a', [5, 6, 5, 3]), p('#efe6d2', [12, 6, 2, 2]);
      else if (k === 'bandage') p('#efe6d2', [3, 4, 10, 8]), p('#c9b27a', [3, 7, 10, 2]), p('#c8372d', [7, 5, 2, 6]);
      else if (k === 'door') p('#9c7040', [4, 1, 8, 14]), p('#6a4a2a', [4, 1, 8, 1], [4, 14, 8, 1], [7, 2, 1, 12]), p('#222', [10, 8, 1, 1]);
      else if (k === 'blast_charge') p('#c8372d', [4, 5, 8, 9]), p('#6a2a1a', [4, 8, 8, 2]), p('#ddd', [7, 1, 2, 4]);
      else if (it.armor) { const col = { fiber: '#d8c07a', hide: '#a8774a', copper: '#d0773a', iron: '#c8ced4' }[it.mat], dk = 'rgba(0,0,0,.28)';
        if (it.slot === 0) { p(col, [3, 4, 10, 4], [3, 8, 3, 4], [10, 8, 3, 4], [4, 3, 8, 1]); p(dk, [3, 7, 10, 1]); }
        else if (it.slot === 1) { p(col, [3, 2, 3, 3], [10, 2, 3, 3], [3, 4, 10, 10]); p('#000', [6, 2, 4, 2]); p(dk, [7, 6, 2, 7]); }
        else if (it.slot === 2) { p(col, [4, 2, 8, 3], [4, 5, 3, 9], [9, 5, 3, 9]); p(dk, [4, 4, 8, 1]); }
        else if (it.slot === 3) { p(col, [3, 7, 4, 5], [9, 7, 4, 5], [2, 11, 5, 3], [9, 11, 5, 3]); p(dk, [2, 13, 5, 1], [9, 13, 5, 1]); }
        else { p(col, [4, 6, 7, 6], [5, 3, 1, 3], [7, 2, 1, 4], [9, 3, 1, 3], [11, 7, 2, 3], [4, 12, 6, 2]); p(dk, [4, 11, 7, 1]); } }
      else if (k === 'kelp') { for (let j = 0; j < 13; j++) p(j % 3 ? '#3f8a4a' : '#2f6a3a', [6 + Math.round(Math.sin(j * .7) * 1.5), 1 + j, 2, 1], [9 + Math.round(Math.cos(j * .6) * 1.5), 2 + j, 2, 1]); }
      else if (k === 'jerky') { p('#6a2a1a', [3, 6, 11, 4], [4, 5, 8, 1], [5, 10, 8, 1]); p('#9a4a2a', [5, 7, 5, 1], [8, 8, 4, 1]); }
      else if (k === 'vial' || k === 'water_vial' || k.endsWith('tonic') || k === 'warming_draught' || k === 'healing_salve') {
        const col = { vial: 'rgba(200,230,240,.35)', water_vial: '#3a8ee0', healing_salve: '#d0303a', stamina_tonic: '#e8c030', warming_draught: '#ff7a2a', night_tonic: '#4a6ae0' }[k];
        if (k === 'healing_salve') { p('#c9b27a', [3, 5, 10, 8]); p('#8a6a44', [3, 4, 10, 2]); p(col, [5, 7, 6, 4]); p('#fff', [7, 8, 2, 2]); }
        else { p('#d8e8f0', [6, 2, 4, 2], [5, 5, 6, 1], [4, 6, 1, 7], [11, 6, 1, 7], [5, 13, 6, 1]); p('#8a6236', [6, 1, 4, 1]); p(col, [5, 7, 6, 6]); p('rgba(255,255,255,.55)', [6, 8, 1, 3]); } }
      else if (k.endsWith('_dye')) { const col = { red_dye: '#c8233a', yellow_dye: '#e8c030', blue_dye: '#2f5fd0' }[k]; p(col, [4, 6, 8, 7], [5, 5, 6, 9], [6, 3, 3, 2]); p('rgba(255,255,255,.4)', [6, 7, 2, 2]); }
      else if (k.startsWith('brush')) { p('#6a4a2a', [7, 7, 2, 8]); p('#ddd', [6, 5, 4, 2]); const col = { raise: '#6f9a4a', dig: '#7a5232', smooth: '#5fa0d0', flatten: '#c0b080', paint: '#d04a8a', moss: '#4c7a2c', cracks: '#3a3a3a', chip: '#a8a098' }[it.brush]; p(col, [5, 1, 6, 4]); }
      else p('#f0f', [4, 4, 8, 8]);
    });
  }
  iconCvs[id] = c; return iconCache[id] = c.toDataURL();
}
for (const k of ['mud', 'basalt', 'ash', 'magma', 'jungle_leaves', 'voidsteel_ore', 'glow_ore', 'tin_ore', 'stone', 'dirt', 'grass', 'sand', 'gravel', 'clay', 'sandstone', 'snow', 'log', 'log_x', 'log_z', 'pine_log', 'leaves', 'pine_leaves', 'moss_stone', 'lichen_stone', 'cracked_stone', 'autumn_leaves', 'snow_leaves', 'mushroom', 'coal_ore', 'copper_ore', 'iron_ore', 'gold_ore', 'silver_ore', 'stardust_ore', 'amethyst_ore', 'tallgrass', 'flower_red', 'flower_yellow', 'flower_blue', 'berry_bush', 'bush_empty', 'deadbush', 'cactus', 'roots']) BLOCKS[B[k]].natural = true;
