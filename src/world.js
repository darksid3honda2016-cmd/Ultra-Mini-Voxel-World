// ===== Unified World Voxel Core: sparse chunks, macro 1 m blocks + octree micro tier (to about 1 mm), generation, lighting, meshing, fluids =====
const FACES = [
  { d: [1, 0, 0], c: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], s: .8, uv: p => [1 - p[2], p[1]] },
  { d: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], s: .8, uv: p => [p[2], p[1]] },
  { d: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], s: 1, uv: p => [p[0], 1 - p[2]] },
  { d: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], s: .5, uv: p => [p[0], p[2]] },
  { d: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], s: .65, uv: p => [p[0], p[1]] },
  { d: [0, 0, -1], c: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], s: .65, uv: p => [1 - p[0], p[1]] },
];
const AOV = [.42, .62, .8, 1];
const TW = 1 / ATW, EPS = 1 / 4096;
// lava registers a light only on its top layer and only on a 4x4 grid, so lava lakes stay cheap to light
// a light entry: position, radius s and colour slot h
const mkLight = (x, y, z, id) => { const b = BLOCKS[id], o = b.oreLight; return { x: x + .5, y: y + .5, z: z + .5, s: o ? o.s : b.light, h: o ? o.h : (b.lightHue || 0) }; };
const COSMIC_RG = 448;
// one crystal cluster as tiny cubes on a 16-step grid: a main spike and smaller ones around it, pointing up or hanging down
function crysMicro(seed, down, small, m1, m2) {
  const r = mulberry32(seed), m = new Uint8Array(4096), n = small ? 2 + ((r() * 2) | 0) : 3 + ((r() * 4) | 0);
  for (let k = 0; k < n; k++) { const main = k === 0, bx = main ? 7 + r() * 2 : 3 + r() * 10, bz = main ? 7 + r() * 2 : 3 + r() * 10, tx = (r() - .5) * (main ? .25 : .8), tz = (r() - .5) * (main ? .25 : .8);
    const L = main ? (small ? 8 + r() * 4 : 12 + r() * 4) : 5 + r() * 6, r0 = main ? (small ? 1.8 : 2.8) : 1.2 + r() * 1.1, mat = main || r() < .65 ? m1 : m2;
    for (let t = 0; t < L && t < 16; t++) { const rad = r0 * (1 - t / L) + .4, cx = bx + tx * t, cz = bz + tz * t, yy = down ? 15 - t : t;
      for (let z = Math.max(0, Math.floor(cz - rad)); z <= Math.min(15, Math.ceil(cz + rad)); z++) for (let x = Math.max(0, Math.floor(cx - rad)); x <= Math.min(15, Math.ceil(cx + rad)); x++) {
        const dx = x + .5 - cx, dz = z + .5 - cz; if (Math.max(Math.abs(dx) * .87 + Math.abs(dz) * .5, Math.abs(dz)) <= rad) m[x + z * 16 + yy * 256] = mat; } } }
  return octFromDense(m);
}
const litCell = (id, x, z, up) => !BLOCKS[id].lightSparse || ((x & 3) === 0 && (z & 3) === 0 && !(up !== undefined && BLOCKS[up].lava));
function tileUV(t, u, v) { const u0 = (t % ATW) * TW, v1 = 1 - Math.floor(t / ATW) * TW; return [u0 + EPS + u * (TW - 2 * EPS), v1 - TW + EPS + v * (TW - 2 * EPS)]; }
const ck = (cx, cz) => cx + ',' + cz;
const pk = (x, y, z) => x + ',' + y + ',' + z;
let LIGHT_HOOK = null; // set by light.js on PC: flood-filled sky and block light
const cidx = (x, y, z) => x + z * CS + y * CS * CS;

