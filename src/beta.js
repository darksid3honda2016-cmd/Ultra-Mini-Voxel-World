// ===== Beta settings, Block Shatter, real-looking blasts, spawn protection and save refunds =====
// Block Shatter: 0 Off, 1 Low, 2 Medium, 3 High, 4 Ultra. Cubes per block edge and the debris budget of one blast.
const SHAT = { n: [0, 2, MOBILE ? 3 : 4, 5, 6], blast: [0, 90, MOBILE ? 220 : 360, MOBILE ? 400 : 650, MOBILE ? 600 : 1100] };
const shatLvl = () => clamp(settings.shatter ?? 2, 0, 4);

// ----- block break: the block splits into small cubes of its own texture colours that bounce, then dissolve -----
const _c = new THREE.Color();
function shatterCubes(x, y, z, b, power, budget, from) {
  const L = shatLvl(); if (!L || !PT) return 0; const Q = fxShards() || PT, lt = Q === PT ? null : fxShardLight(x, y, z);
  const n = SHAT.n[L], cross = b.shape === 'cross' || b.shape === 'torch', sz = 1 / n;
  const side = tileGrid[b.faces[0]], top = tileGrid[b.faces[2]] || side, avg = tileAvg[b.faces[2]] || [120, 120, 120];
  const pick = (g, u, v) => g ? g[Math.min(3, (v * 4) | 0) * 4 + Math.min(3, (u * 4) | 0)] : [avg[0], avg[1], avg[2], 1];
  let made = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let k = 0; k < (cross ? 1 : n); k++) {
    if (budget !== undefined && made >= budget) break;
    const edge = cross || i === 0 || k === 0 || i === n - 1 || k === n - 1 || j === 0 || j === n - 1; if (!edge) continue;
    const u = (i + .5) / n, v = (j + .5) / n, w = (k + .5) / n, px = cross ? (u - .5) * .7 + .5 : u, pz = cross ? .5 + (Math.random() - .5) * .3 : w, py = 1 - v;
    const col = cross ? pick(side, u, v) : j === 0 ? pick(top, u, w) : pick(side, (i === 0 || i === n - 1) ? w : u, v);
    if (col[3] < (cross ? .1 : .35)) continue;
    const idx = Q.i = (Q.i + 1) % Q.N, p = Q.p[idx];
    let vx, vy, vz;
    if (from) { // thrown outward from a blast centre
      const dx = x + px - from[0], dy = y + py - from[1], dz = z + pz - from[2], l = Math.hypot(dx, dy, dz) || 1, f = power * (1.4 - Math.min(1, l / (from[3] * 1.6))) * (.6 + Math.random() * .7);
      vx = dx / l * f + (Math.random() - .5) * 2; vy = dy / l * f * .7 + 2 + Math.random() * power * .45; vz = dz / l * f + (Math.random() - .5) * 2;
    } else { const out = 1.4 * power; vx = (px - .5) * out * 3 + (Math.random() - .5) * .8; vy = (py - .5) * out * 2 + 1.4 + Math.random() * 1.4 * power; vz = (pz - .5) * out * 3 + (Math.random() - .5) * .8; }
    const life = from ? 1.4 + Math.random() * 1.3 : .8 + Math.random() * .6;
    Object.assign(p, { x: x + px, y: y + py, z: z + pz, vx, vy, vz, d: from ? 0 : (1 - py) * .05 + Math.random() * .07, life, max: life, sz: sz * (cross ? .8 : from ? .55 + Math.random() * .4 : .92), rx: Math.random() * 6, spin: (Math.random() - .5) * (from ? 16 : 7) });
    if (lt) { const o = idx * 4, sd = 1 / n, si = (i === 0 || i === n - 1) && !cross ? k : i; // this piece's own patch of the texture
      Q.A[o] = j === 0 && !cross ? b.faces[2] : b.faces[0]; Q.A[o + 1] = b.faces[0]; Q.A[o + 2] = si * sd; Q.A[o + 3] = j * sd;
      Q.Bv[o] = sd; Q.Bv[o + 1] = lt[0]; Q.Bv[o + 2] = lt[1]; Q.C[o] = i * sd; Q.C[o + 1] = k * sd; Q.C[o + 2] = .9 + Math.random() * .16; made++; continue; }
    _c.setRGB(col[0] / 255, col[1] / 255, col[2] / 255).multiplyScalar(.82 + Math.random() * .3); PT.m.setColorAt(idx, _c); made++;
  }
  if (made && Q === PT) PT.m.instanceColor.needsUpdate = true;
  else if (made) for (const k of ['iA', 'iB', 'iC']) Q.m.geometry.attributes[k].needsUpdate = true;
  return made;
}
const FXB = { mute: 0 };
const _dissolve0 = dissolve;
dissolve = function (x, y, z, b, power = 1) { if (FXB.mute) return; shatterCubes(x, y, z, b, power); };
const _burst0 = burst;
burst = function (...a) { if (FXB.mute) return; return _burst0(...a); };

