// ===== PC only: shader code for wet ground, puddles, rain ripples and snow drifts =====
// rainfx.js keeps a small map around the player (one texel per block column): R soil moisture, G standing water,
// B ground class * 32 + snow depth (0-31), A height of the ground block. Only the top face of that block reads it,
// so roofs, bridges and cave floors stay as they are. The phone shader never includes this code.
const WET_U = `uniform sampler2D uWM;uniform vec4 uWMO;uniform float uWMA;uniform float uWQ;uniform vec4 uWP[7];uniform float uSnT;
float wmH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec4 wmAt(vec2 ci){return texture2D(uWM,(ci+.5)*uWMO.w);}
float wmTop(out vec4 s0,out vec2 ci){s0=vec4(0.0);ci=floor(vWp.xz-uWMO.xy);if(uWMA<.5||uWater>.5||vWt.y<.5||dot(vNb,vNb)<.5)return 0.0;
if(ci.x<1.0||ci.y<1.0||ci.x>uWMO.z-2.0||ci.y>uWMO.z-2.0)return 0.0;s0=wmAt(ci);return step(abs(vWp.y-floor(s0.a*255.0+.5)-1.0),.03);}
float wmSnowAt(){vec4 s0;vec2 ci;if(wmTop(s0,ci)<.5)return -1.0;float bb=floor(s0.b*255.0+.5);return (bb-floor(bb/32.0)*32.0)/31.0;}
vec3 wmNb(vec2 ci,float hy,vec3 own){vec4 s=wmAt(ci);float nh=floor(s.a*255.0+.5);return abs(nh-hy)<.5?vec3(s.g,s.r,1.0):nh>hy?own:vec3(0.0,own.y,0.0);}
vec2 wmRip(vec2 p,float t,float q){vec2 g=vec2(0.0);for(int L=0;L<4;L++){if(float(L)>q)break;float sc=2.6+float(L)*1.9;vec2 pp=p*sc+float(L)*7.31;vec2 ic=floor(pp);vec2 fc=fract(pp);
float h1=wmH(ic+float(L)*13.1),h2=wmH(ic*1.7+3.3);float ph=fract(t*(.8+h1*.7)+h2);vec2 d=fc-(.25+.5*vec2(h1,h2));float r=length(d);float rad=ph*.42;
float ring=sin((r-rad)*55.0)*exp(-abs(r-rad)*16.0)*(1.0-ph)*(1.0-ph);g+=d/max(r,.001)*ring*.14;}return g;}`;

