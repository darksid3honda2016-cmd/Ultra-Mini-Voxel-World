// ===== Frog, heron, owl and fox: definitions, where they live, and the rideable frog =====
// Loaded after mobs.js. Adds to MOBDEF and wraps a few game functions instead of editing them.
Object.assign(MOBDEF, {
  frog: { name: 'Giant frog', hp: 16, hw: .6, h: 1.1, speed: 2.2, run: 5.2, kind: 'passive', drops: [['raw_meat', 1, 2], ['hide', 0, 1]], col: [0x4f9a34, 0xe8d8a0, 0x101010], snd: 240, tameWith: 'berries' },
  heron: { name: 'Heron', hp: 6, hw: .3, h: 1.3, speed: 1.6, run: 5.0, kind: 'passive', drops: [['raw_meat', 1, 1], ['fiber', 0, 2]], col: [0x2e5a88, 0xe8e8e8, 0xd08a30], snd: 620 },
  owl: { name: 'Owl', hp: 5, hw: .25, h: .6, speed: 1.4, run: 4.4, kind: 'passive', drops: [['raw_meat', 0, 1], ['fiber', 0, 1]], col: [0x7a5a38, 0xd8c098, 0xffc020], snd: 380 },
  fox: { name: 'Fox', hp: 8, hw: .3, h: .7, speed: 2.4, run: 6.6, kind: 'passive', drops: [['raw_meat', 1, 1], ['hide', 1, 1]], col: [0xd0601c, 0xf0f0f0, 0x1a1a1a], snd: 460 },
});
// a plain box shape while a model is still loading, so a new creature is never invisible
const _xMobModel = mobModel;
mobModel = function (type) {
  const r = _xMobModel(type);
  if (!r.anim && !r.g.children.length && MOBDEF[type]) { const d = MOBDEF[type], m = new THREE.MeshLambertMaterial({ color: d.col[0] }); m.userData.base = new THREE.Color(d.col[0]); const b = new THREE.Mesh(mobGeo, m); b.scale.set(d.hw * 2, d.h, d.hw * 2.4); b.position.y = d.h / 2; b.layers.enable(2); r.g.add(b); r.mats.push(m); }
  return r;
};
// ----- where they live: frogs and herons by water, owls in woods at dusk and night, foxes in woods and fields by day
let _xSpawnT = 3;
const _xSpawnTick = spawnTick;
spawnTick = function (dt) {
  _xSpawnTick(dt);
  _xSpawnT -= dt; if (_xSpawnT > 0) return; _xSpawnT = 2.2;
  const w = game.w, cap = MOBILE ? 10 : 16; if (!w || mobs.filter(e => !e.persist).length >= cap) return;
  const ang = Math.random() * 6.283, dist = 14 + Math.random() * 24, x = Math.floor(P.pos.x + Math.cos(ang) * dist), z = Math.floor(P.pos.z + Math.sin(ang) * dist);
  if (!w.loaded(x, z)) return;
  const y = w.topAt(x, z) + 1; if (y < 2 || !canStand(x, y, z)) return;
  const ground = w.get(x, y - 1, z), bio = w.biomeAt(x, z), night = game.dayF < .3, dusk = game.dayF < .4;
  const count = t => mobs.filter(e => e.type === t && !e.tame).length;
  let water = false; for (let dx = -3; dx <= 3 && !water; dx++) for (let dz = -3; dz <= 3; dz++) if (isLiquid(w.get(x + dx, y - 1, z + dz)) || isLiquid(w.get(x + dx, y - 2, z + dz))) { water = true; break; }
  const soft = ground === B.grass || ground === B.sand || ground === B.dirt;
  const opts = [];
  if (water && soft && !night) { if (count('frog') < 2) opts.push('frog'); if (bio !== 'desert' && count('heron') < 2) opts.push('heron'); }
  if ((bio === 'forest' || bio === 'taiga') && dusk && (ground === B.grass || ground === B.snow) && count('owl') < 2) opts.push('owl');
  if (!night && (ground === B.grass || ground === B.snow) && (bio === 'forest' || bio === 'taiga' || bio === 'plains') && count('fox') < 2 && Math.random() < .5) opts.push('fox');
  const t = opts[Math.floor(Math.random() * opts.length)];
  if (t) spawnMob(t, x + .5, y, z + .5);
};
// ----- taming and riding the giant frog
// Feed a wild frog berries (use them while looking at it) until it trusts you. Use a tame frog to climb on.
// Riding: move as usual, jump for a big frog leap, crouch (C) or the down button, or use again, to climb off.
const RIDE = { e: null, jumpWas: false };
function _xHearts(e) { burst(e.pos.x, e.pos.y + e.h + .2, e.pos.z, [255, 90, 120], 8, 1.4, .1, .8); }
function rideOff() { const e = RIDE.e; RIDE.e = null; if (!e) return; P.pos.set(e.pos.x + Math.cos(P.yaw) * (e.hw + .45), e.pos.y + .05, e.pos.z - Math.sin(P.yaw) * (e.hw + .45)); P.vel.set(0, 0, 0); P.peakY = P.pos.y; toast('You climb off the frog'); }
function rideOn(e) { RIDE.e = e; e.vel.set(0, 0, 0); e.state = 'idle'; toast('Riding the frog. Jump to leap, crouch to climb off'); sfx('mob', MOBDEF.frog.snd); }
const _xUseAction = useAction;
const _xLow = d => d.name.toLowerCase();
useAction = function () {
  if (RIDE.e) { rideOff(); return; }
  const e = ix.ent, it = heldItem(), d = e && MOBDEF[e.type];
  if (e && d.tameWith && !P.spectator) {
    if (e.tame) { if (d.ride) { rideOn(e); return; } e.stay = !e.stay; e.home = e.stay ? [e.pos.x, e.pos.y, e.pos.z] : null; _xHearts(e); toast('Your ' + _xLow(d) + (e.stay ? ' will wait here' : ' will follow you')); return; }
    if (it && it.key === d.tameWith) {
      useHeld(); sfx('eat'); e.fed = (e.fed || 0) + 1; _xHearts(e);
      if (game.mode === 'creative' || e.fed >= 3 || Math.random() < .3) { e.tame = true; e.persist = true; e.flee = 0; e.aggro = 0; e.prey = null; e.fearT = 0; e.herd = 0; toast('The ' + _xLow(d) + ' trusts you now. ' + (d.ride ? 'Use it again to ride' : 'Use it to make it wait or follow')); }
      else toast('The ' + _xLow(d) + ' ate the ' + it.name.toLowerCase() + '. Feed it more');
      return;
    }
    if (!(it && it.food)) { toast('Feed it ' + ITEMS[I[d.tameWith]].name.toLowerCase() + ' to tame it'); return; }
  }
  return _xUseAction();
};
const _xInteract = interact;
interact = function (dt) {
  _xInteract(dt);
  const e = ix.ent; if (e && MOBDEF[e.type].tameWith && !RIDE.e) { const d = MOBDEF[e.type]; $('hint').textContent = d.name + (e.tame ? (d.ride ? ' · Use: ride' : e.stay ? ' · Use: follow me' : ' · Use: wait here') : ' · Use with ' + ITEMS[I[d.tameWith]].name.toLowerCase() + ': tame'); }
  if (RIDE.e) $('hint').textContent = 'Crouch or use: climb off';
};
// the frog you ride is not a target for your own swings
const _xPickMob = pickMob;
pickMob = function (o, d, maxT) { const r = RIDE.e; if (!r) return _xPickMob(o, d, maxT); const i = mobs.indexOf(r); if (i >= 0) mobs.splice(i, 1); const h = _xPickMob(o, d, maxT); if (i >= 0) mobs.splice(i, 0, r); return h; };
const _xUpdatePlayer = updatePlayer;
updatePlayer = function (dt) {
  const e = RIDE.e;
  if (e && (P.dead || !mobs.includes(e))) RIDE.e = null;
  if (!RIDE.e) return _xUpdatePlayer(dt);
  const w = game.w, d = MOBDEF[e.type];
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.mx, mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + touch.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const jump = keys.Space || touch.jump, down = keys.KeyC || touch.down;
  if (down) { rideOff(); return false; }
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  const sprint = keys.ShiftLeft || keys.ShiftRight || touch.sprint, spd = sprint ? 7.5 : 4.2;
  const inW = isLiquid(w.get(Math.floor(e.pos.x), Math.floor(e.pos.y + .3), Math.floor(e.pos.z)));
  const tx = (fx * mz + rx * mx) * spd, tz = (fz * mz + rz * mx) * spd, k = Math.min(1, dt * (e.onGround || inW ? 9 : 1.5));
  e.vel.x += (tx - e.vel.x) * k; e.vel.z += (tz - e.vel.z) * k;
  if (inW) { e.vel.y += (1.5 - e.vel.y) * Math.min(1, dt * 4); if (jump) e.vel.y = 6; } // frogs swim
  else { e.vel.y -= 24 * dt; if (jump && !RIDE.jumpWas && e.onGround) { e.vel.y = 11.5; e.vel.x += fx * 3; e.vel.z += fz * 3; sfx('mob', d.snd); } }
  RIDE.jumpWas = jump;
  moveBody(e, dt, false);
  if (Math.hypot(tx, tz) > .1) { let dy = P.yaw - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * 10); }
  if (e.pos.y < -10) { rideOff(); return false; }
  P.pos.set(e.pos.x, e.pos.y + e.h * .72, e.pos.z); P.vel.set(0, 0, 0); P.onGround = true; P.peakY = P.pos.y; P.inWater = false; P.headWater = false;
  return Math.hypot(e.vel.x, e.vel.z) > .5;
};
// ===== Herds, night hunters and tame companions =====
// Deer and boar live in herds that stay together and run as one. Wolves hunt in packs at night: they creep up,
// fan out, then rush; they keep clear of firelight and back off when badly hurt; by day they may chase down prey.
// Frogs, wolves and foxes can be tamed. Tame wolves guard you; tame animals follow you or wait where you leave them.
MOBDEF.frog.ride = true;
MOBDEF.wolf.tameWith = 'raw_meat';
MOBDEF.fox.tameWith = 'berries';
const HERD = { deer: [3, 5], boar: [2, 3] };
const PREY = { deer: 1, boar: 1, fox: 1, frog: 1, heron: 1 };
let _xGroupId = 1, _xGroupSpawn = false;
const _xFlat = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
// herds and packs: a new deer or boar joins a herd nearby or brings its herd with it; a wolf at night brings its pack
function _xSpawnGroup(e, type, x, y, z, key, n, max) {
  e[key] = _xGroupId++; _xGroupSpawn = true;
  const total = mobs.filter(o => o.type === type).length;
  for (let i = 0; i < n && total + i < max; i++) {
    const ax = Math.floor(x + (Math.random() - .5) * 6), az = Math.floor(z + (Math.random() - .5) * 6), ay = game.w.topAt(ax, az) + 1;
    if (Math.abs(ay - y) < 3 && canStand(ax, ay, az)) spawnMob(type, ax + .5, ay, az + .5)[key] = e[key];
  }
  _xGroupSpawn = false;
}
const _xSpawnMob = spawnMob;
spawnMob = function (type, x, y, z, opt) {
  const e = _xSpawnMob(type, x, y, z, opt);
  if (type === 'wolf') e.flank = (Math.random() - .5) * 1.4;
  if (_xGroupSpawn || e.tame || !game.w) return e;
  if (HERD[type]) {
    const near = mobs.find(o => o !== e && o.type === type && o.herd && _xFlat(o.pos, e.pos) < 8);
    if (near) e.herd = near.herd; else { const [a, b] = HERD[type]; _xSpawnGroup(e, type, x, y, z, 'herd', a - 1 + Math.floor(Math.random() * (b - a + 1)), 8); }
  } else if (type === 'wolf' && game.dayF < .3) {
    const near = mobs.find(o => o !== e && o.type === 'wolf' && o.pack && _xFlat(o.pos, e.pos) < 10);
    if (near) e.pack = near.pack; else _xSpawnGroup(e, 'wolf', x, y, z, 'pack', 1 + Math.floor(Math.random() * 2), 6);
  }
  return e;
};
function _xHowl(e) {
  const dd = _xFlat(e.pos, P.pos); if (dd > 70) return; const v = .05 * (1 - dd / 80);
  tone(300, .45, 'sine', v, 470); tone(470, 1.3, 'sine', v, 290, .4); tone(235, 1.3, 'triangle', v * .4, 150, .5);
}
// what the herds hear and see before they think: the player, wolves, and each other
function _xSenses(dt) {
  const sneak = keys.KeyC || touch.down, pSpd = Math.hypot(P.vel.x, P.vel.z), herds = new Map();
  const wolves = mobs.filter(o => o.type === 'wolf' && !o.tame && o.hp > 0);
  for (const e of mobs) {
    if (e.tame) continue;
    if (e.herd) { let h = herds.get(e.herd); if (!h) herds.set(e.herd, h = []); h.push(e); }
    if (!PREY[e.type]) continue;
    e.fearT = (e.fearT || 0) - dt;
    for (const w of wolves) if (_xFlat(e.pos, w.pos) < 11) { e.fearT = 4; e.fearFrom = w.pos; }
    const pd = _xFlat(e.pos, P.pos);
    if (MOBDEF[e.type].kind === 'passive' && !P.spectator && !P.dead && !sneak && e.flee <= 0 && (pd < 3 || (pd < 8 && pSpd > 2.6))) e.flee = 3.5;
  }
  for (const h of herds.values()) {
    // one runs, all run; one boar is hurt, the herd fights
    const alarm = h.find(e => e.flee > 0 || e.fearT > 0 || e.aggro > 0);
    if (alarm) for (const e of h) {
      if (e === alarm || _xFlat(e.pos, alarm.pos) > 20) continue;
      if (alarm.fearT > 0 && !(e.fearT > 0)) { e.fearT = alarm.fearT; e.fearFrom = alarm.fearFrom; }
      if (alarm.flee > 0 && e.flee <= 0) e.flee = Math.max(2.5, alarm.flee - .5);
      if (alarm.aggro > 0 && e.aggro <= 0 && MOBDEF[e.type].kind === 'neutral') e.aggro = alarm.aggro;
    }
    if (h.length < 2) continue;
    // stay close and graze the same way
    let cx = 0, cz = 0; for (const e of h) { cx += e.pos.x; cz += e.pos.z; } cx /= h.length; cz /= h.length;
    const lead = h[0];
    for (const e of h) {
      if (e.flee > 0 || e.fearT > 0 || e.aggro > 0) continue;
      if (Math.hypot(cx - e.pos.x, cz - e.pos.z) > 5) { e.wy = Math.atan2(cx - e.pos.x, cz - e.pos.z); e.state = 'wander'; e.t = Math.max(e.t, .5); }
      else if (e !== lead && lead.state === 'wander' && e.state === 'wander') { if (e.herdJ === undefined) e.herdJ = (Math.random() - .5) * .6; e.wy = lead.wy + e.herdJ; }
    }
  }
}
// a decision is { tx, tz, spd, state, hit, chase }; null leaves the creature to its usual mind
function _xWolfMind(e, dt) {
  const d = MOBDEF.wolf, night = game.dayF < .3, cr = R(), canHurt = !P.dead && !P.spectator && cr.damage && cr.hostiles !== false;
  if (night && Math.random() < dt * .012) _xHowl(e);
  if (e.eatT > 0) { e.eatT -= dt; return { tx: 0, tz: 0, spd: 0, state: 'idle' }; }
  if (e.prey && (e.prey.hp <= 0 || !mobs.includes(e.prey) || e.prey.tame || _xFlat(e.pos, e.prey.pos) > 26)) e.prey = null;
  const pd = _xFlat(e.pos, P.pos) + Math.abs(P.pos.y - e.pos.y) * .5;
  let tgt = null;
  if (canHurt && ((night && pd < 26) || (e.aggro > 0 && pd < 20))) tgt = P;
  else {
    e.preyT = (e.preyT || 0) - dt;
    if (!e.prey && e.preyT <= 0) { e.preyT = 3; if (night || Math.random() < .2) { let bd = night ? 20 : 16; for (const o of mobs) if (PREY[o.type] && !o.tame && o.hp > 0) { const dd = _xFlat(e.pos, o.pos); if (dd < bd) { bd = dd; e.prey = o; } } } }
    tgt = e.prey;
  }
  if (!tgt) return null;
  const dx = tgt.pos.x - e.pos.x, dz = tgt.pos.z - e.pos.z, dd = Math.hypot(dx, dz) || 1, ux = dx / dd, uz = dz / dd;
  if (e.hp < d.hp * .3) { e.prey = null; return { tx: -ux, tz: -uz, spd: d.run, state: 'flee' }; } // badly hurt: run
  if (tgt === P && night && game.w.blockLightAt(P.pos.x, P.pos.y + 1, P.pos.z) > .45) { // firelight: circle at a distance
    e.rush = false; if (Math.random() < dt * .3) sfx('mob', 120);
    if (dd < 6) return { tx: -ux, tz: -uz, spd: d.speed * 1.4, state: 'wander' };
    const s = e.flank < 0 ? -1 : 1; return { tx: -uz * s + ux * (dd - 7) * .15, tz: ux * s + uz * (dd - 7) * .15, spd: d.speed, state: 'wander' };
  }
  if (dd < 9) e.rush = true; else if (dd > 16) e.rush = false;
  if (!e.rush && e.pack) for (const o of mobs) if (o !== e && o.pack === e.pack && o.rush && _xFlat(o.pos, e.pos) < 14) { e.rush = true; break; }
  if (!e.rush) { // creep up, fanned out to the side
    const c = Math.cos(e.flank), s = Math.sin(e.flank);
    return { tx: ux * c - uz * s, tz: uz * c + ux * s, spd: d.speed * 1.2, state: 'wander', chase: true };
  }
  const reach = 1.45 + e.hw + (tgt === P ? 0 : tgt.hw);
  return { tx: ux, tz: uz, spd: dd < .7 + e.hw ? 0 : d.run, state: 'chase', chase: true, hit: dd < reach && e.atkCd <= 0 ? tgt : null };
}
function _xFearMind(e) {
  const d = MOBDEF[e.type], f = e.fearFrom; if (!f || e.flee > 0 || e.aggro > 0) return null;
  const dx = e.pos.x - f.x, dz = e.pos.z - f.z, l = Math.hypot(dx, dz) || 1;
  return { tx: dx / l, tz: dz / l, spd: d.run, state: 'flee' };
}
function _xTameMind(e, dt) {
  const d = MOBDEF[e.type];
  if (e === RIDE.e) return { ride: true };
  // a tame wolf goes after anything hostile near you
  if (e.type === 'wolf' && !e.stay) {
    if (e.foe && (e.foe.hp <= 0 || !mobs.includes(e.foe) || _xFlat(e.foe.pos, P.pos) > 18)) e.foe = null;
    if (!e.foe) for (const o of mobs) { const k = MOBDEF[o.type].kind; if (!o.tame && o.hp > 0 && (k === 'hostile' || o.aggro > 0 || (k === 'predator' && game.dayF < .3)) && _xFlat(o.pos, P.pos) < 12) { e.foe = o; break; } }
    if (e.foe) { const dx = e.foe.pos.x - e.pos.x, dz = e.foe.pos.z - e.pos.z, dd = Math.hypot(dx, dz) || 1;
      return { tx: dx / dd, tz: dz / dd, spd: dd < .7 + e.hw ? 0 : d.run, state: 'chase', chase: true, hit: dd < 1.45 + e.hw + e.foe.hw && e.atkCd <= 0 ? e.foe : null }; }
  }
  if (e.stay) { const h = e.home; if (h && Math.hypot(h[0] - e.pos.x, h[2] - e.pos.z) > 2) { const dx = h[0] - e.pos.x, dz = h[2] - e.pos.z, l = Math.hypot(dx, dz); return { tx: dx / l, tz: dz / l, spd: d.speed, state: 'wander' }; } return { tx: 0, tz: 0, spd: 0, state: 'idle' }; }
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
  if (dist > 24) { e.pos.set(P.pos.x + Math.sin(P.yaw) * 2, P.pos.y + .2, P.pos.z + Math.cos(P.yaw) * 2); e.vel.set(0, 0, 0); return { tx: 0, tz: 0, spd: 0, state: 'idle' }; } // catch up behind you
  const spd = dist > 10 ? d.run : dist > 4 ? d.speed * 1.3 : 0;
  return { tx: spd ? dx / dist : 0, tz: spd ? dz / dist : 0, spd, state: spd ? 'wander' : 'idle', chase: true };
}
function _xBite(e, t) {
  const d = MOBDEF[e.type]; e.atkCd = 1.1; sfx('mob', d.snd);
  if (t === P) { if (Math.abs(P.pos.y - e.pos.y) < 1.9) damage(d.dmg, 'mob', e.pos); return; }
  if (e.tame) { hurtMob(t, d.dmg + 1, e.pos); return; } // your wolf's kills are yours
  t.hp -= d.dmg; t.hurtT = .3; sfx('mob', MOBDEF[t.type].snd); burst(t.pos.x, t.pos.y + t.h * .6, t.pos.z, [150, 20, 20], 6, 2.4, .08, .6);
  t.fearT = 4; t.fearFrom = e.pos; _v.subVectors(t.pos, e.pos).setY(0).normalize(); t.vel.x += _v.x * 4; t.vel.z += _v.z * 4; t.vel.y = Math.max(t.vel.y, 4);
  if (t.hp <= 0) { killMob(t, false); e.prey = null; e.eatT = 6; e.rush = false; }
}
function _xMove(e, dt, m) {
  const d = MOBDEF[e.type], w = game.w;
  e.t -= dt; e.atkCd -= dt; e.flee -= dt; e.aggro -= dt; e.hurtT -= dt;
  if (!m.ride) {
    const { tx, tz, spd } = m; e.state = m.state;
    if (spd) { const ty = Math.atan2(-tx, -tz); let dy = ty - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * 8); }
    const inW = isLiquid(w.get(Math.floor(e.pos.x), Math.floor(e.pos.y + .3), Math.floor(e.pos.z)));
    const k = Math.min(1, dt * (e.onGround ? 10 : 2)); e.vel.x += (tx * spd * (inW ? .5 : 1) - e.vel.x) * k; e.vel.z += (tz * spd * (inW ? .5 : 1) - e.vel.z) * k;
    if (inW) e.vel.y += (2 - e.vel.y) * Math.min(1, dt * 4); else e.vel.y -= 27 * dt;
    if (!m.chase && spd && e.onGround) { const fx = Math.floor(e.pos.x + tx * .8), fz = Math.floor(e.pos.z + tz * .8); let drop = 0; for (let y = Math.floor(e.pos.y) - 1; y > Math.floor(e.pos.y) - 5 && !isOpq(w.get(fx, y, fz)) && !isLiquid(w.get(fx, y, fz)); y--) drop++; if (drop >= 4) { e.vel.x = e.vel.z = 0; } }
    const vx = e.vel.x, vz = e.vel.z; moveBody(e, dt, false);
    if (e.onGround && spd && (Math.abs(e.vel.x) < .01 && Math.abs(vx) > .3 || Math.abs(e.vel.z) < .01 && Math.abs(vz) > .3)) e.vel.y = e.tame ? 9 : 7.6;
    if (e.pos.y < -10) { if (e.tame) e.pos.set(P.pos.x, P.pos.y + .5, P.pos.z); else { removeMob(e); return; } }
    if (m.hit && mobs.includes(m.hit)) _xBite(e, m.hit); else if (m.hit === P) _xBite(e, P);
  }
  const sp = Math.hypot(e.vel.x, e.vel.z); e.walk += sp * dt * 2.4;
  if (e.anim) c3dAnimate(e, dt, sp, d);
  e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.yaw;
  const L = mobLight(e); for (const mt of e.mats) { mt.color.copy(mt.userData.base).multiplyScalar(L * 1.25); if (e.hurtT > 0) mt.color.lerp(tmpC.setRGB(1, .15, .1), .6); }
}
// the creatures with a mind of their own this frame step aside while the rest think as usual
const _xUpdateMobs = updateMobs;
updateMobs = function (dt) {
  const w = game.w; _xSenses(dt);
  const own = [];
  for (let i = 0; i < mobs.length; i++) {
    const e = mobs[i]; if (!w.loaded(Math.floor(e.pos.x), Math.floor(e.pos.z))) continue;
    const m = e.tame ? _xTameMind(e, dt) : e.type === 'wolf' ? _xWolfMind(e, dt) : e.fearT > 0 ? _xFearMind(e) : null;
    if (m) own.push([i, e, m]);
  }
  for (let j = own.length - 1; j >= 0; j--) mobs.splice(own[j][0], 1);
  _xUpdateMobs(dt);
  for (const [i, e] of own) mobs.splice(Math.min(i, mobs.length), 0, e);
  for (const [, e, m] of own) if (mobs.includes(e)) _xMove(e, dt, m);
};
