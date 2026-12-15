// ===== PC only: rain that changes strength, wind-slanted streaks, soil moisture, puddles in low ground and furrows,
// snow that piles up, drifts against walls, melts and runs off as water. =====
// The ground is simulated per block column on a square map around the player (no per-voxel objects, no remeshing):
// the shader reads it from one small texture (see wetgl.js). Nothing here runs on the phone edition.
const WETQ = [ // Settings > Rain and puddles: map size in blocks, rain streaks, splash rate
  { n: 64, streak: 500, splash: .6 }, { n: 96, streak: 900, splash: 1 }, { n: 128, streak: 1400, splash: 1.4 }, { n: 160, streak: 2200, splash: 2 }];
// ground classes: 0 none (water, leaves, ice, snowy dirt), 1 dirt, 2 grass, 3 mud and clay, 4 plowed farmland, 5 sand and gravel, 6 hard (stone, wood, brick)
// soak: water taken into the soil per second, store: moisture gained per unit soaked, seep: water lost to deep ground per second,
// dry: moisture lost per second in sun, floor: driest it gets
const WET_PHYS = [null,
  { soak: .03, store: 1.1, seep: .005, dry: .0025, floor: 0 }, { soak: .05, store: 1, seep: .012, dry: .003, floor: 0 },
  { soak: .01, store: 1.4, seep: .0015, dry: .0012, floor: .55 }, { soak: .045, store: 1.2, seep: .004, dry: .0022, floor: 0 },
  { soak: .2, store: .8, seep: .03, dry: .004, floor: 0 }, { soak: 0, store: 0, seep: .012, dry: .01, floor: 0 }];
// what the shader does with each class when soaked: colour kept, gloss, standing water shown, mud strength
const WET_VIS = [[1, 0, 0, 0], [.55, .55, 1, 1], [.74, .45, .75, .25], [.5, .8, 1, 1], [.5, .6, 1, .9], [.62, .35, .6, 0], [.8, .7, 1, 0]];
// The material profile library: the twelve looks the shader blends between, by class and moisture. Values are PBR terms
// (base colour multiplier, roughness, metallic, ambient occlusion, normal strength); docs/wet-ground-profiles.json mirrors them for Unity.
const WET_PROFILES = {
  dry_dirt: { cls: 1, moist: [0, .2], base: 1, rough: .92, metal: 0, ao: 1, normal: 1, puddles: false },
  damp_dirt: { cls: 1, moist: [.21, .45], base: .8, rough: .7, metal: 0, ao: 1, normal: .9, puddles: false },
  wet_dirt: { cls: 1, moist: [.46, .7], base: .64, rough: .45, metal: 0, ao: .95, normal: .8, puddles: true },
  mud: { cls: 1, moist: [.71, .9], base: .55, rough: .25, metal: 0, ao: .9, normal: .7, puddles: true },
  saturated_mud: { cls: 3, moist: [.91, 1], base: .5, rough: .08, metal: 0, ao: .85, normal: .6, puddles: true },
  plowed_dry: { cls: 4, moist: [0, .45], base: 1, rough: .9, metal: 0, ao: 1, normal: 1.3, puddles: false },
  plowed_wet: { cls: 4, moist: [.46, .9], base: .58, rough: .4, metal: 0, ao: .9, normal: 1.2, puddles: true },
  waterlogged_furrows: { cls: 4, moist: [.91, 1], base: .5, rough: .04, metal: 0, ao: .85, normal: 1.1, puddles: true },
  dry_grass: { cls: 2, moist: [0, .45], base: 1, rough: .85, metal: 0, ao: 1, normal: 1, puddles: false },
  wet_grass: { cls: 2, moist: [.46, 1], base: .78, rough: .4, metal: 0, ao: .95, normal: .9, puddles: true },
  sand: { cls: 5, moist: [0, .3], base: 1, rough: .95, metal: 0, ao: 1, normal: 1, puddles: false },
  wet_sand: { cls: 5, moist: [.31, 1], base: .65, rough: .55, metal: 0, ao: .95, normal: .85, puddles: true } };
