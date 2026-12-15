// ===== Living world: wind, wet ground, rain splashes, lightning and thunder =====
const WX = { wind: .4, ang: .7, wet: 0, strikeT: 14, flash: 0, flashCol: new THREE.Color(.82, .86, 1), bolt: null, boltT: 0, splashAcc: 0 };
function initWeather() {
  const m = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  WX.bolt = new THREE.Mesh(new THREE.BufferGeometry(), m); WX.bolt.frustumCulled = false; WX.bolt.visible = false; WX.bolt.renderOrder = 3; scene.add(WX.bolt);
}
// A bolt is a few jagged ribbons facing the camera: one trunk from the cloud base to the ground plus forks.
function buildBolt(x, gy, z, top) {
  const P3 = [], cp = camera.position, seg = (a, b, wd) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], vx = (a[0] + b[0]) / 2 - cp.x, vy = (a[1] + b[1]) / 2 - cp.y, vz = (a[2] + b[2]) / 2 - cp.z;
    let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const l = Math.hypot(sx, sy, sz) || 1; sx *= wd / l; sy *= wd / l; sz *= wd / l;
    P3.push(a[0] - sx, a[1] - sy, a[2] - sz, a[0] + sx, a[1] + sy, a[2] + sz, b[0] + sx, b[1] + sy, b[2] + sz, a[0] - sx, a[1] - sy, a[2] - sz, b[0] + sx, b[1] + sy, b[2] + sz, b[0] - sx, b[1] - sy, b[2] - sz);
  };
  const path = (p, endY, wd, depth) => {
    let q = p.slice(); const n = Math.max(3, Math.round((q[1] - endY) / 9));
    for (let i = 1; i <= n; i++) {
      const t = i / n, nq = [q[0] + (Math.random() - .5) * 11, lerp(p[1], endY, t), q[2] + (Math.random() - .5) * 11];
      if (i === n && depth === 0) { nq[0] = x; nq[2] = z; }
      seg(q, nq, wd); if (depth < 2 && Math.random() < .28 && i < n - 1) path(nq, nq[1] - 15 - Math.random() * 25, wd * .55, depth + 1);
      q = nq;
    }
  };
  path([x + (Math.random() - .5) * 30, top, z + (Math.random() - .5) * 30], gy, 1.1, 0);
  const g = WX.bolt.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.attributes.position.needsUpdate = true; g.computeBoundingSphere();
}
function strike(w, cp) {
  const sheet = Math.random() < .35, a = Math.random() * Math.PI * 2, dist = sheet ? 500 + Math.random() * 400 : 70 + Math.random() * 230;
  const x = cp.x + Math.cos(a) * dist, z = cp.z + Math.sin(a) * dist, gy = w.loaded(Math.floor(x), Math.floor(z)) ? w.topAt(Math.floor(x), Math.floor(z)) + 1 : SEA;
  WX.flash = sheet ? .55 : 1; WX.boltT = 0;
  if (!sheet) { buildBolt(x, gy, z, gy + 140 + Math.random() * 40); WX.bolt.visible = true; WX.boltT = .32; }
  const d = dist / 343, v = sheet ? .22 : clamp(1.1 - dist / 320, .35, .9);
  noiseHit(.25, 2400, v * .35, 'highpass', d); noiseHit(3.2, 110, v * .7, 'lowpass', d + .05); noiseHit(2.2, 260, v * .35, 'lowpass', d + .4); tone(46, 2.6, 'sine', v * .3, 30, d);
}
function updateWeather(dt, w, cp, under) {
  const rain = game.rain;
  WX.ang += dt * .01 * Math.sin(performance.now() / 47000); WX.wind += ((.18 + .32 * (.5 + .5 * Math.sin(performance.now() / 61000) * Math.sin(performance.now() / 23000 + 1.3)) + rain * .78) - WX.wind) * Math.min(1, dt * .2);
  UNI.uWind.value = WX.wind * (.85 + .15 * Math.sin(performance.now() / 3100)); UNI.uWindDir.value.set(Math.cos(WX.ang), Math.sin(WX.ang));
  // ground soaks up rain over a minute or so and dries more slowly once it stops
  const snow = SZN.cold > .5; WX.wet = rain > .25 && !snow ? Math.min(rain, WX.wet + dt * .02) : Math.max(0, WX.wet - dt * .006);
  UNI.uWet.value = WX.wet; UNI.uRainNow.value = under > .5 ? 0 : rain;
  if (rain > .25 && under < .5 && !snow) splashes(dt, w, cp, rain);
  if (rain > .7 && !snow && game.state === 'play') { WX.strikeT -= dt; if (WX.strikeT <= 0) { WX.strikeT = 7 + Math.random() * 22; strike(w, cp); } }
  if (WX.boltT > 0) { WX.boltT -= dt; WX.bolt.material.opacity = WX.boltT > 0 ? (Math.random() < .25 ? .35 : 1) : 0; WX.bolt.visible = WX.boltT > 0; }
  WX.flash = Math.max(0, WX.flash - dt * 3.2);
  leafFall(dt, w, cp); cosmicMotes(dt, w, cp);
}
// autumn trees shed leaves: a small pool of drifting leaf flecks near the player
const LF = { n: 0 };
// cosmic well life: drifting motes and tiny star moths that glow blue, violet and pink around the Cosmic Tree
const CM = { n: 0, t: 0, site: null };
function cosmicMotes(dt, w, cp) {
  CM.t -= dt; if (CM.t <= 0) { CM.t = 2; CM.site = !w.layer && w.cosmicNear ? w.cosmicNear(cp.x, cp.z) : null; }
  const s = CM.site, near = s && Math.hypot(cp.x - s.X, cp.z - s.Z) < 46 && cp.y < s.yT + 12;
  if (!CM.n) { if (!near) return; CM.n = PCQ ? 260 : MOBILE ? 70 : 150; const g = new THREE.BufferGeometry(); CM.p = new Float32Array(CM.n * 3).fill(-999); CM.c = new Float32Array(CM.n * 3); CM.o = new Float32Array(CM.n * 4);
    g.setAttribute('position', new THREE.BufferAttribute(CM.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(CM.c, 3));
    CM.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: PCQ ? .12 : .16, vertexColors: true, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); CM.pts.frustumCulled = false; scene.add(CM.pts); }
  CM.pts.visible = !!near; if (!near) return;
  const P3 = CM.p, T = performance.now() / 1000, pal = [[.35, .8, 1], [.65, .4, 1], [1, .45, .85], [.9, .95, 1]];
  for (let i = 0; i < CM.n; i++) { const j = i * 3, q = i * 4;
    if (P3[j + 1] < -900 || Math.hypot(P3[j] - s.X, P3[j + 2] - s.Z) > 30) { const a = Math.random() * 6.283, r = 2 + Math.random() * 22; P3[j] = s.X + Math.cos(a) * r; P3[j + 2] = s.Z + Math.sin(a) * r; P3[j + 1] = s.yF + 1.5 + Math.random() * (s.yT - s.yF - 2);
      CM.o[q] = Math.random() * 100; CM.o[q + 1] = .3 + Math.random() * .7; CM.o[q + 2] = i % 9 === 0 ? 1 : 0; CM.o[q + 3] = (Math.random() * 4) | 0; }
    const ph = CM.o[q], sp = CM.o[q + 1], moth = CM.o[q + 2];
    P3[j] += Math.sin(T * .4 * sp + ph) * dt * (moth ? 1.2 : .4); P3[j + 2] += Math.cos(T * .35 * sp + ph * 1.3) * dt * (moth ? 1.2 : .4); P3[j + 1] += (Math.sin(T * .7 + ph) * .25 + .05) * dt * (moth ? 2 : 1);
    if (P3[j + 1] > s.yT - .5) P3[j + 1] = s.yF + 1.5;
    const tw = moth ? .6 + .4 * Math.abs(Math.sin(T * 9 + ph)) : .45 + .55 * Math.max(0, Math.sin(T * (1.5 + sp) + ph)), C = pal[CM.o[q + 3]];
    CM.c[j] = C[0] * tw; CM.c[j + 1] = C[1] * tw; CM.c[j + 2] = C[2] * tw; }
  CM.pts.geometry.attributes.position.needsUpdate = true; CM.pts.geometry.attributes.color.needsUpdate = true;
}
function leafFall(dt, w, cp) {
  if (!LF.n) { LF.n = PCQ ? 160 : MOBILE ? 40 : 90; const g = new THREE.BufferGeometry(); LF.p = new Float32Array(LF.n * 3).fill(-999); LF.c = new Float32Array(LF.n * 3); LF.v = new Float32Array(LF.n * 3); LF.t = new Float32Array(LF.n);
    g.setAttribute('position', new THREE.BufferAttribute(LF.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(LF.c, 3));
    LF.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: PCQ ? .11 : .14, vertexColors: true, sizeAttenuation: true, fog: true })); LF.pts.frustumCulled = false; scene.add(LF.pts); }
  const P3 = LF.p, wd = UNI.uWindDir.value, wn = UNI.uWind.value; let free = -1;
  for (let i = 0; i < LF.n; i++) { const j = i * 3; if (P3[j + 1] < -900) { free = i; continue; } LF.t[i] += dt; const s = Math.sin(LF.t[i] * 2.3 + i);
    P3[j] += (wd.x * wn * .8 + s * .35) * dt; P3[j + 2] += (wd.y * wn * .8 + Math.cos(LF.t[i] * 1.7 + i) * .3) * dt; P3[j + 1] -= (.55 + s * .15) * dt;
    const bx = Math.floor(P3[j]), bz = Math.floor(P3[j + 2]); if (LF.t[i] > 14 || (w.loaded(bx, bz) && BLOCKS[w.get(bx, Math.floor(P3[j + 1]), bz)].opaque)) P3[j + 1] = -999; }
  for (let k = 0; k < (PCQ ? 6 : 3) && free >= 0; k++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 15, bx = Math.floor(cp.x + Math.sin(a) * r), bz = Math.floor(cp.z + Math.cos(a) * r); if (!w.loaded(bx, bz)) continue;
    const ty = w.topAt(bx, bz); if (w.get(bx, ty, bz) !== B.autumn_leaves || ty < cp.y - 20) continue; const j = free * 3, q = Math.random(), C = q < .33 ? [.82, .2, .1] : q < .7 ? [.95, .48, .12] : [.96, .75, .2];
    P3[j] = bx + Math.random(); P3[j + 1] = ty - .1; P3[j + 2] = bz + Math.random(); LF.c[j] = C[0]; LF.c[j + 1] = C[1]; LF.c[j + 2] = C[2]; LF.t[free] = 0; free = -1;
    for (let i = 0; i < LF.n; i++) if (P3[i * 3 + 1] < -900) { free = i; break; } }
  LF.pts.geometry.attributes.position.needsUpdate = true; LF.pts.geometry.attributes.color.needsUpdate = true;
}
// Call after updateSky: brightens the sky, fog and ambient light for the flash.
function applyFlash(under) {
  if (WX.flash <= .01) return; const f = WX.flash * (Math.random() < .3 ? .55 : 1) * (1 - under * .8), c = WX.flashCol;
  sky.material.uniforms.top.value.lerp(c, f * .7); sky.material.uniforms.hor.value.lerp(c, f * .75); UNI.uFog.value.lerp(c, f * .5);
  UNI.uSky.value.r += f * .55; UNI.uSky.value.g += f * .58; UNI.uSky.value.b += f * .68; renderer.setClearColor(UNI.uFog.value);
}
// rain drops bursting on the ground and on water, in front of the camera only
function splashes(dt, w, cp, rain) {
  WX.splashAcc += dt * rain * (MOBILE ? 38 : 70) * (PCQ ? rwSplashK() : 1);
  const yaw = P.yaw;
  while (WX.splashAcc >= 1) {
    WX.splashAcc--;
    const a = yaw + Math.PI + (Math.random() - .5) * 2.4, r = 1.5 + Math.random() * 11, x = cp.x + Math.sin(a) * r, z = cp.z + Math.cos(a) * r;
    const bx = Math.floor(x), bz = Math.floor(z); if (!w.loaded(bx, bz)) continue;
    const t = w.topAt(bx, bz); let y = t + 1; while (y < WH - 1 && isLiquid(w.get(bx, y, bz))) y++;
    const water = y > t + 1 || (PCQ && rwPuddle(bx, bz) > .25), hard = PCQ && !water && rwHard(bx, bz), top = water ? y - 1 + (BLOCKS[w.get(bx, y - 1, bz)].lvl ? .7 : .88) : y; if (Math.abs(top - cp.y) > 14) continue;
    for (let k = 0; k < (water ? 3 : 2); k++) {
      const i = PT.i = (PT.i + 1) % PT.N, p = PT.p[i];
      Object.assign(p, { x: x + (Math.random() - .5) * .1, y: top + .03, z: z + (Math.random() - .5) * .1, vx: (Math.random() - .5) * 1.6, vy: (1.2 + Math.random() * 1.4) * (hard ? 1.6 : 1), vz: (Math.random() - .5) * 1.6, life: .22 + Math.random() * .12, max: .3, sz: water ? .05 : .035, rx: 0 });
      PT.m.setColorAt(i, water ? tmpC.setRGB(.8, .9, 1) : tmpC.setRGB(.72, .8, .9));
    }
    PT.m.instanceColor.needsUpdate = true;
  }
}

