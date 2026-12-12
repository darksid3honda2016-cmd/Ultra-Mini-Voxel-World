// ===== Extra effects: corner shading (screen-space ambient occlusion, PC Ultra) and falling leaves (phone and PC) =====
const FX = { dRT: null, aoRT: null, w: 0, h: 0, sc: null, cam: null, q: null, mat: null, blank: null, lv: null };
// Corner shading: the terrain's depth is drawn at half size, then each pixel looks at six pairs of neighbours. A flat
// surface leans one way on one side and the other way on the other, so only creases and corners (both sides nearer) darken.
function fxSsao(cu) {
  if (!FX.blank) { FX.blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat); FX.blank.needsUpdate = true; }
  const on = PCQ && settings.ssao === true; cu.aoOn.value = on ? 1 : 0; cu.aoT.value = on && FX.aoRT ? FX.aoRT.texture : FX.blank; if (!on) return;
  const cv = renderer.domElement, w = Math.max(1, (cv.width || 2) >> 1), h = Math.max(1, (cv.height || 2) >> 1);
  if (w !== FX.w || h !== FX.h) {
    for (const r of [FX.dRT, FX.aoRT]) if (r) r.dispose();
    FX.dRT = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat });
    FX.aoRT = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false }); FX.w = w; FX.h = h; cu.aoT.value = FX.aoRT.texture;
  }
  if (!FX.mat) {
    FX.mat = new THREE.ShaderMaterial({ uniforms: { d: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, ps: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
      fragmentShader: `#include <packing>
uniform sampler2D d;uniform vec2 px;uniform vec2 nf;uniform vec2 ps;varying vec2 vU;
float lz(vec2 u){float z=unpackRGBAToDepth(texture2D(d,u));return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}
void main(){float z=unpackRGBAToDepth(texture2D(d,vU));if(z>.9999){gl_FragColor=vec4(1.0);return;}float z0=nf.x*nf.y/(nf.y-z*(nf.y-nf.x));
float r=.85/z0;float a0=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453)*3.1416;float occ=0.0;
for(int i=0;i<6;i++){float an=a0+float(i)*.5236;float rr=r*(.35+.65*fract(float(i)*.618+a0));vec2 o=vec2(cos(an),sin(an))*ps*rr;o=max(abs(o),px*1.5)*sign(o);
float a=z0-lz(vU+o),b=z0-lz(vU-o);float cr=a+b;occ+=smoothstep(.015*z0+.02,.25+.02*z0,cr)*(1.0-smoothstep(1.2,2.4,max(a,b)));}
gl_FragColor=vec4(vec3(1.0-min(occ/6.0*1.25,.7)),1.0);}` });
    FX.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); FX.sc = new THREE.Scene(); FX.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), FX.mat); FX.q.frustumCulled = false; FX.sc.add(FX.q);
  }
  const ac = renderer.autoClear, cc = renderer.getClearColor(new THREE.Color()).getHex(), ca = renderer.getClearAlpha(), lm = camera.layers.mask;
  renderer.setRenderTarget(FX.dRT); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.autoClear = false;
  scene.overrideMaterial = matShT; camera.layers.set(1); renderer.render(scene, camera);
  scene.overrideMaterial = matShM; camera.layers.set(2); renderer.render(scene, camera);
  scene.overrideMaterial = null; camera.layers.mask = lm; renderer.autoClear = ac; renderer.setClearColor(cc, ca);
  const u = FX.mat.uniforms, e = camera.projectionMatrix.elements; u.d.value = FX.dRT.texture; u.px.value.set(1 / w, 1 / h); u.nf.value.set(camera.near, camera.far); u.ps.value.set(e[0] * .5, e[5] * .5);
  renderer.setRenderTarget(FX.aoRT); renderer.render(FX.sc, FX.cam);
}
// Falling leaves: small flakes let go from the underside of leaf blocks near the player and flutter down on the wind.
const fxLeafOn = () => settings.leaves !== undefined ? settings.leaves : !MOBILE;
function fxLeaves(dt, cp) {
  const w = typeof game !== 'undefined' && game.w; if (!w || !scene) return;
  if (!FX.lv) {
    const N = MOBILE ? 24 : 56, geo = new THREE.PlaneGeometry(.13, .09), m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: true }), N);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; const c = new THREE.Color(), z = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < N; i++) { m.setMatrixAt(i, z); m.setColorAt(i, c.setRGB(.4, .6, .3)); }
    scene.add(m); FX.lv = { m, N, p: Array.from({ length: N }, () => ({ life: 0 })), t: 0, mat: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), v: new THREE.Vector3(), e: new THREE.Euler(), c };
  }
  const L = FX.lv, on = fxLeafOn(); L.m.visible = on; if (!on) return;
  L.t += dt * (MOBILE ? 6 : 14) * (.5 + UNI.uWind.value);
  while (L.t >= 1) { L.t -= 1; // try one spot: a column near the player, looking down for a leaf block with air under it
    const x = Math.floor(cp.x + (Math.random() - .5) * 24), z = Math.floor(cp.z + (Math.random() - .5) * 24), y0 = Math.floor(cp.y) + 12;
    for (let y = y0; y > y0 - 18; y--) { const b = BLOCKS[w.get(x, y, z)]; if (!b || b.key === 'air') continue;
      if (/leaves|foliage/.test(b.key) && !isOpq(w.get(x, y - 1, z))) { const i = L.p.findIndex(a => a.life <= 0); if (i < 0) break;
        const a = L.p[i], av = tileAvg[b.faces[2]] || [90, 140, 70]; Object.assign(a, { x: x + Math.random(), y: y - .05, z: z + Math.random(), life: 9, ph: Math.random() * 6.28, sp: .6 + Math.random() * .5, ground: 0 });
        L.c.setRGB(av[0] / 255, av[1] / 255, av[2] / 255).multiplyScalar(.8 + Math.random() * .35); L.m.setColorAt(i, L.c); L.m.instanceColor.needsUpdate = true; }
      break; } }
  const wd = UNI.uWindDir.value, ws = .3 + UNI.uWind.value * 1.4;
  for (let i = 0; i < L.N; i++) { const a = L.p[i]; if (a.life <= 0) { if (a.was) { L.mat.makeScale(0, 0, 0); L.m.setMatrixAt(i, L.mat); a.was = false; } continue; }
    a.was = true; a.life -= dt; a.ph += dt * 3 * a.sp;
    if (!a.ground) { const nx = a.x + (wd.x * ws + Math.sin(a.ph) * .5) * dt, ny = a.y - .55 * a.sp * dt, nz = a.z + (wd.y * ws + Math.cos(a.ph * .8) * .5) * dt;
      if (isOpq(w.get(Math.floor(nx), Math.floor(ny - .03), Math.floor(nz)))) { a.ground = 1; a.y = Math.floor(ny - .03) + 1.01; a.life = Math.min(a.life, 2.5); } else { a.x = nx; a.y = ny; a.z = nz; } }
    const k = Math.min(1, a.life / .8); L.e.set(a.ground ? -1.5708 : Math.sin(a.ph) * .9, a.ph * .6, a.ground ? 0 : Math.cos(a.ph * 1.3) * .7);
    L.mat.compose(L.v.set(a.x, a.y, a.z), L.q.setFromEuler(L.e), L.s.setScalar(k)); L.m.setMatrixAt(i, L.mat); }
  L.m.instanceMatrix.needsUpdate = true;
}
