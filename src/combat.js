// ===== Combat and people: blocking and parrying, dodging, bows, thrown spears; traders, raider camps, base raids =====
// Block: hold use with a sword, club or shield (a shield also works from the off hand). Block just as a hit lands to parry:
// no damage, and the attacker staggers back. Dodge (V, the DODGE button, or the controller's View/Create button):
// a quick dash that nothing can hit. Bow: hold use to draw, let go to shoot (a tap draws fully and shoots by itself).
// Spear: use to throw it; pick it back up where it lands. Wandering traders swap goods by day. Raider camps hold loot
// behind a palisade; killing every raider puts out the camp's war fire for good. Every fourth night from day 4 is a
// hard night: if you are at your base, three waves of creatures come for it and break through weak walls.
defI('bow', 'Hunting bow', tl('bow', 0, 1, 1, 240));
defI('arrow', 'Arrow', {});
defI('wooden_shield', 'Wooden shield', tl('shield', 0, 1, 1, 160, { block: .6 }));
defI('iron_shield', 'Iron shield', tl('shield', 0, 1, 2, 480, { block: .82 }));
for (const [o, n, ins, st] of [['bow', 1, [['stick', 3], ['fiber', 3]], 'bench'], ['arrow', 4, [['flint', 1], ['stick', 1], ['fiber', 1]], 'hand'], ['wooden_shield', 1, [['planks', 3], ['stick', 1]], 'hand'], ['iron_shield', 1, [['iron_ingot', 2], ['planks', 2], ['hide', 1]], 'bench']])
  RECIPES.push({ out: I[o], n, ins: ins.map(([k, c]) => [I[k], c]), st });
