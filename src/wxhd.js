// ===== PC only: realistic weather =====
// Wind now comes in gusts that bend the grass and whistle past; distant curtains of rain hang between the hills;
// snow falls as soft flakes that swirl and settle on the ground below them; mist rolls in on some mornings, after rain
// and in heavy storms; lightning flickers two or three times, lights up the clouds from inside and glows through the
// rain, with a whip crack up close and thunder that rolls on for seconds; rain is layered sound (fine hiss, body,
// a heavy low roar, patter on the roof when you're under cover, drips once it eases off). Settings > Weather effects
// sets how much of it runs (Low, Medium, High, Ultra).
const WXH = { g: 0, gT: 6, gEnv: 0, gHold: 0, gPeak: 0, gApplied: 0, fog: 0, mistOn: false, day: -1, rf: [], sheets: [], snow: null, au: null, halo: null, dripT: 0, patT: 0, last: 0 };
const WXQ = [{ snow: 900, sheets: 0 }, { snow: 1800, sheets: 1 }, { snow: 3200, sheets: 2 }, { snow: 5200, sheets: 2 }];
const wxQ = () => clamp(Math.round(settings.wxQ ?? 2), 0, 3);
{ // both editions; phones get lighter budgets and defaults
  BETA_SET.push(['wxQ', 'Weather effects', '<select><option value="0">Low</option><option value="1">Medium</option><option value="2">High</option>' + (PCQ ? '<option value="3">Ultra (strong PC)</option>' : '') + '</select>']);
  const bsu = betaSettingsUI; betaSettingsUI = function (...a) { if (settings.wxQ == null) settings.wxQ = PCQ ? 2 : 1; return bsu(...a); };

  // ----- glow texture for flakes, the bolt's halo -----
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

  // ----- distant rain curtains: open cylinders around you with falling streak bands, slanted by the wind -----
  function wxSheets() {
    for (const [r, h, s] of [[64, 70, 220], [150, 120, 380]]) {
      const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: 0 }, uS: { value: s }, uW: { value: 0 }, uC: { value: new THREE.Color() } }, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
        fragmentShader: `uniform float uT,uA,uS,uW;uniform vec3 uC;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){float x=vUv.x+vUv.y*uW;float col=floor(x*uS);float sp=.7+h(vec2(col,1.))*.6;float y=vUv.y*9.+uT*sp*4.+h(vec2(col,7.))*20.;
float s=smoothstep(.6,1.,fract(y))*step(.35,h(vec2(col,floor(y))));float band=.55+.45*sin(x*37.7+uT*.25)*sin(x*12.6-uT*.17);
float a=uA*(.35+.65*s)*band*smoothstep(0.,.2,vUv.y)*smoothstep(1.,.55,vUv.y);gl_FragColor=vec4(uC,a);}` });
      const ms = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true), m); ms.frustumCulled = false; ms.visible = false; ms.renderOrder = 2; ms.userData.h = h; scene.add(ms); WXH.sheets.push(ms);
    }
  }
  function wxSheetTick(dt, pos, under) {
    if (!WXH.sheets.length) wxSheets(); const n = WXQ[wxQ()].sheets, cold = SZN.cold > .5, a = (cold ? .55 : .42) * clamp((game.rain - .3) / .5, 0, 1) * (1 - under);
    WXH.sheets.forEach((ms, i) => {
      ms.visible = i < n && a > .01; if (!ms.visible) return; const u = ms.material.uniforms;
      u.uT.value += dt * (cold ? .12 : 1); u.uA.value = a * (i ? 1 : .7); u.uW.value = (cold ? .4 : .12) * (WX.wind + WXH.g); u.uC.value.copy(UNI.uFog.value).lerp(tmpC.setRGB(.75, .78, .82), .35).multiplyScalar(.55 + .45 * (game.dayF ?? 1) + WX.flash * .8);
      ms.position.set(pos.x, Math.max(SEA, pos.y - 12) + ms.userData.h * .45, pos.z); ms.rotation.y = WX.ang;
    });
  }

  // ----- snow: soft round flakes that drift, swirl and stop at the ground below them -----
  function wxSnowInit() {
    const N = WXQ[3].snow, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), sz = new Float32Array(N);
    for (let i = 0; i < N; i++) sz[i] = .6 + Math.random() * .9;
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({ uniforms: { uMap: { value: glowTex }, uL: { value: 1 }, uPx: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute float s;uniform float uPx;varying float vF;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(s*uPx*90.0/-mv.z,2.0,28.0);vF=1.0-smoothstep(18.0,30.0,-mv.z);gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform sampler2D uMap;uniform float uL;varying float vF;void main(){float a=texture2D(uMap,gl_PointCoord).a;gl_FragColor=vec4(vec3(uL),a*vF*.9);if(gl_FragColor.a<.02)discard;}' });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.visible = false; scene.add(pts);
    WXH.snow = { pts, p, N, gy: new Float32Array(N).fill(-1e4), v: new Float32Array(N).map(() => .7 + Math.random() * .8), ph: new Float32Array(N).map(() => Math.random() * 6.28), init: false };
  }
  function wxGround(x, z) { const w = game.w, X = Math.floor(x), Z = Math.floor(z); return w && w.loaded(X, Z) ? w.topAt(X, Z) + 1 : -1e4; }
  function wxSnowTick(dt, amt, pos) {
    if (!WXH.snow) wxSnowInit(); const S = WXH.snow, on = amt > .03; S.pts.visible = on; if (!on) { S.init = false; return; }
    const n = Math.floor(WXQ[wxQ()].snow * clamp(amt, 0, 1)), p = S.p, B = 25, H = 16, bliz = typeof WEV !== 'undefined' && WEV.kind === 'blizzard', wind = (WX.wind + WXH.g) * (bliz ? 7 : 2.2), wx = Math.cos(WX.ang) * wind, wz = Math.sin(WX.ang) * wind, t = performance.now() / 1000;
    for (let i = 0; i < S.N; i++) {
      const o = i * 3; if (i >= n) { p[o + 1] = -1e4; continue; }
      if (!S.init || p[o + 1] < -1e3) { p[o] = pos.x + (Math.random() * 2 - 1) * B; p[o + 2] = pos.z + (Math.random() * 2 - 1) * B; p[o + 1] = pos.y + (S.init ? H : (Math.random() * 2 - 1) * H); S.gy[i] = wxGround(p[o], p[o + 2]); }
      const sw = Math.sin(t * 1.3 + S.ph[i]) * .5;
      p[o] += (wx + sw) * dt; p[o + 2] += (wz + Math.cos(t * 1.1 + S.ph[i] * 1.7) * .5) * dt; p[o + 1] -= S.v[i] * (bliz ? 1.6 : 1) * dt;
      let wr = false; if (p[o] - pos.x > B) { p[o] -= 2 * B; wr = true; } else if (pos.x - p[o] > B) { p[o] += 2 * B; wr = true; } if (p[o + 2] - pos.z > B) { p[o + 2] -= 2 * B; wr = true; } else if (pos.z - p[o + 2] > B) { p[o + 2] += 2 * B; wr = true; }
      if (wr) S.gy[i] = wxGround(p[o], p[o + 2]);
      if (p[o + 1] < S.gy[i] || pos.y - p[o + 1] > H) { p[o] = pos.x + (Math.random() * 2 - 1) * B; p[o + 2] = pos.z + (Math.random() * 2 - 1) * B; p[o + 1] = pos.y + H * (.6 + Math.random() * .4); S.gy[i] = wxGround(p[o], p[o + 2]); }
      if (p[o + 1] > pos.y + H) p[o + 1] -= H * 2;
    }
    S.init = true; S.pts.geometry.attributes.position.needsUpdate = true;
    S.pts.material.uniforms.uL.value = clamp(.25 + .8 * (game.dayF ?? 1) + WX.flash, .2, 1.2); S.pts.material.uniforms.uPx.value = renderer.domElement.height / 1000;
  }
  const urPrev = updateRain;
  updateRain = function (dt, amt, pos) {
    if (SZN.cold > .5) { urPrev(dt, 0, pos); try { wxSnowTick(dt, amt, pos); } catch (e) { } return; }
    if (WXH.snow) WXH.snow.pts.visible = false; urPrev(dt, amt, pos);
  };

  // ----- gusts: a swell of wind every few seconds that bends the grass harder -----
  function wxGust(dt) {
    WXH.gT -= dt; const storm = game.rain;
    if (WXH.gT <= 0) { WXH.gT = (storm > .6 ? 3 : 6) + Math.random() * (storm > .6 ? 6 : 12); WXH.gPeak = (.15 + Math.random() * .35) * (.5 + storm * 1.3); WXH.gHold = .8 + Math.random() * 2; WXH.gEnv = 1; }
    if (WXH.gEnv === 1) { WXH.g += (WXH.gPeak - WXH.g) * Math.min(1, dt * 1.6); WXH.gHold -= dt; if (WXH.gHold <= 0) WXH.gEnv = 0; }
    else WXH.g += (0 - WXH.g) * Math.min(1, dt * .5);
  }

  // ----- lightning: flickers, cloud glow, halo, impact sparks, and thunder that cracks and rolls by distance -----
  function wxThunder(dist, sheet) {
    if (!(AU.ctx && hdBus())) return; const d = dist / 343, v = sheet ? .16 : clamp(1.1 - dist / 320, .3, .95) * .85, near = clamp(1 - dist / 240, 0, 1);
    if (near > .35) { hN(d, .14, 4200, .55 * near, 'highpass', .7); hN(d + .008, .32, 1300, .5 * near, 'bandpass', .7, 160); hN(d + .04, .5, 300, .5 * near, 'lowpass', .8, 60); }
    const k = sheet ? 3 : 5 + (wxQ() >> 1); let t = d + .06 + (near > .35 ? .12 : 0);
    for (let i = 0; i < k; i++) { const f = 70 + Math.random() * 140; hN(t, 1.4 + Math.random() * 2.2, f, v * (1 - i / (k + 1)) * (i ? .8 : 1), 'lowpass', .7, f * .4); t += .35 + Math.random() * .8; }
    hT(d + .1, 3 + Math.random() * 2, 44, v * .38, 'sine', 26); hN(d + .2, 4.5, 150, v * .25, 'lowpass', .5, 40);
  }
  const _wxBB = buildBolt; buildBolt = function (x, gy, z, top) { WXH.bolt = [x, gy, z, top]; return _wxBB(x, gy, z, top); };
  strike = function (w, cp) {
    const sheet = Math.random() < .35, a = Math.random() * Math.PI * 2, dist = sheet ? 500 + Math.random() * 400 : 60 + Math.random() * 240;
    const x = cp.x + Math.cos(a) * dist, z = cp.z + Math.sin(a) * dist, gy = w.loaded(Math.floor(x), Math.floor(z)) ? w.topAt(Math.floor(x), Math.floor(z)) + 1 : SEA;
    WX.flash = sheet ? .55 : 1; WX.boltT = 0; WXH.bolt = null;
    if (!sheet) { buildBolt(x, gy, z, gy + 140 + Math.random() * 40); WX.bolt.visible = true; WX.boltT = .32; }
    WXH.rf = [.07 + Math.random() * .08]; if (Math.random() < .6) WXH.rf.push(WXH.rf[0] + .1 + Math.random() * .15);
    if (!sheet && dist < 150 && w.loaded(Math.floor(x), Math.floor(z))) { burst(x, gy + .2, z, [210, 225, 255], 26, 7, .08, .5); burst(x, gy + .4, z, [90, 88, 84], 14, 2, .3, 1.6); }
    try { wxThunder(dist, sheet); } catch (e) { }
  };
  function wxHalo() {
    if (!WXH.halo) { WXH.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xc8d8ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); WXH.halo.visible = false; scene.add(WXH.halo); }
    const h = WXH.halo, b = WXH.bolt; h.visible = !!(b && WX.boltT > 0); if (!h.visible) return;
    h.position.set(b[0], (b[1] + b[3]) * .5, b[2]); h.scale.set(90, 200, 1); h.material.opacity = (WX.bolt.material.opacity || 0) * .35;
  }
  const afPrev = applyFlash;
  applyFlash = function (under) {
    afPrev(under);
    try { if (WX.flash > .01 && SV.cu) SV.cu.uLit.value.lerp(tmpC.setRGB(1.6, 1.7, 2), WX.flash * .75 * (1 - under * .8)); wxHalo(); } catch (e) { }
  };

  // ----- weather tick: gusts on the grass, re-flashes, curtains -----
  const uwPrev = updateWeather;
  updateWeather = function (dt, w, cp, under) {
    WX.wind -= WXH.gApplied; uwPrev(dt, w, cp, under);
    try {
      wxGust(dt); WXH.gApplied = WXH.g; WX.wind += WXH.g; UNI.uWind.value += WXH.g * 1.2;
      for (let i = WXH.rf.length - 1; i >= 0; i--) { WXH.rf[i] -= dt; if (WXH.rf[i] <= 0) { WXH.rf.splice(i, 1); WX.flash = Math.max(WX.flash, .55 + Math.random() * .4); if (WX.bolt && WXH.bolt) { WX.bolt.visible = true; WX.boltT = Math.max(WX.boltT, .12); } } }
      if (game.state === 'play') wxSheetTick(dt, cp, under);
    } catch (e) { }
  };

  // ----- mist and storm fog -----
  const usPrev = updateSky;
  updateSky = function (t, rainAmt, under, inWater, R) {
    const s = usPrev(t, rainAmt, under, inWater, R);
    try {
      const now = performance.now(), dt = Math.min(.1, (now - (WXH.last || now)) / 1000); WXH.last = now;
      if (game.day !== WXH.day) { WXH.day = game.day; WXH.mistOn = Math.random() < (WX.wet > .15 ? .7 : .3); }
      const gt = game.time, D = SZN.daylight || .6, dawn = gt > .9 ? (gt - .9) / .1 : clamp(1 - gt / (D * .4), 0, 1), cold = SZN.cold > .5, bliz = typeof WEV !== 'undefined' && WEV.kind === 'blizzard';
      let f = WXH.mistOn ? dawn * .75 : 0;
      f = Math.max(f, cold ? rainAmt * .7 : clamp((rainAmt - .45) * 1.1, 0, .65), WX.wet > .25 && rainAmt < .2 ? WX.wet * .35 : 0, bliz ? 1 : 0);
      WXH.fog += (f - WXH.fog) * Math.min(1, dt * .25);
      if (!inWater && WXH.fog > .02 && game.state === 'play') {
        const k = WXH.fog * (1 - under * .85), far = 700 / (1 + k * 13), near = far * .08;
        UNI.uFogFar.value = Math.min(UNI.uFogFar.value, far); UNI.uFogNear.value = Math.min(UNI.uFogNear.value, near);
        if (dawn > 0 && WXH.mistOn) UNI.uFog.value.lerp(tmpC.setRGB(.82, .84, .86).multiplyScalar(.4 + .6 * s.day), dawn * .4);
      }
    } catch (e) { }
    return s;
  };

  // ----- weather sound: rain layers, roof patter, drips, gust whistle, snowstorm wind -----
  function wxAudio() {
    const ctx = AU.ctx; if (!ctx || !AU.noise || !hdBus()) return null;
    const loop = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true; s.playbackRate.value = .9 + Math.random() * .2; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(AU.master); s.start(0, Math.random() * 1.5); return { g, fl }; };
    return { hiss: loop('highpass', 4800, .5), body: loop('bandpass', 1300, .55), low: loop('lowpass', 320, .7), roof: loop('bandpass', 2300, 1.3), gust: loop('bandpass', 520, 4.5), gustLo: loop('lowpass', 220, .8), snow: loop('lowpass', 520, .9) };
  }
  const ambPrev = ambience;
  ambience = function (dt, s) {
    ambPrev(dt, s);
    try {
      if (!WXH.au) WXH.au = wxAudio(); const A = WXH.au; if (!A) return; const t = AU.ctx.currentTime, set = (n, v, tc = .6) => n.g.gain.setTargetAtTime(v, t, tc);
      const cold = SZN.cold > .5, r = cold ? 0 : s.rain, out = s.under ? 0 : 1, lo = wxQ() === 0;
      AU.rain.g.gain.setTargetAtTime(0, t, .3);
      set(A.hiss, .045 * r * out * (lo ? .7 : 1)); set(A.body, .075 * r * (out || .25)); set(A.low, .14 * clamp((r - .5) * 2, 0, 1) * out);
      set(A.roof, s.under && r > .05 && s.inWater === false && s.y > SEA - 4 ? .08 * r : 0); A.body.fl.frequency.setTargetAtTime(s.under ? 600 : 1300, t, .4);
      const g = WXH.g * (1 + game.rain), bliz = typeof WEV !== 'undefined' && WEV.kind === 'blizzard';
      set(A.gust, .05 * g * out, .3); A.gust.fl.frequency.setTargetAtTime(380 + g * 650 + Math.sin(t * 1.7) * 60, t, .4); set(A.gustLo, .09 * g * out, .4);
      set(A.snow, cold ? (bliz ? .12 : .045 * s.rain) * (out || .3) : 0, 1);
      // patter on the roof and drips once it eases off
      if (!lo && s.under && r > .1 && (WXH.patT -= dt) <= 0) { WXH.patT = .25 + Math.random() * .4; hGr(0, 4 + (r * 6 | 0), .35, 3000, .8, .03 * r); }
      const dripOn = !cold && ((s.under && r > .2) || (out && WX.wet > .2 && r < .1));
      if (dripOn && (WXH.dripT -= dt) <= 0) { WXH.dripT = .35 + Math.random() * 1.6; const f = 1800 + Math.random() * 2200; hT(0, .08, f, .02 + Math.random() * .015, 'sine', f * .6); if (Math.random() < .4) hT(.09, .05, f * 1.4, .008, 'sine', f); }
    } catch (e) { }
  };
}
