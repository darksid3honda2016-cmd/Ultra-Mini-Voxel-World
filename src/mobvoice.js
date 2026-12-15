// ===== Creature voices and birdsong: every creature has its own call, alarm, hurt cry and death sound, all made in code =====
// Each voice is a sound source (a buzzy fold, a pure whistle or breath) shaped by "vocal tract" filters (formants), with the
// pitch moving along a curve, plus vibrato, throat flutter and breath noise. Sounds come from where the creature stands.
const MV = { ctx: null, e: null, callT: 3, last: new WeakMap() };
// one voiced sound. pts: [[0..1 of the length, Hz], ...]; o: { type, F: [[Hz, Q, gain]], vib: [rate, depth], am: [rate, depth], v, atk, nz: [Hz, Q, vol], lp }
function mvV(out, d, dur, pts, o = {}) {
  const c = AU.ctx, t = c.currentTime + d, s = c.createOscillator(), g = c.createGain(), v = o.v ?? .25, k = o.k || 1;
  s.type = o.type || 'sawtooth'; s.frequency.setValueAtTime(pts[0][1] * k, t);
  for (let i = 1; i < pts.length; i++) s.frequency.exponentialRampToValueAtTime(Math.max(20, pts[i][1] * k), t + pts[i][0] * dur);
  const nodes = [s];
  if (o.vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = pts[0][1] * k * o.vib[1]; l.connect(lg).connect(s.frequency); nodes.push(l); }
  let src = s;
  if (o.am) { const a = c.createGain(), l = c.createOscillator(), lg = c.createGain(); a.gain.value = 1 - o.am[1] * .5; l.frequency.value = o.am[0]; l.type = o.amT || 'sine'; lg.gain.value = o.am[1] * .5; l.connect(lg).connect(a.gain); s.connect(a); src = a; nodes.push(l); }
  const F = o.F ? (HD_LO ? o.F.slice(0, 2) : o.F) : null;
  if (F) for (const [f, q, fg] of F) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.frequency.value = f * (o.fk || 1); b.Q.value = q; bg.gain.value = fg * (1 + q * .35); src.connect(b).connect(bg).connect(g); }
  else if (o.lp) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = o.lp; src.connect(b).connect(g); }
  else src.connect(g);
  const atk = o.atk ?? Math.min(.04, dur * .2);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.setValueAtTime(v * .85, t + dur * .65); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  g.connect(out); for (const n of nodes) { n.start(t); n.stop(t + dur + .05); }
  if (o.nz) hN(d, dur, o.nz[0] * (o.fk || 1), o.nz[2] * v, 'bandpass', o.nz[1], o.nz[3] || 0, out);
}
// vowel-ish filter sets for animal throats, scaled by size with fk
const VW = { a: [[800, 5, 1], [1250, 6, .6], [2600, 8, .15]], o: [[500, 5, 1], [900, 6, .5], [2400, 8, .1]], u: [[330, 5, 1], [800, 6, .45], [2300, 8, .1]], e: [[480, 5, 1], [1850, 7, .45], [2600, 8, .2]], i: [[300, 5, .8], [2300, 7, .5], [3000, 8, .25]] };
const mvBark = (out, d, f, v, fk) => mvV(out, d, .14, [[0, f], [.25, f * 1.15], [1, f * .62]], { F: VW.a, fk, v, nz: [1600, 1.2, .5] });
const mvGrunt = (out, d, f, v, fk, dur = .16) => mvV(out, d, dur, [[0, f], [1, f * .75]], { F: VW.o, fk, v, am: [26, .9], nz: [600, 1, .35] });
const mvMoan = (out, d, dur, f0, f1, v, fk, w = VW.u) => mvV(out, d, dur, [[0, f0], [.35, f0 * 1.15], [1, f1]], { F: w, fk, v, vib: [4.5, .035], am: [7, .25] });
const mvRumble = (out, d, dur, v) => { hN(d, dur, 160, v * .9, 'lowpass', 1, 90, out); hT(d, dur, 52, v * .8, 'sine', 34, out, .08); hGr(d + .05, 10, dur * .8, 1500, 1, v * .3, out); };
// ----- the voices, by creature: call (idle), alert (startled or warning), atk (roar or lunge), hurt, death -----
const VOX = {
  elk: { // real bull elk: a rising flute-like bugle that breaks high, then low chuckling grunts; cows mew
    call(o, k) { mvV(o, 0, 1.7, [[0, 520], [.14, 1400], [.55, 1720], [.8, 1500], [1, 820]], { k, F: [[1700, 3, 1], [3400, 5, .35], [700, 3, .25]], vib: [6, .015], v: .22, nz: [2400, 2, .25] }); for (let i = 0; i < 3; i++) mvGrunt(o, 1.75 + i * .26, 120 * k, .3, .8); },
    alert(o, k) { mvV(o, 0, .3, [[0, 520], [.3, 600], [1, 360]], { k, F: VW.a, fk: .9, v: .3, nz: [1400, 1, .6] }); },
    atk(o, k) { mvV(o, 0, .9, [[0, 400], [.3, 1300], [1, 700]], { k, F: [[1500, 3, 1], [3000, 5, .3]], v: .25, nz: [2000, 1.5, .4] }); mvGrunt(o, .95, 110 * k, .32, .8); },
    hurt(o, k) { mvV(o, 0, .5, [[0, 950], [.25, 1250], [1, 620]], { k, F: [[1400, 4, 1], [2700, 5, .4]], vib: [9, .04], v: .28, nz: [2200, 1.5, .3] }); },
    death(o, k) { mvV(o, 0, 1.5, [[0, 760], [.2, 860], [1, 210]], { k, F: [[950, 3, 1], [420, 3, .6]], vib: [5, .05], v: .28 }); mvGrunt(o, 1.4, 95 * k, .25, .8, .3); }
  },
  deer: { // a nasal bleat; the alarm is a sharp blowing snort
    call(o, k) { mvV(o, 0, .38, [[0, 430], [.3, 540], [1, 390]], { k, F: VW.e, fk: 1.25, vib: [7, .05], v: .2 }); },
    alert(o, k) { hN(0, .2, 1150, .4, 'bandpass', .9, 700, o); hN(.03, .12, 3200, .16, 'bandpass', 1.5, 0, o); if (Math.random() < .5) hN(.32, .16, 1050, .3, 'bandpass', .9, 650, o); },
    atk(o, k) { VOX.deer.alert(o, k); },
    hurt(o, k) { mvV(o, 0, .42, [[0, 720], [.2, 920], [1, 520]], { k, F: VW.e, fk: 1.4, vib: [10, .06], v: .26 }); },
    death(o, k) { mvV(o, 0, .9, [[0, 680], [.15, 760], [1, 270]], { k, F: VW.e, fk: 1.3, vib: [8, .07], v: .24 }); }
  },
  reindeer: { // reindeer grunt and click as they walk
    call(o, k) { mvGrunt(o, 0, 170 * k, .26, 1.1, .3); mvGrunt(o, .38, 160 * k, .2, 1.1, .22); for (let i = 0; i < 4; i++) hN(.1 + i * .17, .02, 3200, .12, 'highpass', 1, 0, o); },
    alert(o, k) { VOX.deer.alert(o, k); }, atk(o, k) { VOX.reindeer.call(o, k); },
    hurt(o, k) { VOX.deer.hurt(o, k * .8); }, death(o, k) { VOX.deer.death(o, k * .8); }
  },
  boar: { // grunting snuffles, a huffing warning, a piercing squeal when hurt
    call(o, k) { const n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) mvGrunt(o, i * hR(.18, .3), hR(95, 120) * k, .32, .9); hN(n * .25, .25, 700, .2, 'bandpass', 1, 400, o); },
    alert(o, k) { for (let i = 0; i < 3; i++) { mvGrunt(o, i * .16, 130 * k, .38, .9, .12); hN(i * .16, .1, 900, .3, 'bandpass', 1, 0, o); } },
    atk(o, k) { mvV(o, 0, .35, [[0, 160], [.4, 220], [1, 120]], { k, F: VW.a, fk: .7, am: [30, .8], v: .36, nz: [800, 1, .6] }); },
    hurt(o, k) { mvV(o, 0, .55, [[0, 1150], [.2, 1550], [1, 900]], { k, F: [[1800, 4, 1], [3500, 6, .5]], am: [42, .35], v: .26, nz: [2500, 1.5, .2] }); },
    death(o, k) { mvV(o, 0, 1.2, [[0, 1400], [.3, 1650], [1, 480]], { k, F: [[1700, 4, 1], [3300, 6, .4]], am: [38, .35], v: .26 }); }
  },
  wolf: { // a low rolling growl, a snapping bark, a yelp and a whimper (the howl is its own)
    call(o, k) { mvV(o, 0, 1, [[0, 92], [.5, 104], [1, 88]], { k, F: [[350, 2, 1], [800, 3, .6], [1700, 4, .2]], am: [31, .75], v: .32, nz: [320, 1, .55] }); },
    alert(o, k) { VOX.wolf.call(o, k); },
    atk(o, k) { mvV(o, 0, .3, [[0, 110], [1, 130]], { k, F: [[400, 2, 1], [900, 3, .6]], am: [34, .8], v: .3, nz: [500, 1, .6] }); mvBark(o, .28, 520 * k, .34, 1); if (Math.random() < .5) mvBark(o, .5, 480 * k, .28, 1); },
    hurt(o, k) { mvV(o, 0, .24, [[0, 1250], [.3, 1500], [1, 700]], { k, type: 'triangle', F: [[1400, 3, 1], [2900, 5, .4]], v: .34 }); },
    death(o, k) { mvV(o, 0, .9, [[0, 1000], [.4, 1120], [1, 480]], { k, type: 'triangle', vib: [8, .08], F: [[1100, 3, 1]], v: .3 }); }
  },
  fox: { // the fox's eerie scream and short barking yips
    call(o, k) { if (Math.random() < .5) mvV(o, 0, .6, [[0, 880], [.2, 1350], [1, 700]], { k, F: [[1500, 5, 1], [3000, 6, .4]], vib: [28, .05], v: .2, nz: [3000, 1.5, .3] }); else for (let i = 0; i < 3; i++) mvBark(o, i * .22, 950 * k, .22, 1.5); },
    alert(o, k) { for (let i = 0; i < 2; i++) mvBark(o, i * .16, 1050 * k, .25, 1.6); },
    atk(o, k) { VOX.fox.alert(o, k); },
    hurt(o, k) { mvV(o, 0, .22, [[0, 1500], [.3, 1800], [1, 900]], { k, type: 'triangle', F: [[1800, 3, 1]], v: .3 }); },
    death(o, k) { mvV(o, 0, .8, [[0, 1300], [1, 600]], { k, type: 'triangle', vib: [9, .08], F: [[1400, 3, 1]], v: .28 }); }
  },
  frog: { // a deep pulsing croak, the bigger the frog the lower
    call(o, k) { mvV(o, 0, .38, [[0, 250], [1, 215]], { k, F: [[650, 4, 1], [1500, 5, .35]], am: [42, 1], amT: 'square', v: .3 }); mvV(o, .5, .22, [[0, 240], [1, 205]], { k, F: [[650, 4, 1]], am: [42, 1], amT: 'square', v: .24 }); },
    alert(o, k) { mvV(o, 0, .14, [[0, 420], [1, 300]], { k, F: [[900, 3, 1]], v: .28 }); hdSplash(.25, o); },
    atk(o, k) { VOX.frog.call(o, k * .85); },
    hurt(o, k) { mvV(o, 0, .22, [[0, 700], [1, 480]], { k, F: [[1100, 3, 1]], v: .3 }); },
    death(o, k) { mvV(o, 0, .8, [[0, 260], [1, 140]], { k, F: [[600, 3, 1]], am: [30, 1], amT: 'square', v: .28 }); }
  },
  husk: { // a hollow dead moan, a rising snarl when it comes for you
    call(o, k) { mvMoan(o, 0, hR(1, 1.5), 118 * k, 92 * k, .28, 1); },
    alert(o, k) { VOX.husk.atk(o, k); },
    atk(o, k) { mvV(o, 0, .6, [[0, 140], [.35, 200], [1, 120]], { k, F: VW.a, fk: .85, am: [9, .3], v: .32, nz: [1200, 1, .4] }); },
    hurt(o, k) { mvV(o, 0, .22, [[0, 175], [1, 120]], { k, F: VW.u, v: .34, nz: [800, 1, .4] }); },
    death(o, k) { mvMoan(o, 0, 1.7, 135 * k, 62 * k, .32, 1, VW.o); }
  },
  crawler: { // dry chittering clicks and hiss, a shriek when it lunges
    call(o, k) { for (let i = 0, n = HD_LO ? 6 : 11; i < n; i++) hN(i * hR(.035, .07), .014, hR(2800, 5200), .3, 'bandpass', 3, 0, o); hN(.1, .5, 4500, .1, 'highpass', .7, 0, o); },
    alert(o, k) { VOX.crawler.call(o, k); },
    atk(o, k) { mvV(o, 0, .32, [[0, 2300], [.3, 2700], [1, 1700]], { k, F: [[2900, 5, 1], [5200, 6, .4]], am: [62, .8], v: .2, nz: [5000, 1, .4] }); },
    hurt(o, k) { mvV(o, 0, .18, [[0, 2600], [1, 1600]], { k, F: [[3000, 5, 1]], am: [70, .8], v: .22 }); hN(0, .1, 3500, .3, 'highpass', .8, 0, o); },
    death(o, k) { hN(0, .9, 3800, .25, 'highpass', .8, 1800, o); for (let i = 0; i < 8; i++) hN(i * (.06 + i * .02), .014, 3000, .25 * (1 - i / 9), 'bandpass', 3, 0, o); }
  },
  golem: { // grinding stone, a cavernous roar, cracking rock, a crumbling fall
    call(o, k) { mvRumble(o, 0, 1.1, .35); },
    alert(o, k) { VOX.golem.atk(o, k); },
    atk(o, k) { mvV(o, 0, .9, [[0, 62], [.3, 82], [1, 52]], { k, F: [[240, 2, 1], [620, 3, .5]], am: [19, .6], v: .4 }); mvRumble(o, 0, .9, .3); },
    hurt(o, k) { hN(0, .05, 3200, .5, 'highpass', .7, 0, o); hT(0, .2, 95, .45, 'sine', 50, o); hGr(.02, 8, .3, 2200, 1, .3, o); },
    death(o, k) { mvRumble(o, 0, 1.8, .5); hGr(0, 24, 1.4, 2000, 1, .35, o); hT(.5, .5, 70, .5, 'sine', 30, o); }
  },
  beast: { // the great horned bosses: a bellowing roar that rolls down into a growl
    call(o, k) { mvV(o, 0, 1.4, [[0, 85], [.2, 150], [.7, 130], [1, 70]], { k, F: [[480, 2, 1], [1250, 4, .5], [2500, 6, .15]], vib: [6, .05], am: [24, .35], v: .4, nz: [420, 1, .5] }); },
    alert(o, k) { VOX.beast.call(o, k); },
    atk(o, k) { VOX.beast.call(o, k * 1.1); hN(0, .6, 300, .4, 'lowpass', 1, 120, o); },
    hurt(o, k) { mvV(o, 0, .45, [[0, 180], [.3, 230], [1, 130]], { k, F: [[550, 2, 1], [1400, 4, .4]], am: [26, .4], v: .4, nz: [600, 1, .4] }); },
    death(o, k) { mvV(o, 0, 2.4, [[0, 160], [.2, 190], [1, 45]], { k, F: [[480, 2, 1], [1100, 4, .4]], vib: [5, .06], am: [20, .4], v: .42, nz: [350, 1, .4] }); }
  },
  stalker: { // a wet hiss and purring growl, a piercing night shriek
    call(o, k) { hN(0, .8, 3600, .32, 'bandpass', 1, 2400, o); mvV(o, .2, .9, [[0, 75], [1, 70]], { k, F: [[300, 2, 1]], am: [28, .8], v: .25 }); },
    alert(o, k) { VOX.stalker.atk(o, k); },
    atk(o, k) { mvV(o, 0, .45, [[0, 1700], [.2, 2600], [1, 1300]], { k, F: [[2800, 5, 1], [1400, 4, .4]], am: [44, .4], v: .24, nz: [4000, 1, .4] }); },
    hurt(o, k) { mvV(o, 0, .24, [[0, 2000], [1, 1200]], { k, F: [[2400, 5, 1]], am: [50, .4], v: .26 }); },
    death(o, k) { mvV(o, 0, 1.3, [[0, 2200], [.2, 2500], [1, 500]], { k, F: [[2400, 5, 1]], am: [40, .4], vib: [6, .05], v: .26 }); }
  },
  pumpkin: { // a low hollow cackle
    call(o, k) { for (let i = 0; i < 5; i++) mvV(o, i * .15, .12, [[0, 230 - i * 8], [1, 180 - i * 8]], { k, F: VW.a, v: .3, nz: [1500, 1, .3] }); },
    alert(o, k) { VOX.pumpkin.call(o, k); }, atk(o, k) { VOX.pumpkin.call(o, k * .85); },
    hurt(o, k) { mvV(o, 0, .25, [[0, 220], [1, 150]], { k, F: VW.o, v: .34, nz: [900, 1, .3] }); hdHit('wood', null, .3, 0, o); },
    death(o, k) { mvMoan(o, 0, 1.6, 200 * k, 70 * k, .32, 1, VW.a); hdBreak('wood', .3); }
  },
  human: { // people: a hum, a grunt of effort, an "oof", a dying groan
    call(o, k) { mvV(o, 0, .45, [[0, 125], [.5, 140], [1, 115]], { k, type: 'triangle', F: [[300, 4, 1], [2300, 6, .1]], v: .22 }); },
    alert(o, k) { mvV(o, 0, .3, [[0, 150], [.4, 210], [1, 140]], { k, F: VW.e, v: .26 }); },
    atk(o, k) { mvV(o, 0, .18, [[0, 170], [1, 130]], { k, F: VW.a, v: .32, nz: [1500, 1, .4] }); },
    hurt(o, k) { mvV(o, 0, .2, [[0, 200], [1, 140]], { k, F: VW.u, v: .34, nz: [1100, 1, .5] }); },
    death(o, k) { mvV(o, 0, .75, [[0, 210], [.2, 230], [1, 95]], { k, F: VW.a, vib: [5, .04], v: .32, nz: [1000, 1, .3] }); }
  },
  bee: { // a buzz that rises when it's angry
    call(o, k) { mvV(o, 0, .5, [[0, 220], [1, 240]], { k, F: [[900, 2, 1], [2400, 3, .3]], vib: [35, .04], v: .14 }); },
    alert(o, k) { VOX.bee.atk(o, k); }, atk(o, k) { mvV(o, 0, .4, [[0, 260], [1, 330]], { k, F: [[1100, 2, 1]], vib: [40, .05], v: .2 }); },
    hurt(o, k) { mvV(o, 0, .18, [[0, 420], [1, 300]], { k, F: [[1300, 2, 1]], v: .2 }); }, death(o, k) { mvV(o, 0, .5, [[0, 330], [1, 120]], { k, F: [[900, 2, 1]], v: .2 }); }
  },
  snowman: { // a crunchy, jolly "ho"
    call(o, k) { mvV(o, 0, .35, [[0, 190], [1, 160]], { k, F: VW.o, v: .26 }); hGr(0, 5, .3, 1400, .6, .2, o, 4); },
    alert(o, k) { VOX.snowman.call(o, k); }, atk(o, k) { VOX.snowman.call(o, k); },
    hurt(o, k) { hdHit('snow', null, .35, 0, o); }, death(o, k) { hdBreak('snow', .4); }
  }
};
VOX.warden = { call(o, k) { VOX.golem.call(o, k * .9); }, alert(o, k) { VOX.beast.atk(o, k * .8); }, atk(o, k) { VOX.golem.atk(o, k * .85); hRing(.1, 300, .8, .08, o); }, hurt: VOX.golem.hurt, death(o, k) { VOX.golem.death(o, k); } };
VOX.castellan = { call(o, k) { VOX.beast.call(o, k * .8); hRing(.2, 220, 1, .07, o); }, alert(o, k) { VOX.castellan.call(o, k); }, atk(o, k) { VOX.beast.atk(o, k * .8); hRing(.05, 260, .9, .1, o); }, hurt(o, k) { hRing(0, 520, .5, .14, o); VOX.human.hurt(o, k * .7); }, death(o, k) { VOX.beast.death(o, k * .8); hRing(.3, 180, 1.4, .12, o); } };
VOX.nyxhorn = { call(o, k) { VOX.beast.call(o, k * .9); for (let i = 0; i < 4; i++) hT(.2 + i * .12, 1.2, 1400 + i * 340, .025, 'sine', 0, o, .1); }, alert(o, k) { VOX.nyxhorn.call(o, k); }, atk(o, k) { VOX.nyxhorn.call(o, k); }, hurt: VOX.beast.hurt, death(o, k) { VOX.beast.death(o, k * .9); for (let i = 0; i < 6; i++) hT(i * .2, 1.5, 2000 + i * 300, .03, 'sine', 900, o, .05); } };
const VOX_OF = { elk: 'elk', deer: 'deer', reindeer: 'reindeer', sleigh_deer: 'reindeer', rudolph: 'reindeer', boar: 'boar', wolf: 'wolf', fox: 'fox', frog: 'frog', husk: 'husk', crawler: 'crawler',
  raider: 'golem', warden: 'warden', hollowhorn: 'beast', nyxhorn: 'nyxhorn', castellan: 'castellan', stalker: 'stalker', pumpkinhead: 'pumpkin', trader: 'human', archer: 'human', santa: 'human', bee: 'bee', bee_queen: 'bee', snowman: 'snowman' };
