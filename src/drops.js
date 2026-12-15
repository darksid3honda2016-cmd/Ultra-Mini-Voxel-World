// ===== Floating item drops: what you break or harvest pops out as a small 3D item that hovers, spins and sparkles until you pick it up =====
const DROPS = { list: [], geo: new Map(), mats: null, max: MOBILE ? 256 : 512, sp: null };
const dropSolid = id => { const b = BLOCKS[id]; return id !== B.air && !b.liquid && b.shape !== 'cross' && b.shape !== 'torch' && b.shape !== 'mat' && b.shape !== 'none'; };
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
// Its own 3D model for dropped wheat: a tied sheaf of voxel stalks with grain heads, which floats and turns like every drop.
function wheatGeo() {
  const P3 = [], N3 = [], C3 = [], hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const box = (x0, y0, z0, x1, y1, z1, c) => { const col = hex(c), dk = col.map(v => v * .72), F = [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], dk], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], dk], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], dk]];
    for (const [a, b, cc, d, nr, k] of F) for (const v of [a, b, cc, a, cc, d]) { P3.push(...v); N3.push(...nr); C3.push(...k); } };
  for (let i = 0; i < 7; i++) { const a = i * .898, rr = i ? .045 : 0, lean = i ? .045 : 0, sx = Math.cos(a), sz = Math.sin(a), s = .009;
    for (let k = 0; k < 6; k++) { const t = k / 6, cx = sx * (rr + lean * t), cz = sz * (rr + lean * t), y0 = -.18 + k * .05; box(cx - s, y0, cz - s, cx + s, y0 + .05, cz + s, k < 2 ? '#8f8a2e' : '#b8a23a'); }
    const hx = sx * (rr + lean), hz = sz * (rr + lean), g = .016; for (let k = 0; k < 4; k++) { const y0 = .12 + k * .028, o = k % 2 ? .006 : -.006; box(hx - g + o, y0, hz - g, hx + g + o, y0 + .026, hz + g, k % 2 ? '#d9a530' : '#ecc451'); }
    box(hx - .004, .232, hz - .004, hx + .004, .27, hz + .004, '#f2d98a'); }
  box(-.07, -.06, -.07, .07, -.03, .07, '#8a5a2a');
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N3, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C3, 3)); return geo;
}
function dropGeo(id) {
  let r = DROPS.geo.get(id); if (r) return r;
  const it = ITEMS[id], b = it.block !== undefined && it.key !== 'blast_charge' ? BLOCKS[it.block] : null;
  const ck = it.crys || (b && b.shape === 'crystal' ? b.key.slice(8) : ''), cr = ck ? CRYS.find(c => c[0] === ck) : null;
  if (cr) { r = { g: crystalGeo(cr), m: 'crys_' + cr[0], h: .26 }; if (!DROPS.mats[r.m]) DROPS.mats[r.m] = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x666666, emissive: new THREE.Color(cr[4]).multiplyScalar(.45) }); }
  else if (b && b.shape !== 'cross' && b.shape !== 'torch' && b.shape !== 'none') {
    const sy = b.shape === 'slab' ? .5 : 1, g = new THREE.BoxGeometry(.3, .3 * sy, .3), uv = g.attributes.uv;
    for (let f = 0; f < 6; f++) { const t = b.faces[f]; for (let k = 0; k < 4; k++) { const [u, v] = tileUV(t, uv.getX(f * 4 + k), uv.getY(f * 4 + k)); uv.setXY(f * 4 + k, u, v); } }
    r = { g, m: 'cube', h: .15 * sy };
  } else if (it.key === 'wheat') r = { g: wheatGeo(), m: 'vox', h: .2 };
  else r = { g: voxelIcon((itemIcon(id), iconCvs[id])), m: 'vox', h: .2 };
  DROPS.geo.set(id, r); return r;
}
// A small cluster of faceted crystals in the ore's colours, dark at the root and bright at the tips.
function crystalGeo(cr) {
  const P = [], C = [], lo = new THREE.Color(cr[3]), mid = new THREE.Color(cr[1]), hi = new THREE.Color(cr[2]);
  const tri = (a, b, c, ca, cb, cc) => { P.push(...a, ...b, ...c); C.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b); };
  for (const [tx, tz, L, R, ox, oz] of [[0, 0, .34, .075, 0, 0], [.35, .2, .24, .055, .06, .03], [-.3, -.25, .2, .05, -.05, -.03], [.15, -.4, .16, .04, .02, -.06]]) {
    const d = new THREE.Vector3(tx, 1, tz).normalize(), u = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 0, 1)).normalize(), v = new THREE.Vector3().crossVectors(d, u), o = new THREE.Vector3(ox, -.12, oz);
    const at = (h, r, a) => o.clone().addScaledVector(d, h).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).toArray(), ap = o.clone().addScaledVector(d, L).toArray();
    for (let i = 0; i < 6; i++) { const a0 = i * Math.PI / 3, a1 = a0 + Math.PI / 3, b0 = at(0, R, a0), b1 = at(0, R, a1), t0 = at(L * .72, R * .92, a0), t1 = at(L * .72, R * .92, a1), sh = .75 + .25 * Math.cos(a0 - 1), m2 = mid.clone().multiplyScalar(sh), h2 = hi.clone().multiplyScalar(sh);
      tri(b0, b1, t1, lo, lo, m2); tri(b0, t1, t0, lo, m2, m2); tri(t0, t1, ap, m2, m2, h2); tri(b1, b0, o.toArray(), lo, lo, lo); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}
