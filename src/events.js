// ===== Weather events: dry lightning that starts fires, blizzards and heat waves; hazards in the new biomes =====
const WEV = { kind: null, t: 0, next: 300, strikeT: 8, tick: 0, hurtT: 0, magmaTold: false, heatTold: false };
const FIRES = new Map();
const FIRE_CAP = 36;
const BURNS = new Set(['grass', 'leaves', 'pine_leaves', 'jungle_leaves', 'tallgrass', 'wheat_field', 'grass_short', 'grass_tall', 'grass_wild', 'clover', 'weeds', 'leafy_plant', 'flower_white', 'moss_patch', 'fern', 'vine', 'reeds', 'deadbush', 'flower_red', 'flower_yellow', 'flower_blue', 'berry_bush', 'log', 'log_x', 'log_z', 'pine_log', 'thatch'].filter(k => B[k] !== undefined).map(k => B[k]));
const PLANTS_BURN = new Set(['tallgrass', 'wheat_field', 'grass_short', 'grass_tall', 'grass_wild', 'clover', 'weeds', 'leafy_plant', 'flower_white', 'moss_patch', 'fern', 'vine', 'reeds', 'deadbush', 'flower_red', 'flower_yellow', 'flower_blue', 'berry_bush'].filter(k => B[k] !== undefined).map(k => B[k]));
const EAT = new Set(['leaves', 'pine_leaves', 'jungle_leaves'].map(k => B[k]));
BIO_T.swamp = 16; BIO_T.jungle = 25; BIO_T.volcanic = 27; BIO_SWING.volcanic = 7; BIO_SWING.jungle = 4;
WINDY.volcanic = 1.2;

function wevOn() { return game.state === 'play' && !game.map && game.mode !== 'creative'; }
function fireStart(x, y, z, t) {
  const w = game.w; if (FIRES.size >= FIRE_CAP || nearBase(x, z)) return false;
  const id = w.get(x, y, z); if (id !== B.air && !PLANTS_BURN.has(id)) return false;
  if (!BURNS.has(w.get(x, y - 1, z))) return false;
  w.set(x, y, z, B.wildfire); FIRES.set(pk(x, y, z), { x, y, z, t: t || 10 + Math.random() * 14 }); return true;
}
function fireAt(x, gy, z) { // a bolt landing on dry ground: catch the spot it hit, or the nearest thing that burns
  const w = game.w; if (!w.loaded(x, z)) return;
  for (let k = 0; k < 6; k++) { const dx = k ? Math.round((Math.random() - .5) * 4) : 0, dz = k ? Math.round((Math.random() - .5) * 4) : 0, y = w.topAt(x + dx, z + dz) + 1;
    if (fireStart(x + dx, y, z + dz)) { if (Math.hypot(x - P.pos.x, z - P.pos.z) < 90) toast('Lightning started a fire nearby'); return; } }
}
const _bolt = buildBolt;
buildBolt = function (x, gy, z, top) { WEV.hit = [Math.floor(x), gy, Math.floor(z)]; return _bolt(x, gy, z, top); };
const _strike = strike;
strike = function (w, cp) { WEV.hit = null; const r = _strike(w, cp); if (WEV.hit && wevOn()) { const dry = WEV.kind === 'dry'; if (Math.random() < (dry ? .85 : .3)) fireAt(WEV.hit[0], WEV.hit[1], WEV.hit[2]); } return r; };

function fireTick(rain) {
  const w = game.w;
  for (const l of w.lights.values()) { const x = Math.floor(l.x), y = Math.floor(l.y), z = Math.floor(l.z), k = pk(x, y, z); if (!FIRES.has(k) && w.get(x, y, z) === B.wildfire) FIRES.set(k, { x, y, z, t: 3 }); }
  for (const [k, f] of [...FIRES]) {
    if (w.get(f.x, f.y, f.z) !== B.wildfire) { FIRES.delete(k); continue; }
    f.t -= rain > .5 ? 3 : 1;
    if (Math.random() < (rain > .5 ? .03 : WEV.kind === 'heat' ? .2 : .12)) { const dx = ((Math.random() * 3) | 0) - 1, dz = ((Math.random() * 3) | 0) - 1, dy = ((Math.random() * 3) | 0) - 1; fireStart(f.x + dx, f.y + dy, f.z + dz); }
    if (f.t <= 0) { FIRES.delete(k); w.set(f.x, f.y, f.z, B.air); const u = w.get(f.x, f.y - 1, f.z); if (u === B.grass) w.set(f.x, f.y - 1, f.z, B.dirt); else if (EAT.has(u) && Math.random() < .6) w.set(f.x, f.y - 1, f.z, B.air); }
  }
}

