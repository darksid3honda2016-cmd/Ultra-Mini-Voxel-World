// ===== Sculpt brushes, collapsing structures and falling pieces =====
// Creative brushes: Raise, Lower, Smooth, Flatten, Paint, Moss, Cracks and Chip. Raise and Lower work at any detail
// level from 1 m blocks down to 1 mm carved cells. Tab / D-pad right picks the next brush, [ ] / D-pad up and down
// set its size, Z / X / L1 / R1 the detail level; left mouse / R2 applies it, right mouse / L2 the opposite brush.
// After any edit (mining, blasting, brushes, chisel) the game checks whether nearby blocks lost their support: a
// piece no longer joined to the ground falls as one, tumbling, then shatters where it lands.
const BRUSHES = ['raise', 'dig', 'smooth', 'flatten', 'paint', 'moss', 'cracks', 'chip'];
const BRUSH_OPP = { raise: 'dig', dig: 'raise', moss: 'unmoss' };
const DETAIL = [1, 1 / 4, 1 / 16, 1 / 128, 1 / 256, 1 / 1024];
const detailName = s => s >= 1 ? '1 m' : carveName(s);
P.det = 0;
function nextBrush(step = 1) {
  const it = heldItem(); if (!it || !it.brush) return; const i = (BRUSHES.indexOf(it.brush) + step + BRUSHES.length) % BRUSHES.length;
  const s = P.inv[P.sel]; if (s) { s.id = I['brush_' + BRUSHES[i]]; invDirty(); } toast(ITEMS[I['brush_' + BRUSHES[i]]].name);
}
function brushSize(step) { P.brush = clamp(P.brush + step, 1, 6); toast('Brush size ' + P.brush); }
function brushDetail(step) { P.det = clamp(P.det + step, 0, DETAIL.length - 1); toast('Brush detail ' + detailName(DETAIL[P.det]) + (P.det ? ' (Raise and Lower)' : '')); }
const carvable = id => { const b = BLOCKS[id]; return id === B.micro || (b.shape === 'cube' && b.opaque && isFinite(b.hard) && ![B.chest, B.workbench, B.kiln, B.bedrock].includes(id)); };
// the material of a world point (block or carved cell); 0 for air
function matAt(w, x, y, z) {
  const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z), id = w.get(bx, by, bz);
  if (id !== B.micro) return id === B.air || isLiquid(id) ? 0 : id;
  const m = w.getMicro(bx, by, bz); return m ? octGet(m, clamp(x - bx, 0, .99999), clamp(y - by, 0, .99999), clamp(z - bz, 0, .99999)) : 0;
}
// paint (id) or carve (0) one aligned world cell of size s
function cellSet(w, x, y, z, s, id) {
  const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z); if (!canEdit(bx, by, bz, !!id)) return false;
  const cur = w.get(bx, by, bz); if (id ? !(cur === B.air || cur === B.micro || isLiquid(cur)) && !carvable(cur) : !carvable(cur)) return false;
  const fx = Math.floor((x - bx) / s + 1e-6) * s, fy = Math.floor((y - by) / s + 1e-6) * s, fz = Math.floor((z - bz) / s + 1e-6) * s;
  return w.setMicroBox(bx, by, bz, [fx, fy, fz, fx + s, fy + s, fz + s], id);
}
// Raise / Lower at a fine detail: a ball of cells, size P.brush cells across the radius, on the face you aim at
function fineBrush(h, kind, s) {
  const w = game.w, hp = eye.clone().addScaledVector(dir, h.t), up = kind === 'raise', r = P.brush, n = h.n;
  const c = [hp.x + n[0] * s * (up ? .5 : -.5), hp.y + n[1] * s * (up ? .5 : -.5), hp.z + n[2] * s * (up ? .5 : -.5)];
  let mat = P.brushMat || B.dirt; if (!BLOCKS[mat].opaque || BLOCKS[mat].shape !== 'cube') mat = B.dirt; let n2 = 0;
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
    if (i * i + j * j + k * k > r * r + .3) continue;
    const x = (Math.floor(c[0] / s) + i + .5) * s, y = (Math.floor(c[1] / s) + j + .5) * s, z = (Math.floor(c[2] / s) + k + .5) * s, here = matAt(w, x, y, z);
    if (up ? here : !here) continue; if (cellSet(w, x, y, z, s, up ? mat : 0)) n2++;
  }
  if (n2) burst(c[0], c[1], c[2], tileAvg[BLOCKS[up ? mat : (h.id === B.micro ? B.stone : h.id)].faces[2]] || [140, 120, 100], 3, 1, Math.max(.02, s * .5), .4);
}
// Cracks: branching 1.6 cm channels walked across the faces you aim at, two cells deep
function cracks(h) {
  const w = game.w, s = 1 / 64, n = h.n, hp = eye.clone().addScaledVector(dir, h.t), ax = n[0] ? [[0, 1, 0], [0, 0, 1]] : n[1] ? [[1, 0, 0], [0, 0, 1]] : [[1, 0, 0], [0, 1, 0]];
  const rnd = mulberry32((Math.random() * 1e9) | 0), steps = 30 + P.brush * 22; let made = 0;
  const walk = (px, py, pz, ang, left, depth) => {
    for (let t = 0; t < left; t++) {
      ang += (rnd() - .5) * .9; const du = Math.cos(ang) * s, dv = Math.sin(ang) * s;
      px += ax[0][0] * du + ax[1][0] * dv; py += ax[0][1] * du + ax[1][1] * dv; pz += ax[0][2] * du + ax[1][2] * dv;
      for (let d = 0; d < 2; d++) { const q = (d + .5) * s; if (cellSet(w, px - n[0] * q, py - n[1] * q, pz - n[2] * q, s, 0)) made++; }
      if (depth < 3 && rnd() < .05) walk(px, py, pz, ang + (rnd() < .5 ? 1 : -1) * (.6 + rnd() * .7), (left - t) * .55 | 0, depth + 1);
    }
  };
  for (let a = 0; a < 2; a++) walk(hp.x, hp.y, hp.z, rnd() * 6.283 + a * Math.PI, steps / 2 | 0, 0);
  if (made) sfx('dig', 'pick');
}
// Chip: knocks small bits (about 4 to 8 mm) off the exposed edges of the blocks in the brush
function chips(h) {
  const w = game.w, r = P.brush, s = 1 / 256, rnd = Math.random; let made = 0;
  for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) {
    if (x * x + y * y + z * z > r * r + .5) continue; const X = h.x + x, Y = h.y + y, Z = h.z + z, id = w.get(X, Y, Z); if (!carvable(id) || id === B.micro) continue;
    const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(d => !isOpq(w.get(X + d[0], Y + d[1], Z + d[2])));
    // an exposed edge runs where two open faces meet
    for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
      if (!open[a] || !open[b] || (a >> 1) === (b >> 1)) continue; const A = a >> 1, Bx = b >> 1, C = 3 - A - Bx;
      for (let k = 0; k < 5; k++) { if (rnd() < .35) continue; const p = [0, 0, 0], sz = s * (1 + (rnd() * 2 | 0));
        p[A] = a % 2 === 0 ? 1 - sz / 2 : sz / 2; p[Bx] = b % 2 === 0 ? 1 - sz / 2 : sz / 2; p[C] = rnd();
        for (let q = 0; q < sz / s; q++) if (cellSet(w, X + p[0] - (A === 0 ? 0 : 0), Y + p[1], Z + p[2] + (C === 2 ? q * s : 0), s, 0)) made++; }
    }
  }
  if (made) { sfx('dig', 'pick'); burst(h.x + .5, h.y + .5, h.z + .5, [150, 140, 130], 4, 1.5, .02, .4); }
}
// Moss in natural patches, only on sun-facing stone and dirt
function mossPatch(cells, on) {
  const w = game.w;
  for (const [x, y, z] of cells) {
    const id = w.get(x, y, z); if (on && (w.get(x, y + 1, z) !== B.air || hash3(x >> 1, y >> 1, z >> 1, 61) * .6 + hash3(x, y, z, 62) * .4 < .42)) continue;
    if (on) { if (id === B.stone_bricks || id === B.cracked_bricks) w.set(x, y, z, B.mossy_bricks); else if ([B.stone, B.cobble, B.brick, B.cracked_stone, B.lichen_stone].includes(id)) w.set(x, y, z, B.moss_stone); else if (id === B.dirt) w.set(x, y, z, B.grass); }
    else { if (id === B.mossy_bricks) w.set(x, y, z, B.stone_bricks); else if (id === B.moss_stone) w.set(x, y, z, B.cobble); }
  }
}
const _brush = brush;
brush = function (h, kind) {
  COL.arm++;
  try {
    const s = DETAIL[P.det] || 1;
    if ((kind === 'raise' || kind === 'dig') && s < 1) return fineBrush(h, kind === 'raise' ? 'raise' : 'lower', s);
    if (kind === 'cracks') return cracks(h);
    if (kind === 'chip') return chips(h);
    if (kind === 'moss' || kind === 'unmoss') { const r = P.brush, c = []; for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) if (x * x + y * y + z * z <= r * r + .5) c.push([h.x + x, h.y + y, h.z + z]); mossPatch(c, kind === 'moss'); return sfx('place', 'shovel'); }
    if (kind === 'paint-pick') { if (isOpq(h.id) && BLOCKS[h.id].shape === 'cube') { P.brushMat = h.id; toast('Brush material: ' + BLOCKS[h.id].name); } return; }
    return _brush(h, kind);
  } finally { COL.arm--; }
};
function brushOpposite(h, it) { brush(h, it.brush === 'paint' ? 'paint-pick' : BRUSH_OPP[it.brush] || it.brush); }