function dropCopies(d) {
  const want = d.n >= 16 ? 3 : d.n >= 2 ? 2 : 1, r = dropGeo(d.id); d.lift = r.m.startsWith('crys_') ? .26 : 0; if (d.g.children.length === want) return;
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
    if (alive && !d.full && d.age > (d.thr ? 2 : d.mine ? .5 : 1) && dist < 2.6) {
      const sp = Math.min(16, 4 + (d.age - .45) * 18) * dt; d.x += dx / dist * Math.min(sp, dist); d.y += dy / dist * Math.min(sp, dist); d.z += dz / dist * Math.min(sp, dist); d.land = false; d.vy = 0;
      if (dist < .7) { const left = addItem(d.id, d.n, d.dur || undefined), got = d.n - left; if (got) { comicPop(d.x, d.y + .5, d.z, '+' + got + ' ' + ITEMS[d.id].name, 'pick'); sfx('pick'); }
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
    d.rot += dt * 1.5; const bob = d.land ? .16 + (d.lift || 0) + Math.sin(d.age * 2.6 + d.ph) * (.06 + (d.lift || 0) * .2) : 0, far = dist > 56;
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

// ---------- voxel flames: torches, campfires and braziers burn with tiny shaded cubes, animated on the GPU ----------
const FLAMES = { mesh: null, max: MOBILE ? 760 : 2000, t: 0, scanT: 9, kT: MOBILE ? 20 : 32, kF: MOBILE ? 48 : 90, held: 0 };
const FLAME_VS = `attribute vec3 iPos;attribute vec2 iSeed;uniform float uT;varying vec3 vC;varying float vA;
float hh(float n){return fract(sin(n)*43758.5453);}
void main(){float s=iSeed.x,big=iSeed.y,r1=hh(s*91.7),r2=hh(s*17.3+1.),r3=hh(s*53.1+2.);
float age=fract(uT*mix(1.5,1.05,big)*(.8+.4*r3)+s);
float rad=mix(.075,.23,big)*(1.-age*.75)*sqrt(r2),ang=r1*6.2832+age*(r3-.5)*3.;
float sway=sin(uT*2.3+s*9.)*.025*age+sin(uT*5.7+r1*20.)*.012;
vec3 off=vec3(cos(ang)*rad+sway,age*mix(.36,.7,big)*(.75+.5*r3),sin(ang)*rad+sway*.6);
float sz=mix(.05,.085,big)*(1.-age*.85)*(.55+.7*r3)*(1.-r2*.35)+.008;
vec3 p=iPos+off+position*sz;
vec3 c0=vec3(1.,.96,.72),c1=vec3(1.,.74,.2),c2=vec3(.98,.33,.06),c3=vec3(.35,.07,.03);float a2=age+r2*.25;
vec3 c=a2<.3?mix(c0,c1,a2/.3):a2<.65?mix(c1,c2,(a2-.3)/.35):mix(c2,c3,clamp((a2-.65)/.4,0.,1.));
float sh=normal.y>.5?1.18:normal.y<-.5?.62:abs(normal.x)>.5?.92:.8;
vC=c*sh;vA=(1.-smoothstep(.7,1.,age))*.95;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
function flameInit() {
  if (FLAMES.mesh) return;
  const box = new THREE.BoxGeometry(1, 1, 1), g = new THREE.InstancedBufferGeometry(), n = FLAMES.max;
  g.setIndex(box.index); g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal);
  FLAMES.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  FLAMES.seed = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iPos', FLAMES.pos); g.setAttribute('iSeed', FLAMES.seed); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: FLAME_VS, fragmentShader: 'varying vec3 vC;varying float vA;void main(){gl_FragColor=vec4(vC,vA);}' });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); FLAMES.mesh = m; FLAMES.geo = g;
}
const _ft = new THREE.Vector3();
function flameScan() {
  const w = game.w, F = FLAMES, P3 = F.pos.array, S = F.seed.array; let k = 0;
  const put = (x, y, z, big, K) => { for (let j = 0; j < K && k < F.max; j++, k++) { P3[k * 3] = x; P3[k * 3 + 1] = y; P3[k * 3 + 2] = z; S[k * 2] = (j + Math.random() * .8) / K; S[k * 2 + 1] = big; } };
  F.held = vmTorchTop && vm.visible ? F.kT : 0; if (F.held) { vmTorchTop.getWorldPosition(_ft); put(_ft.x, _ft.y, _ft.z, 0, F.kT); }
  if (w && game.state !== 'title') {
    const R = MOBILE ? 22 : 34, list = [];
    for (const e of w.lights.values()) {
      const dx = e.x - P.pos.x, dy = e.y - P.pos.y, dz = e.z - P.pos.z, d = dx * dx + dy * dy + dz * dz; if (d > R * R) continue;
      const fy = Math.floor(e.y), id = w.get(Math.floor(e.x), fy, Math.floor(e.z));
      if (id === B.torch) list.push([d, e.x, fy + .64, e.z, 0]); else if (id === B.campfire) list.push([d, e.x, fy + .16, e.z, 1]); else if (id === B.brazier_lit) list.push([d, e.x, fy + 1.02, e.z, 1]); else if (id === B.cooking_pot_lit) list.push([d, e.x, fy + .05, e.z, .42]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const s of list) { const K = s[4] ? Math.round(F.kF * Math.min(1, s[4] + .3)) : F.kT; if (k + K > F.max) break; put(s[1], s[2], s[3], s[4], K); }
  }
  F.geo.instanceCount = k; F.pos.updateRange.offset = 0; F.pos.updateRange.count = -1; F.pos.needsUpdate = F.seed.needsUpdate = true;
}
function updateFlames(dt) {
  if (!FLAMES.mesh) flameInit(); const F = FLAMES;
  F.t += dt; F.mesh.material.uniforms.uT.value = F.t % 1000;
  F.scanT += dt; const wantHeld = !!(vmTorchTop && vm.visible);
  if (F.scanT > .35 || wantHeld !== !!F.held) { F.scanT = 0; flameScan(); return; }
  if (F.held) { vmTorchTop.getWorldPosition(_ft); const a = F.pos.array; for (let j = 0; j < F.held; j++) { a[j * 3] = _ft.x; a[j * 3 + 1] = _ft.y; a[j * 3 + 2] = _ft.z; } F.pos.updateRange.offset = 0; F.pos.updateRange.count = F.held * 3; F.pos.needsUpdate = true; }
}
function clearFlames() { if (FLAMES.geo) FLAMES.geo.instanceCount = 0; FLAMES.scanT = 9; }

// ---------- comic-book pop text and hit markers ----------
const COMIC = { list: [] }, _cv = new THREE.Vector3();
const HIT_WORDS = ['POW!', 'BAM!', 'WHAM!', 'THWACK!', 'SMACK!', 'BONK!', 'KAPOW!', 'CRUNCH!'], SLASH_WORDS = ['SLASH!', 'SHINK!', 'SWISH!', 'STAB!'];
function comicAdd(p, sx, sy, text, kind) {
  const box = $('comics'); if (!box || !settings.comics) return;
  if (COMIC.list.length >= (MOBILE ? 7 : 12)) { const o = COMIC.list.shift(); o.el.remove(); }
  const d = document.createElement('div'); d.className = 'comic ' + (kind || 'hit'); const s = document.createElement('span'); s.textContent = text; d.appendChild(s);
  d.style.setProperty('--rot', ((Math.random() - .5) * 20).toFixed(1) + 'deg'); box.appendChild(d);
  COMIC.list.push({ el: d, p, sx, sy, t: 0, life: kind === 'pick' ? 1.2 : 1, dx: (Math.random() - .5) * 40 });
}
function comicPop(x, y, z, text, kind) { comicAdd(new THREE.Vector3(x, y, z), 0, 0, text, kind); }
function comicScreen(text, kind) { comicAdd(null, (Math.random() - .5) * 60, .38 + Math.random() * .06, text, kind); }
function updateComics(dt) {
  for (let i = COMIC.list.length - 1; i >= 0; i--) {
    const c = COMIC.list[i]; c.t += dt; if (c.t > c.life) { c.el.remove(); COMIC.list.splice(i, 1); continue; }
    let sx, sy; if (c.p) { _cv.copy(c.p).project(camera); if (_cv.z > 1) { c.el.style.display = 'none'; continue; } sx = (_cv.x + 1) / 2 * innerWidth; sy = (1 - _cv.y) / 2 * innerHeight; } else { sx = innerWidth / 2 + c.sx; sy = innerHeight * c.sy; }
    c.el.style.display = ''; c.el.style.transform = `translate(${(sx + c.dx * c.t).toFixed(1)}px,${(sy - c.t * 46).toFixed(1)}px)`; c.el.style.opacity = c.t > c.life - .25 ? ((c.life - c.t) / .25).toFixed(2) : 1;
  }
}
function clearComics() { for (const c of COMIC.list) c.el.remove(); COMIC.list.length = 0; }
function hitMarker(kill) { const h = $('hitmark'); if (!h || !settings.comics) return; h.classList.remove('on', 'kill'); void h.offsetWidth; h.classList.add('on'); if (kill) h.classList.add('kill'); }
