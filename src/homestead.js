// ===== Homestead: furniture and storage, traps and defences, map and waypoints =====
// ---------- storage: barrels hold 18 like a chest, crates hold 36 ----------
const _hsOpen = openInv;
openInv = function (ctx) {
  if (ctx && ctx.chest && ctx.store === B.crate && !game.w.chests.has(ctx.chest)) game.w.chests.set(ctx.chest, Array(36).fill(null));
  return _hsOpen(ctx);
};

// ---------- traps and defences ----------
const DEF = { t: 0, turrets: new Map(), bells: new Map(), bellT: 0 };
const DEF_IDS = new Set([B.dart_turret, B.alarm_bell]);
function defTrack(x, y, z, id) { const k = pk(x, y, z); DEF.turrets.delete(k); DEF.bells.delete(k); if (id === B.dart_turret) DEF.turrets.set(k, { x, y, z, cd: 0 }); else if (id === B.alarm_bell) DEF.bells.set(k, { x, y, z }); }
const _hsSet = World.prototype.set;
World.prototype.set = function (x, y, z, id, opt) { const old = this.get(x, y, z), r = _hsSet.call(this, x, y, z, id, opt); if (this === game.w && (DEF_IDS.has(id) || DEF_IDS.has(old))) defTrack(x, y, z, this.get(x, y, z)); return r; };
function defScan(w) { // after a load, find the turrets and bells already built
  DEF.turrets.clear(); DEF.bells.clear();
  for (const [ckey, e] of w.edits) { const [cx, cz] = ckey.split(',').map(Number); for (const [i, id] of e) if (DEF_IDS.has(id)) { const lx = i % CS, lz = ((i / CS) | 0) % CS, y = (i / (CS * CS)) | 0; defTrack(cx * CS + lx, y, cz * CS + lz, id); } }
}
const hsHostile = e => !e.dead && MOBDEF[e.type] && MOBDEF[e.type].kind === 'hostile' && !e.tame;
function clearShot(w, a, b) { // no solid block between the turret's face and the target's chest
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, n = Math.ceil(Math.hypot(dx, dy, dz) * 2);
  for (let i = 2; i < n; i++) { const t = i / n, id = w.get(Math.floor(a.x + dx * t), Math.floor(a.y + dy * t), Math.floor(a.z + dz * t)); if (id && BLOCKS[id].solid && BLOCKS[id].opaque) return false; }
  return true;
}
const _from = new THREE.Vector3();
function defTick(dt) {
  if (game.state !== 'play') return;
  DEF.t -= dt; if (DEF.t > 0) return; DEF.t = .25;
  const w = game.w;
  for (const e of mobs) { if (!hsHostile(e)) continue;
    const x = Math.floor(e.pos.x), y = Math.floor(e.pos.y), z = Math.floor(e.pos.z);
    if (w.get(x, y, z) === B.spikes || w.get(x, y - 1, z) === B.spikes) { e.vel.x *= .3; e.vel.z *= .3; e._spk = (e._spk || 0) - .25; if (e._spk <= 0) { e._spk = 1; hurtMob(e, 3); } continue; }
    for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const px = Math.floor(e.pos.x + ax * (MOBDEF[e.type].hw + .15)), pz = Math.floor(e.pos.z + az * (MOBDEF[e.type].hw + .15)); if (w.get(px, y, pz) === B.palisade) { e._pal = (e._pal || 0) - .25; if (e._pal <= 0) { e._pal = 1; _from.set(px + .5, e.pos.y, pz + .5); hurtMob(e, 1, _from); } break; } }
  }
  for (const t of DEF.turrets.values()) { t.cd -= .25; if (t.cd > 0) continue;
    let best = null, bd = 11; const a = { x: t.x + .5, y: t.y + .6, z: t.z + .5 };
    for (const e of mobs) { if (!hsHostile(e)) continue; const d = Math.hypot(e.pos.x - a.x, e.pos.y + e.h * .5 - a.y, e.pos.z - a.z); if (d < bd && clearShot(w, a, { x: e.pos.x, y: e.pos.y + e.h * .5, z: e.pos.z })) { bd = d; best = e; } }
    if (!best) continue; t.cd = 1.4;
    const ex = best.pos.x, ey = best.pos.y + best.h * .5, ez = best.pos.z;
    for (let i = 1; i <= 5; i++) { const f = i / 6; burst(a.x + (ex - a.x) * f, a.y + (ey - a.y) * f, a.z + (ez - a.z) * f, [200, 190, 160], 1, .2, .05, .25); }
    tone(1400, .05, 'square', .04, 700); _from.set(a.x, a.y, a.z); hurtMob(best, 4, _from);
  }
  DEF.bellT -= .25;
  if (DEF.bellT <= 0 && DEF.bells.size) for (const b of DEF.bells.values()) {
    if (Math.hypot(b.x - P.pos.x, b.z - P.pos.z) > 80) continue;
    if (mobs.some(e => hsHostile(e) && Math.hypot(e.pos.x - b.x, e.pos.z - b.z) < 14)) { DEF.bellT = 20; tone(1320, 1.4, 'sine', .14, 1290); tone(1980, 1, 'sine', .06, 1960, .02); tone(1320, 1.4, 'sine', .1, 1290, .5); toast('The alarm bell is ringing: danger near your base'); break; }
  }
}

