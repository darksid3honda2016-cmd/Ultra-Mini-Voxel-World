// ===== Wildlife: rare animal variants, elk you can ride, pack boars, and wild animals that breed =====
// Rare variants (albino, golden, shadow wolves at night) are tougher and drop a rare pelt that traders pay well for.
// Elk live in cold forests and mountains: tame one with wheat and ride it; sprint to gallop, it clears two-block fences.
// A tame boar carries saddlebags: use it to open them (crouch and use to make it wait or follow).
// Each 64-block area keeps a count of its deer, boar, wolves and elk. Hunting lowers it; animals breed it back up,
// with young that grow over about a day and a half. The counts are saved with the world.
defI('rare_pelt', 'Rare pelt', {});
const WL = { pop: new Map(), pend: [], pendT: 0, breedT: 0, bornT: 0 };
const WILD = { deer: [6, 'plains forest'], boar: [4, 'forest plains'], wolf: [3, 'forest taiga tundra'], elk: [3, 'taiga mountain tundra'] };
const YOUNG = { deer: 'Fawn', boar: 'Piglet', wolf: 'Wolf pup', elk: 'Elk calf' };
const VARIANT = { albino: { n: 'Albino', c: [1.75, 1.75, 1.75], hp: 1.3 }, golden: { n: 'Golden', c: [1.6, 1.2, .45], hp: 1.6, glow: 1 }, shadow: { n: 'Shadow', c: [.32, .3, .38], hp: 1.5, dmg: 1 } };
const VAR_OK = { deer: 1, boar: 1, wolf: 1, elk: 1, fox: 1, frog: 1 };
MOBDEF.elk = { name: 'Elk', hp: 18, hw: .45, h: 1.75, speed: 2.6, run: 7.2, kind: 'passive', drops: [['raw_meat', 2, 4], ['hide', 1, 2]], col: MOBDEF.deer.col, snd: 380, tameWith: I.wheat !== undefined ? 'wheat' : 'berries', ride: true };
MOBDEF.boar.tameWith = 'berries'; MOBDEF.boar.pack = true;
HERD.elk = [2, 4];
CALLS.elk = { every: 28, play: v => { tone(380, .5, 'sawtooth', v * .35, 900); tone(900, .7, 'triangle', v * .5, 1400, .45); } };
const SZ_MUL = { deer: [1.5, 1.15, .9, .5], elk: [1.5, 1.15, .9, .5], boar: [1.2, 1.1, 1, .8], wolf: [.7, .8, 1, 1.4] };
const wlCap = (p, t) => Math.max(1, Math.round(p[t] * (SZ_MUL[t] ? SZ_MUL[t][SZN.idx | 0] : 1)));
const wlRegion = (x, z) => Math.floor(x / 64) + ',' + Math.floor(z / 64);
function wlPop(key) {
  let p = WL.pop.get(key); if (p) return p;
  const [rx, rz] = key.split(',').map(Number), bio = game.w.column(rx * 64 + 32, rz * 64 + 32).bio; p = { b: {}, c: {} };
  for (const t in WILD) { const base = WILD[t][1].split(' ').includes(bio) ? WILD[t][0] : Math.ceil(WILD[t][0] / 3); p[t] = base; p.c[t] = Math.ceil(base * 1.25); }
  WL.pop.set(key, p); return p;
}
function wlKids(e) { const o = e.anim ? e.mesh.children[0] : e.mesh; return o; }
function wlSize(e, k) { const was = e._k || 1; if (Math.abs(k - was) < .01) return; wlKids(e).scale.multiplyScalar(k / was); e._k = k; const d = MOBDEF[e.type]; e.h = d.h * k; e.hw = Math.max(.2, d.hw * k); }
function wlBaby(e, age) { e.baby = true; e.age = age; wlSize(e, .5 + .5 * age); }
function wlVariant(e, v) {
  const V = VARIANT[v]; if (!V || e.variant) return; e.variant = v; const c = new THREE.Color(...V.c);
  for (const m of e.mats) { m.userData.base.multiply(c); if (V.glow && m.emissive) m.emissive.setRGB(.2, .14, .02); }
  e.hp = Math.round(e.hp * V.hp);
}
const wlName = e => { const d = MOBDEF[e.type]; return (e.variant ? VARIANT[e.variant].n + ' ' + d.name.toLowerCase() : e.baby && YOUNG[e.type] ? YOUNG[e.type] : d.name); };
// the elk: its own voxel model, or else a bigger, darker deer
const _wlModel = mobModel;
mobModel = function (type) {
  if (type !== 'elk') return _wlModel(type);
  const own = typeof c3dMake === 'function' && c3dMake('elk'); if (own) return own;
  const r = _wlModel('deer'); (r.anim ? r.g.children[0] : r.g).scale.multiplyScalar(1.38);
  for (const m of r.mats) m.userData.base.multiply(new THREE.Color(.78, .62, .5)); return r;
};
const _wlSpawn = spawnMob;
spawnMob = function (type, x, y, z, opt = {}) {
  const e = _wlSpawn(type, x, y, z, opt);
  if (opt.tame || e.tame || game.map || WL.quiet) return e;
  if (WILD[type] && game.w) {
    const key = wlRegion(x, z), p = wlPop(key);
    if (mobs.filter(m => m.type === type && !m.tame && m.region === key && m !== e).length >= wlCap(p, type)) { removeMob(e); e.gone = true; return e; }
    e.region = key; if (p.b[type] > 0) { p.b[type]--; wlBaby(e, Math.random() * .4); }
  }
  if (VAR_OK[type] && Math.random() < .025) {
    const night = game.dayF < .3, v = type === 'wolf' && night && Math.random() < .5 ? 'shadow' : Math.random() < .25 ? 'golden' : 'albino';
    wlVariant(e, v); if (Math.hypot(x - P.pos.x, z - P.pos.z) < 48) { toast('You spot a rare ' + wlName(e).toLowerCase() + ' nearby'); sfx('pick'); }
  }
  return e;
};
const _wlKill = killMob;
killMob = function (e, byPlayer) {
  if (!e.gone && !e.tame && e.region && WILD[e.type]) { const p = WL.pop.get(e.region); if (p) p[e.type] = Math.max(0, p[e.type] - 1); }
  if (byPlayer && e.variant) { spawnDrop(e.pos.x, e.pos.y + .6, e.pos.z, I.rare_pelt, e.variant === 'golden' ? 2 : 1, 0, true); spawnDrop(e.pos.x, e.pos.y + .6, e.pos.z, I.raw_meat, 2, 0, true); }
  if (e.packId && game.w) { const k = 'pack:' + e.packId, c = game.w.chests.get(k); if (c) for (const s of c) if (s) spawnDrop(e.pos.x, e.pos.y + .6, e.pos.z, s.id, s.n, s.dur, true); game.w.chests.delete(k); toast('Your pack boar is gone. Its saddlebags spill out'); }
  return _wlKill(e, byPlayer);
};
// a tame boar's saddlebags, young animals are too small to tame or ride
const wlCrouch = () => keys.KeyC || touch.down || PAD.down;
const _wlUse = useAction;
useAction = function () {
  const e = ix.ent, d = e && MOBDEF[e.type];
  if (e && !RIDE.e && e.baby && d.tameWith) { toast('The ' + wlName(e).toLowerCase() + ' is too young'); return; }
  if (e && !RIDE.e && e.tame && d.pack && !wlCrouch()) { if (!e.packId) e.packId = Math.random().toString(36).slice(2, 9); sfx('pick'); return openInv({ chest: 'pack:' + e.packId }); }
  return _wlUse();
};
const _wlInteract = interact;
interact = function (dt) {
  _wlInteract(dt); const e = ix.ent; if (!e || RIDE.e) return;
  const h = $('hint'), d = MOBDEF[e.type];
  if (e.tame && d.pack) h.textContent = 'Pack boar · Use: saddlebags · Crouch and use: ' + (e.stay ? 'follow me' : 'wait here');
  else if (e.variant || e.baby) h.textContent = h.textContent.replace(d.name, wlName(e));
};
rideOn = function (e) { RIDE.e = e; e.vel.set(0, 0, 0); e.state = 'idle'; toast('Riding the ' + MOBDEF[e.type].name.toLowerCase() + '. ' + (e.type === 'elk' ? 'Sprint to gallop' : 'Jump to leap') + ', crouch to climb off'); sfx('mob', MOBDEF[e.type].snd); };
rideOff = function () { const e = RIDE.e; RIDE.e = null; if (!e) return; P.pos.set(e.pos.x + Math.cos(P.yaw) * (e.hw + .45), e.pos.y + .05, e.pos.z - Math.sin(P.yaw) * (e.hw + .45)); P.vel.set(0, 0, 0); P.peakY = P.pos.y; toast('You climb off the ' + MOBDEF[e.type].name.toLowerCase()); };
// riding an elk: faster than a frog on land, a normal jump that clears two blocks, it wades rather than swims
const _wlUpdatePlayer = updatePlayer;
updatePlayer = function (dt) {
  const e = RIDE.e;
  if (!e || e.type !== 'elk' || P.dead || !mobs.includes(e)) return _wlUpdatePlayer(dt);
  const w = game.w;
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.mx + PAD.mx, mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + touch.mz + PAD.mz; const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const jump = keys.Space || touch.jump || PAD.jump;
  if (wlCrouch()) { rideOff(); return false; }
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  const sprint = keys.ShiftLeft || keys.ShiftRight || touch.sprint || PAD.sprint, inW = isLiquid(w.get(Math.floor(e.pos.x), Math.floor(e.pos.y + .3), Math.floor(e.pos.z)));
  const spd = (sprint ? 11 : 5.2) * (inW ? .45 : 1), tx = (fx * mz + rx * mx) * spd, tz = (fz * mz + rz * mx) * spd, k = Math.min(1, dt * (e.onGround || inW ? 7 : 1.2));
  e.vel.x += (tx - e.vel.x) * k; e.vel.z += (tz - e.vel.z) * k;
  if (inW) { e.vel.y += (1 - e.vel.y) * Math.min(1, dt * 4); if (jump) e.vel.y = 5; }
  else { e.vel.y -= 26 * dt; if (jump && !RIDE.jumpWas && e.onGround) { e.vel.y = 10.4; sfx('mob', MOBDEF.elk.snd); } }
  RIDE.jumpWas = jump;
  const vx = e.vel.x, vz = e.vel.z; moveBody(e, dt, false);
  if (e.onGround && (Math.abs(e.vel.x) < .01 && Math.abs(vx) > 2 || Math.abs(e.vel.z) < .01 && Math.abs(vz) > 2)) e.vel.y = 7.6; // steps up a block on its own
  if (Math.hypot(tx, tz) > .1) { let dy = P.yaw - e.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); e.yaw += dy * Math.min(1, dt * 8); }
  if (e.pos.y < -10) { rideOff(); return false; }
  P.pos.set(e.pos.x, e.pos.y + e.h * .78, e.pos.z); P.vel.set(0, 0, 0); P.onGround = true; P.peakY = P.pos.y; P.inWater = false; P.headWater = false;
  return Math.hypot(e.vel.x, e.vel.z) > .5;
};
// elk herds in cold forests and mountains by day
const _wlSpawnTick = spawnTick;
spawnTick = function (dt) {
  _wlSpawnTick(dt);
  const w = game.w; if (!w || game.map || game.dayF < .3 || Math.random() > dt * .05 || mobs.filter(e => e.type === 'elk' && !e.tame).length >= 4) return;
  const a = Math.random() * 6.283, x = Math.floor(P.pos.x + Math.cos(a) * 30), z = Math.floor(P.pos.z + Math.sin(a) * 30);
  if (!w.loaded(x, z) || !'taiga mountain tundra forest'.includes(w.biomeAt(x, z))) return;
  const y = w.topAt(x, z) + 1; if (canStand(x, y, z)) spawnMob('elk', x + .5, y, z + .5);
};
// young grow up, areas breed back toward their usual numbers, saved pets get their variant and saddlebags back
function wlTick(dt) {
  const w = game.w; if (!w || game.map) return;
  // time away: each area's herds and packs come back toward their usual numbers (about 1.5 animals a day), even a cleared area
  if (game.awayDays) { const d = game.awayDays; game.awayDays = 0; for (const [, p] of WL.pop) for (const t in WILD) if (p[t] < p.c[t]) { const add = Math.min(p.c[t] - p[t], Math.ceil(d * 1.5)); p[t] += add; p.b[t] = (p.b[t] || 0) + Math.floor(add / 2); } }
  for (const e of mobs) if (e.baby) { e.age += dt / 900; if (e.age >= 1) { e.baby = false; wlSize(e, 1); } else if (Math.random() < dt) wlSize(e, .5 + .5 * e.age); }
  if (WL.pend.length) { WL.pendT += dt; for (const e of mobs) if (e.tame && !e._wl) { const i = WL.pend.findIndex(p => p[0] === e.type && Math.hypot(p[1] - e.pos.x, p[2] - e.pos.z) < 2); if (i >= 0) { const p = WL.pend.splice(i, 1)[0]; e._wl = 1; if (p[3]) wlVariant(e, p[3]); if (p[4]) e.packId = p[4]; } } if (WL.pendT > 90) WL.pend = []; }
  WL.breedT += dt; if (WL.breedT < 30) return; WL.breedT = 0;
  const here = wlRegion(P.pos.x, P.pos.z);
  for (const [key, p] of WL.pop) for (const t in WILD) {
    if (p[t] < 2 || p[t] >= p.c[t] || Math.random() > .12) continue;
    p[t]++; p.b[t] = (p.b[t] || 0) + 1;
    if (key !== here) continue;
    const mom = mobs.find(m => m.type === t && !m.tame && !m.baby && m.region === key && m.pos.distanceTo(P.pos) < 40); if (!mom) continue;
    WL.quiet = true; const kid = spawnMob(t, mom.pos.x + .6, mom.pos.y + .1, mom.pos.z + .4); WL.quiet = false;
    p.b[t]--; kid.region = key; kid.herd = mom.herd; kid.pack = mom.pack; wlBaby(kid, 0);
    if (mom.pos.distanceTo(P.pos) < 26 && performance.now() - WL.bornT > 120000) { WL.bornT = performance.now(); toast('A ' + YOUNG[t].toLowerCase() + ' was born nearby'); }
  }
}
const _wlUpdateMobs = updateMobs;
updateMobs = function (dt) { _wlUpdateMobs(dt); wlTick(dt); };
// the extra save sits beside the world save under its own key, so the shared save format stays as it is
function wlSaveData() { return { pop: [...WL.pop].map(([k, p]) => [k, p]), pets: mobs.filter(e => e.tame && e.hp > 0 && (e.variant || e.packId)).map(e => [e.type, +e.pos.x.toFixed(1), +e.pos.z.toFixed(1), e.variant || 0, e.packId || 0]) }; }
const _wlSave = saveGame;
saveGame = function (quiet) { const ok = _wlSave(quiet); if (game.meta && game.w) LS.set('umv_x_' + game.meta.id, JSON.stringify(Object.assign(wlSaveData(), typeof cbSaveData === 'function' ? cbSaveData() : {}))); return ok; };
const _wlStart = startWorld;
startWorld = function (cfg, save) {
  WL.pop = new Map(); WL.pend = []; WL.pendT = 0; let x = null;
  if (save) try { x = JSON.parse(LS.get('umv_x_' + cfg.id) || 'null'); } catch (er) { x = null; }
  if (x) { for (const [k, p] of x.pop || []) WL.pop.set(k, p); WL.pend = x.pets || []; }
  if (typeof cbLoadData === 'function') cbLoadData(x || {});
  return _wlStart(cfg, save);
};
const _wlDelete = deleteWorld;
deleteWorld = function (id) { LS.del('umv_x_' + id); return _wlDelete(id); };