// ----- collapsing structures -----
const COL = { arm: 0, q: new Set(), busy: false, pieces: [], LIM: MOBILE ? 900 : 1600 };
const _wSet = World.prototype.set;
World.prototype.set = function (x, y, z, id, opt) {
  const old = COL.arm && !COL.busy ? this.get(x, y, z) : 0, r = _wSet.call(this, x, y, z, id, opt);
  if (r && COL.arm && !COL.busy && colSolid(old) && !colSolid(id)) COL.q.add(pk(x, y, z));
  return r;
};
const _wMicro = World.prototype.setMicroBox;
World.prototype.setMicroBox = function (x, y, z, b, id) { const r = _wMicro.call(this, x, y, z, b, id); if (r && COL.arm && !COL.busy && !id) COL.q.add(pk(x, y, z)); return r; };
function colSolid(id) { return id !== B.air && !isLiquid(id) && BLOCKS[id].shape !== 'cross' && BLOCKS[id].shape !== 'torch'; }
// every player edit is checked: mining, blasting, brushes and the chisel
const colArm = f => function () { COL.arm++; try { return f.apply(this, arguments); } finally { COL.arm--; } };
breakBlock = colArm(breakBlock); explode = colArm(explode); chisel = colArm(chisel);
const _swCol = startWorld; startWorld = function () { clearPieces(); return _swCol.apply(this, arguments); };
// flood out from a spot over joined blocks; returns the cells if the group floats free, or null if it is held up
function floating(w, sx, sy, sz, seen) {
  const k0 = pk(sx, sy, sz); if (seen.has(k0)) return null; const out = [], q = [[sx, sy, sz]], mine = new Set([k0]); seen.add(k0);
  while (q.length) {
    const [x, y, z] = q.pop(), id = w.get(x, y, z); out.push([x, y, z, id]);
    if (y <= 1 || !isFinite(BLOCKS[id].hard) || id === B.bedrock || !canEdit(x, y, z) || out.length > COL.LIM) return null;
    for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) { // down last, so it is walked first
      const X = x + dx, Y = y + dy, Z = z + dz, k = pk(X, Y, Z); if (mine.has(k)) continue;
      if (!w.loaded(X, Z)) return null; const n = w.get(X, Y, Z);
      if (n === B.air || isLiquid(n)) continue;
      if (!colSolid(n)) { if (dy === 1) { mine.add(k); seen.add(k); out.push([X, Y, Z, n]); } continue; } // plants and torches ride along on top
      mine.add(k); seen.add(k); q.push([X, Y, Z]);
    }
  }
  return out;
}
function collapseTick(dt) {
  const w = game.w; if (!w) return;
  if (COL.q.size) {
    const seen = new Set(), list = [...COL.q].slice(0, 24); for (const k of list) COL.q.delete(k);
    for (const k of list) { const [x, y, z] = k.split(',').map(Number);
      for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) { const X = x + dx, Y = y + dy, Z = z + dz;
        if (!colSolid(w.get(X, Y, Z))) continue; const cells = floating(w, X, Y, Z, seen); if (cells && cells.length) dropPiece(w, cells); } }
  }
  for (let i = COL.pieces.length - 1; i >= 0; i--) if (pieceTick(w, COL.pieces[i], dt)) COL.pieces.splice(i, 1);
}
// lifts the group out of the world and drops it as one solid, tumbling piece
function dropPiece(w, cells) {
  COL.busy = true; const spill = [];
  for (const [x, y, z, id] of cells) w.set(x, y, z, B.air, { onSpill: it => it.forEach(s => s && spill.push([x, y, z, s])) });
  COL.busy = false;
  for (const [x, y, z, s] of spill) spawnDrop(x + .5, y + .5, z + .5, s.id, s.n, s.dur, true);
  let cx = 0, cy = 0, cz = 0, lo = 1e9; for (const [x, y, z] of cells) { cx += x + .5; cy += y + .5; cz += z + .5; lo = Math.min(lo, y); } const n = cells.length; cx /= n; cy /= n; cz /= n;
  const ids = new Map(cells.map(c => [pk(c[0], c[1], c[2]), c[3]])), pos = [], col = [], uv = [];
  for (const [x, y, z, id] of cells) {
    const b = BLOCKS[id]; if (!colSolid(id)) continue; const base = id === B.micro ? [130, 125, 120] : tileAvg[b.faces[2]] || [128, 128, 128];
    FACES.forEach((F, f) => { const D = F.d, nb = ids.get(pk(x + D[0], y + D[1], z + D[2])); if (nb !== undefined && isOpq(nb)) return;
      // the falling piece wears the blocks' own textures (from whatever pack is on), shaded per face
      const ti = id === B.micro ? BLOCKS[B.stone].faces[f] : b.faces[f], tc = ti % ATW, tr = Math.floor(ti / ATW), ax = D[1] ? [0, 2] : D[0] ? [2, 1] : [0, 1];
      for (const q of [0, 1, 2, 0, 2, 3]) { const c = F.c[q]; pos.push(x + c[0] - cx, y + c[1] - cy, z + c[2] - cz); col.push(F.s, F.s, F.s);
        uv.push((tc + (c[ax[0]] > .5 ? .999 : .001)) / ATW, 1 - (tr + 1 - (c[ax[1]] > .5 ? .999 : .001)) / ATW); } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const map = (matO && matO.uniforms.map.value) || atlasTex; if (!COL.mat || COL.mat.map !== map) COL.mat = new THREE.MeshBasicMaterial({ map, vertexColors: true });
  const m = new THREE.Mesh(g, COL.mat); m.position.set(cx, cy, cz); scene.add(m);
  const a = Math.random() * 6.283, tall = cells.reduce((v, c) => Math.max(v, c[1]), 0) - lo + 1;
  COL.pieces.push({ m, cells, cx, cy, cz, dy: 0, vy: 0, ax: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), spin: (.5 + Math.random() * .9) * (tall > 3 ? 1.3 : 1), ang: 0, hit: new Set(), t: 0 });
  sfx('break', 'axe'); game.shake = Math.max(game.shake || 0, .25);
}
function pieceTick(w, p, dt) {
  p.t += dt; p.vy = Math.max(-40, p.vy - 24 * dt); const ndy = p.dy + p.vy * dt;
  // lands when any of its lowest cells would enter solid ground
  let land = false; const yo = Math.floor(ndy + 1e-4);
  for (const [x, y, z, id] of p.cells) { if (!colSolid(id)) continue; const Y = y + yo; if (Y < 1 || isOpq(w.get(x, Y, z)) || w.get(x, Y, z) === B.micro) { land = true; break; } }
  if (!land) p.dy = ndy;
  // tumbles as it falls, faster the farther it has dropped
  p.ang += p.spin * dt * Math.min(1.6, .4 + -p.dy * .12); p.m.position.set(p.cx, p.cy + p.dy, p.cz); p.m.quaternion.setFromAxisAngle(p.ax, Math.min(p.ang, .9));
  // anything under it is crushed
  const pb = [Math.floor(P.pos.x), Math.floor(P.pos.y + .3), Math.floor(P.pos.z)], ph = Math.floor(P.pos.y + 1.4);
  if (!p.hitP && p.vy < -3) for (const [x, y, z, id] of p.cells) { if (!colSolid(id) || x !== pb[0] || z !== pb[2]) continue; const Y = Math.floor(y + p.dy); if (Y === pb[1] || Y === ph) { p.hitP = true; damage(12, 'crush', null); comicScreen('CRUNCH!', 'hurt'); padRumble(1, 1, 300); break; } }
  if (p.vy < -3) for (const e of mobs) { if (e.hp <= 0 || p.hit.has(e)) continue; const ex = Math.floor(e.pos.x), ez = Math.floor(e.pos.z), ey = Math.floor(e.pos.y + .2);
    for (const [x, y, z, id] of p.cells) if (colSolid(id) && x === ex && z === ez && Math.floor(y + p.dy) === ey) { p.hit.add(e); hurtMob(e, 12, null); break; } }
  if (!land && p.t < 12) return false;
  // shatters where it lands: debris, dust and the same drops as mining
  scene.remove(p.m); p.m.geometry.dispose();
  const drops = {}, cap = MOBILE ? 6 : 14; let shown = 0;
  for (const [x, y, z, id] of p.cells) {
    const Y = y + Math.floor(p.dy + 1e-4) + 1; if (shown < cap && Math.random() < cap / p.cells.length + .05) { shown++; dissolve(x, Y, z, BLOCKS[id === B.micro ? B.stone : id], 1.4); }
    if (!R().unlimited) for (const [k, n] of blockDrops(id, x, y, z)) drops[k] = (drops[k] || 0) + n;
  }
  const lx = p.cx, ly = p.cy + p.dy, lz = p.cz;
  for (const k in drops) for (let n = drops[k]; n > 0; n -= 64) spawnDrop(lx, ly + .5, lz, I[k], Math.min(64, n), 0, true);
  burst(lx, ly, lz, [120, 110, 95], Math.min(60, 10 + p.cells.length * 2), 4, .18, 1.2);
  sfx('boom'); game.shake = Math.max(game.shake || 0, Math.min(.8, .2 + p.cells.length / 60));
  if (Math.hypot(P.pos.x - lx, P.pos.z - lz) < 14) padRumble(.7, .5, 260);
  return true;
}
function clearPieces() { for (const p of COL.pieces) { scene.remove(p.m); p.m.geometry.dispose(); } COL.pieces.length = 0; COL.q.clear(); }
const _chTick = chargesTick;
chargesTick = function (dt) { _chTick(dt); collapseTick(dt); };
