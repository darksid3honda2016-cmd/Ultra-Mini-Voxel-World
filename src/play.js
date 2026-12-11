// ===== Player, physics, input, interaction, inventory, crafting =====
const game = { w: null, state: 'title', mode: 'survival', rules: {}, R: MOBILE ? 2 : 3, time: .03, day: 1, rain: 0, rainT: 120, rainOn: false, dayLen: 600, meta: null, map: null, objIdx: 0, objState: {}, stats: { kills: 0 } };
const PW = .3, PH = 1.8, EYE = 1.62;
const P = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: false, inWater: false, headWater: false, fly: false, hp: 20, hunger: 20, stamina: 100, inv: Array(36).fill(null), armor: null, sel: 0, cursor: null, known: new Set(), spawn: null, peakY: 0, rot: 0, shape: 0, brush: 2, brushMat: B.dirt, regenT: 0, starveT: 0, hurtT: 0, cold: 0, stepD: 0, dead: false, spectator: false };
const SHAPES = ['Single', 'Floor 3x3', 'Wall 3x3', 'Pillar'];
const keys = {}, mouse = { l: false, r: false, lPress: false, rPress: false };
const touch = { mx: 0, mz: 0, mine: false, jump: false, down: false, sprint: false };
const R = () => game.rules;
const held = () => P.inv[P.sel];
const heldItem = () => { const s = held(); return s ? ITEMS[s.id] : null; };

// ---------- physics ----------
function overlapBoxes(x0, y0, z0, x1, y1, z1) {
  const w = game.w, out = [];
  for (let x = Math.floor(x0); x <= Math.floor(x1 - 1e-6); x++) for (let y = Math.floor(y0); y <= Math.floor(y1 - 1e-6); y++) for (let z = Math.floor(z0); z <= Math.floor(z1 - 1e-6); z++) {
    const bx = w.boxes(x, y, z, false); if (!bx) continue;
    for (const b of bx) { const a = [x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]]; if (a[3] > x0 && a[0] < x1 && a[4] > y0 && a[1] < y1 && a[5] > z0 && a[2] < z1) out.push(a); }
  }
  return out;
}
function moveBody(b, dt, noclip) {
  const hw = b.hw, h = b.h, p = b.pos, v = b.vel; b.onGround = false;
  if (noclip) { p.addScaledVector(v, dt); return; }
  for (const ax of ['y', 'x', 'z']) {
    const d = v[ax] * dt; if (!d) continue; p[ax] += d;
    let hits = overlapBoxes(p.x - hw, p.y, p.z - hw, p.x + hw, p.y + h, p.z + hw);
    if (!hits.length) continue;
    if (ax !== 'y' && b.step && b.wasGround) {
      const top = Math.max(...hits.map(a => a[4]));
      if (top - p.y <= .56 && !overlapBoxes(p.x - hw, top + .001, p.z - hw, p.x + hw, top + h, p.z + hw).length) { p.y = top + .001; continue; }
    }
    for (const a of hits) {
      if (ax === 'y') { if (d > 0) p.y = Math.min(p.y, a[1] - h - 1e-4); else { p.y = Math.max(p.y, a[4] + 1e-4); b.onGround = true; } }
      else { const lo = ax === 'x' ? 0 : 2; if (d > 0) p[ax] = Math.min(p[ax], a[lo] - hw - 1e-4); else p[ax] = Math.max(p[ax], a[lo + 3] + hw + 1e-4); }
    }
    v[ax] = 0;
  }
  b.wasGround = b.onGround;
}
P.body = { pos: P.pos, vel: P.vel, hw: PW, h: PH, step: true };
const fwd = new THREE.Vector3(), rgt = new THREE.Vector3();
let lastJump = 0, jumpWas = false;
function updatePlayer(dt) {
  const w = game.w, cr = R();
  const bx = Math.floor(P.pos.x), bz = Math.floor(P.pos.z);
  if (!w.loaded(bx, bz)) return;
  const feet = w.get(bx, Math.floor(P.pos.y + .1), bz), head = w.get(bx, Math.floor(P.pos.y + EYE), bz);
  const wasWater = P.inWater; P.inWater = isLiquid(feet) || isLiquid(w.get(bx, Math.floor(P.pos.y + .9), bz)); P.headWater = isLiquid(head);
  if (P.inWater && !wasWater && P.vel.y < -4) sfx('splash');
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.mx, mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + touch.mz;
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); rgt.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const jump = keys.Space || touch.jump, down = keys.KeyC || keys.ShiftLeft && P.fly || touch.down;
  if (jump && !jumpWas) { const now = performance.now(); if (cr.fly && now - lastJump < 300) { P.fly = !P.fly; toast(P.fly ? 'Flying' : 'Walking'); } lastJump = now; }
  jumpWas = jump;
  const wantSprint = (keys.ShiftLeft || keys.ShiftRight || touch.sprint) && mz > 0 && !P.fly;
  const sprint = wantSprint && (P.stamina > 4 || !cr.hunger);
  const sneak = keys.KeyC && !P.fly;
  let speed = P.fly ? (keys.ShiftLeft || touch.sprint ? 22 : 11) : sprint ? 6.4 : sneak ? 1.9 : 4.4;
  if (P.inWater && !P.fly) speed *= .55;
  if (P.spectator) speed = 12;
  const tx = (fwd.x * mz + rgt.x * mx) * speed, tz = (fwd.z * mz + rgt.z * mx) * speed;
  const acc = P.fly || P.onGround ? 14 : P.inWater ? 5 : 3.2, k = Math.min(1, acc * dt);
  P.vel.x += (tx - P.vel.x) * k; P.vel.z += (tz - P.vel.z) * k;
  if (P.fly || P.spectator) { const ty = (jump ? 1 : 0) - (down ? 1 : 0); P.vel.y += (ty * speed * .8 - P.vel.y) * Math.min(1, 10 * dt); }
  else if (P.inWater) { P.vel.y -= 7 * dt; P.vel.y *= Math.pow(.2, dt); if (jump) P.vel.y = Math.min(P.vel.y + 22 * dt, 3.6); }
  else { P.vel.y -= 27 * dt; if (P.vel.y < -55) P.vel.y = -55; if (jump && P.onGround) { P.vel.y = 8.4; if (cr.hunger) { P.stamina = Math.max(0, P.stamina - 4); P.hunger = Math.max(0, P.hunger - .03); } } }
  const prevY = P.pos.y, wasGround = P.onGround;
  moveBody(P.body, dt, P.spectator); P.onGround = P.body.onGround;
  if (P.fly && P.onGround && !jump && cr.fly && down) P.fly = false;
  // fall damage
  if (!P.onGround && !P.inWater && !P.fly) P.peakY = Math.max(P.peakY, P.pos.y); else { if (P.onGround && !wasGround && cr.damage) { const fall = P.peakY - P.pos.y; if (fall > 3.6) damage(Math.floor(fall - 3), 'fall'); } P.peakY = P.pos.y; }
  if (P.pos.y < -20) { P.pos.y = WH + 5; P.vel.set(0, 0, 0); if (cr.damage) damage(99, 'void'); }
  // stats
  const moving = Math.hypot(P.vel.x, P.vel.z) > .5;
  if (moving && P.onGround) { P.stepD += Math.hypot(P.vel.x, P.vel.z) * dt; if (P.stepD > 2.2) { P.stepD = 0; const g = BLOCKS[w.get(bx, Math.floor(P.pos.y - .1), bz)]; sfx('step', g.tool); } }
  if (cr.hunger) {
    if (sprint && moving) P.stamina = Math.max(0, P.stamina - 17 * dt); else P.stamina = Math.min(100, P.stamina + (P.hunger > 3 ? 16 : 5) * dt * (P.cold > .5 ? .6 : 1));
    const drain = (1 / 30) * (sprint && moving ? 2.4 : 1) * (P.cold > .5 ? 1.8 : 1) * (game.mode === 'hardcore' ? 1.3 : 1);
    P.hunger = Math.max(0, P.hunger - drain * dt);
    if (P.hunger <= 0) { P.starveT += dt; if (P.starveT > 4) { P.starveT = 0; damage(1, 'starve'); } }
    if (P.hunger >= 12 && P.hp < 20) { P.regenT += dt; if (P.regenT > 3.5) { P.regenT = 0; P.hp = Math.min(20, P.hp + 1); P.hunger = Math.max(0, P.hunger - .4); } }
  } else { P.stamina = 100; P.hunger = 20; }
  // cold exposure at night outside without nearby fire
  if (cr.hunger && !P.spectator) {
    const night = game.dayF < .35, sky = w.skyAt(bx, Math.floor(P.pos.y + 1), bz), warm = w.blockLightAt(P.pos.x, P.pos.y + 1, P.pos.z);
    const target = (night && sky > .6 && warm < .25 ? 1 : 0) * (game.rain > .3 ? 1 : .8) + (game.rain > .5 && sky > .8 && warm < .25 ? .4 : 0);
    P.cold += (clamp(target, 0, 1) - P.cold) * dt * .25;
  } else P.cold = 0;
  P.hurtT = Math.max(0, P.hurtT - dt);
  return moving;
}
function damage(n, src, from) {
  const cr = R(); if (!cr.damage || P.dead || P.spectator) return;
  let dmg = n; if (src === 'mob') { const a = P.armor ? ITEMS[P.armor.id].armor : 0; dmg = n * (1 - a); if (game.mode === 'hardcore') dmg *= 1.5; if (P.armor && Math.random() < .5) { P.armor.dur = (P.armor.dur || 120) - 1; if (P.armor.dur <= 0) { toast('Your ' + ITEMS[P.armor.id].name.toLowerCase() + ' fell apart'); P.armor = null; } } }
  P.hp = Math.max(0, P.hp - dmg); P.hurtT = .5; sfx('hurt'); $('hurt').style.boxShadow = 'inset 0 0 160px 40px rgba(200,30,20,.55)'; setTimeout(() => $('hurt').style.boxShadow = '', 220);
  if (from) { const d = new THREE.Vector3().subVectors(P.pos, from).setY(0).normalize(); P.vel.x += d.x * 6; P.vel.z += d.z * 6; P.vel.y = Math.max(P.vel.y, 4.5); }
  if (P.hp <= 0) onDeath(src);
}

