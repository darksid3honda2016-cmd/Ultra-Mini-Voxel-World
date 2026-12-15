// ===== Adaptive soundtrack (PC): soft original music made in code with Web Audio, no tracks or files =====
// A slow pad of chords plays under short melody phrases. The key, chords, speed and tone follow the biome, and they
// change for night, rain, snow, caves and fights. Each change crossfades over a few seconds. A drum and bass layer
// fades in when hostiles close in and gets stronger for bosses. After a few minutes the music rests for a while so
// it never wears on you. Everything plays through AU.mus, so the Music volume setting (settings.mus) controls it.
const MOODS = {
  plains: { root: 261.63, sc: [0, 2, 4, 7, 9, 12, 14, 16], prog: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], bpm: 64, cut: 1500, wave: 'triangle' },
  forest: { root: 293.66, sc: [0, 2, 3, 5, 7, 9, 10, 12, 14], prog: [[0, 3, 7], [5, 9, 12], [10, 14, 17], [7, 10, 14]], bpm: 58, cut: 1200, wave: 'triangle' },
  taiga: { root: 220, sc: [0, 2, 3, 5, 7, 8, 10, 12], prog: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], bpm: 54, cut: 1000, wave: 'sine' },
  tundra: { root: 196, sc: [0, 3, 5, 7, 10, 12, 15], prog: [[0, 7, 15], [5, 12, 15], [3, 10, 19], [7, 14, 17]], bpm: 46, cut: 1800, wave: 'sine', bell: 1 },
  desert: { root: 293.66, sc: [0, 1, 4, 5, 7, 8, 10, 12], prog: [[0, 4, 7], [1, 5, 8], [0, 4, 7], [10, 13, 17]], bpm: 60, cut: 1300, wave: 'triangle' },
  beach: { root: 349.23, sc: [0, 2, 4, 6, 7, 9, 11, 12, 14], prog: [[0, 4, 11], [2, 6, 9], [9, 12, 16], [7, 11, 14]], bpm: 62, cut: 1700, wave: 'sine' },
  mountain: { root: 196, sc: [0, 2, 5, 7, 9, 12, 14], prog: [[0, 7, 14], [5, 9, 12], [2, 9, 14], [7, 12, 16]], bpm: 48, cut: 1400, wave: 'triangle' },
  swamp: { root: 207.65, sc: [0, 2, 3, 6, 7, 8, 11, 12], prog: [[0, 3, 7], [8, 12, 15], [6, 10, 13], [7, 11, 14]], bpm: 50, cut: 800, wave: 'sine' },
  jungle: { root: 246.94, sc: [0, 2, 3, 5, 7, 10, 12, 14], prog: [[0, 3, 7], [10, 14, 17], [5, 8, 12], [3, 7, 10]], bpm: 70, cut: 1300, wave: 'triangle' },
  volcano: { root: 155.56, sc: [0, 1, 3, 5, 6, 8, 10, 12], prog: [[0, 3, 7], [1, 5, 8], [6, 10, 13], [0, 3, 6]], bpm: 56, cut: 900, wave: 'sawtooth' },
  cosmic: { root: 233.08, sc: [0, 2, 4, 6, 9, 11, 12, 14, 16], prog: [[0, 4, 11], [6, 9, 14], [4, 11, 16], [2, 6, 9]], bpm: 50, cut: 2000, wave: 'sine', bell: 1 },
  cave: { root: 110, sc: [0, 1, 3, 7, 8, 12, 13], prog: [[0, 7, 12], [1, 8, 13], [0, 7, 15], [8, 12, 15]], bpm: 40, cut: 650, wave: 'sine', sparse: 1 }
};
const MZ = { key: '', bus: null, chordAt: 0, ci: 0, melT: 4, play: 170, rest: 0, fight: 0, boss: 0, scanT: 0, beatAt: 0, step: 0, cg: null, sdW: 0 };
const mzF = (root, semi) => root * Math.pow(2, semi / 12);
function mzMood(s) {
  const b = s.bio || 'plains', base = s.under ? 'cave' : MOODS[b] ? b : /swamp|mangrove|marsh/.test(b) ? 'swamp' : /jungle/.test(b) ? 'jungle' : /volcan|ash|lava/.test(b) ? 'volcano'
    : /cosmic|astral|void/.test(b) ? 'cosmic' : /snow|ice|glacier/.test(b) ? 'tundra' : /savanna|mesa|badland/.test(b) ? 'desert' : 'plains';
  const night = !s.under && s.day < .3, cold = base === 'tundra' || base === 'taiga' || base === 'mountain' && s.y > SEA + 40;
  const wet = !s.under && s.rain > .35 ? (cold ? 'snow' : 'rain') : '';
  return { key: base + (night ? '/n' : '') + (wet ? '/' + wet : ''), m: MOODS[base], night, wet };
}
// a bus per mood: its own filter and gain, so the old mood can fade out while the new one fades in
function mzBus(mo) {
  const ctx = AU.ctx, t = ctx.currentTime, f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = mo.m.cut * (mo.night ? .62 : 1) * (mo.wet === 'rain' ? .7 : mo.wet === 'snow' ? 1.15 : 1);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 5); f.connect(g).connect(AU.mus);
  return { f, g, mo, spb: 60 / (mo.m.bpm * (mo.night ? .82 : 1) * (mo.wet ? .9 : 1)) };
}
function mzFade(bus, sec) { if (!bus) return; const t = AU.ctx.currentTime; bus.g.gain.cancelScheduledValues(t); bus.g.gain.setValueAtTime(bus.g.gain.value, t); bus.g.gain.linearRampToValueAtTime(0, t + sec); setTimeout(() => { try { bus.g.disconnect(); } catch (e) { } }, sec * 1000 + 300); }
function mzVoice(bus, f, t, dur, vol, type, att) {
  const ctx = AU.ctx, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setTargetAtTime(0, t + dur - att * .5, att * .45);
  o.connect(g).connect(bus.f); o.start(t); o.stop(t + dur + att * 2);
}
// one chord: each note is two slightly detuned voices for a warm, slow-moving pad
function mzChord(bus, t) {
  const m = bus.mo.m, ch = m.prog[MZ.ci % m.prog.length], dur = bus.spb * 8, root = m.root * (bus.mo.night ? .5 : 1) * .5;
  for (const s of ch) for (const d of [-5, 5]) mzVoice(bus, mzF(root, s + d / 100), t, dur + 1.5, .018, m.wave, 1.8);
  mzVoice(bus, mzF(root * .5, ch[0]), t, dur + 1.5, .03, 'sine', 1.2); // a soft bass note under each chord
  return dur;
}
function mzPhrase(bus, t) {
  const m = bus.mo.m, sc = m.sc, ch = m.prog[MZ.ci % m.prog.length], root = m.root * (bus.mo.night ? .5 : 1);
  let n = 3 + (Math.random() * 4 | 0) - (bus.mo.wet === 'rain' || m.sparse ? 1 : 0), i = sc.indexOf(ch[(Math.random() * 3) | 0] % 12); if (i < 0) i = Math.random() * sc.length | 0;
  let at = t;
  for (let k = 0; k < n; k++) {
    i = clamp(i + (Math.random() * 5 | 0) - 2, 0, sc.length - 1); const f = mzF(root, sc[i]), len = bus.spb * (Math.random() < .3 ? 2 : 1);
    mzVoice(bus, f, at, len * 2.2, .045, 'sine', .08);
    if (m.bell || bus.mo.wet === 'snow' || bus.mo.night && Math.random() < .35) mzVoice(bus, f * 2, at + .01, len * 2.6, .014, 'sine', .02); // a bell shimmer for snow, stars and cold places
    at += len;
  }
  return at - t;
}
// the fight layer: a heartbeat kick, a soft hat and a bass line on the chord root, louder for bosses
function mzFightLayer(dt, bus) {
  const ctx = AU.ctx;
  if (!MZ.cg) { MZ.cg = ctx.createGain(); MZ.cg.gain.value = 0; MZ.cg.connect(AU.mus); }
  MZ.cg.gain.setTargetAtTime(MZ.fight * (MZ.boss ? 1 : .7), ctx.currentTime, 1.2);
  if (MZ.fight < .02 && MZ.cg.gain.value < .01) { MZ.beatAt = 0; return; }
  const spb = 60 / (MZ.boss ? 124 : 100) / 2, m = bus.mo.m, ch = m.prog[MZ.ci % m.prog.length], root = m.root * .25;
  if (MZ.beatAt < ctx.currentTime) MZ.beatAt = ctx.currentTime + .05;
  while (MZ.beatAt < ctx.currentTime + .25) {
    const t = MZ.beatAt, st = MZ.step++ % 8;
    if (st === 0 || st === 4 || MZ.boss && st === 6) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .22); g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(MZ.cg); o.start(t); o.stop(t + .32); }
    if (st % 2 === 1) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = AU.noise; fl.type = 'highpass'; fl.frequency.value = 6000; g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .06); s.connect(fl).connect(g).connect(MZ.cg); s.start(t, Math.random()); s.stop(t + .08); }
    const bl = [0, 0, 12, 0, 7, 0, 10, 12][st], o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = mzF(root, ch[0] + (MZ.boss ? bl - 1 * (st === 6) : bl * (st % 4 === 0 ? 1 : 0))); fl.type = 'lowpass'; fl.frequency.value = MZ.boss ? 700 : 480;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.07, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + spb * .9);
    o.connect(fl).connect(g).connect(MZ.cg); o.start(t); o.stop(t + spb);
    MZ.beatAt += spb;
  }
}
// how much danger is close: hostiles that are near or after you, and any boss in range
function mzScan() {
  let f = 0, boss = 0; if (typeof mobs === 'undefined' || P.dead) return [0, 0];
  for (const e of mobs) {
    const d = MOBDEF[e.type]; if (!d || e.hp <= 0 || e.tame || e.dying) continue;
    const dist = Math.hypot(e.pos.x - P.pos.x, e.pos.y - P.pos.y, e.pos.z - P.pos.z);
    if (d.boss && dist < 32 && (e.aggro > 0 || dist < 20)) { boss = 1; f = 1; }
    else if ((d.kind === 'hostile' || e.aggro > 0) && dist < 14) f = Math.min(1, f + (dist < 8 ? .5 : .3));
  }
  return [f, boss];
}
musicTick = function (dt, s) {
  if (!AU.ctx || !AU.mus) return;
  const vol = AU.musVol ?? .5; if (vol <= 0) { if (MZ.bus) { mzFade(MZ.bus, .5); MZ.bus = null; MZ.key = ''; } return; }
  const ctx = AU.ctx, now = ctx.currentTime;
  if ((MZ.scanT -= dt) <= 0) { MZ.scanT = .5; const [f, b] = mzScan(); MZ.fight += (f - MZ.fight) * (f > MZ.fight ? .6 : .12); MZ.boss = b; }
  // play for a few minutes, then rest for a while (fights never rest)
  if (MZ.rest > 0 && MZ.fight < .2) { MZ.rest -= dt; if (MZ.bus) { mzFade(MZ.bus, 6); MZ.bus = null; MZ.key = ''; } if (MZ.cg) mzFightLayer(dt, { mo: { m: MOODS.plains } }); return; }
  MZ.play -= dt; if (MZ.play <= 0 && MZ.fight < .2) { MZ.rest = 45 + Math.random() * 60; MZ.play = 150 + Math.random() * 120; return; }
  const mo = mzMood(s);
  if (mo.key !== MZ.key) { mzFade(MZ.bus, 5); MZ.bus = mzBus(mo); MZ.key = mo.key; MZ.chordAt = now + .2; MZ.melT = 3 + Math.random() * 3; }
  const bus = MZ.bus;
  if (now >= MZ.chordAt - .1) { MZ.chordAt = Math.max(now, MZ.chordAt) + mzChord(bus, Math.max(now, MZ.chordAt)); MZ.ci++; }
  MZ.melT -= dt;
  if (MZ.melT <= 0 && MZ.fight < .6) { const len = mzPhrase(bus, now + .1); MZ.melT = len + bus.spb * (bus.mo.m.sparse ? 14 : 6) + Math.random() * bus.spb * 10; }
  mzFightLayer(dt, bus);
};