// ----- explosion effects: flash, fireball and smoke, embers, shockwave ring, flying micro-voxels -----
function radTex(fn) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); fn(g); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }
function fxInit() {
  if (FXB.ball) return;
  const N = MOBILE ? 150 : 320, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; const z0 = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < N; i++) { m.setColorAt(i, _c.setRGB(1, 1, 1)); m.setMatrixAt(i, z0); } scene.add(m);
  FXB.ball = { m, N, i: 0, p: Array.from({ length: N }, () => ({ life: 0 })), mat: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), v: new THREE.Vector3() };
  FXB.flashTex = radTex(g => { g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(.25, 'rgba(255,225,140,.9)'); g.addColorStop(.6, 'rgba(255,140,40,.35)'); g.addColorStop(1, 'rgba(255,90,20,0)'); });
  FXB.ringTex = radTex(g => { g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.72, 'rgba(255,240,210,0)'); g.addColorStop(.86, 'rgba(255,240,210,.85)'); g.addColorStop(1, 'rgba(255,240,210,0)'); });
  FXB.blinkTex = radTex(g => { g.addColorStop(0, 'rgba(255,255,220,1)'); g.addColorStop(.3, 'rgba(255,60,30,.85)'); g.addColorStop(1, 'rgba(255,30,10,0)'); });
  FXB.list = []; FXB.blinks = new Map();
  const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;opacity:0;background:radial-gradient(circle,rgba(255,250,225,.95),rgba(255,190,90,.55) 55%,rgba(255,120,40,.25))'; document.body.appendChild(ov); FXB.ov = ov;
}
function fxAdd(o) { scene.add(o.obj); FXB.list.push(o); }
function fireVox(x, y, z, kind, vx, vy, vz, sz, life) {
  const F = FXB.ball, i = F.i = (F.i + 1) % F.N, p = F.p[i];
  Object.assign(p, { x, y, z, vx, vy, vz, kind, sz, life, max: life, rx: Math.random() * 6, spin: (Math.random() - .5) * 4 });
}
function blastFX(cx, cy, cz, r, removed) {
  fxInit(); const L = shatLvl(), pd = Math.hypot(P.pos.x - cx, P.pos.y + 1.6 - cy, P.pos.z - cz);
  // bright flash in the world and on screen
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: FXB.flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  fl.position.set(cx, cy, cz); fl.renderOrder = 6; fxAdd({ obj: fl, t: 0, T: .42, up: (o, k) => { o.obj.scale.setScalar(2 + k * r * 4.5); o.obj.material.opacity = Math.pow(1 - k, 1.6); } });
  const see = clamp(1 - pd / (r * 14), 0, 1); if (see > 0) { FXB.ov.style.transition = 'none'; FXB.ov.style.opacity = (.75 * see).toFixed(2); void FXB.ov.offsetWidth; FXB.ov.style.transition = 'opacity .45s ease-out'; FXB.ov.style.opacity = '0'; }
  // shockwave ring along the ground
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: FXB.ringTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  ring.position.set(cx, cy - r * .5 + .2, cz); fxAdd({ obj: ring, t: 0, T: .5, up: (o, k) => { o.obj.scale.setScalar(1 + k * r * 9); o.obj.material.opacity = 1 - k; } });
  // fireball that rolls into dark smoke
  const nf = MOBILE ? 44 : 80;
  for (let k = 0; k < nf; k++) { const a = Math.random() * 6.28, e = Math.random() * 1.4 - .3, s = 4 + Math.random() * 7; fireVox(cx + (Math.random() - .5), cy + (Math.random() - .5), cz + (Math.random() - .5), 0, Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 2.5, Math.sin(a) * Math.cos(e) * s, .3 + Math.random() * .35, 2.2 + Math.random() * 1.6); }
  // embers
  const ne = MOBILE ? 36 : 70; for (let k = 0; k < ne; k++) { const i = PT.i = (PT.i + 1) % PT.N, p = PT.p[i], a = Math.random() * 6.28, e = Math.random() * 1.3, s = 7 + Math.random() * 10;
    Object.assign(p, { x: cx, y: cy, z: cz, vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(e) * s + 3, vz: Math.sin(a) * Math.cos(e) * s, d: 0, life: .9 + Math.random() * .9, max: 1.6, sz: .045 + Math.random() * .04, rx: 0, spin: 9 });
    PT.m.setColorAt(i, _c.setRGB(1, .55 + Math.random() * .35, .12)); }
  PT.m.instanceColor.needsUpdate = true;
  // the blown-out blocks fly apart as hundreds of tiny cubes of their own colours
  let budget = SHAT.blast[L]; if (budget && removed.length) { const per = Math.max(4, Math.ceil(budget / removed.length)); removed.sort(() => Math.random() - .5);
    for (const [x, y, z, id] of removed) { if (budget <= 0) break; budget -= shatterCubes(x, y, z, BLOCKS[id], 11, Math.min(per, budget), [cx, cy, cz, r]); } }
  // shake, rumble and push
  game.shake = Math.max(game.shake || 0, 1.3 * clamp(1 - pd / (r * 9), .15, 1));
  if (pd < r * 2.4 && R().damage && !P.spectator) { const d = new THREE.Vector3(P.pos.x - cx, 0, P.pos.z - cz); const l = d.length() || 1, f = 9 * (1 - pd / (r * 2.4)); P.vel.x += d.x / l * f; P.vel.z += d.z / l * f; P.vel.y = Math.max(P.vel.y, 5 + f * .5); }
}
function fxTick(dt) {
  const w = game.w; if (!FXB.ball) { if (w && w.charges && w.charges.size) fxInit(); else return; } const F = FXB.ball; let any = false;
  for (let i = FXB.list.length - 1; i >= 0; i--) { const o = FXB.list[i]; o.t += dt; const k = Math.min(1, o.t / o.T); o.up(o, k); if (k >= 1) { scene.remove(o.obj); o.obj.material.dispose(); if (o.obj.geometry) o.obj.geometry.dispose(); FXB.list.splice(i, 1); } }
  for (let i = 0; i < F.N; i++) {
    const a = F.p[i]; if (a.life <= 0) { if (a.was) { F.mat.makeScale(0, 0, 0); F.m.setMatrixAt(i, F.mat); a.was = false; any = true; } continue; }
    a.was = any = true; a.life -= dt; const age = 1 - a.life / a.max, drag = Math.exp(-dt * (age < .2 ? 3.5 : 1.6));
    a.vx *= drag; a.vz *= drag; a.vy = a.vy * drag + dt * (age < .2 ? .5 : 1.3);
    const nx = a.x + a.vx * dt, ny = a.y + a.vy * dt, nz = a.z + a.vz * dt; if (w && isOpq(w.get(Math.floor(nx), Math.floor(ny), Math.floor(nz)))) { a.vx *= -.2; a.vz *= -.2; a.vy = Math.abs(a.vy) * .3; } else { a.x = nx; a.y = ny; a.z = nz; }
    // white-hot to yellow, orange, red, then dark smoke that grows and greys out
    if (age < .06) _c.setRGB(1, .98, .85); else if (age < .16) _c.setRGB(1, .82, .3); else if (age < .28) _c.setRGB(1, .45 - (age - .16), .08); else if (age < .36) _c.setRGB(.55, .17, .06);
    else { const g = .14 + (age - .36) * .42; _c.setRGB(g, g * .96, g * .92); }
    F.m.setColorAt(i, _c);
    const sz = a.sz * (age < .3 ? .7 + age * 2.2 : 1.36 + (age - .3) * 1.3) * Math.min(1, (1 - age) / .18);
    a.rx += dt * a.spin; F.q.setFromAxisAngle(F.v.set(.4, 1, .25).normalize(), a.rx); F.s.setScalar(Math.max(0, sz)); F.mat.compose(F.v.set(a.x, a.y, a.z), F.q, F.s); F.m.setMatrixAt(i, F.mat);
  }
  if (any) { F.m.instanceMatrix.needsUpdate = true; F.m.instanceColor.needsUpdate = true; }
  // fuses: sparks and a red light that blinks faster as the charge runs down
  const seen = new Set();
  if (w && w.charges) for (const [key, t] of w.charges) {
    seen.add(key); const [x, y, z] = key.split(',').map(Number);
    let s = FXB.blinks.get(key); if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: FXB.blinkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x + .5, y + 1.05, z + .5); scene.add(s); FXB.blinks.set(key, s); }
    const rate = t > 1.5 ? 2 : t > .7 ? 5 : 10; s.visible = ((performance.now() / 1000 * rate) | 0) % 2 === 0; s.scale.setScalar(.55 + (3 - Math.min(3, t)) * .12);
    if (Math.random() < dt * 40) { const i = PT.i = (PT.i + 1) % PT.N, p = PT.p[i]; Object.assign(p, { x: x + .5, y: y + 1.05, z: z + .5, vx: (Math.random() - .5) * 2.4, vy: 1.5 + Math.random() * 2, vz: (Math.random() - .5) * 2.4, d: 0, life: .25 + Math.random() * .3, max: .5, sz: .035, rx: 0, spin: 9 }); PT.m.setColorAt(i, _c.setRGB(1, .85 + Math.random() * .15, .35)); PT.m.instanceColor.needsUpdate = true; }
    if (Math.random() < dt * 6) fireVox(x + .5, y + 1.1, z + .5, 1, (Math.random() - .5) * .3, .8, (Math.random() - .5) * .3, .07, 1.4);
  }
  for (const [k, s] of FXB.blinks) if (!seen.has(k)) { scene.remove(s); s.material.dispose(); FXB.blinks.delete(k); }
}
const _explode0 = explode;
explode = function (cx, cy, cz, r) {
  const w = game.w, R1 = r + 1, before = [];
  for (let x = -R1; x <= R1; x++) for (let y = -R1; y <= R1; y++) for (let z = -R1; z <= R1; z++) { const X = Math.floor(cx + x), Y = Math.floor(cy + y), Z = Math.floor(cz + z), id = w.get(X, Y, Z); if (id !== B.air && !isLiquid(id)) before.push([X, Y, Z, id]); }
  FXB.mute++; try { _explode0(cx, cy, cz, r); } finally { FXB.mute--; }
  blastFX(cx, cy, cz, r, before.filter(([x, y, z]) => w.get(x, y, z) === B.air));
};

