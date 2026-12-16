// ===== PC only: smooth streaming, living sky, sunbeams =====
// Streaming: the chunks you look at (and run toward) are built first, finished background chunks join the world a
// few at a time within a time budget, and brand-new chunk meshes are shown a few per frame so their upload to the
// graphics card never lands in one frame. Settings > Render distance picks how far the world loads.
// Sky: the mini-voxel clouds catch the sun (bright silver edges when you look toward it, warm at sunrise and sunset)
// and each puff has its own shade, so they read as soft, lumpy 3D clouds; they still drift with the wind and darken
// in storms. Sunbeams: low sun shines through leaves, trees and cloud gaps as soft shafts of light (Settings >
// Sunbeams: Off, Low, High). Leaves on trees ripple in the wind (engine.js sway) and waterfalls run down (engine.js).
const PCW = { dx: 0, dz: 0, ring: null, q: [], tris: 0, px: 0, pz: 0, cl: 0 };
const _pcwV = new THREE.Vector3();
// --- streaming order: ahead of the camera (and where you're moving) first, behind you later ---
function pcwRingFace() {
  if (!camera || !RING.length) return;
  const d = camera.getWorldDirection(_pcwV); let fx = d.x, fz = d.z, l = Math.hypot(fx, fz); if (l < .15) return; fx /= l; fz /= l;
  const sp = Math.hypot(P.vel.x, P.vel.z); if (game.state === 'play' && sp > 2) { fx += P.vel.x / sp * .7; fz += P.vel.z / sp * .7; l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; }
  if (PCW.ring === RING && fx * PCW.dx + fz * PCW.dz > .97) return;
  PCW.ring = RING; PCW.dx = fx; PCW.dz = fz;
  for (const e of RING) { const r = Math.max(Math.abs(e[0]), Math.abs(e[1])), L = Math.sqrt(e[2]), c = L ? (e[0] * fx + e[1] * fz) / L : 1; e[3] = r <= 1 ? e[2] - 1e4 : e[2] * (1.7 - .7 * c); }
  RING.sort((a, b) => a[3] - b[3]);
}
// --- new chunk meshes go on screen within a triangle budget per frame (the first one always does) ---
const PCW_TRIS = MOBILE ? 30000 : 90000;
function pcwReveal() {
  PCW.tris = 0;
  while (PCW.q.length) { const [key, m] = PCW.q[0]; if (meshes.get(key) !== m) { PCW.q.shift(); continue; }
    if (PCW.tris && PCW.tris + m.tris > PCW_TRIS) break; PCW.q.shift(); PCW.tris += m.tris || 1; for (const o of [m.o, m.c, m.w, m.g]) if (o) o.visible = true; }
}
// --- sunbeams: screen-space light shafts from the sun, added into the bloom so they glow softly ---
const GR = { rt: null, m: null, add: null, sp: new THREE.Vector3() };
function grPass(src, dst) {
  const q = settings.sunQ ?? 2; if (!q || !camera || !game.w || game.w.layer || P.headWater) return;
  const sd = UNI.uSunDir.value, cd = camera.getWorldDirection(_pcwV), face = sd.dot(cd);
  let k = sstep(-.06, .05, sd.y) * (.25 + .75 * (1 - sstep(.16, .5, sd.y))) * sstep(.05, .45, face) * (1 - clamp(game.rain || 0, 0, 1) * .85);
  if (k < .01) return;
  GR.sp.copy(sd).multiplyScalar(400).add(camera.position).project(camera);
  k *= 1 - sstep(0, .7, Math.max(Math.abs(GR.sp.x) - 1, Math.abs(GR.sp.y) - 1, 0)); if (k < .01) return;
  const w = Math.max(1, src.width >> 2), h = Math.max(1, src.height >> 2);
  if (!GR.rt || GR.rt.width !== w || GR.rt.height !== h) { if (GR.rt) GR.rt.dispose(); GR.rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false }); }
  if (!GR.m) {
    const VQ = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
    GR.m = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, uS: { value: new THREE.Vector2() }, uK: { value: 0 }, uN: { value: 48 }, uA: { value: 1 }, uC: { value: new THREE.Color() } }, vertexShader: VQ, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D t;uniform vec2 uS;uniform float uK,uN,uA;uniform vec3 uC;varying vec2 vU;
