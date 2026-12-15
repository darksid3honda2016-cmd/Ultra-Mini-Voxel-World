// ===== HD sound and effects =====
// Every sound here is synthesised in code with Web Audio (no sound files, nothing to license, no download size).
// It adds a limiter and a room/cave reverb to the whole mix, layered sounds for each material and action, new sounds
// (swings, jumps, landings, menu clicks, creature footsteps, cave drips, lava, streams, leaves in the wind) and
// voxel-style effects to match: dust, sparks, glints, splashes, hit flashes, explosion fire and smoke.
// Phone: shorter reverb, fewer voices and particles, a smaller look-around for nearby lava and water.
const HD_LO = typeof MOBILE !== 'undefined' && MOBILE;
const HDX = { on: false, scanT: 0, near: { lava: 0, ld: 99, water: 0, leaf: 0, pts: [] }, dripT: 2, gloopT: 1, wasG: true, vy: 0, wasW: false, mobT: 0, mobV: 0, feet: new WeakMap(), kinds: new Map(), pal: {} };
const hR = (a, b) => a + Math.random() * (b - a);

// ----- the mix: limiter, reverb send, extra ambience loops -----
function hdBus() {
  const ctx = AU.ctx; if (!ctx) return false; if (HDX.on) return true; HDX.on = true;
  try {
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .22;
    AU.master.disconnect(); AU.master.connect(comp); comp.connect(ctx.destination);
    // the "room" is a burst of decaying noise; outdoors gets a touch of it, caves a lot
    const len = (HD_LO ? .9 : 2.2) * ctx.sampleRate | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 60 ? i / 60 : 1); }
    const cv = ctx.createConvolver(), send = ctx.createGain(), lp = ctx.createBiquadFilter(); cv.buffer = ir; send.gain.value = .1; lp.type = 'lowpass'; lp.frequency.value = 5200;
    AU.master.connect(send); send.connect(lp).connect(cv).connect(comp); AU.revSend = send;
    const loop = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = AU.noise; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(AU.master); s.start(0, Math.random()); return { g, fl }; };
    AU.lavaL = loop('lowpass', 150, 1.2); AU.stream = loop('bandpass', 950, .6); AU.leaves = loop('highpass', 3600, .7);
  } catch (e) { }
  return true;
}
function hdOut(pan, vol = 1) {
  const ctx = AU.ctx, g = ctx.createGain(); g.gain.value = vol; if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p).connect(AU.master); } else g.connect(AU.master); return g;
}
// a burst of filtered noise; f2 sweeps the filter across its length
function hN(d, dur, f, vol, type = 'bandpass', q = 1, f2 = 0, out) {
  const ctx = AU.ctx, t = ctx.currentTime + d, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = AU.noise; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.004, dur * .2)); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
  s.connect(fl).connect(g).connect(out || AU.master); s.start(t, Math.random() * 1.5); s.stop(t + dur + .03);
}
// a pitched blip, sweeping to f2 if given
function hT(d, dur, f, vol, type = 'sine', f2 = 0, out, atk = .003) {
  const ctx = AU.ctx, t = ctx.currentTime + d, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0006, t + dur); o.connect(g).connect(out || AU.master); o.start(t); o.stop(t + dur + .03);
}
// a struck bar: inharmonic partials that ring and fade (metal, ore, glass)
function hRing(d, f, dur, vol, out) { for (const [m, a] of HD_LO ? [[1, 1], [2.76, .5]] : [[1, 1], [2.76, .5], [5.4, .28], [8.93, .14]]) hT(d, dur / Math.sqrt(m), f * m, vol * a, 'sine', 0, out, .001); }
// a scatter of tiny clicks: rubble, gravel, crumbs, crackle
function hGr(d, n, span, f, fr, vol, out, q = 3) { if (HD_LO) n = Math.ceil(n * .6); for (let i = 0; i < n; i++) { const u = Math.random(); hN(d + span * u * u, .012 + Math.random() * .03, f * (1 - fr / 2 + Math.random() * fr), vol * (1 - u * .7) * (.5 + Math.random() * .5), 'bandpass', q, 0, out); } }

