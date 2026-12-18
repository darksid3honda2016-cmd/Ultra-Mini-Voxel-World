// ===== Rendering, sky, particles, audio =====
const MOBILE = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
let renderer, scene, camera, matO, matW, matG, matS, matSN, shadowRT, shadowCam, matShT, matShM, shadowN = 0, atlasTex, sky, sunS, moonS, stars, clouds, rain, selBox, crackMesh, crackTex = [], vm, hemi, dirL;
const EDITION = typeof UMV_EDITION === 'string' ? UMV_EDITION : 'phone', PCQ = EDITION === 'pc' && !MOBILE;
// Vivid look (always on): sun and moon shadows from a shadow map, directional sun light with a sky ambient,
// tone mapping with a little extra colour, sun-tinted fog and reflective water.
const SHQ = { size: PCQ ? 4096 : MOBILE ? 1024 : 2048, half: PCQ ? 96 : MOBILE ? 46 : 64, every: MOBILE ? 2 : 1 };
// ores glow in the dark: each ore's tile, the colour of its flecks, and the colour it glows
const ORE_GLOW = [['coal_ore', '#1d1c1c', '#ffae5a'], ['copper_ore', '#e08a3a', '#ff9a4a'], ['tin_ore', '#9cbcff', '#a8c4ff'], ['iron_ore', '#d8b49a', '#ffc2a0'], ['glow_ore', '#5ee87c', '#3cff6a'], ['amethyst_ore', '#b07cff', '#c58aff'], ['gold_ore', '#ffd04a', '#ffc832'], ['silver_ore', '#e6eef6', '#dff2ff'], ['stardust_ore', '#a070ff', '#c08aff'], ['voidheart_ore', '#6ad8ff', '#5ae8ff'], ['voidsteel_ore', '#8a5cf0', '#b46cff'], ['magma', '#ffa53a', '#ff6a1a']];
const oreV = h => { const c = new THREE.Color(h); return new THREE.Vector3(c.r, c.g, c.b); };
const OREN = ORE_GLOW.length + CRYS.length + GEMS.length + GIANT.length;
const UNI = { uEdge: { value: 200 }, uTexRes: { value: 32 }, uOreT: { value: ORE_GLOW.map(o => BLOCKS[B[o[0]]].faces[0]).concat(CRYS.map(c => tile('crys_' + c[0]))).concat(GEMS.map(c => tile('crys_' + c[0]))).concat(GIANT.map(g => tile('giant_' + g[0]))) }, uOreR: { value: ORE_GLOW.map(o => oreV(o[1])) }, uOreC: { value: ORE_GLOW.map(o => oreV(o[2])) }, uSky: { value: new THREE.Color(1, 1, 1) }, uMin: { value: .03 }, uHeldPos: { value: new THREE.Vector3() }, uHeld: { value: 0 }, uFog: { value: new THREE.Color() }, uFogNear: { value: 40 }, uFogFar: { value: 80 }, uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSkyTop: { value: new THREE.Color() }, uShadowMap: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowSize: { value: SHQ.size }, uShadowBias: { value: .0006 }, uReal: { value: 0 },
  uWind: { value: .4 }, uPlayer: { value: new THREE.Vector3(0, -999, 0) }, uWindDir: { value: new THREE.Vector2(.8, .6) }, uWet: { value: 0 }, uRainNow: { value: 0 }, uSeaCol: { value: new THREE.Color(1, 1, 1) }, uSeaAmt: { value: 0 }, uSnow: { value: 0 }, uDry: { value: 0 }, uIce: { value: 0 }, uGrT: { value: new THREE.Vector3(tile('grass_top'), tile('grass_side'), tile('tallgrass')) }, uSwayOn: { value: 1 },
  uLeafA: { value: tile('leaves') }, uLeafB: { value: tile('pine_leaves') }, uTorchT: { value: tile('torch') }, uFireT: { value: tile('fire') }, uSeaT: { value: tile('seagrass') }, uLeafT: { value: new Array(12).fill(-9) }, uLushT: { value: new THREE.Vector3(-9, -9, -9) }, uTrail: { value: null }, uTrailO: { value: new THREE.Vector3(0, 0, 64) }, uLushFar: { value: 40 }, uLushWet: { value: 0 }, uLushCam: { value: new THREE.Vector3() }, uLavaT: { value: tile('lava') }, uLC: { value: ['#ffbd6b', '#ff8f3a', '#ff8a3a', '#bfe8ff', '#ffb98a', '#4ffff0', '#b46cff', '#ff6a1a', '#6dff8a', '#ffe066', '#ff5a4a', '#ffa03a', '#ffe25a', '#6cf07a', '#5a8cff', '#b46cff'].map(c => new THREE.Color(c)) }, uGlowMap: { value: null } };