// play creature e's sound of this kind, from where it stands
function mobVoice(e, kind) {
  if (!e || !e.pos || !AU.ctx || !hdBus() || typeof P === 'undefined' || !P.pos) return;
  const v = VOX[VOX_OF[e.type]], fn = v && (v[kind] || v.atk); const now = performance.now(), last = MV.last.get(e) || 0;
  if (now - last < (kind === 'death' ? 0 : kind === 'hurt' ? 160 : 600)) return; MV.last.set(e, now);
  const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, dist = Math.hypot(dx, dz, (e.pos.y - P.pos.y) * .7); if (dist > 48) return;
  const cd = camera.getWorldDirection(_mvD), pan = clamp((dx * -cd.z + dz * cd.x) / Math.max(1, dist), -1, 1) * .8, d = MOBDEF[e.type] || {};
  const out = hdOut(pan, clamp(1.15 - dist / 40, .05, 1) * (d.boss ? 1.2 : 1));
  // babies are higher, every animal a touch different
  const k = (e.baby ? 1.45 : 1) * (e.vk || (e.vk = hR(.92, 1.08)));
  try { if (fn) fn(out, k); else hdVoice((d.snd || 140) * k, out); } catch (er) { }
}
const _mvD = new THREE.Vector3();
// sfx('mob', freq) calls all over the game: find whose voice that is (the nearest creature with that pitch) and use its own
HDS.mob = function (f) {
  if (MV.e) { const e = MV.e; MV.e = null; mobVoice(e, MV.kind); return; }
  let best = null, bd = 1e9; if (typeof f === 'number') for (const e of mobs) { const d = MOBDEF[e.type]; if (d && d.snd === f) { const dd = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z); if (dd < bd) { bd = dd; best = e; } } }
  if (best) return mobVoice(best, 'atk');
  // no such creature here (a warning toast, a wave): the voice of whoever owns that pitch, without a place
  const now = performance.now(); if (now - HDX.mobT < 90) return; HDX.mobT = now;
  for (const t in MOBDEF) if (MOBDEF[t].snd === f && VOX[VOX_OF[t]]) { try { VOX[VOX_OF[t]].atk(hdOut(0, .8), 1); } catch (er) { } return; }
  hdVoice(typeof f === 'number' ? f : 140);
};
// hits and deaths carry the creature to its own cry
const _mvHurt = hurtMob; hurtMob = function (e, dmg, from) { MV.e = e; MV.kind = e.hp - dmg <= 0 ? 'death' : 'hurt'; MV.dying = MV.kind === 'death' ? e : null; try { _mvHurt(e, dmg, from); } finally { MV.e = null; MV.dying = null; } };
const _mvKill = killMob; killMob = function (e, byPlayer) { if (MV.dying !== e) mobVoice(e, 'death'); return _mvKill(e, byPlayer); };
// now and then a creature nearby calls: elk bugle, deer bleat, boars grunt, husks moan at night, crawlers click in the dark
function mvCalls(dt) {
  if ((MV.callT -= dt) > 0 || !mobs.length) return; MV.callT = hR(2.5, 6) * (HD_LO ? 1.4 : 1);
  const near = mobs.filter(e => e.hp > 0 && e.state !== 'chase' && VOX[VOX_OF[e.type]] && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 30);
  if (!near.length) return; const e = near[Math.random() * near.length | 0];
  if (e.type === 'elk' && (e.baby || Math.random() < .4)) return mobVoice(e, 'alert'); // cows and calves mew more than they bugle
  mobVoice(e, 'call');
}

