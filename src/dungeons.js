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

// ===== Animal calls =====
// Each creature calls now and then when you are within earshot: quieter further away, at the times of day it would.
const CALLS = {
  deer: { day: 1, every: 22, play: v => tone(720, .16, 'triangle', v, 520) },
  boar: { every: 14, play: v => { tone(130, .18, 'sawtooth', v * .5, 90); tone(120, .14, 'sawtooth', v * .4, 85, .22); } },
  fox: { every: 26, play: v => { tone(950, .07, 'triangle', v, 1350); tone(1150, .1, 'triangle', v, 760, .12); } },
  owl: { night: 1, every: 14, play: v => { tone(410, .22, 'sine', v, 390); tone(390, .5, 'sine', v, 340, .32); } },
  frog: { every: 9, play: v => { tone(105, .11, 'square', v * .5, 85); tone(100, .11, 'square', v * .5, 80, .16); } },
  heron: { every: 30, play: v => tone(520, .28, 'sawtooth', v * .45, 330) },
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
