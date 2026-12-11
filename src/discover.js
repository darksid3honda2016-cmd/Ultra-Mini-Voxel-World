
// ---------- discovery: recipes unlock as you find materials, and hidden ruins hold old supplies ----------
const DISC = { fresh: new Set(), n: -1 };
const recKey = r => ITEMS[r.out].key + '@' + r.st;
const recFound = r => r.ins.some(([id]) => P.known.has(id)) || P.known.has(r.out);
function discTick() {
  const j = game.jr; if (!j) return;
  if (!j.rk) { j.rk = RECIPES.filter(recFound).map(recKey); DISC.n = P.known.size; return; } // older saves: count what is known, quietly
  if (P.known.size === DISC.n) return; DISC.n = P.known.size;
  const have = new Set(j.rk), fresh = RECIPES.filter(r => !have.has(recKey(r)) && recFound(r));
  if (!fresh.length) return;
  for (const r of fresh) { j.rk.push(recKey(r)); DISC.fresh.add(RECIPES.indexOf(r)); }
  const names = [...new Set(fresh.map(r => ITEMS[r.out].name.toLowerCase()))];
  if (progOn()) toast('New recipe' + (names.length > 1 ? 's' : '') + ': ' + names.slice(0, 3).join(', ') + (names.length > 3 ? ' and ' + (names.length - 3) + ' more' : ''));
}
const _dsRB = renderBook;
renderBook = function () {
  _dsRB(); if (!DISC.fresh.size) return;
  const box = $('recipes'); let h = box.innerHTML; for (const i of DISC.fresh) h = h.replace(`data-r="${i}"`, `data-r="${i}" data-new="1"`); box.innerHTML = h;
};
const _dsCI = closeInv; closeInv = function () { DISC.fresh.clear(); return _dsCI(); };

// hidden ruins: broken walls on the surface, and a sealed cellar under the floor with a chest
const RU = { size: 96 };
function ruSite(w, rx, rz) {
  if (!w._ru) w._ru = new Map();
  const key = rx + ',' + rz; if (w._ru.has(key)) return w._ru.get(key);
  let site = null;
  if (!game.map && dgRand(w, rx, rz, 31) < .5) {
    const sx = rx * RU.size + 12 + Math.floor(dgRand(w, rx, rz, 32) * 72), sz = rz * RU.size + 12 + Math.floor(dgRand(w, rx, rz, 33) * 72);
    const dg = dgSite(w, Math.floor(sx / DG.size), Math.floor(sz / DG.size)), col = w.column(sx, sz), h = col.h;
    if ((!dg || Math.hypot(dg.sx + 25 - sx, dg.sz - sz) > 42) && h >= SEA + 2 && h <= SEA + 28 && col.bio !== 'beach') site = ruBuild(w, sx, sz, h);
  }
  w._ru.set(key, site); return site;
}
function ruBuild(w, sx, sz, h) {
  const L = [], put = (x, y, z, b) => { if (y > 1 && y < WH - 1) L.push([x, y, z, b]); }, R = 4;
  const hs = (x, y, z, s) => hash3(x, y, z, w.seed + s), brick = (x, y, z) => { const r = hs(x, y, z, 41); return r < .4 ? B.mossy_bricks : r < .6 ? B.cracked_bricks : B.stone_bricks; };
  for (let x = sx - R; x <= sx + R; x++) for (let z = sz - R; z <= sz + R; z++) {
    const g = w.column(x, z).h, edge = Math.abs(x - sx) === R || Math.abs(z - sz) === R, over = Math.abs(x - sx) <= 2 && Math.abs(z - sz) <= 2;
    for (let y = g + 1; y < h; y++) put(x, y, z, B.dirt); // level the ground under the floor
    if (over || hs(x, 0, z, 42) > .28) put(x, h, z, x === sx && z === sz ? B.cracked_bricks : brick(x, h, z)); // floor, whole over the cellar
    const wh = edge ? Math.floor(hs(x, 1, z, 43) * 4) : 0, corner = Math.abs(x - sx) === R && Math.abs(z - sz) === R, top = corner ? 3 + Math.floor(hs(x, 2, z, 44) * 3) : wh;
    for (let y = h + 1; y <= Math.max(top + h, Math.min(g, h + 5)); y++) put(x, y, z, y <= h + top ? brick(x, y, z) : B.air);
  }
  // the cellar: 3 x 3 inside, three blocks high, with no way in but through the floor
  const fy = h - 5;
  for (let x = sx - 2; x <= sx + 2; x++) for (let z = sz - 2; z <= sz + 2; z++) for (let y = fy; y < h; y++) {
    const edge = Math.abs(x - sx) === 2 || Math.abs(z - sz) === 2 || y === fy; put(x, y, z, edge ? brick(x, y, z) : B.air);
  }
  const chest = [sx + 1, fy + 1, sz + 1]; put(...chest, B.chest);
  w.addStructure(L); w.genChests.add(pk(...chest)); if (!w._ruC) w._ruC = new Set(); w._ruC.add(pk(...chest));
  return { sx, sz, h, chest };
}
const _ruGen = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const rx = Math.floor(cx * CS / RU.size), rz = Math.floor(cz * CS / RU.size);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) ruSite(this, rx + a, rz + b);
  return _ruGen.call(this, cx, cz, pre);
};
const _ruLoot = rollLoot;
rollLoot = function (key) {
  const w = game.w; if (!(w._ruC && w._ruC.has(key))) return _ruLoot(key);
  const r = mulberry32(strSeed(key) ^ w.seed ^ 0x5eed), out = Array(18).fill(null), ok = k => I[k] !== undefined;
  const table = [['bronze_ingot', 2, 5], ['tin_ingot', 2, 4], ['copper_ingot', 2, 5], ['glow_shard', 1, 3], ['wheat_seeds', 3, 8], ['cooked_fish', 2, 4], ['torch', 4, 8], ['bandage', 1, 3]].filter(t => ok(t[0]));
  const n = 4 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  const rare = ['bronze_rod', 'bronze_knife', 'bronze_scythe', 'bronze_sickle', 'bronze_hammer', 'iron_shears'].filter(ok), rk = I[rare[Math.floor(r() * rare.length)]];
  let s = Math.floor(r() * 18); while (out[s]) s = (s + 1) % 18; out[s] = { id: rk, n: 1, dur: ITEMS[rk].tool.dur };
  return out;
};
const _ruOpen = openInv;
openInv = function (ctx) { if (ctx && ctx.chest && game.w._ruC && game.w._ruC.has(ctx.chest)) jrMile('ruins'); return _ruOpen(ctx); };
