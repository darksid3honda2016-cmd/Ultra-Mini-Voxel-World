// ===== Floating item drops: what you break or harvest pops out as a small 3D item that hovers, spins and sparkles until you pick it up =====
const DROPS = { list: [], geo: new Map(), mats: null, max: MOBILE ? 60 : 160, sp: null };
const dropSolid = id => { const b = BLOCKS[id]; return id !== B.air && !b.liquid && b.shape !== 'cross' && b.shape !== 'none'; };
function dropInit() {
  if (DROPS.mats) return;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.55, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const d = document.createElement('canvas'); d.width = d.height = 32; const y = d.getContext('2d'), h = y.createRadialGradient(16, 16, 0, 16, 16, 16);
  h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(.3, 'rgba(255,244,170,.8)'); h.addColorStop(1, 'rgba(255,230,120,0)'); y.fillStyle = h; y.fillRect(0, 0, 32, 32);
  DROPS.mats = {
    cube: new THREE.MeshLambertMaterial({ map: atlasTex, alphaTest: .5, emissive: 0x2a2a2a, emissiveMap: atlasTex }),
    vox: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x262626 }),
    shadow: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  DROPS.shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const N = MOBILE ? 48 : 96, pos = new Float32Array(N * 3).fill(-999), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: .13, map: new THREE.CanvasTexture(d), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xfff0a0 }));
  pts.frustumCulled = false; scene.add(pts); DROPS.sp = { pts, pos, N, p: Array.from({ length: N }, () => ({ life: 0 })), i: 0 };
}
// Turns a flat item picture into a thin chunky 3D voxel model: one little cube per pixel, only the outer faces kept.
function voxelIcon(cv) {
  const W = cv.width, n = Math.min(16, W), st = W / n, data = cv.getContext('2d').getImageData(0, 0, W, W).data, s = .4 / n, dz = s * 1.5;
  const at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? null : (() => { const o = ((Math.floor(j * st + st / 2)) * W + Math.floor(i * st + st / 2)) * 4; return data[o + 3] > 100 ? [data[o] / 255, data[o + 1] / 255, data[o + 2] / 255] : null; })();
  const P3 = [], N3 = [], C3 = [], quad = (a, b, c, d, nr, col) => { for (const v of [a, b, c, a, c, d]) { P3.push(...v); N3.push(...nr); C3.push(...col); } };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const col = at(i, j); if (!col) continue;
    const x0 = (i - n / 2) * s, x1 = x0 + s, y1 = (n / 2 - j) * s, y0 = y1 - s, z0 = -dz / 2, z1 = dz / 2, dk = col.map(v => v * .72);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col);
    if (!at(i - 1, j)) quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], dk);
    if (!at(i + 1, j)) quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], dk);
    if (!at(i, j - 1)) quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col);
    if (!at(i, j + 1)) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], dk);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3)); return g;
}
function dropGeo(id) {
  let r = DROPS.geo.get(id); if (r) return r;
  const it = ITEMS[id], b = it.block !== undefined && it.key !== 'blast_charge' ? BLOCKS[it.block] : null;
  if (b && b.shape !== 'cross' && b.shape !== 'none') {
    const sy = b.shape === 'slab' ? .5 : 1, g = new THREE.BoxGeometry(.3, .3 * sy, .3), uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) { const t = b.faces[f]; for (let k = 0; k < 4; k++) { const [u, v] = tileUV(t, uv.getX(f * 4 + k), uv.getY(f * 4 + k)); uv.setXY(f * 4 + k, u, v); } }
    r = { g, m: 'cube', h: .15 * sy };
  } else r = { g: voxelIcon(itemIcon(id)), m: 'vox', h: .2 };
  DROPS.geo.set(id, r); return r;
}
function dropCopies(d) {
  const want = d.n >= 16 ? 3 : d.n >= 2 ? 2 : 1, r = dropGeo(d.id); if (d.g.children.length === want) return;
  while (d.g.children.length) d.g.remove(d.g.children[0]);
  for (let k = 0; k < want; k++) { const m = new THREE.Mesh(r.g, DROPS.mats[r.m]); m.position.set(k * .09 - (want - 1) * .045, k * .05, k * .07 - (want - 1) * .035); m.rotation.y = k * .5; d.g.add(m); }
}
function spawnDrop(x, y, z, id, n, dur, mine) {
  if (id === undefined || id === null || !(n > 0) || !ITEMS[id]) return; dropInit();
  for (const d of DROPS.list) if (d.id === id && !d.dur && !dur && Math.abs(d.x - x) < 1.2 && Math.abs(d.y - y) < 1.6 && Math.abs(d.z - z) < 1.2 && d.n + n <= maxStack(id)) { d.n += n; d.mine = d.mine || !!mine; d.age = Math.min(d.age, .3); dropCopies(d); return; }
  if (DROPS.list.length >= DROPS.max) { const o = DROPS.list.shift(); const left = addItem(o.id, o.n, o.dur); dropRemove(o); if (left) toast('Too many items lying around, ' + left + ' ' + ITEMS[o.id].name + ' lost'); }
  const g = new THREE.Group(), sh = new THREE.Mesh(DROPS.shadowGeo, DROPS.mats.shadow); sh.renderOrder = 1; scene.add(g); scene.add(sh);
  const a = Math.random() * 6.28, sp = .8 + Math.random() * 1.2;
  const d = { id, n, dur: dur || 0, x, y, z, vx: Math.cos(a) * sp, vy: 3.2 + Math.random() * 1.5, vz: Math.sin(a) * sp, land: false, age: 0, ph: Math.random() * 6.28, rot: Math.random() * 6.28, mine: !!mine, full: 0, g, sh, gy: y - 1 };
  dropCopies(d); DROPS.list.push(d);
}
function dropRemove(d) { scene.remove(d.g); scene.remove(d.sh); const i = DROPS.list.indexOf(d); if (i >= 0) DROPS.list.splice(i, 1); }
function clearDrops() { for (const d of DROPS.list.slice()) dropRemove(d); }
function sparkle(x, y, z) { const S = DROPS.sp, i = S.i = (S.i + 1) % S.N, p = S.p[i]; Object.assign(p, { x: x + (Math.random() - .5) * .5, y: y + (Math.random() - .2) * .4, z: z + (Math.random() - .5) * .5, life: .6 + Math.random() * .5 }); }
function updateDrops(dt) {
  if (!DROPS.mats) return; const w = game.w, alive = !P.dead && !P.spectator, px = P.pos.x, py = P.pos.y + .9, pz = P.pos.z;
  for (let i = DROPS.list.length - 1; i >= 0; i--) {
    const d = DROPS.list[i]; d.age += dt; d.full = Math.max(0, d.full - dt);
    if (!w.loaded(Math.floor(d.x), Math.floor(d.z))) { d.g.visible = d.sh.visible = false; continue; }
    const dx = px - d.x, dy = py - d.y, dz = pz - d.z, dist = Math.hypot(dx, dy, dz) || 1;
    if (alive && !d.full && d.age > (d.mine ? .45 : .8) && (dist < 2.4 || (d.mine && dist < 6.5))) {
      const sp = Math.min(16, 4 + (d.age - .45) * 18) * dt; d.x += dx / dist * Math.min(sp, dist); d.y += dy / dist * Math.min(sp, dist); d.z += dz / dist * Math.min(sp, dist); d.land = false; d.vy = 0;
      if (dist < .7) { const left = addItem(d.id, d.n, d.dur || undefined), got = d.n - left; if (got) { toast('+' + got + ' ' + ITEMS[d.id].name); sfx('pick'); }
        if (left) { d.n = left; d.full = 3; d.mine = false; dropCopies(d); if (!got) toast('Your bag is full'); } else { dropRemove(d); continue; } }
    } else if (!d.land) {
      d.vy -= 16 * dt; const nx = d.x + d.vx * dt, ny = d.y + d.vy * dt, nz = d.z + d.vz * dt;
      if (dropSolid(w.get(Math.floor(nx), Math.floor(d.y), Math.floor(d.z)))) d.vx *= -.3; else d.x = nx;
      if (dropSolid(w.get(Math.floor(d.x), Math.floor(d.y), Math.floor(nz)))) d.vz *= -.3; else d.z = nz;
      const inW = isLiquid(w.get(Math.floor(d.x), Math.floor(ny), Math.floor(d.z))); if (inW) { d.vy = Math.max(d.vy * .8, .6); d.vx *= .96; d.vz *= .96; }
      if (d.vy < 0 && dropSolid(w.get(Math.floor(d.x), Math.floor(ny - .15), Math.floor(d.z)))) { d.y = Math.floor(ny - .15) + 1.15; d.vy = 0; d.land = true; } else d.y = ny;
      if (d.y < -10) { dropRemove(d); continue; }
    } else if (!dropSolid(w.get(Math.floor(d.x), Math.floor(d.y - .3), Math.floor(d.z)))) d.land = false; // ground was dug out under it
    if (d.age > 300) { dropRemove(d); continue; }
    // float and turn slowly over a soft shadow
    d.rot += dt * 1.5; const bob = d.land ? .16 + Math.sin(d.age * 2.6 + d.ph) * .06 : 0, far = dist > 56;
    d.g.visible = !far; d.g.position.set(d.x, d.y + bob, d.z); d.g.rotation.set(0, d.rot, 0);
    if (!far && (d.land || d.age % .25 < dt)) { let gy = Math.floor(d.y - .15); for (let k = 0; k < 6 && gy > 0 && !dropSolid(w.get(Math.floor(d.x), gy, Math.floor(d.z))); k++) gy--; d.gy = gy + 1; }
    const hgt = d.y + bob - d.gy, sc = .42 * Math.max(.35, 1 - hgt * .35); d.sh.visible = !far && hgt < 4; d.sh.position.set(d.x, d.gy + .02, d.z); d.sh.scale.set(sc, 1, sc);
    if (!far && d.land && Math.random() < dt * 1.4) sparkle(d.x, d.y + bob, d.z);
  }
  const S = DROPS.sp; let any = false;
  for (let i = 0; i < S.N; i++) { const p = S.p[i], o = i * 3; if (p.life <= 0) { if (S.pos[o + 1] !== -999) { S.pos[o + 1] = -999; any = true; } continue; } p.life -= dt; p.y += dt * .35; S.pos[o] = p.x; S.pos[o + 1] = p.life > 0 ? p.y : -999; S.pos[o + 2] = p.z; any = true; }
  if (any) S.pts.geometry.attributes.position.needsUpdate = true;
  S.pts.material.opacity = .65 + .35 * Math.sin(performance.now() / 160);
}
const dropSave = () => DROPS.list.map(d => [d.id, d.n, d.dur, +d.x.toFixed(2), +d.y.toFixed(2), +d.z.toFixed(2)]);
function dropLoad(a) { clearDrops(); for (const [id, n, dur, x, y, z] of a || []) { spawnDrop(x, y, z, id, n, dur, false); const d = DROPS.list[DROPS.list.length - 1]; if (d && d.id === id) { d.vx = d.vz = d.vy = 0; d.age = 1; } } }