function pickEvent() {
  const w = game.w, c = w.column(Math.floor(P.pos.x), Math.floor(P.pos.z)), air = airTemp(P.pos.x, P.pos.y, P.pos.z);
  if (SZN.cold > .45) return 'blizzard';
  if (air < 5) return null;
  if (SZN.idx === 1 || ['desert', 'volcanic', 'jungle', 'beach'].includes(c.bio) || air > 22) return Math.random() < .6 ? 'heat' : 'dry';
  return Math.random() < .5 ? 'dry' : null;
}
const WEV_MSG = { blizzard: ['A blizzard is blowing in. Find shelter, a fire or warm clothes.', 'The blizzard has passed'], heat: ['Heat wave. Keep to shade and water, and watch for fires.', 'The heat wave has broken'], dry: ['Dry lightning tonight: storms can start fires.', 'The dry storm has moved on'] };
function startEvent(kind) {
  WEV.kind = kind; WEV.t = 120 + Math.random() * 150; toast(WEV_MSG[kind][0]); comicScreen({ blizzard: 'BRRR!', heat: 'SCORCHER!', dry: 'CRACK!' }[kind], 'buff');
  if (kind === 'blizzard') { game.rainOn = true; game.rainT = WEV.t; } else { game.rainOn = false; game.rainT = WEV.t + 60; }
  WEV.strikeT = 6;
}
function endEvent() { if (WEV.kind) toast(WEV_MSG[WEV.kind][1]); WEV.kind = null; WEV.next = 420 + Math.random() * 600; }

function wevTick(dt) {
  if (!wevOn()) return;
  if (WEV.kind) {
    WEV.t -= dt; if (WEV.t <= 0) endEvent();
    else if (WEV.kind === 'blizzard') { game.rainOn = true; if (game.rainT < 5) game.rainT = 5; }
    else { game.rainOn = false; if (game.rainT < 30) game.rainT = 30;
      if (WEV.kind === 'dry') { WEV.strikeT -= dt; if (WEV.strikeT <= 0) { WEV.strikeT = 6 + Math.random() * 14; strike(game.w, camera.position); } } }
  } else { WEV.next -= dt; if (WEV.next <= 0) { const k = pickEvent(); if (k) startEvent(k); else WEV.next = 300 + Math.random() * 400; } }
  WEV.tick -= dt; if (WEV.tick > 0) return; WEV.tick = 1;
  fireTick(game.rain);
  // standing in fire or burns
  const w = game.w, fx = Math.floor(P.pos.x), fy = Math.floor(P.pos.y), fz = Math.floor(P.pos.z), under = w.get(fx, fy - 1, fz);
  if (w.get(fx, fy, fz) === B.wildfire || w.get(fx, fy + 1, fz) === B.wildfire) damage(2, 'heat');
}
const _awT = airTemp;
airTemp = function (x, y, z) { let t = _awT(x, y, z); if (WEV.kind === 'heat') t += 11; else if (WEV.kind === 'blizzard') t -= 12; return t; };
const _wxUp = updateWeather;
updateWeather = function (dt, w, cp, under) { const r = _wxUp(dt, w, cp, under); if (WEV.kind === 'blizzard') WX.wind = Math.min(1.6, WX.wind + dt * .4); if (game.state === 'play') wevTick(dt); return r; };
const _skyUp = updateSky;
updateSky = function (t, rainAmt, under, inWater, R) { const s = _skyUp(t, rainAmt, under, inWater, R); if (WEV.kind === 'blizzard' && !under) { UNI.uFogNear.value *= .25; UNI.uFogFar.value *= .45; } else if (WEV.kind === 'heat' && !under) UNI.uFog.value.lerp(tmpC.set(1, .82, .6), .25); return s; };
const _evStart = startWorld;
startWorld = function (cfg, save) { WEV.kind = null; WEV.next = 300 + Math.random() * 400; FIRES.clear(); WEV.magmaTold = false; return _evStart(cfg, save); };

