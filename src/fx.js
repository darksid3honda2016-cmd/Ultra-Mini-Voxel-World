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

// ===== Block Shatter pieces: each little cube is a real cut of the broken block's own texture (at the current pack's
// resolution), lit like the world (sky, sun with shadows, torch and coloured light). On PC with the HD or Realistic pack
// the pieces also get the pack's bumps and gloss, and they cast shadows. Phone keeps them lit and textured but cheap.
let SD = null;
const SD_VS = `attribute vec4 iA;attribute vec4 iB;attribute vec4 iC;uniform vec3 uLC[16];uniform mat4 uShadowMat;uniform vec3 uSunDir;
varying vec2 vF;varying vec3 vN;varying vec3 vT;varying vec3 vB;varying vec4 vSP;varying vec3 vWp;varying vec3 vTorch;varying float vSky;varying float vTile;varying vec4 vR;varying float vShade;
void main(){mat3 m3=mat3(modelMatrix*instanceMatrix);vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.0);vec3 an=abs(normal);
vec2 f;vec3 ta;vec3 ba;if(an.y>.5){f=position.xz;ta=vec3(1,0,0);ba=vec3(0,0,1);}else if(an.x>.5){f=position.zy;ta=vec3(0,0,1);ba=vec3(0,1,0);}else{f=position.xy;ta=vec3(1,0,0);ba=vec3(0,1,0);}
vF=f+.5;vN=normalize(m3*normal);vT=normalize(m3*ta);vB=normalize(m3*ba);bool top=normal.y>.5;vTile=top?iA.x:iA.y;vR=vec4(top?iC.xy:iA.zw,iB.x,0.0);
vSky=iB.y;float hu=floor(iB.z);float bl=iB.z-hu;vTorch=(hu<.5?vec3(1.0,.74,.42):uLC[int(hu)])*bl*1.12;vShade=iC.z;
vWp=wp.xyz;vSP=uShadowMat*vec4(wp.xyz+vN*.06,1.0);gl_Position=projectionMatrix*viewMatrix*wp;}`;
const SD_FS = `uniform sampler2D map;uniform sampler2D nrmMap;uniform sampler2D pbrMap;uniform vec3 uSky;uniform vec3 uSunCol;uniform vec3 uSunDir;uniform float uMin;uniform float uReal;
uniform sampler2D uShadowMap;uniform float uShadowOn;uniform float uShadowSize;uniform float uShadowBias;uniform sampler2D uGlowMap;uniform float uTime;
varying vec2 vF;varying vec3 vN;varying vec3 vT;varying vec3 vB;varying vec4 vSP;varying vec3 vWp;varying vec3 vTorch;varying float vSky;varying float vTile;varying vec4 vR;varying float vShade;
#include <packing>
float sTap(vec2 c,float z){return step(z-uShadowBias,unpackRGBAToDepth(texture2D(uShadowMap,c)));}
float shadow(){if(uShadowOn<.5)return 1.0;vec3 p=vSP.xyz;if(p.x<.002||p.x>.998||p.y<.002||p.y>.998||p.z>=1.0)return 1.0;
vec2 st=p.xy*uShadowSize-.5;vec2 b=floor(st);vec2 f=st-b;vec2 c=(b+.5)/uShadowSize;float px=1.0/uShadowSize;
return mix(mix(sTap(c,p.z),sTap(c+vec2(px,0),p.z),f.x),mix(sTap(c+vec2(0,px),p.z),sTap(c+vec2(px,px),p.z),f.x),f.y);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.0,1.0);}
void main(){float t=floor(vTile+.5);vec2 o=vec2(mod(t,16.0),15.0-floor(t/16.0));
vec2 lu=clamp(vec2(vR.x+vF.x*vR.z,1.0-vR.y-(1.0-vF.y)*vR.z),.004,.996);vec2 uv=(o+lu)/16.0;
vec4 c=texture2D(map,uv);if(c.a<.4)discard;c.rgb*=vShade;vec3 n=normalize(vN);float pR=.85;
#ifdef PBR
vec3 nm=texture2D(nrmMap,uv).xyz*2.0-1.0;n=normalize(vT*nm.x+vB*nm.y+n*max(nm.z,.05));vec4 pm=texture2D(pbrMap,uv);pR=pm.r;c.rgb*=mix(1.0,pm.b,.7);
#endif
float sh=shadow();float sv=smoothstep(.45,.95,vSky);float hemi=.62+.38*(n.y*.5+.5);
vec3 L=max(uSky*vSky*hemi+uSunCol*max(dot(n,uSunDir),0.0)*sv*sh,vTorch);L=max(L,vec3(uMin));vec3 col=c.rgb*L;
vec3 e=texture2D(uGlowMap,uv).rgb;float dk=1.0-clamp(dot(L,vec3(.333))*1.5,0.0,1.0);col+=e*(.3+dk*1.5)*(.85+.15*sin(uTime*2.0+vWp.x*3.0));
vec3 vd=normalize(cameraPosition-vWp);float gl=mix(256.0,6.0,pR);col+=uSunCol*pow(max(dot(n,normalize(uSunDir+vd)),0.0),gl)*(gl+8.0)/80.0*(1.0-pR)*sv*sh*.6;
float l=dot(col,vec3(.2126,.7152,.0722));col=max(mix(vec3(l),col,1.32-.12*uReal),0.0);
if(uReal>.5){col=mix(col,col*vec3(.84,.88,1.16)+vec3(.006,.004,.016),(1.0-smoothstep(.0,.38,l))*.6);col*=mix(vec3(1.0),vec3(1.05,1.01,.94),smoothstep(.45,1.2,l)*.6);}
gl_FragColor=vec4(aces(col*(.98+.06*uReal)),1.0);}`;
function fxShards() {
  if (SD || !scene || !matO) return SD;
  const N = MOBILE ? 1200 : 3000, u = matO.uniforms, g = new THREE.InstancedBufferGeometry().copy(new THREE.BoxGeometry(1, 1, 1));
  const A = new Float32Array(N * 4), Bv = new Float32Array(N * 4), C = new Float32Array(N * 4);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(Bv, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4));
  const uni = { map: u.map, nrmMap: u.nrmMap, pbrMap: u.pbrMap }; for (const k of ['uLC', 'uShadowMat', 'uSunDir', 'uSky', 'uSunCol', 'uMin', 'uReal', 'uShadowMap', 'uShadowOn', 'uShadowSize', 'uShadowBias', 'uGlowMap', 'uTime']) uni[k] = UNI[k];
  const mat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: SD_VS, fragmentShader: SD_FS });
  const m = new THREE.InstancedMesh(g, mat, N); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.layers.enable(3);
  const z0 = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) m.setMatrixAt(i, z0); scene.add(m);
  const dm = new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}', fragmentShader: '#include <packing>\nvoid main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}' });
  SD = { m, N, mat, dm, A, Bv, C, p: Array.from({ length: N }, () => ({ life: 0 })), i: 0, live: false, cur: undefined, mat4: null, q: new THREE.Quaternion(), s: new THREE.Vector3(), v: new THREE.Vector3() };
  SD.mat = new THREE.Matrix4(); SD.smat = mat; return SD;
}
// keep the pieces' look in step with the texture pack (PC: bumps and gloss when the pack has them)
function fxShardSync() { if (SD.cur === TP.cur) return; SD.cur = TP.cur; SD.smat.defines = matO.defines.PBR ? { PBR: 1 } : {}; SD.smat.needsUpdate = true; }
// light where the block was: open sky, and the strongest nearby torch or coloured light (hue slot + brightness)
function fxShardLight(x, y, z) {
  const w = game.w; let sk = 0, bl = 0, hu = 0; if (!w) return [1, 0];
  for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 0, 0]]) sk = Math.max(sk, w.skyAt(x + dx, y + dy, z + dz));
  if (w.lights) for (const e of w.lights.values()) { const ax = e.x - x - .5, ay = e.y - y - .5, az = e.z - z - .5; if (Math.abs(ax) > e.s || Math.abs(ay) > e.s || Math.abs(az) > e.s) continue; const d = Math.hypot(ax, ay, az); if (d < e.s && 1 - d / e.s > bl) { bl = 1 - d / e.s; hu = e.h || 0; } }
  return [sk, Math.min(bl, .99) + hu];
}