// ----- birdsong: real-sounding species for each place -----
// a bird note: a pure whistle following a pitch curve, with a soft second harmonic
function bN(out, d, dur, pts, v, o = {}) { mvV(out, d, dur, pts, Object.assign({ type: 'sine', v, atk: Math.min(.012, dur * .25) }, o)); if (!HD_LO && o.h !== 0) mvV(out, d, dur, pts.map(([a, f]) => [a, f * 2]), { type: 'sine', v: v * (o.h || .12), atk: Math.min(.012, dur * .25) }); }
const BIRDS = {
  robin(o, v) { let d = 0; const n = 3 + (Math.random() * 4 | 0), b = hR(2000, 2600); for (let i = 0; i < n; i++) { const f = b * hR(.85, 1.3), u = Math.random() < .5; bN(o, d, hR(.09, .16), u ? [[0, f * .8], [.5, f * 1.15], [1, f]] : [[0, f * 1.15], [.4, f * .9], [1, f * 1.05]], v); d += hR(.16, .28); } },
  chickadee(o, v) { const f = hR(3700, 4000); bN(o, 0, .32, [[0, f], [1, f * .97]], v, { h: 0 }); bN(o, .4, .4, [[0, f * .85], [.2, f * .86], [1, f * .82]], v, { h: 0 }); },
  warbler(o, v) { const n = HD_LO ? 7 : 12, f = hR(3800, 5200); for (let i = 0; i < n; i++) bN(o, i * .065, .045, [[0, f * (1 - i * .02)], [1, f * (.75 - i * .02)]], v * (.6 + .4 * Math.sin(i / n * 3.1)), { h: 0 }); },
  cardinal(o, v) { for (let i = 0; i < 4; i++) bN(o, i * .22, .17, [[0, 4200], [1, 2100]], v * 1.1); },
  thrush(o, v) { const f = hR(1700, 2300); bN(o, 0, .35, [[0, f], [.3, f * 1.25], [1, f * 1.1]], v, { vib: [26, .04] }); bN(o, .4, .5, [[0, f * 1.5], [1, f * 1.7]], v * .8, { vib: [32, .05] }); },
  dove(o, v) { const f = hR(440, 520); const c = [[0, .3], [.45, .5], [1.05, .25], [1.4, .25]]; for (const [d, l] of c) bN(o, d, l, [[0, f], [.3, f * 1.12], [1, f * .9]], v * 1.5, { atk: .06, h: .05 }); },
  crow(o, v) { const n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) mvV(o, i * .42, .3, [[0, 560], [.3, 620], [1, 480]], { F: [[1300, 4, 1], [2300, 5, .5]], am: [55, .45], v: v * 2.4, nz: [1800, 1.2, .5] }); },
  woodpecker(o, v) { const n = 14 + (Math.random() * 8 | 0); for (let i = 0; i < n; i++) hN(i * .055, .02, 1100, v * 4 * (1 - i / n * .5), 'bandpass', 2, 0, o); },
  gull(o, v) { const n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) mvV(o, i * .34, .28, [[0, 1250], [.2, 1450], [1, 820]], { F: [[1600, 4, 1], [3000, 6, .4]], v: v * 2, nz: [2500, 1.5, .3] }); },
  hawk(o, v) { mvV(o, 0, 1.1, [[0, 2300], [.15, 2700], [1, 1500]], { F: [[2600, 3, 1], [4800, 5, .3]], am: [36, .3], v: v * 1.8, nz: [3500, 1, .5] }); },
  parrot(o, v) { for (let i = 0; i < 3; i++) mvV(o, i * .2, .15, [[0, hR(1400, 2200)], [1, hR(900, 2600)]], { F: [[2400, 4, 1]], v: v * 1.8, nz: [3000, 1.3, .4] }); },
  owl(o, v) { const f = hR(360, 410); for (const [d, l] of [[0, .4], [.65, .16], [.85, .3], [1.3, .55]]) bN(o, d, l, [[0, f * 1.03], [1, f * .93]], v * 2.2, { atk: .05, h: .04 }); }
};
const BIRD_AT = { forest: ['robin', 'chickadee', 'warbler', 'thrush', 'woodpecker', 'crow', 'dove'], jungle: ['parrot', 'warbler', 'thrush', 'parrot'], plains: ['robin', 'cardinal', 'dove', 'warbler', 'crow'],
  taiga: ['chickadee', 'thrush', 'woodpecker', 'crow'], swamp: ['thrush', 'crow', 'warbler'], mountain: ['hawk', 'crow'], beach: ['gull', 'gull'], tundra: ['crow'], desert: ['hawk', 'dove'] };
const _mvWild = wildlife;
wildlife = function (s) {
  const bio = s.bio || 'plains', night = s.day < .3, dawn = s.day > .3 && s.day < .7;
  if (!hdBus()) return _mvWild(s);
  if (night) { // crickets and night frogs as before; the owl is ours
    _mvWild(Object.assign({}, s, { bio: bio === 'forest' || bio === 'taiga' ? 'plains' : bio }));
    if ((bio === 'forest' || bio === 'taiga') && !s.rain && Math.random() < .1) BIRDS.owl(hdOut(hR(-.9, .9), hR(.4, .9)), .03);
    return;
  }
  if (s.rain || s.y > SEA + 60) return;
  const list = BIRD_AT[bio]; if (!list) return;
  if (Math.random() < (bio === 'forest' || bio === 'jungle' ? .7 : .45) * (dawn ? 1.4 : 1)) {
    const sp = list[Math.random() * list.length | 0], far = hR(.3, 1);
    try { BIRDS[sp](hdOut(hR(-.95, .95), far), hR(.012, .022)); } catch (er) { }
  }
};
const _mvUP = updateMobs; updateMobs = function (dt) { _mvUP(dt); if (AU.ctx && HDX.on) try { mvCalls(dt); } catch (er) { } };
