// ===== Rigged GLB creatures (Rodin models). Falls back to the block models when a file is missing. =====
// Files live next to index.html in models/<type>.glb (phone copy) and pc/models/<type>.glb (PC copy).
// Each GLB holds one skinned mesh with its skeleton and the clips named in CLIP_KEYS below.
const C3D = {
  base: 'models/',
  // fit: target height in blocks (matches MOBDEF h), yaw: turn so the model faces -Z like the block models
  defs: {
    deer: { fit: 1.45, yaw: Math.PI },
    boar: { fit: .95, yaw: Math.PI },
    wolf: { fit: 1.0, yaw: Math.PI },
    husk: { fit: 1.85, yaw: Math.PI, glow: 0xff7a30, atk: [1.4, 2.8], hop: .5 },
    crawler: { fit: .62, yaw: Math.PI, byLength: 1.5 },
    warden: { fit: 2.7, yaw: Math.PI, atk: [1.4, 2.8], hop: .5 },
  },
  src: {}, // type -> { scene, clips:{idle,walk,run,attack,death}, scale, offY }
  loading: false,
};
// The GLB clips are named after the game's states: idle, walk, run, attack, death (warden has no run).
const CLIP_KEYS = { idle: [/^idle/i], walk: [/^walk/i], run: [/^run/i], attack: [/^attack/i], death: [/^death/i] };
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
      if (b64) { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); loader.parse(u8.buffer, '', gl => c3dPrepare(type, gl), () => {}); }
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
      const o2 = { map: m.map || null, color: m.map ? 0xffffff : (m.color || new THREE.Color(0x888888)).getHex(), skinning: !!o.isSkinnedMesh, transparent: !!m.transparent, alphaTest: m.alphaTest || 0, side: m.side };
      if (m.emissiveMap) { o2.emissiveMap = m.emissiveMap; o2.emissive = new THREE.Color(def.glow || 0xffffff); }
      let n; if (pc && m.normalMap) { o2.normalMap = m.normalMap; o2.shininess = 8; o2.specular = new THREE.Color(0x151515); n = new THREE.MeshPhongMaterial(o2); } else n = new THREE.MeshLambertMaterial(o2);
      // the game draws without sRGB output, so textures are used as stored, like the block colours
      for (const t of [n.map, n.emissiveMap]) if (t) { t.encoding = THREE.LinearEncoding; t.needsUpdate = true; }
      if (n.map) n.map.anisotropy = pc ? 8 : 2; n.userData.base = n.color.clone(); return n;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  });
  const clips = gl.animations || [], used = new Set(), cl = {};
  for (const k of ['death', 'attack', 'run', 'walk', 'idle']) { const c = c3dPick(clips, CLIP_KEYS[k], used); if (c) { cl[k] = c; used.add(c); } }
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
  for (const k in s.clips) { act[k] = mixer.clipAction(s.clips[k]); if (k === 'attack' || k === 'death') { act[k].setLoop(THREE.LoopOnce, 1); act[k].clampWhenFinished = true; } }
  const anim = { mixer, act, cur: null, atkT: 0 };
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
}
// A short death animation before the body is removed; returns true when one was started.
function c3dDie(e) {
  const a = e.anim; if (!a || !a.act.death) return false;
  c3dFade(a, 'death', .1); e.dying = Math.min(1.6, a.act.death.getClip().duration);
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
