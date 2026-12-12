// ===== Prebuilt places: towns, wayside ruins, and the castle with its dungeon and boss =====
// Every open world (story maps and deep layers keep their own) now holds:
// - Towns, in about half of every 288 x 288 block area: a plaza with a covered well and lamp posts, gravel roads, and up to
//   eight homes with gardens out back. Each home has a bed, a table and chair, shelves, candles on the table and shelf, and a
//   torch by the door; some keep a chest. A merchant keeps a market stall in some towns by day.
// - Wayside places, in about four of every ten 120 x 120 areas: watchtowers with a chest on top, ruined cottages, shrines,
//   and abandoned cabins.
// - One great castle in every 768 x 768 area (the first stands 170 to 260 blocks from the world's centre): curtain walls,
//   four round towers, a gatehouse with a portcullis, a courtyard with gardens, a well and a stable, and a three-storey keep
//   with a great hall, a library, the lord's chamber and a roof walk. Eleven chests are hidden around it. Under a cracked
//   flagstone in the keep a stair leads to the dungeon: a guard room, cells, a secret vault, a crypt, and the arena of
//   Morvane, the Iron Castellan. Like the crypts, the lit brazier in the arena is the dungeon's record: Morvane's death puts
//   it out, which unseals his chest and stops him coming back.
// All of it is placed from the world seed, so nothing extra is saved; chests and the arena brazier are ordinary saved blocks.
const TOWN = { size: 288, told: new Set() }, RUIN = { size: 120, told: new Set() }, KEEP = { size: 768, told: new Set(), hatch: new Set(), down: new Set() };
const stR = (w, a, b, s) => hash3(a, 913, b, w.seed + s);
const stNo = w => !!(game.map || w.layer);
function stB(w) {
  const L = [], S = { L, w, chests: [] };
  S.put = (x, y, z, b) => { if (b !== undefined && y > 1 && y < WH - 1) L.push([x, y, z, b]); };
  S.box = (x0, y0, z0, x1, y1, z1, f) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) S.put(x, y, z, typeof f === 'function' ? f(x, y, z) : f); };
  // a room: walls, floor and ceiling from f, air inside
  S.room = (x0, y0, z0, x1, y1, z1, f) => S.box(x0, y0, z0, x1, y1, z1, (x, y, z) => (x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1) ? (typeof f === 'function' ? f(x, y, z) : f) : B.air);
  S.chest = (x, y, z, tier) => { S.put(x, y, z, B.chest); S.chests.push([pk(x, y, z), tier]); };
  S.done = () => { w.addStructure(L); if (!w._stLoot) w._stLoot = new Map(); for (const [k, t] of S.chests) { w.genChests.add(k); w._stLoot.set(k, t); } };
  S.brick = (x, y, z) => { const r = hash3(x, y, z, w.seed + 41); return r < .14 ? B.mossy_bricks : r < .26 ? B.cracked_bricks : B.stone_bricks; };
  return S;
}
// how flat and dry a patch of ground is
function stSurvey(w, x, z, R, step) {
  const hs = []; let wet = 0;
  for (let a = -R; a <= R; a += step) for (let b = -R; b <= R; b += step) { const c = w.column(x + a, z + b); hs.push(c.h); if (c.h <= SEA) wet++; }
  hs.sort((p, q) => p - q); return { med: hs[hs.length >> 1], lo: hs[0], hi: hs[hs.length - 1], wet: wet / hs.length, bio: w.column(x, z).bio };
}
// level a rectangle to height G, easing the ground around it back to the land over `edge` blocks; trees above it are cleared
function stFlat(S, w, x0, z0, x1, z1, G, edge, deep) {
  for (let x = x0 - edge; x <= x1 + edge; x++) for (let z = z0 - edge; z <= z1 + edge; z++) {
    const d = Math.max(x0 - x, 0, x - x1, z0 - z, 0, z - z1), c = w.column(x, z);
    if (d > 0 && c.h <= SEA) continue;
    const t = d === 0 ? G : Math.round(G + (c.h - G) * Math.min(1, Math.pow(d / (edge + 1), .8)));
    if (d > 0 && t === c.h && c.h < G - 2) continue;
    if (c.h < t) for (let y = c.h + 1; y < t; y++) S.put(x, y, z, deep && t - y > 2 ? deep : B.dirt);
    S.put(x, t, z, c.bio === 'desert' ? B.sand : B.grass);
    for (let y = t + 1, top = Math.max(c.h, t) + (d === 0 ? 11 : 9); y <= top; y++) S.put(x, y, z, B.air);
  }
}
// keep clear of crypts, raider camps and the cosmic wells and their temples
function stFree(w, x, z, r) {
  const near = (sx, sz, rr) => Math.hypot(sx - x, sz - z) < r + rr;
  if (typeof dgSite === 'function') { const rx = Math.floor(x / DG.size), rz = Math.floor(z / DG.size); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = dgSite(w, rx + a, rz + b); if (s && near(s.sx + 22, s.sz, 34)) return false; } }
  if (typeof cbCamp === 'function') { const rx = Math.floor(x / CAMP.size), rz = Math.floor(z / CAMP.size); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = cbCamp(w, rx + a, rz + b); if (s && near(s.cx, s.cz, 14)) return false; } }
  if (typeof w.cosmicSite === 'function') { const RG = typeof COSMIC_RG === 'number' ? COSMIC_RG : 448, rx = Math.floor(x / RG), rz = Math.floor(z / RG); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = w.cosmicSite(rx + a, rz + b); if (s && near(s.X, s.Z, s.RC + 48)) return false; } }
  return true;
}
// ---------- homes ----------
// f: the side the door faces (0 +z, 1 -z, 2 +x, 3 -x); hw, hd: half width along the door wall and half depth
function tnHouse(S, w, cx, cz, hw, hd, G, f, style, o = {}) {
  const fx = [0, 0, 1, -1][f], fz = [1, -1, 0, 0][f], sx = -fz, sz = fx, D = 2 * hd, W = 2 * hw;
  const at = (a, b) => [cx + fx * (hd - a) + sx * (b - hw), cz + fz * (hd - a) + sz * (b - hw)];
  const P = (a, y, b, blk) => { const [x, z] = at(a, b); S.put(x, y, z, blk); };
  const desert = w.column(cx, cz).bio === 'desert';
  const wall = desert ? B.sandstone : style === 1 ? B.cobble : style === 2 ? B.brick : B.planks, corner = desert ? B.sandstone : B.log;
  const roof = style === 0 ? B.thatch_roof : B.wood_roof, base = desert ? B.sandstone : B.cobble;
  for (let a = 0; a <= D; a++) for (let b = 0; b <= W; b++) {
    const edge = a === 0 || a === D || b === 0 || b === W; P(a, G, b, edge ? base : B.planks);
    for (let y = G + 1; y <= G + 3; y++) {
      if (!edge) { P(a, y, b, B.air); continue; }
      const cor = (a === 0 || a === D) && (b === 0 || b === W), win = y === G + 2 && ((a === 0 || a === D) ? b % 2 === 1 && b !== hw : a % 2 === 1);
      P(a, y, b, cor ? corner : win ? B.glass : wall);
    }
  }
  const door = fz ? B.door_cx : B.door_cz; P(0, G + 1, hw, door); P(0, G + 2, hw, door); P(-1, G, hw, base);
  P(-1, G + 1, hw + 1, B.log); P(-1, G + 2, hw + 1, B.torch); // the lamp by the door
  // gable roof with the ridge along the door wall, one block of overhang
  for (let k = 0; k <= hd + 1; k++) {
    const y = G + 4 + k, aL = k - 1, aR = D + 1 - k; if (aL > aR) break;
    for (let b = -1; b <= W + 1; b++) { P(aL, y, b, roof); P(aR, y, b, roof); if (k > 0) { P(aL, y - 1, b, B.planks); P(aR, y - 1, b, B.planks); } }
    for (let a = aL + 1; a < aR; a++) { P(a, y, 0, B.planks); P(a, y, W, B.planks); }
  }
  if (style) for (let y = G + 4; y <= G + 7 + hd; y++) P(D, y, W - 1, B.brick); // chimney
  // inside: bed, table with a candle, a chair, a shelf with a candle, barrel, rug, and a chest in some homes
  P(hd, G + 1, hw, B.rug); P(D - 1, G + 1, 1, B.bed); P(D - 2, G + 1, 1, B.bed);
  P(D - 1, G + 1, W - 1, B.table); P(D - 1, G + 2, W - 1, B.candle); P(D - 2, G + 1, W - 1, B.chair);
  P(1, G + 1, W - 1, B.bookshelf); P(1, G + 2, W - 1, B.candle); P(1, G + 1, 1, B.barrel);
  if (o.chest) { const [x, z] = at(hd, 1); S.chest(x, G + 1, z, 'home'); } else P(hd, G + 1, 1, B.crate);
  if (o.garden) { // a fenced garden out back: wheat, flowers and berries round a little pond, with a torch on the corner post
    for (let a = D + 2; a <= D + 6; a++) for (let b = 0; b <= W; b++) {
      const edge = a === D + 2 || a === D + 6 || b === 0 || b === W;
      if (edge) { P(a, G, b, B.grass); P(a, G + 1, b, B.plank_slab); continue; }
      if (b === hw && a === D + 4) { P(a, G, b, B.water); P(a, G + 1, b, B.air); continue; }
      if (a === D + 4) { P(a, G, b, B.grass); P(a, G + 1, b, [B.flower_red, B.flower_yellow, B.flower_blue][(b + a) % 3]); continue; }
      if ((b + style) % 4 === 3) { P(a, G, b, B.grass); P(a, G + 1, b, B.berry_bush); continue; }
      P(a, G, b, B.farmland_wet); P(a, G + 1, b, B.wheat_3);
    }
    P(D + 2, G + 1, 0, B.log); P(D + 2, G + 2, 0, B.torch); P(D + 2, G + 1, hw, B.air);
  }
}
// a covered well: stone rim, water below, four posts and a shingle roof
function stWell(S, x, z, G) {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (a || b) { S.put(x + a, G, z + b, B.stone_bricks); S.put(x + a, G + 1, z + b, a && b ? B.log : B.stone_bricks); }
    else { S.put(x, G, z, B.air); for (let y = G - 4; y < G; y++) S.put(x, y, z, B.water); }
    if (a && b) for (let y = G + 2; y <= G + 3; y++) S.put(x + a, y, z + b, B.log);
    S.put(x + a, G + 4, z + b, B.wood_roof);
  }
  S.put(x, G + 1, z, B.air);
}
function stLamp(S, x, z, G) { for (let y = G + 1; y <= G + 3; y++) S.put(x, y, z, B.log); S.put(x, G + 4, z, B.lantern); }
// ---------- towns ----------
function tnSite(w, rx, rz) {
  if (!w._tn) w._tn = new Map(); const key = rx + ',' + rz; if (w._tn.has(key)) return w._tn.get(key);
  w._tn.set(key, null); let site = null;
  if (!stNo(w) && stR(w, rx, rz, 1) < .6) for (let t = 0; t < 7 && !site; t++) {
    const X = rx * TOWN.size + 48 + Math.floor(stR(w, rx * 17 + t, rz, 2) * (TOWN.size - 96)), Z = rz * TOWN.size + 48 + Math.floor(stR(w, rx, rz * 17 + t, 3) * (TOWN.size - 96));
    const s = stSurvey(w, X, Z, 24, 4);
    if (s.wet > .12 || s.hi - s.lo > 22 || s.med < SEA || s.med > SEA + 24) continue;
    const k = ksNear(w, X, Z); if ((k && Math.hypot(k.X - X, k.Z - Z) < 90) || !stFree(w, X, Z, 34)) continue;
    site = tnBuild(w, X, Z, Math.max(SEA + 2, s.med), 't' + key);
  }
  w._tn.set(key, site); return site;
}
function tnBuild(w, X, Z, G, id) {
  const S = stB(w), r = (k) => hash3(X, k, Z, w.seed + 61), desert = w.column(X, Z).bio === 'desert';
  stFlat(S, w, X - 25, Z - 25, X + 25, Z + 25, G, 7);
  const road = (x, z) => S.put(x, G, z, hash3(x, 3, z, w.seed) < .22 ? B.cobble : desert ? B.sandstone : B.gravel);
  for (let u = -25; u <= 25; u++) for (let v = -1; v <= 1; v++) { road(X + u, Z + v); road(X + v, Z + u); }
  for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) { const d = Math.hypot(a, b); if (d <= 5.3) S.put(X + a, G, Z + b, d > 4.4 ? B.stone_bricks : (a + b) & 1 ? B.cobble : B.stone_bricks); }
  stWell(S, X, Z, G);
  for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) stLamp(S, X + a, Z + b, G);
  const RD = [[1, 0], [0, -1], [-1, 0], [0, 1]]; let market = null, homes = 0;
  for (let q = 0; q < 4; q++) {
    const [dx, dz] = RD[q], nx = dz, nz = -dx;
    for (const [u, side] of [[7, 1], [18, -1]]) stLamp(S, X + dx * u + nx * 2 * side, Z + dz * u + nz * 2 * side, G);
    for (const u of [11, 20]) {
      const pick = r(q * 7 + u), hw = 2 + (r(q * 5 + u) < .5 ? 1 : 0), hd = 2 + (r(q * 3 + u + 1) < .45 ? 1 : 0);
      const f = -nz === 1 ? 0 : -nz === -1 ? 1 : -nx === 1 ? 2 : 3;
      if (!market && pick < .16 && u === 11) { market = tnMarket(S, X + dx * u + nx * 5, Z + dz * u + nz * 5, G, dx, dz, nx, nz); continue; }
      if (pick < .26 && homes >= 3) { tnCommons(S, X + dx * u + nx * 8, Z + dz * u + nz * 8, G); continue; }
      tnHouse(S, w, X + dx * u + nx * (3 + hd), Z + dz * u + nz * (3 + hd), hw, hd, G, f, Math.floor(r(q * 11 + u) * 3), { chest: r(q * 13 + u) < .5, garden: true }); homes++;
    }
  }
  S.done();
  return { id, X, Z, G, market };
}
// a market stall: a striped awning on four posts over a counter of tables, crates and barrels, with a lantern
function tnMarket(S, x, z, G, dx, dz, nx, nz) {
  const at = (u, v) => [x + dx * u + nx * v, z + dz * u + nz * v];
  for (let u = -3; u <= 3; u++) for (let v = -2; v <= 2; v++) {
    const [px, pz] = at(u, v); S.put(px, G, pz, B.cobble);
    if (Math.abs(u) === 3 && Math.abs(v) === 2) for (let y = G + 1; y <= G + 3; y++) S.put(px, y, pz, B.log);
    S.put(px, G + 4, pz, (u + 3) % 2 ? B.concrete_red : B.concrete_yellow);
  }
  for (let u = -2; u <= 2; u++) { const [px, pz] = at(u, -1); S.put(px, G + 1, pz, u === 0 ? B.table : u & 1 ? B.crate : B.barrel); }
  let [px, pz] = at(0, -1); S.put(px, G + 2, pz, B.lantern); [px, pz] = at(2, 1); S.put(px, G + 1, pz, B.barrel);
  const s = at(0, 1); return [s[0] + .5, G + 1, s[1] + .5];
}
// a shared garden: a hedge round flower beds and a pond, a bench and a lamp
function tnCommons(S, x, z, G) {
  for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
    const e = Math.max(Math.abs(a), Math.abs(b)); S.put(x + a, G, z + b, B.grass);
    if (e === 4) { if (a !== 0 && b !== 0) S.put(x + a, G + 1, z + b, B.leaves); continue; }
    if (Math.abs(a) <= 1 && Math.abs(b) <= 1) { S.put(x + a, G, z + b, B.water); continue; }
    if (a === 0 || b === 0) { S.put(x + a, G, z + b, B.gravel); continue; }
    S.put(x + a, G + 1, z + b, [B.flower_red, B.flower_yellow, B.flower_blue, B.tallgrass][(a * 3 + b * 7 + 40) % 4]);
  }
  S.put(x + 2, G + 1, z - 2, B.chair); stLamp(S, x - 3, z - 3, G);
}
// ---------- wayside places ----------
function rnSite(w, rx, rz) {
  if (!w._rn) w._rn = new Map(); const key = rx + ',' + rz; if (w._rn.has(key)) return w._rn.get(key);
  w._rn.set(key, null); let site = null;
  if (!stNo(w) && stR(w, rx, rz, 11) < .45) for (let t = 0; t < 5 && !site; t++) {
    const X = rx * RUIN.size + 18 + Math.floor(stR(w, rx * 13 + t, rz, 12) * (RUIN.size - 36)), Z = rz * RUIN.size + 18 + Math.floor(stR(w, rx, rz * 13 + t, 13) * (RUIN.size - 36));
    const s = stSurvey(w, X, Z, 6, 3);
    if (s.wet > 0 || s.hi - s.lo > 7 || s.med > WH - 20) continue;
    const k = ksNear(w, X, Z), tn = tnNear(w, X, Z);
    if ((k && Math.hypot(k.X - X, k.Z - Z) < 70) || (tn && Math.hypot(tn.X - X, tn.Z - Z) < 48) || !stFree(w, X, Z, 14)) continue;
    site = rnBuild(w, X, Z, s.med, Math.floor(stR(w, rx, rz, 14) * 4), 'r' + key);
  }
  w._rn.set(key, site); return site;
}
function rnBuild(w, X, Z, G, type, id) {
  const S = stB(w);
  stFlat(S, w, X - 6, Z - 6, X + 6, Z + 6, G, 4);
  if (type === 0) { // watchtower: a stone tower with a stair round a centre post, a lookout with a chest on top
    const T = 12;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let y = G; y <= G + T; y++) {
      const edge = Math.abs(a) === 2 || Math.abs(b) === 2;
      S.put(X + a, y, Z + b, y === G ? B.cobble : edge ? (y > G + 2 && y % 4 === 1 && (a === 0 || b === 0) ? B.air : S.brick(X + a, y, Z + b)) : a === 0 && b === 0 ? B.log : B.air);
    }
    for (let y = G + 1; y <= G + 2; y++) S.put(X, y, Z + 2, B.air); // doorway
    const ring = [[1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0]];
    for (let y = G + 1; y < G + T; y++) { const [a, b] = ring[(y - G) % 8]; S.put(X + a, y, Z + b, B.stone_bricks); }
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const e = Math.max(Math.abs(a), Math.abs(b)); S.put(X + a, G + T, Z + b, B.planks); if (e === 3 && (a + b) % 2 === 0) S.put(X + a, G + T + 1, Z + b, B.stone_bricks); else S.put(X + a, G + T + 1, Z + b, B.air); }
    const [la, lb] = ring[(T - 1) % 8]; S.put(X + la, G + T, Z + lb, B.air);
    S.chest(X - 2, G + T + 1, Z + 2, 'tower'); S.put(X + 2, G + T + 1, Z - 2, B.lantern); S.put(X, G + T + 1, Z, B.log); S.put(X, G + T + 2, Z, B.torch);
  } else if (type === 1) { // ruined cottage: broken mossy walls, a fallen roof, a chest under the rubble
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
      const edge = Math.abs(a) === 3 || Math.abs(b) === 3, hgt = 1 + Math.floor(hash3(X + a, 5, Z + b, w.seed) * 3.4);
      S.put(X + a, G, Z + b, edge ? B.cobble : hash3(X + a, 6, Z + b, w.seed) < .3 ? B.gravel : B.planks);
      if (edge && !(b === 3 && a === 0)) for (let y = G + 1; y <= G + hgt; y++) S.put(X + a, y, Z + b, hash3(X + a, y, Z + b, w.seed) < .45 ? B.moss_stone : B.cobble);
      else if (!edge && hash3(X + a, 7, Z + b, w.seed) < .18) S.put(X + a, G + 1, Z + b, B.cobble);
    }
    S.put(X - 2, G + 1, Z - 2, B.crate); S.put(X + 2, G + 1, Z - 2, B.table); S.put(X + 2, G + 2, Z - 2, B.candle); S.put(X - 1, G + 1, Z + 1, B.wood_roof); S.put(X + 1, G + 1, Z, B.wood_roof);
    S.chest(X - 2, G + 1, Z + 1, 'ruin'); S.put(X - 2, G + 2, Z + 1, B.cobble);
  } else if (type === 2) { // wayside shrine: a stepped stone plinth, a statue column with a gold cap, candles and a ring of flowers
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const d = Math.hypot(a, b);
      if (d <= 2.5) S.put(X + a, G + 1, Z + b, B.stone_bricks); if (d <= 1.5) S.put(X + a, G + 2, Z + b, B.stone_bricks);
      if (d > 3 && d <= 4.2) S.put(X + a, G + 1, Z + b, [B.flower_red, B.flower_yellow, B.flower_blue][(a + b + 9) % 3]); }
    for (let y = G + 3; y <= G + 6; y++) S.put(X, y, Z, y === G + 5 ? B.moss_stone : B.stone_bricks); S.put(X, G + 7, Z, B.gold_block);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) S.put(X + a, G + 3, Z + b, B.candle);
    S.put(X + 2, G + 2, Z + 2, B.lantern);
  } else { // abandoned cabin: a log hut with a bedroll and a chest, a cold campfire and a woodpile outside
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let y = G; y <= G + 4; y++) {
      const edge = Math.abs(a) === 2 || Math.abs(b) === 2;
      S.put(X + a, y, Z + b, y === G ? B.planks : y === G + 4 ? B.thatch_roof : edge ? (y === G + 2 && (a === 0 || b === 0) ? B.glass : B.log_wall) : B.air);
    }
    for (let y = G + 1; y <= G + 2; y++) S.put(X, y, Z + 2, B.door_cx);
    S.put(X - 1, G + 1, Z - 1, B.bedroll); S.chest(X + 1, G + 1, Z - 1, 'ruin'); S.put(X + 1, G + 1, Z + 1, B.crate); S.put(X + 1, G + 2, Z + 1, B.candle);
    S.put(X + 4, G + 1, Z + 3, B.campfire); for (let k = 0; k < 3; k++) S.put(X - 4, G + 1, Z - 1 + k, B.log_x);
  }
  S.done(); return { id, X, Z, G, type };
}
// ---------- the castle ----------
function ksSite(w, rx, rz) {
  if (!w._ks) w._ks = new Map(); const key = rx + ',' + rz; if (w._ks.has(key)) return w._ks.get(key);
  w._ks.set(key, null); let site = null;
  if (!stNo(w)) for (let t = 0; t < (rx || rz ? 10 : 40) && !site; t++) {
    let X, Z;
    if (!rx && !rz) { const a = stR(w, t, 5, 21) * 6.283, d = 170 + stR(w, t, 6, 22) * 90; X = Math.round(Math.cos(a) * d); Z = Math.round(Math.sin(a) * d); }
    else { X = rx * KEEP.size - KEEP.size / 2 + 90 + Math.floor(stR(w, rx * 31 + t, rz, 23) * (KEEP.size - 180)); Z = rz * KEEP.size - KEEP.size / 2 + 90 + Math.floor(stR(w, rx, rz * 31 + t, 24) * (KEEP.size - 180)); }
    const s = stSurvey(w, X, Z + 3, 32, 4);
    if (s.wet > .15 || s.hi - s.lo > 30 || !stFree(w, X, Z, 46)) continue;
    site = ksBuild(w, X, Z, clamp(s.med + 1, SEA + 3, 38), 'k' + key);
  }
  w._ks.set(key, site); return site;
}
const ksReg = v => Math.floor((v + KEEP.size / 2) / KEEP.size);
function ksNear(w, x, z) { return ksSite(w, ksReg(x), ksReg(z)); }
function tnNear(w, x, z) { return tnSite(w, Math.floor(x / TOWN.size), Math.floor(z / TOWN.size)); }
function ksBuild(w, X, Z, F, id) {
  const S = stB(w), br = S.brick, P = (a, y, b, blk) => S.put(X + a, y, Z + b, blk);
  stFlat(S, w, X - 28, Z - 28, X + 28, Z + 34, F, 8, B.cobble);
  for (let a = -28; a <= 28; a++) for (let b = -28; b <= 28; b++) if (Math.max(Math.abs(a), Math.abs(b)) >= 24) for (let y = F - 3; y <= F; y++) P(a, y, b, B.cobble);
  // curtain walls, two thick with a walk on top, crenellations and arrow slits
  for (let a = -26; a <= 26; a++) for (let b = -26; b <= 26; b++) {
    const e = Math.max(Math.abs(a), Math.abs(b)); if (e < 25) continue; const outer = e === 26;
    for (let y = F + 1; y <= F + 9; y++) P(a, y, b, outer && y >= F + 5 && y <= F + 6 && (a + b + 50) % 5 === 0 && Math.min(Math.abs(a), Math.abs(b)) < 22 ? B.air : y === F + 1 ? B.moss_stone : br(X + a, y, Z + b));
    if (outer && (a + b) % 2 === 0) P(a, F + 10, b, br(X + a, F + 10, Z + b));
  }
  // four round corner towers: a spiral stair, a lookout room with a chest, a crenellated rim and a pointed roof
  const ring = [[2, 0], [2, 1], [1, 2], [0, 2], [-1, 2], [-2, 1], [-2, 0], [-2, -1], [-1, -2], [0, -2], [1, -2], [2, -1]];
  for (const [ta, tb] of [[-26, -26], [26, -26], [-26, 26], [26, 26]]) {
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) {
      const d = Math.hypot(a, b); if (d > 5.2) continue; const x = X + ta + a, z = Z + tb + b;
      for (let y = F - 6; y <= F; y++) S.put(x, y, z, B.cobble);
      for (let y = F + 1; y <= F + 15; y++) {
        let blk = d > 3.6 ? br(x, y, z) : d < 1 ? B.stone_bricks : B.air;
        if (y === F + 9 && d <= 3.6) blk = B.planks; if (y === F + 15) blk = B.stone_bricks;
        if (d > 3.6 && (y === F + 12 || y === F + 4) && (Math.abs(a) < 1 || Math.abs(b) < 1)) blk = B.glass;
        S.put(x, y, z, blk);
      }
      if (d > 4.2 && (a + b) % 2 === 0) S.put(x, F + 16, z, br(x, F + 16, z));
      for (let k = 0; k <= 6; k++) { const rr = 4.4 - k * .72; if (d <= rr) S.put(x, F + 17 + k, z, d > rr - 1.1 ? B.wood_roof : B.planks); }
    }
    S.put(X + ta, F + 24, Z + tb, B.gold_block);
    for (let y = F + 1; y <= F + 8; y++) { const [a, b] = ring[(y - F - 1) % 12]; S.put(X + ta + a, y, Z + tb + b, B.stone_bricks); }
    for (let y = F + 6; y <= F + 8; y++) { const [a, b] = ring[(y - F - 1) % 12]; S.put(X + ta + a, F + 9, Z + tb + b, B.air); }
    const ia = -Math.sign(ta), ib = -Math.sign(tb);
    for (let y = F + 1; y <= F + 2; y++) for (let k = 2; k <= 5; k++) S.put(X + ta + ia * k, y, Z + tb + ib * 2, B.air); // door to the courtyard
    for (const [ua, ub] of [[ia, 0], [0, ib]]) for (let k = 3; k <= 5; k++) for (let y = F + 10; y <= F + 11; y++) S.put(X + ta + ua * k, y, Z + tb + ub * k, B.air); // doors to the wall walk
    S.chest(X + ta - ia * 2, F + 10, Z + tb + ib * 2, 'tower'); S.put(X + ta + ia * 2, F + 10, Z + tb - ib * 2, B.lantern);
    S.put(X + ta - ia * 2, F + 10, Z + tb - ib * 2, B.table); S.put(X + ta - ia * 2, F + 11, Z + tb - ib * 2, B.candle);
  }
  // the gatehouse over the south gate: a passage under a portcullis, a guard room above it, banners on its face
  for (let a = -7; a <= 7; a++) for (let b = 22; b <= 29; b++) for (let y = F + 1; y <= F + 14; y++) {
    const edge = Math.abs(a) === 7 || b === 22 || b === 29 || y === F + 14 || y === F + 9;
    let blk = edge || y <= F + 8 ? br(X + a, y, Z + b) : B.air;
    if (Math.abs(a) <= 2 && y <= F + 5) blk = B.air;
    if (edge && b === 29 && y >= F + 11 && y <= F + 12 && Math.abs(a) % 3 === 1) blk = B.glass;
    P(a, y, b, blk);
    if (y === F + 14 && (Math.abs(a) === 7 || b === 22 || b === 29) && (a + b) % 2 === 0) P(a, F + 15, b, br(X + a, F + 15, Z + b));
  }
  for (let a = -2; a <= 2; a++) { P(a, F + 5, 29, B.gate); if (!(a & 1)) P(a, F + 4, 29, B.gate); }
  for (const s of [-1, 1]) { for (let y = F + 10; y <= F + 11; y++) for (let b = 25; b <= 26; b++) P(7 * s, y, b, B.air); // doors from the walk into the gate room
    for (let y = F + 7; y <= F + 12; y++) P(4 * s, y, 30, y === F + 7 ? B.concrete_yellow : B.concrete_red);
    P(4 * s, F + 1, 31, B.cobble); P(4 * s, F + 2, 31, B.torch); }
  S.chest(X + 5, F + 10, Z + 27, 'tower'); S.put(X - 5, F + 10, Z + 27, B.table); S.put(X - 5, F + 11, Z + 27, B.lantern); S.put(X - 4, F + 10, Z + 27, B.chair);
  for (let b = 30; b <= 34; b++) for (let a = -2; a <= 2; a++) P(a, F, b, B.gravel); // the approach
  // the courtyard: a path to the keep, lamp posts, flower gardens with hedges, a well, a stable and a training yard
  for (let b = -5; b <= 24; b++) for (let a = -1; a <= 1; a++) P(a, F, b, hash3(a, 2, b, w.seed) < .25 ? B.cobble : B.gravel);
  for (const b of [-2, 5, 12, 19]) for (const s of [-1, 1]) stLamp(S, X + 3 * s, Z + b, F);
  for (const s of [-1, 1]) for (let a = 5; a <= 11; a++) for (let b = 3; b <= 13; b++) {
    const x = s * a, e = a === 5 || a === 11 || b === 3 || b === 13;
    if (e) { if (!(a === 5 && b === 8)) P(x, F + 1, b, B.leaves); continue; }
    P(x, F + 1, b, (a === 8 || b === 8) ? B.air : [B.flower_red, B.flower_yellow, B.flower_blue, B.berry_bush][(a + b * 3) % 4]);
    if (a === 8 || b === 8) P(x, F, b, B.gravel);
  }
  P(8, F + 1, 8, B.air); P(8, F, 8, B.chest); S.chests.push([pk(X + 8, F, Z + 8), 'hidden']); P(8, F + 1, 8, B.moss_block); // buried under a moss mound
  P(-8, F + 1, 8, B.lantern);
  stWell(S, X - 16, Z + 16, F);
  for (let a = 14; a <= 22; a++) for (let b = 10; b <= 20; b++) { // stable: a thatch lean-to on posts, hay, crates and barrels
    if ((a === 14 || a === 22) && (b === 10 || b === 15 || b === 20)) for (let y = F + 1; y <= F + 3; y++) P(a, y, b, B.log);
    P(a, F + 4, b, B.thatch_roof); P(a, F, b, B.dirt);
  }
  for (let b = 11; b <= 19; b++) P(22, F + 1, b, B.planks);
  for (const [a, b, h] of [[20, 12, 2], [21, 12, 1], [20, 13, 1], [21, 18, 2], [20, 18, 1], [21, 17, 1]]) for (let y = F + 1; y <= F + h; y++) P(a, y, b, B.thatch);
  P(21, F + 1, 18, B.chest); S.chests.push([pk(X + 21, F + 1, Z + 18), 'hidden']); // hidden in the hay
  P(16, F + 1, 11, B.barrel); P(17, F + 1, 11, B.crate); P(16, F + 1, 19, B.drying_rack !== undefined ? B.drying_rack : B.crate); P(15, F + 3, 15, B.lantern);
  for (const b of [-1, 3, 7]) { P(-20, F + 1, b, B.log); P(-20, F + 2, b, B.concrete_red); P(-20, F + 3, b, B.concrete_yellow); } // archery targets
  P(-15, F + 1, 0, B.crate); P(-15, F + 1, 1, B.barrel); P(-15, F + 1, 2, B.workbench);
  ksKeep(S, w, X, Z, F);
  const dg = ksDungeon(S, w, X, Z, F);
  S.done();
  if (!w._ksBoss) w._ksBoss = new Map();
  const site = Object.assign({ id, X, Z, F, hatch: [X - 9, F, Z - 20] }, dg);
  w._ksBoss.set(pk(...site.chest), site);
  return site;
}
// the keep: a great hall with feast tables and a throne, a library and the lord's chamber above, a roof walk with turrets
function ksKeep(S, w, X, Z, F) {
  const br = S.brick, P = (a, y, b, blk) => S.put(X + a, y, Z + b, blk), C = (a, y, b, t) => S.chest(X + a, y, Z + b, t);
  const A0 = -11, A1 = 11, B0 = -22, B1 = -6;
  for (let a = A0; a <= A1; a++) for (let b = B0; b <= B1; b++) for (let y = F; y <= F + 14; y++) {
    const edge = a === A0 || a === A1 || b === B0 || b === B1, x = X + a, z = Z + b;
    let blk = B.air;
    if (y === F) blk = (a + b) & 1 ? B.stone_bricks : B.cracked_bricks;
    else if (y === F + 7 || y === F + 13) blk = edge ? br(x, y, z) : B.planks;
    else if (edge) { blk = br(x, y, z); const win = (y >= F + 3 && y <= F + 4) || (y >= F + 9 && y <= F + 10);
      if (win && ((b === B0 || b === B1) ? (a + 11) % 4 === 2 : (b + 22) % 4 === 2)) blk = B.glass; }
    else if (y === F + 14) blk = (a + b) % 2 === 0 && (a === A0 + 1 || a === A1 - 1 || b === B0 + 1 || b === B1 - 1) ? B.air : B.air;
    S.put(x, y, z, blk);
    if (y === F + 14 && edge && (a + b) % 2 === 0) S.put(x, y, z, br(x, y, z));
    if (y === F + 14 && edge && (a + b) % 2 !== 0) S.put(x, y, z, B.air);
  }
  for (let a = -1; a <= 1; a++) for (let y = F + 1; y <= F + 4; y++) P(a, y, B1, B.air); // the great door
  for (const s of [-1, 1]) { P(2 * s, F + 1, B1 + 1, B.cobble); P(2 * s, F + 2, B1 + 1, B.torch); for (let y = F + 5; y <= F + 10; y++) P(3 * s, y, B1 - 1 + 2, y === F + 5 ? B.concrete_yellow : B.concrete_red); }
  // great hall: a carpet to the throne, pillars, two feast tables lined with chairs and candles, glow lamps in the ceiling
  for (let b = B1 - 1; b >= -18; b--) P(0, F + 1, b, B.rug);
  for (const s of [-1, 1]) for (let b = -9; b >= -20; b -= 4) for (let y = F + 1; y <= F + 6; y++) P(6 * s, y, b, y === F + 6 ? B.stone_bricks : B.stone_bricks);
  for (const s of [-1, 1]) for (let b = -9; b >= -16; b--) { P(3 * s, F + 1, b, B.table); if (b % 2 === 0) P(3 * s, F + 2, b, B.candle); P(2 * s, F + 1, b, B.chair); P(4 * s, F + 1, b, B.chair); }
  for (let b = -9; b >= -20; b -= 4) for (const a of [-3, 0, 3]) P(a, F + 6, b, B.glow_lamp);
  for (let a = -3; a <= 3; a++) for (let b = -21; b <= -19; b++) P(a, F + 1, b, B.stone_bricks); // the dais
  P(0, F + 2, -20, B.gold_block); P(0, F + 3, -21, B.gold_block); P(0, F + 2, -21, B.metal_block); P(-1, F + 2, -21, B.metal_block); P(1, F + 2, -21, B.metal_block);
  for (const s of [-1, 1]) { P(2 * s, F + 2, -20, B.candle); for (let y = F + 3; y <= F + 6; y++) P(3 * s, y, -21, y === F + 3 ? B.concrete_yellow : B.concrete_red); }
  P(0, F, -18, B.chest); S.chests.push([pk(X, F, Z - 18), 'hidden']); // under the carpet before the throne
  // kitchen corner: kiln, barrels, crates, a worktable with a candle
  P(10, F + 1, -7, B.kiln); P(10, F + 1, -8, B.barrel); P(10, F + 1, -9, B.barrel); P(9, F + 1, -7, B.crate); P(10, F + 1, -11, B.table); P(10, F + 2, -11, B.candle);
  C(10, F + 1, -10, 'house');
  // store corner: barrels round a rug, the rug hides a cracked flagstone over the dungeon stair
  P(-9, F + 1, -20, B.rug); P(-9, F, -20, B.cracked_bricks); P(-10, F + 1, -21, B.barrel); P(-8, F + 1, -21, B.barrel); P(-10, F + 1, -19, B.crate); P(-8, F + 1, -18, B.candle);
  // stairs up the west wall to the upper floor
  for (let k = 0; k < 6; k++) for (const a of [-10, -9]) { P(a, F + 1 + k, -8 - k, B.stone_bricks); for (let y = F + 2 + k; y <= F + 4 + k; y++) P(a, y, -8 - k, B.air); }
  for (const a of [-10, -9]) for (let b = -10; b >= -13; b--) P(a, F + 7, b, B.air);
  // upper floor: library to the west with a chest behind the shelves, the lord's chamber to the east
  for (let b = -21; b <= -7; b++) for (let y = F + 8; y <= F + 10; y++) { if (b >= -14 && b <= -7 && y === F + 8) continue; if (b > -14) continue; P(-10, y, b, B.bookshelf); P(-9, y, b, B.bookshelf); }
  for (let y = F + 8; y <= F + 10; y++) for (const b of [-19, -16]) for (let a = -6; a <= -3; a++) P(a, y, b, B.bookshelf);
  P(-10, F + 8, -17, B.chest); S.chests.push([pk(X - 10, F + 8, Z - 17), 'hidden']); // behind the shelves
  P(-5, F + 8, -13, B.table); P(-5, F + 9, -13, B.candle); P(-4, F + 8, -13, B.chair); P(-6, F + 8, -13, B.chair); P(-5, F + 8, -12, B.rug);
  for (let a = 1; a <= 10; a++) P(a, F + 7, -14, B.planks);
  for (let a = 2; a <= 10; a++) for (let y = F + 8; y <= F + 12; y++) P(a, y, -14, a === 5 && y <= F + 9 ? (y === F + 8 ? B.door_cx : B.door_cx) : B.planks); // the chamber's wall and door
  P(9, F + 8, -20, B.bed); P(9, F + 8, -19, B.bed); P(10, F + 8, -20, B.bed); P(10, F + 8, -19, B.bed); P(7, F + 8, -18, B.rug); P(7, F + 8, -17, B.rug);
  P(6, F + 8, -21, B.table); P(6, F + 9, -21, B.candle); P(5, F + 8, -21, B.chair); P(10, F + 8, -16, B.bookshelf); P(10, F + 9, -16, B.candle); P(2, F + 8, -21, B.crate);
  C(10, F + 8, -21, 'lord');
  for (const b of [-8, -10, -12]) { P(7, F + 8, b, B.crate); P(6, F + 8, b, B.barrel); } P(7, F + 9, -8, B.lantern); // the armoury
  // stairs up the east wall to the roof
  for (let k = 0; k < 5; k++) { P(10, F + 8 + k, -9 - k, B.stone_bricks); for (let y = F + 9 + k; y <= F + 11 + k; y++) P(10, y, -9 - k, B.air); }
  for (let b = -11; b >= -13; b--) P(10, F + 13, b, B.air);
  // four turrets on the roof corners with pointed roofs, and a lantern on the roof walk
  for (const [ta, tb] of [[A0, B0], [A1, B0], [A0, B1], [A1, B1]]) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    const d = Math.hypot(a, b); if (d > 2.6) continue;
    for (let y = F + 14; y <= F + 17; y++) S.put(X + ta + a, y, Z + tb + b, d > 1.5 ? br(X + ta + a, y, Z + tb + b) : y === F + 14 ? B.planks : B.air);
    for (let k = 0; k <= 3; k++) if (d <= 2.6 - k * .8) S.put(X + ta + a, F + 18 + k, Z + tb + b, B.wood_roof);
  }
  P(0, F + 14, -14, B.lantern);
}
// the dungeon: a stair from the keep to a guard room, a corridor of cells, a secret vault, a crypt and the boss arena
function ksDungeon(S, w, X, Z, F) {
  const DY = Math.max(4, F - 18), br = S.brick, P = (a, y, b, blk) => S.put(X + a, y, Z + b, blk), C = (a, y, b, t) => S.chest(X + a, y, Z + b, t), wall = (x, y, z) => br(x, y, z);
  const n = F - 2 - DY;
  for (let i = 0; i <= n + 1; i++) { // the stair, two wide, lined with brick
    const a = -9 + i, y = Math.max(DY, F - 2 - i);
    for (let b = -21; b <= -18; b++) for (let k = -1; k <= 4; k++) { const yy = y + k; if (yy >= F) continue; const side = b === -21 || b === -18;
      P(a, yy, b, k === -1 || k === 0 ? (side ? wall(X + a, yy, Z + b) : B.stone_bricks) : side || k === 4 ? wall(X + a, yy, Z + b) : B.air); }
  }
  P(-9, F - 1, -20, B.air);
  // guard room
  S.room(X + 7, DY, Z - 24, X + 15, DY + 5, Z - 15, wall);
  for (let b = -20; b <= -19; b++) for (let y = DY + 1; y <= DY + 3; y++) P(7, y, b, B.air);
  P(8, DY + 1, -23, B.table); P(8, DY + 2, -23, B.candle); P(9, DY + 1, -23, B.chair); P(14, DY + 1, -23, B.barrel); P(14, DY + 1, -22, B.crate); P(14, DY + 1, -16, B.torch); P(8, DY + 1, -16, B.torch);
  // the long corridor south, torches along it
  S.room(X + 9, DY, Z - 16, X + 13, DY + 5, Z + 12, wall);
  for (let a = 10; a <= 12; a++) for (let y = DY + 1; y <= DY + 4; y++) P(a, y, -15, B.air), P(a, y, -16, B.air);
  for (let b = -12; b <= 10; b += 6) P(b % 12 ? 10 : 12, DY + 1, b, B.torch);
  // cells on the east side behind iron bars; one has a bar missing
  for (const [k, b0] of [[0, -12], [1, -6], [2, 0], [3, 6]]) {
    S.room(X + 13, DY, Z + b0 - 1, X + 17, DY + 4, Z + b0 + 3, wall);
    for (let b = b0; b <= b0 + 2; b++) for (let y = DY + 1; y <= DY + 3; y++) P(13, y, b, k === 2 && b === b0 + 1 && y <= DY + 2 ? B.air : B.gate);
    P(16, DY + 1, b0, B.bedroll); P(16, DY + 1, b0 + 2, k === 2 ? B.chest : B.crate); if (k === 2) S.chests.push([pk(X + 16, DY + 1, Z + b0 + 2), 'vault']);
    if (k === 1) P(15, DY + 1, b0 + 2, B.candle);
  }
  // the secret vault behind a cracked stretch of the west wall
  S.room(X + 2, DY, Z - 7, X + 9, DY + 4, Z, wall);
  for (let y = DY + 1; y <= DY + 2; y++) P(9, y, -3, B.cracked_bricks);
  C(3, DY + 1, -6, 'vault'); C(3, DY + 1, -1, 'vault'); P(3, DY + 1, -3, B.gold_block); P(3, DY + 2, -3, B.candle); P(4, DY + 1, -6, B.candle); P(5, DY + 1, -1, B.barrel);
  // the crypt: stone tombs, cold braziers and a chest
  S.room(X + 3, DY, Z + 2, X + 9, DY + 5, Z + 9, wall);
  for (let b = 4; b <= 6; b++) for (let y = DY + 1; y <= DY + 3; y++) P(9, y, b, B.air);
  for (const b of [3, 8]) for (let a = 5; a <= 7; a++) P(a, DY + 1, b, B.stone_bricks);
  P(4, DY + 1, 4, B.brazier); P(4, DY + 1, 7, B.brazier); P(6, DY + 2, 3, B.candle); P(6, DY + 2, 8, B.candle); C(4, DY + 1, 5, 'vault');
  // the arena: a round hall with a ring of pillars, a rune floor, braziers, and Morvane's throne over his sealed chest
  const AX = 11, AZ = 22, R = 10, top = DY + 10, fires = [];
  for (let a = -R - 1; a <= R + 1; a++) for (let b = -R - 1; b <= R + 1; b++) {
    const d = Math.hypot(a, b); if (d > R + 1.2) continue; const x = X + AX + a, z = Z + AZ + b;
    for (let y = DY; y <= top; y++) { const dome = top - Math.floor((d / R) * (d / R) * 3);
      S.put(x, y, z, y === DY ? (d < 3.2 && d > 2.4 ? B.void_crystal : d < 6.2 && d > 5.6 ? B.obsidian : (a + b) & 1 ? B.stone_bricks : B.cracked_bricks) : d > R || y >= dome ? wall(x, y, z) : B.air); }
  }
  for (let a = -1; a <= 1; a++) for (let y = DY + 1; y <= DY + 4; y++) P(AX + a, y, AZ - R, B.air), P(AX + a, y, AZ - R - 1, B.air);
  for (let k = 0; k < 8; k++) { const ang = k / 8 * 6.283 + .39, pa = Math.round(Math.cos(ang) * 7), pb = Math.round(Math.sin(ang) * 7);
    for (let y = DY + 1; y <= DY + 7; y++) P(AX + pa, y, AZ + pb, y === DY + 4 ? B.mossy_bricks : B.stone_bricks);
    const ia = -Math.sign(pa), ib = -Math.sign(pb), f = [X + AX + pa + (Math.abs(pa) >= Math.abs(pb) ? ia : 0), DY + 1, Z + AZ + pb + (Math.abs(pb) > Math.abs(pa) ? ib : 0)];
    S.put(...f, k % 2 ? B.torch : B.brazier_lit); if (!(k % 2)) fires.push(f); }
  for (let a = -3; a <= 3; a++) for (let b = 7; b <= 9; b++) P(AX + a, DY + 1, AZ + b, B.obsidian);
  P(AX, DY + 2, AZ + 8, B.gold_block); P(AX, DY + 3, AZ + 9, B.gold_block); P(AX - 1, DY + 2, AZ + 9, B.obsidian); P(AX + 1, DY + 2, AZ + 9, B.obsidian);
  const altar = [X + AX, DY + 1, Z + AZ + 5]; S.put(...altar, B.brazier_lit);
  const ch = [X + AX, DY + 2, Z + AZ + 10]; // behind the throne, set into the wall
  S.put(ch[0], ch[1] - 1, ch[2], B.obsidian); S.put(...ch, B.chest); S.put(ch[0], ch[1] + 1, ch[2], B.air); S.chests.push([pk(...ch), 'boss']);
  return { DY, arena: [X + AX + .5, DY + 1, Z + AZ + .5], altar, chest: ch, fires, guard: [X + 11.5, DY + 1, Z - 19.5], hall: [X, F + 1, Z - 14], R };
}
// make sure a chunk's places are known before it is built (the castle first: towns and wayside places keep clear of it)
const _stGenerate = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const x = cx * CS, z = cz * CS;
  { const rx = ksReg(x), rz = ksReg(z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) ksSite(this, rx + a, rz + b); }
  { const rx = Math.floor(x / TOWN.size), rz = Math.floor(z / TOWN.size); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) tnSite(this, rx + a, rz + b); }
  { const rx = Math.floor(x / RUIN.size), rz = Math.floor(z / RUIN.size); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) rnSite(this, rx + a, rz + b); }
  return _stGenerate.call(this, cx, cz, pre);
};
// ---------- loot ----------
const ST_LOOT = {
  home: { n: [3, 5], t: [['bread', 1, 3], ['wheat_seeds', 2, 5], ['candle', 2, 4], ['torch', 3, 6], ['cooked_fish', 1, 3], ['planks', 4, 10], ['copper_ingot', 1, 2], ['bandage', 1, 2], ['red_dye', 1, 2], ['jerky', 1, 3]], gear: [] },
  ruin: { n: [3, 4], t: [['flint', 2, 4], ['bone', 1, 3], ['torch', 2, 4], ['copper_ingot', 1, 3], ['jerky', 1, 3], ['arrow', 4, 10], ['candle', 1, 3]], gear: [['bronze_knife', .3], ['bow', .25]] },
  tower: { n: [3, 5], t: [['arrow', 8, 16], ['iron_ingot', 1, 3], ['bread', 2, 4], ['torch', 4, 8], ['bandage', 1, 3], ['silver_ingot', 1, 2], ['candle', 2, 4]], gear: [['bow', .4], ['iron_spear', .3], ['iron_shield', .25]] },
  house: { n: [4, 6], t: [['bread', 2, 5], ['cooked_meat', 2, 4], ['wheat', 3, 6], ['candle', 3, 6], ['barrel', 1, 1], ['cooked_fish', 2, 4]], gear: [] },
  lord: { n: [4, 6], t: [['gold_ingot', 2, 4], ['silver_ingot', 2, 4], ['amethyst', 1, 3], ['healing_salve', 1, 2], ['candle', 3, 5], ['lantern', 1, 2]], gear: [['iron_sword', .6], ['iron_armor', .4]] },
  hidden: { n: [4, 6], t: [['gold_ingot', 2, 5], ['silver_ingot', 2, 4], ['amethyst', 2, 4], ['emerald', 1, 3], ['stardust', 1, 3], ['healing_salve', 1, 3], ['gold_block', 1, 1]], gear: [['iron_sword', .35], ['iron_head', .3], ['iron_legs', .3], ['iron_pick', .3]] },
  vault: { n: [5, 7], t: [['gold_ingot', 3, 6], ['iron_ingot', 3, 6], ['silver_ingot', 2, 5], ['ember_core', 1, 2], ['blast_charge', 2, 4], ['healing_salve', 1, 3], ['amethyst', 2, 4], ['voidsteel_ingot', 1, 2]], gear: [['iron_armor', .4], ['iron_feet', .3], ['iron_hands', .3], ['iron_axe', .3]] },
  boss: { n: [6, 8], t: [['gold_ingot', 4, 8], ['voidsteel_ingot', 2, 4], ['ember_core', 2, 3], ['stardust', 2, 5], ['voidheart', 1, 2], ['gold_block', 1, 2], ['healing_salve', 2, 4]], gear: [['voidsteel_sword', 1], ['voidsteel_pick', .6], ['iron_armor', .6], ['iron_head', .5]] },
};
const _stRollLoot = rollLoot;
rollLoot = function (key) {
  const w = game.w, tier = w._stLoot && w._stLoot.get(key); if (!tier) return _stRollLoot(key);
  const T = ST_LOOT[tier], r = mulberry32(strSeed(key) ^ w.seed), out = Array(18).fill(null), ok = k => I[k] !== undefined, table = T.t.filter(t => ok(t[0]));
  const n = T.n[0] + Math.floor(r() * (T.n[1] - T.n[0] + 1));
  for (let k = 0; k < n && table.length; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  for (const [it, p] of T.gear) if (ok(it) && r() < p) { let s = Math.floor(r() * 18); while (out[s]) s = (s + 1) % 18; out[s] = { id: I[it], n: 1, dur: tier === 'boss' ? 1500 : 400 }; }
  return out;
};
const ksCleared = s => game.w.get(...s.altar) !== B.brazier_lit;
const _ksOpenInv = openInv;
openInv = function (ctx) {
  const site = ctx && ctx.chest && game.w._ksBoss && game.w._ksBoss.get(ctx.chest);
  if (site && !ksCleared(site) && game.mode !== 'creative') { toast("Morvane's iron seal holds this chest shut"); sfx('mob', 55); return; }
  return _ksOpenInv(ctx);
};
// ---------- Morvane, the Iron Castellan ----------
// A hulking knight in dark plate, hand-built from blocks: horned helm with a burning visor, gold-trimmed pauldrons, a red
// tabard and a tattered cape, and a greatsword. Every part moves as a rigid block (legs, arms, torso, head, cape, sword).
// He fights with plain blows plus three moves: an overhead slam that cracks the floor around him, a wide sweep, and a
// charge across the arena when you keep your distance. At half health his armour burns from within, he grows faster and
// calls two husks out of the crypt.
MOBDEF.castellan = { name: 'Morvane, the Iron Castellan', hp: 240, hw: .8, h: 3.4, speed: 1.9, run: 3.5, kind: 'hostile', dmg: 7, boss: true,
  drops: [['gold_ingot', 3, 6], ['voidsteel_ingot', 1, 3], ['ember_core', 1, 2]], col: [0x3a3d44, 0x5a5f69, 0xff4a1a], snd: 48 };
if (typeof CALLS === 'object') CALLS.castellan = { every: 8, play: v => { tone(46, 1.4, 'sawtooth', v * .7, 32); tone(92, .5, 'square', v * .2, 60, .3); } };
const KSG = { eye: new THREE.MeshBasicMaterial({ color: 0xff5a1a }), core: new THREE.MeshBasicMaterial({ color: 0xff3a10 }) };
function ksModel() {
  const g = new THREE.Group(), rig = new THREE.Group(), mats = [], cache = {}, parts = { legs: [] };
  rig.scale.setScalar(1.22); g.add(rig);
  const M = c => cache[c] || (cache[c] = (() => { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.base = new THREE.Color(c); mats.push(m); return m; })());
  const box = (w, h, d, x, y, z, c, par, glow) => { const m = new THREE.Mesh(mobGeo, glow || M(c)); m.scale.set(w, h, d); m.position.set(x, y, z); m.layers.enable(2); par.add(m); return m; };
  const grp = (par, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); par.add(o); return o; };
  const IRON = 0x1f2126, PLATE = 0x353941, DARK = 0x121316, GOLD = 0xb8862a, RED = 0x7a1420, RED2 = 0x5a0e18, BONE = 0xd8c8a0, LEATHER = 0x2a1c14, STEEL = 0x9aa3ad;
  for (const s of [-1, 1]) { // legs
    const L = grp(rig, .27 * s, 1.25, 0);
    box(.32, .56, .34, 0, -.28, 0, IRON, L); box(.34, .16, .12, 0, -.58, -.15, PLATE, L); box(.36, .5, .38, 0, -.86, 0, PLATE, L);
    box(.07, .42, .05, 0, -.86, -.2, GOLD, L); box(.4, .22, .56, 0, -1.14, -.06, IRON, L); box(.41, .1, .12, 0, -1.2, -.34, PLATE, L);
    parts[s < 0 ? 'legR' : 'legL'] = L;
  }
  const T = grp(rig, 0, 1.3, 0); parts.torso = T;
  box(.8, .14, .54, 0, .02, 0, LEATHER, T); box(.16, .12, .04, 0, .02, -.28, GOLD, T);
  box(.66, .36, .08, 0, -.2, -.28, PLATE, T); box(.66, .36, .08, 0, -.2, .28, PLATE, T); for (const s of [-1, 1]) box(.08, .36, .5, .42 * s, -.2, 0, PLATE, T);
  box(.3, .62, .04, 0, -.4, -.33, RED, T); box(.3, .06, .045, 0, -.12, -.335, GOLD, T); box(.3, .05, .045, 0, -.68, -.335, GOLD, T);
  box(.72, .32, .48, 0, .2, 0, IRON, T); box(.92, .7, .58, 0, .62, 0, PLATE, T); box(.12, .6, .06, 0, .62, -.3, IRON, T);
  box(.28, .06, .04, 0, .62, -.315, GOLD, T); for (const x of [-.1, 0, .1]) box(.05, .1, .04, x, .7, -.315, GOLD, T); // a crown on the breastplate
  box(.06, .2, .02, .2, .45, -.3, 0, T, KSG.core); box(.05, .14, .02, -.24, .78, -.3, 0, T, KSG.core); // cracks that glow when he burns
  box(.8, .6, .08, 0, .6, .3, IRON, T); box(.5, .18, .44, 0, 1.02, 0, IRON, T);
  for (const s of [-1, 1]) { // pauldrons with spikes
    const S2 = grp(T, .6 * s, .98, 0);
    box(.46, .3, .62, 0, 0, 0, PLATE, S2); box(.5, .12, .66, 0, -.18, 0, IRON, S2); box(.47, .05, .63, 0, .15, 0, GOLD, S2);
    for (const z of [-.18, 0, .18]) { box(.07, .22, .07, .06 * s, .26, z, DARK, S2); box(.04, .06, .04, .06 * s, .4, z, GOLD, S2); }
  }
  const H = grp(T, 0, 1.2, 0); parts.head = H;
  box(.48, .52, .5, 0, .2, 0, PLATE, H); box(.5, .26, .06, 0, .12, -.27, IRON, H); box(.34, .05, .02, 0, .17, -.305, 0, H, KSG.eye);
  box(.46, .16, .4, 0, -.06, 0, IRON, H); box(.08, .1, .52, 0, .5, 0, GOLD, H); box(.08, .26, .42, 0, .66, .08, RED, H);
  for (const s of [-1, 1]) { const Hn = grp(H, .25 * s, .32, 0); box(.26, .12, .12, .12 * s, 0, 0, BONE, Hn); box(.1, .24, .1, .26 * s, .14, -.02, BONE, Hn); box(.07, .16, .07, .3 * s, .32, -.06, DARK, Hn).rotation.z = -.3 * s; }
  const C = grp(T, 0, .95, .34); parts.cape = C;
  for (let k = 0; k < 5; k++) { const len = 1.5 - (k % 2) * .18 - (k === 2 ? .08 : 0); box(.17, len, .04, -.36 + k * .18, -len / 2, 0, k % 2 ? RED2 : RED, C); }
  box(.9, .06, .06, 0, 0, 0, GOLD, C);
  for (const s of [-1, 1]) { // arms
    const A = grp(T, .62 * s, .9, 0);
    box(.26, .46, .3, 0, -.24, 0, IRON, A); box(.3, .16, .34, 0, -.5, 0, PLATE, A); box(.3, .4, .32, 0, -.72, 0, PLATE, A);
    box(.31, .05, .33, 0, -.56, 0, GOLD, A); box(.32, .22, .34, 0, -.98, 0, IRON, A); for (const x of [-.09, 0, .09]) box(.05, .05, .06, x, -.98, -.2, DARK, A);
    parts[s < 0 ? 'armR' : 'armL'] = A;
  }
  const SW = grp(parts.armR, 0, -1.0, 0); SW.rotation.x = -.5; parts.sword = SW; // the greatsword
  box(.07, .07, .36, 0, 0, 0, LEATHER, SW); box(.1, .1, .1, 0, 0, .22, GOLD, SW); box(.56, .08, .1, 0, 0, -.2, GOLD, SW); box(.14, .1, .14, 0, 0, -.2, DARK, SW);
  box(.06, .18, 1.9, 0, 0, -1.18, STEEL, SW); box(.065, .05, 1.7, 0, 0, -1.12, PLATE, SW); box(.06, .1, .22, 0, 0, -2.2, STEEL, SW);
  return { g, parts, mats };
}
const _ksModel = mobModel;
mobModel = function (type) { return type === 'castellan' ? ksModel() : _ksModel(type); };
// rigid block-part animation: walk, breathe, cape sway, and the poses of his three moves
function ksAnim(e, dt) {
  const p = e.parts, k = e.ks || {}, sp = Math.hypot(e.vel.x, e.vel.z), A = Math.min(1, sp / 2) * .55, w = e.walk, t = performance.now() / 1000;
  p.legL.rotation.x = Math.sin(w) * A; p.legR.rotation.x = -Math.sin(w) * A;
  p.torso.position.y = 1.3 + Math.abs(Math.sin(w)) * .04 * Math.min(1, sp) + Math.sin(t * 1.6) * .012; p.torso.rotation.set(Math.min(.25, sp * .04), 0, 0);
  p.armL.rotation.set(-Math.sin(w) * A * .7, 0, .08); p.armR.rotation.set(Math.sin(w) * A * .5 + .15, 0, -.08); p.sword.rotation.x = -.5;
  p.head.rotation.set(0, 0, 0); p.cape.rotation.x = .12 + sp * .06 + Math.sin(t * 2.2 + w) * .05;
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  if (k.mode === 'slam') { const up = ease(k.t / .7), down = ease((k.t - .7) / .15), back = ease((k.t - 1.05) / .35);
    p.armR.rotation.x = .15 + 2.75 * up - 2.2 * down - .7 * back; p.armL.rotation.x = 2.6 * up - 2 * down - .6 * back; p.armL.rotation.z = -.35 * up;
    p.torso.rotation.x = -.2 * up + .45 * down - .25 * back; p.sword.rotation.x = -.5 + .4 * up; p.head.rotation.x = -.15 * up + .2 * down; }
  if (k.mode === 'sweep') { const wind = ease(k.t / .4), cut = ease((k.t - .4) / .18), back = ease((k.t - .7) / .3);
    p.torso.rotation.y = 1.0 * wind - 2.2 * cut + 1.2 * back; p.armR.rotation.x = .15 + 1.35 * wind * (1 - back); p.armR.rotation.z = -.9 * wind * (1 - back); p.sword.rotation.x = -.5 + .5 * wind * (1 - back); }
  if (k.mode === 'charge') { const crouch = ease(k.t / .4); p.torso.rotation.x = .45 * crouch; p.armR.rotation.x = .15 + 1.2 * crouch; p.sword.rotation.x = -.5 - .4 * crouch; p.head.rotation.x = -.3 * crouch;
    if (k.t > .4) { p.legL.rotation.x = Math.sin(t * 16) * .8; p.legR.rotation.x = -Math.sin(t * 16) * .8; } }
  if (k.mode === 'roar') { const r = Math.sin(Math.min(1, k.t / 1.4) * Math.PI); p.head.rotation.x = -.5 * r; p.armL.rotation.set(1.2 * r, 0, -.8 * r); p.armR.rotation.set(.15 + .9 * r, 0, .5 * r); p.torso.rotation.x = -.2 * r; }
  const hot = k.phase === 2 ? .75 + .25 * Math.sin(t * 9) : .35 + .15 * Math.sin(t * 2); KSG.core.color.setRGB(1, .25 * hot, .05 * hot).multiplyScalar(.4 + hot * .6); KSG.eye.color.setRGB(1, .35 + .3 * hot, .1);
}
function ksRing(x, y, z, r, n) { for (let i = 0; i < n; i++) { const a = i / n * 6.283; burst(x + Math.cos(a) * r, y + .2, z + Math.sin(a) * r, [140, 120, 100], 2, 2.6, .12, .7); if (typeof gkFlame === 'function') gkFlame(x + Math.cos(a) * r * .8, y + .3, z + Math.sin(a) * r * .8, Math.cos(a) * 1.5, 1.2, Math.sin(a) * 1.5, .08, .6, 0); } }
function ksPush(e, f) { const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, l = Math.hypot(dx, dz) || 1; P.vel.x += dx / l * f; P.vel.z += dz / l * f; P.vel.y = Math.max(P.vel.y, f * .5); }
function ksAI(e, dt) {
  const k = e.ks || (e.ks = { mode: 'roar', t: 0, cd: 2.5, phase: 1 }), d = MOBDEF.castellan, cr = R();
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz), dy = Math.abs(P.pos.y - e.pos.y), can = !P.dead && !P.spectator && cr.damage;
  const face = () => { const ty = Math.atan2(-dx, -dz); let a = ty - e.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); e.yaw += a * Math.min(1, dt * 6); };
  if (k.phase === 1 && e.hp < d.hp / 2) { k.phase = 2; k.mode = 'roar'; k.t = 0; toast("Morvane's armour cracks and burns from within"); sfx('boom'); tone(60, 1.6, 'sawtooth', .08, 120);
    if (cr.hostiles !== false) for (const s of [-1, 1]) { const h = spawnMob('husk', e.pos.x + s * 3, e.pos.y, e.pos.z + 2); if (h) h.aggro = 30; } }
  if (k.mode) { k.t += dt; e.atkCd = Math.max(e.atkCd, .4); }
  const fast = k.phase === 2 ? 1.35 : 1;
  if (k.mode === 'roar') { e.vel.x *= .7; e.vel.z *= .7; face(); if (k.t > 1.4) { k.mode = ''; k.t = 0; } }
  else if (k.mode === 'slam') {
    if (k.t < .65) face(); e.vel.x *= .6; e.vel.z *= .6;
    if (!k.hit && k.t >= .82) { k.hit = true; sfx('boom'); ksRing(e.pos.x, e.pos.y, e.pos.z, 2.2, 14); ksRing(e.pos.x, e.pos.y, e.pos.z, 4.2, 20);
      if (can && dist < 4.8 && dy < 2.2) { damage(k.phase === 2 ? 16 : 13, 'mob', e.pos); ksPush(e, 9); } }
    if (k.t > 1.4) { k.mode = ''; k.t = 0; }
  } else if (k.mode === 'sweep') {
    if (k.t < .35) face(); e.vel.x *= .5; e.vel.z *= .5;
    if (!k.hit && k.t >= .48) { k.hit = true; sfx('mob', 55); const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
      if (can && dist < 4.3 && dy < 2 && (dx * fx + dz * fz) / (dist || 1) > -.3) { damage(k.phase === 2 ? 13 : 10, 'mob', e.pos); ksPush(e, 10); } }
    if (k.t > 1) { k.mode = ''; k.t = 0; }
  } else if (k.mode === 'charge') {
    if (k.t < .4) { face(); e.vel.x *= .5; e.vel.z *= .5; k.dir = [dx / (dist || 1), dz / (dist || 1)]; }
    else if (k.t < 1.25) { e.vel.x = k.dir[0] * 11 * fast; e.vel.z = k.dir[1] * 11 * fast; if (Math.random() < dt * 20) burst(e.pos.x, e.pos.y + .2, e.pos.z, [120, 100, 80], 2, 1.5, .1, .5);
      if (!k.hit && can && dist < 1.9 + e.hw && dy < 2) { k.hit = true; damage(k.phase === 2 ? 15 : 12, 'mob', e.pos); ksPush(e, 13); sfx('boom'); } }
    else { e.vel.x *= .3; e.vel.z *= .3; if (k.t > 1.6) { k.mode = ''; k.t = 0; } }
  } else if (can && e.aggro > 0) {
    k.cd -= dt * fast;
    if (k.cd <= 0 && dist < 5.2 && dy < 2.5) { k.mode = Math.random() < .55 ? 'slam' : 'sweep'; k.t = 0; k.hit = false; k.cd = k.phase === 2 ? 2.2 : 3.2; if (k.mode === 'slam') { tone(70, .7, 'sawtooth', .05, 140); bsWarn(e.pos, 4.8, .82); } }
    else if (k.cd <= 0 && dist > 8.5 && dist < 24) { k.mode = 'charge'; k.t = 0; k.hit = false; k.cd = k.phase === 2 ? 3 : 4.2; tone(55, .6, 'sawtooth', .07, 110); sfx('mob', 48); }
  }
  ksAnim(e, dt);
}
const _ksUpdateMobs = updateMobs;
updateMobs = function (dt) {
  _ksUpdateMobs(dt);
  for (const e of mobs) if (e.type === 'castellan' && e.hp > 0) ksAI(e, dt);
  ksBar();
};
// the boss bar along the top of the screen while Morvane fights
function ksBar() {
  const e = mobs.find(m => m.type === 'castellan' && m.hp > 0 && Math.hypot(m.pos.x - P.pos.x, m.pos.z - P.pos.z) < 40);
  let el = KEEP.bar;
  if (!e) { if (el) el.style.display = 'none'; return; }
  if (!el) { el = KEEP.bar = document.createElement('div'); el.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 54px);transform:translateX(-50%);width:min(72vw,440px);z-index:20;pointer-events:none;text-align:center;font-family:Cinzel,serif;color:#f4e2c0;font-size:14px;letter-spacing:.06em;text-shadow:0 2px 4px #000';
    el.innerHTML = '<div>Morvane, the Iron Castellan</div><div style="margin-top:4px;height:10px;border:1px solid #b8862a;background:rgba(20,10,8,.7);border-radius:3px;overflow:hidden"><div style="height:100%;width:100%;background:linear-gradient(#e0402a,#8a1410)"></div></div>';
    document.body.appendChild(el); }
  el.style.display = ''; el.lastChild.firstChild.style.width = Math.max(0, e.hp / MOBDEF.castellan.hp * 100) + '%';
}
const _ksKillMob = killMob;
killMob = function (e, byPlayer) {
  if (e.type === 'castellan' && game.w._ks) for (const s of game.w._ks.values()) if (s && s.id === e.kc && !ksCleared(s)) {
    game.w.set(...s.altar, B.brazier); toast('Morvane falls. The iron seal breaks and his chest opens'); sfx('win');
    ksRing(e.pos.x, e.pos.y, e.pos.z, 1.5, 16); ksRing(e.pos.x, e.pos.y, e.pos.z, 3.5, 24);
    for (let i = 0; i < 40 && typeof gkFlame === 'function'; i++) gkFlame(e.pos.x + (Math.random() - .5) * 1.6, e.pos.y + Math.random() * 3.2, e.pos.z + (Math.random() - .5) * 1.6, (Math.random() - .5) * 2, 1 + Math.random() * 2, (Math.random() - .5) * 2, .1, 1.2, 0);
  }
  return _ksKillMob(e, byPlayer);
};
// ---------- every frame: hints, the town merchant, dungeon guards, the boss ----------
const TN_A = ['Ash', 'Bram', 'Cor', 'Dun', 'Elm', 'Fen', 'Glen', 'Hart', 'Iver', 'Kest', 'Lark', 'Mill', 'Oak', 'Pell', 'Rook', 'Thorn', 'Wil', 'Bright'], TN_B = ['ford', 'brook', 'wick', 'stead', 'haven', 'ridge', 'dale', 'moor', 'well', 'gate', 'field', 'hollow'];
const tnName = s => TN_A[Math.floor(hash3(s.X, 1, s.Z, 7) * TN_A.length)] + TN_B[Math.floor(hash3(s.X, 2, s.Z, 7) * TN_B.length)];
let stT = 0;
function stTick(dt) {
  const w = game.w; if (!w || P.spectator || stNo(w)) return;
  stT -= dt; const slow = stT <= 0; if (slow) stT = .3;
  const px = P.pos.x, pz = P.pos.z, cr = R();
  if (slow && w._tn) for (const s of w._tn.values()) { if (!s) continue; const dd = Math.hypot(px - s.X, pz - s.Z);
    if (dd < 34 && !TOWN.told.has(s.id)) { TOWN.told.add(s.id); toast('Welcome to ' + tnName(s)); }
    if (s.market && dd < 40 && game.dayF > .35 && !mobs.some(e => e.type === 'trader') && w.loaded(Math.floor(s.market[0]), Math.floor(s.market[2])) && canStand(Math.floor(s.market[0]), s.market[1], Math.floor(s.market[2]))) {
      const tr = spawnMob('trader', s.market[0], s.market[1], s.market[2], { persist: true, home: s.market.slice() }); if (tr) { tr.seed = strSeed(s.id) ^ w.seed; tr.leaveT = 900; tr.town = s.id; } } }
  if (slow && w._rn) for (const s of w._rn.values()) { if (!s || RUIN.told.has(s.id) || Math.hypot(px - s.X, pz - s.Z) > 22) continue; RUIN.told.add(s.id);
    toast(['An old watchtower. Something glints at the top', 'A ruined cottage, half fallen in', 'A wayside shrine, its candles still lit', 'An abandoned cabin'][s.type]); }
  if (!w._ks) return;
  for (const s of w._ks.values()) {
    if (!s) continue; const dd = Math.hypot(px - s.X, pz - s.Z); if (dd > 90) continue;
    if (slow) {
      if (dd < 64 && !KEEP.told.has(s.id)) { KEEP.told.add(s.id); toast('A great castle stands here. They say its lord hid treasure all through it'); }
      if (!KEEP.hatch.has(s.id) && Math.hypot(px - s.hatch[0] - .5, pz - s.hatch[2] - .5) < 3.5 && Math.abs(P.pos.y - s.F - 1) < 2 && !ksCleared(s)) { KEEP.hatch.add(s.id); toast('Cold air seeps up through a cracked flagstone under the rug'); }
      if (!KEEP.down.has(s.id) && P.pos.y < s.F - 8 && dd < 40) { KEEP.down.add(s.id); toast('The castle dungeon. Something heavy paces far below'); sfx('mob', 48); }
      if (!s.guards && P.pos.y < s.F - 8 && Math.hypot(px - s.guard[0], pz - s.guard[2]) < 10 && cr.hostiles !== false && !ksCleared(s)) {
        s.guards = true; for (const [a, b, t] of [[-2, -1, 'husk'], [2, 1, 'husk'], [0, 14, 'husk'], [1, 20, 'crawler'], [-1, 26, 'husk']]) spawnMob(t, s.guard[0] + a, s.guard[1], s.guard[2] + b);
      }
    }
    if (ksCleared(s) || !w.loaded(Math.floor(s.arena[0]), Math.floor(s.arena[2]))) continue;
    const boss = mobs.find(e => e.kc === s.id), ad = Math.hypot(px - s.arena[0], pz - s.arena[2]);
    if (!boss && ad < 9 && Math.abs(P.pos.y - s.arena[1]) < 5 && (cr.hostiles !== false || game.mode === 'creative')) {
      const e = spawnMob('castellan', s.arena[0], s.arena[1], s.arena[2] + 4, { persist: true }); if (!e) continue; e.kc = s.id; e.aggro = 600; e.yaw = 0;
      toast('Morvane, the Iron Castellan, rises from his throne'); sfx('boom'); sfx('mob', 48); tone(50, 2, 'sawtooth', .08, 100);
    }
    if (boss) { boss.aggro = 600; const bd = Math.hypot(boss.pos.x - s.arena[0], boss.pos.z - s.arena[2]); if (bd > s.R - 2) { boss.vel.x += (s.arena[0] - boss.pos.x) * .05; boss.vel.z += (s.arena[2] - boss.pos.z) * .05; }
      if (ad > 30 || P.dead) { removeMob(boss); } } // he goes back to his throne if you leave or fall
  }
}
const _stSpawnTick = spawnTick;
spawnTick = function (dt) { _stSpawnTick(dt); stTick(dt); };

