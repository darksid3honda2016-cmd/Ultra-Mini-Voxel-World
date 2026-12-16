// ===== Player, physics, input, interaction, inventory, crafting =====
const game = { w: null, state: 'title', mode: 'survival', rules: {}, R: MOBILE ? 2 : 3, time: .03, day: 1, rain: 0, rainT: 120, rainOn: false, dayLen: 600, meta: null, map: null, objIdx: 0, objState: {}, stats: { kills: 0 } };
const PW = .3, PH = 1.8, EYE = 1.62;
const P = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, onGround: false, inWater: false, headWater: false, fly: false, hp: 20, hunger: 20, stamina: 100, water: 20, temp: 37, thirstT: 0, tempT: 0, inv: Array(36).fill(null), armor: null, sel: 0, cursor: null, known: new Set(), spawn: null, peakY: 0, rot: 0, shape: 0, brush: 2, brushMat: B.dirt, regenT: 0, starveT: 0, hurtT: 0, cold: 0, stepD: 0, dead: false, spectator: false };
const SHAPES = ['Single', 'Floor 3x3', 'Wall 3x3', 'Pillar'];
const keys = {}, mouse = { l: false, r: false, lPress: false, rPress: false, mPress: false };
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
// Leaves count as climbable only while they are part of a tree the world grew (a leaf block a player placed is stored as an edit)
let LEAFK = [];
function treeLeaf(w, x, y, z) {
  if (LEAFK.length !== BLOCKS.length) LEAFK = BLOCKS.map(b => /leaves|needles/.test(b.key || ''));
  if (!LEAFK[w.get(x, y, z)]) return false;
  const cx = Math.floor(x / CS), cz = Math.floor(z / CS), e = w.edits.get(ck(cx, cz));
  return !e || !e.has(cidx(x - cx * CS, y, z - cz * CS));
}
function leafAt(w, dx, dz) { const r = PW + .14, x = Math.floor(P.pos.x + dx * r), z = Math.floor(P.pos.z + dz * r); return treeLeaf(w, x, Math.floor(P.pos.y + .3), z) || treeLeaf(w, x, Math.floor(P.pos.y + 1.2), z); }
function leafNear(w) { return leafAt(w, 1, 0) || leafAt(w, -1, 0) || leafAt(w, 0, 1) || leafAt(w, 0, -1); }
function updatePlayer(dt) {
  const w = game.w, cr = R();
  const bx = Math.floor(P.pos.x), bz = Math.floor(P.pos.z);
  if (!w.loaded(bx, bz)) return;
  const feet = w.get(bx, Math.floor(P.pos.y + .1), bz), head = w.get(bx, Math.floor(P.pos.y + EYE), bz);
  const wasWater = P.inWater; P.inWater = isLiquid(feet) || isLiquid(w.get(bx, Math.floor(P.pos.y + .9), bz)); P.headWater = isLiquid(head);
  if (P.inWater && !wasWater && P.vel.y < -4) sfx('splash');
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.mx + PAD.mx, mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + touch.mz + PAD.mz;
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  fwd.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)); rgt.set(Math.cos(P.yaw), 0, -Math.sin(P.yaw));
  const jump = keys.Space || touch.jump || PAD.jump, down = keys.KeyC || keys.ShiftLeft && P.fly || touch.down || PAD.down && P.fly;
  if (jump && !jumpWas) { const now = performance.now(); if (cr.fly && now - lastJump < 300) { P.fly = !P.fly; toast(P.fly ? 'Flying' : 'Walking'); } lastJump = now; }
  jumpWas = jump;
  const wantSprint = (keys.ShiftLeft || keys.ShiftRight || touch.sprint || PAD.sprint) && mz > 0 && !P.fly;
  const sprint = wantSprint && (P.stamina > 4 || !cr.hunger);
  const sneak = (keys.KeyC || PAD.down) && !P.fly;
  let speed = P.fly ? (keys.ShiftLeft || touch.sprint ? 22 : 11) : sprint ? 6.4 : sneak ? 1.9 : 4.4;
  if (P.inWater && !P.fly) speed *= .55;
  if (!P.fly && !P.spectator) { const wt = gearStats().weight; if (wt > 12) speed *= 1 - Math.min(.12, (wt - 12) * .006); }
  if (P.spectator) speed = 12;
  const tx = (fwd.x * mz + rgt.x * mx) * speed, tz = (fwd.z * mz + rgt.z * mx) * speed;
  const acc = P.fly || P.onGround ? 14 : P.inWater ? 5 : 3.2, k = Math.min(1, acc * dt);
  P.vel.x += (tx - P.vel.x) * k; P.vel.z += (tz - P.vel.z) * k;
  if (P.fly || P.spectator) { const ty = (jump ? 1 : 0) - (down ? 1 : 0); P.vel.y += (ty * speed * .8 - P.vel.y) * Math.min(1, 10 * dt); }
  else if (P.inWater) { P.vel.y -= 7 * dt; P.vel.y *= Math.pow(.2, dt); if (jump) P.vel.y = Math.min(P.vel.y + 22 * dt, 3.6); }
  else { P.vel.y -= 27 * dt; if (P.vel.y < -55) P.vel.y = -55; if (jump && P.onGround) { P.vel.y = 8.4; if (cr.hunger) { P.stamina = Math.max(0, P.stamina - 4); P.hunger = Math.max(0, P.hunger - .03); } } }
  if (!P.fly && !P.spectator && !P.inWater && !RIDE.e) { // leaves still on a tree climb like a ladder: walk into them or hold jump
    const sp = Math.hypot(tx, tz), into = sp > .5 && leafAt(w, tx / sp, tz / sp), near = into || jump && leafNear(w);
    if (into || jump && near) { P.vel.y = sneak ? 0 : 3.4; P.peakY = P.pos.y; }
    else if (!P.onGround && P.vel.y < 0 && leafNear(w)) { P.vel.y = sneak ? 0 : Math.max(P.vel.y, -2.4); P.peakY = P.pos.y; }
  }
  const prevY = P.pos.y, wasGround = P.onGround;
  moveBody(P.body, dt, P.spectator); P.onGround = P.body.onGround;
  if (P.fly && P.onGround && !jump && cr.fly && down) P.fly = false;
  // fall damage
  if (!P.onGround && !P.inWater && !P.fly) P.peakY = Math.max(P.peakY, P.pos.y); else { if (P.onGround && !wasGround && cr.damage) { const fall = P.peakY - P.pos.y; if (fall > 3.8) damage(Math.max(1, Math.floor(fall - 3)), 'fall'); } P.peakY = P.pos.y; }
  depthCheck();
  if (P.pos.y < -20) { P.pos.y = WH + 5; P.vel.set(0, 0, 0); if (cr.damage) damage(99, 'void'); }
  // stats
  const moving = Math.hypot(P.vel.x, P.vel.z) > .5;
  if (moving && P.onGround) { P.stepD += Math.hypot(P.vel.x, P.vel.z) * dt; if (P.stepD > 2.2) { P.stepD = 0; const g = BLOCKS[w.get(bx, Math.floor(P.pos.y - .1), bz)]; sfx('step', g.tool, g); } }
  if (cr.hunger) {
    const gs = gearStats();
    if (sprint && moving) P.stamina = Math.max(0, P.stamina - 17 * dt * (1 + gs.weight / 50)); else P.stamina = Math.min(100, P.stamina + (P.hunger > 3 && P.water > 3 ? 16 : 5) * dt * (P.cold > .5 ? .6 : 1) * (P.temp > 38.5 ? .4 : 1) * (1 + gs.stam / 100));
    const drain = (1 / 90) * (sprint && moving ? 2.4 : 1) * (P.cold > .5 ? 1.8 : 1) * (game.mode === 'hardcore' ? 1.3 : 1);
    P.hunger = Math.max(0, P.hunger - drain * dt);
    if (P.hunger <= 0) { P.starveT += dt; if (P.starveT > 8) { P.starveT = 0; damage(1, 'starve'); } }
    const thirst = (1 / 75) * (sprint && moving ? 2 : 1) * (P.temp > 37.6 ? 2.2 : 1) * (BODY.air > 30 ? 1.4 : 1) * (1 - gs.cool / 100) * (game.mode === 'hardcore' ? 1.3 : 1);
    P.water = Math.max(0, P.water - thirst * dt);
    if (P.water <= 0) { P.thirstT += dt; if (P.thirstT > 8) { P.thirstT = 0; damage(1, 'thirst'); } }
    if (P.hunger >= 8 && P.water >= 6 && P.hp < 20 && performance.now() - (P.hurtAt || 0) > 5000) { P.regenT += dt; if (P.regenT > 3.5) { P.regenT = 0; P.hp = Math.min(20, P.hp + 1); P.hunger = Math.max(0, P.hunger - .4); } }
  } else { P.stamina = 100; P.hunger = 20; P.water = 20; }
  // body temperature: the air around you (biome, height, season, time of day, weather) against shelter, fire, clothes and water
  if (cr.hunger && !P.spectator) bodyTick(dt, bx, bz);
  else { P.cold = 0; P.temp = 37; BODY.air = airTemp(P.pos.x, P.pos.y, P.pos.z); }
  P.hurtT = Math.max(0, P.hurtT - dt);
  for (const k in P.fx) { P.fx[k] -= dt; if (P.fx[k] <= 0) { delete P.fx[k]; toast({ stam: 'The stamina tonic wore off', warm: 'The warming draught wore off', night: 'Your night sight fades', cool: 'The cooling tonic wore off' }[k] || ''); } }
  if (P.fx.stam > 0) P.stamina = 100;
  return moving;
}
// ---------- body heat and water ----------
const BIO_T = { plains: 13, forest: 11, taiga: 1, tundra: -9, mountain: 5, beach: 17, desert: 20, xmas: -6 }, BIO_SWING = { desert: 11, beach: 5, tundra: 5 };
const BODY = { air: 18, felt: 18, state: 0, fire: 0, fireT: 0, roof: false, walls: 0, shT: 0 };
const BASE_BLOCKS = new Set(['foundation']);
function nearBase(x, z, r = 12) { // a stone foundation within r blocks claims the ground: no hostile creatures spawn there
  const w = game.w, cx = Math.floor(x / CS), cz = Math.floor(z / CS), fid = B.foundation;
  for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) { const e = w.edits.get(ck(a, b)); if (!e) continue;
    for (const [i, id] of e) if (id === fid) { const lx = i % CS, lz = ((i / CS) | 0) % CS; if (Math.abs(a * CS + lx - x) <= r && Math.abs(b * CS + lz - z) <= r) return true; } }
  return false;
}
function shelterCheck(x, y, z) { // roof overhead and walls around: 8 directions at feet and head height
  const w = game.w, solid = id => id && !isLiquid(id) && BLOCKS[id].solid && BLOCKS[id].shape !== 'cross';
  let roof = false; for (let k = 2; k <= 12 && !roof; k++) if (solid(w.get(x, y + k, z))) roof = true;
  let closed = 0;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const h of [0, 1]) for (let k = 1; k <= 8; k++) { const id = w.get(x + dx * k, y + h, z + dz * k); if (solid(id) || isDoor(id)) { closed++; break; } }
  BODY.roof = roof; BODY.walls = closed / 16;
}
function airTemp(x, y, z) { // degrees C, like real places: deserts hot by day and cold at night, tundra below freezing, mountains colder with height
  const w = game.w; if (!w || !w.loaded(Math.floor(x), Math.floor(z))) return 18;
  const c = w.column(Math.floor(x), Math.floor(z)), ph = SZN.phase || 0;
  return (BIO_T[c.bio] ?? 13) + c.temp * 5 + ((s) => s > 0 ? 7.2 * s : 11 * s)(Math.sin((ph - .5) / 4 * Math.PI * 2)) + ((game.dayF ?? .5) - .5) * 2 * (BIO_SWING[c.bio] || 6) - Math.max(0, y - SEA - 10) * .3 - game.rain * 4;
}
function bodyTick(dt, bx, bz) {
  const w = game.w, air = BODY.air = airTemp(P.pos.x, P.pos.y, P.pos.z), sky = w.skyAt(bx, Math.floor(P.pos.y + 1), bz);
  BODY.shT -= 1; if (BODY.shT <= 0) { BODY.shT = 15; shelterCheck(bx, Math.floor(P.pos.y), bz); }
  const shut = BODY.roof ? .3 + .62 * BODY.walls : sky < .6 ? .3 : 0; // a roof and closed walls keep the weather out
  let felt = air + (20 - air) * shut;
  felt += w.blockLightAt(P.pos.x, P.pos.y + 1, P.pos.z) * 6; // torch light takes the edge off
  BODY.fireT -= 1; if (BODY.fireT <= 0) { BODY.fireT = 20; BODY.fire = 0; for (const l of w.lights.values()) { const d = Math.hypot(l.x - P.pos.x, l.y - P.pos.y - .9, l.z - P.pos.z); if (d >= 10) continue; const id = w.get(Math.floor(l.x), Math.floor(l.y), Math.floor(l.z)); if (id !== B.campfire && id !== B.brazier_lit && id !== B.kiln && id !== B.cooking_pot_lit) continue; const R2 = BODY.roof && BODY.walls > .7 ? 10 : 6; if (d < R2) BODY.fire = Math.max(BODY.fire, 60 * (1 - Math.max(0, d - 1.5) / (R2 - 1.5))); } } // a fire heats a closed room further
  if (BODY.fire > 0) felt = Math.max(felt, Math.min(26, felt + BODY.fire)); // a fire warms you to comfort but not past it
  const gs = gearStats();
  if (felt < 20) felt = Math.min(20, felt + gs.cold * 1.2); else if (felt > 27) felt = Math.max(27, felt - gs.heat * 1.2);
  if (P.fx.warm > 0) felt += 16;
  if (P.fx.cool > 0 && felt > 22) felt = Math.max(22, felt - 18);
  if (P.inWater) felt -= 7;
  BODY.felt = felt;
  const t0 = P.temp;
  if (felt < 11) P.temp -= (11 - felt) * .00048 * dt * (P.inWater ? 1.8 : 1);
  else if (felt > 28) P.temp += (felt - 28) * .00048 * dt * (sky < .6 ? .5 : 1);
  else P.temp += (37 - P.temp) * Math.min(1, dt * .03);
  P.temp = clamp(P.temp, 30, 43);
  P.cold = clamp((36.6 - P.temp) / 2, 0, 1);
  const st = P.temp < 35 ? -1 : P.temp > 38.5 ? 1 : 0;
  if (st !== BODY.state) { if (st < 0) toast('Hypothermia: get to a fire, shelter or warm clothes'); else if (st > 0) toast('Heat exhaustion: find shade and drink water'); else if (t0 < 36 || t0 > 38) toast('Your body temperature is back to normal'); BODY.state = st; }
  if (P.temp < 33 || P.temp > 40) { P.tempT += dt; if (P.tempT > 8) { P.tempT = 0; damage(1, P.temp < 33 ? 'cold' : 'heat'); } } else P.tempT = 0;
  if (st < 0) P.hunger = Math.max(0, P.hunger - dt / 60); // shivering burns food
}
function lookWater() { // water in front of you within reach, or the water you stand in
  const w = game.w, d = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation), p = camera.position;
  for (let s = 0; s <= 4.5; s += .25) { const x = Math.floor(p.x + d.x * s), y = Math.floor(p.y + d.y * s), z = Math.floor(p.z + d.z * s), id = w.get(x, y, z); if (id === B.water) return true; if (isOpq(id)) return false; }
  return false;
}
function drink(n, cool) { P.water = Math.min(20, P.water + n); if (cool) P.temp = Math.max(37, P.temp - cool); sfx('eat'); }
function damage(n, src, from) {
  const cr = R(); if (!cr.damage || P.dead || P.spectator) return;
  if (src === 'mob') { const nw = performance.now(); if (nw - (P.mobHitAt || 0) < 600) return; P.mobHitAt = nw; }
  let dmg = n; if (src === 'mob') { dmg = n * (1 - armorPct() / 100); if (game.mode === 'hardcore') dmg *= 1.5; const worn = P.armor.map((s, i) => s ? i : -1).filter(i => i >= 0); if (worn.length && Math.random() < .6) { const i = worn[Math.floor(Math.random() * worn.length)], s = P.armor[i]; s.dur = (s.dur || ITEMS[s.id].adur || 120) - 1; if (s.dur <= 0) { toast('Your ' + ITEMS[s.id].name.toLowerCase() + ' fell apart'); P.armor[i] = null; } } }
  if (dmg >= 1 && (src === 'mob' || src === 'fall' || src === 'blast')) { comicScreen(['OUCH!', 'OOF!', 'ARGH!', 'YOWCH!'][Math.floor(Math.random() * 4)], 'hurt'); comicScreen('-' + Math.round(dmg), 'dmg'); }
  P.hp = Math.max(0, P.hp - dmg); P.hurtT = .5; P.hurtAt = performance.now(); sfx('hurt'); $('hurt').style.boxShadow = 'inset 0 0 160px 40px rgba(200,30,20,.55)'; setTimeout(() => $('hurt').style.boxShadow = '', 220);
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
  let n = [0, 0, 0], t = 0; const grab = heldItem() && heldItem().key === 'bucket' && !isLiquid(w.get(x, y, z)); // an empty bucket aims at still lava or water
  for (let i = 0; i < 64 && t <= maxD; i++) {
    const id = w.get(x, y, z);
    if (grab && i && (id === B.lava || id === B.water)) return { x, y, z, id, n, t };
    if (id !== B.air && (!isLiquid(id) || id === B.seagrass)) {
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
  for (let i = 0; i < 36 && n > 0; i++) if (!P.inv[i]) { const k = Math.min(n, ms); P.inv[i] = { id, n: k }; const it = ITEMS[id]; if (it.tool) P.inv[i].dur = dur || it.tool.dur; if (it.armor) P.inv[i].dur = dur || it.adur || 120; n -= k; }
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
  else if (BLOCKS[id].leafy && heldItem() && heldItem().tool && heldItem().tool.type === 'shears') out.push([k, 1]); // shears keep the leaves whole
  else if (k === 'leaves' || k === 'pine_leaves' || k === 'jungle_leaves') { if (r < .38) out.push(['stick', 1 + (Math.random() < .25 ? 1 : 0)]); if (k === 'leaves' && Math.random() < .06) out.push(['sapling', 1]); if (k === 'leaves' && berrySeason() && Math.random() < .04) out.push(['berries', 1]); }
  else if (/^(tallgrass|grass_short|grass_tall|grass_wild|clover|weeds|leafy_plant)$/.test(k)) { if (r < .7) out.push(['fiber', 1 + (Math.random() < .25 ? 1 : 0)]); if (Math.random() < .14) out.push(['wheat_seeds', 1]); }
  else if (k === 'wheat_3' || k === 'wheat_field') out.push(['wheat', 1 + (r < .5 ? 1 : 0) + (heldItem() && heldItem().tool && heldItem().tool.type === 'scythe' ? 1 : 0)], ['wheat_seeds', 1 + Math.floor(Math.random() * 3)]);
  else if (k.startsWith('wheat_')) out.push(['wheat_seeds', 1]);
  else if (k === 'berry_bush') { if (berrySeason()) out.push(['berries', 2]); out.push(['berry_bush', 1]); }
  else if (k === 'moss_stone') { out.push(['cobble', 1]); if (r < .5) out.push(['moss_clump', 1]); }
  else if (k === 'mossy_bricks') { out.push(['stone_bricks', 1]); if (r < .5) out.push(['moss_clump', 1]); }
  else if (k === 'campfire') out.push(['stick', 2], ['log', 1]);
  else if (/^(log|log_x|log_z|pine_log)$/.test(k)) { const t = heldItem() && heldItem().tool && heldItem().tool.type; // trees give thatch too: a pick strips more thatch, an axe keeps more wood
    if (t === 'pick') { if (r < .35) out.push(['log', 1]); out.push(['thatch', 1 + (Math.random() < .5 ? 1 : 0)]); } else { out.push(['log', 1]); if (Math.random() < (t === 'axe' ? .2 : .35)) out.push(['thatch', 1]); } }
  else if (k === 'cactus') out.push(['cactus', 1]);
  else if (k === 'deadbush') out.push(['stick', 1 + (r < .5 ? 1 : 0)]);
  else if (k === 'seagrass') out.push(['kelp', 1]);
  else if (BLOCKS[id].drop) out.push([BLOCKS[id].drop, 1]);
  return out;
}
function breakBlock(h, ok) {
  const w = game.w, { x, y, z, id } = h, b = BLOCKS[id];
  if (!canEdit(x, y, z)) { toast('This place is protected by the map rules'); return; }
  if (R().canBreak === 'natural' && !b.natural) { toast('Only natural blocks can be broken on this map'); return; }
  // grass comes off first: the turf drops seeds and plant fibre and leaves the dirt block behind
  if (id === B.grass) { w.set(x, y, z, B.dirt); dissolve(x, y, z, b, .6); sfx('break', b.tool, b);
    if (!R().unlimited && ok) { if (Math.random() < .4) spawnDrop(x + .5, y + 1, z + .5, I.wheat_seeds, 1, 0, true); if (Math.random() < .5) spawnDrop(x + .5, y + 1, z + .5, I.fiber, 1, 0, true); }
    if (b.tool && heldItem() && heldItem().tool && heldItem().tool.type === b.tool) wearTool();
    const ab = w.get(x, y + 1, z); if (BLOCKS[ab].shape === 'cross' && ab !== B.torch) { w.set(x, y + 1, z, B.air); dissolve(x, y + 1, z, BLOCKS[ab], .6); }
    objEvent('break', id); return; }
  const spill = [];
  if (isDoor(id)) { for (const dy of [-1, 1]) if (isDoor(w.get(x, y + dy, z))) w.set(x, y + dy, z, B.air); }
  const mk = pk(x, y, z), mach = w.machines.get(mk); if (mach) { spill.push(...mach.s); w.machines.delete(mk); if (invCtx.m === mach) closeInv(); }
  if (id === B.micro) { const m = w.getMicro(x, y, z), vol = new Map(); if (m) octEach(m, (mid, a, b, c, sz) => { if (mid) vol.set(mid, (vol.get(mid) || 0) + sz * sz * sz); });
    if (!R().unlimited && ok) for (const [mid, v] of vol) if (v > .004) for (const [k, n] of blockDrops(mid, x, y, z)) spawnDrop(x + .5, y + .5, z + .5, I[k], Math.max(1, Math.round(n * v * (BLOCKS[mid].light ? 3 : 1))), 0, true); }
  w.set(x, y, z, id === B.seagrass ? B.water : B.air, { onSpill: it => spill.push(...it) }); if (id !== B.seagrass) w.lavaRefill(x, y, z);
  if ((id === B.campfire || id === B.bed) && P.spawn && P.spawn[0] === x && P.spawn[2] === z) toast('Your ' + (id === B.bed ? 'bed' : 'campfire') + ' is gone, so your return point is the world spawn');
  dissolve(x, y, z, b);
  sfx('break', b.tool, b);
  if (!R().unlimited && ok) { for (const [k, n] of blockDrops(id, x, y, z)) spawnDrop(x + .5, y + .5, z + .5, I[k], n, 0, true); }
  // a scythe cuts the ripe wheat around it too (3x3); by hand it comes off one at a time
  if (ok && (id === B.wheat_field || id === B.wheat_3) && heldItem() && heldItem().tool && heldItem().tool.type === 'scythe') for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const n = w.get(x + dx, y, z + dz); if ((!dx && !dz) || (n !== B.wheat_field && n !== B.wheat_3) || !canEdit(x + dx, y, z + dz)) continue;
    w.set(x + dx, y, z + dz, B.air); dissolve(x + dx, y, z + dz, BLOCKS[n], .6); if (!R().unlimited) for (const [k, c] of blockDrops(n, x + dx, y, z + dz)) spawnDrop(x + dx + .5, y + .5, z + dz + .5, I[k], c, 0, true); }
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
  if (it.block !== undefined && BLOCKS[it.block].liquid && !BLOCKS[it.block].lava) { toast('Water can be collected but not placed'); return false; }
  if (it.block !== undefined && BLOCKS[it.block].lava && !R().unlimited) { toast('Lava is a liquid here. Scoop it with an empty bucket'); return false; } // survival: lava only moves by bucket; creative keeps the lava source block // creative lava places and flows; water never places
  if (it.door) {
    const [x, y, z] = [h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]];
    if (!canEdit(x, y, z, true) || !freeForPlace(x, y, z, true) || !freeForPlace(x, y + 1, z, true)) return false;
    const ld = lookDir(new THREE.Vector3()), id = Math.abs(ld.x) > Math.abs(ld.z) ? B.door_cz : B.door_cx;
    w.set(x, y, z, id); w.set(x, y + 1, z, id); useHeld(); sfx('place'); objEvent('place', I.door); return true;
  }
  if (it.block === undefined) return false;
  let bid = it.block; const bd = BLOCKS[bid];
  if (bid === B.log) bid = [B.log, B.log_x, B.log_z][P.rot];
  const cells = bd.shape === 'cube' || (bd.shape === 'slab' && bid !== B.bed) ? placeCells(h) : [[h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]]];
  let placed = 0;
  for (const [x, y, z] of cells) {
    if (!R().unlimited && (!held() || held().id !== it.id)) break;
    if (!canEdit(x, y, z, true) || !freeForPlace(x, y, z, bd.solid && bd.shape !== 'cross')) continue;
    if (bid === B.vine) { if (![[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]].some(([a, b, c]) => { const n = w.get(x + a, y + b, z + c); return BLOCKS[n].solid || n === B.vine; })) continue; }
    else if (bd.shape === 'cross' && bid !== B.torch) { const below = w.get(x, y - 1, z); if (![B.grass, B.dirt, B.sand, B.snow, B.roots].includes(below)) continue; }
    w.set(x, y, z, bid); placed++; useHeld();
    if (bid === B.campfire) { P.spawn = [x, y + 1, z]; P.spawnL = game.w.layer; toast('Campfire lit. You will return here if you fall'); }
    if (bid === B.charge) w.charges.set(pk(x, y, z), 3);
    if (bid === B.sapling) w.regrow.set(pk(x, y, z), Math.min(game.dayLen * .5, 900));
    objEvent('place', it.id);
  }
  if (placed) { sfx('place', null, bd); if (bd.shape === 'cube' && bd.opaque) P.brushMat = P.chiselMat = bid; }
  return placed > 0;
}
// Chisel cell size: chisel 25 cm, fine chisel 6.25 cm, precision chisel 7.8 mm, 3.9 mm or 1 mm (press [ ] or tap its slot again)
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
    let mat = P.chiselMat || h.id; if (!P.chiselMat && h.id === B.micro) { const k = Math.min(1e-4, s * .3); mat = at(w.getMicro(h.x, h.y, h.z), hp.x - h.n[0] * k - h.x, hp.y - h.n[1] * k - h.y, hp.z - h.n[2] * k - h.z); }
    if (!mat || !BLOCKS[mat].opaque || BLOCKS[mat].shape !== 'cube') return;
    if (!(tid === B.air || tid === B.micro || isLiquid(tid))) return;
    if (!w.setMicroBox(cx, cy, cz, b, mat)) return; sfx('place'); burst(hp.x, hp.y, hp.z, tileAvg[BLOCKS[mat].faces[2]], 3, 1, Math.max(.02, s * .25), .5);
  } else {
    const bd = BLOCKS[tid];
    if (tid !== B.micro && !(bd.shape === 'cube' && bd.opaque && isFinite(bd.hard) && ![B.chest, B.workbench, B.kiln].includes(tid))) return toast('That block cannot be carved');
    const reg = tid === B.micro ? octRegion(w.getMicro(cx, cy, cz) || 0, b[0], b[1], b[2], s) : tid; if (!octFill(reg)) return; // nothing left to carve there
    let mat = 0; octEach(reg, id => { if (id && !mat) mat = id; }); if (mat && BLOCKS[mat].opaque && BLOCKS[mat].shape === 'cube') P.chiselMat = mat; // what you chip off is what you build with
    if (!w.setMicroBox(cx, cy, cz, b, 0)) return; sfx('dig', 'pick'); if (mat) burst(hp.x, hp.y, hp.z, tileAvg[BLOCKS[mat].faces[2]], s < .02 ? 2 : 4, 1.5, Math.max(.015, Math.min(.05, s * .4)), .6);
  }
  wearTool();
}
function brush(h, kind) {
  const w = game.w, r = P.brush, c = kind === 'raise' ? [h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]] : [h.x, h.y, h.z], mat = P.brushMat || B.dirt;
  const cells = []; for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) if (x * x + y * y + z * z <= r * r + .5) cells.push([c[0] + x, c[1] + y, c[2] + z]);
  const solid = (x, y, z) => { const id = w.get(x, y, z); return isOpq(id); };
  if (kind === 'raise') for (const [x, y, z] of cells) { if (w.get(x, y, z) === B.air || isLiquid(w.get(x, y, z))) w.set(x, y, z, mat); }
  if (kind === 'dig') for (const [x, y, z] of cells) { const id = w.get(x, y, z); if (id !== B.bedrock && id !== B.air) { w.set(x, y, z, B.air); w.lavaRefill(x, y, z); } }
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
    // buckets: an empty bucket scoops still lava or water; a full bucket pours it back out, and it flows
    if (it && it.key === 'bucket' && (id === B.lava || id === B.water)) { if (!canEdit(h.x, h.y, h.z)) return toast('This place is protected by the map rules'); w.set(h.x, h.y, h.z, B.air); useHeld(); { const bi = id === B.lava ? I.lava_bucket : I.water_bucket; if (addItem(bi, 1) > 0) spawnDrop(P.pos.x, P.pos.y + 1, P.pos.z, bi, 1); } sfx('pick'); toast(id === B.lava ? 'Filled a lava bucket' : 'Filled a water bucket'); return; }
    if (it && it.key === 'bucket' && snowScoop(h)) return; // an empty bucket scoops snow (cookpot.js)
    if (it && (it.key === 'lava_bucket' || it.key === 'water_bucket')) { const c = isLiquid(id) ? [h.x, h.y, h.z] : [h.x + h.n[0], h.y + h.n[1], h.z + h.n[2]]; if (!canEdit(c[0], c[1], c[2], true) || !freeForPlace(c[0], c[1], c[2], false)) return; w.set(c[0], c[1], c[2], it.key === 'lava_bucket' ? B.lava : B.water); useHeld(); if (addItem(I.bucket, 1) > 0) spawnDrop(P.pos.x, P.pos.y + 1, P.pos.z, I.bucket, 1); sfx('place'); return; }
    if (id === B.chest || id === B.barrel || id === B.crate) return openInv({ chest: pk(h.x, h.y, h.z), store: id });
    if (isDoor(id)) { const tog = { [B.door_cx]: B.door_ox, [B.door_cz]: B.door_oz, [B.door_ox]: B.door_cx, [B.door_oz]: B.door_cz }[id]; w.set(h.x, h.y, h.z, tog); for (const dy of [-1, 1]) if (isDoor(w.get(h.x, h.y + dy, h.z))) w.set(h.x, h.y + dy, h.z, tog); sfx('place'); return; }
    if (id === B.workbench) return openInv({ station: 'bench' });
    if (id === B.chemist_bench) return openInv({ station: 'chem' });
    if (id === B.kiln) return openInv({ station: 'kiln', m: machineAt(h.x, h.y, h.z, 'kiln') });
    if (id === B.cooking_pot || id === B.cooking_pot_lit) { const m = machineAt(h.x, h.y, h.z, 'pot'); if (it && feedMachine(m, it)) return; return openInv({ station: 'pot', m }); }
    if (id === B.campfire && !(it && it.block !== undefined && !COOK[it.id])) { const m = machineAt(h.x, h.y, h.z, 'fire'); if (it && feedMachine(m, it)) return; return openInv({ station: 'fire', m }); }
    if (id === B.drying_rack) { const m = machineAt(h.x, h.y, h.z, 'rack'); if (it && feedMachine(m, it)) return; return openInv({ station: 'rack', m }); }
    if (id === B.bed || id === B.bedroll) return trySleep(h);
    if (farmUse(h, it)) return;
    if (id === B.berry_bush && !berrySeason()) { toast('No berries yet. Bushes bear fruit in summer and fall'); return; }
    if (id === B.berry_bush) { w.set(h.x, h.y, h.z, B.bush_empty); w.regrow.set(pk(h.x, h.y, h.z), 150); spawnDrop(h.x + .5, h.y + .7, h.z + .5, I.berries, 2, 0, true); sfx('pick'); return; }
    if (id === B.brazier) { if (it && (it.key === 'torch' || it.key === 'lantern')) { w.set(h.x, h.y, h.z, B.brazier_lit); useHeld(); sfx('fire'); objEvent('brazier', 1); } else toast('A cold brazier. Light it with a torch'); return; }
    if (it && it.key === 'moss_clump' && [B.stone, B.cobble, B.brick, B.cracked_stone, B.lichen_stone, B.stone_bricks, B.cracked_bricks].includes(id)) { if (!canEdit(h.x, h.y, h.z, true)) return; w.set(h.x, h.y, h.z, id === B.stone_bricks || id === B.cracked_bricks ? B.mossy_bricks : B.moss_stone); useHeld(); sfx('place', 'shovel'); return; }
  }
  if ((!it || it.key === 'vial') && R().hunger && !P.spectator && lookWater()) {
    if (it) { useHeld(); addItem(I.water_vial, 1); toast('Filled a water vial'); sfx('pick'); } else if (P.water < 20) { drink(3, .3); toast('You drink some water'); } return;
  }
  if (it && it.use === 'drink') { if (P.water < 20 || P.temp > 37.5) { drink(it.drink, .8); useHeld(); if (!R().unlimited) addItem(I.vial, 1); toast('Refreshing'); } return; }
  if (it && it.food) { if (P.hunger < 20 || P.hp < 20 || (it.food.water && P.water < 20)) { P.hunger = Math.min(20, P.hunger + it.food.hunger); P.hp = Math.min(20, P.hp + it.food.heal); if (it.food.water) P.water = Math.min(20, P.water + it.food.water); useHeld(); sfx('eat'); toast('Ate ' + it.name.toLowerCase()); } return; }
  if (it && it.use === 'fx') { P.fx[it.fx] = 180; if (it.fx === 'stam') P.stamina = 100; if (it.fx === 'warm') { P.cold = 0; P.temp = Math.max(P.temp, 36.6); } if (it.fx === 'cool') P.temp = Math.min(P.temp, 37); useHeld(); if (!R().unlimited) addItem(I.vial, 1); sfx('eat'); toast({ stam: 'You feel tireless', warm: 'Warmth spreads through you', night: 'Your eyes sharpen in the dark' }[it.fx]); comicScreen({ stam: 'ZOOM!', warm: 'TOASTY!', night: 'SHARP!' }[it.fx], 'buff'); return; }
  if (it && it.use === 'cosmic') { // the cosmic compass: points to the nearest cosmic well, and in Creative takes you there
    const w = game.w; if (w.layer) return toast('The compass only stirs on the surface world');
    const s = w.cosmicNear(P.pos.x, P.pos.z); if (!s) return toast('The needle spins: no cosmic well nearby');
    const dx = s.X + .5 - P.pos.x, dz = s.Z + .5 - P.pos.z, dist = Math.round(Math.hypot(dx, dz));
    if (game.mode === 'creative') { P.pos.set(s.X + 11.5, s.yF + 1.2, s.Z + .5); P.vel.set(0, 0, 0); P.fly = true; P.peakY = P.pos.y; toast('Welcome to the cosmic well. The Cosmic Tree stands just ahead'); return; }
    const ang = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360, dirs = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
    toast('Cosmic well: ' + dist + ' blocks ' + dirs[Math.round(ang / 45) % 8] + '. Look for a deep round shaft'); return; }
  if (it && it.use === 'soap') { if (P.hp < 20 || P.cold > 0) { P.hp = Math.min(20, P.hp + it.heal); P.cold = 0; useHeld(); sfx('pick'); toast('Washed up with soap'); } return; }
  if (it && it.use === 'heal') { if (P.hp < 20) { P.hp = Math.min(20, P.hp + it.heal); useHeld(); sfx('eat'); toast('Wounds bound'); } return; }
  if (!h) return;
  if (it && it.tool && it.tool.type === 'chisel') return chisel(h, true);
  if (it && it.brush && game.mode === 'creative') { brushOpposite(h, it); return; }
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
    else if (it && it.brush) { const s = (it.brush === 'raise' || it.brush === 'dig') ? DETAIL[P.det] || 1 : 1, r = (P.brush * 2 + 1) * s, o = s < 1 ? eye.clone().addScaledVector(dir, h.t).sub(new THREE.Vector3(h.x, h.y, h.z)) : new THREE.Vector3(.5, .5, .5); b = [o.x - r / 2, o.y - r / 2, o.z - r / 2, o.x + r / 2, o.y + r / 2, o.z + r / 2]; }
    else if (bx && bx.length && h.sub === undefined) { b = [1, 1, 1, 0, 0, 0]; for (const q of bx) { for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], q[i]); b[i + 3] = Math.max(b[i + 3], q[i + 3]); } } }
    renderer.getDrawingBufferSize(GLOW_U.res.value); GLOW_U.px.value = 8 * renderer.getPixelRatio(); GLOW_U.t.value = performance.now() / 9000 % 1;
    selBox.visible = true; selBox.position.set(h.x + (b[0] + b[3]) / 2, h.y + (b[1] + b[4]) / 2, h.z + (b[2] + b[5]) / 2); const pad = Math.min(.005, (b[3] - b[0]) * .15); selBox.scale.set(b[3] - b[0] + pad, b[4] - b[1] + pad, b[5] - b[2] + pad);
  } else selBox.visible = false;
  const mine = (mouse.l || touch.mine || PAD.mine) && game.state === 'play' && !P.spectator;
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
      else if (cr.instantBreak) { if (ix.cd <= 0) { breakBlock(h, true); ix.cd = .2; vm.userData.swing = 1; vm.userData.calm = .5; } }
      else {
        ix.prog += dt / bt.t; showProg = ix.prog; vm.userData.calm = .5; if (vm.userData.swing <= 0) vm.userData.swing = 1;
        if (Math.random() < dt * 6) sfx('dig', BLOCKS[h.id].tool, BLOCKS[h.id]);
        if (cr.hunger) P.hunger = Math.max(0, P.hunger - dt * .004);
        if (ix.prog >= 1) { breakBlock(h, bt.ok); ix.prog = 0; ix.key = ''; if (!bt.ok && BLOCKS[h.id].tier) toast('You need a Tier ' + TIER_N[blockTierN(BLOCKS[h.id].tier)] + ' pick or better for ' + BLOCKS[h.id].name.toLowerCase()); }
      }
    }
  } else { ix.prog = 0; ix.key = ''; }
  crackMesh.visible = showProg > 0 && h;
  if (crackMesh.visible) { crackMesh.position.set(h.x + .5, h.y + .5, h.z + .5); crackMesh.material.map = crackTex[Math.min(3, Math.floor(showProg * 4))]; }
  $('prog').firstChild.style.width = (showProg * 100) + '%';
  if (mouse.rPress && game.state === 'play') { mouse.rPress = false; if (ix.useCd <= 0) { useAction(); ix.useCd = .18; } }
  if (mouse.mPress) { mouse.mPress = false; if (h && !ix.ent && game.state === 'play' && !P.spectator) pickBlock(h.id); }
  mouse.lPress = false;
  // hint
  let hint = '';
  if (h && !ix.ent) { const id = h.id; if (id === B.chest || id === B.barrel || id === B.crate) hint = 'Use: open ' + BLOCKS[id].name.toLowerCase(); else if (id === B.workbench) hint = 'Use: workbench'; else if (id === B.kiln) hint = 'Use: kiln'; else if (id === B.campfire) hint = 'Use: cook at campfire'; else if (isDoor(id)) hint = 'Use: door'; else if (id === B.berry_bush) hint = 'Use: pick berries'; else if (id === B.brazier) hint = 'Use with a torch: light brazier'; }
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
      const hb = heldItem() && heldItem().brush;
      if (hb && e.code === 'Tab') { e.preventDefault(); nextBrush(e.shiftKey ? -1 : 1); return; }
      if (hb && (e.code === 'KeyZ' || e.code === 'KeyX')) { brushDetail(e.code === 'KeyX' ? 1 : -1); return; }
      if (e.code === 'KeyE' || e.code === 'Tab') { e.preventDefault(); openInv({}); }
      if (e.code === 'KeyF') { if (R().fly && !e.shiftKey) { P.fly = !P.fly; toast(P.fly ? 'Flying' : 'Walking'); } else swapHands(); }
      if (e.code === 'KeyG') swapHands();
      if (e.code === 'KeyQ' && !P.spectator) dropHeld(e.ctrlKey || e.metaKey);
      if (e.code === 'KeyR') { P.rot = (P.rot + 1) % 3; toast('Log direction: ' + ['up', 'east-west', 'north-south'][P.rot]); }
      if (e.code === 'KeyB') { P.shape = (P.shape + 1) % SHAPES.length; toast('Build shape: ' + SHAPES[P.shape]); }
      if ((e.code === 'BracketLeft' || e.code === 'BracketRight') && heldItem() && heldItem().precise) { cycleCarve(e.code === 'BracketLeft' ? -1 : 1); return; }
      if (e.code === 'BracketLeft') { P.brush = Math.max(1, P.brush - 1); toast('Brush size ' + P.brush); }
      if (e.code === 'BracketRight') { P.brush = Math.min(6, P.brush + 1); toast('Brush size ' + P.brush); }
      if (e.code === 'F3') { e.preventDefault(); $('dbg').classList.toggle('hide'); }
      if (e.code === 'Escape' && !locked) pauseGame();
    } else if (game.state === 'ui' && /^Digit[1-9]$/.test(e.code)) { swapHot(+e.code[5] - 1); }
    else if (game.state === 'ui' && (e.code === 'KeyE' || e.code === 'Tab' || e.code === 'Escape') && e.target.tagName !== 'INPUT') { e.preventDefault(); closeInv(); }
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; });
  cv.addEventListener('mousedown', e => {
    if (game.state !== 'play') return; audioInit();
    if (!locked && !MOBILE && !game.noLock) { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { game.noLock = true; }); } catch (er) { game.noLock = true; } }
    if (e.button === 0) { mouse.l = true; mouse.lPress = true; } if (e.button === 2) { mouse.r = true; mouse.rPress = true; } if (e.button === 1) { e.preventDefault(); mouse.mPress = true; }
  });
  cv.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === cv; if (was && !locked && game.state === 'play') pauseGame(); });
  addEventListener('mousemove', e => { if (game.state !== 'play') return; if (locked || game.noLock) { P.yaw -= e.movementX * .0024 * settings.sens; P.pitch = clamp(P.pitch - e.movementY * .0024 * settings.sens * (settings.inv ? -1 : 1), -1.55, 1.55); } });
  addEventListener('wheel', e => { if (game.state !== 'play') return; P.sel = (P.sel + (e.deltaY > 0 ? 1 : 8)) % 9; invDirty(); }, { passive: true });
  if (MOBILE) setupTouch();
}
function setupTouch() {
  $('touch').classList.remove('hide'); document.body.classList.add('touch');
  const joy = $('joy'), knob = joy.firstChild; let jid = null, jc = null, lid = null, lx = 0, ly = 0;
  joy.addEventListener('touchstart', e => { e.preventDefault(); audioInit(); const t = e.changedTouches[0]; jid = t.identifier; const r = joy.getBoundingClientRect(); jc = [r.left + r.width / 2, r.top + r.height / 2]; }, { passive: false });
  const jmove = t => { let dx = t.clientX - jc[0], dy = t.clientY - jc[1]; const d = Math.hypot(dx, dy), m = 46; if (d > m) { dx *= m / d; dy *= m / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; touch.mx = dx / m; touch.mz = -dy / m; };
  addEventListener('touchmove', e => { for (const t of e.changedTouches) { if (t.identifier === jid) jmove(t); if (t.identifier === lid && game.state === 'play') { P.yaw -= (t.clientX - lx) * .0058 * settings.sens; P.pitch = clamp(P.pitch - (settings.inv ? -1 : 1) * (t.clientY - ly) * settings.sens * .0058, -1.55, 1.55); lx = t.clientX; ly = t.clientY; } } }, { passive: false });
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
  tap('tBrush', () => nextBrush(1)); tap('tBSize', () => P.brush >= 6 ? brushSize(-5) : brushSize(1)); tap('tBDet', () => P.det >= DETAIL.length - 1 ? brushDetail(-9) : brushDetail(1));
  tap('tShape', () => { P.shape = (P.shape + 1) % SHAPES.length; toast('Build shape: ' + SHAPES[P.shape]); });
}

// ---------- HUD + inventory UI (Minecraft-style: armor, off hand, grids, stations, recipe book) ----------
function slotHTML(s) {
  if (!s) return '';
  const it = ITEMS[s.id]; let h = `<img src="${itemIcon(s.id)}" alt="">`;
  if (s.n > 1) h += `<span class="c">${s.n}</span>`;
  const md = maxDur(it); if (md && s.dur < md) h += `<span class="d"><i style="width:${Math.max(4, s.dur / md * 100)}%;background:${s.dur / md < .25 ? '#e8642c' : '#7ee05a'}"></i></span>`;
  return h;
}
function renderHotbar() {
  const hb = $('hotbar');
  if (!hb.children.length) {
    for (let i = 0; i < 9; i++) { const d = document.createElement('div'); d.className = 'slot'; d.dataset.i = i; const pick = () => { if (P.sel === i && heldItem() && heldItem().precise) cycleCarve(1); P.sel = i; invDirty(); }; d.addEventListener('click', pick); d.addEventListener('touchstart', e => { e.preventDefault(); pick(); }, { passive: false }); hb.appendChild(d); }
    const o = document.createElement('div'); o.className = 'slot offh'; o.id = 'offHud'; o.title = 'Off hand'; hb.appendChild(o);
    const sd = (id, svg, lab) => { const e = document.createElement('div'); e.className = 'side'; e.id = id; e.innerHTML = svg + '<b></b><small>' + lab + '</small>'; hb.appendChild(e); };
    sd('sideL', '<svg viewBox="0 0 16 16"><path fill="#cfd6e6" d="M3 13 9 7l1 1-6 6z"/><path fill="#9aa6c0" d="M8 2c3 0 6 2 6 5l-2-1-3 3-2-2 3-3z"/></svg>', 'WEAR');
    sd('sideR', '<svg viewBox="0 0 16 16"><path fill="#c8874a" d="M3 5h10l-1 9H4z"/><path fill="none" stroke="#e8b070" stroke-width="1.5" d="M6 5V3.5a2 2 0 0 1 4 0V5"/><path fill="#9a5f2e" d="M5 8h6v2H5z"/></svg>', 'BAG');
  }
  for (let i = 0; i < 9; i++) { const d = hb.children[i]; d.innerHTML = slotHTML(P.inv[i]); d.classList.toggle('sel', i === P.sel); d.title = P.inv[i] ? ITEMS[P.inv[i].id].name : ''; }
  const oh = $('offHud'); oh.innerHTML = slotHTML(P.off);
  const it = heldItem(); setViewModel(it ? it.id : -1); showHeldInfo();
  const hs = held(), md = hs && maxDur(ITEMS[hs.id]); $('sideL').querySelector('b').textContent = md ? Math.round((hs.dur !== undefined ? hs.dur : md) / md * 100) + '%' : '-';
  let used = 0; for (let i = 0; i < 36; i++) if (P.inv[i]) used++; $('sideR').querySelector('b').textContent = used + '/36';
}
// Held item info: name and a few useful lines just above the hotbar whenever the held item changes; fades after a few seconds.
let _hiKey = null;
function heldLines(s) {
  const it = ITEMS[s.id], L = [], md = maxDur(it);
  if (it.stack > 1) L.push('x' + s.n + ' of ' + it.stack);
  if (it.tool) { const T = it.tool; L.push(T.type[0].toUpperCase() + T.type.slice(1) + ', tier ' + T.tier + (T.dmg ? ', damage ' + T.dmg : '')); }
  if (it.armor) L.push('Armor ' + it.armor + (it.weight ? ', weight ' + it.weight : ''));
  if (md) L.push('Durability ' + (s.dur !== undefined ? s.dur : md) + ' / ' + md);
  if (it.food) L.push('Food, ' + it.food.hunger + ' hunger');
  if (it.use === 'heal') L.push('Heals ' + it.heal);
  if (it.use === 'fx') L.push({ stam: 'Endless stamina for 3 minutes', warm: 'Keeps you warm for 3 minutes', night: 'See in the dark for 3 minutes' }[it.fx] || '');
  if (FUEL[s.id]) L.push('Fuel, smelts ' + FUEL[s.id]);
  if (it.brush) L.push('Brush, size ' + (P.brush * 2 + 1));
  const box = s.items || s.contents; // carried containers list what they hold
  if (box && box.length) { box.slice(0, 4).forEach(c => c && L.push(ITEMS[c.id].name + ' x' + c.n)); if (box.length > 4) L.push('<i>and ' + (box.length - 4) + ' more...</i>'); }
  return L.filter(Boolean).slice(0, 7);
}
function showHeldInfo() {
  const s = held(), key = P.sel + ':' + (s ? s.id : -1); if (key === _hiKey) return; _hiKey = key;
  let el = $('heldInfo'); if (!el) { el = document.createElement('div'); el.id = 'heldInfo'; el.addEventListener('animationend', () => el.className = ''); $('toasts').appendChild(el); }
  if (!s) { el.className = ''; el.innerHTML = ''; return; }
  el.innerHTML = '<b>' + ITEMS[s.id].name + '</b>' + heldLines(s).map(l => '<span>' + l + '</span>').join('');
  el.className = ''; void el.offsetWidth; el.className = 'on';
}
function swapHands() { const a = P.inv[P.sel]; P.inv[P.sel] = P.off || null; P.off = a || null; invDirty(); sfx('pick'); }
// ---------- farming ----------
// Each crop keeps its stage and progress, so it grows on while you are away or the chunk is unloaded.
// Wet soil grows about three times faster than dry; rain on open ground or water within 4 blocks keeps it wet.
// Spring is fastest, fall slow, and winter stops crops in the open (a roofed garden still grows slowly).
const CROP = { acc: 0, stageT: 150 };
const isWaterB = id => id && BLOCKS[id].liquid && BLOCKS[id].key.startsWith('water');
function waterNear(w, x, y, z) { for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) if (isWaterB(w.get(x + dx, y, z + dz)) || isWaterB(w.get(x + dx, y + 1, z + dz))) return true; return false; }
function addCrop(x, y, z) { const w = game.w; if (!w.crops) w.crops = new Map(); w.crops.set(pk(x, y, z), { x, y, z, s: 0, p: 0, w: w.get(x, y - 1, z) === B.farmland_wet ? 1 : 0, o: 1 }); }
function cropRate(c) { const sz = SZN.idx | 0; return (sz === 3 ? (c.o ? 0 : .5) : [1.25, 1, .6][sz]) * (c.w ? 1 : .3); }
function growCrops(dt) {
  const w = game.w; if (!w || !w.crops || !w.crops.size) return;
  CROP.acc += dt; if (CROP.acc < 2) return; const sec = CROP.acc; CROP.acc = 0;
  for (const [k, c] of w.crops) {
    const live = w.loaded(c.x, c.z);
    if (live) {
      const st = w.get(c.x, c.y, c.z) - B.wheat_0, soil = w.get(c.x, c.y - 1, c.z);
      if (st < 0 || st > 3) { w.crops.delete(k); continue; }
      if (soil !== B.farmland && soil !== B.farmland_wet) { w.set(c.x, c.y, c.z, B.air); spawnDrop(c.x + .5, c.y + .4, c.z + .5, I.wheat_seeds, 1, 0, true); w.crops.delete(k); continue; }
      c.s = st; c.o = w.skyAt(c.x, c.y, c.z) > .6 ? 1 : 0; const sm = soilMoisture(c.x, c.z, c.y - 1), rainy = sm >= 0 ? sm >= 46 : game.rain > .25 && c.o, dry = sm >= 0 ? sm <= 20 : !rainy; // PC: the soil moisture map decides
      if (soil === B.farmland && (rainy || waterNear(w, c.x, c.y - 1, c.z))) w.set(c.x, c.y - 1, c.z, B.farmland_wet);
      else if (soil === B.farmland_wet && dry && Math.random() < sec * .002 && !waterNear(w, c.x, c.y - 1, c.z)) w.set(c.x, c.y - 1, c.z, B.farmland);
      c.w = w.get(c.x, c.y - 1, c.z) === B.farmland_wet ? 1 : 0;
    }
    if (c.s < 3) { c.p += sec * cropRate(c) / CROP.stageT; while (c.p >= 1 && c.s < 3) { c.p -= 1; c.s++; } if (c.s === 3) c.p = 0; }
    if (live && w.get(c.x, c.y, c.z) !== B.wheat_0 + c.s) w.set(c.x, c.y, c.z, B.wheat_0 + c.s);
  }
}
// till, plant and water; returns true when it used the action
function farmUse(h, it) {
  const w = game.w, id = h.id, above = w.get(h.x, h.y + 1, h.z), crop = id >= B.wheat_0 && id <= B.wheat_3;
  if (it && it.tool && it.tool.type === 'shovel' && (id === B.grass || id === B.dirt) && above === B.air && canEdit(h.x, h.y, h.z, true)) { w.set(h.x, h.y, h.z, waterNear(w, h.x, h.y, h.z) ? B.farmland_wet : B.farmland); sfx('dig', 'shovel'); vm.userData.swing = 1; vm.userData.calm = .5; return true; }
  if (it && it.key === 'wheat_seeds' && (id === B.farmland || id === B.farmland_wet) && above === B.air && canEdit(h.x, h.y + 1, h.z, true)) { w.set(h.x, h.y + 1, h.z, B.wheat_0); addCrop(h.x, h.y + 1, h.z); useHeld(); sfx('place'); return true; }
  const sy = crop ? h.y - 1 : h.y;
  if (it && it.key === 'water_vial' && (crop || id === B.farmland) && w.get(h.x, sy, h.z) === B.farmland) { w.set(h.x, sy, h.z, B.farmland_wet); useHeld(); addItem(I.vial, 1); toast('You water the soil'); sfx('splash'); return true; }
  if (crop) { const c = w.crops && w.crops.get(pk(h.x, h.y, h.z)); if (c) toast(id === B.wheat_3 ? 'Ripe. Break it to harvest' : (c.w ? 'Growing, soil is wet' : 'Growing slowly, the soil is dry') + (cropRate(c) === 0 ? '. Too cold to grow' : '')); return true; }
  return false;
}
// ---------- machines: forge, campfire, drying rack ----------
const MSLOTS = { kiln: 3, fire: 4, rack: 4 }, MBLOCK = { kiln: 'kiln', fire: 'campfire', rack: 'drying_rack' };
const mBlockOk = (m, id) => id === B[MBLOCK[m.t]] || (m.t === 'pot' && id === B.cooking_pot_lit);
function machineAt(x, y, z, t) {
  const w = game.w, k = pk(x, y, z); let m = w.machines.get(k);
  if (!m || m.t !== t) { m = { t, x, y, z, s: Array(MSLOTS[t]).fill(null), tm: [0, 0, 0, 0], burn: 0, burnMax: 0, prog: 0 }; w.machines.set(k, m); }
  return m;
}
function rackRate(m) { const w = game.w; if (!w.loaded(m.x, m.z) || w.skyAt(m.x, m.y + 1, m.z) < .7) return 1; return game.rain > .4 ? .25 : game.dayF > .5 ? 2 : 1; }
function machineTick(m, dt) {
  if (m.t === 'kiln') {
    let guard = 400;
    while (dt > 1e-6 && guard-- > 0) {
      const inp = m.s[0], r = inp && SMELT[inp.id], out = m.s[2];
      const can = !!r && (!out || (out.id === r[0] && out.n + r[1] <= maxStack(r[0])));
      if (m.burn <= 0) { const f = m.s[1]; m.burn = 0; if (!can || !f || !FUEL[f.id]) { m.prog = 0; break; } m.burn = m.burnMax = FUEL[f.id] * SMELT_T; if (--f.n <= 0) m.s[1] = null; }
      if (!can) { const d = Math.min(dt, m.burn); m.burn -= d; dt -= d; m.prog = 0; continue; }
      const d = Math.min(dt, r[2] - m.prog, m.burn); m.prog += d; m.burn -= d; dt -= d;
      if (m.prog >= r[2] - 1e-6) { m.prog = 0; if (--inp.n <= 0) m.s[0] = null; if (out) out.n += r[1]; else m.s[2] = { id: r[0], n: r[1] }; }
    }
  } else {
    const T = m.t === 'fire' ? COOK : DRY, rate = m.t === 'rack' ? rackRate(m) : 1;
    for (let i = 0; i < 4; i++) { const s = m.s[i], r = s && T[s.id]; if (!r) { m.tm[i] = 0; continue; } m.tm[i] += dt * rate; if (m.tm[i] >= r[1]) { m.tm[i] = 0; m.s[i] = { id: r[0], n: s.n }; } }
  }
}
let machT = 0;
function updateMachines(dt) {
  const w = game.w; if (!w || !w.machines) return;
  growCrops(dt);
  for (const [k, m] of w.machines) {
    if (w.loaded(m.x, m.z) && !mBlockOk(m, w.get(m.x, m.y, m.z))) { for (const s of m.s) if (s) spawnDrop(m.x + .5, m.y + .5, m.z + .5, s.id, s.n, s.dur, true); w.machines.delete(k); if (invCtx.m === m) closeInv(); continue; }
    machineTick(m, dt);
  }
  if (game.state === 'ui' && invCtx.m) { machT += dt; if (machT > .25) { machT = 0; renderTop(); } }
}
function feedMachine(m, it) { // put the held item straight onto a campfire or rack
  const T = m.t === 'fire' ? COOK : DRY; if (!T[it.id]) return false;
  const i = m.s.findIndex(s => !s); if (i < 0) { toast('No free spot'); return true; }
  m.s[i] = { id: it.id, n: 1 }; m.tm[i] = 0; useHeld(); sfx('place'); toast((m.t === 'fire' ? 'Cooking ' : 'Drying ') + it.name.toLowerCase()); return true;
}
// ---------- sleeping ----------
function trySleep(h) {
  const night = game.dayF < .32, storm = game.rain > .6;
  if (!night && !storm) return toast('You can only sleep at night or in a storm');
  for (const e of mobs) if (MOBDEF[e.type].kind === 'hostile' && e.pos.distanceTo(P.pos) < 10) return toast('You can\'t rest now, creatures are nearby');
  if (h.id === B.bed) P.spawn = [h.x, h.y + 1, h.z]; P.spawnL = game.w.layer;
  game.state = 'sleep'; mouse.l = mouse.r = false; touch.mine = false;
  const f = $('sleepFade'); f.classList.remove('hide'); requestAnimationFrame(() => f.classList.add('on'));
  setTimeout(() => {
    skipToMorning(night); f.classList.remove('on'); setTimeout(() => f.classList.add('hide'), 900);
    if (game.state === 'sleep') game.state = 'play';
    toast(night ? (h.id === B.bed ? 'Good morning. This bed is now your return point' : 'Good morning') : 'The storm has passed');
  }, 1500);
}
function skipToMorning(night) {
  const add = night ? (1.01 - game.time) % 1 : 1 / 24, sec = add * game.dayLen;
  const t = game.time + add; if (t >= 1) { game.day++; const ns = (game.day - 1) % SZN.len === 0; if (ns) toast(SEASONS[Math.floor((game.day - 1) / SZN.len) % 4] + ' begins'); }
  game.time = t % 1; SZN.snap = true;
  for (const [k, v] of game.w.regrow) game.w.regrow.set(k, v - sec);
  updateMachines(sec);
  game.rainOn = false; game.rain = 0; WX.wet = 0; game.rainT = 300 + Math.random() * 300;
  if (R().hunger) { P.hunger = Math.max(2, P.hunger - 3); P.hp = Math.min(20, P.hp + 4); P.water = Math.max(2, P.water - 3); }
  P.cold = 0; P.temp = 37;
}
// ---------- inventory screen ----------
let invCtx = {}, station = 'hand', invTab = 'Building', hover = null, drag = null;
const CRAFT_N = { bench: 9, chem: 9 };
function nearStations() {
  const w = game.w, s = new Set(['hand']); const px = Math.floor(P.pos.x), py = Math.floor(P.pos.y), pz = Math.floor(P.pos.z);
  const M = { [B.workbench]: 'bench', [B.kiln]: 'kiln', [B.campfire]: 'fire', [B.chemist_bench]: 'chem', [B.drying_rack]: 'rack' };
  for (let x = -4; x <= 4; x++) for (let y = -3; y <= 4; y++) for (let z = -4; z <= 4; z++) { const k = M[w.get(px + x, py + y, pz + z)]; if (k) s.add(k); }
  return s;
}
const showCat = () => R().unlimited && !invCtx.chest && !invCtx.m && station === 'hand';
function openInv(ctx) {
  invCtx = ctx; game.state = 'ui'; if (document.pointerLockElement) document.exitPointerLock();
  mouse.l = mouse.r = false; touch.mine = false; drag = null; hover = null;
  station = ctx.station || 'hand'; invCtx.grid = Array(CRAFT_N[station] || 4).fill(null); invCtx.ghost = null;
  if (ctx.chest) { const w = game.w; if (!w.chests.has(ctx.chest)) { w.chests.set(ctx.chest, rollLoot(ctx.chest)); } }
  $('catBox').classList.toggle('hide', !showCat()); $('bookBox').classList.toggle('hide', !!ctx.chest);
  $('inv').classList.remove('hide'); renderInv();
}
// Q drops one of what you hold (Ctrl+Q the whole stack), thrown a little ahead so it isn't picked straight back up.
function dropHeld(all) {
  const s = held(); if (!s) return; const n = all ? s.n : 1, fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  spawnDrop(P.pos.x + fx * .6, P.pos.y + 1.4, P.pos.z + fz * .6, s.id, n, s.dur, false); { const d = DROPS.list[DROPS.list.length - 1]; if (d && d.id === s.id) { d.thr = 1; d.age = 0; } }
  const d = DROPS.list[DROPS.list.length - 1]; if (d && d.id === s.id && d.age === 0) { d.vx = fx * 4.5; d.vz = fz * 4.5; d.vy = 2.6; d.full = 1.2; }
  s.n -= n; if (s.n <= 0) P.inv[P.sel] = null; invDirty(); sfx('pick');
}
// Middle click picks the block you look at: selects it on the hotbar, swaps it in from the bag, or in creative gives a stack.
function pickBlock(bid) {
  const id = I[BLOCKS[bid].key]; if (id === undefined) return;
  for (let i = 0; i < 9; i++) if (P.inv[i] && P.inv[i].id === id) { P.sel = i; invDirty(); return; }
  for (let i = 9; i < 36; i++) if (P.inv[i] && P.inv[i].id === id) { const t = P.inv[P.sel]; P.inv[P.sel] = P.inv[i]; P.inv[i] = t; invDirty(); return; }
  if (R().unlimited) { P.inv[P.sel] = { id, n: maxStack(id) }; P.known.add(id); invDirty(); return; }
  toast('No ' + ITEMS[id].name.toLowerCase() + ' in your bag');
}
function giveBack(s) { if (!s) return; const left = addItem(s.id, s.n, s.dur); if (left) spawnDrop(P.pos.x, P.pos.y + 1, P.pos.z, s.id, left, s.dur, true); }
function returnGrid() { const g = invCtx.grid; if (!g) return; for (let i = 0; i < g.length; i++) { giveBack(g[i]); g[i] = null; } }
function closeInv() {
  returnGrid(); giveBack(P.cursor); P.cursor = null; drag = null;
  $('inv').classList.add('hide'); $('cursor').classList.add('hide'); $('tip').classList.add('hide'); game.state = 'play'; invDirty();
}
function rollLoot(key) {
  const w = game.w; const out = Array(18).fill(null);
  if (game.map && game.map.loot && game.map.loot[key]) { game.map.loot[key].forEach((e, i) => out[i] = { id: I[e[0]], n: e[1] }); return out; }
  if (!w.genChests.has(key)) return out;
  const r = mulberry32(strSeed(key) ^ w.seed), table = [['flint', 2, 5], ['coal', 3, 9], ['torch', 4, 8], ['copper_ingot', 1, 4], ['iron_ingot', 1, 3], ['cooked_meat', 2, 5], ['bandage', 1, 3], ['blast_charge', 1, 2], ['bone', 2, 5], ['glass', 2, 6], ['hide', 1, 3], ['jerky', 2, 4], ['vial', 1, 3]];
  const n = 3 + Math.floor(r() * 4); for (let k = 0; k < n; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  if (r() < .3) out[Math.floor(r() * 18)] = { id: I[['stone_spear', 'copper_pick', 'copper_sword', 'hide_armor', 'hide_head', 'copper_feet'][Math.floor(r() * 6)]], n: 1, dur: 100 };
  return out;
}
function grids() {
  const g = {
    bar: { n: 9, get: i => P.inv[i], set: (i, v) => P.inv[i] = v },
    bag: { n: 27, get: i => P.inv[i + 9], set: (i, v) => P.inv[i + 9] = v },
    armor: { n: 5, get: i => P.armor[i], set: (i, v) => P.armor[i] = v, ok: (s, i) => ITEMS[s.id].slot === i && !!ITEMS[s.id].armor, max: () => 1 },
    off: { n: 1, get: () => P.off, set: (i, v) => P.off = v },
    craft: { n: invCtx.grid ? invCtx.grid.length : 0, get: i => invCtx.grid[i], set: (i, v) => invCtx.grid[i] = v },
  };
  if (invCtx.chest) { const ch = game.w.chests.get(invCtx.chest); g.chest = { n: ch.length, get: i => ch[i], set: (i, v) => ch[i] = v }; }
  if (invCtx.m) { const m = invCtx.m; g.m = { n: m.s.length, get: i => m.s[i], set: (i, v) => { m.s[i] = v; if (m.t !== 'kiln') m.tm[i] = 0; }, ok: (s, i) => mAccept(m, s, i), max: i => m.t === 'kiln' || (m.t === 'pot' && i !== 3) ? 99 : 1 }; }
  return g;
}
function mAccept(m, s, i) { if (m.t === 'kiln') return i === 0 ? !!SMELT[s.id] : i === 1 ? !!FUEL[s.id] : false; return !!(m.t === 'fire' ? COOK : DRY)[s.id]; }
const lim = (g, i, id) => Math.min(maxStack(id), g.max ? g.max(i) : 99);
const rng = (g, a, b) => { const o = []; for (let i = a; i < b; i++) o.push([g, i]); return o; };
function stackInto(s, targets) { // merge into matching stacks first, then empty slots; returns what is left
  for (const pass of [0, 1]) for (const [g, i] of targets) {
    if (!s.n) return 0; if (g.ok && !g.ok(s, i)) continue; const t = g.get(i), L = lim(g, i, s.id);
    if (pass === 0 && t && t.id === s.id && t.n < L) { const m = Math.min(s.n, L - t.n); t.n += m; s.n -= m; }
    else if (pass === 1 && !t) { const m = Math.min(s.n, L); g.set(i, Object.assign({}, s, { n: m })); s.n -= m; }
  }
  return s.n;
}
function tookFrom(gn, s) { if (s) { P.known.add(s.id); if (gn === 'm') objEvent('craft', s.id); } }
function quickMove(G, gn, i) {
  const g = G[gn], s = g.get(i); if (!s) return;
  if (gn === 'bar' || gn === 'bag') {
    const it = ITEMS[s.id], before = s.n; let tg = null;
    if (G.chest) tg = rng(G.chest, 0, G.chest.n); else if (G.m) tg = rng(G.m, 0, G.m.n); else if (it.armor && !P.armor[it.slot]) tg = [[G.armor, it.slot]];
    if (tg) stackInto(s, tg);
    if (s.n === before && !G.chest) stackInto(s, gn === 'bar' ? rng(G.bag, 0, 27) : rng(G.bar, 0, 9));
  } else { const n0 = s.n; stackInto(s, [...rng(G.bar, 0, 9), ...rng(G.bag, 0, 27)]); if (s.n < n0) tookFrom(gn, s); }
  if (!s.n) g.set(i, null);
}
function slotClick(gn, i, right, shift) {
  if (gn === 'out') return takeOutput(shift);
  if (gn === 'trash') { if (P.cursor) { P.cursor = null; sfx('break', null); } return renderInv(); }
  const G = grids(), g = G[gn]; if (!g) return;
  const s = g.get(i), c = P.cursor;
  if (shift && s) { quickMove(G, gn, i); return renderInv(); }
  if (c && g.ok && !g.ok(c, i)) {
    if (s && s.id === c.id && c.n + s.n <= maxStack(c.id)) { c.n += s.n; g.set(i, null); tookFrom(gn, s); }
    else if (gn === 'armor') toast('Only ' + ['head', 'chest', 'leg', 'foot', 'hand'][i] + ' gear fits here');
    return renderInv();
  }
  if (!c && s) { if (right && s.n > 1) { const h = Math.ceil(s.n / 2); P.cursor = Object.assign({}, s, { n: h }); s.n -= h; } else { P.cursor = s; g.set(i, null); } tookFrom(gn, P.cursor); }
  else if (c && !s) { const k = right ? 1 : Math.min(c.n, lim(g, i, c.id)); g.set(i, Object.assign({}, c, { n: k })); c.n -= k; if (c.n <= 0) P.cursor = null; }
  else if (c && s) {
    if (c.id === s.id && maxStack(s.id) > 1) { const m = Math.min(right ? 1 : c.n, lim(g, i, s.id) - s.n); if (m > 0) { s.n += m; c.n -= m; } if (c.n <= 0) P.cursor = null; }
    else if (c.n <= lim(g, i, c.id)) { g.set(i, c); P.cursor = s; tookFrom(gn, s); }
  }
  if (P.cursor) P.known.add(P.cursor.id);
  renderInv();
}
function spread(d) {
  const G = grids(), c = P.cursor; if (!c) return renderInv();
  const ok = d.list.filter(([gn, i]) => { const g = G[gn], s = g && g.get(i); return g && (!s || s.id === c.id) && (!g.ok || g.ok(c, i)); });
  if (!ok.length) return renderInv();
  const each = d.right ? 1 : Math.max(1, Math.floor(c.n / ok.length));
  for (const [gn, i] of ok) { if (c.n <= 0) break; const g = G[gn], s = g.get(i), k = Math.min(each, lim(g, i, c.id) - (s ? s.n : 0), c.n); if (k <= 0) continue; if (s) s.n += k; else g.set(i, Object.assign({}, c, { n: k })); c.n -= k; }
  if (c.n <= 0) P.cursor = null; renderInv();
}
function swapHot(n) {
  if (!hover || hover[0] === 'out' || hover[0] === 'trash') return; const G = grids(), g = G[hover[0]], i = hover[1]; if (!g) return;
  if (hover[0] === 'bar' && i === n) return; const a = g.get(i), b = P.inv[n];
  if (b && ((g.ok && !g.ok(b, i)) || b.n > lim(g, i, b.id))) return;
  g.set(i, b || null); P.inv[n] = a || null; tookFrom(hover[0], a); renderInv();
}
// crafting grid: shapeless, each filled slot counts as one item
function gridStations() { return station === 'bench' ? ['hand', 'bench'] : station === 'chem' ? ['chem'] : ['hand']; }
function craftMatch() {
  const g = invCtx.grid; if (!g || invCtx.m || invCtx.chest) return null; const cnt = new Map();
  for (const s of g) if (s) cnt.set(s.id, (cnt.get(s.id) || 0) + 1); if (!cnt.size) return null;
  const sts = gridStations(), all = RECIPES.filter(r => sts.includes(r.st) && r.ins.length === cnt.size && r.ins.every(([id, n]) => cnt.get(id) === n));
  // several recipes can share the same materials: the one picked in the recipe book wins, so every recipe can be made
  return all.length > 1 && invCtx.want && all.includes(invCtx.want) ? invCtx.want : all[0] || null;
}
function craftAlts(r) { const g = invCtx.grid; if (!r || !g) return []; const cnt = new Map(); for (const s of g) if (s) cnt.set(s.id, (cnt.get(s.id) || 0) + 1); const sts = gridStations();
  return RECIPES.filter(q => q !== r && sts.includes(q.st) && q.ins.length === cnt.size && q.ins.every(([id, n]) => cnt.get(id) === n)); }
function craftOnce(r) { const g = invCtx.grid; for (let i = 0; i < g.length; i++) if (g[i] && --g[i].n <= 0) g[i] = null; P.known.add(r.out); objEvent('craft', r.out); }
function canFit(id, n) { const ms = maxStack(id); let room = 0; for (const s of P.inv) room += !s ? ms : s.id === id ? ms - s.n : 0; return room >= n; }
function takeOutput(shift) {
  const r = craftMatch(); if (!r) return; const d0 = maxDur(ITEMS[r.out]) || undefined;
  if (shift) { let made = 0; while (craftMatch() === r && made < 64) { if (!canFit(r.out, r.n)) { toast('Bag full'); break; } craftOnce(r); addItem(r.out, r.n, d0); made++; } if (made) { sfx('craft'); toast('Made ' + ITEMS[r.out].name + (r.n * made > 1 ? ' x' + r.n * made : '')); } }
  else { const c = P.cursor; if (c && (c.id !== r.out || c.n + r.n > maxStack(r.out))) return; craftOnce(r); if (c) c.n += r.n; else P.cursor = { id: r.out, n: r.n, dur: d0 }; sfx('craft'); }
  renderInv();
}
function fillGrid(r, many) {
  returnGrid(); invCtx.want = r; const g = invCtx.grid, need = r.ins.reduce((a, [, n]) => a + n, 0);
  if (need > g.length) return toast('Needs a 3 by 3 grid. Use a workbench');
  const free = R().unlimited; let per = 1;
  if (many) per = Math.max(1, Math.min(...r.ins.map(([id, n]) => free ? 64 : Math.floor(countItem(id) / n)), ...r.ins.map(([id]) => maxStack(id))));
  if (!free && !r.ins.every(([id, n]) => countItem(id) >= n * per)) { toast('Missing materials'); return renderInv(); }
  let k = 0; for (const [id, n] of r.ins) for (let j = 0; j < n; j++) { if (!free) removeItem(id, per); g[k++] = { id, n: per }; }
  renderInv();
}
const outSlot = () => { const r = craftMatch(); return `<div class="slot big out${r ? ' ready' : ''}" data-g="out" data-i="0" title="Result">${r ? slotHTML({ id: r.out, n: r.n }) : ''}</div>`; };
function gearStats() { // totals of everything worn: armor value, weight, cold and heat resistance, bonuses
  const g = { armor: 0, weight: 0, cold: 0, heat: 0, cool: 0, stam: 0, dmg: 0 };
  for (const s of P.armor || []) if (s) { const it = ITEMS[s.id]; g.armor += it.armor; g.weight += it.weight; g.cold += it.cold; g.heat += it.heat; g[it.bonus] += it.bonusN; }
  g.weight = Math.round(g.weight * 10) / 10; g.cls = g.weight > 18 ? 'Heavy' : g.weight > 8 ? 'Medium' : 'Light'; return g;
}
function armorPct() { const a = gearStats().armor; return Math.round(Math.min(.8, a / (a + 160)) * 100); } // more armor always helps, with diminishing returns
const BONUS_TXT = { cool: '% less thirst', stam: '% stamina regen', dmg: '% melee damage' };
function resBar(n) { const c = Math.max(-5, Math.min(5, n)); return '<i class="rb">' + Array.from({ length: 5 }, (_, i) => `<b class="${i < Math.abs(c) ? (c < 0 ? 'neg' : 'on') : ''}"></b>`).join('') + '</i>'; }
function gearHTML(it) { // stat lines for one piece
  const best = it.cold - it.heat >= 3 ? 'Best in cold' : it.heat - it.cold >= 2 ? 'Best in heat' : 'Best in mild weather';
  return `<div class="gs"><span>${it.wclass} · ${['Head', 'Chest', 'Legs', 'Feet', 'Hands'][it.slot]}</span><span>Armor <b>${it.armor}</b> · Weight <b>${it.weight}</b></span><span class="c">Cold ${resBar(it.cold)} ${it.cold > 0 ? '+' : ''}${it.cold}</span><span class="h">Heat ${resBar(it.heat)} ${it.heat > 0 ? '+' : ''}${it.heat}</span><span>+${it.bonusN}${BONUS_TXT[it.bonus]}</span><span>${best}</span></div>`;
}
function renderTop() {
  const G = grids(); let h = '';
  const S = (gn, i, ph) => { const s = G[gn].get(i), gh = !s && gn === 'craft' && ghostAt(i); return `<div class="slot${!s && ph ? ' ghost' : ''}" data-g="${gn}" data-i="${i}"${ph ? ` data-ph="${ph}"` : ''}>${gh ? `<img class="ghi" src="${itemIcon(gh)}" alt="">` : slotHTML(s)}</div>`; };
  const N = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  if (invCtx.chest) h = `<h3>Chest</h3><div class="sgrid">${N(G.chest.n, i => S('chest', i))}</div>`;
  else if (invCtx.m) {
    const m = invCtx.m;
    if (m.t === 'pot') h = potUI(m, S, N);
    else if (m.t === 'kiln') { const fl = m.burnMax ? m.burn / m.burnMax : 0, r = m.s[0] && SMELT[m.s[0].id], pr = r ? m.prog / r[2] : 0;
      h = `<h3>Forge</h3><div class="forge"><div class="fcol">${S('m', 0, 'Input')}<div class="flame"><i style="height:${fl * 100}%"></i></div>${S('m', 1, 'Fuel')}</div><div class="parr"><i style="width:${pr * 100}%"></i></div>${S('m', 2).replace('class="slot', 'class="slot big')}</div><p class="note">Top: ore, sand, clay, cobble, logs or raw meat. Bottom: fuel, such as coal, logs, planks or sticks.</p>`; }
    else { const T = m.t === 'fire' ? COOK : DRY, rate = m.t === 'rack' ? rackRate(m) : 1;
      h = `<h3>${m.t === 'fire' ? 'Campfire' : 'Meat drying rack'}</h3><div class="mrow">${N(4, i => { const s = m.s[i], r = s && T[s.id]; return `<div class="mcell">${S('m', i, m.t === 'fire' ? 'Food' : 'Meat')}<div class="tbar"><i style="width:${r ? m.tm[i] / r[1] * 100 : s ? 100 : 0}%"></i></div></div>`; })}</div>`
        + `<p class="note">${m.t === 'fire' ? 'Cooks raw meat, and slowly chars logs into coal. Stand close to keep warm.' : rate > 1 ? 'Drying fast in the sun.' : rate < 1 ? 'Rain is slowing the drying.' : 'Raw meat turns into jerky. It dries faster in open sun.'}</p>`; }
  } else if (CRAFT_N[station]) h = `<h3>${STATIONS[station]}</h3><div class="cg"><div class="g3">${N(9, i => S('craft', i))}</div><span class="arr">&#10140;</span>${outSlot()}</div>${craftLine()}`;
  else h = `<div class="pl"><div class="armc">${N(5, i => S('armor', i, ['Head', 'Chest', 'Legs', 'Feet', 'Hands'][i]))}</div><canvas id="pview" width="64" height="112"></canvas><div class="offc">${S('off', 0, 'Off hand')}</div><div class="cg"><div class="g2">${N(4, i => S('craft', i))}</div><span class="arr">&#10140;</span>${outSlot()}</div></div>${(g => `<div class="gtot">Armor <b>${g.armor}</b> (blocks ${armorPct()}%) · ${g.cls} <b>${g.weight}</b> · Cold ${resBar(Math.round(g.cold / 4))} +${g.cold} · Heat ${resBar(Math.round(g.heat / 3))} ${g.heat >= 0 ? '+' : ''}${g.heat}${g.dmg ? ' · +' + g.dmg + '% damage' : ''}${g.stam ? ' · +' + g.stam + '% stamina' : ''}${g.cool ? ' · ' + g.cool + '% less thirst' : ''}</div>`)(gearStats())}<p class="note">Wear gear in the five slots on the left. Hide keeps you warm, woven fiber keeps you cool, metal protects most but is heavy and hot. Off hand: a torch there lights your way.</p>`;
  $('topBox').innerHTML = h; const cv = $('pview'); if (cv) drawPlayerView(cv);
}
function drawPlayerView(cv) {
  const x = cv.getContext('2d'), u = 4; x.clearRect(0, 0, cv.width, cv.height);
  const F = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a * u, b * u, w * u, h * u); };
  F('#3f6fa0', 0, 8, 4, 7); F('#3f6fa0', 12, 8, 4, 7); F('#d8a27a', 0, 15, 4, 3); F('#d8a27a', 12, 15, 4, 3);
  F('#d8a27a', 4, 0, 8, 8); F('#4a3020', 4, 0, 8, 2); F('#4a3020', 4, 2, 1, 2); F('#2a2420', 6, 4, 1, 1); F('#2a2420', 9, 4, 1, 1); F('#b07858', 7, 6, 2, 1);
  F('#3f6fa0', 4, 8, 8, 10); F('#3b3a52', 4, 18, 4, 8); F('#34334a', 8, 18, 4, 8); F('#2a2420', 4, 26, 4, 2); F('#2a2420', 8, 26, 4, 2);
  const col = s => s && { fiber: '#d8c07a', hide: '#a8774a', copper: '#d0773a', iron: '#c8ced4' }[ITEMS[s.id].mat], dk = 'rgba(0,0,0,.25)'; let c;
  if ((c = col(P.armor[0]))) { F(c, 3, 0, 10, 3); F(c, 3, 3, 1, 4); F(c, 12, 3, 1, 4); F(dk, 3, 2, 10, 1); }
  if ((c = col(P.armor[1]))) { F(c, 4, 8, 8, 10); F(c, 0, 8, 4, 4); F(c, 12, 8, 4, 4); F(dk, 7, 9, 2, 8); }
  if ((c = col(P.armor[2]))) { F(c, 4, 18, 8, 7); F(dk, 7, 19, 1, 6); }
  if ((c = col(P.armor[3]))) { F(c, 3, 24, 5, 4); F(c, 8, 24, 5, 4); F(dk, 3, 27, 10, 1); }
  if ((c = col(P.armor[4]))) { F(c, 0, 15, 4, 3); F(c, 12, 15, 4, 3); F(dk, 0, 17, 4, 1); F(dk, 12, 17, 4, 1); }
  const sel = P.inv[P.sel]; if (sel) { const im = new Image(); im.onload = () => { x.imageSmoothingEnabled = false; x.drawImage(im, 9 * u, 13 * u, 9 * u, 9 * u); }; im.src = itemIcon(sel.id); }
}
function renderInv() {
  const G = grids(), S = (gn, i) => `<div class="slot" data-g="${gn}" data-i="${i}">${slotHTML(G[gn].get(i))}</div>`;
  $('bagGrid').innerHTML = Array.from({ length: 27 }, (_, i) => S('bag', i)).join('');
  $('barGrid').innerHTML = Array.from({ length: 9 }, (_, i) => S('bar', i)).join('');
  if (showCat()) renderCat(); else $('topBox').classList.remove('hide');
  renderTop();
  const cu = $('cursor'); if (P.cursor) { cu.classList.remove('hide'); cu.innerHTML = slotHTML(P.cursor); } else cu.classList.add('hide');
  renderBook(); invDirty();
}
function bookTimes(T, unit) { return Object.entries(T).map(([a, r]) => `<div class="rec info"><img src="${itemIcon(+a)}" alt=""><span class="arr2">&#10140;</span><img src="${itemIcon(r[0])}" alt=""><div class="nm">${ITEMS[r[0]].name}<small>from ${ITEMS[+a].name.toLowerCase()}, ${r[r.length - 1]} s${unit || ''}</small></div></div>`).join(''); }
// recipe book helpers: material chips (green when you have enough), the faint preview in the grid, and a line saying what the grid makes
function ingHTML(r, have) { return '<span class="ings">' + r.ins.map(([id, n]) => { const h = have(id), ok = R().unlimited || h >= n; return `<span class="ing${ok ? '' : ' miss'}" title="${ITEMS[id].name}"><img src="${itemIcon(id)}" alt="">${n}<em>${ITEMS[id].name}${R().unlimited ? '' : ' ' + Math.min(h, 999) + '/' + n}</em></span>`; }).join('') + '</span>'; }
function ghostAt(i) { const r = invCtx.ghost; if (!r || invCtx.m || invCtx.chest) return null; const f = r.ins.flatMap(([id, n]) => Array(n).fill(id)); return f[i] || null; }
function craftLine() {
  const r = craftMatch(), g = invCtx.ghost;
  if (r) { const alt = craftAlts(r); return `<p class="note cline">Makes <b>${ITEMS[r.out].name}${r.n > 1 ? ' x' + r.n : ''}</b>. Take it from the result slot, or Shift-click it to make as many as you can.${alt.length ? ' The same materials also make ' + alt.map(q => ITEMS[q.out].name).join(', ') + ': pick it in the recipe book to switch.' : ''}</p>`; }
  if (g) return `<p class="note cline">Preview: <b>${ITEMS[g.out].name}</b> needs ${g.ins.map(([id, n]) => n + ' ' + ITEMS[id].name.toLowerCase()).join(', ')}${g.st !== 'hand' && !gridStations().includes(g.st) ? ' at a ' + STATIONS[g.st].toLowerCase() : ''}. Pick a green recipe to fill the grid for you.</p>`;
  return '<p class="note cline">Put materials in the grid, or pick a recipe in the book on the right to fill it. Grey recipes show what you still need.</p>';
}
function potBook() { return POT_R.map(r => `<div class="rec info"><img src="${itemIcon(I[r[0]])}" alt=""><div class="nm">${ITEMS[I[r[0]]].name}${r[1] > 1 ? ' x' + r[1] : ''}<small>${Object.entries(r[3]).map(([k, n]) => (n > 1 ? n + ' ' : '') + POT_NAME(k)).join(', ')}, a water bucket and fuel, ${r[2]} s</small></div></div>`).join(''); }
function renderBook() {
  const box = $('recipes'), q = ($('bookQ').value || '').toLowerCase();
  if (invCtx.chest) { box.innerHTML = ''; return; }
  if (invCtx.m) {
    const m = invCtx.m;
    box.innerHTML = m.t === 'kiln' ? bookTimes(SMELT) + `<h4>Fuel</h4>` + Object.entries(FUEL).map(([a, f]) => `<div class="rec info"><img src="${itemIcon(+a)}" alt=""><div class="nm">${ITEMS[+a].name}<small>smelts ${f} item${f === 1 ? '' : 's'}</small></div></div>`).join('')
      : m.t === 'pot' ? potBook()
      : bookTimes(m.t === 'fire' ? COOK : DRY, m.t === 'rack' ? ' in shade, half that in sun' : '');
    return;
  }
  const sts = gridStations(), have = id => countItem(id) + (invCtx.grid || []).reduce((a, s) => a + (s && s.id === id ? s.n : 0), 0);
  const list = RECIPES.filter(r => sts.includes(r.st) && (!q || ITEMS[r.out].name.toLowerCase().includes(q)));
  box.innerHTML = list.map(r => {
    const known = R().unlimited || r.ins.some(([id]) => P.known.has(id)) || P.known.has(r.out);
    if (!known) return `<div class="rec no lock" data-r="${RECIPES.indexOf(r)}"><img src="${itemIcon(r.out)}" style="filter:brightness(0)" alt=""><div class="nm">Undiscovered recipe<small>Find one of these to unlock it</small>${ingHTML(r, have)}</div></div>`;
    const ok = R().unlimited || r.ins.every(([id, n]) => have(id) >= n);
    return `<div class="rec ${ok ? 'ok' : 'no'}" data-r="${RECIPES.indexOf(r)}"><img src="${itemIcon(r.out)}" alt=""><div class="nm">${ITEMS[r.out].name + (r.n > 1 ? ' x' + r.n : '')}<small>${r.st === 'hand' ? 'By hand, or at any workbench' : 'At a ' + STATIONS[r.st].toLowerCase()}</small>${ingHTML(r, have)}${ITEMS[r.out].armor ? gearHTML(ITEMS[r.out]) : ''}</div></div>`;
  }).join('') || '<p class="note">Nothing to make here yet.</p>';
}
function renderCat() {
  const tabs = [...CAT_TABS, 'Search', 'Bag'], bag = invTab === 'Bag';
  $('ctabs').innerHTML = tabs.map(t => `<button data-t="${t}" class="${t === invTab ? 'on' : ''}">${t}</button>`).join('') + `<div class="slot trash" data-g="trash" data-i="0" title="Trash: put an item here to delete it"></div>`;
  $('catQ').classList.toggle('hide', invTab !== 'Search'); $('catGrid').classList.toggle('hide', bag); $('topBox').classList.toggle('hide', !bag);
  if (bag) return;
  const q = ($('catQ').value || '').toLowerCase();
  $('catGrid').innerHTML = ITEMS.filter(it => !it.hidden && (invTab === 'Search' ? it.name.toLowerCase().includes(q) : itemCat(it) === invTab)).map(it => `<div class="slot" data-c="${it.id}" title="${it.name}"><img src="${itemIcon(it.id)}" alt=""></div>`).join('');
}
function itemTip(s) {
  const it = ITEMS[s.id]; let t = it.name;
  if (it.armor) return '<b>' + it.name + '</b>' + gearHTML(it) + (s.dur !== undefined ? `<div class="gs"><span>Durability ${s.dur} / ${it.adur}</span></div>` : '');
  else if (it.food) t += ' (food, ' + it.food.hunger + ' hunger)'; else if (it.use === 'fx') t += ' (' + { stam: 'endless stamina for 3 minutes', warm: 'keeps you warm for 3 minutes', night: 'see in the dark for 3 minutes' }[it.fx] + ')';
  else if (it.use === 'heal') t += ' (heals ' + it.heal + ')'; else if (FUEL[s.id]) t += ' (fuel)';
  return t;
}
function setupInvUI() {
  const inv = $('inv'), slotOf = e => { const d = e.target.closest && e.target.closest('[data-g]'); return d ? [d.dataset.g, +d.dataset.i] : null; };
  const mark = t => { const d = inv.querySelector(`[data-g="${t[0]}"][data-i="${t[1]}"]`); if (d) d.classList.add('dragon'); };
  inv.addEventListener('mousedown', e => {
    const t = slotOf(e); if (!t) return; e.preventDefault(); const right = e.button === 2;
    if (P.cursor && !e.shiftKey && t[0] !== 'out' && t[0] !== 'trash') { drag = { right, list: [t] }; mark(t); return; }
    slotClick(t[0], t[1], right, e.shiftKey);
  });
  inv.addEventListener('mouseover', e => {
    const t = slotOf(e); hover = t; if (!drag || !t || !P.cursor || drag.list.some(([g, i]) => g === t[0] && i === t[1])) return;
    if (!['bar', 'bag', 'chest', 'craft', 'm', 'armor', 'off'].includes(t[0])) return;
    const g = grids()[t[0]], s = g && g.get(t[1]); if (g && (!s || s.id === P.cursor.id) && (!g.ok || g.ok(P.cursor, t[1]))) { drag.list.push(t); mark(t); }
  });
  addEventListener('mouseup', () => { if (!drag) return; const d = drag; drag = null; if (game.state !== 'ui') return; if (d.list.length === 1) slotClick(d.list[0][0], d.list[0][1], d.right, false); else spread(d); });
  inv.addEventListener('contextmenu', e => e.preventDefault());
  inv.addEventListener('mousemove', e => { const t = slotOf(e), tip = $('tip'); const g = t && grids()[t[0]], s = g && g.get(t[1]); if (s) { tip.innerHTML = itemTip(s); tip.style.left = e.clientX + 14 + 'px'; tip.style.top = e.clientY + 10 + 'px'; tip.classList.remove('hide'); } else tip.classList.add('hide'); });
  inv.addEventListener('mouseleave', () => { $('tip').classList.add('hide'); hover = null; });
  // phones: tap = click, long press = split (right click), double tap = quick move
  let lp = null, lastTap = null;
  inv.addEventListener('touchstart', e => {
    const t = slotOf(e); if (!t) return; e.preventDefault(); const p = e.touches[0];
    lp = { t, x: p.clientX, y: p.clientY, fired: false }; const me = lp;
    me.tm = setTimeout(() => { if (lp !== me) return; me.fired = true; slotClick(t[0], t[1], true, false); if (navigator.vibrate) navigator.vibrate(12); }, 430);
  }, { passive: false });
  inv.addEventListener('touchmove', e => { if (lp) { const p = e.touches[0]; if (Math.hypot(p.clientX - lp.x, p.clientY - lp.y) > 12) { clearTimeout(lp.tm); lp = null; } } }, { passive: true });
  inv.addEventListener('touchend', e => {
    if (!lp) return; clearTimeout(lp.tm); const { t, fired } = lp; lp = null; if (fired) return; e.preventDefault();
    const now = performance.now();
    if (lastTap && lastTap.g === t[0] && lastTap.i === t[1] && now - lastTap.at < 330 && t[0] !== 'out' && t[0] !== 'trash') {
      lastTap = null; const g = grids()[t[0]];
      if (g && !g.get(t[1]) && P.cursor) { g.set(t[1], P.cursor); P.cursor = null; }
      slotClick(t[0], t[1], false, true);
    } else { lastTap = { g: t[0], i: t[1], at: now }; slotClick(t[0], t[1], false, false); }
  }, { passive: false });
  $('recipes').addEventListener('click', e => { const d = e.target.closest('.rec.ok'); if (d) { invCtx.ghost = null; fillGrid(RECIPES[+d.dataset.r], e.shiftKey); return; } const g = e.target.closest('.rec[data-r]'); if (g) { invCtx.ghost = RECIPES[+g.dataset.r]; renderInv(); } });
  $('bookQ').addEventListener('input', renderBook);
  $('catQ').addEventListener('input', renderCat);
  $('ctabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { invTab = b.dataset.t; renderCat(); renderTop(); } });
  $('catGrid').addEventListener('click', e => { const d = e.target.closest('[data-c]'); if (!d) return; const id = +d.dataset.c; const it = ITEMS[id]; if (P.cursor && P.cursor.id !== id) { P.cursor = null; } else { P.cursor = { id, n: e.shiftKey || !P.cursor ? it.stack : Math.min(it.stack, P.cursor.n + 1), dur: maxDur(it) || undefined }; } P.known.add(id); if (it.block !== undefined && BLOCKS[it.block].opaque) P.brushMat = it.block; renderInv(); });
  addEventListener('mousemove', e => { const c = $('cursor'); c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (!t) return; const c = $('cursor'); c.style.left = t.clientX + 'px'; c.style.top = (t.clientY - 30) + 'px'; }, { passive: true });
  addEventListener('touchstart', e => { const t = e.touches[0]; if (!t || game.state !== 'ui') return; const c = $('cursor'); c.style.left = t.clientX + 'px'; c.style.top = (t.clientY - 30) + 'px'; }, { passive: true });
  $('bInvClose').addEventListener('click', closeInv);
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; const box = $('toasts'); box.appendChild(d); let q; while ((q = box.querySelectorAll('.toast')).length > 4) q[0].remove(); setTimeout(() => d.remove(), 2700); }

// ---------- controllers (PS5 DualSense first, any standard gamepad, Bluetooth or USB) ----------
// Standard Gamepad API layout. In play: left stick moves, right stick looks, R2 mines and attacks, L2 uses and places,
// Cross jumps, Circle sneaks (flies down), L3 sprints, R3 dodges (picks the block you look at in creative), L1/R1 change hotbar slot,
// Triangle opens the bag, Square drops one item, D-pad up swaps hands, left rotates logs, right changes build shape,
// down toggles flying in creative, Options pauses. In menus and the bag the left stick or D-pad moves a pointer,
// Cross clicks, Square right-clicks (split a stack), the right stick scrolls, Circle or Triangle closes. A button still held when a menu closes does nothing until you let it go,
// so the Circle press that closes a chest never sneaks or dodges.
const PAD = { mx: 0, mz: 0, jump: false, down: false, sprint: false, mine: false, on: false, idx: -1, ps: false, prev: [], cx: 0, cy: 0, cur: null, useT: 0, name: '', last: 0, el: null };
const DEAD = .16;
const stick = (x, y) => { const m = Math.hypot(x, y); if (m < DEAD) return [0, 0]; const k = Math.min(1, (m - DEAD) / (1 - DEAD)) / m; return [x * k, y * k]; };
const PAD_LBL = { ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'], xb: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'] };
function padLabel(i) { return PAD_LBL[PAD.ps ? 'ps' : 'xb'][i]; }
// ----- controllers that the browser can't map: a PS5 DualSense or PS4 pad over Bluetooth can come through with mapping ""
// and its raw layout (face buttons in another order, triggers and right stick on other axes, the d-pad as a hat axis).
// navigator.getGamepads is wrapped once so every part of the game sees the standard layout. PAD.err keeps the last pad error.
const PADRAW = navigator.getGamepads ? navigator.getGamepads.bind(navigator) : null;
function padStd(p) {
  if (!p || p.mapping === 'standard') return p;
  const B = p.buttons || [], A = p.axes || [], btn = i => B[i] || { pressed: false, value: 0 }, mk = (on, v) => ({ pressed: !!on, touched: !!on, value: v == null ? (on ? 1 : 0) : v });
  const ps = padIsPS(p.id), out = new Array(17);
  if (ps && A.length >= 6) {
    // raw PlayStation HID: 0 Square 1 Cross 2 Circle 3 Triangle 4 L1 5 R1 6 L2 7 R2 8 Create 9 Options 10 L3 11 R3 12 PS 13 Touchpad
    const t = i => (A[i] + 1) / 2, ord = [1, 2, 0, 3, 4, 5];
    ord.forEach((r, k) => out[k] = btn(r));
    out[6] = mk(B[6] && B[6].pressed || t(3) > .5, Math.max(B[6] ? B[6].value : 0, t(3))); out[7] = mk(B[7] && B[7].pressed || t(4) > .5, Math.max(B[7] ? B[7].value : 0, t(4)));
    out[8] = btn(8); out[9] = btn(9); out[10] = btn(10); out[11] = btn(11); out[16] = btn(12);
    const h = A.length > 9 ? A[9] : 9, dir = h > 1.1 ? -1 : Math.round((h + 1) * 3.5) % 8; // hat: 0 up, then clockwise; out of range when released
    out[12] = mk(dir === 7 || dir === 0 || dir === 1); out[15] = mk(dir >= 1 && dir <= 3); out[13] = mk(dir >= 3 && dir <= 5); out[14] = mk(dir >= 5 && dir <= 7);
    return { id: p.id, index: p.index, connected: p.connected !== false, mapping: 'standard', timestamp: p.timestamp, axes: [A[0] || 0, A[1] || 0, A[2] || 0, A[5] || 0], buttons: out, vibrationActuator: p.vibrationActuator, raw: true };
  }
  for (let i = 0; i < 17; i++) out[i] = btn(i); // any other unmapped pad: keep its order and fill the gaps so nothing reads past the end
  return { id: p.id, index: p.index, connected: p.connected !== false, mapping: 'standard', timestamp: p.timestamp, axes: [A[0] || 0, A[1] || 0, A[2] || 0, A[3] || 0], buttons: out, vibrationActuator: p.vibrationActuator, raw: true };
}
if (PADRAW) try { Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => Array.from(PADRAW(), p => p ? padStd(p) : null) }); } catch (e) { console.warn('pad shim', e); }
function padErr(e) { const m = String(e && e.message || e); if (PAD.err !== m) { PAD.err = m; console.error('controller:', e); } }
// Settings > Controller check: every controller the browser sees, with its name and layout, refreshed while Settings is open
function padCheck() {
  const el = document.getElementById('padCheck'); if (!el) return;
  const list = PADRAW ? Array.from(PADRAW()).filter(Boolean) : [];
  el.innerHTML = '<b>Controller check</b><br>' + (PAD.on ? '<b style="color:#7dff9a">Connected to the game: ' + PAD.name + '</b><br>' : '<b style="color:#ffb36a">No controller connected to the game</b><br>') + (list.length ? list.map(p => '#' + p.index + ' ' + String(p.id).replace(/[<>&]/g, '').slice(0, 80) + '<br>layout: ' + (p.mapping || 'not mapped (fixed by the game)') + ', ' + p.buttons.length + ' buttons, ' + p.axes.length + ' axes' + (p.index === PAD.idx && PAD.on ? ', in use' : '')).join('<br>')
    : 'No controller seen yet. Press a button on it while this window is in front.') + (PAD.err ? '<br>Last controller error: ' + PAD.err.replace(/[<>&]/g, '').slice(0, 120) : '');
}
setInterval(() => { const s = document.getElementById('settings'); if (s && !s.classList.contains('hide')) padCheck(); }, 500);
function padIsPS(id) { return /dualsense|dualshock|playstation|wireless controller|054c/i.test(id || ''); }
function padHelp() {
  const el = document.getElementById('padHelp'); if (!el) return; if (!PAD.on) { el.innerHTML = ''; return; }
  const L = padLabel, rows = [['Left stick', 'Move'], ['Right stick', 'Look'], [L(7), 'Mine and attack'], [L(6), 'Use and place'], [L(0), 'Jump (twice to fly in creative)'], [L(1), 'Sneak or fly down, and closes menus'], [L(10), 'Sprint'], [L(11), 'Dodge (creative: pick the block you look at)'], [L(4) + ' ' + L(5), 'Hotbar slot'], [L(3), 'Bag and crafting'], [L(8), 'Journal'], [L(2), 'Drop one item'], ['D-pad', 'Up swap hands, left rotate logs, right build shape, down fly'], ['Holding a brush', 'D-pad right next brush, up and down size, ' + L(4) + ' ' + L(5) + ' detail'], [L(9), 'Pause'], ['In menus', 'D-pad jumps between buttons, sliders, lists and slots, left and right change a slider or list. Stick moves the pointer, ' + L(0) + ' clicks, ' + L(2) + ' right-clicks, ' + L(1) + ' goes back'], ['In the bag', 'Hold ' + L(0) + ' to send to the hotbar, press ' + L(0) + ' twice for an empty slot, ' + L(3) + ' moves across, ' + L(5) + ' moves all of a kind']];
  el.innerHTML = '<p class="note">' + PAD.name + ' connected</p>' + rows.map(r => '<kbd>' + r[0] + '</kbd><span>' + r[1] + '</span>').join('');
}
function padRumble(strong, weak, ms) {
  if (!PAD.on) return; try { const g = navigator.getGamepads()[PAD.idx], a = g && g.vibrationActuator; if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => { }); } catch (e) { }
}
function padConnect(g) {
  PAD.on = true; PAD.idx = g.index; PAD.ps = padIsPS(g.id); PAD.name = PAD.ps ? 'PlayStation controller' : 'Controller'; PAD.prev = []; document.body.classList.add('pad');
  toast(PAD.name + ' connected'); padHelp(); padRumble(.3, .3, 120);
}
function padDrop() { PAD.on = false; PAD.idx = -1; PAD.mx = PAD.mz = 0; PAD.jump = PAD.down = PAD.mine = PAD.sprint = false; document.body.classList.remove('pad'); if (PAD.el) PAD.el.style.display = 'none'; padHelp(); }
addEventListener('touchstart', () => { if (document.body.classList.contains('pad')) document.body.classList.remove('pad'); }, { passive: true });
addEventListener('gamepadconnected', e => { if (!PAD.on) padConnect(e.gamepad); });
addEventListener('gamepaddisconnected', e => { if (e.gamepad.index === PAD.idx) { padDrop(); toast('Controller disconnected'); if (game.state === 'play') pauseGame(); } });
function padCursor(show) {
  if (!PAD.el) { PAD.el = document.createElement('div'); PAD.el.id = 'padCur'; document.body.appendChild(PAD.el); PAD.cx = innerWidth / 2; PAD.cy = innerHeight / 2; }
  PAD.el.style.display = show ? '' : 'none'; if (show) PAD.el.style.transform = `translate(${PAD.cx}px,${PAD.cy}px)`;
}
function padFire(type, button) {
  const t = document.elementFromPoint(PAD.cx, PAD.cy); if (!t) return null;
  const o = { bubbles: true, cancelable: true, clientX: PAD.cx, clientY: PAD.cy, button, buttons: button === 2 ? 2 : 1, view: window };
  t.dispatchEvent(new MouseEvent(type, o)); return t;
}
function padClick(button) {
  const t = padFire('mousedown', button); if (!t) return; padFire('mouseup', button);
  if (button === 0) {
    if (t.tagName === 'SELECT') { t.selectedIndex = (t.selectedIndex + 1) % t.options.length; t.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (t.tagName === 'INPUT' && t.type === 'checkbox') { t.checked = !t.checked; t.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (t.tagName === 'INPUT' && t.type !== 'range') { t.focus(); return; }
    t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: PAD.cx, clientY: PAD.cy, view: window }));
  } else t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: PAD.cx, clientY: PAD.cy, button: 2, view: window }));
}
function padSlide(dir) { const t = document.elementFromPoint(PAD.cx, PAD.cy); if (t && t.tagName === 'INPUT' && t.type === 'range') { t.value = clamp(+t.value + dir * (+t.step || .05), +t.min, +t.max); t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); return true; } return false; }
function pollPad(dt) {
  if (!navigator.getGamepads) return;
  const pads = navigator.getGamepads(); let g = PAD.idx >= 0 ? pads[PAD.idx] : null;
  if (!g) { for (const p of pads) if (p && p.connected) { padConnect(p); g = p; break; } if (!g) { if (PAD.on) padDrop(); return; } }
  const st = game.state, playing = (st === 'play' || st === 'spectate') && !P.dead;
  const down = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > .5));
  if (!playing) PAD.hush = g.buttons.map((x, i) => down(i)); else if (PAD.hush) PAD.hush = PAD.hush.some(Boolean) ? PAD.hush.map((h, i) => h && down(i)) : null;
  const b = i => down(i) && !(playing && PAD.hush && PAD.hush[i]), hit = i => b(i) && !PAD.prev[i];
  const [lx, ly] = stick(g.axes[0] || 0, g.axes[1] || 0), [rx, ry] = stick(g.axes[2] || 0, g.axes[3] || 0);
  const any = g.buttons.some(x => x && x.pressed) || lx || ly || rx || ry;
  if (any) { PAD.last = performance.now(); if (!document.body.classList.contains('pad')) document.body.classList.add('pad'); audioInit(); }
  PAD.mx = PAD.mz = 0; PAD.jump = PAD.down = PAD.mine = PAD.sprint = false;
  if (playing) {
    padCursor(false);
    PAD.mx = lx; PAD.mz = -ly; PAD.jump = b(0); PAD.down = b(1); PAD.mine = b(7);
    if (hit(10)) PAD.sprintOn = !PAD.sprintOn; if (ly > -.3) PAD.sprintOn = false; PAD.sprint = !!PAD.sprintOn;
    const curve = v => Math.sign(v) * Math.pow(Math.abs(v), 1.6), sp = 3.2 * (settings.padSens || 1);
    P.yaw -= curve(rx) * sp * dt; P.pitch = clamp(P.pitch - (settings.inv ? -1 : 1) * curve(ry) * sp * .75 * dt, -1.55, 1.55);
    if (b(6)) { PAD.useT -= dt; if (hit(6) || PAD.useT <= 0) { mouse.rPress = true; PAD.useT = .28; } } else PAD.useT = 0;
    if (hit(11)) { if (R().damage) cbDodge(); else mouse.mPress = true; }
    const hb = heldItem() && heldItem().brush;
    if (hb) { if (hit(15)) nextBrush(1); if (hit(12)) brushSize(1); if (hit(13)) brushSize(-1); if (hit(4)) brushDetail(-1); if (hit(5)) brushDetail(1); }
    else { if (hit(4)) { P.sel = (P.sel + 8) % 9; invDirty(); } if (hit(5)) { P.sel = (P.sel + 1) % 9; invDirty(); } }
    if (hit(3)) openInv({}); if (hit(2)) dropHeld(false);
    if (hit(12) && !hb) swapHands();
    if (hit(14)) { P.rot = (P.rot + 1) % 3; toast('Log direction: ' + ['up', 'east-west', 'north-south'][P.rot]); }
    if (hit(15) && !hb) { P.shape = (P.shape + 1) % SHAPES.length; toast('Build shape: ' + SHAPES[P.shape]); }
    if (hit(13) && !hb && R().fly) { P.fly = !P.fly; toast(P.fly ? 'Flying' : 'Walking'); }
    if (hit(9)) pauseGame();
  } else if (any || (PAD.el && PAD.el.style.display !== 'none') || IUI.on) {
    if (padUI(g, b, hit, lx, ly, ry, dt, st)) { PAD.prev = g.buttons.map(x => !!(x && (x.pressed || x.value > .5))); return; }
    // menus, the bag and other screens: a pointer you steer with the stick
    const sp = 900 * dt; let dx = lx, dy = ly; if (b(14)) dx = -1; if (b(15)) dx = 1; if (b(12)) dy = -1; if (b(13)) dy = 1;
    const slid = (hit(14) && padSlide(-1)) || (hit(15) && padSlide(1));
    if (!slid) { PAD.cx = clamp(PAD.cx + dx * sp, 2, innerWidth - 2); PAD.cy = clamp(PAD.cy + dy * sp, 2, innerHeight - 2); }
    padCursor(true);
    if (ry) { const t = document.elementFromPoint(PAD.cx, PAD.cy); let n = t; while (n && n !== document.body && !(n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; if (n && n !== document.body) n.scrollTop += ry * 700 * dt; }
    if (hit(0)) padClick(0); if (hit(2)) padClick(2);
    if (hit(1) || hit(3)) { if (st === 'ui') closeInv(); else if (st === 'pause') $('bResume').click(); }
    if (hit(9) && st === 'pause') $('bResume').click();
  }
  PAD.prev = g.buttons.map(x => !!(x && (x.pressed || x.value > .5)));
}