class LightMap extends Map { set(k, v) { this.ver = (this.ver || 0) + 1; return super.set(k, v); } delete(k) { this.ver = (this.ver || 0) + 1; return super.delete(k); } clear() { this.ver = (this.ver || 0) + 1; super.clear(); } }
// deep layers keep no crypt sites: this stands in for the crypt list there
const NO_SITES = { has: () => true, get: () => null, set() {}, values: () => [] };
class World {
  constructor(seed) {
    this.seed = seed; this.gv = 5; this.nz = makeNoise(seed); this.nc = makeNoise(seed + 101); this.no = makeNoise(seed + 202);
    this.chunks = new Map(); this.edits = new Map(); this.micro = new Map(); this.machines = new Map(); this.chests = new Map(); this.lights = new LightMap();
    this.genChests = new Set(); this.struct = new Map(); this.protect = []; this.fluidQ = new Set(); this.regrow = new Map(); this.charges = new Map();
    this.onDirty = null; this.layer = 0; this.stash = new Map();
  }
  // ---------- terrain shape ----------
  column(x, z) {
    const n = this.nz, c = n.fbm2(x / 380, z / 380, 3), hills = n.fbm2(x / 70 + 31, z / 70, 3), rg = 1 - Math.abs(n.n2(x / 150, z / 150));
    const mMask = sstep(.05, .45, c);
    let h = SEA + 2 + c * 9 + hills * 6 + mMask * rg * rg * 32 + Math.max(0, n.n2(x / 40, z / 40)) * mMask * 6;
    const rv = Math.abs(n.fbm2(x / 260 + 500, z / 260 - 300, 2));
    let river = false;
    if (rv < .05) { const t = sstep(0, 1, rv / .05); const nh = lerp(SEA - 3, h, t); if (nh < h) { h = nh; river = t < .6; } }
    if (this.gv >= 5 && mMask < .5) { const lk = n.fbm2(x / 150 + 77, z / 150 - 210, 2); if (lk > .34) { const t = sstep(.34, .46, lk), nh = lerp(h, SEA - 4 - t * 2, t); if (nh < h) { h = nh; river = river || t > .4; } } } // newer worlds: lakes
    const s1 = this.gv >= 6 && this.seed === 1; let I1 = null; // seed 1 (worlds made from Dec 15 2026 on): islands, see isle1
    if (s1) { I1 = this.isle1(x, z); const land = Math.max(sstep(0, .12, I1.main), sstep(0, .14, I1.win), I1.far), isl = Math.max(I1.main, I1.win) > 0 && I1.far < 1;
      if (isl) { h = Math.max(h, SEA + 3 + Math.abs(hills) * 4); river = false; }
      if (land < 1) { h = lerp(SEA - 7 - Math.abs(hills) * 4, h, land); river = river && land > .9; }
      if (I1.ld < 1) { const t = sstep(.72, 1, I1.ld); h = lerp(SEA - 6 - (1 - I1.ld) * 3, h, t); river = river || t < .6; } }
    let sc = 1, tb = 0, mb = 0; // newer worlds: each seed also sets how big its biomes are and how hot or wet it runs
    if (this.gv !== 1) { const v = this._bv || (this._bv = [.65 + hash3(1, 2, 3, this.seed) * .8, (hash3(4, 5, 6, this.seed) - .5) * .18, (hash3(7, 8, 9, this.seed) - .5) * .18]); sc = v[0]; tb = v[1]; mb = v[2]; }
    let temp = n.fbm2(x / (520 * sc) + 999, z / (520 * sc), 2) + tb; const moist = n.fbm2(x / (480 * sc) - 777, z / (480 * sc), 2) + mb;
    // Christmas wonderland: newer worlds all have one (seed 24 is nothing else); it keeps to dry, snowy ground
    const xm = this.gv >= 5 ? this.xmasF(x, z) : 0;
    if (this.gv >= 6) { // newer worlds keep their climates apart: the land round a wonderland turns cold (tundra, then taiga) before it warms up
      const hl = s1 ? 0 : this.xmasF(x, z, true); if (hl > 0) temp = lerp(temp, Math.min(temp, -.62), hl);
      if (s1) { if (I1.win > -.35 && I1.far < 1) temp = Math.min(temp, lerp(temp, -.7, sstep(-.35, 0, I1.win))); else if (I1.far < 1) temp = Math.max(temp, -.2); } }
    if (xm > .5) {
      if (h < SEA + 2 && !river) h = lerp(h, SEA + 2 + Math.abs(hills) * 3, sstep(.5, .8, xm));
      if (this.seed === 24 && h > SEA + 30) h = SEA + 30 + (h - SEA - 30) * .4;
      return { h: Math.floor(clamp(h, 3, WH - 6)), bio: 'xmas', temp: Math.min(temp, -.2), moist, river, xm };
    }
    let bio = 'plains', vol = 0;
    if (s1 && I1.vd < 1) { // seed 1's giant volcano: a wide cone up to the sky limit with a lava-filled crater
      vol = 1 - I1.vd; const crater = vol > .9 ? (vol - .9) * 130 : 0; h = Math.floor(clamp(Math.max(h, SEA + 2 + 34 * Math.pow(vol, 1.5) - crater), 3, WH - 6));
      return { h, bio: 'volcanic', temp, moist, river: false, vol };
    }
    if (this.gv !== 1) { // newer worlds: volcanic peaks, low swamps and hot jungles
      const v = n.n2(x / (340 * sc) + 222, z / (340 * sc) - 88);
      if (temp > .05 && v > .52 && !river && !(s1 && I1.far < 1)) { vol = sstep(.52, .82, v); const cone = vol * vol * 26, rim = vol > .82 ? (vol - .82) * 90 : 0; h = Math.max(h, SEA + 3 + cone - rim); bio = 'volcanic'; }
      else if (moist > .2 && temp > -.15 && c < .1 && !(s1 && h < SEA - 3)) { h = lerp(h, SEA + .6 + hills * 1.6, sstep(.2, .32, moist) * .9); bio = 'swamp'; }
      else if (temp > .16 && moist > .1 && c < .25) bio = 'jungle';
    }
    h = Math.floor(clamp(h, 3, WH - 6));
    if (bio !== 'plains') { if (bio === 'swamp' && h <= SEA - 3) bio = 'beach'; return { h, bio, temp, moist, river, vol }; }
    if (this.gv >= 6) { // temperature first, so snow never sits next to sand: tundra, taiga, then the warm biomes (cold shores stay snowy)
      bio = h > SEA + 25 ? 'mountain' : temp < -.44 ? 'tundra' : temp < -.3 ? 'taiga' : h <= SEA + 1 ? 'beach' : temp > .26 && moist < .05 ? 'desert' : moist > .1 ? 'forest' : 'plains';
      return { h, bio, temp, moist, river };
    }
    if (h > SEA + 25) bio = 'mountain'; else if (h <= SEA + 1) bio = 'beach'; else if (temp > .26 && moist < .05) bio = 'desert'; else if (moist > .1) bio = 'forest'; else if (temp < -.44) bio = 'tundra'; else if (temp < -.3) bio = 'taiga';
    // (the giant crystal fields biome was removed on Dec 12 at the user's request; giantSite now never finds a site)
    return { h, bio, temp, moist, river };
  }
  biomeAt(x, z) { return this.column(Math.floor(x), Math.floor(z)).bio; }
  // how strongly (0 to 1) a spot is Christmas wonderland. Every newer world has a big wonderland 220 to 480 blocks from the
  // centre, with its direction, distance, size and outline set by the seed, plus smaller ones scattered further out.
  // Seed 24 is Christmas everywhere.
  xmasF(x, z, halo) {
    if (this.seed === 24) return halo ? 0 : 1;
    if (this.gv >= 6 && this.seed === 1) { const I = this.isle1(x, z); return halo ? 0 : sstep(.3, .55, I.win) * (1 - I.far); } // seed 1: the wonderland is the winter island's heart
    const S = this.seed, a = hash3(31, 7, 5, S) * 6.2832, D = 220 + hash3(9, 31, 2, S) * 260, R = 72 + hash3(3, 3, 41, S) * 46, n = this.nz;
    const d = Math.hypot(x - Math.cos(a) * D, z - Math.sin(a) * D) / (R * (1 + .32 * n.n2(x / 45 + 71, z / 45 - 13)));
    const v = n.n2(x / 420 + 3331, z / 420 - 1717);
    if (halo) return Math.max(d < 1 ? 1 : d > 2.3 ? 0 : (2.3 - d) / 1.3, v > .6 ? 1 : v > .42 ? (v - .42) / .18 : 0); // how cold the land round it runs
    let f = d < .82 ? 1 : d > 1 ? 0 : (1 - d) / .18;
    if (v > .6) f = Math.max(f, Math.min(1, (v - .6) / .07));
    return f;
  }
  // seed 1 map: a big island round the centre with a giant volcano (east) beside a lake (south), a winter island 60 to 100
  // blocks of sea away to the north-west, open ocean round both, and ordinary land again past about 1200 blocks out
  isle1(x, z) {
    const n = this.nz, wob = 1 + .14 * n.n2(x / 90 + 41, z / 90 - 7) + .06 * n.n2(x / 30, z / 30 + 19);
    return { main: 1 - Math.hypot(x, z * 1.1) / (430 * wob), win: 1 - Math.hypot(x + 500, z + 420) / (190 * wob), far: sstep(1150, 1300, Math.hypot(x, z)),
      vd: Math.hypot(x - 175, z + 60) / 150, ld: Math.hypot(x - 15, z - 150) / (62 * (1 + .12 * n.n2(x / 25, z / 25))) };
  }
  // ---------- access ----------
  chunkAt(x, z) { return this.chunks.get(ck(Math.floor(x / CS), Math.floor(z / CS))); }
  get(x, y, z) {
    if (y < 0) return B.deepstone; if (y >= WH) return this.layer ? B.deepstone : B.air;
    const c = this.chunks.get(ck(Math.floor(x / CS), Math.floor(z / CS)));
    if (!c) return B.stone;
    return c.d[cidx(x - c.cx * CS, y, z - c.cz * CS)];
  }
  loaded(x, z) { return this.chunks.has(ck(Math.floor(x / CS), Math.floor(z / CS))); }
  topAt(x, z) { const c = this.chunkAt(x, z); if (!c) return -1; return this.layer ? WH - 1 : c.hm[(x - c.cx * CS) + (z - c.cz * CS) * CS]; }
  skyAt(x, y, z) { const t = this.topAt(x, z); if (y > t) return 1; return Math.max(0, 1 - (t - y + 1) * .17); }
  lightGrid() { const L = this.lights; if (this._lgv === L.ver && this._lg) return this._lg; const g = new Map(); for (const e of L.values()) { const k = (Math.floor(e.x / 16) & 0xffff) * 65536 + (Math.floor(e.z / 16) & 0xffff); let a = g.get(k); if (!a) g.set(k, a = []); a.push(e); } this._lgv = L.ver; return this._lg = g; }
  blockLightAt(x, y, z) { let m = 0; const g = this.lightGrid(), bx = Math.floor(x / 16), bz = Math.floor(z / 16); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = g.get(((bx + i) & 0xffff) * 65536 + ((bz + j) & 0xffff)); if (a) for (const e of a) { if (Math.abs(e.x - x) > e.s || Math.abs(e.z - z) > e.s || Math.abs(e.y - y) > e.s) continue; const d = Math.hypot(e.x - x, e.y - y, e.z - z); if (d < e.s) m = Math.max(m, 1 - d / e.s); } } return m; }
  set(x, y, z, id, opt = {}) {
    if (y < 0 || y >= WH) return false;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS), c = this.chunks.get(ck(cx, cz)); if (!c) return false;
    const lx = x - cx * CS, lz = z - cz * CS, i = cidx(lx, y, lz), old = c.d[i];
    if (old === id) return false;
    c.d[i] = id;
    const key = ck(cx, cz); let e = this.edits.get(key); if (!e) this.edits.set(key, e = new Map()); e.set(i, id);
    const k = pk(x, y, z);
    if (old === B.micro && !opt.keepMicro) this.micro.delete(k);
    if (BLOCKS[old].light || BLOCKS[old].oreLight) this.lights.delete(k);
    if (BLOCKS[id].light && litCell(id, x, z, this.get(x, y + 1, z))) this.lights.set(k, mkLight(x, y, z, id));
    // opening a wall next to ore lets that ore glow into the space
    let oreLit = false; if (!isOpq(id)) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const n = this.get(x + dx, y + dy, z + dz), q = pk(x + dx, y + dy, z + dz); if (BLOCKS[n].oreLight && !this.lights.has(q)) { this.lights.set(q, mkLight(x + dx, y + dy, z + dz, n)); oreLit = true; } }
    if ((old === B.chest || old === B.barrel || old === B.crate) && id !== old) { const it = this.chests.get(k); this.chests.delete(k); this.genChests.delete(k); if (opt.onSpill && it) opt.onSpill(it); }
    // heightmap
    const hi = lx + lz * CS; const blocks = id2 => isOpq(id2) || id2 === B.micro;
    if (blocks(id) && y > c.hm[hi]) c.hm[hi] = y;
    else if (!blocks(id) && y === c.hm[hi]) { let t = y - 1; while (t >= 0 && !blocks(c.d[cidx(lx, t, lz)])) t--; c.hm[hi] = t; }
    this.markDirty(cx, cz, lx, lz, BLOCKS[old].light || BLOCKS[id].light || BLOCKS[old].oreLight || oreLit);
    if (LIGHT_HOOK) LIGHT_HOOK.edit(this, x, y, z, old, id);
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const n = this.get(x + dx, y + dy, z + dz); if (isLiquid(n)) this.fluidQ.add(pk(x + dx, y + dy, z + dz)); }
    return true;
  }
  markDirty(cx, cz, lx, lz, wide) {
    const r = wide ? 1 : 0, m = (a, b) => { const c = this.chunks.get(ck(a, b)); if (c) c.dirty = true; };
    m(cx, cz);
    if (wide) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) m(cx + a, cz + b); return; }
    if (lx === 0) m(cx - 1, cz); if (lx === CS - 1) m(cx + 1, cz); if (lz === 0) m(cx, cz - 1); if (lz === CS - 1) m(cx, cz + 1);
    if (lx === 0 && lz === 0) m(cx - 1, cz - 1); if (lx === CS - 1 && lz === CS - 1) m(cx + 1, cz + 1); if (lx === 0 && lz === CS - 1) m(cx - 1, cz + 1); if (lx === CS - 1 && lz === 0) m(cx + 1, cz - 1);
  }
  // ---------- micro tier (octree, down to about 1 mm) ----------
  getMicro(x, y, z) { return this.micro.get(pk(x, y, z)); }
  // paint box b (block-local, aligned to the cell size) with id inside block (x, y, z); 0 carves it away
  setMicroBox(x, y, z, b, id) {
    const cur = this.get(x, y, z), k = pk(x, y, z);
    const root = cur === B.micro ? (this.getMicro(x, y, z) || 0) : (cur === B.air || isLiquid(cur)) ? 0 : cur;
    const n = octPaint(root, 0, 0, 0, 1, b, id, OCT_MAX);
    if (n === root) return false; if (this.genMicro) this.genMicro.delete(k);
    if (typeof n === 'number') { this.micro.delete(k); this.set(x, y, z, n || B.air); return true; }
    this.micro.set(k, n);
    if (cur !== B.micro) this.set(x, y, z, B.micro, { keepMicro: true });
    else { const c = this.chunkAt(x, z); if (c) { c.dirty = true; this.markDirty(c.cx, c.cz, x - c.cx * CS, z - c.cz * CS); } }
    return true;
  }
  // ---------- generation ----------
  // Terrain, caves, plants, trees and hidden rooms for one chunk. Pure (seed in, blocks out), so it also runs inside
  // the background world builder (a Web Worker); generate() then adds edits, structures, heights and lights.
  genCore(cx, cz) {
    if (this.layer > 0) return this.genDeep(cx, cz);
    const d = new Uint8Array(CS * CS * WH), cols = [], chests = [];
    const ox = cx * CS, oz = cz * CS, n = this.nc, o = this.no, S = this.seed;
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const wx = ox + lx, wz = oz + lz, col = this.column(wx, wz); cols.push(col); const h = col.h;
      const deepOK = h > SEA + 3;
      for (let y = 0; y < WH; y++) {
        let id = B.air;
        if (y <= 1) id = B.deepstone; // no unbreakable floor: digging through it opens the next layer down
        else if (y <= h) {
          const dp = h - y;
          if (col.bio === 'crystal') id = dp < 4 ? (dp === 0 && hash3(wx, 2, wz, S + 31) < .22 ? B.basalt : B.shardrock) : B.stone;
          else if (col.bio === 'xmas') id = dp === 0 ? (h >= SEA ? B.snow : B.gravel) : dp < 4 ? B.dirt : B.stone;
          else if (col.bio === 'desert') id = dp < 3 ? B.sand : dp < 8 ? B.sandstone : B.stone;
          else if (col.bio === 'volcanic') id = dp === 0 ? (hash3(wx, 1, wz, S + 9) < .3 ? B.ash : B.basalt) : dp < 6 ? B.basalt : B.stone;
          else if (col.bio === 'swamp') id = dp < 2 ? (h >= SEA ? (o.n2(wx / 5, wz / 5) > .15 ? B.mud : B.grass) : B.mud) : dp < 4 ? B.clay : dp < 6 ? B.dirt : B.stone;
          else if (col.bio === 'beach') id = dp < 3 ? (h < SEA - 1 && o.n2(wx / 9, wz / 9) > .3 ? B.gravel : (h <= SEA && o.n2(wx / 7 + 9, wz / 7) > .45 ? B.clay : B.sand)) : dp < 5 ? B.dirt : B.stone;
          else if (col.bio === 'mountain') id = dp === 0 ? (h > SEA + 33 && !(this.gv >= 6 && col.temp > .15) ? B.snow : (hash3(wx, 0, wz, S + 5) < .3 ? B.lichen_stone : B.stone)) : B.stone;
          else id = dp === 0 ? (h >= SEA ? (col.bio === 'tundra' ? B.snow : B.grass) : (col.river && o.n2(wx / 6, wz / 6) > .2 ? B.clay : B.sand)) : dp < 4 ? B.dirt : B.stone;
          // depth layers: common ore high up, metals in the middle, the rarest ore in dark deepstone at the bottom
          if (id === B.stone && y > 1 && y < 8 + Math.floor(o.n2(wx / 13, wz / 13) * 3)) id = B.deepstone;
          if ((id === B.stone || id === B.deepstone) && y > 1) {
            const deep = id === B.deepstone;
            if (!deep && y > 14 && y < 56 && o.n3(wx / 5, y / 5, wz / 5) > .62) id = B.coal_ore;
            else if (!deep && y > 9 && y < 40 && o.n3(wx / 4 + 100, y / 4, wz / 4) > .7) id = B.copper_ore;
            else if (!deep && y > 7 && y < 34 && o.n3(wx / 4 - 170, y / 4 + 40, wz / 4 + 60) > .72) id = B.tin_ore;
            else if (y < 30 && o.n3(wx / 4 - 410, y / 4 + 70, wz / 4 - 250) > .785 && o.n2(wx / 44 + 51, wz / 44 - 13) > .2) id = B.silver_ore;
            else if (y < 18 && o.n3(wx / 4 + 730, y / 4 - 30, wz / 4 + 380) > .8 && o.n2(wx / 46 - 61, wz / 46 + 17) > .25) id = B.gold_ore;
            else if (y < 22 && o.n3(wx / 4 + 150, y / 4 + 260, wz / 4 - 520) > .81 && o.n2(wx / 52 + 33, wz / 52 - 71) > .3) id = B.emerald_ore; // rare, deep, in a few regions
            else if (y < 26 && o.n3(wx / 4 + 200, y / 4, wz / 4) > (y < 14 ? .68 : .73)) id = B.iron_ore;
            else if (y < 16 && o.n3(wx / 3 + 520, y / 3, wz / 3 - 80) > .8 && o.n2(wx / 48 + 77, wz / 48 - 31) > .45) id = B.glow_ore;
            else if (y < 22 && o.n3(wx / 3 - 610, y / 3, wz / 3 + 140) > .8 && o.n2(wx / 52 - 9, wz / 52 + 23) > .35) id = B.amethyst_ore;
            else if (deep && y < 7 && o.n3(wx / 2.5 - 333, y / 2.5, wz / 2.5 + 91) > .88 && o.n2(wx / 40 + 7, wz / 40 - 5) > .5) id = B.voidsteel_ore;
            else if (!deep && o.n3(wx / 11 + 300, y / 9, wz / 11) > .7) id = B.gravel;
            else if (!deep && y < 30 && o.n3(wx / 10 + 400, y / 8, wz / 10) > .74) id = B.clay;
          }
          if (y >= 2 && (dp > 2 || deepOK)) {
            const a = n.n3(wx / 28, y / 17, wz / 28), b = n.n3(wx / 28 + 50, y / 17, wz / 28 + 50);
            let cave = a * a + b * b < .011;
            if (!cave && y < h - 8) cave = n.n3(wx / 46 + 90, y / 26, wz / 46) > .6;
            if (cave) id = y <= 5 ? (this.gv >= 3 && o.n2(wx / 70 + 13, wz / 70 - 41) > .15 ? B.lava : B.water) : B.air;
          }
        } else if (y <= SEA) id = y === SEA && col.bio === 'xmas' ? B.ice : B.water;
        d[cidx(lx, y, lz)] = id;
      }
    }
    const st = (lx, y, lz, id, onlyAir) => { if (lx < 0 || lz < 0 || lx >= CS || lz >= CS || y < 1 || y >= WH) return; const i = cidx(lx, y, lz); if (onlyAir && d[i] !== B.air && !BLOCKS[d[i]].cutout) return; d[i] = id; };
    const at = (lx, y, lz) => d[cidx(lx, y, lz)];
    // new worlds: caves never open under or beside the sea, so no water hangs over a cave when the world loads
    if (this.gv >= 3) {
      const eh = new Map(), nh = (wx, wz) => { const k = wx * 65536 + wz; let v = eh.get(k); if (v === undefined) { v = this.column(wx, wz).h; eh.set(k, v); } return v; };
      for (let y = 6; y <= SEA; y++) for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
        const i = cidx(lx, y, lz); if (d[i] !== B.air) continue;
        let wet = y < SEA && isLiquid(d[cidx(lx, y + 1, lz)]);
        for (let k = 0; k < 4 && !wet; k++) { const qx = lx + (k === 0 ? 1 : k === 1 ? -1 : 0), qz = lz + (k === 2 ? 1 : k === 3 ? -1 : 0);
          if (qx >= 0 && qz >= 0 && qx < CS && qz < CS) wet = isLiquid(d[cidx(qx, y, qz)]); else wet = y > nh(ox + qx, oz + qz); }
        if (wet) d[i] = B.stone;
      }
    }
    // surface top index per column before decoration
    const top = new Int16Array(CS * CS);
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { let y = WH - 1; while (y > 0 && (at(lx, y, lz) === B.air || isLiquid(at(lx, y, lz)))) y--; top[lx + lz * CS] = y; }
    // moss and lichen on cave floors and ceilings
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { const col = cols[lx + lz * CS]; for (let y = 3; y < top[lx + lz * CS] - 3; y++) { if (at(lx, y, lz) !== B.stone) continue; const ab = at(lx, y + 1, lz), be = at(lx, y - 1, lz); if ((ab === B.air || be === B.air) && hash3(ox + lx, y, oz + lz, S + 9) < .22 + col.moist * .3) d[cidx(lx, y, lz)] = B.moss_stone; } }
    // vegetation
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const wx = ox + lx, wz = oz + lz, col = cols[lx + lz * CS], y = top[lx + lz * CS], s = at(lx, y, lz), r = hash3(wx, 7, wz, S), r2 = hash3(wx, 3, wz, S + 1);
      const pc = o.n2(wx / 96 + 41, wz / 96 - 77) > .32, pq = pc ? hashQ(wx, wz, S + 501) : 1; // only some stretches of coast are pearl coasts; pearls on them are rare, scattered finds
      if (pc && at(lx, y + 1, lz) === B.water && at(lx, y + 2, lz) === B.water && s === B.sand && pq < .0035) { st(lx, y + 1, lz, pq < .0008 ? B.pearl_cluster_w : B.pearl_node_w); continue; }
      if (pc && s === B.sand && y >= SEA && y <= SEA + 3 && at(lx, y + 1, lz) === B.air && pq < .0012) { st(lx, y + 1, lz, B.pearl_node); continue; }
      if (at(lx, y + 1, lz) === B.water && at(lx, y + 2, lz) === B.water && (s === B.sand || s === B.gravel || s === B.clay || s === B.dirt)) { if (r < .14) { st(lx, y + 1, lz, B.seagrass); if (r < .04 && at(lx, y + 3, lz) === B.water) st(lx, y + 2, lz, B.seagrass); } continue; }
      if (at(lx, y + 1, lz) !== B.air) continue;
      const inner = lx >= 2 && lx <= 13 && lz >= 2 && lz <= 13;
      if (col.bio === 'crystal') { if (s === B.shardrock && r < .022) st(lx, y + 1, lz, r < .01 ? B.crystal_void : B.crystal_frost); continue; }
      if (col.bio === 'jungle' && s === B.grass) {
        if (lx >= 3 && lx <= 12 && lz >= 3 && lz <= 12 && r < .05) { this.jungleTree(st, at, lx, y + 1, lz, r2); st(lx, y, lz, B.roots); continue; }
        if (inner && r < .09) { this.oakTree(st, lx, y + 1, lz, r2, B.jungle_leaves); continue; }
        if (r < .55) st(lx, y + 1, lz, r2 < .5 ? B.fern : B.tallgrass); else if (r < .57) st(lx, y + 1, lz, B.flower_red); else if (r < .575) st(lx, y + 1, lz, B.berry_bush);
        continue;
      }
      if (col.bio === 'swamp' && (s === B.grass || s === B.mud)) {
        const wet = at(lx + (lx < 15 ? 1 : -1), y, lz) === B.water || at(lx, y, lz + (lz < 15 ? 1 : -1)) === B.water;
        if (inner && s === B.grass && r < .025) { this.oakTree(st, lx, y + 1, lz, r2, B.leaves, true); if (this.gv >= 5 && hash3(wx, y, wz, 4041) < .07) this.beeNest(st, at, lx, y + 1, lz, wx, wz); continue; }
        if (wet && r < .35) { st(lx, y + 1, lz, B.reeds); if (r < .12) st(lx, y + 2, lz, B.reeds); }
        else if (r < .3) st(lx, y + 1, lz, s === B.mud ? B.reeds : B.tallgrass);
        continue;
      }
      if (col.bio === 'volcanic') { if (this.gv >= 3 && col.vol > .9 && lx > 0 && lz > 0 && lx < CS - 1 && lz < CS - 1 && top[lx + 1 + lz * CS] >= y && top[lx - 1 + lz * CS] >= y && top[lx + (lz + 1) * CS] >= y && top[lx + (lz - 1) * CS] >= y) { st(lx, y, lz, B.lava); continue; } if (s === B.basalt && r < .012) st(lx, y + 1, lz, B.deadbush); continue; }
      if (col.bio === 'xmas') { // snowy pines, little candy canes and the odd present (the decorated groves come from xmas.js)
        if (s !== B.snow) continue;
        if (inner && r < .024) { this.pineTree(st, lx, y + 1, lz, r2, r2 < .55 ? B.snow_leaves : B.pine_leaves); continue; }
        if (r < .031) st(lx, y + 1, lz, B.candy_cane); else if (r < .0318) st(lx, y + 1, lz, [B.gift_red, B.gift_blue, B.gift_green][(r2 * 3) | 0]);
        continue;
      }
      if (s === B.grass || s === B.snow) {
        const forest = col.bio === 'forest', pine = col.bio === 'taiga' || col.bio === 'tundra' || col.bio === 'mountain' || col.temp < -.15;
        const tc = forest ? .045 : col.bio === 'taiga' || col.bio === 'tundra' ? .03 : col.bio === 'mountain' ? .012 : .005;
        if (inner && r < tc) { // autumn groves in some forests, snowy and bare trees on snow
          const aut = forest && o.n2(wx / 90 + 300, wz / 90 - 120) > .05;
          if (pine && s === B.snow && r2 < .35) { if (r2 < .14) this.oakTree(st, lx, y + 1, lz, r2, B.autumn_snow_leaves); else this.bareTree(st, at, lx, y + 1, lz, r2); } else if (pine) this.pineTree(st, lx, y + 1, lz, r2, s === B.snow ? B.snow_leaves : B.pine_leaves);
          else { this.oakTree(st, lx, y + 1, lz, r2, aut ? B.autumn_leaves : B.leaves); if (this.gv >= 5 && hash3(wx, y, wz, 4041) < (forest ? .06 : col.bio === 'plains' ? .35 : 0)) this.beeNest(st, at, lx, y + 1, lz, wx, wz); }
          if (aut) for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-2, 0]]) if (hash3(wx + dx, y, wz + dz, 15) < .45 && at(lx + dx, y + 1, lz + dz) === B.air && at(lx + dx, y, lz + dz) === B.grass) st(lx + dx, y + 1, lz + dz, B.mushroom);
          st(lx, y, lz, B.roots); if (y > 2) st(lx, y - 1, lz, B.roots); continue; }
        if (s === B.snow) continue;
        if (forest && inner && r2 < .006) { const ax = r < .5, L = 3 + (r2 * 1000 | 0) % 2; let ok = true; for (let k = 0; k < L; k++) { const a = ax ? lx + k : lx, b = ax ? lz : lz + k; if (a >= CS || b >= CS || top[a + b * CS] !== y || at(a, y + 1, b) !== B.air) ok = false; } if (ok) { for (let k = 0; k < L; k++) st(ax ? lx + k : lx, y + 1, ax ? lz : lz + k, ax ? B.log_x : B.log_z); continue; } }
        const g = forest ? .32 : .22;
        const GV = World.GV || (World.GV = [B.tallgrass, B.tallgrass, B.tallgrass, B.grass_short, B.grass_short, B.grass_wild, B.grass_tall]);
        if (col.bio === 'plains' && r < .7 && hash3(wx >> 3, 0, wz >> 3, 88) < .07) st(lx, y + 1, lz, B.wheat_field); // wild wheat patches
        else if (r < g + tc) st(lx, y + 1, lz, GV[(hash3(wx, y, wz, 77) * GV.length) | 0]);
        else if (r < g + tc + .03) st(lx, y + 1, lz, [B.flower_red, B.flower_yellow, B.flower_blue, B.flower_white][(r2 * 4) | 0]);
        else if (r < g + tc + .036) st(lx, y + 1, lz, B.berry_bush);
        else if (r < g + tc + .05) st(lx, y + 1, lz, [B.clover, B.weeds, B.leafy_plant, B.fern][(r2 * 4) | 0]);
        else if (r < g + tc + .058) st(lx, y + 1, lz, r2 < .45 ? B.pebbles : r2 < .7 || !forest ? B.rock_small : B.moss_patch);
        if (this.gv >= 5 && inner && r2 > .996 && (forest || col.bio === 'plains')) { this.boulder(st, at, lx, y, lz, r); continue; }
      } else if (this.gv >= 5 && s === B.sand && col.bio !== 'desert' && y >= SEA && y <= SEA + 3 && inner && r < .012) { this.palmTree(st, at, lx, y + 1, lz, r2); continue;
      } else if (s === B.sand && col.bio === 'desert') {
        if (r < .007) { const hh = 1 + ((r2 * 3) | 0); for (let k = 1; k <= hh; k++) st(lx, y + k, lz, B.cactus); }
        else if (r < .025) st(lx, y + 1, lz, B.deadbush);
      }
    }
    // hidden chamber
    if (hash3(cx, 0, cz, S + 33) < .06) {
      const cyb = 8 + ((hash3(cx, 1, cz, S) * 12) | 0); let solid = true; for (let k = 0; k < 4; k++) if (top[4 + 4 * CS + k * 3] < cyb + 8) solid = false;
      if (solid) {
        for (let x = 4; x <= 11; x++) for (let z = 4; z <= 11; z++) for (let y = cyb; y <= cyb + 5; y++) {
          const wall = x === 4 || x === 11 || z === 4 || z === 11 || y === cyb || y === cyb + 5;
          st(x, y, z, wall ? (hash3(x, y, z, S) < .4 ? B.moss_stone : hash3(x, y, z, S + 1) < .2 ? B.cracked_stone : B.cobble) : B.air);
        }
        for (let x = 5; x <= 10; x++) for (let z = 5; z <= 10; z++) st(x, cyb + 1, z, (x + z) % 2 ? B.planks : B.cobble);
        for (let y = cyb + 2; y <= cyb + 4; y++) { st(5, y, 5, B.log); st(10, y, 10, B.log); }
        st(7, cyb + 2, 7, B.chest); chests.push(pk(ox + 7, cyb + 2, oz + 7));
      }
    }
    // crystal nodes: rare glowing clusters on open ground, more of them in caves (deep caves favour void crystal)
    if ((this.gv || 1) >= 3) {
      const CK = ['ember', 'frost', 'verdant', 'storm', 'void'], rest = id => id !== B.air && !BLOCKS[id].liquid && !BLOCKS[id].cutout;
      // surface crystals grow in small scattered clusters: a few 12-block cells get a cluster centre, and columns near it may sprout one
      const ccl = (wx, wz) => { const cx = Math.floor(wx / 12), cz = Math.floor(wz / 12); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const gx = cx + a, gz = cz + b; if (hashQ(gx, gz, S + 511) > .04) continue;
        const d = Math.hypot(wx + .5 - (gx * 12 + 2 + hashQ(gx, gz, S + 512) * 8), wz + .5 - (gz * 12 + 2 + hashQ(gx, gz, S + 513) * 8)); if (d < 2.8 && hashQ(wx, wz, S + 514) < .7 - d * .2) return true; } return false; };
      for (let lz = 1; lz < CS - 1; lz++) for (let lx = 1; lx < CS - 1; lx++) {
        const wx = ox + lx, wz = oz + lz, r = hashQ(wx, wz, S + 91), tp = top[lx + lz * CS];
        if (tp > SEA && ccl(wx, wz)) { const y = tp + 1, bio = cols[lx + lz * CS].bio; if (tp > SEA && y < WH - 1 && at(lx, y, lz) === B.air && rest(at(lx, tp, lz))) st(lx, y, lz, B['crystal_' + (bio === 'volcanic' || bio === 'desert' ? 'ember' : bio === 'tundra' || bio === 'taiga' || bio === 'mountain' ? 'frost' : bio === 'jungle' || bio === 'swamp' || bio === 'forest' ? 'verdant' : 'storm')]); }
        else if (hashQ(wx, wz, S + 502) > .9988 && tp > 10) { for (let y = 3; y < 12; y++) if (at(lx, y, lz) === B.water && at(lx, y + 1, lz) === B.water && rest(at(lx, y - 1, lz))) { st(lx, y, lz, B.pearl_cluster_w); break; } }
        else if (r < .018 && tp > 12) { for (let y = 3 + ((hashQ(wx, wz, S + 92) * (tp - 11)) | 0); y > 2; y--) if (at(lx, y, lz) === B.air && rest(at(lx, y - 1, lz))) { const q = hash3(wx, y, wz, S + 93); st(lx, y, lz, B['crystal_' + (y < 16 && q < .45 ? 'void' : CK[(q * 4) | 0])]); break; } }
      }
    }
    this.cosmicCarve(cx, cz, d);
    return { d, chests };
  }
  // ---------- deep layers ----------
  // Below the first world sit endless layers of the same height. Each is all rock: caves and caverns carry on
  // through them, ore gets richer the deeper you go, lava pools sit on the lowest floors, and old vaults and
  // ruined halls turn up in the dark. The top and bottom rows stay solid so layers never leak into each other.
  // ---------- the cosmic well: a rare sky-lit shaft that opens into a glowing cavern around the Cosmic Tree ----------
  // One chance per 448 m square, never near spawn. Everything is worked out from the seed, so any chunk can build its part.
  // ---------- giant crystal formations: a huge central spire, leaning satellite spires and a dark rock mound ----------
  // One chance per 44 m cell inside the crystal fields. Worked out from the seed, so any chunk can build its part.
  giantSite(rx, rz) {
    const m = this._gsc || (this._gsc = new Map()), key = rx * 65536 + rz; if (m.has(key)) return m.get(key);
    const S = this.seed, G = 36, r = mulberry32((hash3(rx, 41, rz, S + 951) * 4294967296) >>> 0); let s = null;
    const X = rx * G + 9 + ((r() * (G - 18)) | 0), Z = rz * G + 9 + ((r() * (G - 18)) | 0);
    if (r() < .85) { const c = this.column(X, Z); let ok = c.bio === 'crystal';
      for (let a = 0; a < 6 && ok; a++) { const q = this.column(Math.round(X + Math.cos(a * 1.047) * 7), Math.round(Z + Math.sin(a * 1.047) * 7)); if (q.bio !== 'crystal' || Math.abs(q.h - c.h) > 4) ok = false; }
      if (ok) {
        const PAL = [['azure', 'sapphire', 'violet'], ['violet', 'rose', 'sapphire'], ['emerald', 'azure', 'amber'], ['rose', 'amber', 'violet'], ['sapphire', 'azure', 'emerald'], ['amber', 'rose', 'emerald'], ['azure', 'violet', 'sapphire']];
        const pal = PAL[(r() * PAL.length) | 0], y0 = c.h + 1, sp = [], big = .75 + r() * .25;
        const MH = Math.min(WH - 3 - y0, 28 + r() * 14) * big, MR = 3 + r() * 2.5 * big, lx = (r() - .5) * .22, lz = (r() - .5) * .22;
        sp.push([X + .5, y0 - 2, Z + .5, lx, 1, lz, MH + 2, MR, 0]);
        const n = 6 + ((r() * 5) | 0);
        for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * .6, d = MR * (.7 + r() * .7), tilt = .35 + r() * .5, L = (6 + r() * 12) * big, R = 1 + r() * 1.7;
          sp.push([X + .5 + Math.cos(a) * d, y0 - 1, Z + .5 + Math.sin(a) * d, Math.cos(a) * tilt, 1, Math.sin(a) * tilt, L, R, r() < .55 ? 0 : 1 + ((r() * 2) | 0)]); }
        for (let i = 0, k = 5 + ((r() * 4) | 0); i < k; i++) { const a = r() * 6.283, d = MR + 4 + r() * 10; sp.push([X + .5 + Math.cos(a) * d, y0 - 1, Z + .5 + Math.sin(a) * d, (r() - .5) * .8, 1, (r() - .5) * .8, (3 + r() * 8) * big, .8 + r() * 1.1, 1 + ((r() * 2) | 0)]); }
        for (const q of sp) { const l = Math.hypot(q[3], q[4], q[5]); q[3] /= l; q[4] /= l; q[5] /= l; }
        s = { X, Z, y0, pal: pal.map(k => B['giant_' + k]), sp, MR, RB: MR + 3.5 + r() * 2, ext: MR + 27 };
      } }
    m.set(key, s); return s;
  }
  giantFill(cx, cz, d) {
    if ((this.gv || 1) < 5 || this.layer) return;
    const G = 36, ox = cx * CS, oz = cz * CS, rx = Math.floor((ox + 8) / G), rz = Math.floor((oz + 8) / G), o = this.no;
    const at = (x, y, z) => d[cidx(x, y, z)], put = (x, y, z, id) => { if (y > 0 && y < WH - 1) d[cidx(x, y, z)] = id; };
    // hexagonal spires that taper to a point
    const spire = (q, id) => { const [px, py, pz, dx, dy, dz, L, R] = q;
        const ex = px + dx * L, ez = pz + dz * L, x0 = Math.max(ox, Math.floor(Math.min(px, ex) - R - 1)), x1 = Math.min(ox + CS - 1, Math.ceil(Math.max(px, ex) + R + 1)), z0 = Math.max(oz, Math.floor(Math.min(pz, ez) - R - 1)), z1 = Math.min(oz + CS - 1, Math.ceil(Math.max(pz, ez) + R + 1));
        if (x0 > x1 || z0 > z1) return;
        let ux = -dz, uz = dx, uy = 0, ul = Math.hypot(ux, uz); if (ul < 1e-3) { ux = 1; uz = 0; ul = 1; } ux /= ul; uz /= ul; const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
        const y0 = Math.max(1, Math.floor(py - 1)), y1 = Math.min(WH - 2, Math.ceil(py + dy * L + 1));
        for (let wz = z0; wz <= z1; wz++) for (let wx = x0; wx <= x1; wx++) for (let y = y0; y <= y1; y++) {
          const qx = wx + .5 - px, qy = y + .5 - py, qz = wz + .5 - pz, t = qx * dx + qy * dy + qz * dz; if (t < 0 || t > L) continue;
          const rx2 = qx - dx * t, ry2 = qy - dy * t, rz2 = qz - dz * t, a1 = rx2 * ux + rz2 * uz, b1 = rx2 * vx + ry2 * vy + rz2 * vz, f = t / L;
          const rr = R * (f < .72 ? 1 - f * .12 : .91 * (1 - f) / .28), hx = Math.max(Math.abs(a1), Math.abs(a1 * .5 + b1 * .866), Math.abs(a1 * .5 - b1 * .866));
          if (hx <= rr + .25) put(wx - ox, y, wz - oz, id);
        } };
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = this.giantSite(rx + a, rz + b); if (!s || Math.abs(s.X - ox - 8) > s.ext + 8 || Math.abs(s.Z - oz - 8) > s.ext + 8) continue;
      // the dark rock mound the spires grow out of
      for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { const wx = ox + lx, wz = oz + lz, dr = Math.hypot(wx + .5 - s.X - .5, wz + .5 - s.Z - .5), RB = s.RB * (1 + .18 * o.n2(wx / 5 + 30, wz / 5 - 11));
        if (dr > RB) continue; const top = s.y0 - 1 + Math.round(Math.sqrt(1 - (dr / RB) * (dr / RB)) * 3.2 + o.n2(wx / 3, wz / 3) * .8);
        for (let y = s.y0 - 3; y <= top; y++) if (y > 0 && y < WH - 1 && (at(lx, y, lz) === B.air || BLOCKS[at(lx, y, lz)].cutout || y < s.y0)) put(lx, y, lz, hash3(wx, y, wz, 77) < .2 ? B.basalt : B.shardrock); }
      for (const q of s.sp) spire(q, s.pal[q[8]]); }
    // small lone crystal spires scattered across the field, kept inside this chunk
    for (let i = 0; i < 3; i++) { const S = this.seed + 960 + i, lx = 3 + ((hash3(cx, i, cz, S) * 10) | 0), lz = 3 + ((hash3(cz, i, cx, S + 1) * 10) | 0); if (hash3(cx, 7, cz, S + 2) > .55) continue;
      const c = this.column(ox + lx, oz + lz); if (c.bio !== 'crystal' || at(lx, c.h + 1, lz) !== B.air) continue;
      const L = 4 + hash3(lx, 1, lz, S + 3) * 6, tx = (hash3(lx, 3, lz, S + 5) - .5) * .5, tz = (hash3(lx, 4, lz, S + 6) - .5) * .5, l = Math.hypot(tx, 1, tz);
      spire([ox + lx + .5, c.h, oz + lz + .5, tx / l, 1 / l, tz / l, L, .8 + hash3(lx, 2, lz, S + 4) * .6], B['giant_' + GIANT[(hash3(cx, 5, cz, S + 7) * GIANT.length) | 0][0]]); }
  }
  cosmicSite(rx, rz) {
    const m = this._cos || (this._cos = new Map()), key = rx * 65536 + rz; if (m.has(key)) return m.get(key);
    let s = null; const S = this.seed, RG = COSMIC_RG;
    for (let tr = 0; tr < 4 && !s; tr++) { // a few tries per square to find high, dry ground
      const X = rx * RG + 80 + ((hash3(rx, 8 + tr * 3, rz, S + 702) * (RG - 160)) | 0), Z = rz * RG + 80 + ((hash3(rx, 9 + tr * 3, rz, S + 703) * (RG - 160)) | 0);
      if (Math.hypot(X, Z) < 220) continue;
      const c = this.column(X, Z); let ok = c.h >= SEA + 7 && c.bio !== 'beach' && c.bio !== 'swamp' && c.bio !== 'volcanic';
      for (let a = 0; a < 8 && ok; a++) { const q = this.column(Math.round(X + Math.cos(a * .785) * 26), Math.round(Z + Math.sin(a * .785) * 26)); if (q.h < SEA + 3 || q.bio === 'volcanic') ok = false; }
      if (ok) { const yF = 5, yT = Math.min(c.h - 6, yF + 28); s = { X, Z, H: c.h, yF, yT, RC: 26, k: hash3(rx, 10, rz, S + 704) }; s.tree = this.cosmicTree(s); }
    }
    m.set(key, s); return s;
  }
  cosmicNear(x, z) { // nearest cosmic well, looking two squares out in every direction
    const RG = COSMIC_RG, rx = Math.floor(x / RG), rz = Math.floor(z / RG); let best = null, bd = 1e9;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const s = this.cosmicSite(rx + a, rz + b); if (s) { const d = Math.hypot(s.X - x, s.Z - z); if (d < bd) { bd = d; best = s; } } }
    return best;
  }
  // the Cosmic Tree as solid shapes: a twisting trunk, spreading roots, rising branches and round leaf clusters
  cosmicTree(s) {
    const r = mulberry32((s.k * 1e9) | 0), caps = [], X = s.X + .5, Z = s.Z + .5, y0 = s.yF + 1, TH = Math.max(12, Math.min(21, s.yT - s.yF - 7)), W = B.cosmic_wood;
    const sp = t => [X + Math.sin(t * 3.1 + s.k * 6) * 2.4 * t, y0 + t * TH, Z + Math.cos(t * 2.6 + s.k * 6) * 2.4 * t];
    for (let i = 0; i < 12; i++) { const a = sp(i / 12), b = sp((i + 1) / 12); caps.push([...a, ...b, 3 - i * .17, 3 - (i + 1) * .17, W]); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + r() * .5, len = 7 + r() * 6; let p = [X, y0 + 1.8, Z];
      for (let j = 0; j < 3; j++) { const f = (j + 1) / 3, aa = a + Math.sin(j * 2 + i) * .25, q = [X + Math.cos(aa) * len * f, y0 + 1.5 - f * 1.7, Z + Math.sin(aa) * len * f]; caps.push([...p, ...q, 1.7 - j * .4, 1.3 - j * .35, W]); p = q; } }
    const ends = [];
    for (let i = 0; i < 8; i++) { const t = .45 + i / 8 * .5, base = sp(t), a = i * 2.4 + r() * .6, len = 6 + r() * 5 * (1.2 - t), rise = 2 + r() * 3;
      const mid = [base[0] + Math.cos(a) * len * .55, base[1] + rise * .75, base[2] + Math.sin(a) * len * .55], end = [base[0] + Math.cos(a + .35) * len, base[1] + rise, base[2] + Math.sin(a + .35) * len];
      caps.push([...base, ...mid, 1.3, .95, W], [...mid, ...end, .95, .6, W]); ends.push(end, mid); }
    const top = sp(1), leaves = [[top[0], top[1] + 1.5, top[2], 5.2]];
    ends.forEach((e, i) => leaves.push([e[0], e[1] + (i % 2 ? .5 : 1.2), e[2], i % 2 ? 2.6 + r() : 3.4 + r() * 1.3]));
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const c of caps) { x0 = Math.min(x0, c[0] - 3, c[3] - 3); x1 = Math.max(x1, c[0] + 3, c[3] + 3); z0 = Math.min(z0, c[2] - 3, c[5] - 3); z1 = Math.max(z1, c[2] + 3, c[5] + 3); }
    for (const l of leaves) { x0 = Math.min(x0, l[0] - l[3] - 1); x1 = Math.max(x1, l[0] + l[3] + 1); z0 = Math.min(z0, l[2] - l[3] - 1); z1 = Math.max(z1, l[2] + l[3] + 1); }
    return { caps, leaves, x0, x1, z0, z1 };
  }
  cosmicCarve(cx, cz, d) {
    const RG = COSMIC_RG, ox = cx * CS, oz = cz * CS, rx = Math.floor((ox + 8) / RG), rz = Math.floor((oz + 8) / RG);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = this.cosmicSite(rx + a, rz + b); if (s && Math.abs(s.X - ox - 8) < s.RC * 1.2 + 12 && Math.abs(s.Z - oz - 8) < s.RC * 1.2 + 12) this.cosmicFill(s, ox, oz, d); }
  }
  cosmicCeil(s) { // ceiling height of the open space over each column (the shaft runs up to the sky), or -1 for solid rock
    const o = this.no, { X, Z, yF, yT, RC } = s;
    return (wx, wz) => { const dx = wx - X, dz = wz - Z, r = Math.hypot(dx, dz), R = RC * (1 + .14 * o.n2(wx / 11 + 70, wz / 11 - 30)), RS = 5.5 + 1.5 * o.n2(wx / 7 - 20, wz / 7 + 9);
      if (r < RS) return WH; return r < R ? Math.floor(yF + (yT - yF) * Math.pow(1 - r * r / (R * R), .45)) : -1; };
  }
  cosmicFill(s, ox, oz, d) {
    const S = this.seed, { yF, H } = s, ceil = this.cosmicCeil(s), CA = new Int16Array(18 * 18);
    for (let lz = -1; lz <= CS; lz++) for (let lx = -1; lx <= CS; lx++) CA[lx + 1 + (lz + 1) * 18] = ceil(ox + lx, oz + lz);
    const cA = (lx, lz) => CA[lx + 1 + (lz + 1) * 18], open = (lx, y, lz) => y > yF && y <= cA(lx, lz);
    const set = (lx, y, lz, id) => { if (lx >= 0 && lz >= 0 && lx < CS && lz < CS && y >= 1 && y < WH) d[cidx(lx, y, lz)] = id; };
    // carve the cavern and shaft, lay a glowing moss floor over solid rock
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { const c = cA(lx, lz); if (c < 0) continue;
      for (let y = 1; y < yF; y++) { const i = cidx(lx, y, lz); if (!isOpq(d[i])) d[i] = B.stone; }
      d[cidx(lx, yF, lz)] = B.cosmic_moss; for (let y = yF + 1; y <= Math.min(c, WH - 1); y++) d[cidx(lx, y, lz)] = B.air; }
    // walls and ceiling: glowing moss, the cosmic ores, and vines hanging from above
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      let m = cA(lx, lz); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) m = Math.max(m, cA(lx + a, lz + b)); if (m < 0) continue;
      const wx = ox + lx, wz = oz + lz, yMax = Math.min(m + 1, H - 2, WH - 2);
      for (let y = yF + 1; y <= yMax; y++) { if (open(lx, y, lz)) continue; const i = cidx(lx, y, lz); if (!isOpq(d[i])) continue;
        const below = open(lx, y - 1, lz); if (!(below || open(lx, y + 1, lz) || open(lx + 1, y, lz) || open(lx - 1, y, lz) || open(lx, y, lz + 1) || open(lx, y, lz - 1))) continue;
        const h = hash3(wx, y, wz, S + 712);
        d[i] = h < .3 ? B.cosmic_moss : h < .345 ? B.amethyst_ore : h < .37 ? B.stardust_ore : h < .38 ? B.voidheart_ore : h < .405 ? B.glow_ore : d[i];
        if (below && hash3(wx, y, wz, S + 713) < .14) { const L = 2 + ((hash3(wx, y, wz, S + 714) * 7) | 0); for (let k = 1; k <= L && open(lx, y - k, lz) && d[cidx(lx, y - k, lz)] === B.air; k++) d[cidx(lx, y - k, lz)] = B.cosmic_vine; } } }
    // the Cosmic Tree: leaves first, then wood through them
    const T = s.tree;
    if (T.x1 >= ox && T.x0 < ox + CS && T.z1 >= oz && T.z0 < oz + CS) {
      for (const [x, y, z, R] of T.leaves) for (let lz = Math.max(0, Math.floor(z - R - oz)); lz <= Math.min(CS - 1, Math.ceil(z + R - oz)); lz++) for (let lx = Math.max(0, Math.floor(x - R - ox)); lx <= Math.min(CS - 1, Math.ceil(x + R - ox)); lx++)
        for (let yy = Math.max(yF + 1, Math.floor(y - R)); yy <= Math.min(WH - 2, Math.ceil(y + R)); yy++) { const wx = ox + lx, wz = oz + lz, q = hash3(wx, yy, wz, S + 715);
          const dd = Math.hypot(wx + .5 - x, (yy + .5 - y) * 1.25, wz + .5 - z); if (dd < R * (.78 + q * .3) && q > .1 && d[cidx(lx, yy, lz)] === B.air) d[cidx(lx, yy, lz)] = B.cosmic_leaves; }
      for (const [ax, ay, az, bx, by, bz, ra, rb, id] of T.caps) { const R = Math.max(ra, rb) + .5, vx = bx - ax, vy = by - ay, vz = bz - az, vv = vx * vx + vy * vy + vz * vz || 1;
        for (let lz = Math.max(0, Math.floor(Math.min(az, bz) - R - oz)); lz <= Math.min(CS - 1, Math.ceil(Math.max(az, bz) + R - oz)); lz++) for (let lx = Math.max(0, Math.floor(Math.min(ax, bx) - R - ox)); lx <= Math.min(CS - 1, Math.ceil(Math.max(ax, bx) + R - ox)); lx++)
          for (let yy = Math.max(1, Math.floor(Math.min(ay, by) - R)); yy <= Math.min(WH - 2, Math.ceil(Math.max(ay, by) + R)); yy++) {
            const px = ox + lx + .5 - ax, py = yy + .5 - ay, pz = oz + lz + .5 - az, t = Math.max(0, Math.min(1, (px * vx + py * vy + pz * vz) / vv));
            if (Math.hypot(px - vx * t, py - vy * t, pz - vz * t) < ra + (rb - ra) * t) set(lx, yy, lz, id); } }
      for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) for (let y = yF + 3; y < WH - 1; y++) if (d[cidx(lx, y, lz)] === B.cosmic_leaves && d[cidx(lx, y - 1, lz)] === B.air && hash3(ox + lx, y, oz + lz, S + 716) < .12) {
        const L = 1 + ((hash3(ox + lx, y, oz + lz, S + 717) * 5) | 0); for (let k = 1; k <= L && d[cidx(lx, y - k, lz)] === B.air; k++) d[cidx(lx, y - k, lz)] = B.cosmic_vine; }
    }
    // floor flora
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { const i = cidx(lx, yF + 1, lz); if (d[i] !== B.air || d[cidx(lx, yF, lz)] !== B.cosmic_moss || cA(lx, lz) < yF + 2) continue;
      const h = hash3(ox + lx, yF + 1, oz + lz, S + 718); if (h < .1) d[i] = B.cosmic_fern; else if (h < .135) d[i] = B.cosmic_bloom; }
  }
  // real crystals: clusters of tiny cubes (6.25 cm) on the floor, under the ceiling, under branches and among the roots.
  // Built when the chunk loads and dropped when it unloads, unless a player has carved one.
  cosmicCrystals(c, cx, cz, e) {
    const RG = COSMIC_RG, ox = cx * CS, oz = cz * CS, rx = Math.floor((ox + 8) / RG), rz = Math.floor((oz + 8) / RG), d = c.d, S = this.seed;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = this.cosmicSite(rx + a, rz + b); if (!s || Math.abs(s.X - ox - 8) > s.RC * 1.2 + 12 || Math.abs(s.Z - oz - 8) > s.RC * 1.2 + 12) continue;
      const ceil = this.cosmicCeil(s), gm = this.genMicro || (this.genMicro = new Set());
      for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { const wx = ox + lx, wz = oz + lz, cl = ceil(wx, wz); if (cl < 0) continue; const near = Math.hypot(wx - s.X, wz - s.Z) < 13;
        for (let y = s.yF + 1; y <= Math.min(cl, s.H - 3, WH - 2); y++) { const i = cidx(lx, y, lz); if (d[i] !== B.air && d[i] !== B.cosmic_fern) continue;
          const dn = d[cidx(lx, y - 1, lz)], up = d[cidx(lx, y + 1, lz)], h = hash3(wx, y, wz, S + 720);
          let dir = 0, small = false;
          if (up === B.cosmic_wood && h < .3) { dir = -1; small = true; }
          else if (y === s.yF + 1 && isOpq(dn) && h < (near ? .14 : .04)) dir = 1;
          else if (isOpq(up) && up !== B.cosmic_wood && h < .035) dir = -1;
          if (!dir) continue; const k = pk(wx, y, wz); if (e && e.has(i)) continue;
          let m = this.micro.get(k);
          if (!m) { const v = hash3(wx, y, wz, S + 721) < .5; m = crysMicro((h * 4e9) | 0, dir < 0, small, v ? B.astral_crystal : B.void_crystal, v ? B.void_crystal : B.astral_crystal); if (typeof m === 'number') continue; this.micro.set(k, m); gm.add(k); (c.gm || (c.gm = [])).push(k); }
          d[i] = B.micro; if (hash3(wx, y, wz, S + 722) < .5) this.lights.set(k, mkLight(wx, y, wz, B.astral_crystal)); } } }
  }
  genDeep(cx, cz) {
    const d = new Uint8Array(CS * CS * WH), chests = [], ox = cx * CS, oz = cz * CS, n = this.nc, o = this.no, S = this.seed, L = this.layer;
    const GATE = .2, VS = .8, VR = .1, GL = .79, GR = .03, IR = .6, IRR = .04, CU = .68, TN = .72, CO = .62;
    const Y0 = -L * WH, rich = Math.min(1, L / 12), big = .55 - Math.min(.06, L * .006), lavaBias = .25 - Math.min(.45, L * .05);
    // smooth fields (caves, caverns, rock type, mineral seams) are sampled every 4 blocks and blended between,
    // which makes a deep chunk about as quick to build as a surface one
    const G = 4, NX = CS / G + 1, NY = WH / G + 1, F = [0, 1, 2, 3, 4].map(() => new Float32Array(NX * NX * NY));
    for (let gz = 0; gz < NX; gz++) for (let gx = 0; gx < NX; gx++) for (let gy = 0; gy < NY; gy++) {
      const wx = ox + gx * G, wz = oz + gz * G, yy = Y0 + gy * G, i = (gy * NX + gz) * NX + gx;
      F[0][i] = n.n3(wx / 28, yy / 17, wz / 28); F[1][i] = n.n3(wx / 28 + 50, yy / 17, wz / 28 + 50); F[2][i] = n.n3(wx / 46 + 90, yy / 26, wz / 46);
      F[3][i] = o.n3(wx / 24 + 700, yy / 16, wz / 24); F[4][i] = o.n3(wx / 9 - 40, yy / 7, wz / 9 + 40);
    }
    const v = new Float32Array(5), lerpF = (lx, y, lz) => {
      const fx = lx / G, fy = y / G, fz = lz / G, x0 = Math.min(NX - 2, fx | 0), y0 = Math.min(NY - 2, fy | 0), z0 = Math.min(NX - 2, fz | 0), tx = fx - x0, ty = fy - y0, tz = fz - z0;
      const i00 = (y0 * NX + z0) * NX + x0, i01 = i00 + NX, i10 = i00 + NX * NX, i11 = i10 + NX;
      for (let k = 0; k < 5; k++) { const f = F[k], a = f[i00] + (f[i00 + 1] - f[i00]) * tx, b = f[i01] + (f[i01 + 1] - f[i01]) * tx, c = f[i10] + (f[i10 + 1] - f[i10]) * tx, e = f[i11] + (f[i11 + 1] - f[i11]) * tx;
        const p = a + (b - a) * tz, q = c + (e - c) * tz; v[k] = p + (q - p) * ty; }
    };
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const wx = ox + lx, wz = oz + lz, pool = o.n2(wx / 60 + L * 7.3, wz / 60 - L * 3.1) > lavaBias;
      for (let y = 0; y < WH; y++) {
        const yy = Y0 + y; let id = B.deepstone; lerpF(lx, y, lz);
        if (y >= 2 && y <= WH - 4 && (v[0] * v[0] + v[1] * v[1] < .013 || v[2] > big)) { d[cidx(lx, y, lz)] = y <= 4 ? (pool ? B.lava : B.water) : B.air; continue; }
        const rk = v[3];
        if (rk > .66) id = B.obsidian; else if (rk > .4) id = B.basalt; else if (rk < -.52) id = B.stone;
        // ore only forms inside mineral seams, which keeps the deep layers quick to build
        if (v[4] > GATE) {
          if (L >= 3 && o.n3(wx / 3 - 1207, yy / 3 + 33, wz / 3 + 655) > .85 - rich * .005 && hash3(wx >> 1, yy >> 1, wz >> 1, 1207) < .14) id = B.voidheart_ore;
          else if (o.n3(wx / 2.5 + 911, yy / 2.5 - 17, wz / 2.5 - 444) > .95 - rich * .015) id = B.stardust_ore;
          else if (o.n3(wx / 2.5 - 333, yy / 2.5, wz / 2.5 + 91) > VS - rich * VR) id = B.voidsteel_ore;
          else if (o.n3(wx / 3 + 520, yy / 3, wz / 3 - 80) > GL - rich * GR) id = B.glow_ore;
          else if (o.n3(wx / 3 - 610, yy / 3, wz / 3 + 140) > .8 - rich * .03) id = B.amethyst_ore;
          else if (o.n3(wx / 4 + 730, yy / 4 - 30, wz / 4 + 380) > .8 - rich * .02) id = B.gold_ore;
          else if (o.n3(wx / 4 - 410, yy / 4 + 70, wz / 4 - 250) > .79 - rich * .02) id = B.silver_ore;
          else if (o.n3(wx / 4 + 200, yy / 4, wz / 4) > IR - rich * IRR) id = B.iron_ore;
          else if (o.n3(wx / 4 + 100, yy / 4, wz / 4) > CU) id = B.copper_ore;
          else if (o.n3(wx / 4 - 170, yy / 4 + 40, wz / 4 + 60) > TN) id = B.tin_ore;
          else if (o.n3(wx / 5, yy / 5, wz / 5) > CO) id = B.coal_ore;
        } else if (rk < -.3 && o.n3(wx / 11 + 300, yy / 9, wz / 11) > .7) id = B.gravel;
        d[cidx(lx, y, lz)] = id;
      }
    }
    const st = (lx, y, lz, id, onlyAir) => { if (lx < 0 || lz < 0 || lx >= CS || lz >= CS || y < 2 || y > WH - 4) return; const i = cidx(lx, y, lz); if (onlyAir && d[i] !== B.air) return; d[i] = id; };
    const at = (lx, y, lz) => d[cidx(lx, y, lz)], solid = id => id !== B.air && !BLOCKS[id].liquid && !BLOCKS[id].cutout;
    // crystal clusters on cave floors: void and ember crystal grow best this deep
    const CK = ['void', 'void', 'ember', 'ember', 'frost', 'verdant', 'storm'];
    for (let lz = 1; lz < CS - 1; lz++) for (let lx = 1; lx < CS - 1; lx++) for (let y = 3; y < WH - 4; y++) {
      if (at(lx, y, lz) !== B.air || !solid(at(lx, y - 1, lz))) continue;
      const r = hashQ(ox + lx, oz + lz, S + 93 + (Y0 + y) * 7919); if (r < .014) st(lx, y, lz, B['crystal_' + CK[(r / .014 * CK.length) | 0]]); 
    }
    // a ruined hall: broken brick pillars standing in a cavern
    if (hash3(cx, L, cz, S + 71) < .09) {
      for (let k = 0; k < 7; k++) { const lx = 2 + ((hash3(cx, k, cz, S + 72 + L) * 12) | 0), lz = 2 + ((hash3(cz, k, cx, S + 73 + L) * 12) | 0);
        for (let y = 3; y < WH - 6; y++) if (at(lx, y, lz) === B.air && solid(at(lx, y - 1, lz))) { const hgt = 2 + ((hash3(lx, y, lz, S + k) * 4) | 0);
          for (let t = 0; t < hgt; t++) st(lx, y + t, lz, t === hgt - 1 ? B.cracked_bricks : hash3(lx, y + t, lz, S + 5) < .3 ? B.mossy_bricks : B.stone_bricks, true); break; } }
    }
    // a sealed vault with a chest, lit by crystal lamps
    if (hash3(cx, L, cz, S + 33) < .07) {
      const cyb = 6 + ((hash3(cx, L + 1, cz, S) * (WH - 22)) | 0), lamp = B['lamp_' + (L % 2 ? 'void' : 'ember')];
      for (let x = 4; x <= 11; x++) for (let z = 4; z <= 11; z++) for (let y = cyb; y <= cyb + 5; y++) {
        const wall = x === 4 || x === 11 || z === 4 || z === 11 || y === cyb || y === cyb + 5;
        st(x, y, z, wall ? (hash3(x, y + Y0, z, S) < .35 ? B.mossy_bricks : hash3(x, y + Y0, z, S + 1) < .2 ? B.cracked_bricks : B.stone_bricks) : B.air);
      }
      for (let x = 5; x <= 10; x++) for (let z = 5; z <= 10; z++) st(x, cyb + 1, z, (x + z) % 2 ? B.obsidian : B.stone_bricks);
      if (lamp !== undefined) { st(5, cyb + 2, 5, lamp); st(10, cyb + 2, 10, lamp); }
      st(7, cyb + 2, 7, B.chest); chests.push(pk(ox + 7, cyb + 2, oz + 7));
    }
    return { d, chests };
  }
  // switch which layer is live: the current layer's changes are put aside and the other layer's come back
  setLayer(L, extra) {
    const keys = ['edits', 'micro', 'machines', 'chests', 'genChests', 'struct', 'fluidQ', 'regrow', 'charges', 'crops', 'protect', '_dg', '_dgBoss', 'bees'];
    if (this.genMicro) { for (const k of this.genMicro) this.micro.delete(k); this.genMicro.clear(); }
    const cur = Object.assign({}, extra); for (const k of keys) cur[k] = this[k]; this.stash.set(this.layer, cur);
    const nx = this.stash.get(L) || null; this.stash.delete(L);
    const def = { genChests: () => new Set(), fluidQ: () => new Set(), protect: () => [], _dg: () => L ? NO_SITES : new Map(), _dgBoss: () => new Map() };
    for (const k of keys) this[k] = nx && nx[k] !== undefined ? nx[k] : def[k] ? def[k]() : new Map();
    if (L && !nx) this._dg = NO_SITES;
    this.chunks = new Map(); this.lights = new LightMap(); this._lg = null; this.layer = L; this.gid = 0;
    return nx;
  }
  generate(cx, cz, pre) {
    const g = pre || this.genCore(cx, cz), d = g.d, ox = cx * CS, oz = cz * CS, hm = new Int16Array(CS * CS);
    for (const k of g.chests) this.genChests.add(k);
    const c = { cx, cz, d, hm, dirty: true, mesh: null, wmesh: null };
    const st = (lx, y, lz, id, onlyAir) => { if (lx < 0 || lz < 0 || lx >= CS || lz >= CS || y < 1 || y >= WH) return; const i = cidx(lx, y, lz); if (onlyAir && d[i] !== B.air && !BLOCKS[d[i]].cutout) return; d[i] = id; };
    // structures (adventure maps)
    const sl = this.struct.get(ck(cx, cz)); if (sl) for (const s of sl) st(s[0] - ox, s[1], s[2] - oz, s[3]);
    // persistent edits
    const e = this.edits.get(ck(cx, cz)); if (!this.layer) this.cosmicCrystals(c, cx, cz, e); if (e) for (const [i, id] of e) d[i] = id;
    // heightmap + register emitters
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { let y = WH - 1; while (y >= 0 && !(isOpq(d[cidx(lx, y, lz)]) || d[cidx(lx, y, lz)] === B.micro)) y--; hm[lx + lz * CS] = y; }
    for (let i = 0; i < d.length; i++) { const L = BLOCKS[d[i]].light; if (L) { const lx = i % CS, lz = ((i / CS) | 0) % CS, y = (i / (CS * CS)) | 0; if (litCell(d[i], ox + lx, oz + lz, y + 1 < WH ? d[i + CS * CS] : 0)) this.lights.set(pk(ox + lx, y, oz + lz), mkLight(ox + lx, y, oz + lz, d[i])); } }
    // ores open to a cave or the surface glow (a capped number per chunk keeps meshing quick)
    { let n = 0; for (let i = 0; i < d.length && n < 28; i++) { if (!BLOCKS[d[i]].oreLight) continue; const lx = i % CS, lz = ((i / CS) | 0) % CS, y = (i / (CS * CS)) | 0;
      let open = false; for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = lx + dx, Y = y + dy, Z = lz + dz; if (X < 0 || Z < 0 || X >= CS || Z >= CS || Y < 0 || Y >= WH) continue; if (!isOpq(d[cidx(X, Y, Z)])) { open = true; break; } }
      if (open && hash3(ox + lx, y, oz + lz, 61) < (BLOCKS[d[i]].giant ? .09 : .75)) { this.lights.set(pk(ox + lx, y, oz + lz), mkLight(ox + lx, y, oz + lz, d[i])); n++; } } }
    this.chunks.set(ck(cx, cz), c);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const nb = this.chunks.get(ck(cx + a, cz + b)); if (nb) nb.dirty = true; }
    return c;
  }
  // Big old oak (newer worlds): a thick 2x2 trunk that flares into roots, twists as it climbs, and splits into
  // branches that each end in a round clump of leaves, so the canopy reads as several lumpy masses, not one box.
  bigOak(st, x, y, z, r, lf) {
    const H = (a, b2) => hash3(x * 7 + a, y + b2, z * 13 - a, 4401), h = 7 + ((r * 4) | 0), base = Math.ceil(h * .45);
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], lean = D[(H(1, 0) * 4) | 0];
    for (let k = 0; k < base; k++) for (const [a, b2] of [[0, 0], [1, 0], [0, 1], [1, 1]]) st(x + a, y + k, z + b2, B.log);
    let tx = x + (H(2, 0) < .5 ? 0 : 1), tz = z + (H(3, 0) < .5 ? 0 : 1);
    for (let k = base; k < h; k++) { if (k === Math.floor(h * .72)) { st(tx, y + k, tz, B.log); tx += lean[0]; tz += lean[1]; } st(tx, y + k, tz, B.log); }
    // roots spread from each side of the trunk
    for (const [dx, dz] of D) { const n = 1 + ((H(dx + 5, dz) * 2.4) | 0), side = H(dx + 9, dz + 9) < .5 ? 0 : 1;
      for (let i = 1; i <= n; i++) { const rx = dx > 0 ? x + 1 + i : dx < 0 ? x - i : x + side, rz = dz > 0 ? z + 1 + i : dz < 0 ? z - i : z + side; st(rx, y - (i > 1 ? 1 : 0), rz, dx ? B.log_x : B.log_z); } }
    const blob = (cx, cy, cz, rad) => { const R2 = rad * rad + .6; for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { const d2 = dx * dx + dz * dz + dy * dy * 1.6; if (d2 > R2 || (d2 > R2 - 2.2 && H(dx * 5 + cx, dy * 3 + dz + cz) < .42)) continue; st(cx + dx, cy + dy, cz + dz, lf, true); } };
    const nb = 3 + ((H(4, 0) * 2) | 0);
    for (let i = 0; i < nb; i++) { const d = D[(i + ((H(6, 0) * 4) | 0)) % 4], len = 2 + ((H(i, 7) * 2) | 0), sy = y + base + 1 + ((i * (h - base - 1)) / nb | 0);
      let bx = tx, by = sy, bz = tz; for (let s2 = 1; s2 <= len; s2++) { bx += d[0]; bz += d[1]; if (s2 % 2 === 0) by++; st(bx, by, bz, d[0] ? B.log_x : B.log_z); }
      blob(bx, by + 1, bz, 2.1 + H(i, 3) * .6); }
    blob(tx, y + h, tz, 2.6);
  }
  oakTree(st, x, y, z, r, lf = B.leaves, vines = false) {
    if (this.gv >= 4 && !vines && lf !== B.jungle_leaves && x >= 3 && x <= 11 && z >= 3 && z <= 11 && hash3(x, y, z, 77 + this.seed % 97) < .6) return this.bigOak(st, x, y, z, r, lf);
    const h = 4 + ((r * 3) | 0);
    for (let k = 0; k < h; k++) st(x, y + k, z, B.log);
    for (let dy = h - 2; dy <= h + 1; dy++) { const rad = dy >= h ? 1 : 2; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) { if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy === h + 1 || hash3(x + dx, dy, z + dz, 5) < .5)) continue; st(x + dx, y + dy, z + dz, lf, true); } }
    if (vines || lf === B.jungle_leaves) for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) { const n = (hash3(x + dx, y, z + dz, 11) * 4) | 0; for (let k = 1; k <= n; k++) st(x + dx, y + h - 2 - k, z + dz, B.vine, true); }
  }
  // a wild bee nest on the side of an oak trunk, just under the leaves (bees.js gives it bees and honey)
  beeNest(st, at, x, y, z, wx, wz) {
    if (B.bee_nest_0 === undefined) return;
    for (let dy = 11; dy >= 1; dy--) for (const [tx, tz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { if (at(x + tx, y + dy, z + tz) !== B.log) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + tx + dx, nz = z + tz + dz; if (nx < 0 || nz < 0 || nx >= CS || nz >= CS) continue;
        if (at(nx, y + dy, nz) !== B.air || !BLOCKS[at(nx, y + dy + 1, nz)].leafy) continue;
        st(nx, y + dy, nz, B.bee_nest_0 + ((hash3(wx, y + dy, wz, 4042) * 3) | 0)); return; } }
  }
  jungleTree(st, at, x, y, z, r) {
    const h = 9 + ((r * 5) | 0);
    for (let k = 0; k < h; k++) st(x, y + k, z, B.log);
    for (let dy = h - 2; dy <= h + 1; dy++) { const rad = dy === h + 1 ? 1 : dy === h - 2 ? 2 : 3; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) { if (dx * dx + dz * dz > rad * rad + 1) continue; st(x + dx, y + dy, z + dz, B.jungle_leaves, true); } }
    const by = y + h - 5, bd = hash3(x, y, z, 12) < .5 ? 1 : -1; st(x + bd, by, z, B.log_x); st(x + bd * 2, by, z, B.log_x); for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) st(x + bd * 2 + dx, by + 1, z + dz, B.jungle_leaves, true);
    for (const [dx, dz] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2]]) { const n = 1 + ((hash3(x + dx, y, z + dz, 13) * 5) | 0); for (let k = 1; k <= n; k++) st(x + dx, y + h - 2 - k, z + dz, B.vine, true); }
  }
  pineTree(st, x, y, z, r, lf = B.pine_leaves) {
    const h = 6 + ((r * 4) | 0);
    for (let k = 0; k < h; k++) st(x, y + k, z, B.pine_log);
    for (let dy = 2; dy <= h; dy++) { const rad = dy === h ? 0 : Math.max(1, Math.round((h - dy) * .45)) - (dy % 2 ? 0 : 1); for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) { if (Math.abs(dx) + Math.abs(dz) > rad + 1) continue; st(x + dx, y + dy, z + dz, lf, true); } }
    st(x, y + h, z, lf, true); st(x, y + h + 1, z, lf, true);
  }
  // bare winter tree: snow-capped branches, frost crystals round the roots
  bareTree(st, at, x, y, z, r) {
    const h = 5 + ((r * 9) | 0) % 3;
    for (let k = 0; k < h; k++) st(x, y + k, z, B.pine_log); st(x, y + h, z, B.snow_cap, true);
    for (const [lv, dx, dz] of [[1, 1, 0], [2, -1, 0], [3, 0, 1], [1, 0, -1]]) { if (hash3(x + dx, y + lv, z + dz, 14) > .8) continue; const ax = dx ? B.log_x : B.log_z, by = y + h - lv;
      st(x + dx, by, z + dz, ax, true); st(x + dx, by + 1, z + dz, B.snow_cap, true); st(x + 2 * dx, by + 1, z + 2 * dz, ax, true); st(x + 2 * dx, by + 2, z + 2 * dz, B.snow_cap, true); }
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (hash3(x + dx, y, z + dz, 16) < .4 && at(x + dx, y, z + dz) === B.air) st(x + dx, y, z + dz, B.crystal_frost);
  }
  addStructure(list) { for (const s of list) { const key = ck(Math.floor(s[0] / CS), Math.floor(s[2] / CS)); if (!this.struct.has(key)) this.struct.set(key, []); this.struct.get(key).push(s); } }
  unload(key) { const c = this.chunks.get(key); if (!c) return; this.chunks.delete(key); if (c.gm) for (const k of c.gm) if (this.genMicro.has(k)) { this.genMicro.delete(k); this.micro.delete(k); this.lights.delete(k); } for (const [k, e] of this.lights) if (Math.floor(e.x / CS) === c.cx && Math.floor(e.z / CS) === c.cz) this.lights.delete(k); return c; }
  // ---------- collision / selection boxes ----------
  boxes(x, y, z, sel) {
    const id = this.get(x, y, z), b = BLOCKS[id];
    if (id === B.air || (b.liquid && !(sel && (id === B.seagrass || b.shape === 'pearl')))) return null;
    switch (b.shape) {
      case 'cube': return (b.solid || sel) ? [[0, 0, 0, 1, 1, 1]] : null;
      case 'slab': return [[0, 0, 0, 1, .5, 1]];
      case 'mat': return [[0, 0, 0, 1, .18, 1]];
      case 'door': { const T = .16; return id === B.door_cx ? [[0, 0, .42, 1, 1, .58]] : id === B.door_cz ? [[.42, 0, 0, .58, 1, 1]] : id === B.door_ox ? [[0, 0, 0, T, 1, 1]] : [[0, 0, 0, 1, 1, T]]; }
      case 'micro': { const m = this.getMicro(x, y, z); return m ? octBoxes(m) : null; }
      case 'brazier': return [[0, 0, 0, 1, 1, 1]];
      case 'boxes': return (b.solid || sel) ? b.boxes : null;
      default: if (!sel) return null;
        if (b.shape === 'cross') return [[.2, 0, .2, .8, .75, .8]];
        if (b.shape === 'crystal') return [[.12, .05, .12, .88, .85, .88]];
        if (b.shape === 'pearl') return [[.18, 0, .18, .82, .58, .82]];
        if (b.shape === 'torch') return [[.36, 0, .36, .64, .74, .64]];
        if (b.shape === 'campfire') return [[.05, 0, .05, .95, .4, .95]];
        if (b.shape === 'cookpot') return [[.08, 0, .08, .92, 1, .92]];
        if (b.shape === 'lantern') return [[.3, 0, .3, .7, .6, .7]];
        if (b.shape === 'candle') return [[.38, 0, .38, .62, .42, .62]];
        if (b.shape === 'charge') return [[.25, 0, .25, .75, .5, .75]];
        return [[0, 0, 0, 1, 1, 1]];
    }
  }
  // a palm: a leaning trunk and drooping fronds
  palmTree(st, at, x, y, z, r) {
    const H = 5 + ((r * 3) | 0), dx = r < .25 ? 1 : r < .5 ? -1 : 0, dz = dx ? 0 : r < .75 ? 1 : -1; let tx = x, tz = z, ty = y;
    for (let k = 0; k < H; k++) { if (k === (H >> 1) + 1) { tx += dx; tz += dz; } if (tx < 0 || tz < 0 || tx >= CS || tz >= CS) return; st(tx, ty, tz, B.log); ty++; }
    st(tx, ty, tz, B.jungle_leaves);
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const diag = ax && az, L = diag ? 2 : 3;
      for (let k = 1; k <= L; k++) { const fx = tx + ax * k, fz = tz + az * k, fy = ty - (k >= L ? 1 : 0) - (diag && k === 2 ? 1 : 0); if (fx < 0 || fz < 0 || fx >= CS || fz >= CS) break; if (at(fx, fy, fz) === B.air) st(fx, fy, fz, B.jungle_leaves); } }
  }
  // a mossy boulder: a lumpy pile of stone with moss on top
  boulder(st, at, x, y, z, r) {
    const R = 1 + (r > .5 ? 1 : 0);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = 0; c <= R + 1; c++) { const d = Math.hypot(a, (c - .4) * 1.2, b) + hash3(x + a, y + c, z + b, 5) * .7; if (d > R + .6) continue; const X = x + a, Z = z + b; if (X < 0 || Z < 0 || X >= CS || Z >= CS) continue;
      const topC = Math.hypot(a, (c + 1 - .4) * 1.2, b) + hash3(x + a, y + c + 1, z + b, 5) * .7 > R + .6; st(X, y + c, Z, topC ? B.moss_stone : hash3(X, c, Z, 9) < .4 ? B.cobble : B.stone); }
  }
  // ---------- fluids (cellular flow, 7 levels for water) ----------
  // a mined cell next to lava fills with lava at once, so no gap ever shows under or beside the lava
  lavaRefill(x, y, z) {
    if (this.get(x, y, z) !== B.air) return false; let lv = 0, src = false;
    for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const t = this.get(x + dx, y + dy, z + dz); if (!BLOCKS[t].lava) continue; lv++; if (t === B.lava) src = true; }
    if (!lv) return false; this.set(x, y, z, src || lv >= 2 ? B.lava : B.lflow1); return true;
  }
  fluidTick(max = 80) {
    // lava moves on every fifth tick (about one block every 1.5 seconds), so it creeps
    let n = 0; const keys = [...this.fluidQ], lt = (this._ft = (this._ft || 0) + 1) % 5 === 0; this.fluidQ.clear();
    for (const k of keys) { if (n++ > max) { this.fluidQ.add(k); continue; } const [x, y, z] = k.split(',').map(Number); if (!lt && BLOCKS[this.get(x, y, z)].lava) { this.fluidQ.add(k); continue; } this.flowAt(x, y, z); }
  }
  flowAt(x, y, z) {
    if (!this.loaded(x, z)) return;
    const id = this.get(x, y, z); if (!isLiquid(id)) return;
    const lava = !!BLOCKS[id].lava, lvl = BLOCKS[id].lvl || 0, MAX = lava ? 3 : 7;
    const same = t => isLiquid(t) && !!BLOCKS[t].lava === lava, open = t => t === B.air || (BLOCKS[t].shape === 'cross' && (lava || t !== B.torch) && !isLiquid(t)); // lava also burns torches away, with no drop
    const flowId = l => B[(lava ? 'lflow' : 'flow') + l], S4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // lava touching water hardens: a source into volcanic glass, a flow into cobblestone
    if (lava) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const t = this.get(x + dx, y + dy, z + dz); if (isLiquid(t) && !BLOCKS[t].lava) { this.set(x, y, z, lvl ? B.cobble : B.obsidian); (this.fizzQ || (this.fizzQ = [])).push([x, y, z]); return; } }
    // two water sources side by side over solid ground (or water) make a new source between them
    if (lvl > 0 && !lava) { let src = 0; for (const [dx, dz] of S4) { const t = this.get(x + dx, y, z + dz); if (t === B.water) src++; } const bl = this.get(x, y - 1, z); if (src >= 2 && (isOpq(bl) || bl === B.water)) { this.set(x, y, z, B.water); return; } }
    if (lvl > 0) {
      let best = same(this.get(x, y + 1, z)) ? 1 : 9;
      for (const [dx, dz] of S4) { const t = this.get(x + dx, y, z + dz); if (same(t)) best = Math.min(best, (BLOCKS[t].lvl || 0) + 1); }
      if (best > MAX) { this.set(x, y, z, B.air); return; }
      if (best !== lvl) { this.set(x, y, z, flowId(best)); return; }
    }
    const below = this.get(x, y - 1, z);
    if (open(below)) { this.set(x, y - 1, z, flowId(1)); return; }
    if (same(below) && lvl > 0) return;
    if (lvl < MAX) for (const [dx, dz] of S4) { const t = this.get(x + dx, y, z + dz); if (open(t)) this.set(x + dx, y, z + dz, flowId(lvl + 1)); }
  }
}