// ----- materials -----
function hdKind(b) {
  if (!b) return 'stone'; const k = b.key || b.name || ''; let r = HDX.kinds.get(k); if (r) return r;
  r = /(^|_)ore($|_)/.test(k) ? 'ore' : /iron|anvil|metal|copper|gold_block|steel|bronze|bell|lantern|chain|cauldron/.test(k) ? 'metal' : /wool|bed|carpet|cloth|banner/.test(k) ? 'wool'
    : /^(grass|tall_grass|fern|flower|wheat|crop)/.test(k) ? 'grass' : sndKind(b);
  HDX.kinds.set(k, r); return r;
}
function hdHit(k, tool, v, d = 0, out) {
  const p = hR(.9, 1.12);
  switch (k) {
    case 'stone': case 'ore':
      hN(d, .03, 3800 * p, v * .7, 'highpass', .7, 0, out); hN(d, .07, 1100 * p, v * .8, 'bandpass', 1.8, 600, out); hT(d, .09, 190 * p, v * .55, 'sine', 95, out);
      if (tool === 'pick') hRing(d, 2300 * p, .18, v * .14, out); if (k === 'ore') hRing(d + .005, 3300 * p, .3, v * .09, out); break;
    case 'metal': hRing(d, 900 * p, .6, v * .28, out); hN(d, .03, 3000, v * .4, 'highpass', .7, 0, out); break;
    case 'glass': hRing(d, 2800 * p, .25, v * .16, out); hN(d, .025, 6000, v * .5, 'highpass', .7, 0, out); break;
    case 'wood': hT(d, .1, 240 * p, v * .5, 'triangle', 150, out); hN(d, .06, 750 * p, v * .7, 'bandpass', 3, 0, out); hT(d, .16, 420 * p, v * .1, 'sine', 400, out);
      if (tool === 'axe') hN(d, .04, 2200, v * .5, 'bandpass', 1.2, 900, out); break;
    case 'soft': case 'grass': hN(d, .09, 520 * p, v * .9, 'lowpass', 1, 260, out); hGr(d, 4, .06, 1500, .6, v * .35, out); hT(d, .07, 110 * p, v * .5, 'sine', 70, out);
      if (k === 'grass') hN(d, .08, 4200, v * .22, 'highpass', .7, 0, out); break;
    case 'sand': hN(d, .12, 2600 * p, v * .55, 'bandpass', .8, 1400, out); hGr(d, 6, .1, 3000, .8, v * .3, out); break;
    case 'snow': hGr(d, 5, .09, 1500, .5, v * .7, out, 4); hN(d, .1, 900, v * .3, 'lowpass', 1, 0, out); break;
    case 'leaf': hN(d, .14, 3600 * p, v * .45, 'highpass', .7, 0, out); hGr(d, 5, .12, 2800, 1, v * .3, out); break;
    case 'wool': hN(d, .08, 380 * p, v * .7, 'lowpass', .7, 0, out); hT(d, .06, 90, v * .35, 'sine', 60, out); break;
    case 'water': hN(d, .16, 1400 * p, v * .7, 'lowpass', 1, 380, out); for (let i = 0; i < 2; i++) hT(d + .03 + i * .05, .05, hR(500, 900), v * .2, 'sine', hR(1100, 1800), out); break;
    default: hN(d, .06, 1500, v, 'bandpass', 1, 0, out);
  }
}
function hdSplash(v, out) {
  hN(0, .5, 2600, v * .7, 'lowpass', .8, 300, out); hT(0, .12, 140, v * .4, 'sine', 70, out); hGr(.08, 8, .5, 3000, .8, v * .15, out);
  for (let i = 0; i < (HD_LO ? 3 : 6); i++) hT(.08 + i * .05 + Math.random() * .04, .06, hR(400, 900), v * .1, 'sine', hR(1200, 2200), out);
}
function hdBreak(k, v) {
  hdHit(k, null, v * 1.1);
  switch (k) {
    case 'stone': case 'ore': hGr(.03, 14, .38, 2400, 1, v * .5); hN(.02, .5, 700, v * .35, 'lowpass', .7, 180); hT(0, .22, 85, v * .6, 'sine', 45);
      if (k === 'ore') for (let i = 0; i < 3; i++) hRing(.05 + i * .06, hR(2600, 4200), .3, v * .06); break;
    case 'metal': hRing(.04, 620, 1.1, v * .22); hGr(.05, 6, .3, 3200, .8, v * .3); break;
    case 'glass': for (let i = 0; i < (HD_LO ? 6 : 11); i++) hRing(i * .022 + Math.random() * .02, hR(2400, 7200), hR(.12, .4), v * .07); hN(0, .3, 5000, v * .6, 'highpass', .7); hGr(.08, 8, .45, 6000, .6, v * .18); break;
    case 'wood': for (let i = 0; i < 3; i++) hN(i * .045, .05, hR(1400, 2600), v * .5, 'bandpass', 2, 700); hT(0, .2, 120, v * .5, 'triangle', 70); hGr(.12, 5, .25, 1800, .8, v * .25); break;
    case 'soft': case 'grass': hN(0, .3, 600, v * .55, 'lowpass', 1, 150); hGr(.04, 9, .35, 1300, .8, v * .35); break;
    case 'sand': hN(0, .45, 2200, v * .4, 'bandpass', .7, 700); hGr(.03, 14, .5, 3200, .9, v * .25); break;
    case 'snow': hGr(0, 8, .25, 1400, .6, v * .6, null, 4); hN(0, .3, 1100, v * .3, 'lowpass', 1, 400); break;
    case 'leaf': hN(0, .4, 3200, v * .5, 'highpass', .7); hGr(.02, 12, .5, 2600, 1, v * .3); break;
    case 'wool': hN(0, .2, 400, v * .6, 'lowpass', .7, 200); break;
    case 'water': hdSplash(v * .8); break;
  }
}
// a creature's call: a buzzy voice through two vowel-like filters, with a growl under deep ones
function hdVoice(f, out) {
  const ctx = AU.ctx, t = ctx.currentTime, dur = hR(.28, .55), p = f * hR(.85, 1.15), deep = f < 170;
  const o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(p * 1.05, t); o.frequency.linearRampToValueAtTime(p * 1.2, t + dur * .3); o.frequency.exponentialRampToValueAtTime(p * .7, t + dur);
  lfo.frequency.value = deep ? hR(22, 34) : hR(5, 8); lg.gain.value = p * (deep ? .06 : .03); lfo.connect(lg).connect(o.frequency);
  f1.type = f2.type = 'bandpass'; f1.frequency.value = Math.min(4000, p * 3.2 + 300); f2.frequency.value = Math.min(6000, p * 7 + 900); f1.Q.value = 4; f2.Q.value = 6;
  o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(out || AU.master);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.4, t + .04); g.gain.setValueAtTime(.34, t + dur * .6); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
  o.start(t); lfo.start(t); o.stop(t + dur + .05); lfo.stop(t + dur + .05);
  if (deep) hN(0, dur, 320, .07, 'lowpass', 1, 140, out); else hN(0, dur * .7, Math.min(8000, p * 4), .03, 'bandpass', 2, 0, out);
}
function hdWhoosh(v, d = 0) { hN(d, .16, 500, v, 'bandpass', 1.4, 2600); hN(d + .02, .12, 2600, v * .5, 'bandpass', 2, 900); }