// ---------- raycast ----------
function rayBox(o, d, b) {
  let tmin = -1e9, tmax = 1e9, ax = -1, sg = 0;
  for (let i = 0; i < 3; i++) {
    const oo = [o.x, o.y, o.z][i], dd = [d.x, d.y, d.z][i];
    if (Math.abs(dd) < 1e-9) { if (oo < b[i] || oo > b[i + 3]) return null; continue; }
    let t1 = (b[i] - oo) / dd, t2 = (b[i + 3] - oo) / dd, s = -1; if (t1 > t2) { [t1, t2] = [t2, t1]; s = 1; }
    if (t1 > tmin) { tmin = t1; ax = i; sg = s; } tmax = Math.min(tmax, t2); if (tmin > tmax) return null;
  }
  if (tmax < 0) return null; const n = [0, 0, 0]; if (ax >= 0) n[ax] = sg; return { t: Math.max(0, tmin), n };
}
function raycast(o, d, maxD) {
  const w = game.w; let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
  const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
  let tmx = (sx > 0 ? x + 1 - o.x : o.x - x) * tdx, tmy = (sy > 0 ? y + 1 - o.y : o.y - y) * tdy, tmz = (sz > 0 ? z + 1 - o.z : o.z - z) * tdz;
  let n = [0, 0, 0], t = 0;
  for (let i = 0; i < 64 && t <= maxD; i++) {
    const id = w.get(x, y, z);
    if (id !== B.air && !isLiquid(id)) {
      if (BLOCKS[id].shape === 'micro') { const m = w.getMicro(x, y, z); const hh = m && octRay(m, { x: o.x - x, y: o.y - y, z: o.z - z }, d, maxD); if (hh) return { x, y, z, id, n: hh.n, t: hh.t }; }
      const bx = BLOCKS[id].shape === 'micro' ? null : w.boxes(x, y, z, true);
      if (bx) {
        if (BLOCKS[id].shape === 'cube') return { x, y, z, id, n, t };
        let best = null;
        for (const b of bx) { const h = rayBox(o, d, [x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]]); if (h && h.t <= maxD && (!best || h.t < best.t)) best = { t: h.t, n: h.n, sub: b[6] }; }
        if (best) return { x, y, z, id, n: best.n, t: best.t, sub: best.sub };
      }
    }
    if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; n = [-sx, 0, 0]; } else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; n = [0, -sy, 0]; } else { z += sz; t = tmz; tmz += tdz; n = [0, 0, -sz]; }
  }
  return null;
}