// ---------- tougher bosses and dungeon monsters ----------
// bosses get far more health and harder hits; their big moves show a red ring on the ground first, so the fight is about reading and dodging
const TUF = { bossHp: 2.5, bossDmg: 1.6, dgHp: 2, dgDmg: 1.6, warn: [] };
for (const k in MOBDEF) { const d = MOBDEF[k]; if (d.boss) { d.hp = Math.round(d.hp * TUF.bossHp); d.dmg = Math.round(d.dmg * TUF.bossDmg); } }
// a red warning ring on the ground that fills in until the hit lands
function bsWarn(at, r, life) {
  const g = new THREE.RingGeometry(r * .9, r, 40); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide }));
  const f = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5030, transparent: true, opacity: .18, depthWrite: false, side: THREE.DoubleSide }));
  const y = Math.floor(at.y) + .06; m.position.set(at.x, y, at.z); f.position.set(at.x, y + .01, at.z); f.scale.setScalar(.05); scene.add(m); scene.add(f);
  TUF.warn.push({ m, f, t: 0, life, at });
}
function bsWarnTick(dt) {
  for (let i = TUF.warn.length - 1; i >= 0; i--) { const o = TUF.warn[i]; o.t += dt; const k = Math.min(1, o.t / o.life);
    o.f.scale.setScalar(.05 + k * .95); o.m.material.opacity = .35 + .4 * Math.abs(Math.sin(o.t * 12)); o.m.position.x = o.f.position.x = o.at.x; o.m.position.z = o.f.position.z = o.at.z;
    if (o.t > o.life + .15) { for (const q of [o.m, o.f]) { scene.remove(q); q.geometry.dispose(); q.material.dispose(); } TUF.warn.splice(i, 1); } }
}
// the other bosses (shrine warden, Hollowhorn, Nyxhorn and any later one) get a ground slam and a charge on top of their normal attacks
function bsAI(e, dt) {
  const k = e.bs || (e.bs = { mode: '', t: 0, cd: 3, rage: false }), d = MOBDEF[e.type], cr = R();
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz), dy = Math.abs(P.pos.y - e.pos.y), can = !P.dead && !P.spectator && cr.damage;
  const face = () => { const ty = Math.atan2(-dx, -dz); let a = ty - e.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); e.yaw += a * Math.min(1, dt * 6); };
  if (!k.rage && e.hp < d.hp * .4) { k.rage = true; toast(d.name + ' grows furious'); sfx('boom'); }
  const fast = k.rage ? 1.4 : 1, big = d.dmg;
  if (k.mode) { k.t += dt; e.atkCd = Math.max(e.atkCd, .4); }
  if (k.mode === 'slam') {
    e.vel.x *= .5; e.vel.z *= .5; if (k.t < .5) face();
    if (!k.hit && k.t >= .9) { k.hit = true; sfx('boom'); ksRing(e.pos.x, e.pos.y, e.pos.z, 2.4, 14); ksRing(e.pos.x, e.pos.y, e.pos.z, 4.6, 22);
      if (can && dist < 5 + e.hw * .5 && dy < 2.2) { damage(Math.round(big * 1.3), 'mob', e.pos); ksPush(e, 9); } }
    if (k.t > 1.5) { k.mode = ''; k.t = 0; if (k.rage && !k.twice) { k.twice = true; k.mode = 'slam'; k.hit = false; bsWarn(e.pos, 5 + e.hw * .5, .9); } else k.twice = false; }
  } else if (k.mode === 'charge') {
    if (k.t < .55) { face(); e.vel.x *= .4; e.vel.z *= .4; k.dir = [dx / (dist || 1), dz / (dist || 1)]; }
    else if (k.t < 1.4) { e.vel.x = k.dir[0] * 10.5 * fast; e.vel.z = k.dir[1] * 10.5 * fast; if (Math.random() < dt * 20) burst(e.pos.x, e.pos.y + .2, e.pos.z, [120, 100, 80], 2, 1.5, .1, .5);
      if (!k.hit && can && dist < 1.9 + e.hw && dy < 2) { k.hit = true; damage(Math.round(big * 1.2), 'mob', e.pos); ksPush(e, 12); sfx('boom'); } }
    else { e.vel.x *= .3; e.vel.z *= .3; if (k.t > 1.8) { k.mode = ''; k.t = 0; } }
  } else if (can && e.aggro > 0) {
    k.cd -= dt * fast;
    if (k.cd <= 0 && dist < 5.5 + e.hw && dy < 2.5) { k.mode = 'slam'; k.t = 0; k.hit = false; k.cd = k.rage ? 2.6 : 3.6; tone(70, .7, 'sawtooth', .05, 140); bsWarn(e.pos, 5 + e.hw * .5, .9); }
    else if (k.cd <= 0 && dist > 8 && dist < 26) { k.mode = 'charge'; k.t = 0; k.hit = false; k.cd = k.rage ? 3.4 : 4.6; tone(55, .6, 'sawtooth', .07, 110); sfx('mob', 48); }
  }
}
// monsters that come out of the dark underground (crypts, castle cellars, ruins and caves) are hardier and hit harder; open-air ones stay as they are
const TUF_TREE = new Set(Object.keys(B).filter(k => /leaves|leaf|log|bark|needle|wood/.test(k)).map(k => B[k]));
// a solid roof of stone, earth or building overhead (tree canopies don't count)
function tufRoofed(x, y, z) { for (let k = 2; k < 18; k++) { const b = game.w.get(x, y + k, z); if (b !== B.air && isOpq(b) && !TUF_TREE.has(b)) return true; } return false; }
const _tufSpawn = spawnMob;
spawnMob = function (type, x, y, z, opt = {}) {
  const e = _tufSpawn(type, x, y, z, opt), d = MOBDEF[type];
  if (e && d && d.kind === 'hostile' && !d.boss && !opt.tame && game.w && tufRoofed(Math.floor(x), Math.floor(y), Math.floor(z))) { e.hp = Math.round(e.hp * (e.deep ? TUF.dgHp * .75 : TUF.dgHp)); e.tuf = TUF.dgDmg; } // deep ones already got some extra health
  return e;
};
const _tufDamage = damage;
damage = function (n, src, from) {
  if (src === 'mob' && from) { const e = mobs.find(m => m.pos === from); if (e && e.tuf) n = Math.round(n * e.tuf); }
  return _tufDamage(n, src, from);
};
const _tufUpdateMobs = updateMobs;
updateMobs = function (dt) {
  _tufUpdateMobs(dt);
  for (const e of mobs) if (e.hp > 0 && !e.dying && e.type !== 'castellan' && MOBDEF[e.type] && MOBDEF[e.type].boss) bsAI(e, dt);
  bsWarnTick(dt);
};