// ----- every action's sound -----
const HDS = {
  dig(mat, blk) { const k = blk ? hdKind(blk) : mat === 'axe' ? 'wood' : mat === 'shovel' ? 'soft' : 'stone'; hdHit(k, mat, .22); if (typeof ix !== 'undefined' && ix.prog > 0) hdDigFx(k, mat, blk); },
  break(mat, blk) { hdBreak(blk ? hdKind(blk) : mat === 'axe' ? 'wood' : mat === 'shovel' ? 'soft' : 'stone', .34); },
  place(mat, blk) { const k = blk ? hdKind(blk) : 'stone'; hT(0, .1, 130, .3, 'sine', 65); hdHit(k, null, .24); hdPlaceFx(blk); },
  step(mat, blk) {
    const sp = Math.hypot(P.vel.x, P.vel.z), v = sp > 6 ? .1 : .07, k = P.inWater ? 'water' : blk ? hdKind(blk) : 'soft';
    hdHit(k, null, v); hdHit(k, null, v * .6, .07); hdStepFx(k, blk, sp);
  },
  hit() { hdWhoosh(.18); hT(.05, .12, 140, .5, 'sine', 55); hN(.05, .08, 500, .6, 'lowpass', 1); hGr(.05, 3, .04, 1800, .5, .25); },
  hurt() { hT(0, .18, 110, .55, 'sine', 45); hN(0, .06, 900, .4, 'lowpass', 1); const o = hdOut(0, 1); hN(.02, .2, 700, .22, 'bandpass', 3, 520, o); hN(.02, .18, 1150, .12, 'bandpass', 4, 900, o); game.shake = Math.max(game.shake || 0, .25); },
  eat() { for (let i = 0; i < 3; i++) { hN(i * .16, .05, 1900, .25, 'bandpass', 1.5); hGr(i * .16, 3, .05, 2600, .6, .12); } hT(.52, .12, 320, .15, 'sine', 160); hdCrumbs(); },
  craft() { hdHit('wood', null, .18); hdHit('wood', null, .14, .12); hRing(.22, 1500, .4, .06); hT(.3, .5, 1568, .05); hT(.38, .6, 2093, .035); },
  splash() { hdSplash(.45); if (P.inWater) hdSplashFx(P.pos.x, P.pos.y + .2, P.pos.z, 1); },
  pick() { hT(0, .07, hR(620, 760), .12, 'sine', hR(1300, 1500)); hT(.04, .12, hR(1200, 1500), .05, 'triangle'); },
  boom() {
    hN(0, .05, 6000, .9, 'highpass', .7); hN(0, 1.6, 1200, .9, 'lowpass', .7, 90); hT(0, 1.3, 60, .8, 'sine', 26); hN(.1, 2.2, 200, .5, 'lowpass', 1); hGr(.35, 20, 1.4, 2200, 1, .22);
    if (AU.revSend) { const t = AU.ctx.currentTime; AU.revSend.gain.setTargetAtTime(.5, t, .01); AU.revSend.gain.setTargetAtTime(HDX.rev || .1, t + .4, .6); }
  },
  mob(f) { const now = performance.now(); if (now - HDX.mobT < 90) return; HDX.mobT = now; hdVoice(typeof f === 'number' ? f : 140); },
  fire() { hN(0, .6, 300, .35, 'bandpass', 1.2, 2600); hN(.05, .5, 180, .3, 'lowpass', 1); hGr(.1, 8, .6, 3500, .8, .12); },
  win() { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { hT(i * .11, .9, f, .09); hT(i * .11, .6, f * 2, .025); hT(i * .11, .4, f * 3.01, .012); }); hGr(.5, 10, .8, 7000, .5, .05); hdWinFx(); },
  swing() { hdWhoosh(.2); },
  jump() { hN(0, .12, 900, .06, 'bandpass', .8, 1800); },
  land(v) { const blk = game.w && BLOCKS[game.w.get(Math.floor(P.pos.x), Math.floor(P.pos.y - .1), Math.floor(P.pos.z))], k = hdKind(blk), a = clamp((v - 8) / 14, .2, 1); hT(0, .2, 95, .5 * a, 'sine', 40); hdHit(k, null, .3 * a); hdHit(k, null, .2 * a, .05); hdLandFx(k, blk, a); },
  ui() { hN(0, .02, 3500, .07, 'bandpass', 2); hT(0, .03, 900, .035, 'triangle', 700); }
};
const _hdSfx = sfx;
sfx = function (n, mat, blk) {
  if (!HDS[n] || !hdBus()) return _hdSfx(n, mat, blk);
  if (typeof padRumble === 'function') { if (n === 'hurt') padRumble(.8, .4, 220); else if (n === 'boom') padRumble(1, 1, 500); else if (n === 'hit') padRumble(.35, .5, 90); else if (n === 'break') padRumble(.15, .35, 70); }
  try { HDS[n](mat, blk); } catch (e) { }
};