// ---------- inventory ----------
function maxStack(id) { return ITEMS[id].stack; }
function addItem(id, n = 1, dur) {
  if (id === undefined || id === null) return 0;
  P.known.add(id);
  const ms = maxStack(id);
  if (ms > 1) for (const s of P.inv) if (s && s.id === id && s.n < ms) { const k = Math.min(n, ms - s.n); s.n += k; n -= k; if (!n) break; }
  for (let i = 0; i < 36 && n > 0; i++) if (!P.inv[i]) { const k = Math.min(n, ms); P.inv[i] = { id, n: k }; const it = ITEMS[id]; if (it.tool) P.inv[i].dur = dur || it.tool.dur; if (it.armor) P.inv[i].dur = dur || 120; n -= k; }
  invDirty(); objEvent('collect', id); return n;
}
function give(id, n, quiet) { const left = addItem(id, n); if (!quiet && n - left > 0) toast('+' + (n - left) + ' ' + ITEMS[id].name); if (left) toast('Bag full, ' + left + ' ' + ITEMS[id].name + ' lost'); }
function countItem(id) { let c = 0; for (const s of P.inv) if (s && s.id === id) c += s.n; return c; }
function removeItem(id, n) { for (let i = 35; i >= 0 && n > 0; i--) { const s = P.inv[i]; if (s && s.id === id) { const k = Math.min(n, s.n); s.n -= k; n -= k; if (!s.n) P.inv[i] = null; } } invDirty(); }
function useHeld(n = 1) { if (R().unlimited) return; const s = held(); if (!s) return; s.n -= n; if (s.n <= 0) P.inv[P.sel] = null; invDirty(); }
function wearTool() { if (R().unlimited) return; const s = held(); if (!s || !ITEMS[s.id].tool) return; s.dur--; if (s.dur <= 0) { toast('Your ' + ITEMS[s.id].name.toLowerCase() + ' broke'); P.inv[P.sel] = null; sfx('break', null); } invDirty(); }
let _invDirty = true; function invDirty() { _invDirty = true; }