// ----- spawn protection, safe start and the per-frame effects -----
const _chargesTick0 = chargesTick;
chargesTick = function (dt) { _chargesTick0(dt); if (game.safeT > 0) game.safeT -= dt; fxTick(dt); };
const _startWorld0 = startWorld;
startWorld = function (...a) {
  const after = () => { game.safeT = 20; camera.fov = settings.fov || 72; camera.updateProjectionMatrix(); if (FXB.list) { for (const o of FXB.list) scene.remove(o.obj); FXB.list.length = 0; for (const s of FXB.blinks.values()) scene.remove(s); FXB.blinks.clear(); } };
  const r = _startWorld0(...a); if (r && r.then) return r.then(v => { after(); return v; }); after(); return r;
};
const _respawn0 = respawn;
respawn = function (...a) { const r = _respawn0(...a); game.safeT = 15; return r; };

// ----- saving: items still on the crafting grid or held on the cursor go back into the bag in the save -----
const _saveGame0 = saveGame;
saveGame = function (q) {
  const g = invCtx.grid, cur = P.cursor; if (!(g && g.some(Boolean)) && !cur) return _saveGame0(q);
  const keep = P.inv.map(s => s && Object.assign({}, s)), known = new Set(P.known);
  for (const s of [...(g || []), cur]) if (s) addItem(s.id, s.n, s.dur);
  try { return _saveGame0(q); } finally { P.inv = keep; P.known = known; invDirty(); }
};

