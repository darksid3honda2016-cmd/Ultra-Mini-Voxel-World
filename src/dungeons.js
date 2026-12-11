// ===== Crypts: underground dungeons with the shrine warden as their boss =====
// A crypt sits in about half of every 160 x 160 block area of an open world (story maps keep their own).
// A ring of mossy pillars on the surface marks the way down; a stairway leads to a torch-lit corridor,
// a side vault with an ordinary chest, and the warden's hall. The warden guards a sealed chest of rare loot.
// The lit brazier on the hall's altar is the crypt's own record: the warden's death puts it out (a saved world edit),
// which unseals the chest and stops the warden coming back. No extra save data is needed.
const DG = { size: 160, near: new Set(), toldNear: new Set() };
function dgRand(w, a, b, s) { return hash3(a, 77, b, w.seed + s); }
function dgSite(w, rx, rz) {
  if (!w._dg) w._dg = new Map();
  const key = rx + ',' + rz; if (w._dg.has(key)) return w._dg.get(key);
  let site = null;
  if (!game.map && dgRand(w, rx, rz, 1) < .55) {
    const sx = rx * DG.size + 24 + Math.floor(dgRand(w, rx, rz, 2) * 80), sz = rz * DG.size + 24 + Math.floor(dgRand(w, rx, rz, 3) * 100);
    const col = w.column(sx, sz), h = col.h;
    if (h >= SEA + 2 && h <= SEA + 30) site = dgBuild(w, sx, sz, h, key);
  }
  w._dg.set(key, site); return site;
}
function dgBuild(w, sx, sz, h, id) {
  const L = [], put = (x, y, z, b) => { if (y > 1 && y < WH - 1) L.push([x, y, z, b]); };
  const brick = (x, y, z) => { const r = hash3(x, y, z, w.seed + 9); return r < .3 ? B.mossy_bricks : r < .45 ? B.cracked_bricks : B.stone_bricks; };
  const fy = Math.max(5, h - 18), D = h - fy; // hall floor, stair depth
  // about half of the crypts are the lair of the Hollowhorn instead: bigger, with green-fire braziers and a rune circle,
  // and two stone guardians on pedestals at the stair mouth in place of the western pillars
  const king = hash3(sx, 7, sz, w.seed + 77) < .5, statues = [];
  const gate = [];
  if (king) {
    // a proper entrance: a level stone forecourt, a walled gatehouse over the stair with green-fire braziers,
    // and two stone wolves, the Hollowhorn's hounds, on pedestals either side of the path, facing out across the forecourt
    for (let x = sx - 8; x <= sx + 3; x++) for (let z = sz - 4; z <= sz + 5; z++) {
      const g0 = Math.max(w.column(x, z).h, h - 8); for (let y = g0; y < h; y++) put(x, y, z, B.stone_bricks);
      put(x, h, z, (z === sz || z === sz + 1) && x < sx ? B.stone_bricks : (x + z) % 2 ? B.stone_bricks : B.cracked_bricks);
      for (let y = h + 1; y <= h + 8; y++) put(x, y, z, B.air);
    }
    for (const z of [sz - 2, sz + 3]) for (let x = sx; x <= sx + 2; x++) for (let y = h + 1; y <= h + 4; y++) put(x, y, z, B.stone_bricks);
    for (let x = sx; x <= sx + 2; x++) for (let z = sz - 2; z <= sz + 3; z++) put(x, h + 5, z, B.stone_bricks);
    for (const z of [sz - 2, sz + 3]) { put(sx - 1, h + 1, z, B.stone_bricks); put(sx - 1, h + 2, z, B.brazier); gate.push([sx - 1, h + 2, z]); }
    put(sx - 1, h + 5, sz, B.metal_block); put(sx - 1, h + 5, sz + 1, B.metal_block); put(sx - 1, h + 4, sz, B.stone_bricks); put(sx - 1, h + 4, sz + 1, B.stone_bricks);
    for (const dz of [-2, 3]) { put(sx - 5, h + 1, sz + dz, B.stone_bricks); statues.push([sx - 4.5, h + 2, sz + dz + .5]); }
  }
  // surface ruin: four broken pillars around the stair mouth
  for (const [dx, dz] of (king ? [] : [[-2, -2], [-2, 3], [3, -2], [3, 3]])) { const ph = 2 + Math.floor(hash3(sx + dx, 0, sz + dz, w.seed) * 3); for (let y = h; y <= h + ph; y++) put(sx + dx, y, sz + dz, brick(sx + dx, y, sz + dz)); }
  // stairway down to the east, two wide
  for (let i = 0; i <= D; i++) {
    const x = sx + i, y = h - i;
    for (let z = sz; z <= sz + 1; z++) { put(x, y, z, B.stone_bricks); for (let k = 1; k <= 3; k++) put(x, y + k, z, B.air); }
    const top = Math.min(w.column(x, sz - 1).h, w.column(x, sz + 2).h);
    for (let k = 0; k <= 3; k++) if (y + k < top) { put(x, y + k, sz - 1, brick(x, y + k, sz - 1)); put(x, y + k, sz + 2, brick(x, y + k, sz + 2)); }
    if (y + 4 < w.column(x, sz).h) for (let z = sz; z <= sz + 1; z++) put(x, y + 4, z, brick(x, y + 4, z));
  }
  // corridor at the bottom
  const c0 = sx + D + 1, c1 = c0 + 9;
  for (let x = c0; x <= c1; x++) for (let z = sz - 1; z <= sz + 2; z++) for (let y = fy; y <= fy + 4; y++) {
    const edge = z === sz - 1 || z === sz + 2 || y === fy || y === fy + 4; put(x, y, z, edge ? brick(x, y, z) : B.air);
  }
  put(c0 + 3, fy + 1, sz, B.torch); put(c0 + 7, fy + 1, sz + 1, B.torch);
  // side vault off the corridor, with an ordinary chest
  const vx = c0 + 4;
  for (let x = vx - 2; x <= vx + 2; x++) for (let z = sz - 6; z <= sz - 1; z++) for (let y = fy; y <= fy + 4; y++) {
    const edge = x === vx - 2 || x === vx + 2 || z === sz - 6 || y === fy || y === fy + 4; put(x, y, z, edge ? brick(x, y, z) : B.air);
  }
  for (let y = fy + 1; y <= fy + 2; y++) put(vx, y, sz - 1, B.air); // doorway
  const vault = [vx, fy + 1, sz - 5]; put(...vault, B.chest);
  // the warden's hall
  const R = king ? 9 : 7, hx = c1 + 1 + R, hz = sz + 1, top = fy + (king ? 9 : 7), fires = [];
  for (let x = hx - R; x <= hx + R; x++) for (let z = hz - R; z <= hz + R; z++) for (let y = fy; y <= top; y++) {
    const edge = Math.abs(x - hx) === R || Math.abs(z - hz) === R || y === fy || y === top;
    put(x, y, z, edge ? (y === fy ? ((x + z) % 2 ? B.stone_bricks : B.cracked_bricks) : brick(x, y, z)) : B.air);
  }
  for (let y = fy + 1; y <= fy + 3; y++) for (let z = sz; z <= sz + 1; z++) put(hx - R, y, z, B.air); // entrance
  const pq = king ? 6 : 4;
  for (const [dx, dz] of [[-pq, -pq], [-pq, pq], [pq, -pq], [pq, pq]]) {
    for (let y = fy + 1; y < top; y++) put(hx + dx, y, hz + dz, B.stone_bricks);
    const f = [hx + dx + Math.sign(dx), fy + 1, hz + dz]; put(...f, king ? B.brazier : B.brazier_lit); fires.push(f);
  }
  let altar, chest;
  if (king) { // his throne at the back of the hall, the sealed chest behind it, his flame hidden under the floor
    altar = [hx, fy - 1, hz]; put(...altar, B.brazier_lit);
    for (let z = hz - 1; z <= hz + 1; z++) { put(hx + 6, fy + 1, z, B.stone_bricks); for (let y = fy + 1; y <= fy + 4; y++) put(hx + 7, y, z, z === hz ? B.metal_block : B.stone_bricks); }
    put(hx + 6, fy + 2, hz - 1, B.stone_bricks); put(hx + 6, fy + 2, hz + 1, B.stone_bricks); put(hx + 7, fy + 5, hz, B.metal_block);
    chest = [hx + 8, fy + 1, hz]; put(...chest, B.chest);
  } else {
    altar = [hx, fy + 2, hz]; put(hx, fy + 1, hz, B.metal_block); put(...altar, B.brazier_lit);
    for (let z = hz - 1; z <= hz + 1; z++) put(hx + 5, fy + 1, z, B.stone_bricks);
    chest = [hx + 5, fy + 2, hz]; put(...chest, B.chest);
  }
  w.addStructure(L);
  // chests count as found loot (the vault rolls the usual table, the hall its own)
  w.genChests.add(pk(...vault)); w.genChests.add(pk(...chest));
  if (!w._dgBoss) w._dgBoss = new Map();
  fires.push(...gate); const site = { id, sx, sz, h, fy, hall: [hx, fy + 1, hz], altar, chest, guards: false, king, fires, statues };
  w._dgBoss.set(pk(...chest), site);
  return site;
}
// make sure a chunk's crypts are known before it is built
const _dgGenerate = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const rx = Math.floor(cx * CS / DG.size), rz = Math.floor(cz * CS / DG.size);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) dgSite(this, rx + a, rz + b);
  return _dgGenerate.call(this, cx, cz, pre);
};
const dgCleared = site => game.w.get(...site.altar) !== B.brazier_lit;
// the hall's chest stays sealed while the warden lives
const _dgOpenInv = openInv;
openInv = function (ctx) {
  const site = ctx && ctx.chest && game.w._dgBoss && game.w._dgBoss.get(ctx.chest);
  if (site && !dgCleared(site) && game.mode !== 'creative') { toast(site.king ? "The Hollowhorn's roots hold this chest shut" : "The warden's seal holds this chest shut"); sfx('mob', 60); return; }
  return _dgOpenInv(ctx);
};
const _dgRollLoot = rollLoot;
rollLoot = function (key) {
  const w = game.w; if (!(w._dgBoss && w._dgBoss.has(key))) return _dgRollLoot(key);
  const r = mulberry32(strSeed(key) ^ w.seed), out = Array(18).fill(null), ok = k => I[k] !== undefined;
  const table = [['iron_ingot', 3, 6], ['ember_core', 1, 2], ['blast_charge', 2, 4], ['lantern', 1, 2], ['cooked_meat', 3, 6], ['bandage', 2, 4], ['copper_ingot', 3, 6]].filter(t => ok(t[0]));
  const n = 4 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  const rare = ['iron_sword', 'iron_pick', 'iron_axe', 'iron_armor', 'iron_head', 'iron_legs', 'iron_feet', 'iron_hands'].filter(ok);
  for (let k = 0; k < 2; k++) { const it = rare[Math.floor(r() * rare.length)]; let s = Math.floor(r() * 18); while (out[s]) s = (s + 1) % 18; out[s] = { id: I[it], n: 1, dur: 500 }; }
  return out;
};
// the warden wakes when you enter its hall; husks wander the corridor
function dgTick(dt) {
  const w = game.w; if (!w || !w._dg || P.spectator) return;
  for (const site of w._dg.values()) {
    if (!site) continue;
    const dx = P.pos.x - site.hall[0], dz = P.pos.z - site.hall[2], far = Math.hypot(P.pos.x - site.sx, P.pos.z - site.sz);
    if (far < 28 && !DG.toldNear.has(site.id) && !dgCleared(site)) { DG.toldNear.add(site.id); toast(site.king ? 'Two stone wolves guard a crypt here' : 'Old stone pillars mark a crypt here'); }
    if (!w.loaded(Math.floor(site.hall[0]), Math.floor(site.hall[2])) || dgCleared(site)) continue;
    if (!site.guards && far < 24 && R().hostiles !== false) {
      site.guards = true; const cx = site.sx + (site.h - site.fy) + 5;
      for (let k = 0; k < 2; k++) spawnMob(Math.random() < .5 ? 'husk' : 'crawler', cx + k * 2 + .5, site.fy + 1, site.sz + .5 + k);
    }
    const boss = mobs.find(e => e.dg === site.id);
    if (!boss && Math.hypot(dx, dz) < (site.king ? 11 : 9) && Math.abs(P.pos.y - site.hall[1]) < 5 && (R().hostiles !== false || game.mode === 'creative')) { // bosses also rise in Creative, to test them (no damage there)
      const e = spawnMob(site.king ? 'hollowhorn' : 'warden', site.hall[0] + (site.king ? 5.5 : 3.5), site.hall[1], site.hall[2] + .5); e.dg = site.id; e.aggro = 60;
      if (site.king) e.yaw = Math.PI / 2;
      toast(site.king ? 'The Hollowhorn tears itself free of the throne roots' : 'The shrine warden wakes'); sfx('boom'); sfx('mob', 60);
    }
    if (boss && Math.hypot(boss.pos.x - site.hall[0], boss.pos.z - site.hall[2]) > (site.king ? 8 : 7)) { boss.vel.x += (site.hall[0] - boss.pos.x) * .02; boss.vel.z += (site.hall[2] - boss.pos.z) * .02; } // it stays in its hall
  }
}
const _dgKillMob = killMob;
killMob = function (e, byPlayer) {
  if (e.dg && game.w._dg) for (const site of game.w._dg.values()) if (site && site.id === e.dg && !dgCleared(site)) {
    game.w.set(...site.altar, B.brazier); toast(site.king ? 'The Hollowhorn falls. Its ember goes out and the roots release the chest' : 'The warden falls. Its flame goes out and the chest is unsealed'); sfx('win');
  }
  return _dgKillMob(e, byPlayer);
};
const _dgSpawnTick = spawnTick;
spawnTick = function (dt) { _dgSpawnTick(dt); dgTick(dt); };

