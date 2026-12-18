// ===== Lush grass: thick grass carpet, ground foliage, step trails, rolling wind gusts, rain-soaked grass =====
// Setting "Lush grass": 0 Off (classic look), 1 Light (phones), 2 Full (PC). Battery saver turns it off.
// The carpet is built by the chunk mesher (world.js lushTop/rosette); the shader (engine.js sway) bends it with
// gusts, flattens it where the trail map says feet passed, droops it in rain and sinks it into the turf with distance.
const LUSH_REP = {}, LUSH_DIRT = {};
for (const k of ['tallgrass', 'grass_short', 'grass_wild']) if (B[k] !== undefined) LUSH_REP[B[k]] = 1;
for (const k of ['dirt', 'coarse_dirt', 'podzol', 'path', 'mud']) if (B[k] !== undefined) LUSH_DIRT[B[k]] = 1;
function lushLvl() { if (typeof settings === 'undefined' || settings.batt) return 0; const v = settings.lush; return v === 0 || v === 1 || v === 2 ? v : MOBILE ? (settings.gfx === 'low' ? 0 : 1) : 2; }
function setLush(v) { settings.lush = +v; saveSettings(); for (const id of ['tLush', 'sLush']) if ($(id)) $(id).value = lushLvl(); if (game.w) for (const c of game.w.chunks.values()) c.dirty = true; }

// ----- step trail map: 128 x 128 cells over 64 x 64 blocks around the player -----
const TRL = { N: 128, S: 64, ox: 0, oz: 0, f: new Float32Array(128 * 128), d: new Uint8Array(128 * 128), tex: null, live: 0, up: 0, last: 0 };
function trlInit() {
  TRL.tex = new THREE.DataTexture(TRL.d, TRL.N, TRL.N, THREE.LuminanceFormat, THREE.UnsignedByteType);
  TRL.tex.magFilter = TRL.tex.minFilter = THREE.LinearFilter; TRL.tex.generateMipmaps = false; TRL.tex.needsUpdate = true;
  UNI.uTrail.value = TRL.tex;
}
function trlCenter(x, z) { // keep the map centred on the player, sliding what is already trodden
  const nx = Math.round(x / 16) * 16, nz = Math.round(z / 16) * 16; if (nx === TRL.ox && nz === TRL.oz) return;
  const N = TRL.N, k = N / TRL.S, sx = Math.round((nx - TRL.ox) * k), sz = Math.round((nz - TRL.oz) * k), o = new Float32Array(N * N);
  if (Math.abs(sx) < N && Math.abs(sz) < N) for (let j = 0; j < N; j++) { const j2 = j + sz; if (j2 < 0 || j2 >= N) continue; for (let i = 0; i < N; i++) { const i2 = i + sx; if (i2 >= 0 && i2 < N) o[j * N + i] = TRL.f[j2 * N + i2]; } }
  TRL.f = o; TRL.ox = nx; TRL.oz = nz; TRL.live = 1; UNI.uTrailO.value.set(nx, nz, TRL.S);
}
function trlStamp(x, z, r) {
  const N = TRL.N, k = N / TRL.S, cx = (x - TRL.ox) * k + N / 2, cz = (z - TRL.oz) * k + N / 2, rr = r * k;
  for (let j = Math.max(0, Math.floor(cz - rr)); j <= Math.min(N - 1, Math.ceil(cz + rr)); j++) for (let i = Math.max(0, Math.floor(cx - rr)); i <= Math.min(N - 1, Math.ceil(cx + rr)); i++) {
    const d = Math.hypot(i + .5 - cx, j + .5 - cz) / rr; if (d >= 1) continue; const v = Math.min(1, (1 - d) * 1.7), q = j * N + i; if (v > TRL.f[q]) { TRL.f[q] = v; TRL.live = 1; } }
}
function lushTick() {
  const L = lushLvl(); if (!TRL.tex && typeof THREE !== 'undefined' && UNI.uTrail) trlInit();
  if (!L || !game.w || game.state === 'title') { UNI.uLushT.value.set(-9, -9, -9); return; }
  UNI.uLushT.value.set(tile('lush_a'), tile('lush_b'), tile('lush_leaf'));
  UNI.uLushFar.value = L === 2 ? Math.min(52, 26 + settings.dist * 4) : 24;
  UNI.uLushWet.value = Math.min(1, UNI.uWet.value * 1.2);
  if (typeof camPos !== 'undefined') UNI.uLushCam.value.copy(camPos);
  const now = performance.now(), dt = Math.min(.25, (now - (TRL.last || now)) / 1000); TRL.last = now;
  trlCenter(P.pos.x, P.pos.z);
  // feet: the player (not while flying or spectating) and every creature nearby
  if (!P.fly && !P.spectator && !P.dead) trlStamp(P.pos.x, P.pos.z, .55);
  for (const e of mobs) { if (!e || !e.pos || e.dead) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z; if (dx * dx + dz * dz < 900) trlStamp(e.pos.x, e.pos.z, e.big ? .9 : .6); }
  // grass stands back up over about 9 seconds
  TRL.up += dt; if (TRL.up < .066 || !TRL.live) return;
  const dec = TRL.hold ? 0 : TRL.up / 9, f = TRL.f, d = TRL.d; let any = 0; TRL.up = 0;
  for (let i = 0; i < f.length; i++) { let v = f[i]; if (v > 0) { v -= dec; if (v < 0) v = 0; f[i] = v; any = 1; } d[i] = v * 255; }
  TRL.live = any && !TRL.hold; TRL.tex.needsUpdate = true;
}

// ----- settings: a Lush grass picker next to Grass density (pause and title settings) -----
function lushUI() {
  for (const [pre] of [['t'], ['s']]) { const g = $(pre + 'Grass'); if (!g || $(pre + 'Lush')) continue;
    const lb = document.createElement('label'); lb.className = 'f'; lb.htmlFor = pre + 'Lush'; lb.textContent = 'Lush grass';
    const se = document.createElement('select'); se.id = pre + 'Lush'; se.innerHTML = '<option value="0">Off (classic look)</option><option value="1">Light (phones)</option><option value="2">Full (PC)</option>';
    se.value = lushLvl(); se.onchange = () => setLush(se.value); g.after(lb, se); }
}
// phone quality presets pick a lush level too (Low turns it off)
if (typeof phQuality === 'function') { const _phq = phQuality; phQuality = function (q) { _phq(q); if (PH_Q[q]) setLush(q === 'low' ? 0 : 1); }; }
{ const _rf = renderFrame; renderFrame = function () { try { lushTick(); } catch (e) { } return _rf.apply(this, arguments); }; }
setTimeout(() => { try { lushUI(); } catch (e) { } }, 0);
if (typeof phBattery === 'function') { const _phb = phBattery; phBattery = function (on) { _phb(on); setLush(settings.lush === undefined ? lushLvl() : settings.lush); }; }