// ----- settings: controller look speed, invert look, field of view, units, Block Shatter -----
const BETA_SET = [
  ['padSens', 'Controller look speed', '<input type="range" min="0.3" max="2.5" step="0.05" style="padding:0">'],
  ['inv', 'Invert look up and down', '<select><option value="0">Off</option><option value="1">On</option></select>'],
  ['fov', 'Field of view', '<input type="range" min="55" max="100" step="1" style="padding:0">'],
  ['units', 'Temperature units', '<select><option value="f">Fahrenheit (°F)</option><option value="c">Celsius (°C)</option></select>'],
  ['shatter', 'Block shatter', '<select><option value="0">Off</option><option value="1">Low</option><option value="2">Medium</option><option value="3">High</option><option value="4">Ultra (strong PC)</option></select>'],
];
function betaSettingsUI() {
  for (const [pre, after] of [['t', 'tSens'], ['s', 'sMus']]) {
    const a = $(after); if (!a || $(pre + 'fov')) continue;
    a.insertAdjacentHTML('afterend', BETA_SET.map(([k, lab, h]) => `<label class="f" for="${pre + k}">${lab}</label>` + h.replace(/^<(\w+)/, `<$1 id="${pre + k}"`)).join(''));
  }
  for (const [k] of BETA_SET) for (const pre of ['t', 's']) { const el = $(pre + k); if (!el) continue; el.value = settings[k];
    el.oninput = el.onchange = () => { const v = el.value; settings[k] = k === 'units' ? v : +v; saveSettings(); const o = $((pre === 't' ? 's' : 't') + k); if (o) o.value = v;
      if (k === 'fov' && camera) { camera.fov = +v; camera.updateProjectionMatrix(); } }; }
}
const _setupMenus0 = setupMenus;
setupMenus = function (...a) { const r = _setupMenus0(...a); betaSettingsUI(); return r; };
