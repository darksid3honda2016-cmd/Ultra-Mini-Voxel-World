// ===== Octree storage for carved blocks =====
// A carved block is an octree over its 1 m cube. A leaf is a block id (0 = air); a branch is an array of 8 children,
// child index = x | y << 1 | z << 2. Only carved parts are split, so a block with one 1 mm notch costs about 80 nodes,
// where a dense grid at that size would need a billion cells. Depth 10 cells are 1/1024 m, just under 1 mm.
const OCT_MAX = 10, OCT_COL = 4; // finest carve depth; collision boxes stop at 6.25 cm
// precision steps match the visual standard detail tiers: 7.8 mm (standard, 10 mm or finer), 3.9 mm (enhanced, 5 mm or finer), 1 mm (ultra)
const CARVE = [1 / 4, 1 / 16, 1 / 128, 1 / 256, 1 / 1024];
const carveName = s => s >= .01 ? Math.round(s * 1000) / 10 + ' cm' : Math.round(s * 10000) / 10 + ' mm';
function octMerge(ch) { const a = ch[0]; if (typeof a !== 'number') return ch; for (let i = 1; i < 8; i++) if (ch[i] !== a) return ch; return a; }
function octGet(n, x, y, z) { // x, y, z inside [0,1)
  while (typeof n !== 'number') { x *= 2; y *= 2; z *= 2; const ix = x >= 1 ? 1 : 0, iy = y >= 1 ? 1 : 0, iz = z >= 1 ? 1 : 0; n = n[ix | iy << 1 | iz << 2]; x -= ix; y -= iy; z -= iz; }
  return n;
}
// the node that covers the aligned cube of size s at (x, y, z): a leaf id or a branch
function octRegion(n, x, y, z, s) {
  let cs = 1, ox = 0, oy = 0, oz = 0;
  while (typeof n !== 'number' && cs > s * 1.5) { cs /= 2; const ix = x >= ox + cs ? 1 : 0, iy = y >= oy + cs ? 1 : 0, iz = z >= oz + cs ? 1 : 0; ox += ix * cs; oy += iy * cs; oz += iz * cs; n = n[ix | iy << 1 | iz << 2]; }
  return n;
}
// set every cell inside box b = [x0, y0, z0, x1, y1, z1] (aligned to the grid of depth d) to id; returns the new node
function octPaint(n, ox, oy, oz, s, b, id, d) {
  if (b[0] >= ox + s || b[3] <= ox || b[1] >= oy + s || b[4] <= oy || b[2] >= oz + s || b[5] <= oz) return n;
  if (b[0] <= ox && b[3] >= ox + s && b[1] <= oy && b[4] >= oy + s && b[2] <= oz && b[5] >= oz + s) return id;
  if (d <= 0) return id;
  const ch = typeof n === 'number' ? [n, n, n, n, n, n, n, n] : n.slice(), h = s / 2;
  for (let i = 0; i < 8; i++) ch[i] = octPaint(ch[i], ox + (i & 1) * h, oy + (i >> 1 & 1) * h, oz + (i >> 2 & 1) * h, h, b, id, d - 1);
  return octMerge(ch);
}
function octEach(n, fn, ox = 0, oy = 0, oz = 0, s = 1) {
  if (typeof n === 'number') { fn(n, ox, oy, oz, s); return; }
  const h = s / 2; for (let i = 0; i < 8; i++) octEach(n[i], fn, ox + (i & 1) * h, oy + (i >> 1 & 1) * h, oz + (i >> 2 & 1) * h, h);
}
function octFill(n) { if (typeof n === 'number') return n ? 1 : 0; let f = 0; for (let i = 0; i < 8; i++) f += octFill(n[i]); return f / 8; }
// collision boxes: leaves to 6.25 cm, finer detail counts as solid when at least half full (cached per root)
const OCT_BOX = new WeakMap();
function octBoxes(root) {
  let out = OCT_BOX.get(root); if (out) return out; out = [];
  const rec = (n, ox, oy, oz, s, d) => {
    if (typeof n !== 'number' && d >= OCT_COL) n = octFill(n) >= .5 ? 1 : 0;
    if (typeof n === 'number') { if (n) out.push([ox, oy, oz, ox + s, oy + s, oz + s]); return; }
    const h = s / 2; for (let i = 0; i < 8; i++) rec(n[i], ox + (i & 1) * h, oy + (i >> 1 & 1) * h, oz + (i >> 2 & 1) * h, h, d + 1);
  };
  rec(root, 0, 0, 0, 1, 0); OCT_BOX.set(root, out); return out;
}
// nearest solid leaf hit by a ray (o, d in block-local coords): { t, n }
function octRay(root, o, d, maxT) {
  let best = null;
  const rec = (n, ox, oy, oz, s) => {
    const h = rayBox(o, d, [ox, oy, oz, ox + s, oy + s, oz + s]); if (!h || h.t > maxT || (best && h.t >= best.t)) return;
    if (typeof n === 'number') { if (n) best = h; return; }
    const hs = s / 2; for (let i = 0; i < 8; i++) rec(n[i], ox + (i & 1) * hs, oy + (i >> 1 & 1) * hs, oz + (i >> 2 & 1) * hs, hs);
  };
  rec(root, 0, 0, 0, 1); return best;
}
// save format: 254, then pre-order nodes (255 = branch, anything else = leaf id)
function octEncode(root) { const a = [254]; const rec = n => { if (typeof n === 'number') { a.push(n); return; } a.push(255); for (let i = 0; i < 8; i++) rec(n[i]); }; rec(root); return Uint8Array.from(a); }
function octDecode(u) {
  if (u[0] !== 254) return octFromDense(u); // saves from before octrees held a 4 or 16 cell grid
  let i = 1; const rec = () => { const v = u[i++]; if (v !== 255) return v; const ch = []; for (let k = 0; k < 8; k++) ch.push(rec()); return octMerge(ch); };
  return rec();
}
function octFromDense(m) {
  const r = m.length === 64 ? 4 : 16;
  const rec = (x, y, z, sz) => { if (sz === 1) return m[x + z * r + y * r * r]; const h = sz / 2, ch = []; for (let i = 0; i < 8; i++) ch.push(rec(x + (i & 1) * h, y + (i >> 1 & 1) * h, z + (i >> 2 & 1) * h, h)); return octMerge(ch); };
  return rec(0, 0, 0, r);
}