void main(){vec2 d=uS-vU;float dl=length(d*vec2(uA,1.0));vec2 st=d*(.9/uN);vec2 p=vU+st*fract(sin(dot(vU,vec2(12.9898,78.233)))*43758.5453);float a=0.0,wt=1.0;
for(int i=0;i<64;i++){if(float(i)>=uN)break;vec3 c=texture2D(t,p).rgb;a+=smoothstep(.6,.97,dot(c,vec3(.2126,.7152,.0722)))*wt;wt*=.962;p+=st;}
gl_FragColor=vec4(uC*(a/(uN*.45))*exp(-dl*2.4)*uK,1.0);}` });
    GR.add = new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: VQ, fragmentShader: 'uniform sampler2D t;varying vec2 vU;void main(){gl_FragColor=vec4(texture2D(t,vU).rgb,1.0);}', depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending });
  }
  const u = GR.m.uniforms; u.uS.value.set(GR.sp.x * .5 + .5, GR.sp.y * .5 + .5); u.uN.value = q > 1 ? 48 : 24; u.uA.value = src.width / src.height; u.uK.value = k * 1.8; u.uC.value.copy(UNI.uSunCol.value).lerp(tmpC.setRGB(1, .8, .55), .3);
  bloomPass(GR.m, src, GR.rt);
  const ac = renderer.autoClear; renderer.autoClear = false; bloomPass(GR.add, GR.rt, dst); renderer.autoClear = ac;
}
// --- clouds: sunlit silver edges and per-puff shading on the voxel cloud layer ---
function pcwClouds() {
  const m = SV.clouds && SV.clouds.material; if (!m) return; SV.cu.uSun = UNI.uSunDir;
  const vs = m.vertexShader.replace('uniform float uTime,uPx;varying float vS,vF;', 'uniform float uTime,uPx;uniform vec3 uSun;varying float vS,vF,vG,vN;')
    .replace('vS=sh;', 'vS=sh;vG=pow(max(dot(normalize(p-cameraPosition),uSun),0.0),5.0)*smoothstep(-.12,.08,uSun.y);vN=fract(sin(ph*91.7)*437.58);');
  const fs = m.fragmentShader.replace('varying float vS,vF;', 'varying float vS,vF,vG,vN;').replace('gl_FragColor=vec4(c,', 'c*=.9+.16*vN;c+=uLit*vG*(.85-vS*.45)*(1.0-b*.3);gl_FragColor=vec4(c,');
  if (vs === m.vertexShader || fs === m.fragmentShader) return; // the cloud shader changed; leave it as it is
  m.vertexShader = vs; m.fragmentShader = fs; m.needsUpdate = true;
}
{ // both editions; phones get lighter budgets and defaults
  BETA_SET.push(['sunQ', 'Sunbeams', '<select><option value="0">Off</option><option value="1">Low</option><option value="2">High</option></select>']);
  { const bsu = betaSettingsUI; betaSettingsUI = function (...a) { if (settings.sunQ == null) settings.sunQ = PCQ ? 2 : 1;
    for (const id of ['wDist', 'sDist']) { const l = document.querySelector(`label[for="${id}"]`); if (l) l.textContent = 'Render distance'; } return bsu(...a); }; }
  // leaf tiles that ripple in the wind (every face of leaf blocks and the darker leaf layer inside them)
  { const s = new Set(); for (const b of BLOCKS) if (b.leafy && b.faces) for (const f of b.faces) s.add(f);
    for (const k of ['dense_leaves', 'pine_foliage', 'autumn_orange', 'snowy_foliage']) { try { s.add(tile(k)); } catch (e) { } }
    const a = [...s].filter(t => t >= 0).slice(0, 12); for (let i = 0; i < a.length; i++) UNI.uLeafT.value[i] = a[i]; }
  const _st = stream; stream = function (px, pz, budget) { PCW.px = px; PCW.pz = pz; pcwRingFace(); pcwReveal(); return _st(px, pz, budget); };
  const _mp = meshPut; meshPut = function (c, lod, r) {
    const key = ck(c.cx, c.cz), had = meshes.has(key); _mp(c, lod, r); const m = meshes.get(key); if (had || !m) return;
    const ring = Math.max(Math.abs(c.cx - Math.floor(PCW.px / CS)), Math.abs(c.cz - Math.floor(PCW.pz / CS)));
    if (ring <= 1 || !PCW.tris || PCW.tris + m.tris <= PCW_TRIS) { PCW.tris += m.tris || 1; return; }
    for (const o of [m.o, m.c, m.w, m.g]) if (o) o.visible = false; PCW.q.push([key, m]);
  };
  // finished background chunks join the world nearest first, about 3 ms a frame
  const _gc = genCollect; genCollect = function (w, pcx, pcz, R) {
    const all = GW.done; if (!all.length) return 0; const dd = m => Math.max(Math.abs(m.cx - pcx), Math.abs(m.cz - pcz));
    if (all.length > 1) all.sort((a, b) => dd(a) - dd(b));
    const t0 = performance.now(); let n = 0;
    try { while (all.length) { GW.done = [all.shift()]; n += _gc(w, pcx, pcz, R); if (performance.now() - t0 > (MOBILE ? 2 : 3)) break; } } finally { GW.done = all; }
    return n;
  };
  const _sv = skyVox; skyVox = function (...a) { if (SV.ok && !PCW.cl) { PCW.cl = 1; pcwClouds(); } return _sv(...a); };
}