// ---------- map and waypoints ----------
const MAPV = { cache: new Map(), R: 112, sel: -1 };
const _hsDirty = World.prototype.markDirty;
World.prototype.markDirty = function (cx, cz, lx, lz, wide) { if (this === game.w) MAPV.cache.delete(cx + ',' + cz); return _hsDirty.call(this, cx, cz, lx, lz, wide); };
function mapChunk(w, cx, cz) { // 16x16 colours of the ground from above, kept until the chunk changes
  const k = cx + ',' + cz; let c = MAPV.cache.get(k); if (c) return c;
  if (!w.chunks.has(k)) return null;
  c = new Uint8ClampedArray(CS * CS * 4);
  for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) { const wx = cx * CS + x, wz = cz * CS + z, h = w.topAt(wx, wz); let id = h >= 0 ? w.get(wx, h, wz) : 0;
    let rgb = id ? tileAvg[BLOCKS[id].faces[2]] || [120, 120, 120] : [20, 20, 30]; if (isLiquid(id)) rgb = h < SEA - 4 ? [30, 70, 140] : [50, 110, 180];
    const sh = .72 + clamp((h - SEA) / 40, -.2, .45), o = (x + z * CS) * 4; c[o] = rgb[0] * sh; c[o + 1] = rgb[1] * sh; c[o + 2] = rgb[2] * sh; c[o + 3] = 255; }
  MAPV.cache.set(k, c); return c;
}
function mapDraw() {
  const cv = $('wpMap'); if (!cv) return; const w = game.w, R = MAPV.R, S = R * 2, ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S), x0 = Math.floor(P.pos.x) - R, z0 = Math.floor(P.pos.z) - R;
  for (let cz = Math.floor(z0 / CS); cz <= Math.floor((z0 + S - 1) / CS); cz++) for (let cx = Math.floor(x0 / CS); cx <= Math.floor((x0 + S - 1) / CS); cx++) {
    const c = mapChunk(w, cx, cz); if (!c) continue;
    for (let z = 0; z < CS; z++) { const py = cz * CS + z - z0; if (py < 0 || py >= S) continue; for (let x = 0; x < CS; x++) { const px = cx * CS + x - x0; if (px < 0 || px >= S) continue; const o = (x + z * CS) * 4, q = (px + py * S) * 4; img.data[q] = c[o]; img.data[q + 1] = c[o + 1]; img.data[q + 2] = c[o + 2]; img.data[q + 3] = 255; } }
  }
  ctx.putImageData(img, 0, 0);
  const dot = (x, z, col, r) => { const px = x - x0, py = z - z0; if (px < 0 || py < 0 || px >= S || py >= S) return; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(px, py, r + 1.5, 0, 6.3); ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, py, r, 0, 6.3); ctx.fill(); };
  if (P.spawn) dot(P.spawn[0], P.spawn[2], '#ffd66b', 3);
  (game.wp || []).forEach((p, i) => dot(p.x, p.z, i === MAPV.sel ? '#ffffff' : p.col || '#7cc8ff', 3.5));
  ctx.save(); ctx.translate(R, R); ctx.rotate(-P.yaw); ctx.fillStyle = '#ff5a4a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2); ctx.lineTo(-5, 5); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
}
const hsEsc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function mapHTML() {
  const wp = game.wp || [], here = `${Math.floor(P.pos.x)}, ${Math.floor(P.pos.y)}, ${Math.floor(P.pos.z)}`;
  const rows = wp.map((p, i) => `<li class="${i === MAPV.sel ? 'cur' : ''}"><span style="color:${p.col || '#7cc8ff'}">&#9670;</span> <b>${hsEsc(p.n)}</b> <i>${Math.round(Math.hypot(p.x - P.pos.x, p.z - P.pos.z))} m</i> <button data-wps="${i}">${i === MAPV.sel ? 'Following' : 'Follow'}</button><button data-wpd="${i}">Remove</button></li>`).join('');
  return `<div class="mapv"><h3>Map</h3><canvas id="wpMap" width="${MAPV.R * 2}" height="${MAPV.R * 2}"></canvas><div class="mapside"><div>You are at ${here}. North is up; gold is your bed or campfire.</div><button data-wpadd>Mark a waypoint here</button><ul class="wpl">${rows || '<li><i>No waypoints yet.</i></li>'}</ul><button data-wpx>Close</button></div></div>`;
}
function openMap() { if (game.state === 'play') openInv({ mapv: true }); }
const WPCOL = ['#7cc8ff', '#ff8a5a', '#8aff7a', '#e57cff', '#ffe07a'];
function wpAdd(n, x, y, z, col) { game.wp = game.wp || []; if (game.wp.length >= 24) { toast('You can keep up to 24 waypoints'); return; } game.wp.push({ n, x: Math.floor(x), y: Math.floor(y), z: Math.floor(z), col: col || WPCOL[game.wp.length % WPCOL.length] }); MAPV.sel = game.wp.length - 1; }
function mapClick(ev) {
  if (!invCtx || !invCtx.mapv) { if (ev.target.closest('[data-mapopen]')) { closeInv(); openMap(); } return; }
  const t = ev.target.closest('button'); if (!t) return;
  if (t.dataset.wpadd !== undefined) wpAdd('Waypoint ' + ((game.wp || []).length + 1), P.pos.x, P.pos.y, P.pos.z);
  else if (t.dataset.wps !== undefined) { const i = +t.dataset.wps; MAPV.sel = MAPV.sel === i ? -1 : i; }
  else if (t.dataset.wpd !== undefined) { const i = +t.dataset.wpd; game.wp.splice(i, 1); if (MAPV.sel === i) MAPV.sel = -1; else if (MAPV.sel > i) MAPV.sel--; }
  else if (t.dataset.wpx !== undefined) { closeInv(); return; }
  else return;
  renderTop();
}
let mapBound = false;
const _hsTop = renderTop;
renderTop = function () {
  if (!mapBound && $('topBox')) { mapBound = true; $('topBox').addEventListener('click', mapClick); }
  if (invCtx && invCtx.mapv) { $('topBox').innerHTML = mapHTML(); mapDraw(); return; }
  _hsTop();
};
const _hsJH = journalHTML;
journalHTML = function () { return _hsJH() + '<button class="mapbtn" data-mapopen>Map and waypoints</button>'; };
function wpHud() { // the followed waypoint: an arrow and distance at the top of the screen
  let el = $('wpHud'); const p = game.wp && game.wp[MAPV.sel];
  if (!p || game.state !== 'play') { if (el) el.classList.add('hide'); return; }
  if (!el) { el = document.createElement('div'); el.id = 'wpHud'; el.addEventListener('click', openMap); document.body.appendChild(el); }
  const ang = Math.atan2(p.x - P.pos.x, -(p.z - P.pos.z)) + P.yaw, d = Math.round(Math.hypot(p.x - P.pos.x, p.z - P.pos.z));
  el.classList.remove('hide'); el.innerHTML = `<span style="display:inline-block;transform:rotate(${ang}rad);color:${p.col || '#7cc8ff'}">&#9650;</span> ${hsEsc(p.n)} ${d} m`;
  if (d < 3 && p.n === 'Last death') { game.wp.splice(MAPV.sel, 1); MAPV.sel = -1; }
}
const _hsDeath = onDeath;
onDeath = function (src) { game.wp = (game.wp || []).filter(p => p.n !== 'Last death'); wpAdd('Last death', P.pos.x, P.pos.y, P.pos.z, '#ff5a4a'); return _hsDeath(src); };
addEventListener('keydown', e => {
  if (e.code !== 'KeyM' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (game.state === 'play') openMap(); else if (game.state === 'ui' && invCtx && invCtx.mapv) closeInv();
});
const _hsPad = pollPad;
pollPad = function (dt) {
  let g = null; try { g = PAD.idx >= 0 && navigator.getGamepads ? navigator.getGamepads()[PAD.idx] : null; } catch (e) { }
  const now = !!(g && g.buttons[17] && g.buttons[17].pressed); _hsPad(dt);
  if (now && !DEF.padWas) { if (game.state === 'play') openMap(); else if (game.state === 'ui' && invCtx && invCtx.mapv) closeInv(); }
  DEF.padWas = now;
};
let hsHudT = 0;
const _hsUp = updatePlayer;
updatePlayer = function (dt) { const r = _hsUp.apply(this, arguments); defTick(dt); hsHudT -= dt; if (hsHudT <= 0) { hsHudT = .1; wpHud(); } return r; };
const _hsStart = startWorld;
startWorld = function (cfg, save) { MAPV.cache.clear(); MAPV.sel = -1; game.wp = []; const r = _hsStart(cfg, save); if (save && save.wp) game.wp = save.wp; defScan(game.w); return r; };