// ----- effects (voxel style: glowing sparks, soft dust, tumbling bits) -----
function hdPals() {
  if (HDX.pal.glint !== undefined || typeof GK_PAL === 'undefined') return; const C = (r, g, b) => new THREE.Color(r, g, b);
  HDX.pal.glint = GK_PAL.push([C(.25, .45, .8), C(1, 1, 1)]) - 1; HDX.pal.gold = GK_PAL.push([C(.5, .28, 0), C(1, .93, .55)]) - 1;
  HDX.pal.emer = GK_PAL.push([C(0, .25, .08), C(.6, 1, .75)]) - 1; HDX.pal.hit = GK_PAL.push([C(.6, .05, .02), C(1, .92, .82)]) - 1;
}
const hdN = n => Math.max(1, Math.round(HD_LO ? n * .5 : n));
function hdL(x, y, z) { const w = game.w; if (!w) return 1; try { return clamp(Math.max(w.skyAt(Math.floor(x), Math.floor(y), Math.floor(z)) * (.12 + .88 * (game.dayL ?? 1)), w.blockLightAt(x, y, z) * 1.1), .15, 1); } catch (e) { return 1; } }
function hdCol(b) { const a = (b && typeof tileAvg !== 'undefined' && tileAvg[b.faces[2]]) || [140, 135, 125]; return [a[0] / 255, a[1] / 255, a[2] / 255]; }
function hdPuff(x, y, z, c, n, sp, size, life, grow = 1.6, grav = -.25) {
  if (typeof gkDust !== 'function') return; const L = hdL(x, y, z);
  for (let i = 0, m = hdN(n); i < m; i++) { const a = Math.random() * 6.283, v = sp * hR(.4, 1), g = hR(.85, 1.1) * L; gkDust(x + hR(-.3, .3), y + hR(-.2, .2), z + hR(-.3, .3), Math.cos(a) * v, hR(.1, .6) * sp, Math.sin(a) * v, size * hR(.8, 1.2), life * hR(.8, 1.2), c[0] * g, c[1] * g, c[2] * g, grow, grav); }
}
function hdSparks(x, y, z, n, sp, pal, nx = 0, ny = 1, nz = 0, size = .05, life = .45) {
  if (typeof gkFlame !== 'function') return; hdPals();
  for (let i = 0, m = hdN(n); i < m; i++) gkFlame(x, y, z, nx * sp + hR(-1, 1) * sp * .7, ny * sp + hR(-.3, 1) * sp * .7, nz * sp + hR(-1, 1) * sp * .7, size * hR(.7, 1.3), life * hR(.6, 1.3), pal);
}
function hdOrePal(b) { const k = (b && b.key) || ''; hdPals(); return /gold/.test(k) ? HDX.pal.gold : /emerald|jade/.test(k) ? HDX.pal.emer : /coal/.test(k) ? 1 : HDX.pal.glint; }
function hdTargetPt() {
  const h = typeof ix !== 'undefined' && ix.target; if (!h) return null; const n = Array.isArray(h.n) ? h.n : [0, 1, 0];
  return { x: h.x + .5 + n[0] * .52, y: h.y + .5 + n[1] * .52, z: h.z + .5 + n[2] * .52, n, b: BLOCKS[h.id] };
}
function hdDigFx(k, tool, blk) {
  const t = hdTargetPt(); if (!t) return; const c = hdCol(blk || t.b);
  if (Math.random() < .6) hdPuff(t.x, t.y, t.z, c, 1, .6, .16, .6);
  if ((k === 'stone' || k === 'ore' || k === 'metal') && tool === 'pick' && Math.random() < .7) hdSparks(t.x, t.y, t.z, 3, 2.6, 1, t.n[0], t.n[1], t.n[2], .035, .3);
  if ((k === 'ore' || k === 'glass') && Math.random() < .5) hdSparks(t.x, t.y, t.z, 2, 1.2, hdOrePal(blk || t.b), t.n[0], t.n[1], t.n[2], .05, .6);
}
function hdPlaceFx(blk) { const t = hdTargetPt(); if (!t) return; hdPuff(t.x + t.n[0] * .5, t.y + t.n[1] * .5 - .45, t.z + t.n[2] * .5, hdCol(blk), 3, .9, .18, .6, 1.4, -.1); }
function hdBreakFx(x, y, z, b, power) {
  const k = hdKind(b), c = hdCol(b), big = Math.min(2, power);
  if (k === 'water') return hdSplashFx(x, y, z, .6);
  if (k === 'leaf' || k === 'grass') { hdPuff(x, y, z, [c[0] * .9, c[1], c[2] * .8], 2, .7, .2, .7); return; }
  const light = k === 'sand' || k === 'snow' || k === 'soft';
  hdPuff(x, y - .1, z, light ? c : [c[0] * .8 + .1, c[1] * .8 + .1, c[2] * .8 + .1], (light ? 6 : 4) * big, 1.1, light ? .32 : .26, light ? 1.1 : .9);
  if (k === 'stone' || k === 'ore' || k === 'metal') hdSparks(x, y, z, 4 * big, 3, 1, 0, .6, 0, .04, .35);
  if (k === 'ore') hdSparks(x, y, z, 7, 1.8, hdOrePal(b), 0, .4, 0, .06, .9);
  if (k === 'glass') hdSparks(x, y, z, 9, 2.2, HDX.pal.glint, 0, .3, 0, .05, .7);
}
function hdStepFx(k, blk, sp) {
  if (P.inWater) { if (Math.random() < .7) hdSplashFx(P.pos.x, P.pos.y + .35, P.pos.z, .25); return; }
  if (sp < 5.5 && k !== 'snow' && k !== 'sand') return; if (!(k === 'sand' || k === 'snow' || k === 'soft')) return;
  hdPuff(P.pos.x - P.vel.x * .04, P.pos.y + .05, P.pos.z - P.vel.z * .04, hdCol(blk), sp > 5.5 ? 2 : 1, .5, .15, .55, 1.5, -.05);
}
function hdLandFx(k, blk, a) {
  if (k === 'water' || k === 'leaf') return; const c = hdCol(blk), n = hdN(6 + a * 8), L = hdL(P.pos.x, P.pos.y + .5, P.pos.z);
  if (typeof gkDust !== 'function') return; for (let i = 0; i < n; i++) { const an = i / n * 6.283, v = hR(1.6, 2.6) * (.6 + a); gkDust(P.pos.x + Math.cos(an) * .3, P.pos.y + .08, P.pos.z + Math.sin(an) * .3, Math.cos(an) * v, hR(.1, .4), Math.sin(an) * v, hR(.18, .26), hR(.5, .8), c[0] * L, c[1] * L, c[2] * L, 1.8, -.05, 3); }
  game.shake = Math.max(game.shake || 0, .12 + a * .2);
}
function hdSplashFx(x, y, z, a) {
  burst(x, y, z, [185, 215, 245], Math.max(2, hdN(12 * a)), 2.6 * a + .8, .05, .6);
  hdPuff(x, y, z, [.85, .92, 1], 3 * a + 1, 1.2 * a, .22, .5, 1.6, -.6);
}
function hdHitFx(e, dead) {
  const x = e.pos.x + (P.pos.x - e.pos.x) * .15, y = e.pos.y + (e.h || 1) * .6, z = e.pos.z + (P.pos.z - e.pos.z) * .15; hdPals();
  hdSparks(x, y, z, 8, 3.2, HDX.pal.hit, 0, .3, 0, .05, .3); if (typeof gkFlame === 'function') gkFlame(x, y, z, 0, 0, 0, .35, .12, HDX.pal.hit);
  game.shake = Math.max(game.shake || 0, .1);
  if (dead) { hdPuff(e.pos.x, e.pos.y + (e.h || 1) * .4, e.pos.z, [.75, .75, .72], 10, 1.4, .35, 1.2, 2, -.5); hdSparks(e.pos.x, e.pos.y + (e.h || 1) * .5, e.pos.z, 8, 1, HDX.pal.glint, 0, 1.2, 0, .06, 1.2); }
}
function hdBoomFx(x, y, z, r) {
  const s = Math.max(1, r / 3); hdPals();
  if (typeof gkFlame === 'function') { gkFlame(x, y, z, 0, 0, 0, 2.2 * s, .18, HDX.pal.hit); for (let i = 0, n = hdN(30 * s); i < n; i++) { const a = Math.random() * 6.283, b = Math.random() * 3.14, v = hR(4, 9) * s; gkFlame(x, y, z, Math.cos(a) * Math.sin(b) * v, Math.cos(b) * v * .7 + 2, Math.sin(a) * Math.sin(b) * v, hR(.2, .45) * s, hR(.3, .7), 3); } }
  hdSparks(x, y, z, 22 * s, 5, 1, 0, .8, 0, .06, 1.4);
  hdPuff(x, y + .5, z, [.32, .3, .28], 14 * s, 2.2, .9 * s, 2.6, 2.5, -1.1);
  if (typeof gkDust === 'function') for (let i = 0, n = hdN(18); i < n; i++) { const a = i / n * 6.283, v = hR(6, 9) * s; gkDust(x + Math.cos(a), y - r * .6, z + Math.sin(a), Math.cos(a) * v, hR(.2, .8), Math.sin(a) * v, .6, hR(.9, 1.4), .45, .42, .38, 2.2, -.2, 2.6); }
}
function hdWinFx() { if (!P || !P.pos) return; hdPals(); if (typeof gkFlame !== 'function') return; for (let i = 0, n = hdN(28); i < n; i++) { const a = i / n * 12.566; gkFlame(P.pos.x + Math.cos(a) * .8, P.pos.y + .1 + i * .06, P.pos.z + Math.sin(a) * .8, -Math.sin(a) * 1.2, 1.6, Math.cos(a) * 1.2, .07, hR(.8, 1.4), HDX.pal.gold); } }
function hdCrumbs() { if (typeof camera === 'undefined' || !camera) return; const d = camera.getWorldDirection(new THREE.Vector3()), p = camera.position; burst(p.x + d.x * .45, p.y + d.y * .45 - .25, p.z + d.z * .45, [170, 125, 80], hdN(6), 1, .025, .45); }

