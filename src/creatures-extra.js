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
useAction = function () {
  if (RIDE.e) { rideOff(); return; }
  const e = ix.ent, it = heldItem();
  if (e && MOBDEF[e.type].tameWith && !P.spectator) {
    if (e.tame) { rideOn(e); return; }
    if (it && it.key === MOBDEF[e.type].tameWith) {
      useHeld(); sfx('eat'); e.fed = (e.fed || 0) + 1; _xHearts(e);
      if (game.mode === 'creative' || e.fed >= 3 || Math.random() < .3) { e.tame = true; e.persist = true; e.flee = 0; toast('The frog trusts you now. Use it again to ride'); }
      else toast('The frog ate the ' + it.name.toLowerCase() + '. Feed it more');
      return;
    }
    if (!(it && it.food)) { toast('Feed it ' + ITEMS[I[MOBDEF[e.type].tameWith]].name.toLowerCase() + ' to tame it'); return; }
  }
  return _xUseAction();
};
const _xInteract = interact;
interact = function (dt) {
  _xInteract(dt);
  const e = ix.ent; if (e && MOBDEF[e.type].tameWith && !RIDE.e) $('hint').textContent = MOBDEF[e.type].name + (e.tame ? ' · Use: ride' : ' · Use with berries: tame');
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
// tame frogs follow you around and the ridden one is moved by you, not by its own mind
const _xUpdateMobs = updateMobs;
updateMobs = function (dt) {
  const tame = mobs.filter(e => e.tame), keep = [];
  for (const e of tame) { const i = mobs.indexOf(e); mobs.splice(i, 1); keep.push([i, e]); }
  _xUpdateMobs(dt);
  for (const [i, e] of keep.reverse()) mobs.splice(Math.min(i, mobs.length), 0, e);
  const w = game.w;
  for (const e of tame) {
    const d = MOBDEF[e.type]; if (!w.loaded(Math.floor(e.pos.x), Math.floor(e.pos.z))) continue;
    e.hurtT -= dt; e.atkCd -= dt; e.t -= dt;
    if (e !== RIDE.e) {
      const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz);
      let spd = 0; if (dist > 24) { e.pos.set(P.pos.x + Math.sin(P.yaw) * 2, P.pos.y + .2, P.pos.z + Math.cos(P.yaw) * 2) /* catch up behind you */; e.vel.set(0, 0, 0); } else if (dist > 4) spd = dist > 10 ? d.run : d.speed * 1.3;
      const tx = spd ? dx / dist : 0, tz = spd ? dz / dist : 0;
      if (spd) { const ty = Math.atan2(-tx, -tz); let dy = ty - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * 8); }
      const k = Math.min(1, dt * (e.onGround ? 10 : 2)); e.vel.x += (tx * spd - e.vel.x) * k; e.vel.z += (tz * spd - e.vel.z) * k;
      const inW = isLiquid(w.get(Math.floor(e.pos.x), Math.floor(e.pos.y + .3), Math.floor(e.pos.z)));
      if (inW) e.vel.y += (2 - e.vel.y) * Math.min(1, dt * 4); else e.vel.y -= 27 * dt;
      const vx = e.vel.x, vz = e.vel.z; moveBody(e, dt, false);
      if (e.onGround && spd && (Math.abs(e.vel.x) < .01 && Math.abs(vx) > .3 || Math.abs(e.vel.z) < .01 && Math.abs(vz) > .3)) e.vel.y = 9;
      e.state = spd ? 'wander' : 'idle';
    }
    const sp = Math.hypot(e.vel.x, e.vel.z); e.walk += sp * dt * 2.4;
    if (e.anim) c3dAnimate(e, dt, sp, d);
    e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.yaw;
    const L = mobLight(e); for (const m of e.mats) { m.color.copy(m.userData.base).multiplyScalar(L * 1.25); if (e.hurtT > 0) m.color.lerp(tmpC.setRGB(1, .15, .1), .6); }
  }
};
