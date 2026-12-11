// ===== Rigged GLB creatures (Rodin models). Falls back to the block models when a file is missing. =====
// Files live next to index.html in models/<type>.glb (phone copy) and pc/models/<type>.glb (PC copy).
// Each GLB holds one skinned mesh with its skeleton and the clips named in CLIP_KEYS below.
const C3D = {
  base: 'models/',
  // fit: target height in blocks (matches MOBDEF h), yaw: turn so the model faces -Z like the block models
  defs: {
    deer: { fit: 1.45, yaw: Math.PI }, // voxel deer, rigid block-part rig
    elk: { fit: 2.0, yaw: Math.PI }, // voxel bull elk, rigid block-part rig
    boar: { fit: .95, yaw: Math.PI },
    wolf: { fit: 1.0, yaw: Math.PI },
    husk: { fit: 1.85, yaw: Math.PI, glow: 0xff7a30, atk: [1.4, 2.8], hop: .5 },
    crawler: { fit: .62, yaw: Math.PI, byLength: 1.5 },
    warden: { fit: 2.7, yaw: Math.PI, atk: [1.4, 2.8], hop: .5 },
    frog: { fit: 1.1, yaw: Math.PI, byLength: 1.7 }, // big enough to ride
    fox: { fit: .7, yaw: Math.PI, byLength: 1.05 },
    hollowhorn: { fit: 3.0, yaw: Math.PI, glow: 0xff8a2a, boss: true }, // two-legged antlered forest giant, rigid block-part rig
    nyxhorn: { fit: 2.8, yaw: Math.PI, glow: 0xb45cff, boss: true }, // four-legged violet star-crystal beast, warden of the cosmic star gate
    trader: { fit: 1.85, yaw: Math.PI, glow: 0xffc060 }, // voxel wandering trader with a lit lantern
    archer: { fit: 1.85, yaw: Math.PI }, // hand-built voxel raider archer with a bow
    raider: { fit: 2.2, yaw: Math.PI, glow: 0xff6a1a }, // the Rock Golem, rigid block-part rig
    stone_wolf: { fit: 2.0, yaw: Math.PI, glow: 0xffa040 },
  },
  src: {}, // type -> { scene, clips:{idle,walk,run,attack,death}, scale, offY }
  loading: false,
};
// The GLB clips are named after the game's states: idle, walk, run, attack, death (warden has no run).
const CLIP_KEYS = { idle: [/^idle/i], walk: [/^walk/i], run: [/^run/i], attack: [/^attack/i], death: [/^death/i], cast: [/^cast/i], hit: [/^hit/i] };
function c3dLoadScript(url) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
function c3dInit() {
  if (C3D.loading || typeof THREE === 'undefined') return; C3D.loading = true;
  const cdn = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/';
  const need = [];
  if (!THREE.GLTFLoader) need.push(c3dLoadScript(cdn + 'loaders/GLTFLoader.js'));
  if (!THREE.SkeletonUtils) need.push(c3dLoadScript(cdn + 'utils/SkeletonUtils.js'));
  Promise.all(need).then(() => {
    const loader = new THREE.GLTFLoader();
    for (const type in C3D.defs) {
      // a page may carry the models itself as base64 (window.C3D_DATA); otherwise they are fetched from models/
      const b64 = window.C3D_DATA && window.C3D_DATA[type];
      if (b64) {
        const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        // the game file carries them gzipped (window.C3D_GZ) to stay small; the browser unpacks them
        const got = window.C3D_GZ ? (typeof DecompressionStream === 'function' ? new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : Promise.reject()) : Promise.resolve(u8.buffer);
        got.then(buf => loader.parse(buf, '', gl => c3dPrepare(type, gl), () => {}), () => { /* too old to unpack: keep block model */ });
      }
      else loader.load(C3D.base + type + '.glb', gl => c3dPrepare(type, gl), undefined, () => { /* keep block model */ });
    }
  }).catch(() => { /* offline: keep block models */ });
}
function c3dPick(clips, keys, used) {
  for (const re of keys) { const c = clips.find(c => re.test(c.name) && !used.has(c)); if (c) return c; }
  for (const re of keys) { const c = clips.find(c => re.test(c.name)); if (c) return c; }
  return null;
}
function c3dPrepare(type, gl) {
  const def = C3D.defs[type], root = gl.scene;
  root.updateMatrixWorld(true);
  // measure the bind pose to fit the model to the game's hitbox
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
  const scale = def.byLength ? def.byLength / Math.max(size.x, size.z) : def.fit / (size.y || 1);
  const ctr = box.getCenter(new THREE.Vector3());
  root.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.layers.enable(2);
    const src = Array.isArray(o.material) ? o.material : [o.material];
    // Lambert keeps the look in line with the block world and is cheap on phones; colour is tinted by mob light each frame.
    // PC copy keeps the normal map (Phong); phone uses Lambert. Glowing eyes and cracks come from the emissive map.
    const pc = typeof UMV_EDITION !== 'undefined' && UMV_EDITION === 'pc';
    const mats = src.map(m => {
      const o2 = { map: m.map || null, color: m.map && !o.geometry.attributes.color ? 0xffffff : (m.color || new THREE.Color(0x888888)).getHex(), skinning: !!o.isSkinnedMesh, vertexColors: !!o.geometry.attributes.color, transparent: !!m.transparent, alphaTest: m.alphaTest || 0, side: m.side };
      if (m.emissiveMap) { o2.emissiveMap = m.emissiveMap; o2.emissive = new THREE.Color(def.glow || 0xffffff); }
      else if (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0) o2.emissive = m.emissive.clone(); // glowing cubes of a voxel model
      let n; if (pc && m.normalMap) { o2.normalMap = m.normalMap; o2.shininess = 8; o2.specular = new THREE.Color(0x151515); n = new THREE.MeshPhongMaterial(o2); } else n = new THREE.MeshLambertMaterial(o2);
      // the game draws without sRGB output, so textures are used as stored, like the block colours
      for (const t of [n.map, n.emissiveMap]) if (t) { t.encoding = THREE.LinearEncoding; t.needsUpdate = true; }
      if (n.map && n.vertexColors) { n.map.magFilter = THREE.NearestFilter; } // cube tile of a voxel model keeps hard edges
      if (n.map) n.map.anisotropy = pc ? 8 : 2; n.userData.base = n.color.clone(); if (m.userData && m.userData.lid) n.userData.lid = [...m.userData.lid]; return n;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  });
  const clips = gl.animations || [], used = new Set(), cl = {};
  for (const k of ['death', 'attack', 'cast', 'hit', 'run', 'walk', 'idle']) { const c = c3dPick(clips, CLIP_KEYS[k], used); if (c) { cl[k] = c; used.add(c); } }
  // strip root motion: keep the root bone's height but not its forward travel, the game moves the body itself
  // def.hop shrinks a leaping attack to a short hop
  for (const k in cl) cl[k] = c3dInPlace(cl[k], k === 'attack' ? def.hop : null);
  // a long attack clip is cut to its strike (def.atk = [from, to] seconds) so it fits between two bites
  if (def.atk && cl.attack) cl.attack = THREE.AnimationUtils.subclip(cl.attack, 'attack', Math.round(def.atk[0] * 30), Math.round(def.atk[1] * 30), 30);
  // stand the idle pose on the ground: lowest foot or toe bone, less a little for the sole
  let floor = box.min.y;
  if (cl.idle) {
    const mx = new THREE.AnimationMixer(root); mx.clipAction(cl.idle).play(); mx.update(0); root.updateMatrixWorld(true);
    let lo = Infinity; const p = new THREE.Vector3();
    root.traverse(o => { if (o.isBone && /toe|foot/i.test(o.name)) lo = Math.min(lo, o.getWorldPosition(p).y); });
    if (isFinite(lo)) floor = lo - size.y * .025;
    mx.stopAllAction(); mx.uncacheRoot(root);
  }
  C3D.src[type] = { scene: root, clips: cl, scale, offX: -ctr.x, offZ: -ctr.z, offY: -floor };
}
function c3dInPlace(clip, hop) {
  // The game moves the body itself, so the hips keep their height and sway but not their travel.
  const c = clip.clone();
  for (const t of c.tracks) {
    if (!/^hips\.position$/i.test(t.name)) continue;
    const v = t.values, x0 = v[0], y0 = v[1], z0 = v[2], h = hop == null ? 1 : hop;
    for (let i = 0; i < v.length; i += 3) { v[i] = x0; const dy = v[i + 1] - y0; v[i + 1] = y0 + (dy > 0 ? dy * h : dy); v[i + 2] = z0; }
  }
  return c;
}
// The game draws mob shadows with its own depth material (matShM), which knows nothing of bones, so a creature's
// shadow would keep its rest pose. This adds three's skinning chunks to that shader; meshes without bones are unchanged.
function c3dSkinShadow() {
  if (C3D.shadowDone || typeof matShM === 'undefined' || !matShM || !/gl_Position=projectionMatrix\*modelViewMatrix\*vec4\(position,1\.0\)/.test(matShM.vertexShader)) return;
  matShM.vertexShader = '#include <common>\n#include <skinning_pars_vertex>\n' + matShM.vertexShader.replace('gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);',
    '\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\ngl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.0);');
  matShM.skinning = true; matShM.needsUpdate = true; C3D.shadowDone = true;
}
function c3dMake(type) {
  const s = C3D.src[type]; if (!s || !THREE.SkeletonUtils) return null;
  c3dSkinShadow();
  const def = C3D.defs[type], g = new THREE.Group(), inner = new THREE.Group();
  const model = THREE.SkeletonUtils.clone(s.scene), mats = [];
  model.traverse(o => { if (o.isMesh) { o.material = Array.isArray(o.material) ? o.material.map(m => { const c = m.clone(); c.userData.base = m.userData.base.clone(); mats.push(c); return c; }) : (() => { const c = o.material.clone(); c.userData.base = o.material.userData.base.clone(); mats.push(c); return c; })(); o.layers.enable(2); o.frustumCulled = false; } });
  model.position.set(s.offX, s.offY, s.offZ);
  inner.add(model); inner.scale.setScalar(s.scale); inner.rotation.y = def.yaw; g.add(inner);
  const mixer = new THREE.AnimationMixer(model), act = {};
  for (const k in s.clips) { act[k] = mixer.clipAction(s.clips[k]); if (k === 'attack' || k === 'death' || k === 'cast' || k === 'hit') { act[k].setLoop(THREE.LoopOnce, 1); act[k].clampWhenFinished = true; } }
  const bone = n => model.getObjectByName(n) || null;
  const anim = { mixer, act, cur: null, atkT: 0, type, bones: { head: bone('Head'), neck: bone('Neck1') || bone('Neck'), spine: bone('Spine1'), jaw: bone('Jaw'), tail: ['Tail1', 'Tail2', 'Tail3'].map(bone).filter(Boolean) }, eyes: mats.filter(m => m.userData.lid), dt: null };
  for (const m of anim.eyes) m.userData.open = m.userData.base.clone();
  if (act.idle) { act.idle.play(); anim.cur = 'idle'; }
  return { g, parts: { legs: [] }, mats, anim };
}
function c3dFade(a, k, dur) {
  if (a.cur === k || !a.act[k]) return;
  const nx = a.act[k]; nx.reset(); nx.setEffectiveWeight(1); nx.play();
  if (a.cur && a.act[a.cur]) a.act[a.cur].crossFadeTo(nx, dur, false);
  a.cur = k;
}
// Called once per frame for each creature that has a rigged model.
function c3dAnimate(e, dt, sp, d) {
  const a = e.anim; if (!a) return;
  if (e.atkCd > (d.boss ? 1.45 : .95) && a.act.attack && a.atkT <= 0) { const dur = a.act.attack.getClip().duration, fit = d.boss ? 1.5 : 1.05; a.act.attack.timeScale = Math.max(1, dur / fit); a.atkT = dur / a.act.attack.timeScale; c3dFade(a, 'attack', .1); }
  a.atkT -= dt;
  if (a.atkT <= 0) {
    const k = sp > d.speed * 1.25 && a.act.run ? 'run' : sp > .25 && (a.act.walk || a.act.run) ? (a.act.walk ? 'walk' : 'run') : 'idle';
    c3dFade(a, k, .25);
    // match leg speed to ground speed so feet do not slide
    if (a.act.walk) a.act.walk.timeScale = clamp(sp / Math.max(.5, d.speed), .5, 1.8);
    if (a.act.run) a.act.run.timeScale = clamp(sp / Math.max(1, d.run), .6, 1.5);
  }
  a.mixer.update(dt);
  c3dDetail(e, dt, sp, d);
}
// ----- small lifelike motion on top of the clips: blinking, eyes and head that follow you or glance around,
// breathing, tail sway and flicks, and a few idle habits (look around, sniff or preen, head shake, chew)
const _dq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _ax = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function c3dTurn(b, axis, ang) { // turn a bone by ang around a world axis, after the clip has posed it
  if (!b || !ang) return; b.parent.getWorldQuaternion(_pq); _ax.copy(axis).applyQuaternion(_pq.invert()); _dq.setFromAxisAngle(_ax, ang); b.quaternion.premultiply(_dq);
}
const C3D_BIRDS = {}, C3D_UPRIGHT = { husk: 1, warden: 1, raider: 1, hollowhorn: 1, trader: 1, archer: 1 };
function c3dDetail(e, dt, sp, d) {
  const a = e.anim, B = a.bones; if (!B.head) return;
  const pl = typeof P !== 'undefined' ? P : null, dx = pl ? pl.pos.x - e.pos.x : 99, dz = pl ? pl.pos.z - e.pos.z : 99, dist = Math.hypot(dx, dz);
  if (dist > 32 || e.dying) return; // too far to see the detail
  const S = a.dt || (a.dt = { t: Math.random() * 9, ly: 0, lp: 0, ty: 0, tp: 0, glance: 1 + Math.random() * 3, blink: 1 + Math.random() * 4, shut: 0, idle: 3 + Math.random() * 5, act: null, at: 0, flick: 2 + Math.random() * 5, fl: 0 });
  S.t += dt; S.glance -= dt; S.blink -= dt; S.flick -= dt;
  const bird = C3D_BIRDS[a.type], upright = C3D_UPRIGHT[a.type], lim = bird ? 1.3 : upright ? .9 : 1.0;
  // where to look: at you when you are close and in front, else a glance somewhere every few seconds
  const rel = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - e.yaw), Math.cos(Math.atan2(-dx, -dz) - e.yaw));
  if (e.state === 'flee' || sp > (d.run || 4) * .8) { S.ty = 0; S.tp = 0; }
  else if (pl && dist < 11 && dist > e.hw + .6 && Math.abs(rel) < lim + .5) { S.ty = clamp(rel, -lim, lim); S.tp = clamp(Math.atan2(pl.pos.y + 1.5 - (e.pos.y + e.h * .85), dist), -.45, .45); }
  else if (S.glance <= 0) { S.glance = 1.5 + Math.random() * 3; const r = Math.random(); S.ty = r < .3 ? 0 : (Math.random() * 2 - 1) * lim * .7; S.tp = (Math.random() * 2 - 1) * .2; }
  // idle habits while standing still
  let hy = 0, hp = 0, jaw = 0, tail = 0;
  if (sp < .25 && e.state !== 'chase') {
    S.idle -= dt;
    if (!S.act && S.idle <= 0) { const opts = upright ? ['look', 'shake'] : bird ? ['look', 'preen', 'shake'] : ['look', 'sniff', 'shake', 'tail']; S.act = opts[Math.floor(Math.random() * opts.length)]; S.at = 0; S.idle = 4 + Math.random() * 6; }
  } else S.act = null;
  if (S.act) {
    S.at += dt; const k = S.at;
    if (S.act === 'look') { const u = k / 3; hy = Math.sin(u * Math.PI * 2) * lim * .8 * Math.sin(Math.min(1, u) * Math.PI); if (u >= 1) S.act = null; }
    else if (S.act === 'sniff') { const u = k / 2.4; hp = -.55 * Math.sin(Math.min(1, u) * Math.PI); jaw = u > .25 && u < .8 ? .08 * (1 + Math.sin(k * 18)) : 0; hp += .04 * Math.sin(k * 14) * (u > .2 && u < .8); if (u >= 1) S.act = null; }
    else if (S.act === 'preen') { const u = k / 2.2, w = Math.sin(Math.min(1, u) * Math.PI); hy = 1.5 * w * (S.side || (S.side = Math.random() < .5 ? -1 : 1)); hp = -.5 * w + .06 * Math.sin(k * 20) * w; if (u >= 1) { S.act = null; S.side = 0; } }
    else if (S.act === 'shake') { const u = k / .7; hy = .35 * Math.sin(k * 26) * (1 - Math.min(1, u)); if (u >= 1) S.act = null; }
    else if (S.act === 'tail') { const u = k / 1.2; tail = .5 * Math.sin(k * 16) * (1 - Math.min(1, u)); if (u >= 1) S.act = null; }
  }
  // follow the look target smoothly; an idle habit takes over the head while it plays
  const kk = Math.min(1, dt * (S.act ? 3 : 5)); S.ly += ((S.act ? 0 : S.ty) - S.ly) * kk; S.lp += ((S.act ? 0 : S.tp) - S.lp) * kk;
  const yaw = S.ly + hy, pitch = S.lp + hp;
  _ax.set(Math.cos(e.yaw), 0, -Math.sin(e.yaw)); const right = _ax.clone();
  c3dTurn(B.neck, _up, yaw * .4); c3dTurn(B.head, _up, yaw * .6);
  c3dTurn(B.neck, right, pitch * .4); c3dTurn(B.head, right, pitch * .6);
  // breathing: the chest rises and falls, faster after running
  const br = Math.sin(S.t * (sp > 3 ? 7 : 2.4)) * (sp > 3 ? .03 : .022);
  c3dTurn(B.spine, right, br); c3dTurn(B.neck, right, -br * .7);
  if (B.jaw && jaw) c3dTurn(B.jaw, right, -jaw);
  // tail: slow sway with a quick flick now and then
  if (B.tail.length) { if (S.flick <= 0) { S.flick = 2 + Math.random() * 6; S.fl = .5; } S.fl = Math.max(0, S.fl - dt); const sway = .08 * Math.sin(S.t * 1.3) + tail + (S.fl > 0 ? .35 * Math.sin(S.fl * 30) * S.fl * 2 : 0); for (const b of B.tail) c3dTurn(b, _up, sway); }
  // blinking: eye cubes take the colour of the skin around them for a moment, sometimes twice
  if (a.eyes.length) {
    if (S.blink <= 0) { S.shut = .13; S.blink = Math.random() < .2 ? .25 : 2 + Math.random() * 4.5; }
    S.shut -= dt; const shut = S.shut > 0;
    if (shut !== S.wasShut) { for (const m of a.eyes) { if (shut) m.userData.base.setRGB(m.userData.lid[0], m.userData.lid[1], m.userData.lid[2]); else m.userData.base.copy(m.userData.open); } S.wasShut = shut; }
  }
}
// A one-shot clip (the goat king's spell cast or a flinch) that holds off the walk and idle choice while it plays; returns its length.
function c3dOnce(e, k, fit) {
  const a = e.anim; if (!a || !a.act[k]) return 0; const ac = a.act[k], dur = ac.getClip().duration; ac.timeScale = fit ? dur / fit : 1;
  if (a.cur === k) ac.reset(); else c3dFade(a, k, .12); a.atkT = dur / ac.timeScale; return a.atkT;
}
// A short death animation before the body is removed; returns true when one was started.
function c3dDie(e) {
  const a = e.anim; if (!a || !a.act.death) return false;
  c3dFade(a, 'death', .1); e.dying = Math.min(C3D.defs[a.type] && C3D.defs[a.type].boss ? 4.6 : 1.6, a.act.death.getClip().duration);
  return true;
}
// Bodies that are playing their death animation: no longer creatures (no AI, no hits), removed when it ends.
const c3dCorpses = [];
function c3dCorpse(e) {
  if (!c3dDie(e)) return false;
  const i = mobs.indexOf(e); if (i >= 0) mobs.splice(i, 1);
  c3dCorpses.push({ e, t: e.dying + .8 });
  return true;
}
function c3dCorpseTick(dt) {
  for (let i = c3dCorpses.length - 1; i >= 0; i--) {
    const c = c3dCorpses[i], e = c.e; c.t -= dt; e.anim.mixer.update(dt);
    if (typeof mobLight === 'function') { const L = mobLight(e) * 1.25; for (const m of e.mats) m.color.copy(m.userData.base).multiplyScalar(L); } // no hurt flash on a body
    if (c.t < .8) e.mesh.position.y = e.pos.y - (.8 - c.t) * .6; // sink into the ground at the end
    if (c.t <= 0) { scene.remove(e.mesh); e.mats.forEach(m => m.dispose()); c3dCorpses.splice(i, 1); }
  }
}
function c3dClearCorpses() { while (c3dCorpses.length) { const c = c3dCorpses.pop(); scene.remove(c.e.mesh); c.e.mats.forEach(m => m.dispose()); } }
c3dInit();