// ----- hooks into the game -----
const _hdDis = dissolve; dissolve = function (x, y, z, b, power = 1) { _hdDis(x, y, z, b, power); try { hdBreakFx(x + .5, y + .5, z + .5, b, power); } catch (e) { } };
const _hdExp = explode; explode = function (cx, cy, cz, r) { const out = _hdExp(cx, cy, cz, r); try { hdBoomFx(cx, cy, cz, r); } catch (e) { } return out; };
const _hdAtk = attackMob; attackMob = function (e) {
  const hp = e.hp; if (AU.ctx && hdBus()) HDS.swing(); const out = _hdAtk(e);
  try { if (e.hp < hp) hdHitFx(e, e.hp <= 0); } catch (er) { } return out;
};
const _hdAmb = ambience; ambience = function (dt, s) { _hdAmb(dt, s); if (hdBus()) try { hdAmb(dt, s); } catch (e) { } };
const _hdUP = updateParticles; updateParticles = function (dt) { _hdUP(dt); try { hdTick(dt); } catch (e) { } };
document.addEventListener('pointerdown', ev => { const t = ev.target; if (AU.ctx && t && t.closest && t.closest('button,.slot,[onclick],select,input[type=checkbox],input[type=range]') && hdBus()) HDS.ui(); }, true);

