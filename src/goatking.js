// ===== The crypts of the Hollowhorn =====
// About half of the crypts are the lair of the Hollowhorn, a boss of my own design for this world: a two-legged forest giant of
// dark blocky wood with an ivory skull face, great antlers, orange eyes, bone shoulder plates and a molten-orange core in its ribs.
// The lair has a built entrance with two stone wolves (its hunting hounds) on pedestals, and a throne hall with a green rune
// circle and green fire on its braziers. Its moves: it smashes the floor so a line of roots bursts up toward you; it flings
// glowing ember pods that burst; below half health it roars and sends a ring of roots out along the floor to jump.
// Killing it puts out the hidden flame (the crypt's saved record), unseals its chest and drops its antler crown.
// (The old G.O.A.T. crown stays defined so that a crown already in a saved inventory still loads.)
{ const { key, name, id, ...helm } = ITEMS[I.iron_head]; defI('goat_crown', 'Crown of the G.O.A.T.', Object.assign(helm, { armor: (helm.armor || 2) + 1, adur: (helm.adur || 200) * 2, weight: 1 })); }
CB_ICON.goat_crown = p => { p('#d8a830', [3, 7, 10, 5]); p('#f0c848', [3, 4, 2, 3], [7, 3, 2, 4], [11, 4, 2, 3]); p('#5cff6a', [7, 8, 2, 2], [4, 9, 1, 1], [11, 9, 1, 1]); p('#8a6418', [3, 11, 10, 1]); };
const GK = { fx: null, n: 420, i: 0, life: null, vel: null, col0: null, size: null, circles: new Map(), orbs: [], rings: [], told: {} };
const _gkV = new THREE.Vector3(), _gkM = new THREE.Matrix4(), _gkQ = new THREE.Quaternion(), _gkS = new THREE.Vector3(), _gkC = new THREE.Color(), _gkP = new THREE.Vector3();
const GK_HOT = new THREE.Color(.75, 1, .55), GK_COOL = new THREE.Color(.02, .32, .08);
const GK_PAL = [[GK_COOL, GK_HOT], [new THREE.Color(.3, .06, 0), new THREE.Color(1, .82, .4)], [new THREE.Color(.12, .2, .03), new THREE.Color(.85, 1, .45)], [new THREE.Color(.4, .08, 0), new THREE.Color(1, .72, .3)], [new THREE.Color(.2, .03, .4), new THREE.Color(.92, .75, 1)]]; // green fire, amber ember, moss spore
// ----- glowing particles: soft round sparks drawn as camera-facing points (embers, green flame, spores), and a second
// pool of soft dust and spore clouds drawn with normal blending; both share one small shader
function gkPts(n, add) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(n * 3), C = new Float32Array(n * 3), A = new Float32Array(n), S = new Float32Array(n), Q = new Float32Array(n);
  for (let i = 0; i < n; i++) Q[i] = Math.random() * 40;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 3)); g.setAttribute('aA', new THREE.BufferAttribute(A, 1)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.setAttribute('aQ', new THREE.BufferAttribute(Q, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uS: { value: 500 } }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: 'attribute vec3 aCol;attribute float aA,aS,aQ;uniform float uS;varying vec3 vC;varying float vA,vQ;void main(){vC=aCol;vA=aA;vQ=aQ;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aA>0.?min(256.,aS*uS/max(.2,-mv.z)):0.;gl_Position=projectionMatrix*mv;}',
    fragmentShader: add
      ? 'varying vec3 vC;varying float vA,vQ;void main(){vec2 c=gl_PointCoord-.5;float r=length(c)*2.;if(r>1.)discard;float a=pow(1.-r,1.7),k=exp(-r*r*12.);gl_FragColor=vec4((vC*a+vec3(1.,.94,.78)*k*.75*min(1.,vA*1.4))*vA,1.);}'
      : 'varying vec3 vC;varying float vA,vQ;void main(){vec2 c=gl_PointCoord-.5;float r=length(c)*2.;if(r>1.)discard;float n=.7+.3*sin(c.x*17.+vQ)*sin(c.y*13.-vQ*1.3);gl_FragColor=vec4(vC*(.8+.4*(.5-c.y)),(1.-smoothstep(.1,1.,r))*n*vA);}'
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = add ? 6 : 5; scene.add(pts);
  return { pts, g, mat, n, i: 0, add, P, C, A, S, live: 0, life: new Float32Array(n), max: new Float32Array(n), vel: new Float32Array(n * 3), size: new Float32Array(n), grow: new Float32Array(n), pal: new Uint8Array(n), drag: new Float32Array(n), grav: new Float32Array(n) };
}
function gkFx() { return GK.fx || (GK.fx = gkPts(typeof MOBILE !== 'undefined' && MOBILE ? 520 : 760, true)); }
function gkDustFx() { return GK.dust || (GK.dust = gkPts(typeof MOBILE !== 'undefined' && MOBILE ? 220 : 340, false)); }
function gkPut(o, x, y, z, vx, vy, vz, size, life, drag, grav) {
  const i = o.i = (o.i + 1) % o.n, i3 = i * 3;
  o.P[i3] = x; o.P[i3 + 1] = y; o.P[i3 + 2] = z; o.vel[i3] = vx; o.vel[i3 + 1] = vy; o.vel[i3 + 2] = vz;
  o.size[i] = size; o.life[i] = o.max[i] = life; o.drag[i] = drag; o.grav[i] = grav; o.A[i] = .001; o.live++; return i;
}
// a glowing spark; pal 0 green flame, 1 amber ember, 2 moss spore, 3 molten core, 4 violet star crystal
function gkFlame(x, y, z, vx, vy, vz, size, life, pal = 0) { const o = gkFx(), i = gkPut(o, x, y, z, vx, vy, vz, size * 2.4, life, .4, .8); o.pal[i] = pal; }
// a soft puff of dust or spores that swells and fades
function gkDust(x, y, z, vx, vy, vz, size, life, r, g, b, grow = 1.5, grav = -.4, drag = 2.2) { const o = gkDustFx(), i = gkPut(o, x, y, z, vx, vy, vz, size, life, drag, grav); o.grow[i] = grow; o.C[i * 3] = r; o.C[i * 3 + 1] = g; o.C[i * 3 + 2] = b; }
function gkPtsTick(o, dt) {
  if (!o || !o.live) return; let live = 0; const L = o.add ? 1 : HH.L;
  for (let i = 0; i < o.n; i++) {
    if (o.life[i] <= 0) continue; o.life[i] -= dt; if (o.life[i] <= 0) { o.A[i] = 0; continue; } live++;
    const k = o.life[i] / o.max[i], u = 1 - k, i3 = i * 3, dr = Math.max(0, 1 - o.drag[i] * dt);
    o.vel[i3] *= dr; o.vel[i3 + 2] *= dr; o.vel[i3 + 1] = o.vel[i3 + 1] * dr + o.grav[i] * dt;
    o.P[i3] += o.vel[i3] * dt; o.P[i3 + 1] += o.vel[i3 + 1] * dt; o.P[i3 + 2] += o.vel[i3 + 2] * dt;
    if (o.add) { const p = GK_PAL[o.pal[i]]; _gkC.copy(p[0]).lerp(p[1], k * k); o.C[i3] = _gkC.r; o.C[i3 + 1] = _gkC.g; o.C[i3 + 2] = _gkC.b; o.A[i] = Math.min(1, k * 1.6); o.S[i] = o.size[i] * (.4 + .6 * k); }
    else { o.A[i] = .7 * Math.min(1, u * 7) * k * (.35 + .65 * L); o.S[i] = o.size[i] * (1 + o.grow[i] * u); }
  }
  o.live = live; const a = o.g.attributes; a.position.needsUpdate = a.aCol.needsUpdate = a.aA.needsUpdate = a.aS.needsUpdate = true;
  if (typeof renderer !== 'undefined' && renderer && renderer.domElement && camera && camera.fov) o.mat.uniforms.uS.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
}
function gkFxTick(dt) { gkPtsTick(GK.fx, dt); gkPtsTick(GK.dust, dt); hhDebrisTick(dt); hhMotesTick(dt); hhDecals(dt); hhShocks(dt); }
// ----- the rune circle on the throne hall floor, drawn once and turned slowly
function gkRuneTex() {
  if (GK.tex) return GK.tex; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), C = 256;
  x.strokeStyle = '#7dff7a'; x.fillStyle = '#7dff7a'; x.lineCap = 'round'; x.shadowColor = '#3cff50'; x.shadowBlur = 10;
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(C, C, r, 0, 6.283); x.stroke(); };
  ring(246, 6); ring(226, 3); ring(150, 4); ring(132, 2); ring(52, 4);
  const r2 = n => { const r = mulberry32(n); return r; }, rnd = r2(777);
  for (let k = 0; k < 28; k++) { const a = k / 28 * 6.283; x.save(); x.translate(C + Math.cos(a) * 188, C + Math.sin(a) * 188); x.rotate(a + 1.571); x.lineWidth = 3; x.beginPath(); // a rune: a few strokes on a small grid
    for (let s = 0; s < 3; s++) { const p = [[-9, -12], [9, -12], [-9, 0], [9, 0], [0, 12], [0, -12]], a1 = p[Math.floor(rnd() * 6)], a2 = p[Math.floor(rnd() * 6)]; x.moveTo(...a1); x.lineTo(...a2); } x.stroke(); x.restore(); }
  x.lineWidth = 3; for (const off of [0, Math.PI]) { x.beginPath(); for (let k = 0; k <= 3; k++) { const a = off + k / 3 * 6.283 - 1.571; x[k ? 'lineTo' : 'moveTo'](C + Math.cos(a) * 150, C + Math.sin(a) * 150); } x.stroke(); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; x.beginPath(); x.arc(C + Math.cos(a) * 141, C + Math.sin(a) * 141, 7, 0, 6.283); x.fill(); }
  GK.tex = new THREE.CanvasTexture(c); return GK.tex;
}
function gkCircle(site) {
  let o = GK.circles.get(site.id); if (o) return o;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 13), new THREE.MeshBasicMaterial({ map: gkRuneTex(), transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(site.hall[0] + .5, site.hall[1] + .03, site.hall[2] + .5); m.renderOrder = 4; scene.add(m);
  o = { m, t: 0 }; GK.circles.set(site.id, o); return o;
}
function gkDropCircle(id) { const o = GK.circles.get(id); if (!o) return; scene.remove(o.m); o.m.material.dispose(); o.m.geometry.dispose(); GK.circles.delete(id); }
// ----- the Hollowhorn
{ const { key, name, id, ...helm } = ITEMS[I.iron_head]; defI('antler_crown', 'Antler Crown of the Hollowhorn', Object.assign(helm, { armor: (helm.armor || 2) + 1, adur: (helm.adur || 200) * 2, weight: 1 })); }
CB_ICON.antler_crown = p => { p('#e8e0c8', [5, 8, 6, 5]); p('#6a4a2a', [2, 2, 1, 5], [3, 5, 3, 1], [1, 3, 1, 1], [13, 2, 1, 5], [10, 5, 3, 1], [14, 3, 1, 1], [4, 3, 1, 2], [11, 3, 1, 2]); p('#ffb040', [6, 10, 1, 1], [9, 10, 1, 1]); p('#4a7a28', [5, 13, 6, 1]); };
MOBDEF.hollowhorn = { name: 'The Hollowhorn', hp: 220, hw: .6, h: 3.0, speed: 2.1, run: 4, kind: 'hostile', dmg: 7, drops: [['antler_crown', 1, 1], ['iron_ingot', 4, 7], ['rare_pelt', 1, 2]], col: [0x2a1c12, 0xff8a2a, 0xd8d0b8], snd: 55, boss: true };
MOBDEF.nyxhorn = { name: 'Nyxhorn, Warden of the Star Gate', hp: 260, hw: .9, h: 2.8, speed: 2.2, run: 4.2, kind: 'hostile', dmg: 8, drops: [['voidheart', 2, 3], ['stardust', 4, 8], ['amethyst', 3, 6]], col: [0x2a2430, 0x8a40e0, 0xd8d0b8], snd: 50, boss: true };
const HH = { roots: [], spores: [], stars: [], rings: [], decals: [], shocks: [], bosses: new Set(), L: 1, tex: {}, rootGeo: [], rootMat: [], podMat: [] };
// The same boss machinery drives two bosses: the Hollowhorn in its crypts (k 0: roots, amber and orange) and Nyxhorn,
// warden of the star gate by the cosmic wells (k 1: violet crystal). HH.st is the style of whichever boss is acting now.
const HH_STY = {
  hollowhorn: { k: 0, pal: 3, heart: 0xff8a30, eye: 0xffa040, eyeS: .22, pod: 0xff9a40, podB: 0xffb050, ring: 0xffb060, flash: 0xffa040, mote: [1, .55, .15], debris: 0x3a2412,
    pins: { heart: [0, 1.59, -.3], eyes: [[-.14, 2.25, -.25], [.14, 2.25, -.25]], feet: [[-.4, .03, -.1], [.4, .03, -.1]] },
    say: { line: 'Roots burst from the floor toward you: step aside', ring: 'Jump over the ring of roots', rage: 'The Hollowhorn roars and its molten heart blazes' } },
  nyxhorn: { k: 1, pal: 4, heart: 0xa050ff, eye: 0xc58aff, eyeS: .3, pod: 0xb060ff, podB: 0xd090ff, ring: 0xb874ff, flash: 0xc080ff, mote: [.62, .3, 1], debris: 0x2a2236, star: true,
    pins: { heart: [0, 1.51, -1.07], eyes: [[-.28, 1.49, -1.84], [.28, 1.49, -1.84]], feet: [[-.57, .03, -1.16], [.69, .03, -1.04], [-.74, .03, .62], [.37, .03, .53]] },
    say: { line: 'Star crystals burst from the floor toward you: step aside', ring: 'Jump over the ring of star crystals', rage: 'Nyxhorn bellows and the star gate flares', star: 'Shards of starlight fall: keep moving' } },
};
HH.st = HH_STY.hollowhorn;
const _hhA = new THREE.Vector3(), _hhB = new THREE.Vector3(), _hhD = new THREE.Vector3(0, -1, 0), _hhQ = new THREE.Quaternion(), _hhUp = new THREE.Vector3(0, 1, 0);
const hhR = (a, b) => a + Math.random() * (b - a);
function hhCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function hhTex(c) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
function hhGrad(x, cx, cy, r0, r1, stops) { const g = x.createRadialGradient && x.createRadialGradient(cx, cy, r0, cx, cy, r1); if (g && g.addColorStop) { for (const [o, c] of stops) g.addColorStop(o, c); x.fillStyle = g; } return g; }
// a wavy line, drawn the same way into the colour and glow canvases
function hhWave(x, pts) { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.stroke(); }
// ----- bark for the roots: streaked brown along the root's length, dark splits that glow amber inside, moss near the base
function hhBark(k) {
  if (k) return hhBarkV();
  if (HH.tex.bark) return HH.tex.bark;
  const [c, x] = hhCanvas(256, 64), [e, y] = hhCanvas(256, 64);
  x.fillStyle = '#3a2514'; x.fillRect(0, 0, 256, 64); y.fillStyle = '#000'; y.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 90; i++) { const v = hhR(0, 64), s = hhR(-40, 256), l = hhR(30, 150), pts = []; for (let u = 0; u <= l; u += 12) pts.push([s + u, v + Math.sin(u * .05 + i) * 2.5]); const k = hhR(.6, 1.4); x.strokeStyle = `rgba(${90 * k | 0},${62 * k | 0},${34 * k | 0},${hhR(.25, .6)})`; x.lineWidth = hhR(1, 3); hhWave(x, pts); }
  for (let i = 0; i < 10; i++) {
    const v = hhR(0, 64), s = hhR(-30, 200), l = hhR(50, 170), pts = []; for (let u = 0; u <= l; u += 8) pts.push([s + u, v + Math.sin(u * .08 + i * 3) * 3 + hhR(-1, 1)]);
    x.strokeStyle = '#0f0803'; x.lineWidth = hhR(2.5, 4); hhWave(x, pts);
    if (i % 2 === 0) { y.strokeStyle = '#ff9a3a'; y.lineWidth = 1.6; y.shadowColor = '#ff7010'; y.shadowBlur = 6; hhWave(y, pts); x.strokeStyle = 'rgba(255,140,50,.55)'; x.lineWidth = 1; hhWave(x, pts); }
  }
  for (let i = 0; i < 26; i++) { const u = hhR(0, 55), v = hhR(0, 64), r = hhR(3, 9); x.fillStyle = `rgba(${70 + hhR(0, 40) | 0},${100 + hhR(0, 40) | 0},${30 + hhR(0, 20) | 0},${hhR(.35, .7)})`; x.beginPath(); x.arc(u, v, r, 0, 6.3); x.fill(); }
  return HH.tex.bark = [hhTex(c), hhTex(e)];
}
function hhBarkV() { // violet: dark star-stone split by glowing violet veins
  if (HH.tex.barkV) return HH.tex.barkV;
  const [c, x] = hhCanvas(256, 64), [e, y] = hhCanvas(256, 64);
  x.fillStyle = '#1c1826'; x.fillRect(0, 0, 256, 64); y.fillStyle = '#000'; y.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 90; i++) { const v = hhR(0, 64), s = hhR(-40, 256), l = hhR(30, 150), pts = []; for (let u = 0; u <= l; u += 12) pts.push([s + u, v + Math.sin(u * .05 + i) * 2.5]); const k = hhR(.6, 1.4); x.strokeStyle = `rgba(${62 * k | 0},${54 * k | 0},${84 * k | 0},${hhR(.25, .6)})`; x.lineWidth = hhR(1, 3); hhWave(x, pts); }
  for (let i = 0; i < 10; i++) {
    const v = hhR(0, 64), s = hhR(-30, 200), l = hhR(50, 170), pts = []; for (let u = 0; u <= l; u += 8) pts.push([s + u, v + Math.sin(u * .08 + i * 3) * 3 + hhR(-1, 1)]);
    x.strokeStyle = '#0f0803'; x.lineWidth = hhR(2.5, 4); hhWave(x, pts);
    if (i % 2 === 0) { y.strokeStyle = '#c47aff'; y.lineWidth = 1.6; y.shadowColor = '#8a30ff'; y.shadowBlur = 6; hhWave(y, pts); x.strokeStyle = 'rgba(190,120,255,.55)'; x.lineWidth = 1; hhWave(x, pts); }
  }
  for (let i = 0; i < 26; i++) { const u = hhR(0, 55), v = hhR(0, 64), r = hhR(3, 9); x.fillStyle = `rgba(${110 + hhR(0, 40) | 0},${50 + hhR(0, 30) | 0},${190 + hhR(0, 50) | 0},${hhR(.35, .7)})`; x.beginPath(); x.arc(u, v, r, 0, 6.3); x.fill(); }
  return HH.tex.barkV = [hhTex(c), hhTex(e)];
}
// ----- three twisted, tapering roots with two small side shoots each, built once and shared by every burst
function hhMerge(gs) {
  let nv = 0, ni = 0; for (const g of gs) { nv += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni); let ov = 0, oi = 0;
  for (const g of gs) { const a = g.attributes; P.set(a.position.array, ov * 3); N.set(a.normal.array, ov * 3); U.set(a.uv.array, ov * 2); for (let k = 0; k < g.index.count; k++) I[oi + k] = g.index.array[k] + ov; ov += a.position.count; oi += g.index.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(P, 3)); m.setAttribute('normal', new THREE.BufferAttribute(N, 3)); m.setAttribute('uv', new THREE.BufferAttribute(U, 2)); m.setIndex(new THREE.BufferAttribute(I, 1)); return m;
}
function hhTube(pts, r0, seg, rad, flare) {
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, seg, 1, rad, false), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let j = 0; j <= seg; j++) { const t = j / seg; curve.getPointAt(t, c); const r = r0 * (.06 + .94 * Math.pow(1 - t, .85)) * (1 + .13 * Math.sin(t * 19 + r0 * 40)) * (1 + Math.max(0, flare - t) * 5);
    for (let k = 0; k <= rad; k++) { const i = j * (rad + 1) + k; v.fromBufferAttribute(p, i).sub(c).multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return g;
}
function hhRootGeo(seed) {
  const pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6, w = t * t; pts.push(new THREE.Vector3(Math.sin(seed + t * 3.1) * .16 * w + (k === 6 ? .22 : 0), t * 1.85, Math.cos(seed * 1.7 + t * 2.4) * .16 * w)); }
  const main = hhTube(pts, .21, 16, 8, .14), parts = [main];
  for (const [t, a] of [[.32, seed], [.58, seed + 2.6]]) {
    const o = new THREE.CatmullRomCurve3(pts).getPointAt(t), d = new THREE.Vector3(Math.cos(a), .9, Math.sin(a)).normalize();
    parts.push(hhTube([o.clone(), o.clone().addScaledVector(d, .22).add(new THREE.Vector3(0, .05, 0)), o.clone().addScaledVector(d, .48).add(new THREE.Vector3(.05, .14, 0))], .07, 6, 5, 0));
  }
  return hhMerge(parts);
}
function hhSpikeGeo(seed) { // a cluster of faceted crystal spikes: one tall, two short and leaning
  const spike = (r, h, tx, tz, rx, rz, ry) => { const g = new THREE.ConeGeometry(r, h, 5, 1); g.translate(0, h / 2, 0); g.rotateY(ry); g.rotateX(rx); g.rotateZ(rz); g.translate(tx, 0, tz); return g; };
  const r = mulberry32(Math.round(seed * 1000));
  return hhMerge([spike(.24, 1.85, 0, 0, (r() - .5) * .2, (r() - .5) * .2, r() * 3), spike(.13, .9, .22, .05, .1, -.45, r() * 3), spike(.11, .7, -.16, .14, -.35, .3, r() * 3), spike(.08, .45, .02, -.22, .4, .1, r() * 3)]);
}
function hhRootKit(k) {
  if (HH.rootGeo[k]) return; const G = k ? hhSpikeGeo : hhRootGeo; HH.rootGeo[k] = [G(.4), G(2.1), G(4.4)];
  const [map, em] = hhBark(k); map.repeat.set(1, 1); HH.rootMat[k] = new THREE.MeshLambertMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: k ? 1.3 : 1 });
}
// ----- debris: small chunks of floor, stone and husk that fly out, tumble, bounce once or twice and shrink away
const HD = { m: null, n: 0, i: 0 };
function hhDebrisKit() {
  if (HD.m) return HD.m; const n = HD.n = typeof MOBILE !== 'undefined' && MOBILE ? 110 : 180;
  const m = HD.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), n); m.frustumCulled = false;
  HD.p = new Float32Array(n * 3); HD.v = new Float32Array(n * 3); HD.ax = new Float32Array(n * 3); HD.ang = new Float32Array(n); HD.spin = new Float32Array(n); HD.s = new Float32Array(n); HD.life = new Float32Array(n); HD.live = 0;
  _gkM.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { m.setMatrixAt(i, _gkM); m.setColorAt(i, _gkC.setRGB(1, 1, 1)); } scene.add(m); return m;
}
function hhDebris(x, y, z, vx, vy, vz, s, life, col) {
  const m = hhDebrisKit(), i = HD.i = (HD.i + 1) % HD.n;
  HD.p.set([x, y, z], i * 3); HD.v.set([vx, vy, vz], i * 3); HD.ax.set([Math.random() - .5, Math.random() - .5, Math.random() - .5], i * 3); HD.ang[i] = Math.random() * 6; HD.spin[i] = hhR(6, 14); HD.s[i] = s; HD.life[i] = life; HD.live++;
  m.setColorAt(i, _gkC.setHex(col).multiplyScalar(hhR(.8, 1.15)));
}
function hhDebrisTick(dt) {
  if (!HD.m || !HD.live) return; const w = game.w; let live = 0;
  for (let i = 0; i < HD.n; i++) {
    if (HD.life[i] <= 0) continue; HD.life[i] -= dt; const i3 = i * 3;
    if (HD.life[i] <= 0) { HD.m.setMatrixAt(i, _gkM.makeScale(0, 0, 0)); continue; } live++;
    HD.v[i3 + 1] -= 16 * dt; for (let a = 0; a < 3; a++) HD.p[i3 + a] += HD.v[i3 + a] * dt; HD.ang[i] += HD.spin[i] * dt;
    if (HD.v[i3 + 1] < 0 && w && isOpq(w.get(Math.floor(HD.p[i3]), Math.floor(HD.p[i3 + 1] - HD.s[i] * .5), Math.floor(HD.p[i3 + 2])))) {
      HD.p[i3 + 1] = Math.floor(HD.p[i3 + 1] - HD.s[i] * .5) + 1 + HD.s[i] * .5; HD.v[i3 + 1] *= -.3; HD.v[i3] *= .55; HD.v[i3 + 2] *= .55; HD.spin[i] *= .5;
    }
    const s = HD.s[i] * Math.min(1, HD.life[i] / .35); _gkS.set(s, s, s); _gkP.set(HD.p[i3], HD.p[i3 + 1], HD.p[i3 + 2]);
    _gkQ.setFromAxisAngle(_gkV.set(HD.ax[i3], HD.ax[i3 + 1], HD.ax[i3 + 2]).normalize(), HD.ang[i]); HD.m.setMatrixAt(i, _gkM.compose(_gkP, _gkQ, _gkS));
  }
  HD.live = live; HD.m.instanceMatrix.needsUpdate = true; if (HD.m.instanceColor) HD.m.instanceColor.needsUpdate = true;
  HD.m.material.color.setScalar(.35 + .65 * HH.L);
}
const HH_DIRT = [0x5a3c22, 0x4a3220, 0x6e6a62, 0x3a2a18];
// ----- floating ember motes: small glowing orange cubes that drift up off its body, turning slowly, and fade out
const HM = { m: null, n: 0, i: 0 };
function hhMoteKit() {
  if (HM.m) return HM.m; const n = HM.n = typeof MOBILE !== 'undefined' && MOBILE ? 40 : 70;
  const m = HM.m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }), n);
  m.frustumCulled = false; m.renderOrder = 7; HM.p = new Float32Array(n * 3); HM.v = new Float32Array(n); HM.ang = new Float32Array(n); HM.s = new Float32Array(n); HM.life = new Float32Array(n); HM.max = new Float32Array(n);
  _gkM.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { m.setMatrixAt(i, _gkM); m.setColorAt(i, _gkC.setRGB(1, .55, .15)); } scene.add(m); return m;
}
function hhMote(x, y, z, s, life) { const m = hhMoteKit(), i = HM.i = (HM.i + 1) % HM.n; HM.p[i * 3] = x; HM.p[i * 3 + 1] = y; HM.p[i * 3 + 2] = z; HM.v[i] = hhR(.25, .6); HM.ang[i] = Math.random() * 6; HM.s[i] = s; HM.life[i] = HM.max[i] = life; const c = hhR(.75, 1), q = HH.st.mote; m.setColorAt(i, _gkC.setRGB(q[0] * c, (q[1] + (HH.st.k ? 0 : .2 * Math.random() - .1)) * c, q[2] * c)); m.instanceColor.needsUpdate = true; }
const _hmQ = new THREE.Quaternion(), _hmE = new THREE.Euler(), _hmP = new THREE.Vector3(), _hmS = new THREE.Vector3();
function hhMotesTick(dt) {
  if (!HM.m) return; let any = false;
  for (let i = 0; i < HM.n; i++) {
    if (HM.life[i] <= 0) continue; HM.life[i] -= dt; const k = Math.max(0, HM.life[i] / HM.max[i]); any = true;
    HM.p[i * 3 + 1] += HM.v[i] * dt; HM.ang[i] += dt * 1.6; const sc = k > 0 ? HM.s[i] * Math.sin(Math.PI * Math.min(1, (1 - k) * 4, k * 1.4)) : 0;
    _hmP.set(HM.p[i * 3] + Math.sin(HM.ang[i] * .7 + i) * .06, HM.p[i * 3 + 1], HM.p[i * 3 + 2] + Math.cos(HM.ang[i] * .6 + i) * .06); _hmQ.setFromEuler(_hmE.set(HM.ang[i], HM.ang[i] * .7, 0)); _hmS.setScalar(Math.max(0, sc));
    HM.m.setMatrixAt(i, _gkM.compose(_hmP, _hmQ, _hmS));
  }
  if (any) HM.m.instanceMatrix.needsUpdate = true;
}
function hhBurstDebris(x, y, z, n, sp, up) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, v = hhR(.4, 1) * sp; hhDebris(x + Math.cos(a) * .2, y + .15, z + Math.sin(a) * .2, Math.cos(a) * v, hhR(.6, 1) * up, Math.sin(a) * v, hhR(.06, .15), hhR(.9, 1.6), HH_DIRT[k % 4]); } }
function hhPuffs(x, y, z, n, sp, size) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, v = hhR(.5, 1) * sp, g = hhR(.22, .32); gkDust(x + Math.cos(a) * .25, y + hhR(.05, .3), z + Math.sin(a) * .25, Math.cos(a) * v, hhR(.2, .8), Math.sin(a) * v, size * hhR(.8, 1.2), hhR(.8, 1.4), g * 1.25, g, g * .75, 1.8, -.2); } }
// ----- cracks: a scorched, branching crack in the floor with embers glowing in it, fading out
function hhCrackTex() {
  if (HH.st.k) return hhCrackTexV();
  if (HH.tex.crack) return HH.tex.crack; const [c, x] = hhCanvas(256, 256);
  hhGrad(x, 128, 128, 4, 70, [[0, 'rgba(20,10,4,.85)'], [1, 'rgba(20,10,4,0)']]); x.fillRect(0, 0, 256, 256);
  const lines = [];
  for (let b = 0; b < 9; b++) { let a = b / 9 * 6.283 + hhR(-.25, .25), r = 6, px = 128, py = 128; const L = hhR(75, 122), pts = [[px, py]];
    while (r < L) { r += hhR(7, 14); a += hhR(-.35, .35); px = 128 + Math.cos(a) * r; py = 128 + Math.sin(a) * r; pts.push([px, py]); if (Math.random() < .2) { const q = a + hhR(-.9, .9), l = hhR(14, 30); lines.push([[px, py], [px + Math.cos(q) * l * .5, py + Math.sin(q) * l * .5 + hhR(-3, 3)], [px + Math.cos(q) * l, py + Math.sin(q) * l]]); } }
    lines.push(pts); }
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const p of lines) { x.strokeStyle = 'rgba(12,6,2,.92)'; x.lineWidth = p.length > 4 ? 5 : 3; hhWave(x, p); }
  x.shadowColor = '#ff6a10'; x.shadowBlur = 8; for (const p of lines) { x.strokeStyle = 'rgba(255,165,70,.95)'; x.lineWidth = p.length > 4 ? 1.8 : 1; hhWave(x, p); }
  return HH.tex.crack = new THREE.CanvasTexture(c);
}
function hhCrackTexV() {
  if (HH.tex.crackV) return HH.tex.crackV; const [c, x] = hhCanvas(256, 256);
  hhGrad(x, 128, 128, 4, 70, [[0, 'rgba(14,8,22,.85)'], [1, 'rgba(14,8,22,0)']]); x.fillRect(0, 0, 256, 256);
  const lines = [];
  for (let b = 0; b < 9; b++) { let a = b / 9 * 6.283 + hhR(-.25, .25), r = 6, px = 128, py = 128; const L = hhR(75, 122), pts = [[px, py]];
    while (r < L) { r += hhR(7, 14); a += hhR(-.35, .35); px = 128 + Math.cos(a) * r; py = 128 + Math.sin(a) * r; pts.push([px, py]); if (Math.random() < .2) { const q = a + hhR(-.9, .9), l = hhR(14, 30); lines.push([[px, py], [px + Math.cos(q) * l * .5, py + Math.sin(q) * l * .5 + hhR(-3, 3)], [px + Math.cos(q) * l, py + Math.sin(q) * l]]); } }
    lines.push(pts); }
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const p of lines) { x.strokeStyle = 'rgba(8,4,14,.92)'; x.lineWidth = p.length > 4 ? 5 : 3; hhWave(x, p); }
  x.shadowColor = '#8a30ff'; x.shadowBlur = 8; for (const p of lines) { x.strokeStyle = 'rgba(200,140,255,.95)'; x.lineWidth = p.length > 4 ? 1.8 : 1; hhWave(x, p); }
  return HH.tex.crackV = new THREE.CanvasTexture(c);
}
function hhDecal(x, y, z, s, life) {
  if (!HH.decalGeo) { HH.decalGeo = new THREE.PlaneGeometry(1, 1); HH.decalGeo.rotateX(-Math.PI / 2); }
  if (HH.decals.length >= 14) { const o = HH.decals.shift(); scene.remove(o.m); o.m.material.dispose(); }
  const m = new THREE.Mesh(HH.decalGeo, new THREE.MeshBasicMaterial({ map: hhCrackTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, opacity: 0 }));
  m.position.set(x, y + .02, z); m.rotation.y = Math.random() * 6.3; m.scale.setScalar(s); m.renderOrder = 2; scene.add(m); HH.decals.push({ m, t: 0, life });
}
function hhDecals(dt) {
  for (let i = HH.decals.length - 1; i >= 0; i--) { const o = HH.decals[i]; o.t += dt; o.m.material.opacity = Math.min(1, o.t / .06) * (1 - Math.max(0, (o.t - o.life + .9) / .9));
    if (o.t >= o.life) { scene.remove(o.m); o.m.material.dispose(); HH.decals.splice(i, 1); } }
}
// ----- glow sprites (the heart, the spore pods, burst flashes) and the slam's shockwave ring
function hhGlowTex() {
  if (HH.st.k) return hhGlowTexV();
  if (HH.tex.glow) return HH.tex.glow; const [c, x] = hhCanvas(128, 128);
  hhGrad(x, 64, 64, 0, 64, [[0, 'rgba(255,255,255,1)'], [.18, 'rgba(255,235,190,.85)'], [.45, 'rgba(255,170,80,.32)'], [1, 'rgba(255,120,30,0)']]); x.fillRect(0, 0, 128, 128);
  return HH.tex.glow = new THREE.CanvasTexture(c);
}
function hhGlowTexV() {
  if (HH.tex.glowV) return HH.tex.glowV; const [c, x] = hhCanvas(128, 128);
  hhGrad(x, 64, 64, 0, 64, [[0, 'rgba(255,255,255,1)'], [.18, 'rgba(240,235,255,.85)'], [.45, 'rgba(210,200,240,.32)'], [1, 'rgba(180,170,230,0)']]); x.fillRect(0, 0, 128, 128);
  return HH.tex.glowV = new THREE.CanvasTexture(c);
}
function hhSprite(col, s, depth = true) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: hhGlowTex(), color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: depth })); m.scale.setScalar(s); m.renderOrder = 7; scene.add(m); return m; }
function hhRingTex() {
  if (HH.st.k) return hhRingTexV();
  if (HH.tex.ring) return HH.tex.ring; const [c, x] = hhCanvas(256, 256);
  hhGrad(x, 128, 128, 40, 128, [[0, 'rgba(255,150,60,0)'], [.62, 'rgba(255,170,80,.15)'], [.86, 'rgba(255,225,160,.95)'], [.93, 'rgba(255,150,60,.5)'], [1, 'rgba(255,120,40,0)']]); x.fillRect(0, 0, 256, 256);
  return HH.tex.ring = new THREE.CanvasTexture(c);
}
function hhRingTexV() {
  if (HH.tex.ringV) return HH.tex.ringV; const [c, x] = hhCanvas(256, 256);
  hhGrad(x, 128, 128, 40, 128, [[0, 'rgba(220,210,255,0)'], [.62, 'rgba(220,210,255,.15)'], [.86, 'rgba(250,245,255,.95)'], [.93, 'rgba(220,210,255,.5)'], [1, 'rgba(200,190,255,0)']]); x.fillRect(0, 0, 256, 256);
  return HH.tex.ringV = new THREE.CanvasTexture(c);
}
// the slam: a ring of amber light and a wall of dust rolls out across the floor, chunks fly, the floor cracks, the camera shakes
function hhShock(x, y, z, R, big) {
  if (!HH.ringGeo) { HH.ringGeo = new THREE.PlaneGeometry(2, 2); HH.ringGeo.rotateX(-Math.PI / 2); }
  const m = new THREE.Mesh(HH.ringGeo, new THREE.MeshBasicMaterial({ map: hhRingTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: HH.st.ring }));
  m.position.set(x, y + .06, z); m.scale.setScalar(.2); m.renderOrder = 6; scene.add(m); HH.shocks.push({ m, t: 0, R, flash: big ? hhSprite(HH.st.flash, .5, false) : null, x, y, z });
  for (let k = 0; k < (big ? 30 : 16); k++) { const a = k / (big ? 30 : 16) * 6.283 + hhR(-.1, .1), v = hhR(4.5, 7), g = hhR(.24, .34); gkDust(x + Math.cos(a) * .6, y + .25, z + Math.sin(a) * .6, Math.cos(a) * v, hhR(.3, 1.2), Math.sin(a) * v, hhR(.5, .8), hhR(.9, 1.5), g * 1.2, g, g * .78, 2.2, -.3, 2.6); }
  if (big) { hhBurstDebris(x, y, z, 12, 5, 7); hhDecal(x, y, z, 3.4, 4); for (let k = 0; k < 18; k++) { const a = Math.random() * 6.283, v = hhR(2, 5); gkFlame(x, y + .3, z, Math.cos(a) * v, hhR(1, 4), Math.sin(a) * v, hhR(.06, .12), hhR(.4, .9), HH.st.pal); } }
  const d = Math.hypot(P.pos.x - x, P.pos.z - z); game.shake = Math.max(game.shake || 0, (big ? .75 : .4) * Math.max(0, 1 - d / 22));
}
function hhShocks(dt) {
  for (let i = HH.shocks.length - 1; i >= 0; i--) { const o = HH.shocks[i]; o.t += dt; const u = Math.min(1, o.t / .6);
    if (o.m.material) { o.m.scale.setScalar(.2 + o.R * (1 - Math.pow(1 - u, 3))); o.m.material.opacity = Math.pow(1 - u, 1.4); }
    if (o.flash) { const f = Math.min(1, o.t / .22); o.flash.position.set(o.x, o.y + .9, o.z); o.flash.scale.setScalar(.5 + 4.5 * f); o.flash.material.opacity = (1 - f) * .9; }
    if (u >= 1) { scene.remove(o.m); if (o.m.material) o.m.material.dispose(); if (o.flash) { scene.remove(o.flash); o.flash.material.dispose(); } HH.shocks.splice(i, 1); } }
}
// ----- a root bursts up through the floor at x,z, standing on the first solid block below y
function hhRoot(x, y, z, dmg, small) {
  const w = game.w; let gy = Math.floor(y); for (let k = 0; k < 4 && !isOpq(w.get(Math.floor(x), gy - 1, Math.floor(z))); k++) gy--;
  if (isOpq(w.get(Math.floor(x), gy, Math.floor(z)))) return;
  const k = HH.st.k; hhRootKit(k); const m = new THREE.Mesh(HH.rootGeo[k][Math.random() * 3 | 0], HH.rootMat[k]); m.frustumCulled = false; scene.add(m);
  const s = (small ? .72 : 1) * hhR(.85, 1.15); m.position.set(x, gy - .15, z); m.rotation.set(hhR(-.22, .22), Math.random() * 6.3, hhR(-.22, .22)); m.scale.set(s, .01, s);
  HH.roots.push({ m, t: 0, x, y: gy, z, dmg, hit: false, s, small, crumbled: false, rx: m.rotation.x, rz: m.rotation.z });
  hhPuffs(x, gy, z, small ? 2 : 5, 1.6, .45); hhBurstDebris(x, gy, z, small ? 2 : 6, 2.2, 5.5);
  for (let q = 0; q < (small ? 1 : 3); q++) gkFlame(x + hhR(-.3, .3), gy + .1, z + hhR(-.3, .3), hhR(-.8, .8), hhR(1, 2.5), hhR(-.8, .8), hhR(.06, .1), hhR(.4, .7), HH.st.pal);
  if (!small) hhDecal(x, gy, z, hhR(1.1, 1.6), 2.4);
}
function hhRoots(dt) {
  for (const m of HH.rootMat) if (m) m.color.setScalar(.35 + .65 * HH.L);
  for (let i = HH.roots.length - 1; i >= 0; i--) {
    const r = HH.roots[i]; r.t += dt; const a = Math.min(1, r.t / .16), up = 1 + 2.4 * Math.pow(a - 1, 3) + 1.4 * Math.pow(a - 1, 2), down = Math.max(0, (r.t - .95) / .4), hy = Math.max(.01, up * (1 - down * down)), q = r.t < .55 ? Math.sin(r.t * 42) * .05 * (1 - r.t / .55) : 0;
    r.m.scale.set(r.s * (.75 + .25 * Math.min(1, hy)), r.s * hy, r.s * (.75 + .25 * Math.min(1, hy))); r.m.rotation.x = r.rx + q; r.m.rotation.z = r.rz - q * .7;
    if (!r.crumbled && down > 0) { r.crumbled = true; hhBurstDebris(r.x, r.y + .6 * r.s, r.z, r.small ? 1 : 3, 1.2, 2); hhPuffs(r.x, r.y, r.z, r.small ? 1 : 2, .8, .4); }
    if (!r.hit && r.t < .3 && !P.dead && Math.abs(P.pos.x - r.x) < .75 && Math.abs(P.pos.z - r.z) < .75 && P.pos.y < r.y + 1.4 && P.pos.y > r.y - 1) { r.hit = true; damage(r.dmg, 'mob', new THREE.Vector3(r.x, r.y, r.z)); P.vel.y = Math.max(P.vel.y, 6); }
    if (r.t > 1.35) { scene.remove(r.m); HH.roots.splice(i, 1); }
  }
}
// the line of roots it sends toward you when it lands from its leap
function hhRootLine(e) {
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz) || 1, n = Math.min(14, Math.ceil(d) + 3);
  for (let k = 1; k <= n; k++) HH.rings.push({ delay: k * .07, x: e.pos.x + dx / d * k * 1.05, y: e.pos.y + 1, z: e.pos.z + dz / d * k * 1.05, line: true, st: HH.st });
  hhShock(e.pos.x, e.pos.y, e.pos.z, 7, true); sfx('boom'); tone(55, .8, 'sawtooth', .07, 35); tone(34, 1.1, 'sine', .12, 22);
  if (!HH.told) HH.told = {}; if (!HH.told[HH.st.k]) { HH.told[HH.st.k] = 1; toast(HH.st.say.line); }
}
// below half health: a ring of roots runs out along the floor from its feet; jump it
function hhRingStart(e) { HH.rings.push({ ring: true, x: e.pos.x, z: e.pos.z, y: e.pos.y + 1, r: .8, next: .8, hit: false, st: HH.st }); hhShock(e.pos.x, e.pos.y, e.pos.z, 4, false); tone(48, 1.2, 'sawtooth', .08, 30); sfx('boom'); if (!HH.toldRing) HH.toldRing = {}; if (!HH.toldRing[HH.st.k]) { HH.toldRing[HH.st.k] = 1; toast(HH.st.say.ring); } }
function hhRings(dt) {
  for (let i = HH.rings.length - 1; i >= 0; i--) {
    const r = HH.rings[i]; const st0 = HH.st; HH.st = r.st || st0;
    if (r.line) { r.delay -= dt; if (r.delay <= 0) { hhRoot(r.x, r.y, r.z, 6); HH.rings.splice(i, 1); } HH.st = st0; continue; }
    r.r += dt * 5.5;
    while (r.next < r.r) { const n = Math.ceil(r.next * 2.2); for (let k = 0; k < n; k++) { const a = k / n * 6.283 + r.next; hhRoot(r.x + Math.cos(a) * r.next, r.y, r.z + Math.sin(a) * r.next, 5, true); } r.next += .9; }
    if (r.r > 10) HH.rings.splice(i, 1); HH.st = st0;
  }
}
// ----- an amber spore pod: a husk of dark plates split by glowing veins, lobbed in an arc, bursting in a cloud of spores
function hhPodKit() {
  if (!HH.podGeo) HH.podGeo = new THREE.IcosahedronGeometry(.21, 2); if (HH.st.k) return hhPodKitV(); if (HH.podMat[0]) return;
  const [c, x] = hhCanvas(128, 64), [e, y] = hhCanvas(128, 64); x.fillStyle = '#2e1c0e'; x.fillRect(0, 0, 128, 64); y.fillStyle = '#000'; y.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${70 + hhR(0, 40) | 0},${45 + hhR(0, 25) | 0},${22 + hhR(0, 12) | 0},.6)`; x.beginPath(); x.arc(hhR(0, 128), hhR(0, 64), hhR(3, 9), 0, 6.3); x.fill(); }
  for (let i = 0; i < 9; i++) { const pts = []; let px = hhR(0, 128), py = hhR(0, 64); for (let k = 0; k < 8; k++) { px += hhR(4, 12); py += hhR(-6, 6); pts.push([px, py]); }
    x.strokeStyle = '#120802'; x.lineWidth = 3; hhWave(x, pts); for (const z of [x, y]) { z.strokeStyle = '#ffb050'; z.lineWidth = 1.3; z.shadowColor = '#ff7a1a'; z.shadowBlur = 5; hhWave(z, pts); } }
  HH.podMat[0] = new THREE.MeshLambertMaterial({ map: hhTex(c), emissiveMap: hhTex(e), emissive: 0xffffff, emissiveIntensity: 1.6 });
}
function hhPodKitV() { // violet star-crystal shard
  if (HH.podMat[1]) return;
  const [c, x] = hhCanvas(128, 64), [e, y] = hhCanvas(128, 64); x.fillStyle = '#1e1628'; x.fillRect(0, 0, 128, 64); y.fillStyle = '#000'; y.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${60 + hhR(0, 40) | 0},${45 + hhR(0, 25) | 0},${90 + hhR(0, 30) | 0},.6)`; x.beginPath(); x.arc(hhR(0, 128), hhR(0, 64), hhR(3, 9), 0, 6.3); x.fill(); }
  for (let i = 0; i < 9; i++) { const pts = []; let px = hhR(0, 128), py = hhR(0, 64); for (let k = 0; k < 8; k++) { px += hhR(4, 12); py += hhR(-6, 6); pts.push([px, py]); }
    x.strokeStyle = '#120802'; x.lineWidth = 3; hhWave(x, pts); for (const z of [x, y]) { z.strokeStyle = '#d090ff'; z.lineWidth = 1.3; z.shadowColor = '#9a40ff'; z.shadowBlur = 5; hhWave(z, pts); } }
  HH.podMat[1] = new THREE.MeshLambertMaterial({ map: hhTex(c), emissiveMap: hhTex(e), emissive: 0xffffff, emissiveIntensity: 1.6 });
}
function hhSporeThrow(e, n) {
  const o = gkHandPos(e, new THREE.Vector3()); tone(300, .3, 'triangle', .05, 120); hhPodKit();
  for (let k = 0; k < n; k++) {
    const a = (k - (n - 1) / 2) * .35, dx = P.pos.x - o.x, dz = P.pos.z - o.z, d = Math.hypot(dx, dz) || 1, t = Math.max(.7, d / 10);
    const ca = Math.cos(a), sa = Math.sin(a), vx = (dx * ca - dz * sa) / t, vz = (dx * sa + dz * ca) / t, vy = (P.pos.y + .5 - o.y) / t + 9 * t / 2;
    const m = new THREE.Mesh(HH.podGeo, HH.podMat[HH.st.k]); m.position.copy(o); scene.add(m);
    HH.spores.push({ pos: o.clone(), vel: new THREE.Vector3(vx, vy, vz), life: 4, t: 0, m, glow: hhSprite(HH.st.pod, .9), st: HH.st, spin: new THREE.Vector3(hhR(-6, 6), hhR(-6, 6), hhR(-6, 6)) });
  }
  for (let k = 0; k < 8; k++) gkFlame(o.x, o.y, o.z, hhR(-1.5, 1.5), hhR(0, 2), hhR(-1.5, 1.5), hhR(.05, .09), hhR(.3, .6), HH.st.pal);
}
function hhSporeBurst(o) {
  sfx('boom'); tone(180, .35, 'triangle', .05, 60);
  const fl = hhSprite(HH.st.podB, .4, false); HH.shocks.push({ m: new THREE.Object3D(), t: 0, R: 0, flash: fl, x: o.pos.x, y: o.pos.y - .7, z: o.pos.z });
  for (let k = 0; k < 26; k++) { const a = Math.random() * 6.283, u = Math.random(), sp = hhR(1.5, 4.5); gkFlame(o.pos.x, o.pos.y + .1, o.pos.z, Math.cos(a) * sp, u * 3, Math.sin(a) * sp, hhR(.05, .11), hhR(.4, .9), k % 4 ? HH.st.pal : HH.st.k ? 4 : 2); }
  for (let k = 0; k < 16; k++) { const a = Math.random() * 6.283, sp = hhR(1, 3), y = k % 3 === 0; gkDust(o.pos.x + hhR(-.2, .2), o.pos.y + hhR(0, .3), o.pos.z + hhR(-.2, .2), Math.cos(a) * sp, hhR(.3, 1.4), Math.sin(a) * sp, hhR(.45, .85), hhR(1.4, 2.4), y ? .78 : .55, y ? .55 : .62, y ? .22 : .2, 1.9, .12, 2.4); }
  for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, sp = hhR(2, 4); hhDebris(o.pos.x, o.pos.y + .1, o.pos.z, Math.cos(a) * sp, hhR(2, 5), Math.sin(a) * sp, hhR(.05, .09), hhR(.8, 1.3), HH.st.debris); }
  const w = game.w; let gy = Math.floor(o.pos.y); for (let k = 0; k < 3 && !isOpq(w.get(Math.floor(o.pos.x), gy - 1, Math.floor(o.pos.z))); k++) gy--;
  if (Math.abs(gy - o.pos.y) < 2) hhDecal(o.pos.x, gy, o.pos.z, hhR(1, 1.4), 2.6);
  const d = Math.hypot(P.pos.x - o.pos.x, P.pos.z - o.pos.z); game.shake = Math.max(game.shake || 0, .3 * Math.max(0, 1 - d / 10));
}
function hhSpores(dt) {
  const w = game.w;
  for (const m of HH.podMat) if (m) m.color.setScalar(.4 + .6 * HH.L);
  for (let i = HH.spores.length - 1; i >= 0; i--) {
    const o = HH.spores[i], st0 = HH.st; HH.st = o.st || st0; o.life -= dt; o.t += dt; o.vel.y -= 9 * dt; o.pos.addScaledVector(o.vel, dt);
    const pu = Math.sin(o.t * 14); o.m.position.copy(o.pos); o.m.rotation.x += o.spin.x * dt; o.m.rotation.y += o.spin.y * dt; o.m.rotation.z += o.spin.z * dt; o.m.scale.setScalar(1 + .09 * pu);
    o.glow.position.copy(o.pos); o.glow.scale.setScalar(.85 + .22 * pu); o.glow.material.opacity = .75 + .25 * pu;
    if (Math.random() < .8) gkFlame(o.pos.x + hhR(-.12, .12), o.pos.y + hhR(-.12, .12), o.pos.z + hhR(-.12, .12), hhR(-.3, .3), .3, hhR(-.3, .3), hhR(.04, .07), hhR(.3, .5), HH.st.pal);
    if (Math.random() < .5) gkDust(o.pos.x, o.pos.y, o.pos.z, hhR(-.2, .2), hhR(0, .3), hhR(-.2, .2), hhR(.14, .22), hhR(.5, .8), .62, .66, .24, 2.2, .1);
    const hitP = Math.abs(o.pos.x - P.pos.x) < .6 && Math.abs(o.pos.z - P.pos.z) < .6 && o.pos.y > P.pos.y - .2 && o.pos.y < P.pos.y + 2;
    if (hitP || o.life <= 0 || isOpq(w.get(Math.floor(o.pos.x), Math.floor(o.pos.y), Math.floor(o.pos.z)))) {
      hhSporeBurst(o); scene.remove(o.m); scene.remove(o.glow); o.glow.material.dispose();
      const d = Math.hypot(P.pos.x - o.pos.x, P.pos.y + .9 - o.pos.y, P.pos.z - o.pos.z); if (d < 2.3 && !P.dead) damage(d < 1.1 ? 6 : 3, 'mob', o.pos.clone());
      HH.spores.splice(i, 1);
    }
    HH.st = st0;
  }
}
function gkHand(e) { if (e._hand === undefined) { e._hand = null; e.mesh.traverse(o => { if (!e._hand && o.isBone && /RightHand$|^ArmR$/.test(o.name)) e._hand = o; }); } return e._hand; }
function gkHandPos(e, v) { const h = gkHand(e) || (e.anim && e.anim.bones && e.anim.bones.head); if (h) return h.getWorldPosition(v); return v.set(e.pos.x, e.pos.y + 2.2, e.pos.z); }
function hhFace(e) { e.yaw = Math.atan2(-(P.pos.x - e.pos.x), -(P.pos.z - e.pos.z)); }
const hhIs = t => t === 'hollowhorn' || t === 'nyxhorn';
function hhSetup(e) { HH.st = HH_STY[e.type]; if (!e.hh) { e.hh = { act: -1, kind: '', slamT: 4, sporeT: 7, ringT: 8, starT: 6, hitCd: 0, phase: 1, done: false }; e.aggro = 999; } }
// Nyxhorn's starfall: shards of starlight drop out of the sky onto where you stand; a ring on the ground marks each one
function hhStarfall(e, n) {
  hhPodKit(); tone(900, .8, 'sine', .04, 1800); if (!HH.toldStar) { HH.toldStar = 1; toast(HH.st.say.star); }
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, r = k ? hhR(1.2, 3.5) : 0, x = P.pos.x + Math.cos(a) * r + P.vel.x * .5, z = P.pos.z + Math.sin(a) * r + P.vel.z * .5;
    const w = game.w; let gy = Math.floor(P.pos.y) + 3; for (let q = 0; q < 10 && !isOpq(w.get(Math.floor(x), gy - 1, Math.floor(z))); q++) gy--;
    const m = new THREE.Mesh(HH.podGeo, HH.podMat[1]); m.scale.set(1.1, 2.4, 1.1); const y0 = gy + 13 + k * 1.6; m.position.set(x, y0, z); scene.add(m);
    hhDecal(x, gy, z, 1.3, 2.2 + k * .25);
    HH.stars.push({ pos: new THREE.Vector3(x, y0, z), vy: -6, gy, m, glow: hhSprite(HH.st.heart, 1.3), st: HH.st, t: 0 });
  }
}
function hhStars(dt) {
  for (let i = HH.stars.length - 1; i >= 0; i--) {
    const o = HH.stars[i], st0 = HH.st; HH.st = o.st; o.t += dt; o.vy -= 22 * dt; o.pos.y += o.vy * dt; o.m.position.copy(o.pos); o.m.rotation.y += 6 * dt;
    o.glow.position.copy(o.pos); o.glow.material.opacity = .7 + .3 * Math.sin(o.t * 20);
    if (Math.random() < .9) gkFlame(o.pos.x + hhR(-.1, .1), o.pos.y + .4, o.pos.z + hhR(-.1, .1), hhR(-.2, .2), hhR(1, 2), hhR(-.2, .2), hhR(.05, .09), hhR(.3, .6), 4);
    if (o.pos.y <= o.gy + .2) {
      o.pos.y = o.gy + .3; hhSporeBurst(o); hhShock(o.pos.x, o.gy, o.pos.z, 2.2, false); scene.remove(o.m); scene.remove(o.glow); o.glow.material.dispose();
      const d = Math.hypot(P.pos.x - o.pos.x, P.pos.z - o.pos.z); if (d < 1.5 && Math.abs(P.pos.y - o.gy) < 2.5 && !P.dead) damage(d < .8 ? 5 : 3, 'mob', o.pos.clone());
      HH.stars.splice(i, 1);
    }
    HH.st = st0;
  }
}
function hhStart(e, kind) {
  const h = e.hh; h.act = 0; h.kind = kind; h.done = false;
  h.len = kind === 'slam' ? (typeof c3dOnce === 'function' && e.anim ? c3dOnce(e, 'cast', 2.4) || 2.4 : 2.4) : (typeof c3dOnce === 'function' && e.anim ? c3dOnce(e, 'attack', 1) || 1 : 1);
  if (kind === 'slam') { tone(80, .9, 'sawtooth', .06, 160); sfx('mob', 55); }
}
function hhBoss(e, dt) {
  const h = e.hh, d = MOBDEF[e.type], dist = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z), can = !P.dead && !P.spectator && (game.mode === 'creative' || R().damage && R().hostiles !== false);
  h.hitCd -= dt;
  if (h.phase === 1 && e.hp < d.hp / 2) { h.phase = 2; toast(HH.st.say.rage); if (HH.st.star) hhStarfall(e, 3); sfx('boom'); tone(45, 1.6, 'sawtooth', .08, 90); }
  if (h.act >= 0) {
    h.act += dt; e.vel.x = e.vel.z = 0; hhFace(e); e.atkCd = 0;
    if (!h.done && h.act >= h.len * (h.kind === 'slam' ? .58 : .45)) { h.done = true; if (h.kind === 'slam') { hhRootLine(e); if (h.phase > 1) hhSporeThrow(e, 2); } else hhSporeThrow(e, h.phase > 1 ? 3 : 1); }
    if (h.act >= h.len) { h.act = -1; }
  } else if (can) {
    h.slamT -= dt; h.sporeT -= dt; h.ringT -= dt; h.starT -= dt;
    if (h.phase > 1 && h.ringT <= 0 && dist < 9) { h.ringT = 7 + Math.random() * 3; hhRingStart(e); if (e.anim && typeof c3dOnce === 'function') c3dOnce(e, 'attack', .9); }
    else if (HH.st.star && h.starT <= 0 && dist < 22 && cbSight(e)) { h.starT = (h.phase > 1 ? 5 : 9) + Math.random() * 3; hhStarfall(e, h.phase > 1 ? 5 : 3); if (e.anim && typeof c3dOnce === 'function') c3dOnce(e, 'cast', 1.2); }
    else if (h.slamT <= 0 && dist > 2.5 && dist < 16 && cbSight(e)) { h.slamT = (h.phase > 1 ? 4.5 : 6.5) + Math.random() * 2; hhStart(e, 'slam'); }
    else if (h.sporeT <= 0 && dist > 4 && dist < 20 && cbSight(e)) { h.sporeT = (h.phase > 1 ? 4 : 6) + Math.random() * 2; hhStart(e, 'spore'); }
  }
  // the molten core in its chest: drifting orange sparks, and glowing ember cubes that float up off its body
  const F = e.hhF, chest = F && F.hp ? F.hp : _gkP.set(e.pos.x, e.pos.y + e.h * .62, e.pos.z), heat = (h.phase > 1 ? 2 : 1) * (F && F.beat > .5 ? 2.2 : 1);
  if (Math.random() < dt * 12 * heat) gkFlame(chest.x + hhR(-.15, .15), chest.y + hhR(-.15, .15), chest.z + hhR(-.15, .15), hhR(-.25, .25), hhR(.5, 1.1), hhR(-.25, .25), hhR(.035, .07), hhR(.6, 1.1), HH.st.pal);
  if (Math.random() < dt * (h.phase > 1 ? 16 : 9)) { const a = Math.random() * 6.283, r = hhR(.2, .9); hhMote(e.pos.x + Math.cos(a) * r, e.pos.y + e.h * hhR(.55, .95), e.pos.z + Math.sin(a) * r, hhR(.05, .12), hhR(1.4, 2.6)); }
  if (typeof mobLight === 'function') { const L = Math.max(mobLight(e), .55) * 1.15; HH.L = Math.min(1, mobLight(e) + .15); for (const m of e.mats) { m.color.copy(m.userData.base).multiplyScalar(L); if (e.hurtT > 0) m.color.lerp(_gkC.setRGB(1, .15, .1), .6); } }
}
// ----- how it moves: a heavy body that turns slowly and leans into its stride while the head looks ahead,
// antlers that sway and settle on every footfall, slow deep breaths, feet that thud and kick up dust,
// moss and loose roots hanging from its antlers, chin, arms and waist that swing with it, and an ember heart that beats
// where things grow from, as points on the model's surface in its rest pose (it stands 3.3 tall, facing -z): each is pinned
// to the nearest vertex and follows that vertex as the body moves
const HH_STRANDS = []; // the voxel giant's moss is part of its model
// heart, eyes and feet for each boss are in HH_STY: the Hollowhorn walks on two legs, Nyxhorn on four
const hhDn = a => a instanceof Int16Array ? 1 / 32767 : a instanceof Uint16Array ? 1 / 65535 : a instanceof Int8Array ? 1 / 127 : a instanceof Uint8Array ? 1 / 255 : 1;
// find the rest-pose vertex nearest each point; returns pins that can be skinned on their own each frame
function hhPins(e, pts) {
  const best = pts.map(() => ({ d: 1e9 })), inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), v = new THREE.Vector3();
  e.mesh.updateMatrixWorld(true); inv.copy(e.mesh.matrixWorld).invert();
  e.mesh.traverse(o => { if (!o.isSkinnedMesh) return; const pos = o.geometry.attributes.position, f = pos.normalized ? hhDn(pos.array) : 1; rel.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) { v.set(pos.getX(i) * f, pos.getY(i) * f, pos.getZ(i) * f).applyMatrix4(rel);
      for (let k = 0; k < pts.length; k++) { const q = pts[k], d = (v.x - q[0]) ** 2 + (v.y - q[1]) ** 2 + (v.z - q[2]) ** 2; if (d < best[k].d) best[k] = { d, o, i }; } } });
  return best.map(b => { if (!b.o) return null; const o = b.o, g = o.geometry.attributes, f = g.position.normalized ? hhDn(g.position.array) : 1, wf = g.skinWeight.normalized ? hhDn(g.skinWeight.array) : 1, pin = { o, p: new THREE.Vector3(g.position.getX(b.i) * f, g.position.getY(b.i) * f, g.position.getZ(b.i) * f).applyMatrix4(o.bindMatrix), k: [], w: [] };
    let ws = 0; for (const c of ['getX', 'getY', 'getZ', 'getW']) { const w = g.skinWeight[c](b.i) * wf; if (w > 0) { pin.k.push(g.skinIndex[c](b.i)); pin.w.push(w); ws += w; } }
    pin.w = pin.w.map(w => w / (ws || 1)); return pin; });
}
const _hhT = new THREE.Vector3();
function hhPinAt(pin, out) { out.set(0, 0, 0); const sk = pin.o.skeleton; for (let c = 0; c < pin.k.length; c++) { _hhT.copy(pin.p).applyMatrix4(sk.boneInverses[pin.k[c]]).applyMatrix4(sk.bones[pin.k[c]].matrixWorld); out.addScaledVector(_hhT, pin.w[c]); } return out; }
function hhStrandKit() {
  if (HH.strandGeo) return;
  const a = new THREE.PlaneGeometry(1, 1); a.translate(0, -.5, 0); const b = a.clone(); b.rotateY(Math.PI / 2); HH.strandGeo = hhMerge([a, b]);
  const [c, x] = hhCanvas(32, 128); x.lineCap = 'round';
  for (let i = 0; i < 8; i++) { const px = hhR(5, 27), l = hhR(70, 126), cols = ['#4f6b22', '#6d8a2e', '#3c5218', '#7f9a38', '#5a6e26']; x.strokeStyle = cols[i % 5]; x.lineWidth = hhR(2, 4.5);
    x.beginPath(); x.moveTo(px, 0); for (let y = 10; y < l; y += 10) x.lineTo(px + Math.sin(y * .07 + i) * 2.5 * y / l, y); x.stroke(); x.fillStyle = '#9aae4a'; x.beginPath(); x.arc(px + Math.sin(l * .07 + i) * 2.5, l, 1.6, 0, 6.3); x.fill(); }
  const [r, y] = hhCanvas(32, 128); y.lineCap = 'round';
  for (const [px, w0, l] of [[16, 9, 124], [11, 3.5, 70]]) for (let k = 0; k < 2; k++) { y.strokeStyle = k ? '#5a3a1e' : '#2a170a'; y.beginPath(); y.moveTo(px, 0); for (let q = 0; q <= l; q += 6) { y.lineWidth = Math.max(.8, (w0 - k * 2.5) * (1 - q / l)); y.lineTo(px + Math.sin(q * .09 + px) * 3, q); y.stroke(); y.beginPath(); y.moveTo(px + Math.sin(q * .09 + px) * 3, q); } }
  const mk = (cv) => { const m = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv), alphaTest: .45, side: THREE.DoubleSide }); m.userData.base = new THREE.Color(1, 1, 1); return m; };
  HH.strandMat = [mk(c), mk(r)];
}
function hhBones(e) { if (!e.hhB) { const B = {}; e.mesh.traverse(o => { if (o.isBone && !B[o.name]) B[o.name] = o; }); e.hhB = B; } return e.hhB; }
function hhFxOf(e) {
  if (e.hhF) return e.hhF; const B = hhBones(e); hhStrandKit();
  const y0 = e.mesh.rotation.y; e.mesh.rotation.y = 0; const S = HH_STY[e.type] || HH.st, Q = S.pins, nF = Q.feet.length; const pins = hhPins(e, [Q.heart, ...Q.eyes, ...Q.feet, ...HH_STRANDS.map(s => s[0])]); e.mesh.rotation.y = y0; e.mesh.updateMatrixWorld(true);
  const F = e.hhF = { vy: e.yaw, w: 0, sp: 0, t: Math.random() * 9, ra: 0, rv: 0, pa: 0, pv: 0, fy: Array(nF).fill(0), fv: Array(nF).fill(0), fc: Array(nF).fill(0), dead: 0, str: [], eyeS: S.eyeS / .22, heartPin: pins[0], heart: pins[0] ? hhSprite(S.heart, .8) : null, feet: pins.slice(3, 3 + nF),
    eyes: [1, 2].map(k => pins[k] && { pin: pins[k], s: hhSprite(S.eye, S.eyeS) }).filter(Boolean) };
  HH_STRANDS.forEach(([, len, kind], j) => { const pin = pins[j + 3 + nF]; if (!pin) return; const m = new THREE.Mesh(HH.strandGeo, HH.strandMat[kind]); m.frustumCulled = false; m.scale.set(kind ? .13 : .17, len, kind ? .13 : .17); scene.add(m);
    F.str.push({ pin, len, m, T: new THREE.Vector3(), Tp: new THREE.Vector3(), init: false, tw: Math.random() * 3 }); });
  for (const m of HH.strandMat) if (!e.mats.includes(m)) e.mats.push(m);
  for (const m of e.mats) if (m.emissiveMap && m.userData.ei0 === undefined) m.userData.ei0 = m.emissiveIntensity;
  HH.bosses.add(e); return F;
}
function hhDropFx(e) { const F = e.hhF; if (!F) return; if (F.heart) { scene.remove(F.heart); F.heart.material.dispose(); } for (const y of F.eyes || []) { scene.remove(y.s); y.s.material.dispose(); } for (const s of F.str) scene.remove(s.m); e.hhF = null; HH.bosses.delete(e); }
const hhWrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// the heart: a double beat, slow when calm and quick once it is hurt; the glow in its chest and the sprite beat together
function hhHeart(e, F, dt, alive) {
  const ph = e.hh && e.hh.phase > 1, T = ph ? .85 : 1.5, q = F.t % T, beat = Math.exp(-Math.pow(q / .09, 2)) + .55 * Math.exp(-Math.pow((q - .24) / .09, 2)), fade = alive ? 1 : Math.max(0, 1 - F.dead / 1.6);
  F.beat = beat;
  for (const m of e.mats) if (m.userData.ei0 !== undefined) m.emissiveIntensity = m.userData.ei0 * (.55 + (ph ? 1.1 : .8) * beat) * fade;
  for (const y of F.eyes || []) { hhPinAt(y.pin, y.s.position); y.s.scale.setScalar((.28 + .1 * beat) * (ph ? 1.25 : 1) * (F.eyeS || 1)); y.s.material.opacity = (.75 + .25 * beat) * fade; }
  if (!F.heart) return;
  hhPinAt(F.heartPin, _hhA); _hhA.x -= Math.sin(F.vy) * .06; _hhA.z -= Math.cos(F.vy) * .06; F.heart.position.copy(_hhA); F.hp = F.hp || new THREE.Vector3(); F.hp.copy(_hhA);
  F.heart.scale.setScalar((.75 + .55 * beat) * (ph ? 1.3 : 1)); F.heart.material.opacity = (.5 + .5 * beat) * fade;
}
// moss and roots hang in the world: each tip falls under its own weight, swings, and is held at its length from where it grows
function hhStrands(e, F, dt) {
  const near = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) < 40, h = Math.min(dt, .04);
  for (const s of F.str) {
    hhPinAt(s.pin, _hhA);
    if (!s.init || !near) { s.T.copy(_hhA); s.T.y -= s.len; s.Tp.copy(s.T); s.init = true; }
    else {
      _hhB.subVectors(s.T, s.Tp).multiplyScalar(.965); s.Tp.copy(s.T); s.T.add(_hhB); s.T.y -= 9.8 * h * h;
      _hhB.set(_hhA.x - e.pos.x, 0, _hhA.z - e.pos.z); const l = _hhB.length() || 1; _hhB.multiplyScalar(.3 * s.len / l); _hhB.y = -s.len; _hhB.add(_hhA); s.T.lerp(_hhB, Math.min(1, h * 3));
      _hhB.subVectors(s.T, _hhA); const d = _hhB.length() || 1; s.T.copy(_hhA).addScaledVector(_hhB, s.len / d);
    }
    _hhB.subVectors(s.T, _hhA).normalize(); s.m.position.copy(_hhA); s.m.quaternion.setFromUnitVectors(_hhD, _hhB); _hhQ.setFromAxisAngle(_hhUp, s.tw); s.m.quaternion.multiply(_hhQ);
  }
}
function hhFoot(e, F, k, p) {
  F.fc[k] = .28; F.rv += (k % 2 ? 1 : -1) * .5; F.pv -= .45;
  hhPuffs(p.x, e.pos.y, p.z, 4, 1.4, .38); if (Math.random() < .5) hhBurstDebris(p.x, e.pos.y, p.z, 1, 1.2, 2.5);
  const d = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z), v = Math.max(0, 1 - d / 18);
  if (v > 0) { game.shake = Math.max(game.shake || 0, .22 * v); tone(hhR(38, 46), .24, 'sine', .07 * v, 26); }
}
function hhMotion(e, dt) {
  const F = hhFxOf(e), B = hhBones(e), h = e.hh || {}; F.t += dt;
  // a heavy body turns slowly; the head and neck lead the turn
  const dy = hhWrap(e.yaw - F.vy), mx = (h.act >= 0 ? 3.2 : 2.1) * dt, st = Math.max(-mx, Math.min(mx, dy * Math.min(1, dt * 5)));
  F.vy = hhWrap(F.vy + st); F.w += (st / Math.max(dt, 1e-4) - F.w) * Math.min(1, dt * 6); e.mesh.rotation.y = F.vy; e.mesh.updateMatrixWorld(true);
  F.sp += (Math.hypot(e.vel.x, e.vel.z) - F.sp) * Math.min(1, dt * 5);
  const right = _hhA.set(Math.cos(F.vy), 0, -Math.sin(F.vy)).clone(), fwd = _hhB.set(-Math.sin(F.vy), 0, -Math.cos(F.vy)).clone(), lead = Math.max(-.9, Math.min(.9, hhWrap(e.yaw - F.vy)));
  c3dTurn(B.Neck, _hhUp, lead * .35); c3dTurn(B.Head, _hhUp, lead * .45);
  // it leans into its stride and banks into turns, and breathes slow and deep, quick and heavy once hurt
  const ph = h.phase > 1, br = Math.sin(F.t * (ph ? 3.4 : 1.8));
  c3dTurn(B.Spine1, right, -Math.min(.13, F.sp * .035)); c3dTurn(B.Spine1, fwd, Math.max(-.12, Math.min(.12, -F.w * .07)));
  c3dTurn(B.Spine2, right, br * (ph ? .045 : .03)); c3dTurn(B.LeftArm, fwd, -br * .03); c3dTurn(B.RightArm, fwd, br * .03);
  // feet: a thud, a puff of dust and a small shake each time one plants
  for (let k = 0; k < F.feet.length; k++) { const f = F.feet[k]; F.fc[k] -= dt; if (!f) continue; hhPinAt(f, _gkV); const y = _gkV.y - e.pos.y, v = (y - F.fy[k]) / Math.max(dt, 1e-4);
    if (F.fv[k] < -.3 && v > -.05 && y < .3 && F.sp > .3 && F.fc[k] <= 0) hhFoot(e, F, k, _gkV); F.fy[k] = y; F.fv[k] = v; }
  // antlers: a heavy spring on the head that lags the turns, swings with each step and settles
  const tr = Math.max(-.2, Math.min(.2, -F.w * .1)) + .03 * Math.sin(F.t * .9), tp = .02 * Math.sin(F.t * .7 + 1);
  F.rv += (55 * (tr - F.ra) - 6 * F.rv) * dt; F.ra += F.rv * dt; F.pv += (55 * (tp - F.pa) - 6 * F.pv) * dt; F.pa += F.pv * dt;
  c3dTurn(B.Neck, fwd, F.ra * .4); c3dTurn(B.Head, fwd, F.ra * .6); c3dTurn(B.Head, right, F.pa);
  e.mesh.updateMatrixWorld(true); hhHeart(e, F, dt, true); hhStrands(e, F, dt);
}
// after death the ember fades and the moss keeps swinging on the falling body until it is gone
function hhAfter(dt) {
  for (const e of [...HH.bosses]) { if (!e.mesh || !e.mesh.parent) { hhDropFx(e); continue; } if (mobs.includes(e) && e.hp > 0) continue; HH.st = HH_STY[e.type] || HH.st;
    const F = e.hhF; F.dead += dt; F.t += dt; e.mesh.updateMatrixWorld(true); hhHeart(e, F, dt, false); hhStrands(e, F, dt); }
}
const _hhHurt = hurtMob;
hurtMob = function (e, dmg, from) {
  const r = _hhHurt(e, dmg, from);
  if (hhIs(e.type) && e.hh && e.hp > 0 && e.hh.act < 0 && e.hh.hitCd <= 0 && dmg >= 4 && typeof c3dOnce === 'function') { e.hh.hitCd = 3; c3dOnce(e, 'hit', .7); }
  return r;
};
const _hhModel = mobModel;
mobModel = function (type) { if (!hhIs(type)) return _hhModel(type); return (typeof c3dMake === 'function' && c3dMake(type)) || cbHuman(type); };
const _gkUpdateMobs = updateMobs;
updateMobs = function (dt) {
  for (const e of mobs.slice()) if (e.type === 'goat_king') removeMob(e); // never left over from an older version
  const busy = mobs.filter(e => e.hh && e.hh.act >= 0);
  for (const e of busy) mobs.splice(mobs.indexOf(e), 1); // it stands its ground while it acts, the clip carries it
  _gkUpdateMobs(dt);
  for (const e of busy) if (e.hp > 0 && e.mesh.parent) { mobs.push(e); e.mesh.position.copy(e.pos); e.mesh.rotation.y = e.yaw; if (e.anim) { e.anim.atkT -= dt; e.anim.mixer.update(dt); } }
  for (const e of mobs) if (hhIs(e.type)) { hhSetup(e); if (e.mesh && e.anim) hhMotion(e, dt); hhBoss(e, dt); }
  hhAfter(dt);
  if (!game.w) return;
  gkSanctums(dt); gksTick(dt); hhRings(dt); hhRoots(dt); hhSpores(dt); hhStars(dt); gkFxTick(dt);
};
// the throne halls and the entrance: rune circle and green fire on the braziers
function gkSanctums(dt) {
  const w = game.w; if (!w._dg) return;
  for (const site of w._dg.values()) {
    if (!site || !site.king) continue;
    const near = Math.hypot(P.pos.x - site.hall[0], P.pos.z - site.hall[2]) < 48 && Math.abs(P.pos.y - site.hall[1]) < 30;
    if (!near || !w.loaded(site.hall[0], site.hall[2]) || dgCleared(site)) { gkDropCircle(site.id); continue; }
    const c = gkCircle(site); c.t += dt; c.m.rotation.z = c.t * .12; c.m.material.opacity = .55 + .25 * Math.sin(c.t * 2.1);
    for (const b of site.fires) if (Math.random() < dt * 22) gkFlame(b[0] + .3 + Math.random() * .4, b[1] + .9, b[2] + .3 + Math.random() * .4, (Math.random() - .5) * .3, .8 + Math.random() * .8, (Math.random() - .5) * .3, .12 + Math.random() * .1, .5 + Math.random() * .4);
  }
}
const _gkLoad = cbLoadData;
cbLoadData = function (x) {
  _gkLoad(x); for (const o of HH.spores) { scene.remove(o.m); scene.remove(o.glow); } HH.spores.length = 0; HH.rings.length = 0; for (const r of HH.roots) scene.remove(r.m); HH.roots.length = 0;
  for (const o of [...HH.decals, ...HH.shocks]) { scene.remove(o.m); if (o.flash) scene.remove(o.flash); } HH.decals.length = HH.shocks.length = 0; for (const e of [...HH.bosses]) hhDropFx(e);
  for (const id of [...GK.circles.keys()]) gkDropCircle(id); if (HM.life) HM.life.fill(0); for (const o of [GK.fx, GK.dust]) if (o) { o.life.fill(0); o.A.fill(0); o.live = 1; } if (HD.life) HD.life.fill(0);
};
// ===== The two stone wolves at the mouth of the Hollowhorn's crypts =====
// Its hunting hounds, carved in weathered, moss-patched granite, sitting up on their pedestals either side of the path and
// facing out across the forecourt. Nothing on them moves but the eyes and the head: walk near and their amber eyes light,
// and their heads turn slowly after you, within a limit, as you pass. Leave or get behind them and they settle back.
const GKS = new Map(), _gksA = new THREE.Vector3(), _gksUp = new THREE.Vector3(0, 1, 0), GKS_EYE = new THREE.Color(1, .62, .22);
function gksMake(at, yaw) {
  const o = typeof c3dMake === 'function' && c3dMake('stone_wolf'); if (!o) return null;
  const st = { pos: new THREE.Vector3(...at), h: 2, base: yaw, o, wake: 0, awake: false, look: [0, 0] };
  o.g.position.copy(st.pos); o.g.rotation.y = yaw; scene.add(o.g);
  const a = o.anim; if (a.mixer.stopAllAction) a.mixer.stopAllAction(); a.mixer.update(0);
  o.g.updateMatrixWorld(true); st.qh = a.bones.head && a.bones.head.quaternion.clone(); st.qn = a.bones.neck && a.bones.neck.quaternion.clone();
  for (const m of o.mats) if (m.emissive) m.emissive.setRGB(0, 0, 0);
  return st;
}
function gksDrop(id) { const l = GKS.get(id); if (!l) return; for (const st of l) { scene.remove(st.o.g); st.o.mats.forEach(m => m.dispose()); } GKS.delete(id); }
function gksTick(dt) {
  const w = game.w; if (!w || !w._dg) return;
  for (const site of w._dg.values()) {
    if (!site || !site.statues || !site.statues.length) continue;
    const near = Math.hypot(P.pos.x - site.sx, P.pos.z - site.sz) < 70;
    if (!near || !w.loaded(site.sx, site.sz)) { gksDrop(site.id); continue; }
    let l = GKS.get(site.id); if (!l) { l = site.statues.map(at => gksMake(at, Math.PI / 2)).filter(Boolean); if (!l.length) continue; GKS.set(site.id, l); }
    const asleep = false;
    for (const st of l) gksOne(st, dt, asleep);
  }
}
function gksOne(st, dt, asleep) {
  const o = st.o, a = o.anim, dx = P.pos.x - st.pos.x, dz = P.pos.z - st.pos.z, dist = Math.hypot(dx, dz);
  const toP = Math.atan2(-dx, -dz), rel = Math.atan2(Math.sin(toP - st.base), Math.cos(toP - st.base)); // where you are, from the way it faces
  const see = !P.dead && !P.spectator && !asleep && Math.abs(P.pos.y - st.pos.y) < 12;
  const want = see && (st.awake ? dist < 22 && Math.abs(rel) < 2 : dist < 15 && Math.abs(rel) < 1.6);
  if (want !== st.awake) { st.awake = want; if (want) { tone(55, .9, 'sawtooth', .035, 40); if (!GK.told.guards) { GK.told.guards = 1; toast('The stone wolves\' eyes follow you'); } } }
  st.wake += ((st.awake ? 1 : 0) - st.wake) * Math.min(1, dt * (st.awake ? 1.5 : .8));
  // the head eases toward you, never past .8 of a turn either way or .3 up and down, at a slow stone pace
  const ty = st.awake ? Math.max(-.8, Math.min(.8, rel)) : 0, tp = st.awake ? Math.max(-.3, Math.min(.3, Math.atan2(P.pos.y + 1.6 - (st.pos.y + 1.8), Math.max(1, dist)))) : 0;
  const ease = (cur, to) => { const d = to - cur, mx = .7 * dt; return cur + Math.max(-mx, Math.min(mx, d * Math.min(1, dt * 2.2))); };
  st.look[0] = ease(st.look[0], ty); st.look[1] = ease(st.look[1], tp);
  const B = a.bones; if (st.qh) B.head.quaternion.copy(st.qh); if (st.qn) B.neck.quaternion.copy(st.qn); o.g.updateMatrixWorld(true);
  const yaw = st.base + st.look[0]; _gksA.set(Math.cos(yaw), 0, -Math.sin(yaw));
  if (typeof c3dTurn === 'function' && B.head) { if (B.neck) c3dTurn(B.neck, _gksUp, st.look[0] * .35); c3dTurn(B.head, _gksUp, st.look[0] * (B.neck ? .65 : 1)); o.g.updateMatrixWorld(true); c3dTurn(B.head, _gksA, st.look[1]); }
  // stone in the world's light; only the eyes (the model's own glow map) light up, amber
  const L = (typeof mobLight === 'function' ? Math.max(mobLight(st) || 0, .25) : 1) * 1.1;
  for (const m of o.mats) { m.color.copy(m.userData.base).multiplyScalar(L); if (m.emissive) m.emissive.copy(GKS_EYE).multiplyScalar(.04 + 1.1 * st.wake); }
  // you can't walk through a statue
  if (dist < .75 && P.pos.y > st.pos.y - 1 && P.pos.y < st.pos.y + 2) { const k = (.75 - dist) / (dist || 1); P.pos.x += dx * k; P.pos.z += dz * k; }
}
const _gksLoad = cbLoadData;
cbLoadData = function (x) { _gksLoad(x); for (const id of [...GKS.keys()]) gksDrop(id); };
// ===== Creative mode: a pause-menu button that takes you to the nearest G.O.A.T. crypt, for testing =====
// Each press goes to the next crypt out from where you are. You land on the field in front of the two guardians.
function gkKingSites() {
  const w = game.w, rx0 = Math.floor(P.pos.x / DG.size), rz0 = Math.floor(P.pos.z / DG.size), out = [];
  for (let a = -10; a <= 10; a++) for (let b = -10; b <= 10; b++) { const s = dgSite(w, rx0 + a, rz0 + b); if (s && s.king) out.push(s); }
  return out.sort((p, q) => Math.hypot(p.sx - P.pos.x, p.sz - P.pos.z) - Math.hypot(q.sx - P.pos.x, q.sz - P.pos.z));
}
function gkGoKing() {
  const all = gkKingSites(); if (!all.length) { toast('No G.O.A.T. crypt within 1,600 blocks'); return; }
  const fresh = all.filter(s => !GK.visited || !GK.visited.has(s.id)); if (!fresh.length) GK.visited.clear();
  const s = (fresh.length ? fresh : all)[0]; (GK.visited || (GK.visited = new Set())).add(s.id);
  const x = s.sx - 7 + .5, z = s.sz + .5;
  $('pause').classList.add('hide'); game.state = 'loading'; $('loading').classList.remove('hide'); $('loadTxt').textContent = 'Travelling to a G.O.A.T. crypt';
  P.pos.set(x, WH, z); P.vel.set(0, 0, 0);
  const step = () => {
    stream(x, z, 30); const p = streamDone(x, z); $('loading').querySelector('i').style.width = Math.round(p * 100) + '%';
    if (p < 1) return requestAnimationFrame(step);
    let y = game.w.topAt(Math.floor(x), Math.floor(z)) + 1; while (y < WH - 2 && (isOpq(game.w.get(Math.floor(x), y, Math.floor(z))) || isOpq(game.w.get(Math.floor(x), y + 1, Math.floor(z))))) y++;
    P.pos.set(x, y + .01, z); P.vel.set(0, 0, 0); P.peakY = P.pos.y; P.yaw = -Math.PI / 2; P.pitch = 0;
    $('loading').classList.add('hide'); game.state = 'pause'; resume();
    toast('The crypt stairs are just past the two guardians. Press again for the next crypt');
  };
  step();
}
// the same for Nyxhorn: a button that takes you to the doors of the nearest star gate temple
function gkGoNyx() {
  const w = game.w, RG = typeof COSMIC_RG === 'number' ? COSMIC_RG : 448, rx0 = Math.floor(P.pos.x / RG), rz0 = Math.floor(P.pos.z / RG), all = [];
  for (let a = -8; a <= 8; a++) for (let b = -8; b <= 8; b++) { const s = sgSite(w, rx0 + a, rz0 + b); if (s) all.push(s); }
  if (!all.length) { toast('No star gate temple within 3,500 blocks'); return; }
  all.sort((p, q) => Math.hypot(p.door[0] - P.pos.x, p.door[1] - P.pos.z) - Math.hypot(q.door[0] - P.pos.x, q.door[1] - P.pos.z));
  const fresh = all.filter(s => !GK.nyxSeen || !GK.nyxSeen.has(s.id)); if (!fresh.length) GK.nyxSeen.clear();
  const s = (fresh.length ? fresh : all)[0]; (GK.nyxSeen || (GK.nyxSeen = new Set())).add(s.id);
  const x = s.door[0] + .5, z = s.door[1] + .5;
  $('pause').classList.add('hide'); game.state = 'loading'; $('loading').classList.remove('hide'); $('loadTxt').textContent = 'Travelling to a star gate temple';
  P.pos.set(x, WH, z); P.vel.set(0, 0, 0);
  const step = () => {
    stream(x, z, 30); const p = streamDone(x, z); $('loading').querySelector('i').style.width = Math.round(p * 100) + '%';
    if (p < 1) return requestAnimationFrame(step);
    let y = game.w.topAt(Math.floor(x), Math.floor(z)) + 1; while (y < WH - 2 && (isOpq(game.w.get(Math.floor(x), y, Math.floor(z))) || isOpq(game.w.get(Math.floor(x), y + 1, Math.floor(z))))) y++;
    P.pos.set(x, y + .01, z); P.vel.set(0, 0, 0); P.peakY = P.pos.y; P.yaw = s.ry; P.pitch = 0;
    $('loading').classList.add('hide'); game.state = 'pause'; resume();
    toast('Nyxhorn waits inside. Walk in to wake it. Press again for the next temple');
  };
  step();
}
const _gkPause = pauseGame;
pauseGame = function () {
  const r = _gkPause.apply(this, arguments); let b = $('bGoKing');
  if (!b) { b = document.createElement('button'); b.className = 'btn'; b.id = 'bGoKing'; b.textContent = 'Go to a G.O.A.T. crypt'; b.onclick = gkGoKing; const after = $('bResume'); after.parentNode.insertBefore(b, after.nextSibling); }
  b.classList.toggle('hide', game.mode !== 'creative');
  let n = $('bGoNyx'); if (!n) { n = document.createElement('button'); n.className = 'btn'; n.id = 'bGoNyx'; n.textContent = 'Go to Nyxhorn (star gate)'; n.onclick = gkGoNyx; b.parentNode.insertBefore(n, b.nextSibling); }
  n.classList.toggle('hide', game.mode !== 'creative'); return r;
};