const CB = { draw: -1, held: false, blocking: false, blockT: 0, dodgeT: 0, dodgeCd: 0, dash: [0, 0], touchBlock: false, padPrev: false, told: {}, raid: null, lastRaid: 0, warned: 0, trader: null, tradeT: 0, uiT: 0, hud: null };
const _cbV = new THREE.Vector3(), _cbD = new THREE.Vector3(), _cbF = new THREE.Vector3(), _cbT = new THREE.Vector3(), _cbE = new THREE.Vector3();
// ----- icons and the held view of the new items
const CB_ICON = {
  bow: p => { for (const [x, y] of [[4, 1], [5, 2], [6, 3], [7, 4], [8, 5], [8, 6], [9, 7], [9, 8], [8, 9], [8, 10], [7, 11], [6, 12], [5, 13], [4, 14]]) p('#8a6236', [x, y, 2, 1]); p('#e8e0c8', [3, 1, 1, 14]); p('#4a3020', [9, 7, 1, 2]); },
  arrow: p => { for (let i = 0; i < 9; i++) p('#8a6236', [3 + i, 12 - i]); p('#5a5a62', [11, 2, 3, 2], [12, 4, 2, 1], [13, 1, 1, 1]); p('#e8e0d0', [2, 12, 2, 1], [2, 13, 1, 2], [4, 13, 1, 1]); },
  wooden_shield: p => { p('#8a6236', [3, 2, 10, 12]); p('#5a3d22', [3, 2, 10, 1], [3, 13, 10, 1], [3, 2, 1, 12], [12, 2, 1, 12], [3, 6, 10, 1], [3, 10, 10, 1]); p('#9aa0a6', [7, 7, 2, 2]); },
  iron_shield: p => { p('#b8bec4', [3, 2, 10, 12]); p('#7a8086', [3, 2, 10, 1], [3, 13, 10, 1], [3, 2, 1, 12], [12, 2, 1, 12], [7, 2, 2, 12]); p('#e8ecef', [5, 4, 1, 3]); },
  rare_pelt: p => { p('#f0ead8', [3, 3, 10, 10], [2, 5, 1, 6], [13, 5, 1, 6], [5, 2, 6, 1], [5, 13, 6, 1]); p('#e0c060', [6, 6, 3, 3]); p('#fff8e8', [4, 4, 2, 2]); },
};
const _cbIcon = itemIcon;
itemIcon = function (id) { if (iconCache[id]) return iconCache[id]; const f = ITEMS[id] && CB_ICON[ITEMS[id].key]; if (!f) return _cbIcon(id); const c = pix(f); iconCvs[id] = c; return iconCache[id] = c.toDataURL(); };
const _cbVM = setViewModel;
setViewModel = function (id) {
  const was = vm.userData.id; _cbVM(id); if (was === id || id < 0 || id === undefined) return;
  const it = ITEMS[id], ty = it.tool && it.tool.type; if (ty !== 'bow' && ty !== 'shield') return;
  const g = vm.children[vm.children.length - 1]; if (!g) return; while (g.children.length) g.remove(g.children[0]);
  const add = (w, h, d, x, y, z, col, rz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), vmMat(col)); m.position.set(x, y, z); m.rotation.z = rz || 0; m.renderOrder = 999; g.add(m); };
  if (ty === 'bow') { add(.04, .32, .04, .04, .17, 0, 0x7a5232, .32); add(.04, .32, .04, .04, -.13, 0, 0x7a5232, -.32); add(.05, .08, .05, .09, .02, 0, 0x4a3020); add(.01, .6, .01, -.05, .02, 0, 0xe8e0c8); g.rotation.set(-.2, -.4, .1); }
  else { const iron = it.key.startsWith('iron'); add(.36, .44, .04, 0, .06, 0, iron ? 0xb8bec4 : 0x8a6236); add(.4, .04, .05, 0, .27, 0, iron ? 0x7a8086 : 0x5a3d22); add(.4, .04, .05, 0, -.15, 0, iron ? 0x7a8086 : 0x5a3d22); add(.08, .08, .06, 0, .06, -.02, 0x4a4a52); g.rotation.set(-.1, -.5, 0); }
};
// ----- arrows and thrown spears
const PROJ = [];
function cbShaft(len, col, tip) {
  const g = new THREE.Group(), s = new THREE.Mesh(mobGeo, new THREE.MeshLambertMaterial({ color: col })); s.scale.set(.05, .05, len); g.add(s);
  const h = new THREE.Mesh(mobGeo, new THREE.MeshLambertMaterial({ color: tip })); h.scale.set(.09, .09, .16); h.position.z = len / 2; g.add(h); scene.add(g); return g;
}
function cbPose(p) { p.m.position.copy(p.pos); p.m.lookAt(_cbV.copy(p.pos).add(p.vel)); }
function cbShoot(kind, from, vel, owner, dmg, item) {
  const p = { kind, pos: from.clone(), vel, owner, dmg, item, life: 6, m: kind === 'spear' ? cbShaft(1.5, 0x7a5232, 0x9aa0a6) : cbShaft(.7, 0x8a6236, 0x4a4a52) };
  PROJ.push(p); cbPose(p); return p;
}
function cbEnd(p, i, landed) {
  PROJ.splice(i, 1); scene.remove(p.m); p.m.traverse(o => { if (o.material) o.material.dispose(); });
  if (p.owner !== 'P') return;
  if (p.kind === 'spear' && p.item) spawnDrop(p.pos.x, p.pos.y + .2, p.pos.z, p.item.id, 1, p.item.dur, true);
  else if (p.kind === 'arrow' && landed && Math.random() < .55 && !R().unlimited) spawnDrop(p.pos.x, p.pos.y + .2, p.pos.z, I.arrow, 1, 0, true);
}
function cbProj(dt) {
  const w = game.w;
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const p = PROJ[i]; p.life -= dt; p.vel.y -= (p.kind === 'spear' ? 14 : 15) * dt;
    const step = p.vel.length() * dt, dir = _cbD.copy(p.vel).normalize(); let hit = null, ht = step;
    for (const e of mobs) {
      if (e === p.owner || e === RIDE.e || e.hp <= 0 || (p.owner === 'P' && e.tame) || (p.owner !== 'P' && MOBDEF[e.type].human)) continue;
      const r = rayBox(p.pos, dir, [e.pos.x - e.hw - .05, e.pos.y, e.pos.z - e.hw - .05, e.pos.x + e.hw + .05, e.pos.y + e.h, e.pos.z + e.hw + .05]); if (r && r.t >= 0 && r.t < ht) { ht = r.t; hit = e; }
    }
    if (p.owner !== 'P' && !P.dead && !P.spectator) { const r = rayBox(p.pos, dir, [P.pos.x - .35, P.pos.y, P.pos.z - .35, P.pos.x + .35, P.pos.y + 1.8, P.pos.z + .35]); if (r && r.t >= 0 && r.t < ht) { ht = r.t; hit = 'P'; } }
    let wall = false; for (let s = 0; s < ht; s += .15) if (isOpq(w.get(Math.floor(p.pos.x + dir.x * s), Math.floor(p.pos.y + dir.y * s), Math.floor(p.pos.z + dir.z * s)))) { ht = Math.max(0, s - .12); hit = null; wall = true; break; }
    p.pos.addScaledVector(dir, ht);
    if (hit === 'P') { damage(p.dmg, 'mob', p.owner && p.owner.pos ? p.owner.pos.clone() : null); cbEnd(p, i, false); continue; }
    if (hit) {
      if (p.owner === 'P') { hurtMob(hit, p.dmg, P.pos); hitMarker(hit.hp <= 0); comicPop(hit.pos.x, hit.pos.y + hit.h + .25, hit.pos.z, hit.hp <= 0 ? 'K.O.!' : p.kind === 'spear' ? 'THUNK!' : 'THWIP!', hit.hp <= 0 ? 'ko' : 'hit'); }
      else hurtMob(hit, p.dmg, p.owner.pos); cbEnd(p, i, true); continue;
    }
    if (wall || p.life <= 0 || p.pos.y < -5) { cbEnd(p, i, wall); continue; }
    cbPose(p);
  }
}
function cbLook() { camera.getWorldPosition(_cbE); const d = lookDir(new THREE.Vector3()); return [_cbE.clone().addScaledVector(d, .4), d]; }
function cbFire(power) {
  CB.draw = -1;
  if (!R().unlimited) { if (!countItem(I.arrow)) { toast('No arrows'); return; } removeItem(I.arrow, 1); }
  const [o, d] = cbLook(); cbShoot('arrow', o, d.multiplyScalar(14 + 22 * power), 'P', Math.round(2 + 6 * power), null);
  wearTool(); vm.userData.swing = 1; tone(240, .12, 'triangle', .07, 110);
}
function cbThrow() {
  const s = held(), it = heldItem(), [o, d] = cbLook(); let item = null;
  if (!R().unlimited) { item = { id: s.id, dur: Math.max(1, (s.dur ?? it.tool.dur) - 1) }; P.inv[P.sel] = null; invDirty(); }
  d.multiplyScalar(22); d.y += 2; cbShoot('spear', o, d, 'P', Math.round(it.tool.dmg * 1.4), item); vm.userData.swing = 1; tone(160, .15, 'triangle', .06, 90);
}
// ----- blocking, parrying and dodging
function cbBlocker() {
  const it = heldItem(); if (it && it.tool && /shield|sword|club/.test(it.tool.type)) return [it, 'main'];
  const o = P.off && ITEMS[P.off.id]; if (o && o.tool && o.tool.type === 'shield' && !(it && (it.block !== undefined || (it.tool && it.tool.type === 'bow')))) return [o, 'off'];
  return null;
}
function cbWearBlock(b) {
  if (R().unlimited) return; if (b[1] === 'main') return wearTool();
  const s = P.off; s.dur = (s.dur ?? ITEMS[s.id].tool.dur) - 1; if (s.dur <= 0) { toast('Your ' + ITEMS[s.id].name.toLowerCase() + ' broke'); P.off = null; } invDirty();
}
function cbParry(from) {
  comicScreen('PARRY!', 'buff'); sfx('hit'); tone(900, .08, 'square', .05, 1300);
  let best = null, bd = 4; for (const e of mobs) { const d = e.pos.distanceTo(from); if (d < bd) { bd = d; best = e; } }
  if (best) { best.atkCd = Math.max(best.atkCd, 1.8); best.shootT = Math.max(best.shootT || 0, 1.5); _cbV.subVectors(best.pos, P.pos).setY(0).normalize(); best.vel.x += _cbV.x * 7; best.vel.z += _cbV.z * 7; best.vel.y = Math.max(best.vel.y, 4); }
}
const _cbDamage = damage;
damage = function (n, src, from) {
  if ((src === 'mob' || src === 'blast') && CB.dodgeT > 0) { comicScreen('MISS!', 'buff'); return; }
  if (src === 'mob' && from && CB.blocking) {
    const f = lookDir(_cbF).setY(0).normalize(), to = _cbT.subVectors(from, P.pos).setY(0), l = to.length();
    if (l < .05 || f.dot(to.divideScalar(l)) > .34) { // in front of you, within about 70 degrees
      const b = cbBlocker(); if (!b) return _cbDamage(n, src, from);
      if (CB.blockT < .28) return cbParry(from);
      if (R().hunger) P.stamina = Math.max(0, P.stamina - 9); cbWearBlock(b); tone(320, .06, 'square', .05, 200);
      const k = b[0].tool.type === 'shield' ? 1 - b[0].block : .55; if (n * k < .5) { comicScreen('BLOCK!', 'buff'); return; }
      return _cbDamage(n * k, src, null);
    }
  }
  return _cbDamage(n, src, from);
};
function cbDodge() {
  if (CB.dodgeCd > 0 || P.dead || game.state !== 'play' || RIDE.e || P.fly || P.spectator || !(P.onGround || P.inWater)) return;
  if (R().hunger && P.stamina < 18) { toast('Too tired to dodge'); return; }
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.mx + PAD.mx, mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + touch.mz + PAD.mz;
  if (Math.hypot(mx, mz) < .2) { mx = 0; mz = -1; } const l = Math.hypot(mx, mz); mx /= l; mz /= l;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  CB.dash = [(fx * mz + rx * mx) * 13, (fz * mz + rz * mx) * 13]; CB.dodgeT = .32; CB.dodgeCd = .75; P.vel.y = Math.max(P.vel.y, 3.4);
  if (R().hunger) P.stamina -= 18; tone(520, .12, 'sine', .04, 260);
}
addEventListener('keydown', e => { if (e.code === 'KeyV' && game.state === 'play' && e.target.tagName !== 'INPUT') cbDodge(); });
const _cbUpdatePlayer = updatePlayer;
updatePlayer = function (dt) {
  if (CB.dodgeT > 0) { P.vel.x = CB.dash[0]; P.vel.z = CB.dash[1]; }
  const r = _cbUpdatePlayer(dt);
  if ((CB.blocking || CB.draw >= 0) && !RIDE.e && CB.dodgeT <= 0) { const k = Math.hypot(P.vel.x, P.vel.z); if (k > 2.4) { P.vel.x *= 2.4 / k; P.vel.z *= 2.4 / k; } }
  return r;
};
// ----- use: draw the bow, throw the spear, trade with a trader
const CB_INTER = new Set(['chest', 'workbench', 'chemist_bench', 'kiln', 'campfire', 'drying_rack', 'bed', 'bedroll', 'berry_bush', 'brazier'].map(k => B[k]).filter(x => x !== undefined));
const cbInter = () => { const h = ix.target; return h && (CB_INTER.has(h.id) || isDoor(h.id)); };
const cbPad = i => { if (!PAD.on || !navigator.getGamepads) return false; const g = navigator.getGamepads()[PAD.idx], b = g && g.buttons[i]; return !!(b && (b.pressed || b.value > .5)); };
const _cbUse = useAction;
useAction = function () {
  const it = heldItem(), e = ix.ent;
  if (e && MOBDEF[e.type].npc) return cbOpenTrade(e);
  if (it && it.tool && !P.spectator && !cbInter() && !(e && e.tame)) {
    if (it.tool.type === 'bow') { if (CB.draw < 0) { CB.draw = 0; CB.held = mouse.r || cbPad(6); } return; }
    if (it.tool.type === 'spear') return cbThrow();
  }
  return _cbUse();
};
// ----- people: wandering traders and raiders, built from blocks like the old creatures
MOBDEF.trader = { name: 'Wandering trader', hp: 20, hw: .3, h: 1.85, speed: 1.4, run: 4.6, kind: 'npc', npc: true, human: true, drops: [], col: [0x2f5a7a, 0x4a3a2a, 0xe0b890], snd: 240 };
MOBDEF.raider = { name: 'Raider', hp: 16, hw: .3, h: 1.85, speed: 2.4, run: 4.4, kind: 'hostile', human: true, dmg: 3, drops: [['flint', 0, 2], ['raw_meat', 0, 2], ['arrow', 0, 3], ['copper_ingot', 0, 1]], col: [0x6a2a22, 0x3a3028, 0xd8a878], snd: 150 };
MOBDEF.archer = { name: 'Raider archer', hp: 12, hw: .3, h: 1.85, speed: 2.4, run: 4.2, kind: 'hostile', human: true, dmg: 2, drops: [['arrow', 1, 4], ['fiber', 0, 2]], col: [0x4a4a22, 0x2a3a22, 0xd8a878], snd: 170 };
function cbHuman(type) {
  const d = MOBDEF[type], g = new THREE.Group(), parts = { legs: [] }, mats = [];
  const M = c => { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.base = new THREE.Color(c); mats.push(m); return m; };
  const box = (w, h, dd, x, y, z, c, par) => { const m = new THREE.Mesh(mobGeo, M(c)); m.scale.set(w, h, dd); m.position.set(x, y, z); m.layers.enable(2); (par || g).add(m); return m; };
  const limb = (w, h, x, y, c) => { const p = new THREE.Group(); p.position.set(x, y, 0); box(w, h, w, 0, -h / 2, 0, c, p); g.add(p); return p; };
  const [coat, legs, skin] = d.col;
  box(.48, .62, .28, 0, 1.12, 0, coat); const hd = new THREE.Group(); hd.position.set(0, 1.64, 0); g.add(hd); parts.head = hd;
  box(.4, .4, .4, 0, 0, 0, skin, hd); box(.08, .06, .02, .1, .02, -.205, 0x222222, hd); box(.08, .06, .02, -.1, .02, -.205, 0x222222, hd);
  if (type === 'trader') { box(.64, .05, .64, 0, .23, 0, 0x6a4a22, hd); box(.38, .18, .38, 0, .34, 0, 0x6a4a22, hd); box(.46, .52, .22, 0, 1.12, .26, 0x8a6a3a); box(.5, .1, .26, 0, 1.4, .26, 0x5a4a2a); }
  else { box(.44, .14, .44, 0, .22, 0, 0x2a221c, hd); box(.42, .14, .04, 0, -.1, -.205, 0x7a1a14, hd); box(.5, .12, .3, 0, 1.43, 0, 0x5a4a3a); if (type === 'archer') box(.06, .74, .06, .16, 1.15, .18, 0x7a5232); }
  const aL = limb(.16, .64, .33, 1.42, coat), aR = limb(.16, .64, -.33, 1.42, coat), lR = limb(.2, .8, -.12, .8, legs), lL = limb(.2, .8, .12, .8, legs);
  if (type === 'raider') box(.1, .44, .1, 0, -.72, -.12, 0x6a4a2a, aR);
  parts.legs.push(aL, aR, lR, lL); return { g, parts, mats };
}
const _cbModel = mobModel;
mobModel = function (type) { return MOBDEF[type] && MOBDEF[type].human ? cbHuman(type) : _cbModel(type); };
const _cbHurt = hurtMob;
hurtMob = function (e, dmg, from) { if (MOBDEF[e.type].npc) { e.scared = true; e.flee = 40; if (CB.trader === e) cbCloseTrade(); } return _cbHurt(e, dmg, from); };
// raider archers keep their distance and shoot, leading a moving target a little
function cbSight(e) {
  const w = game.w, ax = e.pos.x, ay = e.pos.y + 1.5, az = e.pos.z, bx = P.pos.x - ax, by = P.pos.y + 1.4 - ay, bz = P.pos.z - az, n = Math.ceil(Math.hypot(bx, by, bz) / .5);
  for (let k = 1; k < n; k++) if (isOpq(w.get(Math.floor(ax + bx * k / n), Math.floor(ay + by * k / n), Math.floor(az + bz * k / n)))) return false; return true;
}
function cbMobShoot(e) {
  const o = new THREE.Vector3(e.pos.x, e.pos.y + 1.45, e.pos.z), tgt = new THREE.Vector3(P.pos.x, P.pos.y + 1.1, P.pos.z), sp = 24, t = o.distanceTo(tgt) / sp;
  tgt.addScaledVector(P.vel, t * .6); const v = tgt.sub(o).normalize().multiplyScalar(sp); v.y += 7.5 * t; v.x += (Math.random() - .5) * 1.4; v.z += (Math.random() - .5) * 1.4;
  cbShoot('arrow', o, v, e, MOBDEF[e.type].dmg + 1, null); tone(260, .1, 'triangle', .05, 130);
}
function cbArcher(e, dt) {
  const d = MOBDEF[e.type], toP = _cbT.set(P.pos.x - e.pos.x, 0, P.pos.z - e.pos.z), dist = toP.length() || 1;
  const can = !P.dead && !P.spectator && R().damage && R().hostiles !== false; let tx = 0, tz = 0, spd = 0, state = 'idle';
  if (can && dist < 26) {
    const ux = toP.x / dist, uz = toP.z / dist;
    if (dist < 7) { tx = -ux; tz = -uz; spd = d.run; state = 'flee'; }
    else if (dist > 15) { tx = ux; tz = uz; spd = d.run; state = 'chase'; }
    else { if (!e.strafe || Math.random() < dt * .3) e.strafe = Math.random() < .5 ? 1 : -1; tx = -uz * e.strafe; tz = ux * e.strafe; spd = d.speed * .7; state = 'wander'; }
    e.shootT = (e.shootT ?? 1.5) - dt; if (e.shootT <= 0 && dist < 22 && cbSight(e)) { e.shootT = 2.2 + Math.random(); cbMobShoot(e); }
  } else if (e.home && Math.hypot(e.pos.x - e.home[0], e.pos.z - e.home[2]) > 6) { const hx = e.home[0] - e.pos.x, hz = e.home[2] - e.pos.z, l = Math.hypot(hx, hz); tx = hx / l; tz = hz / l; spd = d.speed; state = 'wander'; }
  _xMove(e, dt, { tx, tz, spd, state, chase: state === 'chase' });
  if (can && dist < 26) e.yaw = Math.atan2(-toP.x, -toP.z);
}
// ----- traders
const TRADES = [[['hide', 3], ['arrow', 8]], [['rare_pelt', 1], ['iron_ingot', 4]], [['rare_pelt', 1], ['bronze_ingot', 4]], [['wheat', 10], ['copper_ingot', 2]], [['bone', 6], ['arrow', 6]], [['coal', 8], ['iron_ingot', 1]],
  [['berries', 12], ['wheat_seeds', 6]], [['copper_ingot', 3], ['bow', 1]], [['iron_ingot', 2], ['iron_shield', 1]], [['flint', 6], ['arrow', 10]], [['raw_meat', 6], ['jerky', 4]], [['rare_pelt', 2], ['iron_sword', 1]],
  [['hide', 4], ['healing_salve', 1]], [['cooked_meat', 4], ['bandage', 3]], [['iron_ingot', 1], ['lantern', 1]]].filter(t => I[t[0][0]] !== undefined && I[t[1][0]] !== undefined);
