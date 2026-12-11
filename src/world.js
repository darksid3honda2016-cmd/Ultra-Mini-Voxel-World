// ===== Unified World Voxel Core: sparse chunks, macro 1 m blocks + 25 cm micro tier, generation, lighting, meshing, fluids =====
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
function tileUV(t, u, v) { const u0 = (t % ATW) * TW, v1 = 1 - Math.floor(t / ATW) * TW; return [u0 + EPS + u * (TW - 2 * EPS), v1 - TW + EPS + v * (TW - 2 * EPS)]; }
const ck = (cx, cz) => cx + ',' + cz;
const pk = (x, y, z) => x + ',' + y + ',' + z;
const cidx = (x, y, z) => x + z * CS + y * CS * CS;

class World {
  constructor(seed) {
    this.seed = seed; this.nz = makeNoise(seed); this.nc = makeNoise(seed + 101); this.no = makeNoise(seed + 202);
    this.chunks = new Map(); this.edits = new Map(); this.micro = new Map(); this.chests = new Map(); this.lights = new Map();
    this.genChests = new Set(); this.struct = new Map(); this.protect = []; this.fluidQ = new Set(); this.regrow = new Map(); this.charges = new Map();
    this.onDirty = null;
  }
  // ---------- terrain shape ----------
  column(x, z) {
    const n = this.nz, c = n.fbm2(x / 380, z / 380, 3), hills = n.fbm2(x / 70 + 31, z / 70, 3), rg = 1 - Math.abs(n.n2(x / 150, z / 150));
    const mMask = sstep(.05, .45, c);
    let h = SEA + 2 + c * 9 + hills * 6 + mMask * rg * rg * 32 + Math.max(0, n.n2(x / 40, z / 40)) * mMask * 6;
    const rv = Math.abs(n.fbm2(x / 260 + 500, z / 260 - 300, 2));
    let river = false;
    if (rv < .05) { const t = sstep(0, 1, rv / .05); const nh = lerp(SEA - 3, h, t); if (nh < h) { h = nh; river = t < .6; } }
    const temp = n.fbm2(x / 520 + 999, z / 520, 2), moist = n.fbm2(x / 480 - 777, z / 480, 2);
    h = Math.floor(clamp(h, 3, WH - 6));
    let bio = 'plains';
    if (h > SEA + 25) bio = 'mountain'; else if (h <= SEA + 1) bio = 'beach'; else if (temp > .26 && moist < .05) bio = 'desert'; else if (moist > .1) bio = 'forest'; else if (temp < -.3) bio = 'taiga';
    return { h, bio, temp, moist, river };
  }
  biomeAt(x, z) { return this.column(Math.floor(x), Math.floor(z)).bio; }
  // ---------- access ----------
  chunkAt(x, z) { return this.chunks.get(ck(Math.floor(x / CS), Math.floor(z / CS))); }
  get(x, y, z) {
    if (y < 0) return B.bedrock; if (y >= WH) return B.air;
    const c = this.chunks.get(ck(Math.floor(x / CS), Math.floor(z / CS)));
    if (!c) return B.stone;
    return c.d[cidx(x - c.cx * CS, y, z - c.cz * CS)];
  }
  loaded(x, z) { return this.chunks.has(ck(Math.floor(x / CS), Math.floor(z / CS))); }
  topAt(x, z) { const c = this.chunkAt(x, z); if (!c) return -1; return c.hm[(x - c.cx * CS) + (z - c.cz * CS) * CS]; }
  skyAt(x, y, z) { const t = this.topAt(x, z); if (y > t) return 1; return Math.max(0, 1 - (t - y + 1) * .17); }
  blockLightAt(x, y, z) { let m = 0; for (const e of this.lights.values()) { const d = Math.hypot(e.x - x, e.y - y, e.z - z); if (d < e.s) m = Math.max(m, 1 - d / e.s); } return m; }
  set(x, y, z, id, opt = {}) {
    if (y < 0 || y >= WH) return false;
    const cx = Math.floor(x / CS), cz = Math.floor(z / CS), c = this.chunks.get(ck(cx, cz)); if (!c) return false;
    const lx = x - cx * CS, lz = z - cz * CS, i = cidx(lx, y, lz), old = c.d[i];
    if (old === id) return false;
    c.d[i] = id;
    const key = ck(cx, cz); let e = this.edits.get(key); if (!e) this.edits.set(key, e = new Map()); e.set(i, id);
    const k = pk(x, y, z);
    if (old === B.micro && !opt.keepMicro) this.micro.delete(k);
    if (BLOCKS[old].light) this.lights.delete(k);
    if (BLOCKS[id].light) this.lights.set(k, { x: x + .5, y: y + .5, z: z + .5, s: BLOCKS[id].light });
    if (old === B.chest && id !== B.chest) { const it = this.chests.get(k); this.chests.delete(k); this.genChests.delete(k); if (opt.onSpill && it) opt.onSpill(it); }
    // heightmap
    const hi = lx + lz * CS; const blocks = id2 => isOpq(id2) || id2 === B.micro;
    if (blocks(id) && y > c.hm[hi]) c.hm[hi] = y;
    else if (!blocks(id) && y === c.hm[hi]) { let t = y - 1; while (t >= 0 && !blocks(c.d[cidx(lx, t, lz)])) t--; c.hm[hi] = t; }
    this.markDirty(cx, cz, lx, lz, BLOCKS[old].light || BLOCKS[id].light);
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
  // ---------- micro tier ----------
  getMicro(x, y, z) { return this.micro.get(pk(x, y, z)); }
  subdivide(x, y, z, res = MN) {
    const id = this.get(x, y, z);
    if (id === B.micro) { const m = this.getMicro(x, y, z); if (m && mres(m) < res) { const f = new Uint8Array(MF * MF * MF), k = MF / MN; for (let i = 0; i < f.length; i++) { const fx = i % MF, fz = ((i / MF) | 0) % MF, fy = (i / (MF * MF)) | 0; f[i] = m[((fx / k) | 0) + ((fz / k) | 0) * MN + ((fy / k) | 0) * MN * MN]; } this.micro.set(pk(x, y, z), f); return f; } return m; }
    const r = res > MN ? MF : MN, m = new Uint8Array(r * r * r); if (id !== B.air && !isLiquid(id)) m.fill(id);
    this.micro.set(pk(x, y, z), m); this.set(x, y, z, B.micro, { keepMicro: true }); return m;
  }
  setSub(x, y, z, sx, sy, sz, id, res = MN) {
    let m = this.subdivide(x, y, z, res); const r = mres(m);
    if (r > res) { const k = r / res; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) for (let c = 0; c < k; c++) m[(sx * k + a) + (sz * k + c) * r + (sy * k + b) * r * r] = id; }
    else m[sx + sz * r + sy * r * r] = id;
    let any = false, all = true; const f = m[0]; for (let i = 0; i < m.length; i++) { if (m[i]) any = true; if (m[i] !== f) all = false; }
    if (!any) { this.set(x, y, z, B.air); return; }
    if (all && f && isOpq(f)) { this.set(x, y, z, f); return; }
    const c = this.chunkAt(x, z); if (c) { c.dirty = true; this.markDirty(c.cx, c.cz, x - c.cx * CS, z - c.cz * CS); }
  }
  // ---------- generation ----------
  generate(cx, cz) {
    const d = new Uint8Array(CS * CS * WH), hm = new Int16Array(CS * CS), cols = [];
    const ox = cx * CS, oz = cz * CS, n = this.nc, o = this.no, S = this.seed;
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const wx = ox + lx, wz = oz + lz, col = this.column(wx, wz); cols.push(col); const h = col.h;
      const deepOK = h > SEA + 3;
      for (let y = 0; y < WH; y++) {
        let id = B.air;
        if (y === 0 || (y === 1 && hash3(wx, y, wz, S) < .5)) id = B.bedrock;
        else if (y <= h) {
          const dp = h - y;
          if (col.bio === 'desert') id = dp < 3 ? B.sand : dp < 8 ? B.sandstone : B.stone;
          else if (col.bio === 'beach') id = dp < 3 ? (h < SEA - 1 && o.n2(wx / 9, wz / 9) > .3 ? B.gravel : (h <= SEA && o.n2(wx / 7 + 9, wz / 7) > .45 ? B.clay : B.sand)) : dp < 5 ? B.dirt : B.stone;
          else if (col.bio === 'mountain') id = dp === 0 ? (h > SEA + 33 ? B.snow : (hash3(wx, 0, wz, S + 5) < .3 ? B.lichen_stone : B.stone)) : B.stone;
          else id = dp === 0 ? (h >= SEA ? B.grass : (col.river && o.n2(wx / 6, wz / 6) > .2 ? B.clay : B.sand)) : dp < 4 ? B.dirt : B.stone;
          if (id === B.stone && y > 1) {
            if (y < 52 && o.n3(wx / 5, y / 5, wz / 5) > .62) id = B.coal_ore;
            else if (y < 38 && o.n3(wx / 4 + 100, y / 4, wz / 4) > .7) id = B.copper_ore;
            else if (y < 24 && o.n3(wx / 4 + 200, y / 4, wz / 4) > .72) id = B.iron_ore;
            else if (o.n3(wx / 11 + 300, y / 9, wz / 11) > .7) id = B.gravel;
            else if (y < 30 && o.n3(wx / 10 + 400, y / 8, wz / 10) > .74) id = B.clay;
          }
          if (y >= 2 && (dp > 2 || deepOK)) {
            const a = n.n3(wx / 28, y / 17, wz / 28), b = n.n3(wx / 28 + 50, y / 17, wz / 28 + 50);
            let cave = a * a + b * b < .011;
            if (!cave && y < h - 8) cave = n.n3(wx / 46 + 90, y / 26, wz / 46) > .6;
            if (cave) id = y <= 5 ? B.water : B.air;
          }
        } else if (y <= SEA) id = B.water;
        d[cidx(lx, y, lz)] = id;
      }
    }
    const c = { cx, cz, d, hm, dirty: true, mesh: null, wmesh: null };
    const st = (lx, y, lz, id, onlyAir) => { if (lx < 0 || lz < 0 || lx >= CS || lz >= CS || y < 1 || y >= WH) return; const i = cidx(lx, y, lz); if (onlyAir && d[i] !== B.air && !BLOCKS[d[i]].cutout) return; d[i] = id; };
    const at = (lx, y, lz) => d[cidx(lx, y, lz)];
    // surface top index per column before decoration
    const top = new Int16Array(CS * CS);
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { let y = WH - 1; while (y > 0 && (at(lx, y, lz) === B.air || isLiquid(at(lx, y, lz)))) y--; top[lx + lz * CS] = y; }
    // moss and lichen on cave floors and ceilings
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { const col = cols[lx + lz * CS]; for (let y = 3; y < top[lx + lz * CS] - 3; y++) { if (at(lx, y, lz) !== B.stone) continue; const ab = at(lx, y + 1, lz), be = at(lx, y - 1, lz); if ((ab === B.air || be === B.air) && hash3(ox + lx, y, oz + lz, S + 9) < .22 + col.moist * .3) d[cidx(lx, y, lz)] = B.moss_stone; } }
    // vegetation
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const wx = ox + lx, wz = oz + lz, col = cols[lx + lz * CS], y = top[lx + lz * CS], s = at(lx, y, lz), r = hash3(wx, 7, wz, S), r2 = hash3(wx, 3, wz, S + 1);
      if (at(lx, y + 1, lz) !== B.air) continue;
      const inner = lx >= 2 && lx <= 13 && lz >= 2 && lz <= 13;
      if (s === B.grass || s === B.snow) {
        const forest = col.bio === 'forest', pine = col.bio === 'taiga' || col.bio === 'mountain' || col.temp < -.15;
        const tc = forest ? .045 : col.bio === 'taiga' ? .03 : col.bio === 'mountain' ? .012 : .005;
        if (inner && r < tc) { pine ? this.pineTree(st, lx, y + 1, lz, r2) : this.oakTree(st, lx, y + 1, lz, r2); st(lx, y, lz, B.roots); if (y > 2) st(lx, y - 1, lz, B.roots); continue; }
        if (s === B.snow) continue;
        if (forest && inner && r2 < .006) { const ax = r < .5, L = 3 + (r2 * 1000 | 0) % 2; let ok = true; for (let k = 0; k < L; k++) { const a = ax ? lx + k : lx, b = ax ? lz : lz + k; if (a >= CS || b >= CS || top[a + b * CS] !== y || at(a, y + 1, b) !== B.air) ok = false; } if (ok) { for (let k = 0; k < L; k++) st(ax ? lx + k : lx, y + 1, ax ? lz : lz + k, ax ? B.log_x : B.log_z); continue; } }
        const g = forest ? .32 : .22;
        if (r < g + tc) st(lx, y + 1, lz, B.tallgrass);
        else if (r < g + tc + .03) st(lx, y + 1, lz, [B.flower_red, B.flower_yellow, B.flower_blue][(r2 * 3) | 0]);
        else if (r < g + tc + .036) st(lx, y + 1, lz, B.berry_bush);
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
        st(7, cyb + 2, 7, B.chest); this.genChests.add(pk(ox + 7, cyb + 2, oz + 7));
      }
    }
    // structures (adventure maps)
    const sl = this.struct.get(ck(cx, cz)); if (sl) for (const s of sl) st(s[0] - ox, s[1], s[2] - oz, s[3]);
    // persistent edits
    const e = this.edits.get(ck(cx, cz)); if (e) for (const [i, id] of e) d[i] = id;
    // heightmap + register emitters
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) { let y = WH - 1; while (y >= 0 && !(isOpq(d[cidx(lx, y, lz)]) || d[cidx(lx, y, lz)] === B.micro)) y--; hm[lx + lz * CS] = y; }
    for (let i = 0; i < d.length; i++) { const L = BLOCKS[d[i]].light; if (L) { const lx = i % CS, lz = ((i / CS) | 0) % CS, y = (i / (CS * CS)) | 0; this.lights.set(pk(ox + lx, y, oz + lz), { x: ox + lx + .5, y: y + .5, z: oz + lz + .5, s: L }); } }
    this.chunks.set(ck(cx, cz), c);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const nb = this.chunks.get(ck(cx + a, cz + b)); if (nb) nb.dirty = true; }
    return c;
  }
  oakTree(st, x, y, z, r) {
    const h = 4 + ((r * 3) | 0);
    for (let k = 0; k < h; k++) st(x, y + k, z, B.log);
    for (let dy = h - 2; dy <= h + 1; dy++) { const rad = dy >= h ? 1 : 2; for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) { if (Math.abs(dx) === rad && Math.abs(dz) === rad && (dy === h + 1 || hash3(x + dx, dy, z + dz, 5) < .5)) continue; st(x + dx, y + dy, z + dz, B.leaves, true); } }
  }
  pineTree(st, x, y, z, r) {
    const h = 6 + ((r * 4) | 0);
    for (let k = 0; k < h; k++) st(x, y + k, z, B.pine_log);
    for (let dy = 2; dy <= h; dy++) { const rad = dy === h ? 0 : Math.max(1, Math.round((h - dy) * .45)) - (dy % 2 ? 0 : 1); for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) { if (Math.abs(dx) + Math.abs(dz) > rad + 1) continue; st(x + dx, y + dy, z + dz, B.pine_leaves, true); } }
    st(x, y + h, z, B.pine_leaves, true); st(x, y + h + 1, z, B.pine_leaves, true);
  }
  addStructure(list) { for (const s of list) { const key = ck(Math.floor(s[0] / CS), Math.floor(s[2] / CS)); if (!this.struct.has(key)) this.struct.set(key, []); this.struct.get(key).push(s); } }
  unload(key) { const c = this.chunks.get(key); if (!c) return; this.chunks.delete(key); for (const [k, e] of this.lights) { const [x, , z] = k.split(',').map(Number); if (ck(Math.floor(x / CS), Math.floor(z / CS)) === key) this.lights.delete(k); } return c; }
  // ---------- collision / selection boxes ----------
  boxes(x, y, z, sel) {
    const id = this.get(x, y, z), b = BLOCKS[id];
    if (id === B.air || b.liquid) return null;
    switch (b.shape) {
      case 'cube': return (b.solid || sel) ? [[0, 0, 0, 1, 1, 1]] : null;
      case 'slab': return [[0, 0, 0, 1, .5, 1]];
      case 'door': { const T = .16; return id === B.door_cx ? [[0, 0, .42, 1, 1, .58]] : id === B.door_cz ? [[.42, 0, 0, .58, 1, 1]] : id === B.door_ox ? [[0, 0, 0, T, 1, 1]] : [[0, 0, 0, 1, 1, T]]; }
      case 'micro': { const m = this.getMicro(x, y, z); if (!m) return null; const r = mres(m), out = [], s = 1 / r; for (let sy = 0; sy < r; sy++) for (let sz = 0; sz < r; sz++) for (let sx = 0; sx < r;) { const i = sx + sz * r + sy * r * r; if (!m[i]) { sx++; continue; } let e = sx + 1; while (e < r && m[e + sz * r + sy * r * r]) e++; out.push([sx * s, sy * s, sz * s, e * s, (sy + 1) * s, (sz + 1) * s, i]); sx = e; } return out; }
      case 'brazier': return [[0, 0, 0, 1, 1, 1]];
      default: if (!sel) return null;
        if (b.shape === 'cross') return [[.2, 0, .2, .8, .75, .8]];
        if (b.shape === 'campfire') return [[.05, 0, .05, .95, .4, .95]];
        if (b.shape === 'lantern') return [[.3, 0, .3, .7, .6, .7]];
        if (b.shape === 'charge') return [[.25, 0, .25, .75, .5, .75]];
        return [[0, 0, 0, 1, 1, 1]];
    }
  }
  // ---------- fluids (cellular flow, 4 levels) ----------
  fluidTick(max = 80) {
    let n = 0; const keys = [...this.fluidQ]; this.fluidQ.clear();
    for (const k of keys) { if (n++ > max) { this.fluidQ.add(k); continue; } const [x, y, z] = k.split(',').map(Number); this.flowAt(x, y, z); }
  }
  flowAt(x, y, z) {
    if (!this.loaded(x, z)) return;
    const id = this.get(x, y, z); if (!isLiquid(id)) return;
    const lvl = BLOCKS[id].lvl, open = t => t === B.air || (BLOCKS[t].shape === 'cross' && t !== B.torch);
    const flowId = l => B['flow' + l];
    if (lvl > 0) {
      const above = isLiquid(this.get(x, y + 1, z));
      let best = above ? 1 : 9;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = this.get(x + dx, y, z + dz); if (isLiquid(t)) best = Math.min(best, BLOCKS[t].lvl + 1); }
      if (best > 4) { this.set(x, y, z, B.air); return; }
      if (best !== lvl) { this.set(x, y, z, flowId(best)); return; }
    }
    const below = this.get(x, y - 1, z);
    if (open(below)) { this.set(x, y - 1, z, flowId(1)); return; }
    if (isLiquid(below) && lvl > 0) return;
    if (lvl < 4) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = this.get(x + dx, y, z + dz); if (open(t)) this.set(x + dx, y, z + dz, flowId(lvl + 1)); }
  }
}