// ---------- interaction ----------
const ix = { target: null, ent: null, prog: 0, key: '', cd: 0, useCd: 0 };
const eye = new THREE.Vector3(), dir = new THREE.Vector3();
function lookDir(v) { return v.set(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)); }
function breakTime(id) {
  const b = BLOCKS[id]; if (!isFinite(b.hard)) return Infinity; if (R().instantBreak) return .05;
  const t = heldItem() && heldItem().tool; let mult = 1, ok = b.tier === 0;
  if (t && t.type === b.tool) { mult = t.power; if (t.tier >= b.tier) ok = true; }
  let tt = b.hard / mult; if (!ok) tt *= 3.2; if (b.tool === 'pick' && !ok) tt *= 1.4;
  return { t: Math.max(.05, tt), ok };
}
function canEdit(x, y, z, place) {
  const r = R(); if (P.spectator) return false;
  if (place && r.canBuild === false) return false;
  if (!place && r.canBreak === 'none') return false;
  for (const p of game.w.protect) if (x >= p[0] && x <= p[3] && y >= p[1] && y <= p[4] && z >= p[2] && z <= p[5]) return false;
  return true;
}
function blockDrops(id, x, y, z) {
  const k = BLOCKS[id].key, out = [];
  const r = Math.random();
  if (k === 'gravel') out.push(r < .32 ? ['flint', 1] : ['gravel', 1]);
  else if (k === 'leaves' || k === 'pine_leaves') { if (r < .16) out.push(['stick', 1]); if (k === 'leaves' && Math.random() < .04) out.push(['berries', 1]); }
  else if (k === 'tallgrass') { if (r < .7) out.push(['fiber', 1 + (Math.random() < .25 ? 1 : 0)]); }
  else if (k === 'berry_bush') out.push(['berries', 2], ['berry_bush', 1]);
  else if (k === 'moss_stone') { out.push(['cobble', 1]); if (r < .5) out.push(['moss_clump', 1]); }
  else if (k === 'mossy_bricks') { out.push(['stone_bricks', 1]); if (r < .5) out.push(['moss_clump', 1]); }
  else if (k === 'campfire') out.push(['stick', 2], ['log', 1]);
  else if (k === 'cactus') out.push(['cactus', 1]);
  else if (BLOCKS[id].drop) out.push([BLOCKS[id].drop, 1]);
  return out;
}
function breakBlock(h, ok) {
  const w = game.w, { x, y, z, id } = h, b = BLOCKS[id];
  if (!canEdit(x, y, z)) { toast('This place is protected by the map rules'); return; }
  if (R().canBreak === 'natural' && !b.natural) { toast('Only natural blocks can be broken on this map'); return; }
  const spill = [];
  if (isDoor(id)) { for (const dy of [-1, 1]) if (isDoor(w.get(x, y + dy, z))) w.set(x, y + dy, z, B.air); }
  w.set(x, y, z, B.air, { onSpill: it => spill.push(...it) });
  if (id === B.campfire && P.spawn && P.spawn[0] === x && P.spawn[2] === z) toast('Your campfire is gone, so your return point is the world spawn');
  dissolve(x, y, z, b);
  sfx('break', b.tool);
  if (!R().unlimited && ok) { for (const [k, n] of blockDrops(id, x, y, z)) spawnDrop(x + .5, y + .5, z + .5, I[k], n, 0, true); }
  for (const s of spill) if (s) spawnDrop(x + .5, y + .5, z + .5, s.id, s.n, s.dur, true);
  if (b.tool && heldItem() && heldItem().tool && heldItem().tool.type === b.tool) wearTool();
  // leaves decay a little: break floating plants above
  const above = w.get(x, y + 1, z); if (BLOCKS[above].shape === 'cross' && above !== B.torch) { w.set(x, y + 1, z, B.air); dissolve(x, y + 1, z, BLOCKS[above], .6); }
  objEvent('break', id);
}
function placeCells(h) {
  const base = [h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]], s = P.shape, out = [];
  if (s === 0) return [base];
  const ld = lookDir(new THREE.Vector3());
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (s === 1) out.push([base[0] + a, base[1], base[2] + b]);
    else if (s === 2) { const y = base[1] + b + 1; out.push(Math.abs(ld.x) > Math.abs(ld.z) ? [base[0], y, base[2] + a] : [base[0] + a, y, base[2]]); }
  }
  if (s === 3) for (let k = 0; k < 3; k++) out.push([base[0], base[1] + k, base[2]]);
  return out;
}
function freeForPlace(x, y, z, solid) {
  const w = game.w, id = w.get(x, y, z); if (!(id === B.air || isLiquid(id) || (BLOCKS[id].shape === 'cross' && id !== B.torch))) return false;
  if (y < 1 || y >= WH) return false;
  if (solid) { const p = P.pos; if (x + 1 > p.x - PW && x < p.x + PW && y + 1 > p.y && y < p.y + PH && z + 1 > p.z - PW && z < p.z + PW) return false;
    for (const e of mobs) if (x + 1 > e.pos.x - e.hw && x < e.pos.x + e.hw && y + 1 > e.pos.y && y < e.pos.y + e.h && z + 1 > e.pos.z - e.hw && z < e.pos.z + e.hw) return false; }
  return true;
}
function place(h) {
  const w = game.w, it = heldItem(); if (!it) return false;
  if (it.door) {
    const [x, y, z] = [h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]];
    if (!canEdit(x, y, z, true) || !freeForPlace(x, y, z, true) || !freeForPlace(x, y + 1, z, true)) return false;
    const ld = lookDir(new THREE.Vector3()), id = Math.abs(ld.x) > Math.abs(ld.z) ? B.door_cz : B.door_cx;
    w.set(x, y, z, id); w.set(x, y + 1, z, id); useHeld(); sfx('place'); objEvent('place', I.door); return true;
  }
  if (it.block === undefined) return false;
  let bid = it.block; const bd = BLOCKS[bid];
  if (bid === B.log) bid = [B.log, B.log_x, B.log_z][P.rot];
  const cells = bd.shape === 'cube' || bd.shape === 'slab' ? placeCells(h) : [[h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]]];
  let placed = 0;
  for (const [x, y, z] of cells) {
    if (!R().unlimited && (!held() || held().id !== it.id)) break;
    if (!canEdit(x, y, z, true) || !freeForPlace(x, y, z, bd.solid && bd.shape !== 'cross')) continue;
    if (bd.shape === 'cross' && bid !== B.torch) { const below = w.get(x, y - 1, z); if (![B.grass, B.dirt, B.sand, B.snow, B.roots].includes(below)) continue; }
    w.set(x, y, z, bid); placed++; useHeld();
    if (bid === B.campfire) { P.spawn = [x, y + 1, z]; toast('Campfire lit. You will return here if you fall'); }
    if (bid === B.charge) w.charges.set(pk(x, y, z), 3);
    objEvent('place', it.id);
  }
  if (placed) { sfx('place'); if (bd.shape === 'cube' && bd.opaque) P.brushMat = bid; }
  return placed > 0;
}
// Chisel cell size: chisel 25 cm, fine chisel 6.25 cm, precision chisel 1.6 cm, 4 mm or 1 mm (press [ ] or tap its slot again)
const carveSize = it => !it ? CARVE[0] : it.precise ? CARVE[P.carve || 2] : it.fine ? CARVE[1] : CARVE[0];
function cycleCarve(step) { P.carve = 2 + ((P.carve || 2) - 2 + step + 3) % 3; toast('Carve size ' + carveName(CARVE[P.carve])); }
function carveCell(h, add, s) { // the block and the cell inside it (block-local box) that the chisel works on
  const hp = eye.clone().addScaledVector(dir, h.t), e = s * .3, p = hp.clone().addScaledVector(new THREE.Vector3(...h.n), add ? e : -e);
  const cx = Math.floor(p.x), cy = Math.floor(p.y), cz = Math.floor(p.z), f = (v, c) => Math.min(1 - s, Math.floor((v - c) / s) * s);
  const fx = f(p.x, cx), fy = f(p.y, cy), fz = f(p.z, cz);
  return { hp, cx, cy, cz, b: [fx, fy, fz, fx + s, fy + s, fz + s] };
}
function chisel(h, add) {
  const w = game.w, s = carveSize(heldItem()), c = carveCell(h, add, s), { hp, cx, cy, cz, b } = c;
  if (!canEdit(cx, cy, cz, add)) return toast('This place is protected by the map rules');
  const tid = w.get(cx, cy, cz), at = (m, x, y, z) => m ? octGet(m, clamp(x, 0, .99999), clamp(y, 0, .99999), clamp(z, 0, .99999)) : 0;
  if (add) {
    let mat = h.id; if (h.id === B.micro) { const k = Math.min(1e-4, s * .3); mat = at(w.getMicro(h.x, h.y, h.z), hp.x - h.n[0] * k - h.x, hp.y - h.n[1] * k - h.y, hp.z - h.n[2] * k - h.z); }
    if (!mat || !BLOCKS[mat].opaque || BLOCKS[mat].shape !== 'cube') return;
    if (!(tid === B.air || tid === B.micro || isLiquid(tid))) return;
    if (!w.setMicroBox(cx, cy, cz, b, mat)) return; sfx('place'); burst(hp.x, hp.y, hp.z, tileAvg[BLOCKS[mat].faces[2]], 3, 1, Math.max(.02, s * .25), .5);
  } else {
    const bd = BLOCKS[tid];
    if (tid !== B.micro && !(bd.shape === 'cube' && bd.opaque && isFinite(bd.hard) && ![B.chest, B.workbench, B.kiln].includes(tid))) return toast('That block cannot be carved');
    const reg = tid === B.micro ? octRegion(w.getMicro(cx, cy, cz) || 0, b[0], b[1], b[2], s) : tid; if (!octFill(reg)) return; // nothing left to carve there
    let mat = 0; octEach(reg, id => { if (id && !mat) mat = id; });
    if (!w.setMicroBox(cx, cy, cz, b, 0)) return; sfx('dig', 'pick'); if (mat) burst(hp.x, hp.y, hp.z, tileAvg[BLOCKS[mat].faces[2]], s < .02 ? 2 : 4, 1.5, Math.max(.015, Math.min(.05, s * .4)), .6);
  }
  wearTool();
}
function brush(h, kind) {
  const w = game.w, r = P.brush, c = kind === 'raise' ? [h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]] : [h.x, h.y, h.z], mat = P.brushMat || B.dirt;
  const cells = []; for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) if (x * x + y * y + z * z <= r * r + .5) cells.push([c[0] + x, c[1] + y, c[2] + z]);
  const solid = (x, y, z) => { const id = w.get(x, y, z); return isOpq(id); };
  if (kind === 'raise') for (const [x, y, z] of cells) { if (w.get(x, y, z) === B.air || isLiquid(w.get(x, y, z))) w.set(x, y, z, mat); }
  if (kind === 'dig') for (const [x, y, z] of cells) { const id = w.get(x, y, z); if (id !== B.bedrock && id !== B.air) w.set(x, y, z, B.air); }
  if (kind === 'paint') for (const [x, y, z] of cells) { if (isOpq(w.get(x, y, z))) w.set(x, y, z, mat); }
  if (kind === 'moss') for (const [x, y, z] of cells) { const id = w.get(x, y, z); if (id === B.stone_bricks || id === B.cracked_bricks) w.set(x, y, z, B.mossy_bricks); else if ([B.stone, B.cobble, B.brick, B.cracked_stone, B.lichen_stone].includes(id)) w.set(x, y, z, B.moss_stone); else if (id === B.dirt) w.set(x, y, z, B.grass); }
  if (kind === 'smooth') { const ch = []; for (const [x, y, z] of cells) { let n = 0, tally = {}; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) { const id = w.get(x + a, y + b, z + e); if (isOpq(id)) { n++; tally[id] = (tally[id] || 0) + 1; } } const s = solid(x, y, z); if (s && n < 10) ch.push([x, y, z, B.air]); else if (!s && n > 17) { const best = +Object.entries(tally).sort((p, q) => q[1] - p[1])[0][0]; ch.push([x, y, z, best]); } } for (const [x, y, z, id] of ch) if (w.get(x, y, z) !== B.bedrock) w.set(x, y, z, id); }
  if (kind === 'flatten') { for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) { if (x * x + z * z > r * r + .5) continue; for (let y = 1; y <= r + 6; y++) { const id = w.get(c[0] + x, c[1] + y, c[2] + z); if (id !== B.air && !isLiquid(id)) w.set(c[0] + x, c[1] + y, c[2] + z, B.air); } for (let y = -2; y <= 0; y++) if (!isOpq(w.get(c[0] + x, c[1] + y, c[2] + z))) w.set(c[0] + x, c[1] + y, c[2] + z, y === 0 ? (isOpq(h.id) ? h.id : mat) : B.dirt); } }
  sfx(kind === 'dig' ? 'break' : 'place', 'shovel');
}
function useAction() {
  const w = game.w, h = ix.target, it = heldItem(), cr = R();
  if (P.spectator) return;
  if (h) {
    const id = h.id;
    if (id === B.chest) return openInv({ chest: pk(h.x, h.y, h.z) });
    if (isDoor(id)) { const tog = { [B.door_cx]: B.door_ox, [B.door_cz]: B.door_oz, [B.door_ox]: B.door_cx, [B.door_oz]: B.door_cz }[id]; w.set(h.x, h.y, h.z, tog); for (const dy of [-1, 1]) if (isDoor(w.get(h.x, h.y + dy, h.z))) w.set(h.x, h.y + dy, h.z, tog); sfx('place'); return; }
    if (id === B.workbench) return openInv({ station: 'bench' });
    if (id === B.kiln) return openInv({ station: 'kiln' });
    if (id === B.campfire && !(it && it.block !== undefined)) return openInv({ station: 'fire' });
    if (id === B.berry_bush) { w.set(h.x, h.y, h.z, B.bush_empty); w.regrow.set(pk(h.x, h.y, h.z), 150); spawnDrop(h.x + .5, h.y + .7, h.z + .5, I.berries, 2, 0, true); sfx('pick'); return; }
    if (id === B.brazier) { if (it && (it.key === 'torch' || it.key === 'lantern')) { w.set(h.x, h.y, h.z, B.brazier_lit); useHeld(); sfx('fire'); objEvent('brazier', 1); } else toast('A cold brazier. Light it with a torch'); return; }
    if (it && it.key === 'moss_clump' && [B.stone, B.cobble, B.brick, B.cracked_stone, B.lichen_stone, B.stone_bricks, B.cracked_bricks].includes(id)) { if (!canEdit(h.x, h.y, h.z, true)) return; w.set(h.x, h.y, h.z, id === B.stone_bricks || id === B.cracked_bricks ? B.mossy_bricks : B.moss_stone); useHeld(); sfx('place', 'shovel'); return; }
  }
  if (it && it.food) { if (P.hunger < 20 || P.hp < 20) { P.hunger = Math.min(20, P.hunger + it.food.hunger); P.hp = Math.min(20, P.hp + it.food.heal); useHeld(); sfx('eat'); toast('Ate ' + it.name.toLowerCase()); } return; }
  if (it && it.use === 'heal') { if (P.hp < 20) { P.hp = Math.min(20, P.hp + it.heal); useHeld(); sfx('eat'); toast('Wounds bound'); } return; }
  if (!h) return;
  if (it && it.tool && it.tool.type === 'chisel') return chisel(h, true);
  if (it && it.brush && game.mode === 'creative') return;
  if (place(h)) vm.userData.swing = 1;
}
function interact(dt) {
  const w = game.w, cr = R();
  camera.getWorldPosition(eye); lookDir(dir);
  const it = heldItem(); const reach = P.spectator ? 0 : cr.unlimited ? 7 : (it && it.reach) || 4.6;
  const h = raycast(eye, dir, reach); ix.target = h;
  ix.ent = pickMob(eye, dir, h ? h.t : reach);
  ix.cd -= dt; ix.useCd -= dt;
  // selection outline
  if (h && !ix.ent) {
    let b = [0, 0, 0, 1, 1, 1]; const bx = w.boxes(h.x, h.y, h.z, true);
    if (it && it.tool && it.tool.type === 'chisel') { const c = carveCell(h, false, carveSize(it)); b = [c.b[0] + c.cx - h.x, c.b[1] + c.cy - h.y, c.b[2] + c.cz - h.z, c.b[3] + c.cx - h.x, c.b[4] + c.cy - h.y, c.b[5] + c.cz - h.z]; }
    else if (it && it.brush) { const r = P.brush * 2 + 1; b = [.5 - r / 2, .5 - r / 2, .5 - r / 2, .5 + r / 2, .5 + r / 2, .5 + r / 2]; }
    else if (bx && bx.length && h.sub === undefined) { b = [1, 1, 1, 0, 0, 0]; for (const q of bx) { for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], q[i]); b[i + 3] = Math.max(b[i + 3], q[i + 3]); } } }
    selBox.visible = true; selBox.position.set(h.x + (b[0] + b[3]) / 2, h.y + (b[1] + b[4]) / 2, h.z + (b[2] + b[5]) / 2); const pad = Math.min(.005, (b[3] - b[0]) * .15); selBox.scale.set(b[3] - b[0] + pad, b[4] - b[1] + pad, b[5] - b[2] + pad);
  } else selBox.visible = false;
  const mine = (mouse.l || touch.mine) && game.state === 'play' && !P.spectator;
  let showProg = 0;
  if (mine) {
    if (ix.ent) { if (ix.cd <= 0) { attackMob(ix.ent); ix.cd = .5; vm.userData.swing = 1; } ix.prog = 0; }
    else if (h && it && it.brush) { if (ix.cd <= 0 && game.mode === 'creative') { brush(h, it.brush); ix.cd = .16; vm.userData.swing = 1; } }
    else if (h && it && it.tool && it.tool.type === 'chisel') { if (ix.cd <= 0) { chisel(h, false); ix.cd = .16; vm.userData.swing = 1; } }
    else if (h) {
      const key = h.x + ',' + h.y + ',' + h.z;
      if (key !== ix.key) { ix.key = key; ix.prog = 0; }
      const bt = breakTime(h.id);
      if (bt === Infinity) { showProg = 0; if (ix.cd <= 0) { toast('Too hard to break'); ix.cd = 1.2; } }
      else if (cr.instantBreak) { if (ix.cd <= 0) { breakBlock(h, true); ix.cd = .2; vm.userData.swing = 1; } }
      else {
        ix.prog += dt / bt.t; showProg = ix.prog; if (vm.userData.swing <= 0) vm.userData.swing = 1;
        if (Math.random() < dt * 6) sfx('dig', BLOCKS[h.id].tool);
        if (cr.hunger) P.hunger = Math.max(0, P.hunger - dt * .004);
        if (ix.prog >= 1) { breakBlock(h, bt.ok); ix.prog = 0; ix.key = ''; if (!bt.ok && BLOCKS[h.id].tier) toast('You need a better pick for ' + BLOCKS[h.id].name.toLowerCase()); }
      }
    }
  } else { ix.prog = 0; ix.key = ''; }
  crackMesh.visible = showProg > 0 && h;
  if (crackMesh.visible) { crackMesh.position.set(h.x + .5, h.y + .5, h.z + .5); crackMesh.material.map = crackTex[Math.min(3, Math.floor(showProg * 4))]; }
  $('prog').firstChild.style.width = (showProg * 100) + '%';
  if (mouse.rPress && game.state === 'play') { mouse.rPress = false; if (ix.useCd <= 0) { useAction(); ix.useCd = .18; } }
  mouse.lPress = false;
  // hint
  let hint = '';
  if (h && !ix.ent) { const id = h.id; if (id === B.chest) hint = 'Use: open chest'; else if (id === B.workbench) hint = 'Use: workbench'; else if (id === B.kiln) hint = 'Use: kiln'; else if (id === B.campfire) hint = 'Use: cook at campfire'; else if (isDoor(id)) hint = 'Use: door'; else if (id === B.berry_bush) hint = 'Use: pick berries'; else if (id === B.brazier) hint = 'Use with a torch: light brazier'; }
  if (ix.ent) hint = MOBDEF[ix.ent.type].name;
  $('hint').textContent = hint;
}