// ===== The Star Gate temple: Nyxhorn's hall above ground beside every cosmic well =====
// A black temple of obsidian and deepstone stands on a raised plinth about fifty blocks from each cosmic well, its doors
// facing the shaft. Inside: rows of lit pillars, a violet rune circle, and at the back an upright ring of crystal, the
// star gate. Nyxhorn, Warden of the Star Gate, rises when you walk into the hall. Like the crypts, the lit brazier in
// front of the gate is the temple's record: Nyxhorn's death puts it out, which unseals the chest behind the gate.
const SG = { told: new Set() };
function sgSite(w, rx, rz) {
  if (!w._sg) w._sg = new Map();
  const key = rx * 65536 + rz; if (w._sg.has(key)) return w._sg.get(key);
  let site = null; w._sg.set(key, null);
  const s = !game.map && typeof w.cosmicSite === 'function' && w.cosmicSite(rx, rz);
  if (s) { // pick the side with the driest, flattest ground; the doors face the well
    let best = null;
    for (let k = 0; k < 4; k++) {
      const fx = [1, 0, -1, 0][k], fz = [0, 1, 0, -1][k], cx = s.X - fx * (s.RC + 26), cz = s.Z - fz * (s.RC + 26);
      let lo = 1e9, hi = -1e9, sum = 0, n = 0, wet = 0;
      for (let a = -12; a <= 16; a += 4) for (let b = -10; b <= 10; b += 4) { const c = w.column(cx + fx * a - fz * b, cz + fz * a + fx * b); lo = Math.min(lo, c.h); hi = Math.max(hi, c.h); sum += c.h; n++; if (c.h < SEA + 2) wet++; }
      const score = (hi - lo) + wet * 20; if (!best || score < best.score) best = { score, fx, fz, cx, cz, F: Math.round(sum / n) + 1, lo, hi };
    }
    if (best && best.score < 16) site = sgBuild(w, s, best, key);
  }
  w._sg.set(key, site); return site;
}
function sgBuild(w, s, o, id) {
  const { fx, fz, cx, cz, F } = o, sx = -fz, sz = fx, L = [];
  const at = (a, b) => [cx + fx * a + sx * b, cz + fz * a + sz * b]; // a: toward the well (front), b: across
  const put = (a, y, b, blk) => { if (y > 1 && y < WH - 1) { const [x, z] = at(a, b); L.push([x, y, z, blk]); } };
  const rnd = (a, y, b, k) => { const [x, z] = at(a, b); return hash3(x, y, z, w.seed + k); };
  // the plinth, filled down to the ground, and the clearing of whatever stood above it
  for (let a = -12; a <= 13; a++) for (let b = -10; b <= 10; b++) {
    const [x, z] = at(a, b), g = w.column(x, z).h;
    for (let y = Math.min(g, F) - 3; y < F; y++) put(a, y, b, rnd(a, y, b, 31) < .12 ? B.obsidian : B.deepstone);
    put(a, F, b, (Math.abs(a) > 10 || Math.abs(b) > 8) ? B.stone_bricks : ((a + b) & 1 ? B.obsidian : B.deepstone));
    for (let y = F + 1; y <= Math.max(g + 2, F + 17); y++) put(a, y, b, B.air);
  }
  // wide front steps down to the ground
  for (let k = 1; k <= 8; k++) for (let b = -4; b <= 4; b++) { const [x, z] = at(13 + k, b), g = w.column(x, z).h; if (F - k < g) break;
    for (let y = g - 1; y <= F - k; y++) put(13 + k, y, b, y === F - k ? B.stone_bricks : B.deepstone); for (let y = F - k + 1; y <= F + 2; y++) put(13 + k, y, b, B.air); }
  // walls with pillars, gold caps, void lamps and tall windows
  for (let a = -10; a <= 10; a++) for (let b = -8; b <= 8; b++) {
    const edgeA = Math.abs(a) === 10, edgeB = Math.abs(b) === 8; if (!edgeA && !edgeB) continue;
    const pil = (edgeB && (a + 10) % 4 === 0) || (edgeA && (b + 8) % 4 === 0), win = !pil && edgeB && (a + 10) % 4 === 2;
    for (let y = F + 1; y <= F + 7; y++) {
      if (a === 10 && Math.abs(b) <= 2 && y <= F + 5) { put(a, y, b, B.air); continue; } // the doorway
      put(a, y, b, pil ? (y === F + 7 ? B.gold_block : y === F + 4 ? B.lamp_void : B.deepstone) : win && y >= F + 3 && y <= F + 5 ? B.glass : B.obsidian);
    }
  }
  for (let b = -3; b <= 3; b++) put(10, F + 6, b, Math.abs(b) === 3 ? B.gold_block : B.astral_crystal); // the lintel over the door
  for (const b of [-4, 4]) { // crystal pylons either side of the door
    for (let y = F + 1; y <= F + 4; y++) put(11, y, b, B.void_crystal); put(11, F + 5, b, B.astral_crystal); put(11, F + 6, b, B.star_lamp);
    put(12, F + 1, b, B.crystal_void);
  }
  // the roof, with an oculus rimmed in astral crystal, a parapet and four spires
  for (let a = -10; a <= 10; a++) for (let b = -8; b <= 8; b++) { const r = Math.hypot(a, b); put(a, F + 8, b, r < 3 ? B.glass : r < 4 ? B.astral_crystal : B.deepstone);
    if ((Math.abs(a) === 10 || Math.abs(b) === 8) && (a + b) % 2 === 0) put(a, F + 9, b, B.obsidian); }
  for (const a of [-10, 10]) for (const b of [-8, 8]) { for (let y = F + 9; y <= F + 13; y++) put(a, y, b, y === F + 12 ? B.lamp_void : B.obsidian); put(a, F + 14, b, B.void_crystal); put(a, F + 15, b, B.astral_crystal); }
  // two rows of pillars down the hall, each with a void lamp
  for (const b of [-5, 5]) for (const a of [-6, -2, 2, 6]) for (let y = F + 1; y <= F + 7; y++) put(a, y, b, y === F + 4 ? B.lamp_void : y === F + 7 ? B.gold_block : B.deepstone);
  // the rune circle on the floor
  for (let a = -2; a <= 6; a++) for (let b = -4; b <= 4; b++) { const r = Math.hypot(a - 2, b), ang = Math.atan2(b, a - 2);
    if (r > 3.4 && r < 4.3) put(a, F, b, B.void_crystal); else if (r < .5) put(a, F, b, B.star_lamp); else if (r < 3.4 && Math.abs(Math.sin(ang * 3)) < .18) put(a, F, b, B.astral_crystal); }
  // the star gate: an upright ring of obsidian set with crystals, on a raised dais
  for (let a = -9; a <= -7; a++) for (let b = -4; b <= 4; b++) put(a, F + 1, b, B.stone_bricks);
  const gy = F + 5;
  for (let b = -4; b <= 4; b++) for (let y = F + 2; y <= F + 9; y++) { const r = Math.hypot(b, y - gy), ang = Math.atan2(y - gy, b);
    if (r >= 2.9 && r < 4) put(-8, y, b, Math.round(ang * 8 / Math.PI) % 4 === 0 ? B.astral_crystal : Math.round(ang * 8 / Math.PI) % 2 ? B.obsidian : B.void_crystal); }
  // the altar brazier (the temple's record), crystals on the dais, and the sealed chest behind the gate
  const altar = at(-4, 0), chestAt = at(-9, 0);
  put(-4, F + 1, 0, B.brazier_lit); for (const b of [-2, 2]) { put(-4, F + 1, b, B.gold_block); put(-4, F + 2, b, B.crystal_void); }
  for (const b of [-4, 4]) put(-7, F + 2, b, B.crystal_void);
  put(-9, F + 2, 0, B.chest);
  for (let a = -9; a <= 9; a += 3) for (const b of [-7, 7]) if (rnd(a, F, b, 33) < .5) put(a, F + 1, b, B.crystal_void);
  w.addStructure(L);
  const chest = [chestAt[0], F + 2, chestAt[1]]; w.genChests.add(pk(...chest));
  if (!w._sgBoss) w._sgBoss = new Map();
  const hall = at(1, 0), gate = at(-8, 0);
  const site = { id: 'sg' + id, hall: [hall[0] + .5, F + 1, hall[1] + .5], door: at(13, 0), gate: [gate[0] + .5, gy, gate[1] + .5], face: Math.atan2(-fx, -fz), ax: [sx, sz], ry: Math.atan2(fx, fz), altar: [altar[0], F + 1, altar[1]], chest, F };
  w._sgBoss.set(pk(...chest), site);
  return site;
}
const sgCleared = site => game.w.get(...site.altar) !== B.brazier_lit;
const _sgGenerate = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const RG = typeof COSMIC_RG === 'number' ? COSMIC_RG : 448, rx = Math.floor((cx * CS + 8) / RG), rz = Math.floor((cz * CS + 8) / RG);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) sgSite(this, rx + a, rz + b);
  return _sgGenerate.call(this, cx, cz, pre);
};
const _sgOpenInv = openInv;
openInv = function (ctx) {
  const site = ctx && ctx.chest && game.w._sgBoss && game.w._sgBoss.get(ctx.chest);
  if (site && !sgCleared(site) && game.mode !== 'creative') { toast('The star gate holds this chest shut while Nyxhorn lives'); sfx('mob', 50); return; }
  return _sgOpenInv(ctx);
};
const _sgRollLoot = rollLoot;
rollLoot = function (key) {
  const w = game.w; if (!(w._sgBoss && w._sgBoss.has(key))) return _sgRollLoot(key);
  const r = mulberry32(strSeed(key) ^ w.seed), out = Array(18).fill(null), ok = k => I[k] !== undefined;
  const table = [['stardust', 3, 7], ['voidheart', 1, 3], ['amethyst', 3, 6], ['void_crystal', 2, 5], ['astral_crystal', 2, 5], ['gold_ingot', 3, 6], ['star_lamp', 2, 4], ['cosmic_pearl', 1, 2], ['voidsteel_ingot', 2, 4]].filter(t => ok(t[0]));
  const n = 5 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  const rare = ['voidheart_sword', 'voidheart_pick'].filter(ok);
  if (rare.length) { const it = rare[Math.floor(r() * rare.length)]; let s = Math.floor(r() * 18); while (out[s]) s = (s + 1) % 18; out[s] = { id: I[it], n: 1, dur: 1500 }; }
  return out;
};
// Nyxhorn rises when you walk into the hall and stays inside it; a portal swirls in the gate while it lives
function sgPortal(site, on, dt) {
  if (!on) { if (site.fx) { scene.remove(site.fx); site.fx.material.dispose(); site.fx.geometry.dispose(); site.fx = null; } return; }
  if (!site.fx) { let t = null; if (typeof hhRingTex === 'function') { const st0 = HH.st; HH.st = HH_STY.nyxhorn; t = hhRingTex(); HH.st = st0; }
    site.fx = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.8), new THREE.MeshBasicMaterial({ map: t, color: 0xb874ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    site.fx.rotation.order = 'YXZ'; site.fx.rotation.y = site.ry; site.fx.position.set(...site.gate); site.fx.renderOrder = 7; scene.add(site.fx); site.ft = 0; }
  site.ft += dt; site.fx.rotation.z = site.ft * .8; site.fx.material.opacity = .55 + .25 * Math.sin(site.ft * 2.3);
  if (typeof gkFlame === 'function' && Math.random() < dt * 14) { const a = Math.random() * 6.283, c = Math.cos(a) * 2.7; gkFlame(site.gate[0] + site.ax[0] * c, site.gate[1] + Math.sin(a) * 2.7, site.gate[2] + site.ax[1] * c, 0, .3, 0, .07, 1, 4); }
}
function sgTick(dt) {
  const w = game.w; if (!w || !w._sg || P.spectator) return;
  for (const site of w._sg.values()) {
    if (!site) continue;
    const d = Math.hypot(P.pos.x - site.hall[0], P.pos.z - site.hall[2]), cleared = sgCleared(site), loaded = w.loaded(Math.floor(site.hall[0]), Math.floor(site.hall[2]));
    sgPortal(site, loaded && !cleared && d < 60, dt);
    if (d < 34 && !SG.told.has(site.id) && !cleared) { SG.told.add(site.id); toast('A star gate temple stands here. Something waits inside'); }
    if (!loaded || cleared) continue;
    const boss = mobs.find(e => e.sg === site.id);
    if (!boss && d < 9 && Math.abs(P.pos.y - site.hall[1]) < 5 && (R().hostiles !== false || game.mode === 'creative')) {
      const e = spawnMob('nyxhorn', site.gate[0] + (site.hall[0] - site.gate[0]) * .8, site.hall[1], site.gate[2] + (site.hall[2] - site.gate[2]) * .8); e.sg = site.id; e.aggro = 60; e.yaw = site.face;
      toast('Nyxhorn steps out of the star gate'); sfx('boom'); sfx('mob', 50); if (typeof tone === 'function') tone(70, 1.6, 'sawtooth', .07, 140);
    }
    if (boss && Math.hypot(boss.pos.x - site.hall[0], boss.pos.z - site.hall[2]) > 7) { boss.vel.x += (site.hall[0] - boss.pos.x) * .02; boss.vel.z += (site.hall[2] - boss.pos.z) * .02; }
  }
}
const _sgKillMob = killMob;
killMob = function (e, byPlayer) {
  if (e.sg && game.w._sg) for (const site of game.w._sg.values()) if (site && site.id === e.sg && !sgCleared(site)) {
    game.w.set(...site.altar, B.brazier); toast('Nyxhorn falls. The star gate dims and its chest is unsealed'); sfx('win');
  }
  return _sgKillMob(e, byPlayer);
};
const _sgSpawnTick = spawnTick;
spawnTick = function (dt) { _sgSpawnTick(dt); sgTick(dt); };

// ===== Animal calls =====
// Each creature calls now and then when you are within earshot: quieter further away, at the times of day it would.
const CALLS = {
  deer: { day: 1, every: 22, play: v => tone(720, .16, 'triangle', v, 520) },
  boar: { every: 14, play: v => { tone(130, .18, 'sawtooth', v * .5, 90); tone(120, .14, 'sawtooth', v * .4, 85, .22); } },
  fox: { every: 26, play: v => { tone(950, .07, 'triangle', v, 1350); tone(1150, .1, 'triangle', v, 760, .12); } },
  frog: { every: 9, play: v => { tone(105, .11, 'square', v * .5, 85); tone(100, .11, 'square', v * .5, 80, .16); } },
  crawler: { every: 10, play: v => { for (let k = 0; k < 4; k++) tone(1800 + k * 120, .025, 'square', v * .4, 1500, k * .06); } },
  husk: { every: 12, play: v => tone(95, .9, 'sawtooth', v * .4, 70) },
  warden: { every: 9, play: v => tone(52, 1.3, 'sawtooth', v * .7, 38) },
};
const _dgUpdateMobs = updateMobs;
updateMobs = function (dt) {
  _dgUpdateMobs(dt);
  if (!AU.ctx) return;
  const night = game.dayF < .3, dusk = game.dayF < .4;
  for (const e of mobs) {
    const c = CALLS[e.type]; if (!c) continue;
    if (e.callT === undefined) e.callT = Math.random() * c.every;
    e.callT -= dt; if (e.callT > 0) continue;
    e.callT = c.every * (.6 + Math.random() * .8);
    if (c.night && !dusk) continue; if (c.day && night) continue;
    if (e.type === 'frog' && !dusk && Math.random() < .5) continue; // frogs mostly sing in the evening
    const dd = e.pos.distanceTo(P.pos); if (dd > 40) continue;
    c.play(.06 * (1 - dd / 44) * (e.tame ? .6 : 1));
  }
};