// Runs after lighting, before the old whole-world wetness (which then only shows outside the map and on block sides).
// uWP per class: x colour kept when soaked, y wet gloss, z how much standing water shows, w mud strength.
const WET_GL = `float wmOn=0.0;{vec4 s0;vec2 ci;if(wmTop(s0,ci)>.5){float bb=floor(s0.b*255.0+.5);float cl=floor(bb/32.0);float sn=(bb-cl*32.0)/31.0;float hy=floor(s0.a*255.0+.5);
vec3 vd=normalize(vWp-cameraPosition);float sv=step(.001,vSun.r+vSun.g+vSun.b)*sh;vec3 lit=clamp(vAmb+vSun*sh,0.0,1.3);
if(cl>.5){wmOn=1.0;vec4 P=uWP[0];for(int i=1;i<7;i++){if(abs(float(i)-cl)<.5)P=uWP[i];}
vec2 f=fract(vWp.xz-uWMO.xy)-.5;vec2 sd=vec2(f.x<0.0?-1.0:1.0,f.y<0.0?-1.0:1.0);vec2 af=abs(f);vec3 own=vec3(s0.g,s0.r,1.0);
vec3 na=wmNb(ci+vec2(sd.x,0.0),hy,own),nb=wmNb(ci+vec2(0.0,sd.y),hy,own),nd=wmNb(ci+sd,hy,own);vec3 wm=mix(mix(own,na,af.x),mix(nb,nd,af.x),af.y);
float wv=wm.x*(1.0-smoothstep(.3,.7,sn)),m=wm.y;
float lum=dot(c.rgb,vec3(.3,.59,.11)),avl=dot(texture2D(avgMap,(floor(guv*16.0)+.5)/16.0).rgb,vec3(.3,.59,.11));float th=clamp(.5+(lum-avl)*1.8/max(avl,.15),0.0,1.0);
#ifdef PBR
th=mix(th,texture2D(pbrMap,guv).a,.7);
#endif
th=mix(th,.5,gk);if(abs(cl-4.0)<.5)th=smoothstep(.28,.72,th);
float lvl=wv*1.3-.12;float cover=smoothstep(th-.06,th+.06,lvl)*step(.015,wv)*P.z;
float dmp=smoothstep(0.0,1.0,m)*(1.0-sn);float mud=P.w*smoothstep(.62,.95,m)*(1.0-th*.6)*(1.0-sn);
col*=mix(1.0,P.x,dmp);col=mix(col,col*vec3(1.06,.9,.74),mud*.55);
col*=1.0-.25*smoothstep(.1,0.0,abs(lvl-th))*step(.03,wv)*(1.0-cover);
float ic=uIce;vec2 rn=wmRip(vWp.xz,uTime,uWQ)*uRainNow*(1.0-gk)*(1.0-ic);
vec3 nW=normalize(vec3(rn.x+.012*sin(vWp.x*3.1+uTime*.7)*(1.0-ic),1.0,rn.y+.012*cos(vWp.z*2.7-uTime*.6)*(1.0-ic)));
float fr=.02+.98*pow(1.0-max(dot(-vd,nW),0.0),5.0);
vec3 refl=mix(uFog,uSkyTop,clamp(reflect(vd,nW).y*1.8,0.0,1.0))*(.3+.7*clamp(vAmb.b*1.6+vSun.b,0.0,1.0));
float dpt=clamp((lvl-th)*2.0,0.0,1.0);vec3 sub=mix(col*.6,vec3(.085,.07,.055)*lit,dpt*.45);sub=mix(sub,vec3(.8,.87,.93)*lit,ic*.6);
vec3 pud=mix(sub,refl,fr*(.55+.12*uWQ))+uSunCol*pow(max(dot(reflect(vd,nW),uSunDir),0.0),140.0)*sv*2.2;
col=mix(col,pud,cover);
float gl=(P.y*dmp+mud*.5)*(1.25-th*.6)*(1.0-cover);vec3 nS=normalize(vec3(rn.x*.4,1.0,rn.y*.4));
col+=(refl*fr*.9+uSunCol*pow(max(dot(reflect(vd,nS),uSunDir),0.0),mix(10.0,70.0,gl))*sv*.7)*gl;
if(cl>5.5&&dmp>.05){vec2 bq=fract(vWp.xz*14.0)-.5;float hb=wmH(floor(vWp.xz*14.0));float bd=smoothstep(.2,.08,length(bq+.2*(hb-.5)))*step(.55,hb)*dmp*(1.0-gk);col+=(refl*.5+uSunCol*.6*sv)*bd*.5;}}
if(sn>.25){vec2 gq=floor(vWp.xz*22.0);float gh=wmH(gq);vec3 gn=normalize(vec3(gh-.5,1.2,wmH(gq+5.1)-.5));
col+=uSunCol*pow(max(dot(reflect(vd,gn),uSunDir),0.0),220.0)*step(.55,gh)*(1.0-gk)*sv*2.0*smoothstep(.25,.6,sn);}}}
`;
// Snow layer on top faces: per-column depth inside the map, the user's snow texture instead of a flat colour.
const WET_SNOW = `float szv=vWt.z;float szc=wmSnowAt();if(szc>-.5)szv=szc;if(szv>.01){float nz=.5+.25*sin(vWp.x*1.3+sin(vWp.z*.9)*2.0)*sin(vWp.z*1.1+vWp.x*.3)+.25*sin(vWp.x*3.1+vWp.z*2.7);
vec3 snc=TX(map,(vec2(mod(uSnT,16.0),15.0-floor(uSnT/16.0))+clamp(fract(vWp.xz),.002,.998))/16.0).rgb;snc=mix(snc,snc*vec3(.86,.93,1.08),.35*(1.0-nz));
c.rgb=mix(c.rgb,snc,smoothstep(1.0-szv*1.3,1.15-szv*1.3,nz));}}`;