// ---------- input ----------
let locked = false;
function setupInput() {
  const cv = $('gl');
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    keys[e.code] = true;
    if (game.state === 'play') {
      if (/^Digit[1-9]$/.test(e.code)) { P.sel = +e.code[5] - 1; invDirty(); }
      if (e.code === 'KeyE' || e.code === 'Tab') { e.preventDefault(); openInv({}); }
      if (e.code === 'KeyF' && R().fly) { P.fly = !P.fly; toast(P.fly ? 'Flying' : 'Walking'); }
      if (e.code === 'KeyR') { P.rot = (P.rot + 1) % 3; toast('Log direction: ' + ['up', 'east-west', 'north-south'][P.rot]); }
      if (e.code === 'KeyB') { P.shape = (P.shape + 1) % SHAPES.length; toast('Build shape: ' + SHAPES[P.shape]); }
      if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && heldItem() && heldItem().precise) { cycleCarve(e.code === 'BracketLeft' ? -1 : 1); return; }
      if (e.code === 'BracketLeft') { P.brush = Math.max(1, P.brush - 1); toast('Brush size ' + P.brush); }
      if (e.code === 'BracketRight') { P.brush = Math.min(6, P.brush + 1); toast('Brush size ' + P.brush); }
      if (e.code === 'F3') { e.preventDefault(); $('dbg').classList.toggle('hide'); }
      if (e.code === 'Escape' && !locked) pauseGame();
    } else if (game.state === 'ui' && (e.code === 'KeyE' || e.code === 'Tab' || e.code === 'Escape')) { e.preventDefault(); closeInv(); }
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; });
  cv.addEventListener('mousedown', e => {
    if (game.state !== 'play') return; audioInit();
    if (!locked && !MOBILE && !game.noLock) { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { game.noLock = true; }); } catch (er) { game.noLock = true; } }
    if (e.button === 0) { mouse.l = true; mouse.lPress = true; } if (e.button === 2) { mouse.r = true; mouse.rPress = true; }
  });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === cv; if (was && !locked && game.state === 'play') pauseGame(); });
  addEventListener('mousemove', e => { if (game.state !== 'play') return; if (locked || game.noLock) { P.yaw -= e.movementX * .0024 * settings.sens; P.pitch = clamp(P.pitch - e.movementY * .0024 * settings.sens, -1.55, 1.55); } });
  addEventListener('wheel', e => { if (game.state !== 'play') return; P.sel = (P.sel + (e.deltaY > 0 ? 1 : 8)) % 9; invDirty(); }, { passive: true });
  if (MOBILE) setupTouch();
}
function setupTouch() {
  $('touch').classList.remove('hide'); document.body.classList.add('touch');
  const joy = $('joy'), knob = joy.firstChild; let jid = null, jc = null, lid = null, lx = 0, ly = 0;
  joy.addEventListener('touchstart', e => { e.preventDefault(); audioInit(); const t = e.changedTouches[0]; jid = t.identifier; const r = joy.getBoundingClientRect(); jc = [r.left + r.width / 2, r.top + r.height / 2]; }, { passive: false });
  const jmove = t => { let dx = t.clientX - jc[0], dy = t.clientY - jc[1]; const d = Math.hypot(dx, dy), m = 46; if (d > m) { dx *= m / d; dy *= m / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; touch.mx = dx / m; touch.mz = -dy / m; };
  addEventListener('touchmove', e => { for (const t of e.changedTouches) { if (t.identifier === jid) jmove(t); if (t.identifier === lid && game.state === 'play') { P.yaw -= (t.clientX - lx) * .0058 * settings.sens; P.pitch = clamp(P.pitch - (t.clientY - ly) * settings.sens * .0058, -1.55, 1.55); lx = t.clientX; ly = t.clientY; } } }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { if (t.identifier === jid) { jid = null; touch.mx = touch.mz = 0; knob.style.transform = ''; } if (t.identifier === lid) lid = null; } };
  addEventListener('touchend', end); addEventListener('touchcancel', end);
  $('gl').addEventListener('touchstart', e => { e.preventDefault(); audioInit(); const t = e.changedTouches[0]; if (lid === null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } }, { passive: false });
  const hold = (id, k) => { const el = $(id); el.addEventListener('touchstart', e => { e.preventDefault(); audioInit(); touch[k] = true; el.classList.add('on'); }, { passive: false }); el.addEventListener('touchend', e => { e.preventDefault(); touch[k] = false; el.classList.remove('on'); }); };
  const tap = (id, fn) => $(id).addEventListener('touchstart', e => { e.preventDefault(); audioInit(); fn(); }, { passive: false });
  hold('tMine', 'mine'); hold('tJump', 'jump'); hold('tDown', 'down');
  tap('tUse', () => { mouse.rPress = true; });
  tap('tSprint', () => { touch.sprint = !touch.sprint; $('tSprint').classList.toggle('on', touch.sprint); });
  tap('tInv', () => game.state === 'play' ? openInv({}) : closeInv());
  tap('tFly', () => { if (R().fly) { P.fly = !P.fly; toast(P.fly ? 'Flying' : 'Walking'); } });
  tap('tPause', () => pauseGame());
  tap('tShape', () => { P.shape = (P.shape + 1) % SHAPES.length; toast('Build shape: ' + SHAPES[P.shape]); });
}

// ---------- HUD + inventory UI ----------
function slotHTML(s) {
  if (!s) return '';
  const it = ITEMS[s.id]; let h = `<img src="${itemIcon(s.id)}" alt="">`;
  if (s.n > 1) h += `<span class="c">${s.n}</span>`;
  const md = it.tool ? it.tool.dur : it.armor ? 120 : 0; if (md && s.dur < md) h += `<span class="d"><i style="width:${Math.max(4, s.dur / md * 100)}%;background:${s.dur / md < .25 ? '#e8642c' : '#7ee05a'}"></i></span>`;
  return h;
}
function renderHotbar() {
  const hb = $('hotbar'); if (!hb.children.length) for (let i = 0; i < 9; i++) { const d = document.createElement('div'); d.className = 'slot'; d.dataset.i = i; const pick = () => { if (P.sel === i && heldItem() && heldItem().precise) cycleCarve(1); P.sel = i; invDirty(); }; d.addEventListener('click', pick); d.addEventListener('touchstart', e => { e.preventDefault(); pick(); }, { passive: false }); hb.appendChild(d); }
  for (let i = 0; i < 9; i++) { const d = hb.children[i]; d.innerHTML = slotHTML(P.inv[i]); d.classList.toggle('sel', i === P.sel); d.title = P.inv[i] ? ITEMS[P.inv[i].id].name : ''; }
  const it = heldItem(); setViewModel(it ? it.id : -1);
}
let invCtx = {}, station = 'hand';
function nearStations() {
  const w = game.w, s = new Set(['hand']); const px = Math.floor(P.pos.x), py = Math.floor(P.pos.y), pz = Math.floor(P.pos.z);
  for (let x = -4; x <= 4; x++) for (let y = -3; y <= 4; y++) for (let z = -4; z <= 4; z++) { const id = w.get(px + x, py + y, pz + z); if (id === B.workbench) s.add('bench'); if (id === B.kiln) s.add('kiln'); if (id === B.campfire) s.add('fire'); }
  return s;
}
function openInv(ctx) {
  invCtx = ctx; game.state = 'ui'; if (document.pointerLockElement) document.exitPointerLock();
  mouse.l = mouse.r = false; touch.mine = false;
  const st = nearStations(); invCtx.st = st; station = ctx.station && st.has(ctx.station) ? ctx.station : (ctx.station || 'hand'); if (!st.has(station)) station = 'hand';
  if (ctx.chest) { const w = game.w; if (!w.chests.has(ctx.chest)) { w.chests.set(ctx.chest, rollLoot(ctx.chest)); } }
  $('chestBox').classList.toggle('hide', !ctx.chest); $('catBox').classList.toggle('hide', !R().unlimited || !!ctx.chest);
  $('inv').classList.remove('hide'); renderInv(); if (R().unlimited) renderCat();
}
function closeInv() {
  if (P.cursor) { const left = addItem(P.cursor.id, P.cursor.n, P.cursor.dur); P.cursor = null; }
  $('inv').classList.add('hide'); $('cursor').classList.add('hide'); $('tip').classList.add('hide'); game.state = 'play'; invDirty();
}
function rollLoot(key) {
  const w = game.w; const out = Array(18).fill(null);
  if (game.map && game.map.loot && game.map.loot[key]) { game.map.loot[key].forEach((e, i) => out[i] = { id: I[e[0]], n: e[1] }); return out; }
  if (!w.genChests.has(key)) return out;
  const r = mulberry32(strSeed(key) ^ w.seed), table = [['flint', 2, 5], ['coal', 3, 9], ['torch', 4, 8], ['copper_ingot', 1, 4], ['iron_ingot', 1, 3], ['cooked_meat', 2, 5], ['bandage', 1, 3], ['blast_charge', 1, 2], ['bone', 2, 5], ['glass', 2, 6], ['hide', 1, 3]];
  const n = 3 + Math.floor(r() * 4); for (let k = 0; k < n; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  if (r() < .3) out[Math.floor(r() * 18)] = { id: I[['stone_spear', 'copper_pick', 'copper_sword', 'hide_armor'][Math.floor(r() * 4)]], n: 1, dur: 100 };
  return out;
}
function mkSlots(el, n, get, set, filter) {
  if (el.children.length !== n) { el.innerHTML = ''; for (let i = 0; i < n; i++) { const d = document.createElement('div'); d.className = 'slot'; d.dataset.i = i; el.appendChild(d); } el._get = get; el._set = set; }
  el._get = get; el._set = set; el._filter = filter;
  for (let i = 0; i < n; i++) { const d = el.children[i]; d.innerHTML = slotHTML(get(i)); d._i = i; }
}
function slotClick(el, i, right, shift) {
  const s = el._get(i); let c = P.cursor;
  if (shift && s) { // quick move
    const chest = invCtx.chest ? game.w.chests.get(invCtx.chest) : null;
    if (el.id === 'chestGrid') { const left = addItem(s.id, s.n, s.dur); if (left) s.n = left; else el._set(i, null); }
    else if (chest) { let n = s.n; for (let k = 0; k < chest.length && n; k++) { if (!chest[k]) { chest[k] = Object.assign({}, s, { n }); n = 0; } else if (chest[k].id === s.id && chest[k].n < maxStack(s.id)) { const m = Math.min(n, maxStack(s.id) - chest[k].n); chest[k].n += m; n -= m; } } if (n) s.n = n; else el._set(i, null); }
    else { const from = el.id === 'barGrid' ? 'bar' : 'bag'; const idx = from === 'bar' ? i : i + 9; const range = from === 'bar' ? [9, 36] : [0, 9]; for (let k = range[0]; k < range[1]; k++) if (!P.inv[k]) { P.inv[k] = s; P.inv[idx] = null; break; } }
    renderInv(); return;
  }
  if (el._filter && c && !el._filter(c)) return;
  if (!c && s) { if (right && s.n > 1) { const h = Math.ceil(s.n / 2); P.cursor = Object.assign({}, s, { n: h }); s.n -= h; } else { P.cursor = s; el._set(i, null); } }
  else if (c && !s) { if (right) { el._set(i, Object.assign({}, c, { n: 1 })); c.n--; if (!c.n) P.cursor = null; } else { el._set(i, c); P.cursor = null; } }
  else if (c && s) { if (c.id === s.id && maxStack(s.id) > 1) { const m = Math.min(right ? 1 : c.n, maxStack(s.id) - s.n); s.n += m; c.n -= m; if (!c.n) P.cursor = null; } else { el._set(i, c); P.cursor = s; } }
  if (P.cursor) P.known.add(P.cursor.id);
  renderInv();
}
function renderInv() {
  mkSlots($('barGrid'), 9, i => P.inv[i], (i, v) => P.inv[i] = v);
  mkSlots($('bagGrid'), 27, i => P.inv[i + 9], (i, v) => P.inv[i + 9] = v);
  $('armorSlot').innerHTML = slotHTML(P.armor); $('armorTxt').textContent = P.armor ? ITEMS[P.armor.id].name + ' (blocks ' + Math.round(ITEMS[P.armor.id].armor * 100) + '% of creature damage)' : 'Armor slot: drop hide, copper or iron armor here';
  if (invCtx.chest) { const ch = game.w.chests.get(invCtx.chest); mkSlots($('chestGrid'), 18, i => ch[i], (i, v) => ch[i] = v); }
  // cursor
  const cu = $('cursor'); if (P.cursor) { cu.classList.remove('hide'); cu.innerHTML = slotHTML(P.cursor); } else cu.classList.add('hide');
  renderCraft(); invDirty();
}
function renderCraft() {
  const st = invCtx.st || new Set(['hand']);
  $('stabs').innerHTML = Object.entries(STATIONS).map(([k, n]) => `<button data-s="${k}" class="${k === station ? 'on' : ''}" ${st.has(k) ? '' : 'disabled title="Stand near a ' + n.toLowerCase() + '"'}>${n}</button>`).join('');
  const list = RECIPES.filter(r => r.st === station);
  $('recipes').innerHTML = list.map((r, i) => {
    const known = R().unlimited || r.ins.some(([id]) => P.known.has(id)) || P.known.has(r.out);
    const ok = r.ins.every(([id, n]) => countItem(id) >= n);
    const nm = ITEMS[r.out].name + (r.n > 1 ? ' x' + r.n : '');
    if (!known) return `<div class="rec no lock"><img src="${itemIcon(r.out)}" style="filter:brightness(0)" alt=""><div class="nm">Undiscovered recipe<small>Find one of its materials first</small></div></div>`;
    return `<div class="rec ${ok ? 'ok' : 'no'}" data-r="${RECIPES.indexOf(r)}"><img src="${itemIcon(r.out)}" alt=""><div class="nm">${nm}<small>${r.ins.map(([id, n]) => `${n} ${ITEMS[id].name.toLowerCase()} (${countItem(id)})`).join(', ')}</small></div>${ok ? '<span class="note">Craft</span>' : ''}</div>`;
  }).join('') || '<p class="note">Nothing to make here yet.</p>';
}
function craft(ri, times) {
  const r = RECIPES[ri]; let made = 0;
  for (let k = 0; k < times; k++) { if (!r.ins.every(([id, n]) => countItem(id) >= n)) break; for (const [id, n] of r.ins) removeItem(id, n); const left = addItem(r.out, r.n); made++; if (left) { toast('Bag full'); break; } objEvent('craft', r.out); }
  if (made) { sfx('craft'); toast('Made ' + ITEMS[r.out].name + (r.n * made > 1 ? ' x' + r.n * made : '')); }
  renderInv();
}
function renderCat() {
  const q = ($('catQ').value || '').toLowerCase();
  $('catGrid').innerHTML = ITEMS.filter(it => !it.hidden && it.name.toLowerCase().includes(q)).map(it => `<div class="slot" data-c="${it.id}" title="${it.name}"><img src="${itemIcon(it.id)}" alt=""></div>`).join('');
}
function setupInvUI() {
  const grids = ['barGrid', 'bagGrid', 'chestGrid'];
  for (const g of grids) {
    const el = $(g);
    el.addEventListener('mousedown', e => { const d = e.target.closest('.slot'); if (!d) return; e.preventDefault(); slotClick(el, d._i, e.button === 2, e.shiftKey); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('touchstart', e => { const d = e.target.closest('.slot'); if (!d) return; e.preventDefault(); slotClick(el, d._i, false, false); }, { passive: false });
    el.addEventListener('mousemove', e => { const d = e.target.closest('.slot'); const tip = $('tip'); if (d && el._get(d._i)) { const s = el._get(d._i); tip.textContent = ITEMS[s.id].name + (ITEMS[s.id].food ? ' (food)' : ''); tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 10 + 'px'; tip.classList.remove('hide'); } else tip.classList.add('hide'); });
    el.addEventListener('mouseleave', () => $('tip').classList.add('hide'));
  }
  const arm = $('armorSlot'); const armClick = () => { const c = P.cursor; if (c && !ITEMS[c.id].armor) return toast('Only armor fits here'); const old = P.armor; P.armor = c || null; P.cursor = old || null; renderInv(); };
  arm.addEventListener('mousedown', e => { e.preventDefault(); armClick(); }); arm.addEventListener('touchstart', e => { e.preventDefault(); armClick(); }, { passive: false });
  $('stabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) { station = b.dataset.s; renderCraft(); } });
  $('recipes').addEventListener('click', e => { const d = e.target.closest('.rec.ok'); if (d) craft(+d.dataset.r, e.shiftKey ? 5 : 1); });
  $('catQ').addEventListener('input', renderCat);
  $('catGrid').addEventListener('click', e => { const d = e.target.closest('[data-c]'); if (!d) return; const id = +d.dataset.c; const it = ITEMS[id]; P.cursor = { id, n: it.stack, dur: it.tool ? it.tool.dur : it.armor ? 120 : undefined }; P.known.add(id); if (it.block !== undefined && BLOCKS[it.block].opaque) P.brushMat = it.block; renderInv(); });
  addEventListener('mousemove', e => { const c = $('cursor'); c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (!t) return; const c = $('cursor'); c.style.left = t.clientX + 'px'; c.style.top = (t.clientY - 30) + 'px'; }, { passive: true });
  $('bInvClose').addEventListener('click', closeInv);
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; const box = $('toasts'); box.appendChild(d); while (box.children.length > 4) box.firstChild.remove(); setTimeout(() => d.remove(), 2700); }
