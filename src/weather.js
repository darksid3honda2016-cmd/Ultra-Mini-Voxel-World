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
  WX.splashAcc += dt * rain * (MOBILE ? 38 : 70);
  const yaw = P.yaw;
  while (WX.splashAcc >= 1) {
    WX.splashAcc--;
    const a = yaw + Math.PI + (Math.random() - .5) * 2.4, r = 1.5 + Math.random() * 11, x = cp.x + Math.sin(a) * r, z = cp.z + Math.cos(a) * r;
    const bx = Math.floor(x), bz = Math.floor(z); if (!w.loaded(bx, bz)) continue;
    const t = w.topAt(bx, bz); let y = t + 1; while (y < WH - 1 && isLiquid(w.get(bx, y, bz))) y++;
    const water = y > t + 1, top = water ? y - 1 + (BLOCKS[w.get(bx, y - 1, bz)].lvl ? .7 : .88) : y; if (Math.abs(top - cp.y) > 14) continue;
    for (let k = 0; k < (water ? 3 : 2); k++) {
      const i = PT.i = (PT.i + 1) % PT.N, p = PT.p[i];
      Object.assign(p, { x: x + (Math.random() - .5) * .1, y: top + .03, z: z + (Math.random() - .5) * .1, vx: (Math.random() - .5) * 1.6, vy: 1.2 + Math.random() * 1.4, vz: (Math.random() - .5) * 1.6, life: .22 + Math.random() * .12, max: .3, sz: water ? .05 : .035, rx: 0 });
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
const SZK = [{ c: [1.02, 1.22, .72], a: .3, dl: .5, tl: .35 }, { c: [1, 1, 1], a: 0, dl: .58, tl: .15 }, { c: [1.95, .98, .34], a: .85, dl: .5, tl: .35 }, { c: [1, .93, .8], a: .6, dl: .42, tl: .62 }];
function seasonPhase() { return (((game.day - 1 + game.time) / SZN.len) % 4 + 4) % 4; }
function updateSeason(dt) {
  const ph = SZN.phase = seasonPhase(); SZN.idx = Math.floor(ph) % 4;
  const f = ph - .5, fl = Math.floor(f), A = SZK[(fl % 4 + 4) % 4], Bk = SZK[((fl + 1) % 4 + 4) % 4], t = f - fl, k = t * t * (3 - 2 * t);
  UNI.uSeaCol.value.setRGB(lerp(A.c[0], Bk.c[0], k), lerp(A.c[1], Bk.c[1], k), lerp(A.c[2], Bk.c[2], k)); UNI.uSeaAmt.value = lerp(A.a, Bk.a, k);
  SZN.daylight = lerp(A.dl, Bk.dl, k); SZN.tilt = lerp(A.tl, Bk.tl, k);
  // cold from late fall to early spring; snow builds while it is cold and melts as spring comes
  SZN.cold = ph >= 3 ? 1 : ph >= 2.75 ? (ph - 2.75) * 4 : ph < .15 && game.day > SZN.len ? 1 - ph / .15 : 0;
  const target = SZN.cold * (.72 + (game.rain > .3 ? .28 : 0));
  SZN.cover = SZN.snap ? target : SZN.cover + (target - SZN.cover) * Math.min(1, dt * .03); SZN.snap = false; UNI.uSnow.value = SZN.cover;
}
// Maps the clock (0 = 06:00 sunrise) to the sun's place, so summer days run long and winter days short.
function skyTime(t) { const D = SZN.daylight; return t < D ? .5 * t / D : .5 + .5 * (t - D) / (1 - D); }
function seasonsOff() { UNI.uSeaAmt.value = 0; UNI.uSnow.value = 0; SZN.cold = 0; SZN.daylight = .5; SZN.tilt = .35; SZN.snap = true; }
// Moves the world clock on by time spent away, capped at 8 in-game days.
function catchUp(sec) {
  if (!(sec > 0)) return; const days = Math.min(sec / game.dayLen, CATCHUP_DAYS); if (days < 1e-4) return;
  updateMachines(days * game.dayLen);
  const t = game.time + days, whole = Math.floor(t); game.time = t - whole; game.day += whole; SZN.snap = true;
  for (const [k2, v] of game.w.regrow) game.w.regrow.set(k2, v - days * game.dayLen);
  if (days * 24 >= 1) { const h = Math.round(days * 24); toast('While you were away, ' + (h >= 48 ? Math.round(days * 10) / 10 + ' days' : h + ' hours') + ' passed in your world'); }
}