const SOIL_BANDS = [[20, 'Dry soil'], [45, 'Lightly moist soil'], [70, 'Moist soil'], [90, 'Very wet soil'], [100, 'Saturated soil']];
const RW = { N: 0, q: -1, ox: 0, oz: 0, acc: 0, row: 0, lvl: .4, lvlT: 40, was: false, cls: null, tex: null };
if (PCQ) {
  UNI.uWM = { value: null }; UNI.uWMO = { value: new THREE.Vector4(0, 0, 1, 1) }; UNI.uWMA = { value: 0 }; UNI.uWQ = { value: 2 }; UNI.uSnT = { value: tile('snow') };
  UNI.uWP = { value: WET_VIS.map(v => new THREE.Vector4(v[0], v[1], v[2], v[3])) };
  BETA_SET.push(['rainQ', 'Rain and puddles', '<select><option value="0">Low</option><option value="1">Medium</option><option value="2">High</option><option value="3">Ultra (strong PC)</option></select>']);
  const bsu0 = betaSettingsUI; betaSettingsUI = function (...a) { if (settings.rainQ == null) settings.rainQ = 2; return bsu0(...a); };
  const uw0 = updateWeather; updateWeather = function (dt, w, cp, under) { uw0(dt, w, cp, under); rwTick(dt, w, cp); };
  const ur0 = updateRain; updateRain = function (dt, amt, pos) { if (SZN.cold > .5) { if (RS.ls) RS.ls.visible = false; return ur0(dt, amt, pos); } rain.visible = false; rsStreaks(dt, amt, pos); };
}
const rwQ = () => clamp(Math.round(settings.rainQ ?? 2), 0, 3);
function rwClasses() {
  const t = new Uint8Array(BLOCKS.length);
  for (let i = 0; i < BLOCKS.length; i++) { const b = BLOCKS[i], k = b.key || '';
    t[i] = /^(dirt|coarse_dirt|podzol|path|dirt_path)$/.test(k) ? 1 : k === 'grass' ? 2 : k === 'mud' || k === 'clay' ? 3 : k === 'farmland' || k === 'farmland_wet' ? 4
      : /^(sand|red_sand|gravel)$/.test(k) ? 5 : b.solid && b.opaque && !b.liquid && !/leaves|snow|ice|glass|lava|magma|fire/.test(k) ? 6 : 0; }
  return t;
}
function rwAlloc(q) {
  const N = RW.N = WETQ[q].n; RW.q = q; RW.H = new Int16Array(N * N); RW.C = new Uint8Array(N * N).fill(255); RW.L = new Uint8Array(N * N); RW.SB = new Uint8Array(N * N);
  RW.M = new Float32Array(N * N); RW.W = new Float32Array(N * N); RW.S = new Float32Array(N * N); RW.D = new Float32Array(N * N); RW.ox = 1e9;
  if (RW.tex) RW.tex.dispose(); RW.data = new Uint8Array(N * N * 4);
  const t = RW.tex = new THREE.DataTexture(RW.data, N, N, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  UNI.uWM.value = t; UNI.uWQ.value = q;
}
// one block column: the top block (a plant, crop or thin snow layer counts as the soil under it), its class and height
function rwScan(w, i, x, z) {
  if (!w.loaded(x, z)) { RW.C[i] = 255; return; }
  let y = w.topAt(x, z), id = w.get(x, y, z), b = BLOCKS[id];
  if (!b.liquid && !b.opaque && y > 0) { y--; id = w.get(x, y, z); b = BLOCKS[id]; }
  const fresh = RW.C[i] === 255; RW.C[i] = b.liquid ? 0 : RW.cls[id]; RW.SB[i] = b.key === 'snow' ? 1 : 0;
  if (fresh) { const K = WET_PHYS[RW.C[i]]; RW.M[i] = Math.max(K ? K.floor : 0, WX.wet * .8); RW.W[i] = 0; RW.S[i] = SZN.cover; }
  else if (RW.H[i] !== y) RW.W[i] = 0;
  RW.H[i] = y;
}
function rwLee(i) { const N = RW.N, H = RW.H, h = H[i]; return (H[i + 1] > h) + (H[i - 1] > h) + (H[i + N] > h) + (H[i - N] > h); }
// keeps the map centred on the player; cells already known move with it, new ones are read in
function rwCentre(w, cp) {
  const N = RW.N, nx = Math.floor((cp.x - N / 2) / 8) * 8, nz = Math.floor((cp.z - N / 2) / 8) * 8;
  if (Math.abs(nx - RW.ox) < N / 4 && Math.abs(nz - RW.oz) < N / 4) return;
  const dx = nx - RW.ox, dz = nz - RW.oz, A = [RW.H, RW.C, RW.L, RW.SB, RW.M, RW.W, RW.S], T = A.map(a => a.slice());
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = z * N + x, sx = x + dx, sz = z + dz;
    if (sx >= 0 && sz >= 0 && sx < N && sz < N) { const j = sz * N + sx; for (let k = 0; k < A.length; k++) A[k][i] = T[k][j]; } else RW.C[i] = 255; }
  RW.ox = nx; RW.oz = nz; UNI.uWMO.value.set(nx, nz, N, 1 / N);
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = z * N + x; if (RW.C[i] === 255) rwScan(w, i, nx + x, nz + z); }
}
const NB4 = [1, -1, 0, 0];
function rwStep(w, dtS) {
  const N = RW.N, H = RW.H, C = RW.C, M = RW.M, W = RW.W, S = RW.S, D = RW.D, L = RW.L;
  const cold = SZN.cold > .5, r = game.rain > .2 ? game.rain : 0, wetRain = cold ? 0 : r, snowFall = cold ? r : 0, day = game.dayF ?? .5;
  const T = SZN.air ?? 15, melt = T > MELT_C ? Math.min(1, (T - MELT_C) / 6) * (.4 + .6 * day) + wetRain * .5 : 0;
  const frozen = UNI.uIce.value > .5, sun = .35 + .65 * day, addW = .016 * Math.pow(wetRain, 1.4) * dtS, addS = .01 * snowFall * dtS;
  let any = r > 0 || melt > 0;
  for (let i = 0; i < N * N; i++) {
    const cl = C[i]; if (cl === 0 || cl === 255) continue; const K = WET_PHYS[cl];
    if (addS) S[i] = Math.min(1, S[i] + addS * (1 + .4 * L[i])); // snow piles a little deeper against higher ground: drifts
    let wv = W[i] + addW;
    if (melt > 0 && S[i] > 0) { const m = Math.min(S[i], .006 * melt * dtS); S[i] -= m; wv += m * 2.2; } // melting snow becomes surface water
    if (cl === 6) M[i] = Math.min(1, M[i] + wetRain * .06 * dtS + (wv > .02 ? .05 * dtS : 0)); // stone and wood only get a wet surface
    else if (!frozen) { const s = Math.min(wv, K.soak * (1 - M[i]) * dtS); wv -= s; M[i] = Math.min(1, M[i] + s * K.store); }
    wv = Math.max(0, wv - K.seep * dtS * (cl === 6 ? 1 : M[i]));
    if (!r && !frozen) { wv = Math.max(0, wv - .0035 * sun * dtS); M[i] = Math.max(K.floor, M[i] - K.dry * sun * dtS * (wv > .02 ? .15 : 1)); }
    W[i] = wv; if (wv > .002 || M[i] > K.floor + .01 || S[i] > .01) any = true;
  }
  if (!any) return false;
  // runoff: water runs down off ledges, levels out over flat ground and spills from full puddles; it drains into open water
  const rate = Math.min(1, dtS * 2.5); D.fill(0); NB4[2] = N; NB4[3] = -N;
  for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
    const i = z * N + x, wi = W[i]; if (wi < .002 || C[i] === 0 || C[i] === 255) continue;
    const h = H[i]; let out = 0;
    for (let k = 0; k < 4; k++) { const j = i + NB4[k], cj = C[j]; if (cj === 255) continue;
      let f = 0; if (H[j] < h) f = wi * .2; else if (H[j] === h && cj) f = Math.max(0, wi - W[j]) * .12 + (wi > 1 ? (wi - 1) * .2 : 0); else if (H[j] === h) f = wi * .1;
      f *= rate; if (!f) continue; out += f; if (cj) D[j] += f; }
    D[i] -= out;
  }
  for (let i = 0; i < N * N; i++) if (D[i]) W[i] = Math.min(1.25, Math.max(0, W[i] + D[i]));
  return true;
}
function rwUpload() {
  const N = RW.N, d = RW.data;
  for (let i = 0, o = 0; i < N * N; i++, o += 4) { const cl = RW.C[i] === 255 ? 0 : RW.C[i];
    d[o] = RW.M[i] * 255; d[o + 1] = Math.min(1, RW.W[i]) * 255; d[o + 2] = cl * 32 + Math.round((RW.SB[i] ? 1 : RW.S[i]) * 31); d[o + 3] = RW.H[i] & 255; }
  RW.tex.needsUpdate = true;
}
// light rain, heavy rain and storms follow each other during a shower; the main loop eases game.rain towards RW.lvl
function rwLevel(dt) {
  if (!game.rainOn) { RW.was = false; RW.lvl = .4; return; }
  if (!RW.was) { RW.was = true; RW.lvl = .4; RW.lvlT = 35 + Math.random() * 45; }
  RW.lvlT -= dt; if (RW.lvlT > 0) return; RW.lvlT = 35 + Math.random() * 60; const q = Math.random();
  RW.lvl = RW.lvl < .5 ? (q < .6 ? .66 : .4) : RW.lvl < .9 ? (q < .4 ? 1 : q < .75 ? .4 : .66) : (q < .6 ? .66 : .4);
}
function rwTick(dt, w, cp) {
  rwLevel(dt);
  const on = game.state !== 'title' && w && !w.layer; UNI.uWMA.value = on && RW.N ? 1 : 0; if (!on) return;
  if (!RW.cls) RW.cls = rwClasses(); if (RW.w !== w) { RW.w = w; RW.q = -1; } // a new or reloaded world starts a fresh map
  const q = rwQ(); if (q !== RW.q) rwAlloc(q);
  rwCentre(w, cp); UNI.uWMA.value = 1;
  RW.acc += dt; if (RW.acc < .2) return; const dtS = Math.min(RW.acc, 1); RW.acc = 0;
  const N = RW.N, rows = N / 8; // every block column is read again every 1.6 s, so dug or placed blocks show up
  for (let k = 0; k < rows; k++) { const z = RW.row; RW.row = (RW.row + 1) % N; for (let x = 0; x < N; x++) rwScan(w, z * N + x, RW.ox + x, RW.oz + z); }
  for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) RW.L[z * N + x] = rwLee(z * N + x);
  rwStep(w, dtS); rwUpload();
}
function rwCell(x, z) { if (!RW.N) return -1; const cx = Math.floor(x) - RW.ox, cz = Math.floor(z) - RW.oz; if (cx < 0 || cz < 0 || cx >= RW.N || cz >= RW.N) return -1; const i = cz * RW.N + cx; return RW.C[i] === 255 || !RW.C[i] ? -1 : i; }
const rwPuddle = (x, z) => { const i = rwCell(x, z); return i < 0 ? 0 : RW.W[i] * (1 - RW.S[i]); };
const rwHard = (x, z) => { const i = rwCell(x, z); return i >= 0 && RW.C[i] === 6; };
const rwSplashK = () => WETQ[Math.max(0, RW.q)].splash;
// For farming and anything else that wants it: soil moisture in percent at a block column (-1 = not tracked there)
function soilMoisture(x, z, y) { const i = rwCell(x, z); return i < 0 || (y !== undefined && RW.H[i] !== y) ? -1 : Math.round(RW.M[i] * 100); }
function soilState(pct) { for (const [m, n] of SOIL_BANDS) if (pct <= m) return n; return SOIL_BANDS[4][1]; }
function soilInfo(x, z) {
  const i = rwCell(x, z); if (i < 0) return null; const K = WET_PHYS[RW.C[i]], m = Math.round(RW.M[i] * 100);
  return { moisture: m, state: soilState(m), surfaceWetness: Math.round(Math.min(1, RW.M[i] + RW.W[i]) * 100), water: +RW.W[i].toFixed(3), saturation: Math.round(Math.min(1, RW.M[i] + RW.W[i] * .5) * 100),
    drainRate: K.seep, dryRate: K.dry, snow: +RW.S[i].toFixed(2), plowed: RW.C[i] === 4 };
}
// wind-slanted rain streaks, as many as the rain is heavy; brighter at the head
const RS = { ls: null, n: 0 };
function rsStreaks(dt, amt, pos) {
  const N = WETQ[rwQ()].streak;
  if (RS.n !== N) { if (RS.ls) { scene.remove(RS.ls); RS.ls.geometry.dispose(); }
    const g = new THREE.BufferGeometry(); RS.pos = new Float32Array(N * 6); const col = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) col.set([.8, .88, 1, .38, .46, .58], i * 6);
    g.setAttribute('position', new THREE.BufferAttribute(RS.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    RS.ls = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .5, depthWrite: false })); RS.ls.frustumCulled = false; scene.add(RS.ls);
    RS.p = new Float32Array(N * 4); for (let i = 0; i < N; i++) RS.p.set([Math.random() * 40 - 20, Math.random() * 26 - 6, Math.random() * 40 - 20, .85 + Math.random() * .3], i * 4); RS.n = N; }
  RS.ls.visible = amt > .05; if (!RS.ls.visible) return;
  const wd = UNI.uWindDir.value, wn = WX.wind * 9, vx = wd.x * wn, vz = wd.y * wn, vy = 22 + amt * 8, len = .35 + amt * .6, f = len / vy, cnt = Math.floor(N * Math.min(1, amt * 1.05)), P = RS.p, A = RS.pos;
  RS.ls.material.opacity = .26 + .34 * amt;
  for (let i = 0; i < N; i++) { const j = i * 4, s = P[j + 3]; P[j] += vx * dt * s; P[j + 1] -= vy * dt * s; P[j + 2] += vz * dt * s;
    if (P[j + 1] < -6 || i >= cnt || Math.abs(P[j]) > 22 || Math.abs(P[j + 2]) > 22) { P[j] = Math.random() * 40 - 20 - vx * .4; P[j + 1] = 14 + Math.random() * 12; P[j + 2] = Math.random() * 40 - 20 - vz * .4; }
    const x = pos.x + P[j], y = pos.y + P[j + 1], z = pos.z + P[j + 2], hide = i >= cnt || y < game.w.topAt(Math.floor(x), Math.floor(z)), o = i * 6;
    A[o] = x; A[o + 1] = hide ? -999 : y; A[o + 2] = z; A[o + 3] = x - vx * f; A[o + 4] = hide ? -999 : y + len; A[o + 5] = z - vz * f; }
  RS.ls.geometry.attributes.position.needsUpdate = true;
}