// ===== Mesher =====
const PLANT_BOX = [[.15, .15, .85, .85], [.85, .15, .15, .85]];
// Greedy mesher. Cube faces with identical tile, light and AO are merged into large quads; the shader tiles the
// texture across them with fract(). Carved blocks are greedy-meshed per face slice at their own resolution.
const mres = m => m.length === 64 ? 4 : 16;
const GQ = 16, gq = v => Math.round(v * GQ) / GQ;
const GF_T = new Int16Array(CS * CS * WH * 6), GF_L = new Float32Array(CS * CS * WH * 6 * 12), GF_F = new Uint8Array(CS * CS * WH * 6);
const AXES = FACES.map(F => { const n = F.d[0] ? 0 : F.d[1] ? 1 : 2; const o = [0, 1, 2].filter(i => i !== n); return { n, u: o[0], v: o[1] }; });
const DIM = [CS, WH, CS];
function meshChunk(w, c, lod = 0) {
  const ox = c.cx * CS, oz = c.cz * CS, d = c.d;
  const P = [], U = [], L = [], T = [], X = [], WP = [], WU = [], WL = [], WT = [], WX = [];
  const g = (x, y, z) => (x >= 0 && x < CS && z >= 0 && z < CS && y >= 0 && y < WH) ? d[cidx(x, y, z)] : w.get(ox + x, y, oz + z);
  const ems = []; for (const e of w.lights.values()) if (e.x > ox - 16 && e.x < ox + CS + 16 && e.z > oz - 16 && e.z < oz + CS + 16) ems.push(e);
  const LW = CS + 2, LH = WH + 2, lc = new Float32Array(LW * LW * LH * 2).fill(-1);
  const light = (x, y, z) => {
    const i = ((x + 1) + (z + 1) * LW + (y + 1) * LW * LW) * 2;
    if (i >= 0 && i < lc.length && lc[i] >= 0) return [lc[i], lc[i + 1]];
    const wx = ox + x, wz = oz + z; const sk = w.skyAt(wx, y, wz); let bl = 0;
    for (const e of ems) { const dd = Math.hypot(e.x - wx - .5, e.y - y - .5, e.z - wz - .5); if (dd < e.s) bl = Math.max(bl, 1 - dd / e.s); }
    if (i >= 0 && i < lc.length) { lc[i] = sk; lc[i + 1] = bl; }
    return [sk, bl];
  };
  const quad = (pos, uv, lt, flip, water, t, n) => {
    const p = water ? WP : P, u = water ? WU : U, l = water ? WL : L, tt = water ? WT : T, ix = water ? WX : X, b = p.length / 3;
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
  // carved block: greedy per face slice
  const microCell = (m, r, ix, iy, iz) => m[ix + iz * r + iy * r * r];
  const microSolidAt = (x, y, z, fx, fy, fz) => { // fx.. fractional position inside neighbouring block (x,y,z local)
    const nid = g(x, y, z); if (isOpq(nid)) return true; if (nid !== B.micro) return false;
    const nm = w.getMicro(ox + x, y, oz + z); if (!nm) return false; const nr = mres(nm);
    const n = microCell(nm, nr, Math.min(nr - 1, Math.floor(fx * nr)), Math.min(nr - 1, Math.floor(fy * nr)), Math.min(nr - 1, Math.floor(fz * nr))); return !!n && isOpq(n);
  };
  const microMesh = (x, y, z, m) => {
    const r = mres(m), s = 1 / r, lt = light(x, y, z), mask = new Int16Array(r * r), q = [0, 0, 0];
    for (let f = 0; f < 6; f++) {
      const F = FACES[f], A = AXES[f], dn = F.d[A.n];
      for (let a = 0; a < r; a++) {
        mask.fill(0); let any = false;
        for (let iv = 0; iv < r; iv++) for (let iu = 0; iu < r; iu++) {
          q[A.n] = a; q[A.u] = iu; q[A.v] = iv; const id = microCell(m, r, q[0], q[1], q[2]); if (!id) continue;
          const t = a + dn; let cov;
          if (t >= 0 && t < r) { q[A.n] = t; const n = microCell(m, r, q[0], q[1], q[2]); cov = !!n && isOpq(n); }
          else { const nb = [x, y, z]; nb[A.n] += dn; const fr = [(q[0] + .5) * s, (q[1] + .5) * s, (q[2] + .5) * s]; fr[A.n] = t < 0 ? 1 - s / 2 : s / 2; cov = microSolidAt(nb[0], nb[1], nb[2], fr[0], fr[1], fr[2]); }
          if (!cov) { mask[iu + iv * r] = id; any = true; }
        }
        if (!any) continue;
        for (let iv = 0; iv < r; iv++) for (let iu = 0; iu < r;) {
          const id = mask[iu + iv * r]; if (!id) { iu++; continue; }
          let wd = 1; while (iu + wd < r && mask[iu + wd + iv * r] === id) wd++;
          let ht = 1; grow: while (iv + ht < r) { for (let k = 0; k < wd; k++) if (mask[iu + k + (iv + ht) * r] !== id) break grow; ht++; }
          for (let j = 0; j < ht; j++) for (let k = 0; k < wd; k++) mask[iu + k + (iv + j) * r] = 0;
          const b0 = [0, 0, 0], b1 = [0, 0, 0]; b0[A.n] = a * s; b1[A.n] = (a + 1) * s; b0[A.u] = iu * s; b1[A.u] = (iu + wd) * s; b0[A.v] = iv * s; b1[A.v] = (iv + ht) * s;
          face(x, y, z, b0, b1, BLOCKS[id].faces[f], f, lt);
          iu += wd;
        }
      }
    }
  };
  // pass 1: per-face lighting for cubes into scratch, everything else emitted directly
  GF_T.fill(-1);
  const fi = (f, x, y, z) => ((x + z * CS + y * CS * CS) * 6 + f);
  for (let y = 0; y < WH; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
    const id = d[cidx(x, y, z)]; if (id === B.air) continue; const b = BLOCKS[id];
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
          const a = (o1 && o2) ? 0 : 3 - (o1 + o2 + o3); if (ci === 0) ao0 = a; else if (ci === 1) ao1 = a; else if (ci === 2) ao2 = a; else ao3 = a;
          let sk = 0, bl = 0, cnt = 0; const add = (px, py, pz, op) => { if (op) return; const l = light(px, py, pz); sk += l[0]; bl += l[1]; cnt++; };
          add(nx, ny, nz, false); add(nx + s[0], ny + s[1], nz + s[2], o1); add(nx + s2[0], ny + s2[1], nz + s2[2], o2); if (!(o1 && o2)) add(nx + s[0] + s2[0], ny + s[1] + s2[1], nz + s[2] + s2[2], o3);
          GF_L[lo + ci * 3] = gq(sk / cnt); GF_L[lo + ci * 3 + 1] = gq(bl / cnt); GF_L[lo + ci * 3 + 2] = AOV[a];
        }
        GF_T[k] = b.faces[f]; GF_F[k] = ao0 + ao2 < ao1 + ao3 ? 1 : 0;
      }
    } else if (b.shape === 'liquid') {
      const above = isLiquid(g(x, y + 1, z)); const top = above ? 1 : (b.lvl ? .82 - b.lvl * .14 : .88); const lt = light(x, y, z);
      for (let f = 0; f < 6; f++) {
        const F = FACES[f], nid = g(x + F.d[0], y + F.d[1], z + F.d[2]), nb = BLOCKS[nid];
        if (nb.liquid || (nb.opaque && nb.shape === 'cube')) continue;
        const pos = [], uv = [], ls = [];
        for (const cc of F.c) { const px = ox + x + cc[0], py = y + cc[1] * top, pz = oz + z + cc[2]; pos.push([px, py, pz]); uv.push(F.d[1] ? [px / 4, pz / 4] : [(px + pz) / 4, py / 4]); ls.push([lt[0], lt[1], 1]); }
        quad(pos, uv, ls, false, true, 0, f);
      }
    } else if (b.shape === 'cross') {
      if (lod && id !== B.torch && id !== B.berry_bush && hash3(ox + x, y, oz + z, 9) < .7) continue; // far chunks keep 30% of small plants
      cross(x, y, z, b.faces[0], id !== B.torch, id === B.torch ? .8 : 1);
    } else if (b.shape === 'micro') {
      const m = w.getMicro(ox + x, y, oz + z); if (m) microMesh(x, y, z, m);
    } else {
      const lt = light(x, y, z), F6 = b.faces;
      const cullEdge = (f, b0, b1) => { const D = FACES[f].d; const onEdge = (D[0] === 1 && b1[0] === 1) || (D[0] === -1 && b0[0] === 0) || (D[1] === 1 && b1[1] === 1) || (D[1] === -1 && b0[1] === 0) || (D[2] === 1 && b1[2] === 1) || (D[2] === -1 && b0[2] === 0); return onEdge && isOpq(g(x + D[0], y + D[1], z + D[2])); };
      if (b.shape === 'slab') box(x, y, z, [0, 0, 0], [1, .5, 1], F6, cullEdge, lt);
      else if (b.shape === 'door') { const Td = .16; const bb = id === B.door_cx ? [[0, 0, .42], [1, 1, .58]] : id === B.door_cz ? [[.42, 0, 0], [.58, 1, 1]] : id === B.door_ox ? [[0, 0, 0], [Td, 1, 1]] : [[0, 0, 0], [1, 1, Td]]; box(x, y, z, bb[0], bb[1], F6, cullEdge, lt); }
      else if (b.shape === 'campfire') { const lg = BLOCKS[B.log].faces[4], T6 = [lg, lg, lg, lg, lg, lg]; box(x, y, z, [.08, 0, .36], [.92, .18, .64], T6, null, lt); box(x, y, z, [.36, .18, .08], [.64, .34, .92], T6, null, lt); cross(x, y, z, tile('fire'), false, .8, .15); }
      else if (b.shape === 'lantern') box(x, y, z, [.3, 0, .3], [.7, .55, .7], F6, null, [lt[0], 1]);
      else if (b.shape === 'charge') box(x, y, z, [.25, 0, .25], [.75, .5, .75], F6, null, lt);
      else if (b.shape === 'brazier') { box(x, y, z, [0, 0, 0], [1, 1, 1], F6, cullEdge, lt); cross(x, y + 1, z, tile('fire'), false, .8, -.1); }
    }
  }
  // pass 2: greedy merge of cube faces, slice by slice
  const sameFace = (k1, k2) => { if (GF_T[k1] !== GF_T[k2] || GF_F[k1] !== GF_F[k2]) return false; const a = k1 * 12, b = k2 * 12; for (let i = 0; i < 12; i++) if (GF_L[a + i] !== GF_L[b + i]) return false; return true; };
  const cell = [0, 0, 0];
  for (let f = 0; f < 6; f++) {
    const F = FACES[f], A = AXES[f], nU = DIM[A.u], nV = DIM[A.v], nN = DIM[A.n], used = new Uint8Array(nU * nV);
    const key = (a, iu, iv) => { cell[A.n] = a; cell[A.u] = iu; cell[A.v] = iv; return fi(f, cell[0], cell[1], cell[2]); };
    for (let a = 0; a < nN; a++) {
      used.fill(0);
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
  const geo = (p, u, l, t, ix) => { if (!ix.length) return null; const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gm.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); gm.setAttribute('aL', new THREE.Float32BufferAttribute(l, 3)); gm.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1)); gm.setIndex(p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(ix, 1) : ix); gm.computeBoundingSphere(); return gm; };
  return { opaque: geo(P, U, L, T, X), water: geo(WP, WU, WL, WT, WX), tris: (X.length + WX.length) / 3 };
}