// ---- lava: burns players and creatures, pops embers, can light dry plants nearby, and hisses where it meets water
const LAVA = { t: 0, told: false };
const isLavaB = id => !!BLOCKS[id].lava;
function lavaTick(dt) {
  LAVA.t -= dt; if (LAVA.t > 0) return; LAVA.t = .5;
  const w = game.w; if (!w) return;
  if (w.fizzQ && w.fizzQ.length) { for (const [x, y, z] of w.fizzQ.splice(0, 8)) burst(x + .5, y + 1, z + .5, [215, 215, 225], 10, 2, .16, 1.3); w.fizzQ.length = 0; tone(300, .35, 'sawtooth', .04, 80); }
  const fx = Math.floor(P.pos.x), fy = Math.floor(P.pos.y), fz = Math.floor(P.pos.z);
  // touching lava sets you alight for a few seconds; water puts it out
  const wet = id => isLiquid(id) && !isLavaB(id);
  if (P.burnT > 0) { P.burnT = wet(w.get(fx, fy, fz)) || wet(w.get(fx, fy + 1, fz)) ? 0 : P.burnT - .5; if (P.burnT > 0 && !P.dead) { damage(1, 'heat'); burst(P.pos.x, P.pos.y + 1, P.pos.z, [255, 140, 40], 5, 1.6, .08, .6); } }
  for (const e of mobs) if (!e.dead && e.burnT > 0) { e.burnT = wet(w.get(Math.floor(e.pos.x), Math.floor(e.pos.y + .2), Math.floor(e.pos.z))) ? 0 : e.burnT - .5; if (e.burnT > 0) { hurtMob(e, 1); burst(e.pos.x, e.pos.y + 1, e.pos.z, [255, 140, 40], 4, 1.4, .08, .6); } }
  // items that fall into lava burn up
  for (const d of DROPS.list.slice()) if (isLavaB(w.get(Math.floor(d.x), Math.floor(d.y), Math.floor(d.z))) || isLavaB(w.get(Math.floor(d.x), Math.floor(d.y - .4), Math.floor(d.z)))) { burst(d.x, d.y + .4, d.z, [255, 120, 30], 8, 2, .1, .7); dropRemove(d); }
  if (!P.dead && (isLavaB(w.get(fx, fy, fz)) || isLavaB(w.get(fx, fy + 1, fz)))) { damage(3, 'heat'); P.burnT = 4; if (!LAVA.told) { LAVA.told = true; toast('Lava burns fast. Climb out, or block it off with stone'); } }
  for (const e of mobs) { if (e.dead) continue; if (isLavaB(w.get(Math.floor(e.pos.x), Math.floor(e.pos.y + .2), Math.floor(e.pos.z)))) { hurtMob(e, 4); e.burnT = 4; } }
  for (const l of w.lights.values()) {
    if (Math.abs(l.x - P.pos.x) > 18 || Math.abs(l.z - P.pos.z) > 18 || Math.abs(l.y - P.pos.y) > 14) continue;
    const x = Math.floor(l.x), y = Math.floor(l.y), z = Math.floor(l.z); if (!isLavaB(w.get(x, y, z)) || w.get(x, y + 1, z) !== B.air) continue;
    if (Math.random() < .4) burst(x + Math.random() * 3 - 1, y + .95, z + Math.random() * 3 - 1, [255, 150, 40], 3, 2.4, .07, .9);
    if (Math.random() < .015) for (let k = 0; k < 3; k++) { const qx = x + ((Math.random() * 5) | 0) - 2, qz = z + ((Math.random() * 5) | 0) - 2; let lit = false; for (let qy = y; qy <= y + 2 && !lit; qy++) lit = fireStart(qx, qy, qz); if (lit) break; }
  }
}
const _lvUW = updateWeather;
updateWeather = function (dt, ...a) { const r = _lvUW(dt, ...a); if (game.state === 'play') lavaTick(dt); return r; };

// ---- polish: models, creatures, dropped items and arrows get the same colour grading as the world
// (the world shader lifts saturation and runs a filmic curve; Lambert and Phong materials now finish the same way)
{ const G = '{vec3 gc=gl_FragColor.rgb;gc=max(mix(vec3(dot(gc,vec3(.2126,.7152,.0722))),gc,1.32),0.0);gc*=.98;gl_FragColor.rgb=clamp((gc*(2.51*gc+.03))/(gc*(2.43*gc+.59)+.14),0.0,1.0);}\n#include <tonemapping_fragment>';
  for (const k of ['lambert', 'phong']) { const L = THREE.ShaderLib[k]; if (L && L.fragmentShader.includes('#include <tonemapping_fragment>')) L.fragmentShader = L.fragmentShader.replace('#include <tonemapping_fragment>', G); } }
// arrows and spears, flying or stuck, take the light of where they are, like creatures do
const POL = { t: 0 };
const _polProj = cbProj;
cbProj = function (dt) {
  const r = _polProj(dt); POL.t -= dt; if (POL.t > 0) return r; POL.t = .2;
  for (const list of [PROJ, STUCK]) for (const p of list) { const g = p && p.m; if (!g) continue;
    const L = Math.min(1.25, mobLight({ pos: g.position, h: 0 }) * 1.25);
    g.traverse(o => { const m = o.material; if (!m || !m.color) return; if (!m.userData.base) m.userData.base = m.color.clone(); m.color.copy(m.userData.base).multiplyScalar(L); }); }
  return r;
};
