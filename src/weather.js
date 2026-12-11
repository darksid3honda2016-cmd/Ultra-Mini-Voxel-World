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
  WX.ang += dt * .01 * Math.sin(performance.now() / 47000); WX.wind += ((.32 + rain * .78) - WX.wind) * Math.min(1, dt * .2);
  UNI.uWind.value = WX.wind * (.85 + .15 * Math.sin(performance.now() / 3100)); UNI.uWindDir.value.set(Math.cos(WX.ang), Math.sin(WX.ang));
  // ground soaks up rain over a minute or so and dries more slowly once it stops
  WX.wet = rain > .25 ? Math.min(rain, WX.wet + dt * .02) : Math.max(0, WX.wet - dt * .006);
  UNI.uWet.value = WX.wet; UNI.uRainNow.value = under > .5 ? 0 : rain;
  if (rain > .25 && under < .5) splashes(dt, w, cp, rain);
  if (rain > .7 && game.state === 'play') { WX.strikeT -= dt; if (WX.strikeT <= 0) { WX.strikeT = 7 + Math.random() * 22; strike(w, cp); } }
  if (WX.boltT > 0) { WX.boltT -= dt; WX.bolt.material.opacity = WX.boltT > 0 ? (Math.random() < .25 ? .35 : 1) : 0; WX.bolt.visible = WX.boltT > 0; }
  WX.flash = Math.max(0, WX.flash - dt * 3.2);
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