// ===== Day, night and seasons =====
// One full day and night lasts settings.dayLen real seconds (24 min, 2 h or 12 h). A season lasts settings.seasonLen
// in-game days, and spring, summer, fall and winter make a year. Time away is caught up, at most 8 in-game days.
const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
const DAY_OPTS = [[1440, '24 minutes'], [7200, '2 hours'], [43200, '12 hours']], SEASON_OPTS = [2, 4, 6, 12], CATCHUP_DAYS = 8;
const SZN = { len: 6, phase: 0, idx: 0, cold: 0, cover: 0, daylight: .5, tilt: .35, snap: true };
// key points at the middle of each season: plant tint colour and strength, share of the day that is daylight, sun tilt
const SZK = [{ c: [1.02, 1.22, .72], a: .3, dl: .5, tl: .35, dr: 0 }, { c: [1, 1, 1], a: 0, dl: .6, tl: .15, dr: .5 }, { c: [1.95, .98, .34], a: .85, dl: .5, tl: .35, dr: .12 }, { c: [1.15, .78, .48], a: .78, dl: .4, tl: .62, dr: 0 }];
// 34 F and below, rain falls as snow; snow on the ground melts above 36 F; still water skins over below 32 F
const SNOW_C = 1.11, MELT_C = 2.22;
function seasonAir() { return game.state === 'play' && game.w && typeof airTemp === 'function' ? airTemp(P.pos.x, P.pos.y, P.pos.z) : 15; }
function seasonPhase() { return (((game.day - 1 + game.time) / SZN.len) % 4 + 4) % 4; }
function updateSeason(dt) {
  const ph = SZN.phase = seasonPhase(); SZN.idx = Math.floor(ph) % 4;
  const f = ph - .5, fl = Math.floor(f), A = SZK[(fl % 4 + 4) % 4], Bk = SZK[((fl + 1) % 4 + 4) % 4], t = f - fl, k = t * t * (3 - 2 * t);
  UNI.uSeaCol.value.setRGB(lerp(A.c[0], Bk.c[0], k), lerp(A.c[1], Bk.c[1], k), lerp(A.c[2], Bk.c[2], k)); UNI.uSeaAmt.value = lerp(A.a, Bk.a, k);
  SZN.daylight = lerp(A.dl, Bk.dl, k); SZN.tilt = lerp(A.tl, Bk.tl, k); UNI.uDry.value = lerp(A.dr, Bk.dr, k);
  // the air where you stand decides snow: at 34 F and below it snows (cold > .5), snow builds up on the ground while
  // it falls and melts away above 36 F; between the two it stays as it is
  const T = SZN.air = seasonAir(); SZN.cold = clamp((3 - T) / 3.78, 0, 1);
  const tgt = T <= SNOW_C ? Math.max(SZN.cover, game.rain > .3 ? 1 : .45) : T > MELT_C ? 0 : SZN.cover;
  SZN.cover = SZN.snap ? (T <= SNOW_C ? .8 : 0) : SZN.cover + (tgt - SZN.cover) * Math.min(1, dt * (tgt > SZN.cover ? .03 : .008)); SZN.snap = false; UNI.uSnow.value = SZN.cover;
  UNI.uIce.value += (clamp(-T / 3, 0, 1) - UNI.uIce.value) * Math.min(1, dt * .05);
  // a berry season change shows on the bushes, so the world is drawn again once
  const bs = berrySeason(); if (SZN.bs !== undefined && SZN.bs !== bs && game.w) for (const c of game.w.chunks.values()) c.dirty = true; SZN.bs = bs;
}
// Maps the clock (0 = 06:00 sunrise) to the sun's place, so summer days run long and winter days short.
function skyTime(t) { const D = SZN.daylight; return t < D ? .5 * t / D : .5 + .5 * (t - D) / (1 - D); }
function berrySeason() { return SZN.idx === 1 || SZN.idx === 2; }
function seasonsOff() { UNI.uSeaAmt.value = 0; UNI.uSnow.value = 0; UNI.uDry.value = 0; UNI.uIce.value = 0; SZN.cold = 0; SZN.daylight = .5; SZN.tilt = .35; SZN.snap = true; }
// Moves the world clock on by time spent away, capped at 8 in-game days.
function catchUp(sec) {
  if (!(sec > 0) || !settings.away) return; const days = Math.min(sec / game.dayLen, CATCHUP_DAYS); if (days < 1e-4) return;
  game.awayDays = (game.awayDays || 0) + days; game.settleT = Math.min(400, 40 + days * 60); // animals refill on the next tick; water and lava settle over the first frames
  updateMachines(days * game.dayLen);
  const t = game.time + days, whole = Math.floor(t); game.time = t - whole; game.day += whole; SZN.snap = true;
  for (const [k2, v] of game.w.regrow) game.w.regrow.set(k2, v - days * game.dayLen);
  if (days * 24 >= 1) { const h = Math.round(days * 24); toast('While you were away, ' + (h >= 48 ? Math.round(days * 10) / 10 + ' days' : h + ' hours') + ' passed in your world'); }
}