function cbOffers(e) { if (!e.offers) { const r = mulberry32(e.seed || 1), pool = TRADES.slice(); e.offers = []; while (e.offers.length < 5 && pool.length) e.offers.push(pool.splice(Math.floor(r() * pool.length), 1)[0]); } return e.offers; }
function cbOpenTrade(e) {
  if (e.scared) { toast('The trader will not deal with you now'); return; }
  CB.trader = e; game.state = 'ui'; if (document.pointerLockElement) document.exitPointerLock(); mouse.l = mouse.r = false; touch.mine = false;
  let el = $('cbTrade');
  if (!el) {
    el = document.createElement('div'); el.id = 'cbTrade';
    el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;background:rgba(20,18,15,.95);border:2px solid rgba(239,230,210,.35);border-radius:12px;padding:12px 14px;color:#efe6d2;font:600 14px system-ui,sans-serif;width:min(360px,92vw);max-height:84vh;overflow:auto';
    el.addEventListener('click', ev => { const b = ev.target.closest('[data-t]'); if (b) cbTrade(+b.dataset.t); if (ev.target.closest('[data-x]')) cbCloseTrade(); });
    el.addEventListener('touchstart', ev => ev.stopPropagation(), { passive: true }); document.body.appendChild(el);
  }
  cbRenderTrade(); el.style.display = ''; sfx('pick');
}
function cbRenderTrade() {
  const e = CB.trader, el = $('cbTrade'); if (!e || !el) return;
  const img = id => `<img src="${itemIcon(id)}" alt="" style="width:28px;height:28px;image-rendering:pixelated;vertical-align:middle">`;
  el.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>Wandering trader</b><span data-x style="cursor:pointer;padding:4px 10px;border:1px solid rgba(239,230,210,.35);border-radius:8px">Close</span></div>' +
    cbOffers(e).map(([a, b], i) => { const ok = R().unlimited || countItem(I[a[0]]) >= a[1]; return `<div style="display:flex;align-items:center;gap:6px;margin:6px 0;opacity:${ok ? 1 : .5}">${img(I[a[0]])}<span style="min-width:110px">${a[1]} ${ITEMS[I[a[0]]].name.toLowerCase()}</span>&#10140; ${img(I[b[0]])}<span style="flex:1">${b[1]} ${ITEMS[I[b[0]]].name.toLowerCase()}</span><span data-t="${i}" style="cursor:pointer;padding:4px 10px;border-radius:8px;background:${ok ? '#b8642c' : '#444'}">Trade</span></div>`; }).join('');
}
function cbTrade(i) {
  const e = CB.trader; if (!e) return; const [a, b] = cbOffers(e)[i];
  if (!R().unlimited) { if (countItem(I[a[0]]) < a[1]) { toast('You need ' + a[1] + ' ' + ITEMS[I[a[0]]].name.toLowerCase()); return; } removeItem(I[a[0]], a[1]); }
  give(I[b[0]], b[1]); sfx('pick'); cbRenderTrade();
}
function cbCloseTrade() { const el = $('cbTrade'); if (el) el.style.display = 'none'; if (CB.trader) { CB.trader = null; if (game.state === 'ui') game.state = 'play'; invDirty(); } }
const _cbCloseInv = closeInv;
closeInv = function () { if (CB.trader) return cbCloseTrade(); return _cbCloseInv(); };
function cbTraders(dt) {
  const w = game.w; let tr = mobs.find(e => e.type === 'trader');
  CB.tradeT -= dt;
  if (!tr && CB.tradeT <= 0) {
    CB.tradeT = 20; if (game.map || game.day < 2 || game.dayF < .45 || Math.random() > .07) return;
    const a = Math.random() * 6.283, x = Math.floor(P.pos.x + Math.cos(a) * 22), z = Math.floor(P.pos.z + Math.sin(a) * 22);
    if (!w.loaded(x, z)) return; const y = w.topAt(x, z) + 1; if (!canStand(x, y, z) || isLiquid(w.get(x, y - 1, z))) return;
    tr = spawnMob('trader', x + .5, y, z + .5, { persist: true, home: [x + .5, y, z + .5] }); tr.seed = (Math.random() * 1e9) | 0; tr.leaveT = 420; toast('A wandering trader has come by'); return;
  }
  if (!tr) return;
  tr.leaveT -= dt; const dd = Math.hypot(tr.pos.x - P.pos.x, tr.pos.z - P.pos.z);
  if ((tr.leaveT < 0 || game.dayF < .3) && dd > 24 && CB.trader !== tr) { removeMob(tr); return; }
  if (dd < 5 && !tr.scared) { tr.t = 1; tr.state = 'idle'; tr.vel.x *= .5; tr.vel.z *= .5; tr.yaw = Math.atan2(P.pos.x - tr.pos.x, P.pos.z - tr.pos.z) + Math.PI; }
  if (CB.trader === tr && dd > 7) cbCloseTrade();
}
// ----- raider camps: a palisade, tents, a war fire and a loot chest in about 4 of every 10 open areas of 192 blocks
const CAMP = { size: 192, told: new Set() };
function cbCamp(w, rx, rz) {
  if (!w._cb) w._cb = new Map(); const key = rx + ',' + rz; if (w._cb.has(key)) return w._cb.get(key);
  let site = null;
  if (!game.map && hash3(rx, 31, rz, w.seed + 5) < .42) {
    const cx = rx * CAMP.size + 28 + Math.floor(hash3(rx, 32, rz, w.seed) * (CAMP.size - 56)), cz = rz * CAMP.size + 28 + Math.floor(hash3(rx, 33, rz, w.seed) * (CAMP.size - 56)), h = w.column(cx, cz).h;
    let flat = h > SEA + 1 && h < SEA + 24 && Math.hypot(cx, cz) > 90;
    for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [0, 0]]) { const c = w.column(cx + dx, cz + dz); if (Math.abs(c.h - h) > 4 || c.h <= SEA) flat = false; }
    if (flat) site = cbCampBuild(w, cx, cz, h, 'c' + key);
  }
  w._cb.set(key, site); return site;
}
function cbCampBuild(w, cx, cz, h, id) {
  const L = [], put = (x, y, z, b) => { if (b !== undefined && y > 1 && y < WH - 1) L.push([x, y, z, b]); }, R2 = 11 * 11;
  const thatch = B.thatch !== undefined ? B.thatch : B.planks, ground = w.column(cx, cz).bio === 'desert' ? B.sand : B.grass;
  for (let x = -11; x <= 11; x++) for (let z = -11; z <= 11; z++) {
    if (x * x + z * z > R2) continue; const c = w.column(cx + x, cz + z);
    for (let y = h + 1; y <= c.h + 1; y++) put(cx + x, y, cz + z, B.air); for (let y = c.h + 1; y < h; y++) put(cx + x, y, cz + z, B.dirt); put(cx + x, h, cz + z, ground);
    const r = Math.round(Math.hypot(x, z)); if (r === 10 && Math.abs(z) > 1 && Math.abs(x) > 1 || r === 10 && Math.abs(x) <= 1) for (let y = h + 1; y <= h + 3; y++) put(cx + x, y, cz + z, B.log); // palisade, gates east and west
  }
  put(cx + 10, h + 4, cz - 2, B.torch); put(cx - 10, h + 4, cz + 2, B.torch);
  const tents = [[-6, -5], [3, -6], [-4, 4]];
  for (const [tx, tz] of tents) for (let d = 0; d < 4; d++) { put(cx + tx + d, h + 1, cz + tz - 1, thatch); put(cx + tx + d, h + 1, cz + tz + 1, thatch); put(cx + tx + d, h + 2, cz + tz, thatch); }
  put(cx, h + 1, cz, B.log); put(cx, h + 2, cz, B.brazier_lit); put(cx + 3, h + 1, cz + 3, B.campfire);
  const chest = [cx + tents[0][0] + 1, h + 1, cz + tents[0][1]]; put(...chest, B.chest);
  w.addStructure(L); w.genChests.add(pk(...chest)); if (!w._cbChest) w._cbChest = new Map();
  const site = { id, cx, cz, h, fire: [cx, h + 2, cz], chest, left: 3 + Math.floor(hash3(cx, h, cz, w.seed) * 3), spawned: false };
  w._cbChest.set(pk(...chest), site); return site;
}
const _cbGenerate = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const rx = Math.floor(cx * CS / CAMP.size), rz = Math.floor(cz * CS / CAMP.size);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cbCamp(this, rx + a, rz + b);
  return _cbGenerate.call(this, cx, cz, pre);
};
const cbCleared = s => game.w.get(...s.fire) !== B.brazier_lit;
const _cbRollLoot = rollLoot;
rollLoot = function (key) {
  const w = game.w; if (!(w._cbChest && w._cbChest.has(key))) return _cbRollLoot(key);
  const r = mulberry32(strSeed(key) ^ w.seed), out = Array(18).fill(null);
  const table = [['arrow', 6, 14], ['iron_ingot', 1, 3], ['bronze_ingot', 1, 3], ['copper_ingot', 2, 4], ['cooked_meat', 2, 5], ['bandage', 1, 3], ['rare_pelt', 1, 1], ['hide', 2, 4], ['jerky', 2, 4]].filter(t => I[t[0]] !== undefined);
  const n = 4 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  const gear = ['bow', 'wooden_shield', 'iron_shield', 'bronze_sword', 'iron_spear'].filter(k => I[k] !== undefined); let s = Math.floor(r() * 18); while (out[s]) s = (s + 1) % 18;
  out[s] = { id: I[gear[Math.floor(r() * gear.length)]], n: 1, dur: 200 }; return out;
};
function cbCamps(dt) {
  const w = game.w; if (!w._cb || R().hostiles === false) return;
  for (const s of w._cb.values()) {
    if (!s) continue; const dd = Math.hypot(P.pos.x - s.cx, P.pos.z - s.cz);
    if (dd > 80 || !w.loaded(s.cx, s.cz) || cbCleared(s)) continue;
    if (dd < 40 && !CAMP.told.has(s.id)) { CAMP.told.add(s.id); toast('Smoke rises from a raider camp'); }
    const alive = mobs.filter(e => e.camp === s.id);
    if (!s.spawned && dd < 32 && s.left > 0) {
      s.spawned = true;
      for (let k = 0; k < s.left; k++) { const a = k / s.left * 6.283, x = s.cx + Math.cos(a) * 5, z = s.cz + Math.sin(a) * 5; const e = spawnMob(k % 3 === 2 ? 'archer' : 'raider', x, s.h + 1.05, z, { home: [s.cx, s.h + 1, s.cz] }); e.camp = s.id; }
    }
    if (s.spawned && !alive.length && dd > 50) s.spawned = false; // they come back if you leave
    for (const e of alive) if (Math.hypot(e.pos.x - s.cx, e.pos.z - s.cz) > 16 && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) > 18) { e.vel.x += (s.cx - e.pos.x) * .02; e.vel.z += (s.cz - e.pos.z) * .02; }
  }
}
// ----- hard nights: creatures raid your base
const cbHardNight = () => game.day >= 4 && game.day % 4 === 0;
function cbHard(id) { const k = BLOCKS[id].key; if (/door|plank|thatch|log_wall|fence|roof|glass|leaves/.test(k)) return 3; if (/log|wood/.test(k)) return 5; return 9; }
function cbDig(e, dt) {
  const w = game.w, sp = Math.hypot(e.vel.x, e.vel.z), tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, l = Math.hypot(tx, tz);
  if (sp > .6 || l < 1.6 || l > 18) { e.digT = 0; return; }
  const fx = Math.floor(e.pos.x + tx / l * (e.hw + .5)), fz = Math.floor(e.pos.z + tz / l * (e.hw + .5));
  for (const dy of [0, 1]) {
    const y = Math.floor(e.pos.y + .1) + dy, id = w.get(fx, y, fz); if (!isOpq(id) && !isDoor(id)) continue; if (id === B.bedrock) return;
    const k = pk(fx, y, fz); e.digT = (e.digK === k ? e.digT : 0) + dt; e.digK = k;
    if (Math.random() < dt * 4) { burst(fx + .5, y + .5, fz + .5, [120, 100, 80], 3, 1.5, .08, .4); sfx('dig', BLOCKS[id].tool); }
    if (e.digT >= cbHard(id)) { w.set(fx, y, fz, B.air); if (isDoor(id)) for (const d of [-1, 1]) if (isDoor(w.get(fx, y + d, fz))) w.set(fx, y + d, fz, B.air); sfx('break', BLOCKS[id].tool); e.digT = 0; }
    return;
  }
}
function cbRaid(dt) {
  if (game.map || R().hostiles === false || !R().damage || P.spectator) return;
  const atBase = r => nearBase(P.pos.x, P.pos.z, r);
  if (cbHardNight() && game.dayF < .45 && game.dayF > .3 && CB.warned !== game.day && atBase(40)) { CB.warned = game.day; toast('The air feels wrong. Tonight is a hard night: creatures will come for your base'); }
  if (!CB.raid && cbHardNight() && game.dayF < .3 && CB.lastRaid !== game.day && atBase(30)) { CB.lastRaid = game.day; CB.raid = { wave: 0, next: 4, c: [P.pos.x, P.pos.z] }; toast('Hard night! Hold your base'); sfx('boom'); }
  const r = CB.raid; if (!r) return;
  const left = mobs.filter(e => e.raid);
  if (game.dayF > .35) { for (const e of left) e.raid = false; CB.raid = null; toast('Dawn breaks. The raid is over'); return; }
  r.next -= dt;
  if (r.wave < 3 && r.next <= 0) {
    r.next = 45; r.wave++; const w = game.w, n = 2 + r.wave + (game.mode === 'hardcore' ? 2 : 0); let made = 0;
    for (let k = 0; k < n * 4 && made < n; k++) {
      const a = Math.random() * 6.283, x = Math.floor(r.c[0] + Math.cos(a) * 24), z = Math.floor(r.c[1] + Math.sin(a) * 24); if (!w.loaded(x, z)) continue;
      const y = w.topAt(x, z) + 1; if (!canStand(x, y, z)) continue;
      const t = r.wave === 1 ? 'husk' : ['husk', 'crawler', 'wolf'][made % 3], e = spawnMob(t, x + .5, y, z + .5); e.raid = true; e.aggro = 999; made++;
      if (r.wave === 3 && made === 1 && t === 'husk') { e.hp = 44; e.brute = true; wlSize(e, 1.3); }
    }
    toast(r.wave === 3 ? 'The last wave comes, with a brute' : 'Wave ' + r.wave + ' of 3 is coming'); sfx('mob', 90);
  }
  if (r.wave >= 3 && r.next < 40 && !left.length) {
    CB.raid = null; toast('You held your base through the hard night'); sfx('win');
    for (const [k, a] of [['iron_ingot', 2], ['arrow', 8], ['cooked_meat', 3]]) if (I[k] !== undefined) spawnDrop(P.pos.x, P.pos.y + 1, P.pos.z, I[k], a, 0, true);
  }
}
const _cbKill = killMob;
killMob = function (e, byPlayer) {
  const w = game.w;
  if (e.camp && w && w._cb) for (const s of w._cb.values()) if (s && s.id === e.camp && !cbCleared(s)) { s.left = Math.max(0, s.left - 1); if (!s.left) { w.set(...s.fire, B.brazier); toast('The raider camp is cleared. Its war fire goes out'); sfx('win'); } }
  e.camp = null; return _cbKill(e, byPlayer);
};
// ----- every frame: arrows, the bow, blocking, dodging, archers and raiders, traders, camps, raids
const _cbUpdateMobs = updateMobs;
updateMobs = function (dt) {
  const mine = mobs.filter(e => e.type === 'archer' || (e.raid && e.pos.distanceTo(P.pos) > 18));
  for (const e of mine) mobs.splice(mobs.indexOf(e), 1);
  _cbUpdateMobs(dt); mobs.push(...mine.filter(e => !mobs.includes(e) && e.hp > 0 && e.mesh.parent));
  for (const e of mine) {
    if (!mobs.includes(e)) continue;
    if (e.type === 'archer') { cbArcher(e, dt); continue; }
    const tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, l = Math.hypot(tx, tz) || 1; _xMove(e, dt, { tx: tx / l, tz: tz / l, spd: MOBDEF[e.type].run, state: 'chase', chase: true });
  }
  if (!game.w) return;
  cbProj(dt);
  for (const e of mobs) if (e.raid) cbDig(e, dt);
  if (game.state === 'play' || game.state === 'ui') { cbTraders(dt); cbCamps(dt); cbRaid(dt); }
  cbInput(dt);
};
function cbInput(dt) {
  CB.dodgeT -= dt; CB.dodgeCd -= dt;
  const play = game.state === 'play' && !P.dead && !P.spectator, it = heldItem();
  const pd = cbPad(8); if (pd && !CB.padPrev && play) cbDodge(); CB.padPrev = pd;
  const hold = mouse.r || cbPad(6) || CB.touchBlock;
  if (CB.draw >= 0) {
    if (!play || !it || !it.tool || it.tool.type !== 'bow') CB.draw = -1;
    else { CB.draw += dt; const pw = Math.min(1, CB.draw / .8); if (CB.held ? !(mouse.r || cbPad(6)) : pw >= 1) { if (CB.draw > .15) cbFire(pw); else CB.draw = -1; } }
  }
  const b = play && hold && CB.draw < 0 && !RIDE.e && (P.stamina > 5 || !R().hunger) && cbBlocker();
  if (b) { if (!CB.blocking) CB.blockT = 0; CB.blocking = true; CB.blockT += dt; } else CB.blocking = false;
  // first-time tips, the draw bar, touch buttons
  const ty = it && it.tool && it.tool.type; if (play && ty && !CB.told[ty]) {
    const tip = { bow: 'Hold use to draw the bow, let go to shoot', spear: 'Use to throw your spear, then pick it up again', shield: 'Hold use to block. Block just as a hit lands to parry', sword: 'Hold use to block. Block just as a hit lands to parry' }[ty];
    CB.told[ty] = 1; if (tip) toast(tip);
  }
  if (!CB.hud) { CB.hud = document.createElement('div'); CB.hud.style.cssText = 'position:fixed;left:50%;top:57%;transform:translateX(-50%);pointer-events:none;z-index:20;font:800 12px system-ui,sans-serif;color:#efe6d2;text-shadow:0 1px 2px #000;text-align:center'; document.body.appendChild(CB.hud); }
  const txt = CB.draw >= 0 ? `<div style="width:90px;height:6px;background:rgba(0,0,0,.5);border-radius:3px"><div style="height:100%;width:${Math.min(1, CB.draw / .8) * 100}%;background:#e8642c;border-radius:3px"></div></div>` : CB.blocking ? 'BLOCKING' : '';
  if (CB.hud._t !== txt) { CB.hud.innerHTML = txt; CB.hud._t = txt; }
  CB.uiT -= dt; if (CB.uiT > 0) return; CB.uiT = .4;
  const tc = $('touch'); if (!tc || !document.body.classList.contains('touch')) return;
  if (!$('tBlock')) {
    const mk = (id, txt, css) => { const d = document.createElement('div'); d.className = 'b'; d.id = id; d.textContent = txt; d.style.cssText = css; tc.appendChild(d); return d; };
    const bl = mk('tBlock', 'BLOCK', 'right:calc(104px + env(safe-area-inset-right));bottom:calc(46px + env(safe-area-inset-bottom));width:54px;height:54px;font-size:10px');
    bl.addEventListener('touchstart', e => { e.preventDefault(); CB.touchBlock = true; bl.classList.add('on'); }, { passive: false });
    bl.addEventListener('touchend', e => { e.preventDefault(); CB.touchBlock = false; bl.classList.remove('on'); });
    const dg = mk('tDodge', 'DODGE', 'left:calc(160px + env(safe-area-inset-left));bottom:calc(160px + env(safe-area-inset-bottom));width:50px;height:50px;font-size:10px');
    dg.addEventListener('touchstart', e => { e.preventDefault(); cbDodge(); }, { passive: false });
  }
  $('tBlock').style.display = cbBlocker() ? '' : 'none'; $('tDodge').style.display = R().damage ? '' : 'none';
}
// hints, controller help, the extra save (last raid night), a fresh world clears arrows in flight
const _cbInteract = interact;
interact = function (dt) {
  _cbInteract(dt); const e = ix.ent, h = $('hint');
  if (e && MOBDEF[e.type].npc) h.textContent = e.scared ? 'Wandering trader · scared of you' : 'Wandering trader · Use: trade';
  else if (!e && !ix.target && heldItem() && heldItem().tool && heldItem().tool.type === 'bow') h.textContent = 'Use: draw · ' + (R().unlimited ? 'unlimited' : countItem(I.arrow)) + ' arrows';
};
const _cbPadHelp = padHelp;
padHelp = function () { _cbPadHelp(); const el = document.getElementById('padHelp'); if (el && PAD.on) el.innerHTML += '<kbd>' + padLabel(8) + '</kbd><span>Dodge</span><kbd>' + padLabel(6) + ' held</kbd><span>Block with a sword or shield, draw a bow</span>'; };
function cbSaveData() { return { raidDay: CB.lastRaid }; }
function cbLoadData(x) {
  CB.lastRaid = x.raidDay || 0; CB.raid = null; CB.draw = -1; CB.blocking = false; cbCloseTrade(); CAMP.told.clear();
  while (PROJ.length) { const p = PROJ.pop(); scene.remove(p.m); }
}