// up to four moving coloured lights (pumpkin.js fills them): xyz + reach in uDP, colour times strength in uDC; a reach of 0 is off
UNI.uDP = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, .001)) }; UNI.uDC = { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) };
// Living world: plants bend with the wind (harder in storms, slower under water) and leaves rustle. The offset depends
// only on world position, so merged faces stay joined. Shared by the colour pass and the shadow pass.
const SWAYU = 'uniform float uWind;uniform vec2 uWindDir;uniform float uSwayOn;uniform float uLeafA;uniform float uLeafB;uniform float uTorchT;uniform float uFireT;uniform float uSeaT;uniform vec3 uPlayer;uniform float uLeafT[12];uniform vec3 uLushT;uniform sampler2D uTrail;uniform vec3 uTrailO;uniform float uLushFar;uniform float uLushWet;uniform vec3 uLushCam;';
const SWAY = `float swG=0.0;float swL=0.0;vec3 sway(vec3 p,float fi,float t,float v){vec3 o=vec3(0.0);if(uSwayOn<.5)return o;
if(fi>5.5&&fi<6.5){if(abs(t-uTorchT)<.5||abs(t-uFireT)<.5)return o;float h=clamp(v,0.0,1.0);h*=h;float ph=p.x*.37+p.z*.29;
if(abs(t-uSeaT)<.5){o.xz=vec2(sin(uTime*.9+ph)*.7+sin(uTime*1.7+ph*1.9)*.3,cos(uTime*.8+ph*1.3)*.6)*.16*h;return o;}
float g=.55+.45*sin(uTime*.37+p.x*.021+p.z*.017);float rw=sin(dot(p.xz,uWindDir)*.32-uTime*(1.1+uWind*2.6))*.5+.5;float w=uWind*(.45+.35*g+.55*rw*rw);float s=sin(uTime*(1.6+uWind)+ph)*.6+sin(uTime*(2.9+uWind*2.0)+ph*1.7)*.3;
o.xz=uWindDir*(w*.11+w*.09*s)*h+vec2(-uWindDir.y,uWindDir.x)*sin(uTime*3.7+ph*2.3)*.03*w*h;float lu=abs(t-uLushT.x)<.5||abs(t-uLushT.y)<.5?1.0:abs(t-uLushT.z)<.5?.45:0.0;if(lu>0.0){swL=lu;float gw=sin(dot(p.xz,uWindDir)*.085-uTime*(.65+uWind*1.5)+sin(dot(p.xz,vec2(-uWindDir.y,uWindDir.x))*.05)*1.4)*.5+.5;gw=gw*gw*gw;swG=gw*(.35+uWind*1.3);o.xz+=uWindDir*gw*(.05+uWind*.22)*h*lu;vec2 tc=(p.xz-uTrailO.xy)/uTrailO.z+.5;float tr=0.0;if(tc.x>.01&&tc.x<.99&&tc.y>.01&&tc.y<.99)tr=texture2D(uTrail,tc).r;vec2 ld=vec2(sin(ph*3.1+1.3),cos(ph*2.7));o.xz+=ld*(tr*.3+uLushWet*.06)*h;o.y-=(tr*.4+uLushWet*.1)*h*lu;float cd=distance(p.xz,uLushCam.xz);o.y-=smoothstep(uLushFar*.55,uLushFar,cd)*v*.6*lu;}vec3 dp=p-uPlayer;float pd=length(dp.xz);if(pd<1.5&&dp.y>-.6&&dp.y<1.8){float pf=(1.5-pd)/1.5;o.xz+=dp.xz/max(pd,.05)*pf*.5*h;o.y-=pf*.22*h;}o.y-=length(o.xz)*.3;return o;}
if(fi<5.5&&uLeafT[0]>-.5){bool lf=false;for(int i=0;i<12;i++){if(abs(t-uLeafT[i])<.5)lf=true;}if(lf){float ph=p.x*.53+p.z*.41+p.y*.37;float w=(.3+uWind)*(.6+.4*sin(uTime*.37+p.x*.021+p.z*.017));
o.xz=uWindDir*(sin(uTime*(1.7+uWind)+ph)*.6+sin(uTime*2.9+ph*1.7)*.4)*.035*w+vec2(-uWindDir.y,uWindDir.x)*sin(uTime*3.3+ph*2.1)*.015*w;o.y=sin(uTime*2.3+ph*1.3)*.012*w;}}
return o;}`;
const VS = `attribute vec3 aL;attribute float aT;uniform vec3 uLC[16];uniform float uWet;uniform float uSnow;${SWAYU}uniform vec3 uSky;uniform vec3 uSunCol;uniform vec3 uSunDir;uniform vec3 uHeldPos;uniform float uHeld;uniform vec4 uDP[4];uniform vec3 uDC[4];uniform float uWater;uniform float uOreT[${OREN}];uniform float uTime;uniform mat4 uShadowMat;uniform float uShadowSize;
varying vec2 vUv;varying vec3 vAmb;varying vec3 vSun;varying vec3 vTorch;varying float vFog;varying float vT;varying vec4 vSP;varying vec3 vWp;varying float vScat;varying float vShore;varying vec3 vWt;varying vec3 vNb;varying vec3 vLu;
${SWAY}
void main(){vec4 wp=modelMatrix*vec4(position,1.0);vUv=uv;float fi=floor(aT/256.0+.001);vT=aT-fi*256.0;if(uWater<.5)wp.xyz+=sway(wp.xyz,fi,vT,uv.y);vLu=vec3(swG*uv.y*uv.y,swL,swL*uLushWet);
vec3 n=fi<.5?vec3(1,0,0):fi<1.5?vec3(-1,0,0):fi<2.5?vec3(0,1,0):fi<3.5?vec3(0,-1,0):fi<4.5?vec3(0,0,1):fi<5.5?vec3(0,0,-1):vec3(0,1,0);
float plant=step(5.5,fi)*step(fi,6.5);if(uWater>.5){vUv+=fi>1.5&&fi<3.5?vec2(uTime*.03,uTime*.017):vec2(0.0,uTime*.42);}
float held=uHeld*clamp(1.0-distance(wp.xyz,uHeldPos)/9.0,0.0,1.0);float lhu=floor(aL.y+.0005);float bl=max(aL.y-lhu,held);vec3 ltc=lhu<.5||held>aL.y-lhu?vec3(1.0,.74,.42):uLC[int(lhu)];float ao=uWater>.5?1.0:aL.z;float og=0.0;if(uWater<.5){float ot=floor(vT+.5);for(int i=0;i<${OREN};i++){if(abs(ot-uOreT[i])<.5)og=1.0;}}vShore=uWater>.5?1.0-aL.z:og;
float ndl=mix(max(dot(n,uSunDir),0.0),.55+.35*clamp(uSunDir.y*3.0,0.0,1.0),plant);
vWt=vec3(uWet*smoothstep(.8,.98,aL.x)*(1.0-plant)*(1.0-uWater)*(n.y>.5?1.0:.4),n.y,uSnow*smoothstep(.75,.95,aL.x)*(1.0-uWater)*step(.5,n.y)*(1.0-plant));
float hemi=mix(.62+.38*(n.y*.5+.5)+.08*abs(n.x),.9,plant);float sv=smoothstep(.5,.95,aL.x);
vAmb=uSky*aL.x*hemi*ao;vSun=uSunCol*ndl*sv*mix(1.0,ao,.55);vTorch=ltc*bl*1.12*ao;for(int i=0;i<4;i++){vec3 dv=uDP[i].xyz-wp.xyz;float dd=length(dv);float fa=clamp(1.0-dd/uDP[i].w,0.0,1.0);vTorch+=uDC[i]*fa*fa*mix(max(dot(n,dv/max(dd,.001)),0.0)*.8+.2,1.0,plant)*mix(1.0,ao,.5);}
vNb=n*(1.0-plant);vec3 sw=wp.xyz+n*(1.6*${(SHQ.half * 2 / SHQ.size).toFixed(4)})*(1.0+2.0*(1.0-abs(dot(n,uSunDir))));vSP=uShadowMat*vec4(sw,1.0);vWp=wp.xyz;
vec3 vd=normalize(wp.xyz-cameraPosition);vScat=pow(max(dot(vd,uSunDir),0.0),6.0)*smoothstep(-.05,.2,uSunDir.y);
vec4 mv=viewMatrix*wp;vFog=length(mv.xyz);gl_Position=projectionMatrix*mv;}`;
// PC only: per-pixel relief from the texture's own light and dark, lit by the sun's direction
const BUMPGL = `if(vNb.x*vNb.x+vNb.y*vNb.y+vNb.z*vNb.z>.5&&k<.95){float h0=dot(c.rgb,vec3(.3,.59,.11));float hu=dot(texture2D(map,(o+fract(fu+vec2(.03125,0.0)))/16.0).rgb,vec3(.3,.59,.11));float hv=dot(texture2D(map,(o+fract(fu+vec2(0.0,.03125)))/16.0).rgb,vec3(.3,.59,.11));vec3 bT=abs(vNb.y)>.5?vec3(1.0,0.0,0.0):vec3(vNb.z,0.0,-vNb.x);vec3 bB=abs(vNb.y)>.5?vec3(0.0,0.0,-vNb.y):vec3(0.0,1.0,0.0);vec3 bn=normalize(vNb-(bT*(hu-h0)+bB*(hv-h0))*2.6*(1.0-k));bmp=clamp(1.0+dot(bn-vNb,uSunDir)*2.2,.55,1.5);}`;
const FS = `#include <packing>
#ifdef GLASS
#define GLA 0.0
#define OUTA min(1.0,c.a*1.1+f)
#else
#define GLA 1.0
#define OUTA 1.0
#endif
uniform sampler2D map;uniform sampler2D avgMap;uniform float uTexRes;
#ifdef PBR
uniform sampler2D nrmMap;uniform sampler2D pbrMap;uniform float uPar;
#endif
#ifdef TEXGRAD
#define TX(m,u) textureGrad(m,u,gdx,gdy)
#else
#define TX(m,u) texture2D(m,u)
#endif
uniform vec3 uFog;uniform float uFogNear;uniform float uFogFar;uniform float uEdge;uniform float uWater;uniform float uMin;uniform vec3 uSunCol;uniform vec3 uSunDir;uniform vec3 uSkyTop;uniform float uTime;
uniform float uLavaT;uniform sampler2D uGlowMap;uniform vec3 uOreR[${ORE_GLOW.length}];uniform vec3 uOreC[${ORE_GLOW.length}];
uniform float uRainNow;uniform vec3 uSeaCol;uniform float uSeaAmt;uniform float uDry;uniform float uIce;uniform vec3 uGrT;uniform float uLeafB;uniform sampler2D uShadowMap;uniform float uShadowOn;uniform float uShadowSize;uniform float uShadowBias;uniform float uReal;
varying vec2 vUv;varying vec3 vAmb;varying vec3 vSun;varying vec3 vTorch;varying float vFog;varying float vT;varying vec4 vSP;varying vec3 vWp;varying float vScat;varying float vShore;varying vec3 vWt;varying vec3 vNb;varying vec3 vLu;${PCQ ? '\n' + WET_U : ''}
float sTap(vec2 c,float z){return step(z-uShadowBias,unpackRGBAToDepth(texture2D(uShadowMap,c)));}
float shadow(){if(uShadowOn<.5)return 1.0;vec3 p=vSP.xyz;if(p.x<.002||p.x>.998||p.y<.002||p.y>.998||p.z>=1.0)return 1.0;
vec2 st=p.xy*uShadowSize-.5;vec2 b=floor(st);vec2 f=st-b;vec2 c=(b+.5)/uShadowSize;float px=1.0/uShadowSize;
#ifdef REAL
float s=0.0;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 q=st+vec2(float(i),float(j))*1.3;vec2 bq=floor(q);vec2 fq=q-bq;vec2 cq=(bq+.5)/uShadowSize;
s+=mix(mix(sTap(cq,p.z),sTap(cq+vec2(px,0),p.z),fq.x),mix(sTap(cq+vec2(0,px),p.z),sTap(cq+vec2(px,px),p.z),fq.x),fq.y);}s/=9.0;
#else
float s=mix(mix(sTap(c,p.z),sTap(c+vec2(px,0),p.z),f.x),mix(sTap(c+vec2(0,px),p.z),sTap(c+vec2(px,px),p.z),f.x),f.y);
#endif
vec2 e=min(p.xy,1.0-p.xy);float edge=smoothstep(0.0,.2,min(e.x,e.y));return mix(1.0,s,edge*uShadowOn);}
vec2 lvH(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
vec3 lavaCol(vec3 wp,vec3 n){bool top=abs(n.y)>.5;float tt=uTime;
vec2 p=top?wp.xz*1.1+vec2(tt*.05,tt*.035):vec2(dot(wp.xz,abs(n.zx)*vec2(1.0,1.0)),wp.y)*1.1+vec2(0.0,tt*.55);
p+=.32*vec2(sin(p.y*1.7+tt*.6),cos(p.x*1.5-tt*.5));vec2 ip=floor(p),fp=fract(p);float f1=8.0,f2=8.0;
for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 h=lvH(ip+g);vec2 q=g+.5+.38*sin(tt*.35+6.2832*h)-fp;float d=dot(q,q);if(d<f1){f2=f1;f1=d;}else if(d<f2)f2=d;}
float e=sqrt(f2)-sqrt(f1);float crack=1.0-smoothstep(.02,.16,e);float glow=1.0-smoothstep(.0,.3,e);
float sh=.5+.5*sin(tt*2.3+p.x*3.1+p.y*2.7);float plate=fract(lvH(ip).x*7.0);
vec3 crust=mix(vec3(.16,.05,.03),vec3(.36,.1,.04),plate)*(.8+.35*sqrt(f1));
vec3 hot=mix(vec3(1.0,.35,.06),vec3(1.0,.74,.28),crack*(.75+.25*sh));
return mix(crust+vec3(.9,.22,.04)*glow*.45,hot*(1.25+.2*sh),crack);}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.0,1.0);}
void main(){vec4 c;vec2 guv=vec2(0.0);float gk=0.0;float bmp=1.0;float dep=1.0;vec3 pN=vNb;float pR=.9,pM=0.0,pAO=1.0;
if(uWater>.5){c=texture2D(map,vUv);if(uIce>.02&&vWt.y>.5){vec2 iq=vWp.xz*.7;float cr=smoothstep(.06,0.0,abs(fract(iq.x+sin(iq.y*1.7)*.35)-.5)-.44)+smoothstep(.06,0.0,abs(fract(iq.y+sin(iq.x*1.3)*.3)-.5)-.45);vec3 ic=mix(vec3(.78,.88,.95),vec3(.92,.97,1.0),.5+.5*sin(vWp.x*.9+vWp.z*.6));c.rgb=mix(c.rgb,ic-cr*.12,uIce*.85);c.a=mix(c.a,.94,uIce);}}else{
float t=floor(vT+.5);vec2 o=vec2(mod(t,16.0),15.0-floor(t/16.0));vec4 avT=texture2D(avgMap,(o+.5)/16.0);
float lvF=step(abs(t-uLavaT),.5);vec2 lu0=vUv+lvF*step(abs(vNb.y),.5)*vec2(0.0,uTime*.16)+lvF*vec2(uTime*.035+sin(vUv.y*6.2832+uTime*.6)*.04,uTime*.021+sin(vUv.x*6.2832-uTime*.45)*.04);vec2 fu=clamp(fract(lu0),.0015,.9985);vec2 gdx=dFdx(vUv)/16.0,gdy=dFdy(vUv)/16.0;
bool pOk=vNb.x*vNb.x+vNb.y*vNb.y+vNb.z*vNb.z>.5;vec3 pT=abs(vNb.y)>.5?vec3(1.0,0.0,0.0):vec3(vNb.z,0.0,-vNb.x);vec3 pB=abs(vNb.y)>.5?vec3(0.0,0.0,-vNb.y):vec3(0.0,1.0,0.0);
float vry=0.0;float rh=fract(sin(dot(floor(vWp-vNb*.01),vec3(12.9898,78.233,37.719)))*43758.5453);
if(pOk&&lvF<.5){float va=avT.a;vry=step(.99,va);if(va>.97){vec3 tq;
if(vry>.5&&abs(vNb.y)>.5){for(int ri=0;ri<3;ri++){if(float(ri)<floor(rh*4.0)){fu=vec2(1.0-fu.y,fu.x);gdx=vec2(-gdx.y,gdx.x);gdy=vec2(-gdy.y,gdy.x);tq=pT;pT=-pB;pB=tq;}}}
else if(rh>.5){fu.x=1.0-fu.x;gdx.x=-gdx.x;gdy.x=-gdy.x;pT=-pT;}}}
#ifdef PBR
if(pOk&&lvF<.5&&uPar>0.0){float pH=TX(pbrMap,(o+fu)/16.0).a;vec3 v0=normalize(cameraPosition-vWp);float vz=max(dot(v0,vNb),.3);fu=clamp(fu+vec2(dot(v0,pT),dot(v0,pB))/vz*(pH-.5)*uPar,.0015,.9985);}
#endif
#ifdef ANISO
fu=(floor(fu*uTexRes)+.5)/uTexRes;
#endif
c=TX(map,(o+fu)/16.0);
vec2 dx=dFdx(vUv),dy=dFdy(vUv);float fp=max(length(dx),length(dy))*32.0;
float k=smoothstep(1.3,3.4,fp);guv=(o+fu)/16.0;gk=k;if(k>0.0){vec4 av=avT;c.rgb=mix(c.rgb,av.rgb,k);c.a=mix(c.a,av.a>.42?1.0:0.0,k*k*GLA);}

#ifndef SOLID
if(c.a<(GLA>.5?.5:.02))discard;if(vLu.y>.01){c.rgb*=1.0-.3*vLu.z;c.rgb=mix(c.rgb,c.rgb*vec3(1.2,1.2,.96)+vec3(.03,.035,0.0),clamp(vLu.x*vLu.y,0.0,.85));}
#endif

if(vry>.5){float mv=sin(vWp.x*.13+sin(vWp.z*.09)*2.0)*sin(vWp.z*.11+sin(vWp.x*.07)*2.0)+.5*sin(vWp.y*.21+vWp.x*.05);c.rgb*=1.0+.045*mv+(rh-.5)*.05;}
${PCQ ? '#ifndef PBR\n' + BUMPGL.replace(/vec3 bT=[^;]*;vec3 bB=[^;]*;/, 'vec3 bT=pT;vec3 bB=pB;').replace(/\.03125/g, '(1.0/uTexRes)').replace(/texture2D\(map,/g, 'TX(map,') + '\n#endif' : ''}
if(vNb.x*vNb.x+vNb.y*vNb.y+vNb.z*vNb.z>.5&&k<.95&&lvF<.5){vec4 avc=avT;if(avc.a>.95){
vec3 an=abs(vNb);vec2 q=fract((an.y>.5?vWp.xz:an.x>.5?vWp.zy:vWp.xy)+.0004);vec2 ed=min(q,1.0-q);float bev=1.0-smoothstep(0.0,.07,min(ed.x,ed.y));
float lum=dot(c.rgb,vec3(.3,.59,.11)),avl=dot(avc.rgb,vec3(.3,.59,.11));float cav=clamp((avl-lum)*2.6/max(avl,.12),0.0,1.0);
float lip=an.y<.5?smoothstep(.9,.99,fract(vWp.y+.0004)):0.0;dep=mix((1.0-cav*cav*.5)*(1.0-bev*.2)*(1.0+lip*.14),1.0,k);}}
#ifdef PBR
if(pOk&&k<.95&&lvF<.5){vec4 pm=TX(pbrMap,(o+fu)/16.0);vec3 nm=TX(nrmMap,(o+fu)/16.0).xyz*2.0-1.0;pR=mix(pm.r,min(pm.r,.12),clamp(vWt.x*1.5,0.0,1.0)*uReal);pM=pm.g;pAO=pm.b;
pN=normalize(mix(pT*nm.x+pB*nm.y+vNb*max(nm.z,.05),vNb,k));float n0=max(dot(vNb,uSunDir),0.0)+.25;bmp=clamp((max(dot(pN,uSunDir),0.0)+.25)/n0,.45,1.7);dep*=mix(pAO,1.0,k);}
#endif
if(uSeaAmt>.001){float gr=clamp((c.g-max(c.r,c.b))*5.0,0.0,1.0)*(abs(t-uLeafB)<.5?.25:1.0);float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(c.rgb,clamp(l*uSeaCol*1.25,0.0,1.0),gr*uSeaAmt);}
if(uDry>.001&&(abs(t-uGrT.x)<.5||abs(t-uGrT.y)<.5||abs(t-uGrT.z)<.5)){float gr2=clamp((c.g-max(c.r,c.b))*5.0,0.0,1.0);float l2=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(c.rgb,clamp(l2*vec3(1.45,1.22,.55),0.0,1.0),gr2*uDry);}
${PCQ ? WET_SNOW : 'if(vWt.z>.01){float nz=.5+.25*sin(vWp.x*1.3+sin(vWp.z*.9)*2.0)*sin(vWp.z*1.1+vWp.x*.3)+.25*sin(vWp.x*3.1+vWp.z*2.7);c.rgb=mix(c.rgb,vec3(.9,.93,.97),smoothstep(1.0-vWt.z*1.3,1.15-vWt.z*1.3,nz));}}'}
float sh=(vSun.r+vSun.g+vSun.b)>.001?shadow():1.0;
vec3 L=max(vAmb+vSun*sh*bmp,vTorch);L=max(L,vec3(uMin));vec3 col=c.rgb*L*dep;float a=1.0;
#ifdef PBR
if(uWater<.5){vec3 vd1=normalize(vWp-cameraPosition);float sv=step(.001,vSun.r+vSun.g+vSun.b)*sh;vec3 hv=normalize(uSunDir-vd1);float gl=mix(256.0,6.0,pR);float sp=pow(max(dot(pN,hv),0.0),gl)*(gl+8.0)/80.0*(1.0-pR);vec3 sc=mix(vec3(.04),c.rgb,pM);
col=col*(1.0-pM*.6)+sc*uSunCol*sp*sv;vec3 rf=mix(uFog,uSkyTop,clamp(reflect(vd1,pN).y*1.5+.3,0.0,1.0));col+=rf*sc*(1.0-pR)*(.5+.7*uReal)*clamp(vAmb*1.5+vSun*sh,0.0,1.0);}
#endif
if(uWater>.5){vec3 vd=normalize(vWp-cameraPosition);vec3 n=normalize(vec3(sin(vWp.x*1.7+uTime*1.3)*.05+sin(vWp.z*2.3-uTime*.9)*.04,1.0,cos(vWp.z*1.9+uTime*1.1)*.05+cos(vWp.x*2.6+uTime*.7)*.04));
n=normalize(n+uReal*vec3(sin(vWp.x*5.1+vWp.z*1.3+uTime*2.3)*.03,0.0,cos(vWp.z*4.7-vWp.x*1.1-uTime*2.1)*.03));
col=mix(col,vec3(.02,.13,.17)*clamp(vAmb+vSun*sh,0.0,1.2),(1.0-vShore)*.4*uReal);float fr=.04+.96*pow(1.0-max(dot(-vd,n),0.0),5.0);vec3 refl=mix(uFog,uSkyTop,clamp(reflect(vd,n).y*2.0,0.0,1.0))*(.35+.65*clamp(vAmb.b*1.6+vSun.b,0.0,1.0));
float sp=pow(max(dot(reflect(vd,n),uSunDir),0.0),90.0)*sh*step(.001,vSun.r+vSun.g);
col=mix(col*(1.0-.25*uReal),refl,fr*(.75+.17*uReal))+uSunCol*sp*(2.2+1.4*uReal);a=min(1.0,c.a*1.05+fr*.5+sp);
float sp2=pow(max(dot(reflect(vd,normalize(n+vec3(sin(vWp.x*7.3+uTime*3.1),0.0,cos(vWp.z*6.7-uTime*2.7))*.06)),uSunDir),0.0),400.0)*sh;col+=uSunCol*sp2*(1.6+1.6*uReal);
float sn=sin(vWp.x*2.3+uTime*1.4+sin(vWp.z*1.7))*sin(vWp.z*2.1-uTime*1.1+sin(vWp.x*1.3));float lap=.5+.5*sin(uTime*1.6-vShore*5.0+(vWp.x+vWp.z)*.35);
float fm=smoothstep(.42,.8,vShore*(.75+.35*lap)+.22*sn)*step(.5,vWt.y);vec3 lit=clamp(vAmb+vSun*sh,0.0,1.4);col=mix(col,vec3(.93,.97,1.0)*lit*1.05,fm*.8);a=max(a,fm*.9);}
${PCQ ? WET_GL : ''}if(vWt.x>.01${PCQ ? '&&wmOn<.5' : ''}){float up=step(.5,vWt.y),w=vWt.x;vec3 vd=normalize(vWp-cameraPosition);
float pd=up*smoothstep(.1,.55,sin(vWp.x*.53+sin(vWp.z*.41)*1.7)*sin(vWp.z*.47+sin(vWp.x*.37)*1.3));
vec2 q=fract(vWp.xz*.8+floor(uTime*1.7)*vec2(.37,.61))-.5;float rl=length(q);float rp=sin(rl*40.0-uTime*11.0)*uRainNow*.05*(1.0-smoothstep(.05,.45,rl))*pd;
vec3 n=normalize(vec3(rp,1.0,rp*.8));float fr=.04+.96*pow(1.0-max(-vd.y,0.0),5.0);float k=w*up*(.2+.65*pd);
col*=1.0-.3*w-.12*pd*w;vec3 refl=mix(uFog,uSkyTop,.6)*(.3+.7*clamp(vAmb.b*1.6+vSun.b,0.0,1.0));
col=mix(col,refl,fr*k)+uSunCol*pow(max(dot(reflect(vd,n),uSunDir),0.0),70.0)*k*sh*1.6;${PCQ ? '' : 'float pw=up*smoothstep(.25,.55,w)*smoothstep(.3,.6,pd*(.6+w*.6));col=mix(col,mix(col*.42,refl,.25+.6*fr),pw*.9)+uSunCol*pow(max(dot(reflect(vd,n),uSunDir),0.0),160.0)*pw*sh*1.8;'}}
if(uWater<.5&&vShore>.5){{vec3 e=texture2D(uGlowMap,guv).rgb*(1.0-gk*.6);float h=fract(sin(dot(floor(vWp*.999),vec3(12.9898,78.233,37.719)))*43758.5453);float pul=.86+.14*sin(uTime*1.9+h*6.2832);float dk=1.0-clamp(dot(L,vec3(.333))*1.5,0.0,1.0);col+=e*(.22+dk*1.35)*pul;vec2 gtx=floor(guv*16.0*uTexRes);float gsp=pow(max(sin(uTime*2.3+fract(sin(dot(gtx,vec2(41.3,289.1)))*917.3)*60.0),0.0),36.0)*step(.3,max(e.r,max(e.g,e.b)));col+=e*gsp*(1.0+dk*2.2);}}
if(uWater<.5&&abs(floor(vT+.5)-uLavaT)<.5){col=mix(c.rgb*1.25,lavaCol(vWp,normalize(vNb+vec3(0.0,.001,0.0))),.38);}
float lu=dot(col,vec3(.2126,.7152,.0722));col=max(mix(vec3(lu),col,1.32-.12*uReal),0.0);
if(uReal>.5){col=mix(col,col*vec3(.84,.88,1.16)+vec3(.006,.004,.016),(1.0-smoothstep(.0,.38,lu))*.6);col*=mix(vec3(1.0),vec3(1.05,1.01,.94),smoothstep(.45,1.2,lu)*.6);}
col=aces(col*(.98+.06*uReal));

#ifndef NOEDGE
float eD=smoothstep(uEdge*.88,uEdge*.99,length(vWp.xz-cameraPosition.xz));if(eD>0.0&&eD>=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
#endif

float f=smoothstep(uFogNear,uFogFar,vFog);vec3 fogc=mix(uFog,uSunCol*vec3(1.05,.92,.78),clamp(vScat*.6,0.0,.6)*uReal);
gl_FragColor=vec4(mix(col,fogc,f),uWater>.5?min(1.0,a+f):OUTA);}`;
// depth-only material for the shadow pass (terrain keeps its cut-out leaves and plants)
const SVS = `attribute float aT;varying vec2 vUv;varying float vT;void main(){vUv=uv;float fi=floor(aT/256.0+.001);vT=aT-fi*256.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const SVST = `attribute float aT;uniform float uTime;${SWAYU}varying vec2 vUv;varying float vT;
${SWAY}
void main(){vUv=uv;float fi=floor(aT/256.0+.001);vT=aT-fi*256.0;vec4 wp=modelMatrix*vec4(position,1.0);wp.xyz+=sway(wp.xyz,fi,vT,uv.y);gl_Position=projectionMatrix*viewMatrix*wp;}`;
const SFS = `#include <packing>
uniform sampler2D map;uniform float uCut;varying vec2 vUv;varying float vT;void main(){if(uCut>.5){float t=floor(vT+.5);vec2 o=vec2(mod(t,16.0),15.0-floor(t/16.0));if(texture2D(map,(o+clamp(fract(vUv),.0015,.9985))/16.0).a<.5)discard;}gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}`;
function spriteTex(draw, s = 64) { const c = document.createElement('canvas'); c.width = c.height = s; draw(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); return t; }
const VARY_TURN = /^(stone|bedrock|cobble|dirt|grass_top|sand|gravel|clay|sandstone|snow|moss_stone|lichen_stone|cracked_stone|mud|basalt|ash|obsidian|deepstone|packed_snow|moss_block|[a-z_]+_ore|[a-z_]*leaves|[a-z_]*foliage|ice|packed_ice|red_sand|coarse_dirt|podzol)$/;
const VARY_FLIP = /^(grass_side|snow_side|log_[a-z_]*|pine_side|[a-z_]*planks?|brick|[a-z_]*bricks|concrete[a-z_]*|gold_block|metal_block|silver_block|wool[a-z_]*|hay[a-z_]*|[a-z_]*stone[a-z_]*|thatch[a-z_]*)$/;
function varyMark(av) { // av is the 16x16 tile-average texture in GL row order
  for (const n in TILES) { const i = TILES[n], o = ((ATW - 1 - Math.floor(i / ATW)) * ATW + i % ATW) * 4; if (av[o + 3] < 250) continue;
    av[o + 3] = VARY_TURN.test(n) ? 255 : VARY_FLIP.test(n) ? 250 : 245; }
  return av;
}
function initRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: !MOBILE, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2));
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(72, 1, .05, 900); scene.add(camera);
  atlasTex = new THREE.CanvasTexture(atlas); atlasTex.magFilter = atlasTex.minFilter = THREE.NearestFilter; atlasTex.generateMipmaps = false;
  { const gt = new THREE.CanvasTexture(glowCv); gt.magFilter = gt.minFilter = THREE.NearestFilter; gt.generateMipmaps = false; UNI.uGlowMap.value = gt; }
  const wt = new THREE.CanvasTexture(makeWaterCanvas()); wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
  const av = new Uint8Array(ATW * ATW * 4); for (let i = 0; i < ATW * ATW; i++) { const c = tileAvg[i] || [128, 128, 128], row = Math.floor(i / ATW), col = i % ATW, o = ((ATW - 1 - row) * ATW + col) * 4; av[o] = c[0]; av[o + 1] = c[1]; av[o + 2] = c[2]; av[o + 3] = Math.round((tileCov[i] === undefined ? 1 : tileCov[i]) * 255); }
  varyMark(av);
  const avgTex = new THREE.DataTexture(av, ATW, ATW, THREE.RGBAFormat); avgTex.magFilter = avgTex.minFilter = THREE.NearestFilter; avgTex.needsUpdate = true;
  matO = new THREE.ShaderMaterial({ uniforms: Object.assign({}, UNI, { map: { value: atlasTex }, avgMap: { value: avgTex }, uWater: { value: 0 }, nrmMap: { value: null }, pbrMap: { value: null }, uPar: { value: 0 } }), vertexShader: VS, fragmentShader: FS, extensions: { derivatives: true } });
  // phone: blocks with no see-through pixels get their own copies of the shader with the cut-out test left out (SOLID), and
  // chunks well inside the view edge also skip the edge dissolve (NOEDGE); same picture, but the GPU can skip hidden pixels
  matS = new THREE.ShaderMaterial({ uniforms: matO.uniforms, defines: { SOLID: 1 }, vertexShader: VS, fragmentShader: FS, extensions: { derivatives: true } });
  matSN = new THREE.ShaderMaterial({ uniforms: matO.uniforms, defines: { SOLID: 1, NOEDGE: 1 }, vertexShader: VS, fragmentShader: FS, extensions: { derivatives: true } });
  matG = new THREE.ShaderMaterial({ uniforms: matO.uniforms, defines: { GLASS: 1 }, vertexShader: VS, fragmentShader: FS, extensions: { derivatives: true }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  matW = new THREE.ShaderMaterial({ uniforms: Object.assign({}, UNI, { map: { value: wt }, avgMap: { value: avgTex }, uWater: { value: 1 } }), vertexShader: VS, fragmentShader: FS, extensions: { derivatives: true }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  shadowRT = new THREE.WebGLRenderTarget(SHQ.size, SHQ.size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat, generateMipmaps: false });
  shadowCam = new THREE.OrthographicCamera(-SHQ.half, SHQ.half, SHQ.half, -SHQ.half, 1, 420);
  matShT = new THREE.ShaderMaterial({ uniforms: { map: { value: atlasTex }, uCut: { value: 1 }, uTime: UNI.uTime, uWind: UNI.uWind, uWindDir: UNI.uWindDir, uSwayOn: UNI.uSwayOn, uLeafA: UNI.uLeafA, uLeafB: UNI.uLeafB, uTorchT: UNI.uTorchT, uFireT: UNI.uFireT, uSeaT: UNI.uSeaT, uPlayer: UNI.uPlayer, uLeafT: UNI.uLeafT, uLushT: UNI.uLushT, uTrail: UNI.uTrail, uTrailO: UNI.uTrailO, uLushFar: UNI.uLushFar, uLushWet: UNI.uLushWet, uLushCam: UNI.uLushCam }, vertexShader: SVST, fragmentShader: SFS, side: THREE.DoubleSide });
  matShM = new THREE.ShaderMaterial({ uniforms: { map: { value: atlasTex }, uCut: { value: 0 } }, vertexShader: SVS, fragmentShader: SFS, side: THREE.DoubleSide });
  UNI.uShadowMap.value = shadowRT.texture;
  hemi = new THREE.AmbientLight(0xffffff, .62); dirL = new THREE.DirectionalLight(0xffffff, .55); dirL.position.set(.4, 1, .3); scene.add(hemi, dirL);
  // sky dome
  sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.ShaderMaterial({ uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() } }, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying float vy;void main(){vy=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 top;uniform vec3 hor;varying float vy;void main(){gl_FragColor=vec4(mix(hor,top,pow(clamp(vy,0.0,1.0),.55)),1.0);}' }));
  sky.renderOrder = -10; scene.add(sky);
  // Sun and moon glows are filled pixel by pixel: canvas gradients are dithered on iPhone, which left
  // coloured specks around the sun once the faint edge pixels were un-premultiplied.
  const glowTex = (s, fn, post) => spriteTex((x) => { const im = x.createImageData(s, s); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const r = Math.hypot(i + .5 - s / 2, j + .5 - s / 2) / (s / 2), c = fn(r), o = (j * s + i) * 4; im.data[o] = c[0]; im.data[o + 1] = c[1]; im.data[o + 2] = c[2]; im.data[o + 3] = Math.round(Math.max(0, Math.min(1, c[3])) * 255); } x.putImageData(im, 0, 0); if (post) post(x, s); }, s);
  const mixc = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(128, r => r < .28 ? mixc([255, 251, 232, 1], [255, 233, 160, 1], r / .28) : r < .36 ? mixc([255, 233, 160, 1], [255, 205, 120, .5], (r - .28) / .08) : r < 1 ? [255, 190, 100, .5 * Math.pow(1 - (r - .36) / .64, 2)] : [255, 190, 100, 0]), depthWrite: false, fog: false }));
  moonS = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTexInit(), depthWrite: false, fog: false, transparent: true }));
  sunS.scale.setScalar(90); moonS.scale.setScalar(76); sunS.renderOrder = moonS.renderOrder = -9; scene.add(sunS, moonS);
  const sg = new THREE.BufferGeometry(), sp = []; const rr = mulberry32(5); for (let i = 0; i < 700; i++) { const u = rr() * 2 - 1, th = rr() * 6.283, y = Math.abs(u), q = Math.sqrt(1 - y * y); sp.push(Math.cos(th) * q * 450, y * 450, Math.sin(th) * q * 450); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false })); stars.renderOrder = -9; scene.add(stars);
  const ct = spriteTex((x, s) => { const nz = makeNoise(7); const im = x.createImageData(s, s); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const v = nz.fbm2(i / 14, j / 14, 3) + nz.n2(i / 40, j / 40) * .4; const o = (j * s + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = v > .15 ? Math.min(220, (v - .15) * 900) : 0; } x.putImageData(im, 0, 0); }, 128);
  ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(4, 4); ct.magFilter = THREE.NearestFilter;
  clouds = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false, fog: false, opacity: .85 }));
  clouds.rotation.x = -Math.PI / 2; clouds.renderOrder = -8; scene.add(clouds);
  if (initSkyVox()) { clouds.visible = false; stars.visible = false; } // mini-voxel clouds, stars and aurora take over
  // rain
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(600 * 6), 3));
  rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xa8c4e0, transparent: true, opacity: .55 })); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  rain.userData.p = Array.from({ length: 600 }, () => [Math.random() * 40 - 20, Math.random() * 30, Math.random() * 40 - 20]);
  // selection + crack
  selBox = glowBox(1); selBox.visible = false; scene.add(selBox);
  for (let s = 0; s < 4; s++) { const t = new THREE.CanvasTexture(tileCanvas(tile('crack' + s))); t.magFilter = t.minFilter = THREE.NearestFilter; crackTex.push(t); }
  crackMesh = new THREE.Mesh(new THREE.BoxGeometry(1.004, 1.004, 1.004), new THREE.MeshBasicMaterial({ map: crackTex[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  crackMesh.visible = false; scene.add(crackMesh);
  initParticles(); initViewModel();
  addEventListener('resize', onResize); onResize();
}
// Shadow pass: an orthographic camera looks down the sun (or moon) direction over the area around the player,
// snapped to whole shadow texels so edges do not crawl while walking.
const SH_BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), shV = new THREE.Vector3(), shC = new THREE.Vector3(), shCol = new THREE.Color(1, 1, 1);
function renderShadows(cx, cy, cz, force) {
  const on = UNI.uShadowOn.value; if (on <= .01) return;
  if (!force && (shadowN++ % SHQ.every)) return;
  const L = UNI.uSunDir.value, tx = SHQ.half * 2 / SHQ.size;
  shC.set(cx, cy, cz); shadowCam.position.copy(shC).addScaledVector(L, 200); shadowCam.up.set(0, 1, 0); shadowCam.lookAt(shC); shadowCam.updateMatrixWorld();
  shV.copy(shC).applyMatrix4(shadowCam.matrixWorldInverse); const dx = shV.x - Math.round(shV.x / tx) * tx, dy = shV.y - Math.round(shV.y / tx) * tx;
  const e = shadowCam.matrixWorld.elements; shadowCam.position.x -= e[0] * dx + e[4] * dy; shadowCam.position.y -= e[1] * dx + e[5] * dy; shadowCam.position.z -= e[2] * dx + e[6] * dy; shadowCam.updateMatrixWorld();
  shadowCam.matrixWorldInverse.copy(shadowCam.matrixWorld).invert();
  UNI.uShadowMat.value.copy(SH_BIAS).multiply(shadowCam.projectionMatrix).multiply(shadowCam.matrixWorldInverse);
  const ac = renderer.autoClear, cc = renderer.getClearColor(tmpC2).getHex(), ca = renderer.getClearAlpha();
  renderer.setRenderTarget(shadowRT); renderer.setClearColor(0xffffff, 1); renderer.clear();
  renderer.autoClear = false; scene.overrideMaterial = matShT; shadowCam.layers.set(1); renderer.render(scene, shadowCam);
  scene.overrideMaterial = matShM; shadowCam.layers.set(2); renderer.render(scene, shadowCam);
  if (SD && SD.live && !MOBILE) { scene.overrideMaterial = SD.dm; shadowCam.layers.set(3); renderer.render(scene, shadowCam); }
  scene.overrideMaterial = null; renderer.autoClear = ac; renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
}
function syncSolidMats() { if (!matS) return; matS.defines = Object.assign({}, matO.defines, { SOLID: 1 }); matSN.defines = Object.assign({}, matO.defines, { SOLID: 1, NOEDGE: 1 }); matS.needsUpdate = matSN.needsUpdate = true; }
function onResize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

// ----- bloom: bright parts of the frame (lava, glowing ore and crystals, torches, fire, the sun) spill soft light around them.
// PC: full-res scene with 4x MSAA, three blur levels from half size down. Phone: two small blur levels from quarter size.
const BLOOM = { on: true, w: 0, h: 0, main: null, lv: [], tmp: [], q: null, cam: null, sc: null, mats: null, str: PCQ ? .62 : .5, th: .74 };
function bloomMats() {
  const VQ = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
  const mk = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VQ, fragmentShader: fs, depthTest: false, depthWrite: false });
  return {
    bright: mk('uniform sampler2D t;uniform vec2 px;uniform float th;varying vec2 vU;vec3 s(vec2 o){vec3 c=texture2D(t,vU+o*px).rgb;float l=dot(c,vec3(.2126,.7152,.0722));float k=smoothstep(th,th+.22,l)*(.6+.4*smoothstep(.0,.5,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b))));return c*k;}void main(){gl_FragColor=vec4((s(vec2(-1.0,-1.0))+s(vec2(1.0,-1.0))+s(vec2(-1.0,1.0))+s(vec2(1.0,1.0)))*.25,1.0);}', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: BLOOM.th } }),
    down: mk('uniform sampler2D t;uniform vec2 px;varying vec2 vU;void main(){gl_FragColor=vec4((texture2D(t,vU+px*vec2(-1.0,-1.0)).rgb+texture2D(t,vU+px*vec2(1.0,-1.0)).rgb+texture2D(t,vU+px*vec2(-1.0,1.0)).rgb+texture2D(t,vU+px).rgb)*.25,1.0);}', { t: { value: null }, px: { value: new THREE.Vector2() } }),
    blur: mk('uniform sampler2D t;uniform vec2 dir;varying vec2 vU;void main(){vec3 c=texture2D(t,vU).rgb*.227027;c+=(texture2D(t,vU+dir*1.384615).rgb+texture2D(t,vU-dir*1.384615).rgb)*.316216;c+=(texture2D(t,vU+dir*3.230769).rgb+texture2D(t,vU-dir*3.230769).rgb)*.070270;gl_FragColor=vec4(c,1.0);}', { t: { value: null }, dir: { value: new THREE.Vector2() } }),
    comp: mk('uniform sampler2D t;uniform sampler2D b0;uniform sampler2D b1;uniform sampler2D b2;uniform vec3 w;uniform float str;uniform sampler2D aoT;uniform float aoOn;varying vec2 vU;void main(){vec3 c=texture2D(t,vU).rgb*mix(1.0,texture2D(aoT,vU).r,aoOn);vec3 b=texture2D(b0,vU).rgb*w.x+texture2D(b1,vU).rgb*w.y+texture2D(b2,vU).rgb*w.z;b*=str;gl_FragColor=vec4(c+b*(1.0-c*.55),1.0);}', { t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, aoT: { value: null }, aoOn: { value: 0 }, w: { value: new THREE.Vector3(PCQ ? .55 : .7, PCQ ? .45 : .6, PCQ ? .4 : 0) }, str: { value: BLOOM.str } })
  };
}
function bloomSize(w, h) {
  for (const r of [BLOOM.main, ...BLOOM.lv, ...BLOOM.tmp]) if (r) r.dispose();
  const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false };
  BLOOM.main = PCQ && renderer.capabilities && renderer.capabilities.isWebGL2 && THREE.WebGLMultisampleRenderTarget ? Object.assign(new THREE.WebGLMultisampleRenderTarget(w, h, { format: THREE.RGBAFormat }), { samples: 4 }) : new THREE.WebGLRenderTarget(w, h, { format: THREE.RGBAFormat });
  const d0 = PCQ ? 2 : 4, n = PCQ ? 3 : 2; BLOOM.lv = []; BLOOM.tmp = [];
  for (let i = 0; i < n; i++) { const lw = Math.max(1, Math.round(w / (d0 << i))), lh = Math.max(1, Math.round(h / (d0 << i))); BLOOM.lv.push(new THREE.WebGLRenderTarget(lw, lh, o)); BLOOM.tmp.push(new THREE.WebGLRenderTarget(lw, lh, o)); }
  BLOOM.w = w; BLOOM.h = h;
}
const _bsz = new THREE.Vector2();
function bloomPass(m, src, dst) { m.uniforms.t.value = src.texture; BLOOM.q.material = m; renderer.setRenderTarget(dst); renderer.render(BLOOM.sc, BLOOM.cam); }
function renderFrame() {
  if (!BLOOM.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  if (!BLOOM.mats) { BLOOM.mats = bloomMats(); BLOOM.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); BLOOM.sc = new THREE.Scene(); BLOOM.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), BLOOM.mats.comp); BLOOM.q.frustumCulled = false; BLOOM.sc.add(BLOOM.q); }
  const cv = renderer.domElement; _bsz.set(cv.width || 1, cv.height || 1); if (_bsz.x !== BLOOM.w || _bsz.y !== BLOOM.h) bloomSize(_bsz.x, _bsz.y);
  const M = BLOOM.mats, L = BLOOM.lv, T = BLOOM.tmp;
  renderer.setRenderTarget(BLOOM.main); renderer.clear(); renderer.render(scene, camera);
  fxSsao(M.comp.uniforms);
  M.bright.uniforms.px.value.set(1 / BLOOM.w, 1 / BLOOM.h); bloomPass(M.bright, BLOOM.main, L[0]);
  for (let i = 0; i < L.length; i++) {
    if (i) { M.down.uniforms.px.value.set(.5 / L[i - 1].width, .5 / L[i - 1].height); bloomPass(M.down, L[i - 1], L[i]); }
    M.blur.uniforms.dir.value.set(1 / L[i].width, 0); bloomPass(M.blur, L[i], T[i]);
    M.blur.uniforms.dir.value.set(0, 1 / L[i].height); bloomPass(M.blur, T[i], L[i]);
  }
  if (typeof grPass === 'function') grPass(BLOOM.main, L[0]); // PC sunbeams
  const c = M.comp.uniforms; c.b0.value = L[0].texture; c.b1.value = (L[1] || L[0]).texture; c.b2.value = (L[2] || L[0]).texture;
  bloomPass(M.comp, BLOOM.main, null);
}

// ----- sky + time of day -----
const C = (h) => new THREE.Color(h);
const SKY = { dayTop: C('#4f93d8'), dayHor: C('#97c6ec'), duskHor: C('#e88a58'), duskTop: C('#4a5a90'), nightTop: C('#05070f'), nightHor: C('#141a30'), rainTop: C('#5b6670'), rainHor: C('#8a949c') };
const tmpC = new THREE.Color(), tmpC2 = new THREE.Color();
// Moon: a lit sphere drawn on a canvas, with dark seas, craters with bright rims, a soft halo and
// phases on an 8 day cycle. The surface is worked out once; the lighting is redrawn when the phase moves.
const MOON = { S: 192, R: .36, alb: null, cv: null, tex: null, step: -1, lit: 1 };
function moonTexInit() {
  const S = MOON.S, nz = makeNoise(31), rr = mulberry32(77), a = new Float32Array(S * S), R = MOON.R * S;
  const cr = []; for (let k = 0; k < 55; k++) { const q = Math.sqrt(rr()) * .95, t = rr() * 6.283; cr.push([Math.cos(t) * q, Math.sin(t) * q, .02 + Math.pow(rr(), 3) * .16]); }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + .5 - S / 2) / R, y = (j + .5 - S / 2) / R; if (x * x + y * y > 1.1) continue;
    const m = nz.fbm2(x * 1.3 + 3, y * 1.3 - 2, 3); let v = .8 - sstep(.0, .35, m) * .3 + nz.fbm2(x * 9, y * 9, 2) * .07;
    for (const [cx, cy, cr0] of cr) { const d = Math.hypot(x - cx, y - cy) / cr0; if (d < 1.25) v += d < .8 ? -.07 * (1 - d / .8) : .09 * (1 - Math.abs(d - 1) / .25); }
    a[j * S + i] = clamp(v, .25, 1.05);
  }
  MOON.alb = a; MOON.cv = document.createElement('canvas'); MOON.cv.width = MOON.cv.height = S; MOON.tex = new THREE.CanvasTexture(MOON.cv);
  moonDraw(.5); return MOON.tex;
}
function moonDraw(ph) {
  // ph 0 = new, .5 = full; light comes from the side for a crescent and from the front when full
  const S = MOON.S, R = MOON.R * S, x2 = MOON.cv.getContext('2d'), im = x2.createImageData(S, S), an = ph * 6.283, Lx = Math.sin(an), Lz = -Math.cos(an), lit = (1 - Math.cos(an)) / 2;
  MOON.lit = lit;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const dx = (i + .5 - S / 2) / R, dy = (j + .5 - S / 2) / R, r = Math.hypot(dx, dy), o = (j * S + i) * 4;
    if (r < 1) {
      const nzv = Math.sqrt(1 - r * r), d = dx * Lx + nzv * Lz, sh = sstep(-.05, .07, d) * (.8 + .2 * Math.sqrt(Math.max(0, d))) * (.88 + .12 * nzv), al = MOON.alb[j * S + i];
      const e = .055; im.data[o] = 255 * clamp(al * (sh * .93 + e * .6), 0, 1); im.data[o + 1] = 255 * clamp(al * (sh * .92 + e * .7), 0, 1); im.data[o + 2] = 255 * clamp(al * (sh * .86 + e), 0, 1);
      im.data[o + 3] = 255 * clamp((1 - r) * R / 1.2, 0, 1);
    } else { const h = .3 * lit * Math.pow(clamp(1 - (r - 1) / (S / 2 / R - 1), 0, 1), 2.2); im.data[o] = 200; im.data[o + 1] = 212; im.data[o + 2] = 255; im.data[o + 3] = 255 * h; }
  }
  x2.putImageData(im, 0, 0); MOON.tex.needsUpdate = true;
}
function moonPhaseTick() {
  if (!MOON.tex || typeof game === 'undefined') return;
  const ph = ((((game.day || 1) - 1 + (game.time || 0)) / 8) % 1 + 1) % 1, st = Math.floor(ph * 48);
  if (st !== MOON.step) { MOON.step = st; moonDraw((st + .5) / 48); }
}
function updateSky(t, rainAmt, under, inWater, R) {
  const ang = t * Math.PI * 2, sunY = Math.sin(ang), day = sstep(-.14, .22, sunY), dusk = Math.pow(1 - Math.min(1, Math.abs(sunY) / .35), 2) * (Math.cos(ang) > -2 ? 1 : 0);
  const top = tmpC.copy(SKY.nightTop).lerp(SKY.dayTop, day).lerp(SKY.duskTop, dusk * .45);
  const hor = tmpC2.copy(SKY.nightHor).lerp(SKY.dayHor, day).lerp(SKY.duskHor, dusk * .7);
  if (rainAmt > 0) { top.lerp(SKY.rainTop.clone().multiplyScalar(.3 + day * .7), rainAmt * .8); hor.lerp(SKY.rainHor.clone().multiplyScalar(.3 + day * .7), rainAmt * .8); }
  sky.material.uniforms.top.value.copy(top); sky.material.uniforms.hor.value.copy(hor);
  const sl = UNI.uSky.value; sl.setRGB(.11, .13, .26).lerp(tmpC.setRGB(.4, .47, .62), day); sl.lerp(tmpC.setRGB(.62, .48, .46), dusk * .4 * day); sl.lerp(tmpC.setRGB(.66, .68, .72), rainAmt * day * .8);
  const fog = UNI.uFog.value; fog.copy(hor);
  const far = (R + .35) * CS * (game.state === 'title' ? 1.8 : 1); UNI.uEdge.value = far; UNI.uFogNear.value = 1e5; UNI.uFogFar.value = 2e5; // no distance fog: the world's edge dissolves into the sky instead
  if (under > 0) fog.lerp(tmpC.setRGB(.03, .03, .035), under);
  if (inWater === 2) { fog.setRGB(.85, .3, .06); UNI.uFogNear.value = .2; UNI.uFogFar.value = 3; } else if (inWater) { fog.setRGB(.08, .22, .38); UNI.uFogNear.value = 1; UNI.uFogFar.value = 22; }
  renderer.setClearColor(fog);
  const cp = camera.position, sd = new THREE.Vector3(Math.cos(ang) * .9, sunY, SZN.tilt).normalize();
  // light from the sun by day and the moon by night, fading through the horizon
  const moon = sunY < 0, ld = UNI.uSunDir.value.copy(sd); if (moon) ld.negate();
  const el = ld.y, up = sstep(.02, .2, el), sc = UNI.uSunCol.value;
  if (moon) sc.setRGB(.42, .52, .85).multiplyScalar(.34 * up * (.35 + .65 * MOON.lit)); else sc.setRGB(.92, .86, .74).lerp(tmpC.setRGB(1, .58, .32), Math.min(1, dusk * 1.2)).multiplyScalar(up * (1 - dusk * .2));
  sc.multiplyScalar(1 - rainAmt * .85); if (under > 0) sc.multiplyScalar(1 - under);
  UNI.uShadowOn.value = up * (1 - rainAmt * .8) * (moon ? .7 : 1);
  UNI.uShadowBias.value = .00035 + .0012 * (1 - el);
  UNI.uSkyTop.value.copy(sky.material.uniforms.top.value);
  hemi.color.copy(sl); dirL.color.copy(sc); dirL.position.copy(ld);
  sky.position.copy(cp); stars.position.copy(cp); clouds.position.set(cp.x, 96, cp.z);
  sunS.position.copy(cp).addScaledVector(sd, 400); moonS.position.copy(cp).addScaledVector(sd, -400);
  // the sun is gone before the moon shows: the moon fades in only once the sun is well below the horizon
  const sunA = clamp((sunY + .1) / .08, 0, 1), moonA = clamp((-sunY - .1) / .12, 0, 1); moonPhaseTick();
  sunS.visible = sunA > 0; moonS.visible = moonA > 0; sunS.material.opacity = sunA * (1 - rainAmt * .8); moonS.material.opacity = moonA * (1 - rainAmt);
  stars.material.opacity = Math.max(0, 1 - day * 2.2) * (1 - rainAmt);
  clouds.material.color.copy(hor).lerp(tmpC.setRGB(1, 1, 1), .55 * day); clouds.material.opacity = .55 + rainAmt * .4;
  clouds.material.map.offset.x = (performance.now() / 1000) * .0016 - cp.x / 1400 * 4; clouds.material.map.offset.y = cp.z / 1400 * 4;
  skyVox(cp, day, dusk, hor, rainAmt, MOON.lit);
  return { day, dusk, sunY };
}
function updateRain(dt, amt, pos) {
  rain.visible = amt > .05; if (!rain.visible) return; const snow = SZN.cold > .5, fall = snow ? 3.2 : 26, len = snow ? .09 : .7;
  rain.material.opacity = (snow ? .9 : .5) * amt; rain.material.color.setHex(snow ? 0xffffff : 0xa8c4e0);
  const a = rain.geometry.attributes.position.array, ps = rain.userData.p; let n = Math.floor(ps.length * amt);
  for (let i = 0; i < ps.length; i++) { const p = ps[i]; p[1] -= dt * fall; if (snow) { p[0] += Math.sin(p[1] * .7 + i) * dt * .6; p[2] += Math.cos(p[1] * .5 + i) * dt * .5; } if (p[1] < -8 || i >= n) { p[0] = Math.random() * 40 - 20; p[1] = 18 + Math.random() * 10; p[2] = Math.random() * 40 - 20; }
    const x = pos.x + p[0], y = pos.y + p[1], z = pos.z + p[2]; const hide = i >= n || y < game.w.topAt(Math.floor(x), Math.floor(z)); const o = i * 6;
    a[o] = x; a[o + 1] = hide ? -999 : y; a[o + 2] = z; a[o + 3] = x + (snow ? .07 : .05); a[o + 4] = hide ? -999 : y + len; a[o + 5] = z; }
  rain.geometry.attributes.position.needsUpdate = true;
}

// ----- particles (grouped debris) -----
let PT;
function initParticles() {
  const N = MOBILE ? 1200 : 3000, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; scene.add(m);
  const col = new THREE.Color(1, 1, 1), z0 = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) { m.setColorAt(i, col); m.setMatrixAt(i, z0); }
  PT = { m, N, p: Array.from({ length: N }, () => ({ life: 0 })), i: 0, mat: new THREE.Matrix4(), q: new THREE.Quaternion(), s: new THREE.Vector3(), v: new THREE.Vector3() };
}
function burst(x, y, z, rgb, n = 12, speed = 3, size = .12, life = 1.1) {
  const c = new THREE.Color(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
  for (let k = 0; k < n; k++) {
    const i = PT.i = (PT.i + 1) % PT.N, p = PT.p[i];
    Object.assign(p, { x: x + (Math.random() - .5) * .6, y: y + (Math.random() - .5) * .6, z: z + (Math.random() - .5) * .6, vx: (Math.random() - .5) * speed, vy: Math.random() * speed * .9 + 1, vz: (Math.random() - .5) * speed, life: life * (.6 + Math.random() * .6), max: life, sz: size * (.7 + Math.random() * .6), rx: Math.random() * 6, d: 0, spin: 4 });
    const cc = c.clone().multiplyScalar(.75 + Math.random() * .4); PT.m.setColorAt(i, cc);
  }
  PT.m.instanceColor.needsUpdate = true;
}
// a broken block falls apart into a grid of mini voxels in its own texture colours, which tumble and shrink away
function dissolve(x, y, z, b, power = 1) {
  const n = MOBILE ? 3 : 4, cross = b.shape === 'cross' || b.shape === 'torch', sz = 1 / n, c = new THREE.Color();
  const side = tileGrid[b.faces[0]], top = tileGrid[b.faces[2]] || side, avg = tileAvg[b.faces[2]] || [120, 120, 120];
  const pick = (g, u, v) => { if (!g) return [avg[0], avg[1], avg[2], 1]; return g[Math.min(3, (v * 4) | 0) * 4 + Math.min(3, (u * 4) | 0)]; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let k = 0; k < (cross ? 1 : n); k++) {
    const u = (i + .5) / n, v = (j + .5) / n, w = (k + .5) / n;
    const px = cross ? (u - .5) * .7 + .5 : u, pz = cross ? .5 + (Math.random() - .5) * .3 : w, py = 1 - v;
    const edge = !cross && (i === 0 || k === 0 || i === n - 1 || k === n - 1 || j === 0); if (!cross && !edge && n > 3) continue;
    const col = cross ? pick(side, u, v) : j === 0 ? pick(top, u, w) : pick(side, (i === 0 || i === n - 1) ? w : u, v);
    if (col[3] < (cross ? .1 : .35)) continue;
    const idx = PT.i = (PT.i + 1) % PT.N, p = PT.p[idx];
    const dx = px - .5, dy = py - .5, dz = pz - .5, out = 1.4 * power;
    Object.assign(p, { x: x + px, y: y + py, z: z + pz, vx: dx * out * 3 + (Math.random() - .5) * .8, vy: dy * out * 2 + 1.2 + Math.random() * 1.4 * power, vz: dz * out * 3 + (Math.random() - .5) * .8,
      d: (1 - py) * .05 + Math.random() * .07, life: .75 + Math.random() * .55, max: 1.1, sz: sz * (cross ? .8 : .92), rx: Math.random() * 6, spin: (Math.random() - .5) * 7 });
    c.setRGB(col[0] / 255, col[1] / 255, col[2] / 255).multiplyScalar(.85 + Math.random() * .25); PT.m.setColorAt(idx, c);
  }
  PT.m.instanceColor.needsUpdate = true;
}
function updateParticles(dt) { ptStep(PT, dt); if (SD) { fxShardSync(); ptStep(SD, dt); } }
function ptStep(P, dt) {
  const { m, p, mat, q, s, v } = P, w = game.w; let any = false, top = 0;
  for (let i = 0; i < P.N; i++) {
    const a = p[i];
    if (a.life <= 0) { if (a.was) { mat.makeScale(0, 0, 0); m.setMatrixAt(i, mat); a.was = false; any = true; } continue; }
    a.was = true; any = true; top = i + 1;
    if (a.d > 0) { a.d -= dt; s.setScalar(a.sz); mat.compose(v.set(a.x, a.y, a.z), q.identity(), s); m.setMatrixAt(i, mat); continue; }
    a.life -= dt; a.vy -= 18 * dt;
    const nx = a.x + a.vx * dt, ny = a.y + a.vy * dt, nz = a.z + a.vz * dt;
    if (w && isOpq(w.get(Math.floor(nx), Math.floor(ny), Math.floor(nz)))) { if (a.vy < 0 && isOpq(w.get(Math.floor(a.x), Math.floor(ny), Math.floor(a.z)))) { a.vy *= -.3; a.vx *= .6; a.vz *= .6; } else { a.vx *= -.4; a.vz *= -.4; } }
    else { a.x = nx; a.y = ny; a.z = nz; }
    a.rx += dt * (a.spin || 4); const k = Math.min(1, a.life / (a.max * .4)); s.setScalar(a.sz * k); q.setFromAxisAngle(v.set(.3, 1, .2).normalize(), a.rx);
    mat.compose(v.set(a.x, a.y, a.z), q, s); m.setMatrixAt(i, mat);
  }
  if (any) m.instanceMatrix.needsUpdate = true; P.live = any; m.count = top;
}

// ----- first-person held item -----
function initViewModel() { vm = new THREE.Group(); vm.position.set(.42, -.42, -.62); camera.add(vm); vm.userData = { id: -1, swing: 0, bob: 0 }; }
function vmMat(col) { return new THREE.MeshBasicMaterial({ color: col, depthTest: false, depthWrite: false, transparent: true }); }
let vmTorchTop = null;
// Aim outline: the 12 cube edges drawn as screen-facing ribbons a fixed number of pixels wide, so the glow
// stays crisp at any distance and box size. Colour runs cyan, blue, pink around the box and drifts slowly.
// One small draw (48 vertices), no post-processing, cheap on phones.
const GLOW_U = { res: { value: new THREE.Vector2(1, 1) }, t: { value: 0 }, px: { value: 14 } };
function glowBox(strength, xray) {
  const C = [[-.5, -.5, -.5], [.5, -.5, -.5], [.5, .5, -.5], [-.5, .5, -.5], [-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]];
  const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
  const pos = [], oth = [], sd = [], en = [], g = [], idx = [];
  E.forEach(([a, b], e) => {
    for (const [me, ot] of [[a, b], [b, a]]) for (const s of [-1, 1]) { pos.push(...C[me]); oth.push(...C[ot]); sd.push(s); en.push(me === a ? 1 : -1); const c = C[me]; g.push((c[0] + .5) * .3 + (c[1] + .5) * .45 + (c[2] + .5) * .25); }
    const o = e * 4; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('oth', new THREE.Float32BufferAttribute(oth, 3));
  geo.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 1)); geo.setAttribute('g', new THREE.Float32BufferAttribute(g, 1)); geo.setAttribute('en', new THREE.Float32BufferAttribute(en, 1)); geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({ k: { value: strength } }, GLOW_U), transparent: true, depthWrite: false, depthTest: !xray, side: THREE.DoubleSide,
    vertexShader: `uniform vec2 res; uniform float px; attribute vec3 oth; attribute float sd; attribute float en; attribute float g; varying float vS; varying float vG;
      void main(){ vec4 a=modelViewMatrix*vec4(position,1.), b=modelViewMatrix*vec4(oth,1.); float nz=-.06;
        if(a.z>nz&&b.z>nz){gl_Position=vec4(0.,0.,2.,1.);return;}
        if(a.z>nz) a=mix(a,b,(a.z-nz)/(a.z-b.z)); if(b.z>nz) b=mix(b,a,(b.z-nz)/(b.z-a.z));
        a.xyz-=normalize(a.xyz)*(.04+.015*length(a.xyz));
        vec4 p=projectionMatrix*a, q=projectionMatrix*b; vec2 d=normalize((p.xy/p.w-q.xy/q.w)*res+1e-6), n=vec2(-d.y,d.x);
        p.xy+=(n*sd*en+d*.5)*px/res*2.*p.w; vS=sd; vG=g; gl_Position=p; }`,
    fragmentShader: `uniform float t; uniform float k; varying float vS; varying float vG;
      vec3 pal(float x){ x=fract(x); vec3 c0=vec3(.15,.95,1.),c1=vec3(.3,.42,1.),c2=vec3(1.,.28,.85);
        return x<.333?mix(c0,c1,x*3.):x<.667?mix(c1,c2,(x-.333)*3.):mix(c2,c0,(x-.667)*3.); }
      void main(){ float d=abs(vS), core=1.-smoothstep(.12,.24,d), glow=pow(1.-d,1.5)*.85; vec3 c=pal(vG+t);
        gl_FragColor=vec4(mix(c,vec3(1.),core*.35),(core+glow)*k); }`
  });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 5; return m;
}
function setViewModel(id) {
  if (vm.userData.id === id) return; vm.userData.id = id;
  while (vm.children.length) { const c = vm.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const g = new THREE.Group(); vm.add(g); vmTorchTop = null;
  const add = (w, h, d, x, y, z, col) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), vmMat(col)); m.position.set(x, y, z); m.renderOrder = 999; g.add(m); return m; };
  if (id < 0 || id === undefined) { add(.13, .13, .42, .02, -.05, .05, 0xc48a62); g.rotation.set(-.2, -.3, 0); return; }
  const it = ITEMS[id];
  if (it.key === 'torch') { // iron-caged torch with a wrapped handle; its flame comes from the voxel flame system
    const IR = 0x4a4d52, WD = 0x7a5232, WR = 0xc9a66b; add(.06, .36, .06, 0, -.04, 0, WD); add(.068, .04, .068, 0, .05, 0, WR); add(.068, .04, .068, 0, -.1, 0, WR); add(.07, .03, .07, 0, -.17, 0, IR); add(.05, .04, .05, 0, -.235, 0, IR);
    add(.11, .03, .11, 0, .15, 0, IR); for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(.022, .1, .022, sx * .05, .21, sz * .05, IR); add(.13, .02, .022, 0, .265, .055, IR); add(.13, .02, .022, 0, .265, -.055, IR); add(.022, .02, .13, .055, .265, 0, IR); add(.022, .02, .13, -.055, .265, 0, IR);
    add(.075, .05, .075, 0, .19, 0, 0xffb040); const top = new THREE.Object3D(); top.position.set(0, .2, 0); g.add(top); vmTorchTop = top; g.rotation.set(-.15, -.3, .12); return; }
  if (it.block !== undefined && it.key !== 'blast_charge' && BLOCKS[it.block].shape !== 'cross' && BLOCKS[it.block].shape !== 'torch') {
    const b = BLOCKS[it.block], geo = new THREE.BoxGeometry(.26, .26, .26), uv = geo.attributes.uv, order = [0, 1, 2, 3, 4, 5];
    for (let f = 0; f < 6; f++) { const t = b.faces[order[f]]; for (let k = 0; k < 4; k++) { const [u, v] = tileUV(t, uv.getX(f * 4 + k), uv.getY(f * 4 + k)); uv.setXY(f * 4 + k, u, v); } }
    const mat = new THREE.MeshBasicMaterial({ map: atlasTex, depthTest: false, depthWrite: false, transparent: true, alphaTest: .5 });
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 999; m.rotation.set(.3, .7, 0); g.add(m); g.position.set(0, .02, 0);
  } else if (it.tool) {
    const mt = it.key.split('_')[0], hc = { flint: 0x4a4a52, stone: 0x8a8780, copper: 0xd0773a, iron: 0xd8dde2 }[mt] || 0x9a6a36;
    add(.05, .5, .05, 0, 0, 0, 0x7a5232);
    const ty = it.tool.type;
    if (ty === 'pick') add(.34, .07, .07, 0, .23, 0, hc); else if (ty === 'axe') add(.16, .16, .05, .07, .19, 0, hc); else if (ty === 'shovel') add(.13, .16, .03, 0, .3, 0, hc);
    else if (ty === 'sword') { add(.06, .5, .02, 0, .42, 0, hc); add(.18, .04, .05, 0, .17, 0, 0x5a3d22); } else if (ty === 'spear') { add(.04, .9, .04, 0, .2, 0, 0x7a5232); add(.08, .16, .03, 0, .72, 0, hc); }
    else if (ty === 'club') add(.13, .26, .13, 0, .27, 0, 0x9a6a36); else if (ty === 'chisel') add(.04, .12, .04, 0, .3, 0, 0x8a8a92);
    g.rotation.set(-.5, -.2, -.25);
  } else if (it.brush) { add(.04, .4, .04, 0, 0, 0, 0x6a4a2a); add(.12, .1, .12, 0, .23, 0, 0xddd); g.rotation.set(-.4, 0, -.2); }
  else { const rgb = new THREE.Color(); const c = document.createElement('canvas'); c.width = c.height = 1; const im = new Image(); im.src = itemIcon(id); const t = new THREE.Texture(im); im.onload = () => (t.needsUpdate = true); t.magFilter = THREE.NearestFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.34, .34), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .4, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 999; g.add(m); g.rotation.set(-.2, -.5, 0); }
}
function updateViewModel(dt, moving, light) {
  const u = vm.userData; u.bob += dt * (moving ? 9 : 2); u.swing = Math.max(0, u.swing - dt * 4.5); u.calm = Math.max(0, (u.calm || 0) - dt);
  const s = Math.sin(u.swing * Math.PI) * (u.calm > 0 ? .3 : 1); // mining and harvesting use a small steady chop, so the view stays still
  vm.position.set(.42 + Math.sin(u.bob) * (moving ? .012 : .003), -.42 - Math.abs(Math.cos(u.bob)) * (moving ? .016 : .004) - s * .08, -.62 + s * .06);
  vm.rotation.set(-s * .9, s * .3, 0);
  vm.traverse(o => { if (o.material) { if (!o.userData.base) o.userData.base = o.material.color.clone(); o.material.color.copy(o.userData.base).multiplyScalar(clamp(light, .18, 1)); } });
}

// ----- audio (synthesised, no files) -----
const AU = { ctx: null, vol: .6 };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const ctx = AU.ctx = new (window.AudioContext || window.webkitAudioContext)();
    AU.master = ctx.createGain(); AU.master.gain.value = AU.vol; AU.master.connect(ctx.destination);
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AU.noise = nb;
    const loop = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(AU.master); s.start(); return { g, fl }; };
    AU.wind = loop('lowpass', 380, .7); AU.rain = loop('bandpass', 1800, .5); AU.water = loop('lowpass', 700, 1);
    AU.gust = loop('bandpass', 520, 2.2); AU.fire = loop('lowpass', 260, .8);
    AU.surf = loop('lowpass', 520, .6);
    AU.mus = ctx.createGain(); AU.mus.gain.value = AU.musVol ?? .5; AU.mus.connect(AU.master);
    // a soft echo on music and birdsong, so notes hang in the air like a calm hall
    const dl = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), wet = ctx.createGain(); dl.delayTime.value = .41; fb.gain.value = .38; lp.type = 'lowpass'; lp.frequency.value = 2400; wet.gain.value = .32;
    dl.connect(lp).connect(fb).connect(dl); lp.connect(wet).connect(AU.master); AU.mus.connect(dl); AU.echo = dl;
  } catch (e) { AU.ctx = null; }
}
function tone(f, dur, type = 'sine', vol = .2, f2, delay = 0) {
  const ctx = AU.ctx; if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(AU.master); o.start(t); o.stop(t + dur + .05);
}
function noiseHit(dur, f, vol = .3, type = 'lowpass', delay = 0) {
  const ctx = AU.ctx; if (!ctx) return; const t = ctx.currentTime + delay, s = ctx.createBufferSource(); s.buffer = AU.noise; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(fl).connect(g).connect(AU.master); s.start(t, Math.random()); s.stop(t + dur + .05);
}
// What a block sounds like underfoot and under a tool, from its name
const SKIND = {};
function sndKind(b) {
  if (!b) return 'stone'; const k = b.key || b.name || ''; if (SKIND[k]) return SKIND[k];
  return SKIND[k] = /water/.test(k) ? 'water' : /sand|gravel/.test(k) ? 'sand' : /snow|powder/.test(k) ? 'snow' : /leaves|foliage|vine|hay|wool|bed/.test(k) ? 'leaf'
    : /glass|ice|crys|gem|astral|void|amethyst/.test(k) ? 'glass' : /log|plank|wood|bark|door|chest|bench|ladder|fence|table|barrel|shelf/.test(k) ? 'wood'
    : /grass|dirt|farm|clay|mud|soil|moss|peat|path|root/.test(k) ? 'soft' : 'stone';
}
// [crunch filter Hz, crunch length, thump Hz] for each kind
const SK = { soft: [520, .07, 95], sand: [2600, .09, 0], snow: [1500, .1, 0], leaf: [3400, .12, 0], wood: [900, .05, 150], stone: [2000, .035, 260], glass: [4200, .03, 0], water: [800, .14, 0] };
function matHit(kind, len, vol) {
  const k = SK[kind] || SK.stone, f = k[0] * (.85 + Math.random() * .3);
  if (kind === 'snow') { noiseHit(k[1] * len, f, vol * .8, 'bandpass'); noiseHit(k[1] * len, f * 1.4, vol * .6, 'bandpass', .03); }
  else if (kind === 'glass') { tone(f * .55, .06 * len, 'sine', vol * .35, f * .5); noiseHit(.03 * len, f, vol * .5, 'highpass'); }
  else if (kind === 'water') noiseHit(k[1] * len, f, vol * .9);
  else noiseHit(k[1] * len, f, vol, kind === 'sand' || kind === 'leaf' ? 'bandpass' : 'lowpass');
  if (k[2]) tone(k[2] * (.9 + Math.random() * .2), .07 * len, kind === 'wood' ? 'triangle' : 'sine', vol * .7, k[2] * .6);
}
function sfx(n, mat, blk) {
  if (typeof padRumble === 'function') { if (n === 'hurt') padRumble(.8, .4, 220); else if (n === 'boom') padRumble(1, 1, 500); else if (n === 'hit') padRumble(.35, .5, 90); else if (n === 'break') padRumble(.15, .35, 70); }
  if (!AU.ctx) return;
  const soft = mat === 'shovel' || mat === null, wood = mat === 'axe';
  switch (n) {
    case 'dig': if (blk) { matHit(sndKind(blk), 1.2, .16); break; } noiseHit(.08, soft ? 500 : wood ? 900 : 2200, .12); break;
    case 'break': if (blk) { const kd = sndKind(blk); matHit(kd, 3, .32); if (kd === 'stone') noiseHit(.18, 900, .12, 'lowpass', .05); if (kd === 'glass') for (let i = 1; i < 4; i++) tone(2600 + Math.random() * 2400, .08, 'sine', .05, null, i * .04); break; }
      noiseHit(.22, soft ? 600 : wood ? 1100 : 2600, .35); if (wood) tone(160, .12, 'triangle', .12, 90); break;
    case 'place': if (blk) { matHit(sndKind(blk), 1.6, .26); break; } noiseHit(.1, 700, .3); tone(120, .08, 'sine', .15, 80); break;
    case 'step': if (blk) { matHit(sndKind(blk), 1, .07); break; } noiseHit(.05, soft ? 450 : 1200, .05); break;
    case 'hit': tone(220, .12, 'square', .08, 110); noiseHit(.08, 1500, .18); break;
    case 'hurt': tone(180, .25, 'sawtooth', .14, 70); break;
    case 'eat': for (let i = 0; i < 3; i++) noiseHit(.06, 1400, .14, 'bandpass', i * .11); break;
    case 'craft': tone(523, .12, 'triangle', .12); tone(784, .2, 'triangle', .1, null, .09); break;
    case 'splash': noiseHit(.35, 900, .3); break;
    case 'pick': tone(880, .07, 'sine', .08, 1320); break;
    case 'boom': noiseHit(1.2, 300, .9); tone(70, .9, 'sine', .5, 30); break;
    case 'mob': tone(mat || 140, .3, 'sawtooth', .07, (mat || 140) * .6); break;
    case 'fire': tone(330, .4, 'triangle', .1, 660); noiseHit(.4, 2000, .1); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, .35, 'triangle', .12, null, i * .14)); break;
  }
}
let ambT = 0;
// Birds by day (a different song for each kind of place), gulls on the shore, crickets, frogs and owls at night.
// All made from little tone sweeps sent through the echo, so they sound far off and soft.
function btone(f, dur, vol, f2, delay) { const ctx = AU.ctx, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.015, dur * .3)); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g); g.connect(AU.master); if (AU.echo) g.connect(AU.echo); o.start(t); o.stop(t + dur + .05); }
const SONGS = { // [base Hz, notes, gap s, sweep]
  forest: [[2600, 5, .13, 1.25], [3400, 3, .2, .8], [1900, 2, .35, 1.5]], jungle: [[1500, 6, .09, 1.6], [3800, 4, .1, .7], [900, 3, .25, 1.3]],
  plains: [[3000, 4, .12, 1.15], [2300, 6, .08, 1.3]], taiga: [[2100, 3, .3, .9], [2800, 2, .4, 1.2]], swamp: [[1700, 3, .2, 1.4]], mountain: [[2400, 2, .5, .85]]
};
let crkT = 0;
function wildlife(s) {
  const bio = s.bio || 'plains', night = s.day < .3, dawn = s.day > .3 && s.day < .7;
  if (!night && !s.rain && s.y < SEA + 60) {
    const sp = SONGS[bio], chance = sp ? (bio === 'forest' || bio === 'jungle' ? .75 : .5) * (dawn ? 1.4 : 1) : 0;
    if (sp && Math.random() < chance) { const [f0, n, gap, sw] = sp[Math.floor(Math.random() * sp.length)], v = .012 + Math.random() * .02, p = .8 + Math.random() * .4;
      for (let i = 0; i < n; i++) { const f = f0 * p * (1 + (Math.random() - .5) * .25); btone(f, gap * .8, v, f * sw, i * gap); } }
    if (bio === 'beach' && Math.random() < .25) { const f = 1300 + Math.random() * 300; for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) btone(f, .22, .018, f * .62, i * .3); }
  }
  if (night && !s.rain) {
    if (bio !== 'tundra' && bio !== 'mountain' && bio !== 'desert' || Math.random() < .2) { // crickets: quick pulse trains, a few of them at slightly different pitches
      const n = 2 + (Math.random() * 3 | 0); for (let c = 0; c < n; c++) { const f = 4300 + c * 260 + Math.random() * 120, d0 = Math.random() * .9; for (let i = 0; i < 3; i++) btone(f, .022, .007, null, d0 + i * .04); } }
    if ((bio === 'swamp' || bio === 'jungle' || s.y < SEA + 4) && Math.random() < .45) { const f = 110 + Math.random() * 60; for (let i = 0; i < 2; i++) { const ctx = AU.ctx, t = ctx.currentTime + i * .28, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .7, t + .18); fl.type = 'lowpass'; fl.frequency.value = 600; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.03, t + .02); g.gain.exponentialRampToValueAtTime(.0008, t + .2); o.connect(fl).connect(g).connect(AU.master); o.start(t); o.stop(t + .25); } }
    // (the forest owl hoot was removed: the owl creature was taken out, so it called from nowhere)
  }
}
// windy places: wind is louder on peaks, tundra and the shore, and gusts follow the weather's wind strength
const WINDY = { mountain: 1.6, tundra: 1.5, beach: 1.3, taiga: 1.15, desert: 1.1 };
// music by biome: a soft phrase every so often from a scale that suits the place (semitones from the root)
const MUSIC = {
  plains: { root: 261.6, sc: [0, 2, 4, 7, 9, 12, 14] }, forest: { root: 293.7, sc: [0, 2, 3, 5, 7, 9, 10, 12] },
  taiga: { root: 220, sc: [0, 2, 3, 5, 7, 8, 10, 12] }, tundra: { root: 196, sc: [0, 3, 5, 7, 10, 12], slow: 1 },
  desert: { root: 329.6, sc: [0, 1, 4, 5, 7, 8, 10, 12] }, beach: { root: 349.2, sc: [0, 2, 4, 6, 7, 9, 11, 12] },
  mountain: { root: 196, sc: [0, 2, 5, 7, 9, 12, 14], slow: 1 }, cave: { root: 110, sc: [0, 1, 3, 7, 8, 12], slow: 2 }
};
function mtone(f, dur, vol, delay, type = 'sine') {
  const ctx = AU.ctx, t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.6, dur * .25)); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
  o.connect(g).connect(AU.mus); o.start(t); o.stop(t + dur + .1);
}
const MUS = { t: 4, bio: '' };
function musicTick(dt, s) {
  if (!AU.mus || (AU.musVol ?? .5) <= 0) return; MUS.t -= dt; if (MUS.t > 0) return;
  const key = s.under ? 'cave' : MUSIC[s.bio] ? s.bio : 'plains', m = MUSIC[key], night = s.day < .3, slow = (m.slow || 0) + (night ? 1 : 0);
  const root = m.root * (night ? .5 : 1), step = .55 + slow * .3, n = 3 + Math.floor(Math.random() * 4) - (s.rain > .5 ? 1 : 0);
  mtone(root * .5, step * (n + 3), .05, 0, 'triangle'); mtone(root * .75, step * (n + 3), .025, .2, 'sine'); // a quiet drone under the phrase
  let i = Math.floor(Math.random() * m.sc.length);
  for (let k = 0; k < n; k++) { i = clamp(i + Math.floor(Math.random() * 5) - 2, 0, m.sc.length - 1); const f = root * Math.pow(2, m.sc[i] / 12); mtone(f, step * 2.6, .06, .4 + k * step * (Math.random() < .25 ? 2 : 1)); if (Math.random() < .3) mtone(f * 2, step * 2, .018, .4 + k * step + .02); }
  MUS.t = 9 + n * step + Math.random() * (10 + slow * 6); MUS.bio = key;
}
function ambience(dt, s) {
  if (!AU.ctx) return; const t = AU.ctx.currentTime;
  const wf = s.under ? 0 : (WINDY[s.bio] || 1) * (.55 + (typeof WX !== 'undefined' ? WX.wind : .4)), gust = .5 + .5 * Math.sin(t * .37) * Math.sin(t * .13 + 1.7);
  AU.wind.g.gain.setTargetAtTime(s.under ? .01 : (.022 + clamp((s.y - SEA) / 40, 0, 1) * .05 + s.rain * .03) * wf, t, .5);
  AU.gust.g.gain.setTargetAtTime(s.under ? 0 : .02 * wf * gust * gust, t, .3); AU.gust.fl.frequency.setTargetAtTime(380 + gust * 520, t, .4);
  const fv = s.fire < 12 ? 1 / (1 + s.fire * s.fire * .12) : 0; AU.fire.g.gain.setTargetAtTime(fv * .06, t, .3);
  if (fv > .02 && Math.random() < dt * 14 * fv) noiseHit(.015 + Math.random() * .04, 2500 + Math.random() * 4000, (.06 + Math.random() * .12) * fv, 'bandpass'); // crackle and pops
  musicTick(dt, s);
  AU.surf.g.gain.setTargetAtTime(s.under ? 0 : s.bio === 'beach' ? .03 + .035 * Math.pow(.5 + .5 * Math.sin(t * .55), 3) : 0, t, .6);
  AU.rain.g.gain.setTargetAtTime(s.under ? 0 : s.rain * .07, t, .5); AU.water.g.gain.setTargetAtTime(s.inWater ? .12 : 0, t, .2);
  ambT -= dt; if (ambT > 0) return; ambT = .6 + Math.random() * 1.4;
  if (s.under) { if (Math.random() < .3) tone(1200 + Math.random() * 900, .25, 'sine', .04, 700); }
  else wildlife(s);
}
