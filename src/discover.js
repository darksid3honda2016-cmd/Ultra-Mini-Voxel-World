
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

// ---------- the deep: hidden rooms at set depths, richer the lower they sit, and tougher creatures below ----------
// shallow (12 to 26): monster dens · middle (9 to 13): old mine tunnels · bottom (deep layer): sealed treasure vaults
const DEEP = { size: 80, told: false }, DPLOOT = {
  den: [[['flint', 2, 5], ['coal', 3, 8], ['bone', 2, 5], ['torch', 3, 6], ['cooked_meat', 2, 4], ['copper_ingot', 1, 3], ['tin_ingot', 1, 3], ['bandage', 1, 2]], ['stone_pick', 'copper_sword', 'flint_knife', 'wood_rod']],
  mine: [[['coal', 4, 10], ['iron_ingot', 2, 5], ['tin_ingot', 2, 4], ['copper_ingot', 2, 5], ['torch', 6, 12], ['glow_shard', 1, 2], ['bread', 2, 4]], ['bronze_pick', 'bronze_hammer', 'iron_shovel', 'bronze_hoe']],
  vault: [[['voidsteel_ingot', 1, 3], ['iron_ingot', 4, 8], ['glow_shard', 2, 5], ['bronze_ingot', 3, 6], ['ember_core', 1, 1], ['blast_charge', 2, 4], ['cooked_fish', 3, 6]], ['voidsteel_pick', 'voidsteel_sword', 'iron_armor', 'iron_head', 'iron_scythe']],
};
function deepSites(w, rx, rz) {
  if (!w._dp) w._dp = new Map();
  const key = rx + ',' + rz; if (w._dp.has(key)) return w._dp.get(key);
  const out = [];
  if (!game.map) {
    const r = s => dgRand(w, rx, rz, s), at = (a, b) => [rx * DEEP.size + 10 + Math.floor(r(a) * (DEEP.size - 34)), rz * DEEP.size + 10 + Math.floor(r(b) * (DEEP.size - 34))];
    if (r(51) < .55) { const [x, z] = at(52, 53), h = w.column(x, z).h, y = Math.min(h - 9, 16 + Math.floor(r(54) * 10)); if (y >= 12) out.push(dpDen(w, x, y, z)); }
    if (r(61) < .45) { const [x, z] = at(62, 63), h = w.column(x, z).h, y = 9 + Math.floor(r(64) * 5); if (h - y >= 8) out.push(dpMine(w, x, y, z)); }
    if (r(71) < .32) { const [x, z] = at(72, 73), h = w.column(x, z).h; if (h >= 14) out.push(dpVault(w, x, 2, z)); }
  }
  w._dp.set(key, out); return out;
}
function dpRoom(L, x0, y0, z0, x1, y1, z1, wall) { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) L.push([x, y, z, x === x0 || x === x1 || z === z0 || z === z1 || y === y0 || y === y1 ? wall(x, y, z) : B.air]); }
function dpChest(w, L, x, y, z, kind) { L.push([x, y, z, B.chest]); const k = pk(x, y, z); w.genChests.add(k); if (!w._dpC) w._dpC = new Map(); w._dpC.set(k, kind); return k; }
function dpDen(w, x, y, z) {
  const L = [], wall = (a, b, c) => hash3(a, b, c, w.seed + 61) < .4 ? B.moss_stone : B.cobble;
  dpRoom(L, x - 3, y, z - 3, x + 3, y + 4, z + 3, wall);
  const chest = dpChest(w, L, x + 2, y + 1, z + 2, 'den'); w.addStructure(L);
  return { kind: 'den', x, y: y + 1, z, chest, guards: ['husk', 'crawler'] };
}
function dpMine(w, x, y, z) {
  const L = [], len = 22, alongX = hash3(x, y, z, w.seed + 62) < .5;
  for (let i = 0; i <= len; i++) for (let s = -1; s <= 1; s++) {
    const [px, pz] = alongX ? [x + i, z + s] : [x + s, z + i], post = i % 4 === 0;
    L.push([px, y, pz, B.planks]); for (let k = 1; k <= 3; k++) L.push([px, y + k, pz, post && s !== 0 && k < 3 ? B.log : post && k === 3 ? B.planks : B.air]);
    if (i % 8 === 4 && s === 1) L.push([px, y + 2, pz, B.torch]);
  }
  const [ex, ez] = alongX ? [x + len, z] : [x, z + len], chest = dpChest(w, L, ex, y + 1, ez, 'mine'); w.addStructure(L);
  return { kind: 'mine', x: (x + ex) / 2, y: y + 1, z: (z + ez) / 2, chest, guards: ['crawler', 'crawler', 'husk'] };
}
function dpVault(w, x, y, z) {
  const L = [], wall = (a, b, c) => (Math.abs(a - x) === 4 && Math.abs(c - z) === 4) ? B.metal_block : hash3(a, b, c, w.seed + 63) < .5 ? B.stone_bricks : B.deepstone;
  dpRoom(L, x - 4, y, z - 4, x + 4, y + 4, z + 4, wall);
  const chest = dpChest(w, L, x - 2, y + 1, z, 'vault'), c2 = dpChest(w, L, x + 2, y + 1, z, 'vault'); L.push([x, y + 1, z, B.metal_block]); w.addStructure(L);
  return { kind: 'vault', x, y: y + 1, z, chest, c2, guards: ['crawler', 'husk', 'crawler'] };
}
const _dpGen = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const rx = Math.floor(cx * CS / DEEP.size), rz = Math.floor(cz * CS / DEEP.size);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) deepSites(this, rx + a, rz + b);
  return _dpGen.call(this, cx, cz, pre);
};
const _dpLoot = rollLoot;
rollLoot = function (key) {
  const w = game.w, kind = w._dpC && w._dpC.get(key); if (!kind) return _dpLoot(key);
  const r = mulberry32(strSeed(key) ^ w.seed ^ 0xdee9), out = Array(18).fill(null), ok = k => I[k] !== undefined, [tb, rares] = DPLOOT[kind], table = tb.filter(t => ok(t[0]));
  const n = 4 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  if (r() < (kind === 'den' ? .4 : .75)) { const rs = rares.filter(ok), id = I[rs[Math.floor(r() * rs.length)]], it = ITEMS[id]; let s = Math.floor(r() * 18); while (out[s]) s = (s + 1) % 18; out[s] = { id, n: 1, dur: it.tool ? it.tool.dur : it.adur || 120 }; }
  return out;
};
const _dpOpen = openInv;
openInv = function (ctx) { const k = ctx && ctx.chest && game.w._dpC && game.w._dpC.get(ctx.chest); if (k === 'vault') jrMile('vault'); else if (k === 'den' || k === 'mine') jrMile('dungeon'); return _dpOpen(ctx); };
// creatures below the middle layer are tougher, and the deep caves are busier
const _dpSM = spawnMob;
spawnMob = function (type, x, y, z, opt = {}) {
  const e = _dpSM(type, x, y, z, opt), d = MOBDEF[type];
  if (e && d && d.kind === 'hostile' && !d.boss && y < 12 && !opt.tame) { e.hp = Math.round(e.hp * (y < 8 ? 1.8 : 1.4)); e.deep = 1; }
  return e;
};
function dpTick() {
  const w = game.w; if (!w || !w._dp || P.spectator || P.dead) return;
  const under = P.pos.y < 11 && w.skyAt(Math.floor(P.pos.x), Math.floor(P.pos.y) + 1, Math.floor(P.pos.z)) < .2;
  if (under && !DEEP.told) { DEEP.told = true; toast('The deep layer: the rarest ore, and tougher creatures'); }
  if (R().hostiles === false) return;
  for (const list of w._dp.values()) for (const s of list) {
    if (s.woke || Math.hypot(P.pos.x - s.x, P.pos.z - s.z) > 13 || Math.abs(P.pos.y - s.y) > 6 || !w.loaded(Math.floor(s.x), Math.floor(s.z))) continue;
    s.woke = true; s.guards.forEach((t, i) => { const a = i * 2.1; spawnMob(t, s.x + Math.cos(a) * 1.5 + .5, s.y, s.z + Math.sin(a) * 1.5 + .5); });
    toast(s.kind === 'vault' ? 'Something stirs in the vault' : s.kind === 'mine' ? 'You hear scratching down the old tunnel' : 'A den, and its keepers'); sfx('mob', 90);
  }
  if (under && Math.random() < .2 && mobs.filter(e => e.deep).length < 5) {
    const a = Math.random() * 6.283, x = Math.floor(P.pos.x + Math.cos(a) * 14), z = Math.floor(P.pos.z + Math.sin(a) * 14);
    for (let y = Math.floor(P.pos.y) + 4; y > 2 && y > P.pos.y - 6; y--) if (w.loaded(x, z) && canStand(x, y, z) && w.skyAt(x, y, z) < .2 && w.blockLightAt(x + .5, y + .5, z + .5) < .2) { spawnMob(Math.random() < .7 ? 'crawler' : 'husk', x + .5, y, z + .5); break; }
  }
}
const _dpJT = jrTick; jrTick = function (dt) { _dpJT(dt); if ((DEEP.t = (DEEP.t || 0) - dt) <= 0) { DEEP.t = 1; try { dpTick(); } catch (e) { } } };