// ===== Mini-voxel sky =====
// Clouds are thousands of small cube-like puffs on a 2.5 m grid that drift with the wind and wrap around you, lit
// white by day, warm at sunset and dim blue at night. Stars twinkle as tiny square voxels, with a faint band of
// the galaxy, and on clear nights an aurora of flowing mini-voxel curtains ripples across the northern sky.
const SV = { ok: false, drift: new THREE.Vector2(), t: 0 };
function initSkyVox() {
  try {
    const NC = PCQ ? 72000 : MOBILE ? 15000 : 40000, T = 1400, rr = mulberry32(77), nz = makeNoise(77), pos = [], sh = [], ph = [], G = PCQ ? 2.2 : MOBILE ? 3.4 : 2.7;
    // each cloud is a noisy dome of grid cells; only the outer shell is kept, since the inside never shows
    for (let c = 0; c < 400 && pos.length / 3 < NC; c++) {
      const cx = (rr() - .5) * T, cz = (rr() - .5) * T, cy = 98 + rr() * 24, ax = 16 + rr() * 34, az = 12 + rr() * 24, ay = 6 + rr() * 9;
      const nx = Math.ceil(ax / G), nzz = Math.ceil(az / G), ny = Math.ceil(ay / G) + 1, X = nx * 2 + 1, Z = nzz * 2 + 1, In = new Uint8Array(X * Z * ny);
      for (let j = 0; j < ny; j++) for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) { const x = (i - nx) * G, z = (k - nzz) * G, y = j * G, e = (x * x) / (ax * ax) + (z * z) / (az * az) + (y * y) / (ay * ay);
        if (e <= 1 && nz.n3((cx + x) / 22, y / 10 + c, (cz + z) / 22) * .8 + (1 - e) > .42) In[i + k * X + j * X * Z] = 1; }
      const at = (i, k, j) => i >= 0 && k >= 0 && j >= 0 && i < X && k < Z && j < ny && In[i + k * X + j * X * Z];
      for (let j = 0; j < ny; j++) for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) { if (!at(i, k, j)) continue; if (at(i + 1, k, j) && at(i - 1, k, j) && at(i, k + 1, j) && at(i, k - 1, j) && at(i, k, j + 1) && (j === 0 || at(i, k, j - 1))) continue;
        pos.push(cx + (i - nx) * G, cy + j * G, cz + (k - nzz) * G); sh.push(j === 0 ? .15 : Math.min(1, .3 + j / ny * .8)); ph.push(rr() * 6.283); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('sh', new THREE.Float32BufferAttribute(sh, 1)); g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1));
    SV.cu = { uCam: { value: new THREE.Vector3() }, uDrift: { value: SV.drift }, uLit: { value: new THREE.Color(1, 1, 1) }, uDark: { value: new THREE.Color(.6, .65, .75) }, uA: { value: .92 }, uTime: { value: 0 }, uPx: { value: 1 } };
    SV.clouds = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: SV.cu, transparent: true, depthWrite: true, fog: false,
      vertexShader: `attribute float sh;attribute float ph;uniform vec3 uCam;uniform vec2 uDrift;uniform float uTime,uPx;varying float vS,vF;
void main(){vec3 p=position;p.xz=mod(p.xz+uDrift-uCam.xz+${T / 2}.0,${T}.0)-${T / 2}.0+uCam.xz;p.y+=sin(uTime*.25+ph)*.35;
vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;float d=length(p.xz-uCam.xz);vF=smoothstep(${(T * .5).toFixed(1)},${(T * .28).toFixed(1)},d);vS=sh;
gl_PointSize=clamp(${(G * 1.55).toFixed(2)}*uPx*${MOBILE ? 420 : 520}.0/max(1.0,-mv.z),1.0,${PCQ ? 64 : 40}.0);}`,
      fragmentShader: `uniform vec3 uLit,uDark;uniform float uA;varying float vS,vF;
void main(){vec2 q=gl_PointCoord;float e=max(abs(q.x-.5),abs(q.y-.5));if(e>.5)discard;float top=1.0-q.y;float b=smoothstep(.5,.36,e);
vec3 c=mix(uDark,uLit,clamp(vS*.8+top*.3,0.0,1.0));gl_FragColor=vec4(c,uA*vF*(.55+.45*b));if(gl_FragColor.a<.04)discard;}` }));
    SV.clouds.frustumCulled = false; SV.clouds.renderOrder = -8; scene.add(SV.clouds);
    // stars: square twinkling points, some coloured, with a denser band across the sky
    const NS = PCQ ? 4200 : MOBILE ? 1400 : 2600, sp = [], sc = [], sph = [], rs = mulberry32(9), bandN = [Math.SQRT1_2, .35, Math.SQRT1_2];
    for (let i = 0; i < NS; i++) { let x, y, z; const band = i % 3 === 0;
      for (let k = 0; k < 8; k++) { const u = rs() * 2 - 1, th = rs() * 6.283, q = Math.sqrt(1 - u * u); x = Math.cos(th) * q; y = Math.abs(u) * .98 + .02; z = Math.sin(th) * q; if (!band || Math.abs(x * bandN[0] + y * bandN[1] + z * bandN[2]) < .09) break; }
      sp.push(x * 450, y * 450, z * 450); const t = rs(), b = Math.pow(rs(), 3); sc.push(t < .12 ? 1 : t < .2 ? .75 : .85, t < .12 ? .8 : t < .2 ? .85 : .9, t < .12 ? .6 : 1, .4 + b * 1.6); sph.push(rs() * 6.283); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('col', new THREE.Float32BufferAttribute(sc, 4)); sg.setAttribute('ph', new THREE.Float32BufferAttribute(sph, 1));
    SV.su = { uTime: { value: 0 }, uA: { value: 0 }, uPx: { value: 1 } };
    SV.stars = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: SV.su, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 col;attribute float ph;uniform float uTime,uPx;varying vec3 vC;varying float vT;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;
float tw=.65+.35*sin(uTime*(1.3+fract(ph*7.0)*2.5)+ph);vC=col.rgb;vT=tw*col.a;gl_PointSize=uPx*(1.2+col.a*${PCQ ? 1.9 : 1.5});}`,
      fragmentShader: `uniform float uA;varying vec3 vC;varying float vT;void main(){vec2 q=abs(gl_PointCoord-.5);float e=max(q.x,q.y);float x=min(q.x,q.y);float g=smoothstep(.5,.15,e)+smoothstep(.12,0.0,x)*.35;gl_FragColor=vec4(vC*vT*g*uA,1.0);}` }));
    SV.stars.frustumCulled = false; SV.stars.renderOrder = -9; scene.add(SV.stars);
    // aurora: curtains of mini-voxel points along wavy lines in the north, rippling and shimmering
    const NA = PCQ ? 16000 : MOBILE ? 2600 : 7000, ap = [], ra = mulberry32(31), G2 = PCQ ? 1.6 : MOBILE ? 3 : 2.2;
    for (let r = 0; r < 3; r++) { const z0 = -260 - r * 55, x0 = (ra() - .5) * 120, len = 420 + ra() * 160, hgt = 70 + ra() * 40, f1 = .008 + ra() * .006, f2 = .021 + ra() * .01, A = 30 + ra() * 30;
      const cols = Math.floor(len / G2), rows = Math.floor(hgt / G2); const take = NA / 3 / (cols * rows);
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { if (ra() > take) continue; const u = i * G2 - len / 2; ap.push(x0 + u, 135 + j * G2 + r * 12, z0 + Math.sin(u * f1 + r) * A + Math.sin(u * f2) * A * .35, j / rows, i * G2 / len, r); } }
    const ag = new THREE.BufferGeometry(); const P = [], U = []; for (let i = 0; i < ap.length; i += 6) { P.push(ap[i], ap[i + 1], ap[i + 2]); U.push(ap[i + 3], ap[i + 4], ap[i + 5]); }
    ag.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ag.setAttribute('uv3', new THREE.Float32BufferAttribute(U, 3));
    SV.au = { uTime: { value: 0 }, uA: { value: 0 }, uPx: { value: 1 } };
    SV.aurora = new THREE.Points(ag, new THREE.ShaderMaterial({ uniforms: SV.au, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 uv3;uniform float uTime,uPx;varying vec3 vC;void main(){vec3 p=position;float t=uTime;float h=uv3.x,u=uv3.y;
p.z+=sin(u*9.0+t*.35+uv3.z*2.0)*14.0+sin(u*23.0-t*.6)*4.0*h;p.x+=sin(h*3.0+t*.5+u*5.0)*3.0*h;
float wave=.5+.5*sin(u*40.0-t*1.4+uv3.z*3.0);float rays=.55+.45*sin(u*170.0+t*.8+sin(u*30.0+t)*2.0);float fall=smoothstep(0.0,.12,h)*pow(1.0-h,1.6);
vec3 g=vec3(.25,1.0,.55),pk=vec3(.85,.35,1.0),cy=vec3(.2,.75,1.0);vec3 c=mix(g,cy,smoothstep(.15,.5,h)*.5);c=mix(c,pk,smoothstep(.32,.8,h));
vC=c*fall*(.35+.65*wave)*rays;vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(uPx*${(G2 * 1.25).toFixed(2)}*${MOBILE ? 420 : 520}.0/max(1.0,-mv.z),1.0,24.0);}`,
      fragmentShader: `uniform float uA;varying vec3 vC;void main(){vec2 q=abs(gl_PointCoord-.5);if(max(q.x,q.y)>.5)discard;gl_FragColor=vec4(vC*uA*${PCQ ? 1.05 : 1.2},1.0);}` }));
    SV.aurora.frustumCulled = false; SV.aurora.renderOrder = -9; scene.add(SV.aurora);
    SV.ok = true;
  } catch (e) { SV.ok = false; }
  return SV.ok;
}
function skyVox(cp, day, dusk, hor, rainAmt, moonLit) {
  if (!SV.ok) return; const now = performance.now() / 1000, dt = Math.min(.1, now - (SV.last || now)); SV.last = now; SV.t = now;
  const wd = UNI.uWindDir.value, ws = 2.2 + UNI.uWind.value * 6; SV.drift.x += wd.x * ws * dt; SV.drift.y += wd.y * ws * dt;
  const px = renderer.getPixelRatio(); SV.cu.uPx.value = SV.su.uPx.value = SV.au.uPx.value = px;
  SV.cu.uCam.value.copy(cp); SV.cu.uTime.value = now; SV.su.uTime.value = now; SV.au.uTime.value = now;
  const night = 1 - day, lit = SV.cu.uLit.value, dk = SV.cu.uDark.value;
  lit.setRGB(1, 1, 1).lerp(hor, .25 + .35 * night).lerp(tmpC.setRGB(1, .62, .4), Math.min(1, dusk * 1.1)).multiplyScalar(.2 + .8 * Math.max(day, dusk * .9) + .12 * moonLit * night);
  dk.copy(lit).multiplyScalar(.58 + .12 * day).lerp(tmpC.setRGB(.55, .4, .6), dusk * .35);
  if (rainAmt > 0) { lit.lerp(tmpC.setRGB(.42, .45, .5), rainAmt * .7); dk.lerp(tmpC.setRGB(.24, .26, .3), rainAmt * .75); }
  SV.cu.uA.value = (.88 + rainAmt * .1) * (.5 + .5 * Math.max(day, rainAmt)); // thinner clouds on clear nights so the stars and aurora show
  SV.stars.position.copy(cp); SV.su.uA.value = Math.max(0, 1 - day * 2.2) * (1 - rainAmt);
  SV.aurora.position.copy(cp); const nightIdx = Math.floor((game.day || 0)), str = .75 + .35 * hash3(nightIdx, 3, 7, 41) + (SZN.cold > .5 ? .2 : 0);
  SV.au.uA.value = Math.max(0, 1 - day * 3) * (1 - rainAmt) * Math.min(1.3, str); SV.aurora.visible = SV.au.uA.value > .01;
}
// ===== Far land: a cheap, low-detail ring of blocky land past the loaded chunks, out to ~400 m (phone) or ~560 m,
// so the world meets the sky with no fog. Each 8 m (6 m on PC) cell is a flat-topped block at the land's height,
// coloured by biome (forest cells get a canopy bump, high peaks get snow, the sea sits at sea level). Built a few
// rows a frame around the player and rebuilt after moving 64 m; anything inside the loaded area is cut away.
const FARL = { mesh: null, cx: 1e9, cz: 1e9, job: null, w: null };
const FAR_COL = { plains: [94, 154, 58], forest: [52, 112, 40], beach: [220, 207, 150], desert: [217, 201, 138], tundra: [226, 234, 240], xmas: [236, 242, 248], taiga: [70, 112, 72], mountain: [128, 128, 122], jungle: [40, 118, 38], swamp: [74, 104, 52], volcanic: [58, 54, 52] };
function farTick(w, cp, day) {
  if (!w || w.layer || game.map || !w.column) { if (FARL.mesh) FARL.mesh.visible = false; return; }
  if (!FARL.mesh) {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true });
    m.onBeforeCompile = sh => { sh.uniforms.uEdge = UNI.uEdge; sh.uniforms.uFog = UNI.uFog; sh.uniforms.uCamP = { value: camera.position }; // three only feeds cameraPosition to some materials
      sh.vertexShader = 'attribute float aW;varying float vW;varying vec3 vFw;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvFw=(modelMatrix*vec4(transformed,1.0)).xyz;vW=aW;');
      sh.fragmentShader = 'uniform float uEdge;uniform vec3 uFog;uniform vec3 uCamP;varying float vW;varying vec3 vFw;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\nif(length(vFw.xz-uCamP.xz)<uEdge*.86)discard;').replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'if(vW>.5){vec3 vd=normalize(vFw-uCamP);float fr=.04+.96*pow(1.0-abs(vd.y),5.0);outgoingLight=mix(outgoingLight,uFog,fr*.75);}\ngl_FragColor = vec4( outgoingLight, diffuseColor.a );'); };
    FARL.mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); FARL.mesh.frustumCulled = false; FARL.mesh.visible = false; scene.add(FARL.mesh);
  }
  const b = .16 + .84 * day; FARL.mesh.material.color.setRGB(b, b, Math.min(1, b * 1.08));
  if (FARL.w !== w) { FARL.w = w; FARL.cx = 1e9; FARL.job = null; FARL.mesh.visible = false; }
  const gx = Math.round(cp.x / 64) * 64, gz = Math.round(cp.z / 64) * 64, S = PCQ ? 6 : 8, RAD = PCQ ? 560 : MOBILE ? 400 : 480;
  if (!FARL.job && (Math.abs(gx - FARL.cx) >= 64 || Math.abs(gz - FARL.cz) >= 64)) { const N = Math.ceil(RAD * 2 / S); FARL.job = { gx, gz, S, N, row: 0, H: new Int16Array(N * N), W: new Uint8Array(N * N), C: new Uint8Array(N * N * 3) }; }
  const j = FARL.job; if (!j) return;
  const t0 = performance.now(), x0 = j.gx - j.N * j.S / 2, z0 = j.gz - j.N * j.S / 2;
  while (j.row < j.N && performance.now() - t0 < (MOBILE ? 2.5 : 4)) {
    const k = j.row++;
    for (let i = 0; i < j.N; i++) {
      const x = x0 + i * j.S + j.S / 2, z = z0 + k * j.S + j.S / 2, col = w.column(x, z), o = i + k * j.N; let h = Math.floor(col.h), c = FAR_COL[col.bio] || FAR_COL.plains;
      const r = hash3(Math.floor(x / j.S), 5, Math.floor(z / j.S), 913);
      if (h < SEA) { h = SEA - 1; c = [40, 98, 160]; j.W[o] = 1; }
      else if ((col.bio === 'forest' || col.bio === 'jungle' || col.bio === 'taiga') && r < .55) { h += 3 + Math.floor(r * 6); c = col.bio === 'taiga' ? [40, 82, 52] : [44, 98, 34]; }
      else if (h > SEA + 32) c = [236, 240, 244];
      const v = .92 + r * .14; j.H[o] = h; j.C[o * 3] = Math.min(255, c[0] * v); j.C[o * 3 + 1] = Math.min(255, c[1] * v); j.C[o * 3 + 2] = Math.min(255, c[2] * v);
    }
  }
  if (j.row < j.N) return;
  // all rows sampled: build the blocky mesh (top of every cell, walls down to lower neighbours)
  // the mesh is built a few rows per frame too, so crossing into a new far-land square doesn't stall a frame
  const P = j.P || (j.P = []), C = j.C2 || (j.C2 = []), A = j.A || (j.A = []), I = j.I || (j.I = []), N = j.N, S2 = j.S, lim = MOBILE ? 2.5 : 4;
  const quad = (a, b2, c2, d, cr, cg, cb, wt) => { const n = P.length / 3; P.push(...a, ...b2, ...c2, ...d); for (let q = 0; q < 4; q++) { C.push(cr, cg, cb); A.push(wt ? 1 : 0); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (let k = j.mk || 0; k < N && performance.now() - t0 < lim; j.mk = ++k) for (let i = 0; i < N; i++) {
    const o = i + k * N, h = j.H[o] + 1, xa = x0 + i * S2, za = z0 + k * S2, xb = xa + S2, zb = za + S2, cr = j.C[o * 3] / 255, cg = j.C[o * 3 + 1] / 255, cb = j.C[o * 3 + 2] / 255;
    quad([xa, h, za], [xa, h, zb], [xb, h, zb], [xb, h, za], cr, cg, cb, j.W[o]);
    if (i + 1 < N) { const h2 = j.H[o + 1] + 1; if (h2 < h) quad([xb, h, za], [xb, h, zb], [xb, h2, zb], [xb, h2, za], cr * .78, cg * .78, cb * .78); else if (h2 > h) { const p = (o + 1) * 3, s = .72; quad([xb, h2, zb], [xb, h2, za], [xb, h, za], [xb, h, zb], j.C[p] / 255 * s, j.C[p + 1] / 255 * s, j.C[p + 2] / 255 * s); } }
    if (k + 1 < N) { const h2 = j.H[o + N] + 1; if (h2 < h) quad([xb, h, zb], [xa, h, zb], [xa, h2, zb], [xb, h2, zb], cr * .66, cg * .66, cb * .66); else if (h2 > h) { const p = (o + N) * 3, s = .84; quad([xa, h2, zb], [xb, h2, zb], [xb, h, zb], [xa, h, zb], j.C[p] / 255 * s, j.C[p + 1] / 255 * s, j.C[p + 2] / 255 * s); } }
  }
  if ((j.mk || 0) < N) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(A, 1)); g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1));
  FARL.mesh.geometry.dispose(); FARL.mesh.geometry = g; FARL.mesh.visible = true; FARL.cx = j.gx; FARL.cz = j.gz; FARL.job = null;
}