// ===== Mesher =====
const PLANT_BOX = [[.15, .15, .85, .85], [.85, .15, .15, .85]];
// phone: which tiles have see-through pixels (leaves, plants, torches...); the rest are drawn by the SOLID shader
let CUTT = null;
function cutTile(t) {
  if (!CUTT) { CUTT = new Uint8Array(ATW * ATW); const pa = typeof TP !== 'undefined' && TP.cur && TP.cur.avg;
    for (let i = 0; i < ATW * ATW; i++) { let c = tileCov[i] !== undefined && tileCov[i] < .999; if (pa && pa[((ATW - 1 - Math.floor(i / ATW)) * ATW + i % ATW) * 4 + 3] < 255) c = true; CUTT[i] = c ? 1 : 0; } }
  return CUTT[t] === 1;
}
function cutReset() { CUTT = null; if (game.w) for (const c of game.w.chunks.values()) c.dirty = true; }
const SG_TILE = new Set(BLOCKS.filter(b => b.glassTint).map(b => b.faces[0]));
// Greedy mesher. Cube faces with identical tile, light and AO are merged into large quads; the shader tiles the
// texture across them with fract(). Carved blocks are greedy-meshed per face slice at their own resolution.
const GQ = 16, gq = v => Math.round(v * GQ) / GQ;
// scratch for one build; the frame-spread builder has its own set so a build done at once can't spoil one that is paused
const mkScratch = () => ({ T: new Int16Array(CS * CS * WH * 6), L: new Float32Array(CS * CS * WH * 6 * 12), F: new Uint8Array(CS * CS * WH * 6), LC: null });
const SCR0 = mkScratch(); let SCR1 = null;
const AXES = FACES.map(F => { const n = F.d[0] ? 0 : F.d[1] ? 1 : 2; const o = [0, 1, 2].filter(i => i !== n); return { n, u: o[0], v: o[1] }; });
const DIM = [CS, WH, CS];
function meshChunk(w, c, lod = 0) { const it = meshGen(w, c, lod, SCR0); let r; do r = it.next(); while (!r.done); return r.value; }
// the mesher as a generator: it pauses between slices so a chunk can be built over several frames
function* meshGen(w, c, lod, S) {
  const GF_T = S.T, GF_L = S.L, GF_F = S.F;
  const ox = c.cx * CS, oz = c.cz * CS, d = c.d;
  const P = [], U = [], L = [], T = [], X = [], WP = [], WU = [], WL = [], WT = [], WX = [], GP = [], GU = [], GL = [], GT = [], GX = [], CP = [], CU = [], CL = [], CT = [], CX = [];
  const g = (x, y, z) => (x >= 0 && x < CS && z >= 0 && z < CS && y >= 0 && y < WH) ? d[cidx(x, y, z)] : w.get(ox + x, y, oz + z);
  const ems = []; for (const e of w.lights.values()) if (e.x > ox - 16 && e.x < ox + CS + 16 && e.z > oz - 16 && e.z < oz + CS + 16) ems.push(e);
  const LW = CS + 2, LH = WH + 2, lc = (S.LC || (S.LC = new Float32Array(LW * LW * LH * 2))).fill(-1); // one light cache reused, so building a chunk makes no big garbage
  const SM = !LIGHT_HOOK || settings.smoothL == null || !!+settings.smoothL; // smooth lighting (corner blend and shadow); off gives flat faces
  if (LIGHT_HOOK) LIGHT_HOOK.vol(w, c, lc, LW); // flood-filled light for every cell the mesher will ask about
  const light = (x, y, z) => {
    const i = ((x + 1) + (z + 1) * LW + (y + 1) * LW * LW) * 2;
    if (i >= 0 && i < lc.length && lc[i] >= 0) return [lc[i], lc[i + 1]];
    const wx = ox + x, wz = oz + z; const sk = w.skyAt(wx, y, wz); let bl = 0, hu = 0, be = null;
    for (const e of ems) { const ax = e.x - wx - .5, ay = e.y - y - .5, az = e.z - wz - .5; if (ax > e.s || ax < -e.s || az > e.s || az < -e.s || ay > e.s || ay < -e.s) continue; const dd = Math.hypot(ax, ay, az); if (dd < e.s && 1 - dd / e.s > bl) { bl = 1 - dd / e.s; hu = e.h || 0; be = e; } }
    if (be && bl > .04) { const cx = wx + .5, cy = y + .5, cz = wz + .5, dx = be.x - cx, dy = be.y - cy, dz = be.z - cz, n = Math.ceil(Math.hypot(dx, dy, dz) / .6); // stained glass between the light and this spot tints it
      for (let k = 1; k < n; k++) { const f = k / n, gb = BLOCKS[w.get(Math.floor(cx + dx * f), Math.floor(cy + dy * f), Math.floor(cz + dz * f))]; if (gb && gb.glassTint) { hu = gb.glassTint; bl *= .85; break; } } }
    bl = Math.min(bl, .99) + hu;
    if (i >= 0 && i < lc.length) { lc[i] = sk; lc[i + 1] = bl; }
    return [sk, bl];
  };
  const quad = (pos, uv, lt, flip, water, t, n) => {
    const gl = !water && SG_TILE.has(t), ct = !water && !gl && !PCQ && cutTile(t), p = water ? WP : gl ? GP : ct ? CP : P, u = water ? WU : gl ? GU : ct ? CU : U, l = water ? WL : gl ? GL : ct ? CL : L, tt = water ? WT : gl ? GT : ct ? CT : T, ix = water ? WX : gl ? GX : ct ? CX : X, b = p.length / 3;
    for (let k = 0; k < 4; k++) { p.push(pos[k][0], pos[k][1], pos[k][2]); u.push(uv[k][0], uv[k][1]); l.push(lt[k][0], lt[k][1], lt[k][2]); tt.push((t || 0) + 256 * n); }
    if (flip) ix.push(b + 1, b + 2, b + 3, b + 1, b + 3, b); else ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const face = (x, y, z, b0, b1, t, f, lt, shadeMul = 1) => {
    const F = FACES[f], pos = [], uv = [], ls = [];
    for (const cc of F.c) { const pp = [lerp(b0[0], b1[0], cc[0]), lerp(b0[1], b1[1], cc[1]), lerp(b0[2], b1[2], cc[2])]; pos.push([ox + x + pp[0], y + pp[1], oz + z + pp[2]]); uv.push(F.uv(pp)); ls.push([lt[0], lt[1], shadeMul]); }
    quad(pos, uv, ls, false, false, t, f);
  };
  const box = (x, y, z, b0, b1, tiles, cullFn, lt, shadeMul = 1) => { for (let f = 0; f < 6; f++) { if (cullFn && cullFn(f, b0, b1)) continue; face(x, y, z, b0, b1, tiles[f], f, lt, shadeMul); } };
  const cross = (x, y, z, t, jitter, scale = 1, yOff = 0) => {
    const lt = light(x, y, z); const jx = jitter ? (hash3(ox + x, y, oz + z, 1) - .5) * .3 : 0, jz = jitter ? (hash3(ox + x, y, oz + z, 2) - .5) * .3 : 0;
    for (const [ax, az, bx, bz] of PLANT_BOX) {
      const s0x = lerp(.5, ax, scale), s0z = lerp(.5, az, scale), s1x = lerp(.5, bx, scale), s1z = lerp(.5, bz, scale);
      const X0 = ox + x + s0x + jx, Z0 = oz + z + s0z + jz, X1 = ox + x + s1x + jx, Z1 = oz + z + s1z + jz, Y0 = y + yOff, Y1 = y + yOff + scale;
      const pos = [[X0, Y0, Z0], [X1, Y0, Z1], [X1, Y1, Z1], [X0, Y1, Z0]], uv = [[.001, .001], [.999, .001], [.999, .999], [.001, .999]], ls = [0, 1, 2, 3].map(() => [lt[0], lt[1], 1]);
      quad(pos, uv, ls, false, false, t, 6); quad([pos[1], pos[0], pos[3], pos[2]], [uv[1], uv[0], uv[3], uv[2]], ls, false, false, t, 6);
    }
  };
  // carved block: walk the octree leaves; a face is drawn where the matching cell next to it is not solid.
  // When the neighbour is split finer, the face is split with it, so faces between mixed sizes stay exact.
  const octMesh = (x, y, z, root) => {
    // each face of a carved block takes the light of the open cell it faces, like a whole block's face does (its own cell counts as covered)
    const lt = light(x, y, z), lts = FACES.map(F => { const n = g(x + F.d[0], y + F.d[1], z + F.d[2]); return isOpq(n) ? lt : light(x + F.d[0], y + F.d[1], z + F.d[2]); }), b0 = [0, 0, 0], b1 = [0, 0, 0];
    const nbNode = (D, cx, cy, cz, s) => { // node of size s next to cell (cx, cy, cz) in direction D
      const nx = cx + D[0] * s, ny = cy + D[1] * s, nz = cz + D[2] * s;
      if (nx >= 0 && nx < 1 && ny >= 0 && ny < 1 && nz >= 0 && nz < 1) return octRegion(root, nx, ny, nz, s);
      const bx = x + D[0], by = y + D[1], bz = z + D[2], nid = g(bx, by, bz);
      if (nid !== B.micro) return isOpq(nid) ? nid : 0;
      const nm = w.getMicro(ox + bx, by, oz + bz); return nm ? octRegion(nm, nx - D[0], ny - D[1], nz - D[2], s) : 0;
    };
    const emit = (f, A, D, id, cx, cy, cz, s, nb) => {
      if (typeof nb === 'number') { if (nb && isOpq(nb)) return; b0[0] = cx; b0[1] = cy; b0[2] = cz; b1[0] = cx + s; b1[1] = cy + s; b1[2] = cz + s; face(x, y, z, b0, b1, BLOCKS[id].faces[f], f, lts[f]); return; }
      const h = s / 2, near = D[A.n] > 0 ? 0 : 1; // neighbour children on our side
      for (let i = 0; i < 8; i++) {
        const bit = [i & 1, i >> 1 & 1, i >> 2 & 1]; if (bit[A.n] !== near) continue;
        const mine = bit.slice(); mine[A.n] = 1 - near; // our half that touches the same quarter of the face
        emit(f, A, D, id, cx + mine[0] * h, cy + mine[1] * h, cz + mine[2] * h, h, nb[i]);
      }
    };
    octEach(root, (id, cx, cy, cz, s) => { if (!id) return; for (let f = 0; f < 6; f++) { const D = FACES[f].d; emit(f, AXES[f], D, id, cx, cy, cz, s, nbNode(D, cx, cy, cz, s)); } });
  };
  // micro-voxel leaves: each open leaf face becomes a grid of little cubes, some pushed out, some sunk in, a few missing.
  // PC 3x3 per face, desktop 2x2; the phone and far chunks keep the flat face.
  const MVN = lod ? 0 : PCQ ? 3 : MOBILE ? 0 : 2, FI = [[0, 1], [2, 3], [4, 5]];
  // a darker, solid leaf layer just inside each open leaf face, so gaps in the cut-out leaves show deep shaded foliage
  // instead of sky (the canopy reads as dense clumps, not paper); full-detail chunks only
  const LBK = meshChunk.LBK || (meshChunk.LBK = { [B.leaves]: tile('dense_leaves'), [B.jungle_leaves]: tile('dense_leaves'), [B.pine_leaves]: tile('pine_foliage'), [B.autumn_leaves]: tile('autumn_orange'), [B.snow_leaves]: tile('snowy_foliage'), [B.cosmic_leaves]: tile('cosmic_moss') });
  const leafBack = (x, y, z, id) => { const t = LBK[id]; if (t === undefined) return;
    for (let f = 0; f < 6; f++) { const D = FACES[f].d, nb = BLOCKS[g(x + D[0], y + D[1], z + D[2])]; if ((nb.opaque && nb.shape === 'cube') || nb.leafy) continue;
      const NA = D[0] ? 0 : D[1] ? 1 : 2, sg = D[NA], b0 = [0, 0, 0], b1 = [1, 1, 1]; b0[NA] = sg > 0 ? .66 : .33; b1[NA] = sg > 0 ? .67 : .34;
      face(x, y, z, b0, b1, t, f, light(x + D[0], y + D[1], z + D[2]), .5); } };
  const mLeaf = (x, y, z, b) => { const N = MVN, sz = 1 / N, t = b.faces[0], wx = ox + x, wz = oz + z;
    for (let f = 0; f < 6; f++) { const D = FACES[f].d, nb = BLOCKS[g(x + D[0], y + D[1], z + D[2])]; if ((nb.opaque && nb.shape === 'cube') || nb.leafy) continue;
      const lt = light(x + D[0], y + D[1], z + D[2]), NA = D[0] ? 0 : D[1] ? 1 : 2, A0 = NA === 0 ? 1 : 0, A1 = NA === 2 ? 1 : 2, sg = D[NA];
      const dep = (i, j) => { if (i < 0 || j < 0 || i >= N || j >= N) return 0; const h = hash3(wx * 5 + i, y * 5 + j, wz * 5 + f, 211); return h < .16 ? -1 : h < .42 ? 1 : h < .47 ? 9 : 0; };
      const pl = dp => sg > 0 ? 1 - dp * sz : dp * sz;
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const dp = dep(i, j); if (dp === 9) continue; const p0 = pl(dp), p1 = sg > 0 ? p0 - sz : p0 + sz, b0 = [0, 0, 0], b1 = [0, 0, 0];
        b0[NA] = Math.min(p0, p1); b1[NA] = Math.max(p0, p1); b0[A0] = i * sz; b1[A0] = (i + 1) * sz; b0[A1] = j * sz; b1[A1] = (j + 1) * sz;
        face(x, y, z, b0, b1, t, f, lt, dp > 0 ? .62 : dp < 0 ? 1.06 : .88);
        for (const [ax, di, dj, sd] of [[A0, 1, 0, 0], [A0, -1, 0, 1], [A1, 0, 1, 0], [A1, 0, -1, 1]]) { if (dp >= 0) continue; let nd = dep(i + di, j + dj); if (nd === 9) nd = 1; if (nd <= dp) continue;
          const q = pl(nd), w0 = b0.slice(), w1 = b1.slice(); w0[NA] = Math.min(p0, q); w1[NA] = Math.max(p0, q); face(x, y, z, w0, w1, t, FI[ax][sd], lt, .7); } } } };
  // the Christmas tree: a cone of needle micro-cubes with lights, baubles, candy canes, a gold star and gifts (built once per quality level)
  const xmasBoxes = () => { const k = PCQ ? 0 : MOBILE ? 2 : 1; if (meshChunk.XM && meshChunk.XM[k]) return meshChunk.XM[k]; const s = [.1, .13, .19][k], L = [], rr = mulberry32(4242);
    L.push([[.42, 0, .42], [.58, .3, .58], 'log_side']);
    for (let h = .25; h < 2.15; h += s) { const R = .95 * (1 - (h - .25) / 2), n = Math.max(4, Math.round(6.283 * R / s)); if (R > .18) L.push([[.5 - R * .62, h, .5 - R * .62], [.5 + R * .62, h + s, .5 + R * .62], 'xmas_needle']);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + h * 3, q = rr(), cx = .5 + Math.sin(a) * R, cz = .5 + Math.cos(a) * R, hs = s * .55;
        if (q < .1) { const e = s * .32; L.push([[cx - e, h + s * .2, cz - e], [cx + e, h + s * .2 + e * 2, cz + e], 'crys_stardust']); }
        else if (q < .16) { const e = s * .5; L.push([[cx - e, h - e * .5, cz - e], [cx + e, h + e * 1.5, cz + e], rr() < .5 ? 'crys_ember' : 'crys_gold']); }
        L.push([[cx - hs, h, cz - hs], [cx + hs, h + s * (q < .5 ? 1 : .8), cz + hs], 'xmas_needle']); } }
    for (let c = 0; c < 4; c++) { const a = c * 1.57 + .7, R = .62, cx = .5 + Math.sin(a) * R, cz = .5 + Math.cos(a) * R, y0 = .7 + c * .3; L.push([[cx - .025, y0, cz - .025], [cx + .025, y0 + .22, cz + .025], 'candy'], [[cx - .025, y0 + .2, cz - .025], [cx + .08 * Math.sin(a), y0 + .25, cz + .08 * Math.cos(a)], 'candy']); }
    L.push([[.47, 2.12, .47], [.53, 2.32, .53], 'crys_gold'], [[.4, 2.19, .47], [.6, 2.25, .53], 'crys_gold'], [[.47, 2.19, .4], [.53, 2.25, .6], 'crys_gold']);
    for (const [x0, z0, w, hh, tn] of [[-.25, .62, .3, .24, 'gift_red'], [.78, .05, .26, .2, 'gift_blue'], [.62, .78, .22, .3, 'gift_red']]) L.push([[x0, 0, z0], [x0 + w, hh, z0 + w], tn]);
    const out = L.map(([b0, b1, tn]) => [b0, b1, tile(tn)]); (meshChunk.XM = meshChunk.XM || [])[k] = out; return out; };
  // pass 1: per-face lighting for cubes into scratch, everything else emitted directly
  GF_T.fill(-1);
  const fi = (f, x, y, z) => ((x + z * CS + y * CS * CS) * 6 + f);
  for (let y = 0; y < WH; y++) for (let z = (yield, 0); z < CS; z++) for (let x = 0; x < CS; x++) {
    const id = d[cidx(x, y, z)]; if (id === B.air) continue; const b = BLOCKS[id];
    if (b.leafy && !lod) { leafBack(x, y, z, id); if (MVN) { mLeaf(x, y, z, b); continue; } }
    if (b.shape === 'cube') {
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], nx = x + F.d[0], ny = y + F.d[1], nz = z + F.d[2], nid = g(nx, ny, nz), nb = BLOCKS[nid];
        if (nb.opaque && nb.shape === 'cube') continue;
        if (b.cutout && nid === id) continue;
        const ax = F.d[0] ? [1, 2] : F.d[1] ? [0, 2] : [0, 1], k = fi(f, x, y, z), lo = k * 12; let ao0 = 0, ao1 = 0, ao2 = 0, ao3 = 0;
        for (let ci = 0; ci < 4; ci++) {
          const cc = F.c[ci];
          const s = [0, 0, 0]; s[ax[0]] = cc[ax[0]] ? 1 : -1; const s2 = [0, 0, 0]; s2[ax[1]] = cc[ax[1]] ? 1 : -1;
          const o1 = isOpq(g(nx + s[0], ny + s[1], nz + s[2])), o2 = isOpq(g(nx + s2[0], ny + s2[1], nz + s2[2])), o3 = isOpq(g(nx + s[0] + s2[0], ny + s[1] + s2[1], nz + s[2] + s2[2]));
          const a = !SM ? 3 : (o1 && o2) ? 0 : 3 - (o1 + o2 + o3); if (ci === 0) ao0 = a; else if (ci === 1) ao1 = a; else if (ci === 2) ao2 = a; else ao3 = a;
          let sk = 0, bl = 0, cnt = 0, bm = -1, hu = 0; const add = (px, py, pz, op) => { if (op) return; const l = light(px, py, pz), h0 = Math.floor(l[1]), b0 = l[1] - h0; sk += l[0]; bl += b0; if (b0 > bm) { bm = b0; hu = h0; } cnt++; };
          add(nx, ny, nz, false); if (SM) { add(nx + s[0], ny + s[1], nz + s[2], o1); add(nx + s2[0], ny + s2[1], nz + s2[2], o2); } if (SM && !(o1 && o2)) add(nx + s[0] + s2[0], ny + s[1] + s2[1], nz + s[2] + s2[2], o3);
          GF_L[lo + ci * 3] = gq(sk / cnt); GF_L[lo + ci * 3 + 1] = Math.min(gq(bl / cnt), .9375) + hu; GF_L[lo + ci * 3 + 2] = AOV[a];
        }
        GF_T[k] = b.faces[f]; GF_F[k] = ao0 + ao2 < ao1 + ao3 ? 1 : 0;
      }
    } else if (b.shape === 'liquid') {
      const above = isLiquid(g(x, y + 1, z)); const top = above ? 1 : (b.lvl ? (b.lava ? .82 - b.lvl * .14 : .86 - b.lvl * .105) : .88); const lt = light(x, y, z);
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], nid = g(x + F.d[0], y + F.d[1], z + F.d[2]), nb = BLOCKS[nid];
        if ((nb.liquid && !!nb.lava === !!b.lava) || (nb.opaque && nb.shape === 'cube')) continue;
        const pos = [], uv = [], ls = [];
        const lv = !!b.lava, sc = lv ? 1 : 4;
        const shoreOK = !lv && F.d[1] === 1 && !above, shal = shoreOK && !isLiquid(g(x, y - 1, z)) ? .14 : 0; // shoreline foam: corners that touch land (or sit over a shallow bottom) carry a foam amount
        for (const cc of F.c) { const px = ox + x + cc[0], py = y + cc[1] * top, pz = oz + z + cc[2]; pos.push([px, py, pz]); uv.push(F.d[1] ? [px / sc, pz / sc] : [(px + pz) / sc, py / sc]);
          let sh = shal; if (shoreOK) for (let ax = cc[0] - 1; ax <= cc[0]; ax++) for (let az = cc[2] - 1; az <= cc[2]; az++) { const t = g(x + ax, y, z + az); if (t !== B.air && !isLiquid(t) && BLOCKS[t].solid) sh = 1; }
          ls.push([lt[0], lt[1], 1 - sh * .98]); }
        quad(pos, uv, ls, false, !lv, lv ? b.faces[f] : 0, f);
      }
    } else if (b.shape === 'xmas') { const lt = light(x, y, z);
      for (const [b0, b1, t] of xmasBoxes()) for (let f = 0; f < 6; f++) if (f !== 3 || b0[1] > 0) face(x, y, z, b0, b1, t, f, lt, f === 2 ? 1 : .86);
    } else if (b.shape === 'pearl') { // cosmic pearl: galaxy-skinned spheres; a cluster adds smaller pearls with crystal shards between them
      const lt = light(x, y, z), ls = [0, 1, 2, 3].map(() => [lt[0], lt[1], 1]), t = b.faces[0], wx = ox + x, wz = oz + z, seg = lod ? 6 : PCQ ? 16 : MOBILE ? 8 : 12, rows = seg >> 1;
      const fO = n => { const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); return ay >= ax && ay >= az ? (n[1] > 0 ? 2 : 3) : ax >= az ? (n[0] > 0 ? 0 : 1) : (n[2] > 0 ? 4 : 5); };
      const ball = (cx, cy, cz, R, sp) => { const P = (a, q) => [cx + Math.cos(a) * Math.sin(q) * R, cy + Math.sin(a) * R, cz + Math.cos(a) * Math.cos(q) * R];
        for (let j = 0; j < rows; j++) { const a0 = Math.PI * j / rows - Math.PI / 2, a1 = Math.PI * (j + 1) / rows - Math.PI / 2, am = (a0 + a1) / 2;
          for (let i = 0; i < seg; i++) { const q0 = 6.2832 * i / seg + sp, q1 = 6.2832 * (i + 1) / seg + sp, qm = (q0 + q1) / 2;
            quad([P(a0, q0), P(a0, q1), P(a1, q1), P(a1, q0)], [[i / seg, j / rows], [(i + 1) / seg, j / rows], [(i + 1) / seg, (j + 1) / rows], [i / seg, (j + 1) / rows]], ls, false, false, t, fO([Math.cos(am) * Math.sin(qm), Math.sin(am), Math.cos(am) * Math.cos(qm)])); } } };
      const ct = tile('crys_stardust'), shard = (bx, bz, L, w, lean, rot) => { const tip = [bx + Math.sin(rot) * lean, y + L, bz + Math.cos(rot) * lean], C = [];
        for (let i = 0; i < 4; i++) { const a = rot + i * 1.5708; C.push([bx + Math.sin(a) * w, y, bz + Math.cos(a) * w]); }
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, m = rot + (i + .5) * 1.5708; quad([C[i], C[j], tip, tip], [[i / 4, .02], [(i + 1) / 4, .02], [(i + .5) / 4, .98], [(i + .5) / 4, .98]], ls, false, false, ct, fO([Math.sin(m), .4, Math.cos(m)])); } };
      const h1 = hash3(wx, y, wz, 140), h2 = hash3(wx, y, wz, 141), sp = h1 * 6.28;
      if (!b.cluster) ball(wx + .5, y + .27, wz + .5, .26, sp);
      else { ball(wx + .5 + (h1 - .5) * .12, y + .3, wz + .5 + (h2 - .5) * .12, .29, sp);
        const n = lod ? 2 : MOBILE ? 3 : 5; for (let k = 0; k < n; k++) { const a = sp + k * 6.2832 / n + hash3(wx, k, wz, 142) * .6, R = .08 + hash3(wx, k, wz, 143) * .06, d = .31 + R * .6;
          ball(wx + .5 + Math.sin(a) * d, y + R, wz + .5 + Math.cos(a) * d, R, a); if (!lod) shard(wx + .5 + Math.sin(a + .5) * .3, wz + .5 + Math.cos(a + .5) * .3, .22 + hash3(wx, k, wz, 144) * .2, .05, .06, a); } }
    } else if (b.shape === 'crystal') { // crystal node: a cluster of glowing six-sided spikes growing out of whatever it sits on
      const so = t => BLOCKS[t].opaque; let A = so(g(x, y - 1, z)) ? [0, 1, 0] : so(g(x, y + 1, z)) ? [0, -1, 0] : null;
      if (!A) for (const f of [0, 1, 4, 5]) { const D = FACES[f].d; if (so(g(x + D[0], y, z + D[2]))) { A = [-D[0], 0, -D[2]]; break; } }
      A = A || [0, 1, 0];
      const lt = light(x, y, z), ls = [0, 1, 2, 3].map(() => [lt[0], lt[1], 1]), t = b.faces[0], wx = ox + x, wz = oz + z;
      const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], nz = p => { const l = Math.hypot(...p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
      const hp = Math.abs(A[1]) < .9 ? [0, 1, 0] : [1, 0, 0], U0 = nz(cr(hp, A)), V0 = cr(A, U0), base = [wx + .5 - A[0] * .5, y + .5 - A[1] * .5, wz + .5 - A[2] * .5];
      const fOf = n => { const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); return ay >= ax && ay >= az ? (n[1] > 0 ? 2 : 3) : ax >= az ? (n[0] > 0 ? 0 : 1) : (n[2] > 0 ? 4 : 5); };
      const cnt = lod ? 2 : PCQ ? 5 : MOBILE ? 3 : 4;
      for (let k = 0; k < cnt; k++) {
        const h1 = hash3(wx, y, wz, 80 + k), h2 = hash3(wx, y, wz, 90 + k), h3 = hash3(wx, y, wz, 100 + k), main = k === 0;
        const oa = h1 * 6.283, od = main ? 0 : .12 + .14 * h2, L = main ? .62 + .2 * h3 : .28 + .32 * h3, R = main ? .13 : .06 + .05 * h2, tilt = main ? .12 : .45;
        const o = [base[0] + (U0[0] * Math.cos(oa) + V0[0] * Math.sin(oa)) * od, base[1] + (U0[1] * Math.cos(oa) + V0[1] * Math.sin(oa)) * od, base[2] + (U0[2] * Math.cos(oa) + V0[2] * Math.sin(oa)) * od];
        const ax = nz([A[0] + (U0[0] * Math.cos(oa) + V0[0] * Math.sin(oa)) * tilt, A[1] + (U0[1] * Math.cos(oa) + V0[1] * Math.sin(oa)) * tilt, A[2] + (U0[2] * Math.cos(oa) + V0[2] * Math.sin(oa)) * tilt]);
        const hq = Math.abs(ax[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = nz(cr(hq, ax)), v = cr(ax, u), body = L * .72, rot = h2 * 1.05;
        const ring = (s, r) => { const P = []; for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 3, c = Math.cos(a) * r, sn = Math.sin(a) * r; P.push([o[0] + ax[0] * s + u[0] * c + v[0] * sn, o[1] + ax[1] * s + u[1] * c + v[1] * sn, o[2] + ax[2] * s + u[2] * c + v[2] * sn]); } return P; };
        const B0 = ring(-.04, R), B1 = ring(body, R * .82), tip = [o[0] + ax[0] * L, o[1] + ax[1] * L, o[2] + ax[2] * L];
        for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, u0 = i / 6, u1 = (i + 1) / 6, mid = [(B0[i][0] + B0[j][0]) / 2 - o[0], (B0[i][1] + B0[j][1]) / 2 - o[1], (B0[i][2] + B0[j][2]) / 2 - o[2]], fi = fOf(nz(mid));
          quad([B0[i], B0[j], B1[j], B1[i]], [[u0, .02], [u1, .02], [u1, .72], [u0, .72]], ls, false, false, t, fi);
          quad([B1[i], B1[j], tip, tip], [[u0, .72], [u1, .72], [(u0 + u1) / 2, .999], [(u0 + u1) / 2, .999]], ls, false, false, t, fOf(nz([mid[0] + ax[0] * R * 2, mid[1] + ax[1] * R * 2, mid[2] + ax[2] * R * 2]))); }
      }
    } else if (b.shape === 'cross') {
      if (!lod && LUSH_REP[id] && lushLvl() && g(x, y - 1, z) === B.grass) continue; // Lush grass: the carpet below stands in for short grass plants
      if (b.decor && (lod || MOBILE) && hash3(ox + x, y, oz + z, 19) < (lod ? .65 : .45)) continue; // extra ground plants: fewer on phone and far away
      if (lod && id !== B.torch && id !== B.berry_bush && hash3(ox + x, y, oz + z, 9) < .45) continue; // far chunks keep 55% of small plants
      cross(x, y, z, id === B.berry_bush && game.state === 'play' && !berrySeason() ? BLOCKS[B.bush_empty].faces[0] : b.faces[0], id !== B.torch, id === B.torch ? .8 : 1);
    } else if (b.shape === 'micro') {
      const m = w.getMicro(ox + x, y, oz + z); if (m) octMesh(x, y, z, m);
    } else {
      const lt = light(x, y, z), F6 = b.faces;
      const cullEdge = (f, b0, b1) => { const D = FACES[f].d; const onEdge = (D[0] === 1 && b1[0] === 1) || (D[0] === -1 && b0[0] === 0) || (D[1] === 1 && b1[1] === 1) || (D[1] === -1 && b0[1] === 0) || (D[2] === 1 && b1[2] === 1) || (D[2] === -1 && b0[2] === 0); return onEdge && isOpq(g(x + D[0], y + D[1], z + D[2])); };
      if (b.shape === 'slab') box(x, y, z, [0, 0, 0], [1, .5, 1], F6, cullEdge, lt);
      else if (b.shape === 'torch') { // iron-caged torch: wrapped handle, iron bands and pommel, glowing embers in the cage (flames are voxel particles)
        const W6 = Array(6).fill(tile('torch_wood')), I6 = Array(6).fill(tile('torch_iron')), E6 = Array(6).fill(tile('embers'));
        box(x, y, z, [.45, .04, .45], [.55, .5, .55], W6, null, lt); box(x, y, z, [.435, 0, .435], [.565, .06, .565], I6, null, lt); box(x, y, z, [.435, .2, .435], [.565, .24, .565], I6, null, lt);
        box(x, y, z, [.4, .5, .4], [.6, .54, .6], I6, null, lt); box(x, y, z, [.42, .54, .42], [.58, .6, .58], E6, null, lt);
        for (const [a, c] of [[.38, .38], [.58, .38], [.38, .58], [.58, .58]]) box(x, y, z, [a, .54, c], [a + .04, .7, c + .04], I6, null, lt);
        box(x, y, z, [.37, .68, .37], [.63, .71, .41], I6, null, lt); box(x, y, z, [.37, .68, .59], [.63, .71, .63], I6, null, lt); box(x, y, z, [.37, .68, .41], [.41, .71, .59], I6, null, lt); box(x, y, z, [.59, .68, .41], [.63, .71, .59], I6, null, lt); }
      else if (b.shape === 'mat') box(x, y, z, [0, 0, 0], [1, .18, 1], F6, cullEdge, lt);
      else if (b.shape === 'door') { const Td = .16; const bb = id === B.door_cx ? [[0, 0, .42], [1, 1, .58]] : id === B.door_cz ? [[.42, 0, 0], [.58, 1, 1]] : id === B.door_ox ? [[0, 0, 0], [Td, 1, 1]] : [[0, 0, 0], [1, 1, Td]]; box(x, y, z, bb[0], bb[1], F6, cullEdge, lt); }
      else if (b.shape === 'cookpot') { // the owner's cooking pot sheet, as voxel block parts (cell sizes 1-10 cm)
        const T = t => { t = typeof t === 'number' ? t : tile(t); return [t, t, t, t, t, t]; }, q = (a, c, t, s) => box(x, y, z, a, c, t, null, lt, s || 1);
        const LG = T(BLOCKS[B.log].faces[4]), RP = T('thatch'), ST = T('stone'), MS = T('moss_block'), IR = T('basalt'), CH = T('metal_block'), SW = T('brick'), FB = T(b.light ? 'embers' : 'ash');
        for (let i = 0; i < 12; i++) { // fire ring: twelve stones, moss on every third
          const a = i / 12 * 6.2832 + .3, cx = .5 + Math.cos(a) * .385, cz = .5 + Math.sin(a) * .385, r = .056 + (i % 3) * .006, hh = .075 + (i % 2) * .02;
          q([cx - r, 0, cz - r], [cx + r, hh, cz + r], ST, .92 + (i % 3) * .06); q([cx - r * .62, hh, cz - r * .62], [cx + r * .62, hh + .025, cz + r * .62], i % 3 ? ST : MS, 1.04);
          if (i % 3 === 0) q([cx - r - .006, hh * .4, cz - r * .5], [cx - r + .012, hh * .9, cz + r * .5], MS); }
        q([.27, 0, .27], [.73, .03, .73], FB); q([.3, .03, .45], [.7, .085, .53], LG); q([.45, .03, .3], [.53, .085, .7], LG, .9); // ash or embers, crossed firewood
        for (const [ex, ez, s] of [[.36, .36, .028], [.6, .38, .024], [.4, .62, .03], [.63, .6, .026], [.5, .32, .02]]) q([ex - s, .03, ez - s], [ex + s, .03 + s * 1.6, ez + s], FB, 1.1);
        for (let k = 0; k < 3; k++) { // three lashed log legs, stepped voxel by voxel up to a crossed tip
          const a = 1.5708 + k * 2.0944, bx = .5 + Math.cos(a) * .4, bz = .5 + Math.sin(a) * .4, ax = .5, ay = .9, N = 12;
          for (let j = 0; j <= N; j++) { const t = j / N * 1.12, px = bx + (ax - bx) * t, py = ay * t, pz = bz + (.5 - bz) * t, s = .036;
            if (py > 1.04) break; q([px - s, Math.max(0, py - s), pz - s], [px + s, py + s, pz + s], LG, .86 + (j % 3) * .07); }
          for (const [t, m] of [[.14, MS], [.38, RP], [.43, RP], [.64, RP]]) { const px = bx + (ax - bx) * t, py = ay * t, pz = bz + (.5 - bz) * t, s = .046; q([px - s, py - .018, pz - s], [px + s, py + .018, pz + s], m, m === RP ? 1.06 : 1); } }
        q([.43, .82, .43], [.57, .87, .57], RP, 1.08); q([.445, .87, .445], [.555, .92, .555], RP, .94); // lashing at the top
        for (let j = 0; j < 5; j++) { const y1 = .82 - j * .045, y0 = y1 - .05; j % 2 ? q([.485, y0, .493], [.515, y1, .507], CH, .7) : q([.493, y0, .485], [.507, y1, .515], CH, .82); } // chain
        q([.37, .575, .493], [.385, .61, .507], CH, .75); q([.615, .575, .493], [.63, .61, .507], CH, .75); q([.385, .61, .493], [.615, .625, .507], CH, .85); // bail handle
        for (const [y0, y1, r, s] of [[.29, .33, .085, .62], [.33, .37, .125, .72], [.37, .43, .145, .82], [.43, .5, .148, .9], [.5, .54, .128, .84], [.54, .57, .138, 1.12]]) {
          q([.5 - r, y0, .5 - r * .62], [.5 + r, y1, .5 + r * .62], IR, s); q([.5 - r * .62, y0, .5 - r], [.5 + r * .62, y1, .5 + r], IR, s); } // round iron pot, rim on top
        for (const [fx, fz] of [[.43, .45], [.57, .45], [.5, .58]]) q([fx - .016, .26, fz - .016], [fx + .016, .29, fz + .016], IR, .6); // feet
        q([.33, .46, .485], [.355, .5, .515], IR, .7); q([.645, .46, .485], [.67, .5, .515], IR, .7); // side lugs
        q([.44, .42, .344], [.47, .44, .352], CH, 1.25); q([.47, .44, .344], [.53, .465, .352], CH, 1.3); q([.53, .42, .344], [.56, .44, .352], CH, 1.25); // the chevron mark on the front
        q([.4, .548, .43], [.6, .562, .57], SW, 1.12); q([.43, .548, .4], [.57, .562, .6], SW, 1.12); // stew
        for (const [vx, vz, m, s] of [[.45, .47, MS, 1.2], [.54, .52, SW, 1.5], [.5, .44, MS, 1.05], [.47, .55, SW, 1.6], [.56, .46, RP, 1.2]]) q([vx - .012, .562, vz - .012], [vx + .012, .574, vz + .012], m, s); }
      else if (b.shape === 'campfire') { const lg = BLOCKS[B.log].faces[4], T6 = [lg, lg, lg, lg, lg, lg]; box(x, y, z, [.08, 0, .36], [.92, .18, .64], T6, null, lt); box(x, y, z, [.36, .18, .08], [.64, .34, .92], T6, null, lt); box(x, y, z, [.3, .3, .3], [.7, .36, .7], [tile('embers'), tile('embers'), tile('embers'), tile('embers'), tile('embers'), tile('embers')], null, lt); }
      else if (b.shape === 'lantern') box(x, y, z, [.3, 0, .3], [.7, .55, .7], F6, null, [lt[0], 1]);
      else if (b.shape === 'candle') { const T6 = Array(6).fill(tile('torch_iron')), C6 = Array(6).fill(tile('candle_flame'));
        box(x, y, z, [.36, 0, .36], [.64, .04, .64], T6, null, lt); box(x, y, z, [.42, .04, .42], [.58, .3, .58], F6, null, lt); box(x, y, z, [.49, .3, .49], [.51, .34, .51], T6, null, lt); box(x, y, z, [.47, .33, .47], [.53, .42, .53], C6, null, [lt[0], 1]); }
      else if (b.shape === 'charge') box(x, y, z, [.25, 0, .25], [.75, .5, .75], F6, null, lt);
      else if (b.shape === 'boxes') { if (b.decor && (lod || MOBILE) && hash3(ox + x, y, oz + z, 19) < (lod ? .65 : .45)) continue; for (const q of b.boxes) box(x, y, z, [q[0], q[1], q[2]], [q[3], q[4], q[5]], F6, null, lt); }
      else if (b.shape === 'brazier') { box(x, y, z, [0, 0, 0], [1, 1, 1], F6, cullEdge, lt); }
    }
  }
  // pass 2: greedy merge of cube faces, slice by slice
  const sameFace = (k1, k2) => { if (GF_T[k1] !== GF_T[k2] || GF_F[k1] !== GF_F[k2]) return false; const a = k1 * 12, b = k2 * 12; for (let i = 0; i < 12; i++) if (GF_L[a + i] !== GF_L[b + i]) return false; return true; };
  const cell = [0, 0, 0];
  for (let f = 0; f < 6; f++) {
    const F = FACES[f], A = AXES[f], nU = DIM[A.u], nV = DIM[A.v], nN = DIM[A.n], used = new Uint8Array(nU * nV);
    const key = (a, iu, iv) => { cell[A.n] = a; cell[A.u] = iu; cell[A.v] = iv; return fi(f, cell[0], cell[1], cell[2]); };
    for (let a = 0; a < nN; a++) {
      yield; used.fill(0);
      for (let iv = 0; iv < nV; iv++) for (let iu = 0; iu < nU; iu++) {
        if (used[iu + iv * nU]) continue; const k0 = key(a, iu, iv); if (GF_T[k0] < 0) continue;
        let wd = 1; while (iu + wd < nU && !used[iu + wd + iv * nU]) { const k = key(a, iu + wd, iv); if (GF_T[k] < 0 || !sameFace(k0, k)) break; wd++; }
        let ht = 1; grow: while (iv + ht < nV) { for (let j = 0; j < wd; j++) { if (used[iu + j + (iv + ht) * nU]) break grow; const k = key(a, iu + j, iv + ht); if (GF_T[k] < 0 || !sameFace(k0, k)) break grow; } ht++; }
        for (let j = 0; j < ht; j++) for (let i = 0; i < wd; i++) used[iu + i + (iv + j) * nU] = 1;
        const pos = [], uv = [], ls = [], lo = k0 * 12;
        for (let ci = 0; ci < 4; ci++) {
          const cc = F.c[ci], pp = [0, 0, 0]; pp[A.n] = cc[A.n]; pp[A.u] = cc[A.u] * wd; pp[A.v] = cc[A.v] * ht;
          const o = [0, 0, 0]; o[A.n] = a; o[A.u] = iu; o[A.v] = iv;
          pos.push([ox + o[0] + pp[0], o[1] + pp[1], oz + o[2] + pp[2]]); uv.push(F.uv(pp)); ls.push([GF_L[lo + ci * 3], GF_L[lo + ci * 3 + 1], GF_L[lo + ci * 3 + 2]]);
        }
        quad(pos, uv, ls, GF_F[k0] === 1, false, GF_T[k0], f);
      }
    }
  }
  // Living turf (near chunks only): wind-blown grass tufts on open grass.
  if (!lod) {
    const LU = lushLvl(), TLA = tile('lush_a'), TLB = tile('lush_b'), TLL = tile('lush_leaf'), DIRTY = LUSH_DIRT;
    const tufts = LU ? 0 : GRASS_N[grassLvl()], TA = tile('grass_tuft_a'), TB = tile('grass_tuft_b'), TF = tile('grass_tuft_f'), TR = tile('grass_fringe');
    // gem ores grow faceted crystal spikes out of every open face (more and bigger on PC)
    const GT = { [B.glow_ore]: tile('crys_emerald'), [B.amethyst_ore]: tile('crys_amethyst'), [B.gold_ore]: tile('crys_gold'), [B.silver_ore]: tile('crys_silver'), [B.stardust_ore]: tile('crys_stardust'), [B.voidheart_ore]: tile('crys_voidheart'), [B.copper_ore]: tile('crys_bronze'), [B.coal_ore]: tile('crys_coal'), [B.tin_ore]: tile('crys_frost') };
    // common ores (coal, copper) only sprout crystals on PC and desktop; the phone keeps them flat
    const BRN = PCQ ? 4 : MOBILE ? 0 : 3, RTN = PCQ ? 3 : 2, ICN = PCQ ? 3 : MOBILE ? 0 : 2;
    const COMMON = { [B.copper_ore]: 1, [B.coal_ore]: 1 }, gemRare = PCQ ? 3 : MOBILE ? 1 : 2, gemCom = PCQ ? 2 : MOBILE ? 0 : 1, gemL = PCQ ? .52 : .38; let gemN = 1;
    const UV4 = [[.001, .001], [.999, .001], [.999, .999], [.001, .999]], UV4B = [UV4[1], UV4[0], UV4[3], UV4[2]];
    const card = (pos, ls, t) => { quad(pos, UV4, ls, false, false, t, 6); quad([pos[1], pos[0], pos[3], pos[2]], UV4B, ls, false, false, t, 6); };
    // a low rosette of broad leaves spreading over the ground
    const rosette = (wx, y, wz, lt, big) => { const ls = [0, 1, 2, 3].map(() => [lt[0], lt[1], 1]), n = LU === 2 ? 5 : 3, a0 = hash3(wx, y, wz, 151) * 6.283, cx = wx + .3 + hash3(wx, y, wz, 152) * .4, cz = wz + .3 + hash3(wx, y, wz, 153) * .4, Y0 = y + 1.01;
      for (let k = 0; k < n; k++) { const a = a0 + k * 6.283 / n + (hash3(wx, k, wz, 154) - .5) * .6, L = (.34 + hash3(wx, k, wz, 155) * .2) * big, e = .3 + hash3(wx, k, wz, 156) * .35, Wd = .17 * big, ca = Math.cos(a), sa = Math.sin(a), px = -sa * Wd, pz = ca * Wd;
        const bx = cx + ca * .04, bz = cz + sa * .04, tx = cx + ca * L * Math.cos(e), tz = cz + sa * L * Math.cos(e), ty = Y0 + L * Math.sin(e);
        card([[bx - px, Y0, bz - pz], [bx + px, Y0, bz + pz], [tx + px, ty, tz + pz], [tx - px, ty, tz - pz]], ls, TLL); } };
    // the lush carpet on one grass top: dense blade cards, a few spilling over open edges
    const lushTop = (x, y, z, wx, wz, lt, tall) => { const ls = [0, 1, 2, 3].map(() => [lt[0], lt[1], 1]), n = LU === 2 ? 5 : 3, Y0 = y + 1 - .02;
      for (let k = 0; k < n; k++) { const hx = hash3(wx, y, wz, 140 + k), hz = hash3(wx, y, wz, 145 + k), a = (k + hash3(wx, y, wz, 160 + k) * .8) * Math.PI / n, hh = hash3(wx, y, wz, 165 + k);
        const cx = wx + .1 + hx * .8, cz = wz + .1 + hz * .8, H = .32 + hh * .3 + (tall ? .18 : 0), R = .52 + hh * .1, dx = Math.cos(a) * R, dz = Math.sin(a) * R, t = hash3(wx, y, wz, 170 + k) < .05 ? TF : hh < .5 ? TLA : TLB;
        card([[cx - dx, Y0, cz - dz], [cx + dx, Y0, cz + dz], [cx + dx, Y0 + H, cz + dz], [cx - dx, Y0 + H, cz - dz]], ls, t); }
      for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (g(x + sx, y, z + sz) !== B.air || hash3(wx + sx, y, wz + sz, 175) < (LU === 2 ? .1 : .5)) continue; const sl = light(x + sx, y, z + sz), ls2 = [0, 1, 2, 3].map(() => [sl[0], sl[1], 1]);
        const ex = wx + .5 + sx * .47, ez = wz + .5 + sz * .47, px = sz * .55, pz = sx * .55, ox2 = sx * .3, oz2 = sz * .3, H = .3 + hash3(wx, y, wz, 176) * .15;
        card([[ex - px, Y0, ez - pz], [ex + px, Y0, ez + pz], [ex + px + ox2, Y0 + H, ez + pz + oz2], [ex - px + ox2, Y0 + H, ez - pz + oz2]], ls2, hash3(wx, y, wz, 177) < .5 ? TLA : TLB); }
      if (hash3(wx, y, wz, 178) < (LU === 2 ? .07 : .04)) rosette(wx, y, wz, lt, .85); };
    const nz = p => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return [p[0] / l, p[1] / l, p[2] / l]; }, cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    const fOf = n => { const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); return ay >= ax && ay >= az ? (n[1] > 0 ? 2 : 3) : ax >= az ? (n[0] > 0 ? 0 : 1) : (n[2] > 0 ? 4 : 5); };
    const spike = (o, ax, L, R, rot, ls, t) => { const hq = Math.abs(ax[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = nz(cr(hq, ax)), v = cr(ax, u), body = L * .7;
      const ring = (sd, r) => { const P = []; for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 3, c = Math.cos(a) * r, sn = Math.sin(a) * r; P.push([o[0] + ax[0] * sd + u[0] * c + v[0] * sn, o[1] + ax[1] * sd + u[1] * c + v[1] * sn, o[2] + ax[2] * sd + u[2] * c + v[2] * sn]); } return P; };
      const B0 = ring(-.06, R), B1 = ring(body, R * .85), tip = [o[0] + ax[0] * L, o[1] + ax[1] * L, o[2] + ax[2] * L];
      for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, u0 = i / 6, u1 = (i + 1) / 6, mid = nz([(B0[i][0] + B0[j][0]) / 2 - o[0], (B0[i][1] + B0[j][1]) / 2 - o[1], (B0[i][2] + B0[j][2]) / 2 - o[2]]);
        quad([B0[i], B0[j], B1[j], B1[i]], [[u0, .02], [u1, .02], [u1, .72], [u0, .72]], ls, false, false, t, fOf(mid));
        quad([B1[i], B1[j], tip, tip], [[u0, .72], [u1, .72], [(u0 + u1) / 2, .999], [(u0 + u1) / 2, .999]], ls, false, false, t, fOf(nz([mid[0] + ax[0], mid[1] + ax[1], mid[2] + ax[2]]))); } };
    const gemSpikes = (x, y, z, id) => { const wx = ox + x, wz = oz + z, t = GT[id];
      for (const D of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { if (y + D[1] >= WH || y + D[1] < 0 || BLOCKS[g(x + D[0], y + D[1], z + D[2])].opaque) continue;
        const sl = light(x + D[0], y + D[1], z + D[2]), ls = [0, 1, 2, 3].map(() => [sl[0], sl[1], 1]), hp = Math.abs(D[1]) < .9 ? [0, 1, 0] : [1, 0, 0], U = nz(cr(hp, D)), V = cr(D, U);
        for (let k = 0; k < gemN; k++) { const h1 = hash3(wx * 7 + D[0], y * 7 + D[1], wz * 7 + D[2], 110 + k), h2 = hash3(wx, y, wz, 120 + k + D[1] * 3 + D[0] * 5 + D[2] * 7), h3 = hash3(wx + D[2], y, wz + D[0], 130 + k);
          if (k > 0 && h3 < .3) continue; const a = (h1 - .5) * .62, b = (h2 - .5) * .62, f = .5 - .01;
          const o = [wx + .5 + D[0] * f + U[0] * a + V[0] * b, y + .5 + D[1] * f + U[1] * a + V[1] * b, wz + .5 + D[2] * f + U[2] * a + V[2] * b], tl = .35 + h3 * .2;
          spike(o, nz([D[0] + (U[0] * a + V[0] * b) * tl * 2, D[1] + (U[1] * a + V[1] * b) * tl * 2, D[2] + (U[2] * a + V[2] * b) * tl * 2]), (k ? .45 : .75) * gemL * (.6 + h3 * .6), (k ? .05 : .08) + h1 * .03, h2 * 1.05, ls, t); } } };
    for (let x = 0; x < CS; x++) for (let z = 0; z < CS; z++) for (let y = (yield, WH - 2); y > 0; y--) {
      const id = d[cidx(x, y, z)]; if (id === B.air) continue;
      const bb = BLOCKS[id];
      if (bb.bark && BRN) { const wx = ox + x, wz = oz + z, t = bb.faces[4];
        for (const f of [0, 1, 4, 5]) { const D = FACES[f].d; if (BLOCKS[g(x + D[0], y, z + D[2])].opaque) continue; const lt = light(x + D[0], y, z + D[2]), NA = D[0] ? 0 : 2, A = NA ? 0 : 2, sg = D[NA];
          for (let i = 0; i < BRN; i++) { if (hash3(wx * 4 + i, y, wz * 4 + f, 231) < .45) continue; const b0 = [0, 0, 0], b1 = [1, 1, 1], th = .04 + hash3(wx, y * 4 + i, wz, 232) * .05;
            b0[A] = (i + .15) / BRN; b1[A] = (i + .85) / BRN; b0[NA] = sg > 0 ? 1 : -th; b1[NA] = sg > 0 ? 1 + th : 0; b0[1] = hash3(wx, y, wz + i, 233) * .3; b1[1] = 1 - hash3(wx + i, y, wz, 234) * .3;
            for (let ff = 0; ff < 6; ff++) if (ff !== (sg > 0 ? FI[NA][1] : FI[NA][0])) face(x, y, z, b0, b1, t, ff, lt, ff === f ? .95 : .75); } }
        if (g(x, y - 1, z) === B.roots) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (g(x + dx, y, z + dz) !== B.air || !BLOCKS[g(x + dx, y - 1, z + dz)].opaque) continue; const lt = light(x + dx, y, z + dz);
          for (let k = 0; k < RTN; k++) { const o0 = .42 + k * .28, w2 = .13 - k * .025, hh = .32 - k * .1, px = dx ? .5 + dx * o0 : .5, pz = dz ? .5 + dz * o0 : .5;
            const b0 = [px - (dx ? .16 : w2), 0, pz - (dz ? .16 : w2)], b1 = [px + (dx ? .16 : w2), hh, pz + (dz ? .16 : w2)]; for (let ff = 0; ff < 6; ff++) if (ff !== 3) face(x, y, z, b0, b1, t, ff, lt, ff === 2 ? .9 : .7); } } }
      if (id === B.snow_leaves && ICN && g(x, y - 1, z) === B.air) { const lt = light(x, y - 1, z), wx = ox + x, wz = oz + z, it = tile('crys_frost');
        for (let k = 0; k < ICN; k++) { const hx = hash3(wx, y, wz, 241 + k); if (hx < .35) continue; const cx = .2 + hash3(wx, y, wz, 251 + k) * .6, cz = .2 + hash3(wx, y, wz, 261 + k) * .6, L = .2 + hx * .35;
          for (const [w2, y0, y1] of [[.06, -L * .5, 0], [.035, -L, -L * .5]]) for (let ff = 0; ff < 6; ff++) if (ff !== 2) face(x, y, z, [cx - w2, y0, cz - w2], [cx + w2, y1, cz + w2], it, ff, lt, .9); } }
      if (LU && DIRTY[id] && g(x, y + 1, z) === B.air) { const wx = ox + x, wz = oz + z; let nb = 0; for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g(x + sx, y, z + sz) === B.grass) nb++;
        if (hash3(wx, y, wz, 150) < (nb ? .22 + nb * .12 : .05) * (LU === 2 ? 1 : .7)) rosette(wx, y, wz, light(x, y + 1, z), 1); }
      const gt = GT[id]; if (gt !== undefined) { gemN = COMMON[id] ? gemCom : gemRare; if (gemN) gemSpikes(x, y, z, id); continue; }
      const up1 = g(x, y + 1, z); if (id === B.grass && (up1 === B.air || LU && LUSH_REP[up1])) { const lt = light(x, y + 1, z), wx = ox + x, wz = oz + z;
        if (LU) lushTop(x, y, z, wx, wz, lt, up1 !== B.air);
        for (let k = 0; k < tufts; k++) { const hx = hash3(wx, y, wz, 40 + k), hz = hash3(wx, y, wz, 50 + k), ha = hash3(wx, y, wz, 60 + k) * Math.PI, hh = hash3(wx, y, wz, 70 + k);
          const cx = wx + .15 + hx * .7, cz = wz + .15 + hz * .7, H = .5 + hh * .45, R = .42 + hh * .2, Y0 = y + 1 - .02, t = hash3(wx, y, wz, 80 + k) < .1 ? TF : hh < .5 ? TA : TB, ls = [0, 1, 2, 3].map(() => [lt[0], lt[1], 1]), uv = [[.001, .001], [.999, .001], [.999, .999], [.001, .999]];
          for (const a of [ha, ha + Math.PI / 2]) { const dx = Math.cos(a) * R, dz = Math.sin(a) * R, pos = [[cx - dx, Y0, cz - dz], [cx + dx, Y0, cz + dz], [cx + dx, Y0 + H, cz + dz], [cx - dx, Y0 + H, cz - dz]];
            quad(pos, uv, ls, false, false, t, 6); quad([pos[1], pos[0], pos[3], pos[2]], [uv[1], uv[0], uv[3], uv[2]], ls, false, false, t, 6); } }
        // turf hangs over open sides: a drooping fringe of blades whose tips sway
        for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if ((!tufts && !LU) || g(x + sx, y, z + sz) !== B.air) continue; const sl = light(x + sx, y, z + sz), ls = [0, 1, 2, 3].map(() => [sl[0], sl[1], 1]);
          const ex = wx + .5 + sx * .53, ez = wz + .5 + sz * .53, bx = sx * .07, bz = sz * .07, px = sz * .5, pz = sx * .5, top = y + 1.04, bot = y + 1 - (PCQ ? .5 : .38);
          const pos = [[ex - px, top, ez - pz], [ex + px, top, ez + pz], [ex + px + bx, bot, ez + pz + bz], [ex - px + bx, bot, ez - pz + bz]], uv = [[.001, .001], [.999, .001], [.999, .999], [.001, .999]];
          quad(pos, uv, ls, false, false, TR, 6); quad([pos[1], pos[0], pos[3], pos[2]], [uv[1], uv[0], uv[3], uv[2]], ls, false, false, TR, 6); } }
    }
  }
  const geo = (p, u, l, t, ix) => { if (!ix.length) return null; const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gm.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); gm.setAttribute('aL', new THREE.Float32BufferAttribute(l, 3)); gm.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1)); gm.setIndex(p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : ix); gm.computeBoundingSphere(); return gm; };
  yield; const go = geo(P, U, L, T, X); yield;
  return { opaque: go, water: geo(WP, WU, WL, WT, WX), glass: geo(GP, GU, GL, GT, GX), cut: geo(CP, CU, CL, CT, CX), tris: (X.length + WX.length + GX.length + CX.length) / 3 };
}