// what's around the player: lava, open water, leaves (looked at about once a second)
function hdScan() {
  const w = game.w, R = HD_LO ? 4 : 6, px = Math.floor(P.pos.x), py = Math.floor(P.pos.y), pz = Math.floor(P.pos.z), nr = HDX.near; nr.lava = nr.water = nr.leaf = 0; nr.ld = 99; nr.pts.length = 0;
  for (let x = -R; x <= R; x++) for (let z = -R; z <= R; z++) for (let y = -3; y <= 4; y++) {
    const id = w.get(px + x, py + y, pz + z); if (!id) continue; const k = hdKind(BLOCKS[id]);
    if (typeof isLavaB === 'function' && isLavaB(id)) { nr.lava++; const d = Math.hypot(x, y, z); if (d < nr.ld) nr.ld = d; if (nr.pts.length < 12 && !w.get(px + x, py + y + 1, pz + z)) nr.pts.push([px + x, py + y, pz + z]); }
    else if (k === 'water') nr.water++; else if (k === 'leaf') nr.leaf++;
  }
}
function hdAmb(dt, s) {
  const ctx = AU.ctx, t = ctx.currentTime, nr = HDX.near;
  HDX.rev = s.under ? .38 : .1; if (AU.revSend) AU.revSend.gain.setTargetAtTime(HDX.rev, t, 1.2);
  if ((HDX.scanT -= dt) <= 0 && game.w && P) { HDX.scanT = HD_LO ? 1.5 : 1; hdScan(); }
  const lv = nr.lava ? clamp(1 - nr.ld / 9, 0, 1) : 0, wind = typeof WX !== 'undefined' ? WX.wind : .4;
  if (AU.lavaL) {
    AU.lavaL.g.gain.setTargetAtTime(lv * .1, t, .5);
    AU.stream.g.gain.setTargetAtTime(s.inWater ? 0 : Math.min(1, nr.water / 30) * (.018 + .01 * Math.sin(t * .8)), t, .6);
    AU.leaves.g.gain.setTargetAtTime(s.under ? 0 : Math.min(1, nr.leaf / 40) * (.012 + wind * .035) * (.6 + .4 * Math.sin(t * .45) * Math.sin(t * .17 + 1)), t, .4);
  }
  if (lv > .05 && (HDX.gloopT -= dt) <= 0) { HDX.gloopT = hR(.15, .7) / (.3 + lv); hT(0, .09, hR(70, 160), .12 * lv, 'sine', hR(220, 420)); hN(0, .05, 500, .05 * lv, 'lowpass', 1); }
  if (s.under && (HDX.dripT -= dt) <= 0) { HDX.dripT = hR(1.5, 5); const f = hR(1400, 2600), o = hdOut(hR(-.8, .8), hR(.5, 1)); hT(0, .06, f, .06, 'sine', f * .5, o); hT(.01, .1, f * 1.5, .02, 'sine', f * .8, o); }
}
// per frame: landings, jumps, water entry, lava embers and nearby creatures' footsteps
function hdTick(dt) {
  if (!game.w || typeof P === 'undefined' || !P || !P.pos || !P.vel) return;
  const ok = AU.ctx && hdBus() && !P.fly && !P.spectator;
  if (ok) {
    if (P.onGround && !HDX.wasG && HDX.vy < -8 && !P.inWater) HDS.land(-HDX.vy);
    else if (HDX.wasG && !P.onGround && P.vel.y > 6 && !P.inWater) HDS.jump();
  }
  if (P.inWater && !HDX.wasW && HDX.vy < -4) hdSplashFx(P.pos.x, P.pos.y + .3, P.pos.z, clamp(-HDX.vy / 12, .4, 1.2));
  HDX.wasG = P.onGround; HDX.vy = P.vel.y; HDX.wasW = P.inWater;
  const nr = HDX.near; if (nr.pts.length && Math.random() < dt * (HD_LO ? 3 : 7)) { const p = nr.pts[Math.floor(Math.random() * nr.pts.length)]; hdPals(); if (typeof gkFlame === 'function') gkFlame(p[0] + Math.random(), p[1] + .95, p[2] + Math.random(), hR(-.2, .2), hR(.8, 2), hR(-.2, .2), hR(.04, .08), hR(.8, 1.6), Math.random() < .5 ? 3 : 1); }
  if (ok && typeof mobs !== 'undefined' && (HDX.mobV -= dt) <= 0) { HDX.mobV = .1; hdMobSteps(); }
}
function hdMobSteps() {
  const d = camera.getWorldDirection(new THREE.Vector3()); let n = 0;
  for (const e of mobs) {
    if (n >= (HD_LO ? 2 : 4) || e.dead || !e.pos) continue; const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, dist = Math.hypot(dx, dz); if (dist > 14) { HDX.feet.delete(e); continue; }
    let f = HDX.feet.get(e); if (!f) { HDX.feet.set(e, f = { x: e.pos.x, z: e.pos.z, s: 0 }); continue; }
    const mv = Math.hypot(e.pos.x - f.x, e.pos.z - f.z); f.x = e.pos.x; f.z = e.pos.z; if (mv < .01 || mv > 3) continue; n++;
    const h = e.h || 1, stride = .55 + h * .45; f.s += mv; if (f.s < stride) continue; f.s = 0;
    const g = BLOCKS[game.w.get(Math.floor(e.pos.x), Math.floor(e.pos.y - .1), Math.floor(e.pos.z))], k = hdKind(g), heavy = clamp((h - 1) / 2, 0, 1);
    const o = hdOut(clamp((dx * -d.z + dz * d.x) / Math.max(1, dist), -1, 1) * .8, clamp(1 - dist / 14, 0, 1) * (.5 + heavy));
    hdHit(k, null, .05 + heavy * .08, 0, o); if (heavy > .2) { hT(0, .22, 70 - heavy * 25, .4 * heavy, 'sine', 32, o); hdPuff(e.pos.x, e.pos.y + .05, e.pos.z, hdCol(g), 2 + heavy * 3, .8, .22 + heavy * .2, .7, 1.6, -.05); if (dist < 8) game.shake = Math.max(game.shake || 0, .08 * heavy); }
  }
}
