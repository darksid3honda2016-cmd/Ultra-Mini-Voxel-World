// ===== PC only: real 3D gear =====
// Every weapon, tool, shield and armor piece is a hand-built voxel model at the 10 mm detail tier (1/128 m cells), made
// in code from block parts and textured per material tier: knapped flint, speckled stone, brushed copper with patina,
// bronze, brushed iron with polished edges, voidsteel with glowing veins, voidheart with a cyan core. Each cell carries
// its own grain, corner shading (ambient occlusion) and a polished bevel on metal edges, so the models stay crisp close up.
// The same models are held in first person, copied into the explorer's hand in third person, worn on the explorer
// (helmet, chestplate with pauldrons, greaves and fauld, boots, gauntlets) and lie on the ground as dropped items.
// Each kind of tool swings its own way (chop, slash, thrust, scoop, cast), with an equip animation, blade trails,
// hit flashes and tier-coloured sparks, and synthesized sounds (whooshes by weight, blade draws, metal rings, armor clinks).
const GEAR = { cell: 1 / 128, mod: new Map(), arm: new Map(), drop: new Map(), vmG: null, vmModel: null, tipO: null, baseO: null, trS: [], tr: null, armM: [], armOn: '', armKey: '', quiet: false, t0: 0 };
const gC = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const gL = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const gK = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
function gH(x, y, z, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177) ^ Math.imul((s | 0) + 7, 1442695041); h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

// ----- materials: each one is a little procedural texture, one colour per 7.8 mm cell -----
const GM = {};
function gDef(n, f, o) { GM[n] = Object.assign({ f }, o || {}); }
function gMetal(n, base, dk, lt, pat) {
  const B = gC(base), D = gC(dk), L = gC(lt), Pt = pat ? gC(pat) : null;
  const tex = (x, y, z) => { const br = gH(x, 0, z, 3) * .6 + gH(x >> 1, y >> 3, z >> 1, 4) * .4; let c = gL(B, D, br * .45); const s = gH(x, y, z, 5); if (s > .95) c = gL(c, L, .55); else if (s < .04) c = gL(c, D, .45); if (Pt && gH(x >> 1, y >> 1, z >> 1, 9) < .04) c = gL(c, Pt, .7); return c; };
  gDef(n, tex, { metal: true }); gDef(n + 'E', (x, y, z) => gL(tex(x, y, z), L, .45 + gH(x, y, z, 6) * .2), { metal: true }); gDef(n + 'D', (x, y, z) => gK(tex(x, y, z), .6), { metal: true });
}
gMetal('copper', 0xc8743a, 0x8a4a22, 0xf4a878, 0x4f9a7a); gMetal('bronze', 0xb8873a, 0x7a5422, 0xf4d080); gMetal('iron', 0xaeb5bc, 0x6c737a, 0xf4f8fc);
gMetal('voidsteel', 0x5a3aa8, 0x2a1a5c, 0xb898ff); gMetal('voidheart', 0x1e3550, 0x0c1828, 0x7ab0e0); gMetal('gold', 0xd8b040, 0x9a7420, 0xfff2a8);
gDef('voidsteelG', (x, y, z) => gL(gC(0xb070ff), gC(0xf2dcff), gH(x, y, z, 7) * .7), { glow: true });
gDef('voidheartG', (x, y, z) => gL(gC(0x38d8ff), gC(0xd8fcff), gH(x, y, z, 7) * .7), { glow: true });
gDef('flint', (x, y, z) => { let c = gL(gC(0x3a3b44), gC(0x5c5e6c), gH(x >> 2, y >> 2, z >> 2, 12) * .7 + gH(x >> 1, y >> 1, z >> 1, 13) * .25); if (gH(x, y, z, 14) > .955) c = gL(c, gC(0xb8c2dc), .5); return c; });
gDef('flintE', (x, y, z) => gL(GM.flint.f(x, y, z), gC(0xa0a8c0), .42));
gDef('flintD', (x, y, z) => gK(GM.flint.f(x, y, z), .7));
gDef('stone', (x, y, z) => { const n = gH(x, y, z, 15); let c = gL(gC(0x8c8982), gC(0x67645e), gH(x >> 1, y >> 1, z >> 1, 16) * .6); return n > .93 ? gL(c, gC(0xc4c2ba), .6) : n < .06 ? gK(c, .72) : c; });
gDef('stoneE', (x, y, z) => gL(GM.stone.f(x, y, z), gC(0xd4d2ca), .35)); gDef('stoneD', (x, y, z) => gK(GM.stone.f(x, y, z), .7));
gDef('wood', (x, y, z) => { const r = Math.sin((x * 1.3 + z * .9) * .9 + gH(x >> 2, y >> 4, z >> 2, 1) * 6) * .5 + .5; return gL(gC(0x8e5e38), gC(0x5e3c22), r * .5 + gH(x, y, z, 2) * .22); });
gDef('woodB', (x, y, z) => gK(GM.wood.f(x, y, z), .8));
gDef('woodE', (x, y, z) => gL(GM.wood.f(x, y, z), gC(0xb88a5a), .3)); gDef('woodD', (x, y, z) => gK(GM.wood.f(x, y, z), .7));
gDef('bark', (x, y, z) => gL(gC(0x5a3c24), gC(0x3a2616), gH(x >> 1, y, z >> 1, 17) * .8));
gDef('leather', (x, y, z) => gK(gL(gC(0x6c4426), gC(0x4a2c16), gH(x, y, z, 8) * .45), ((y + ((x + z) >> 1)) >> 1) % 3 === 0 ? .7 : 1));
gDef('fiber', (x, y, z) => gK(gL(gC(0xd0b074), gC(0xa8854f), gH(x, y, z, 9) * .5), (y >> 1) & 1 ? .82 : 1));
gDef('cord', (x, y, z) => gK(gL(gC(0xa8885a), gC(0x7a5e38), gH(x, y, z, 10) * .4), ((y + x + z) >> 1) & 1 ? .78 : 1));
gDef('cane', (x, y, z) => gL(gC(0xccae6e), gC(0xa88a4e), gH(x, y >> 2, z, 18) * .5));
gDef('cork', (x, y, z) => gL(gC(0xb48c5c), gC(0x8a6440), gH(x, y, z, 19)));
gDef('weave', (x, y, z) => gK(gL(gC(0xdcc47e), gC(0xb89a58), gH(x, y, z, 20) * .4), ((x >> 1) + (y >> 1) + (z >> 1)) & 1 ? .84 : 1));
gDef('straw', (x, y, z) => gK(gL(gC(0xe2ca7a), gC(0xc0a052), gH(x, y, z, 21) * .5), ((x + z + y * 2) >> 1) % 3 === 0 ? .78 : 1));
gDef('hide', (x, y, z) => gL(gC(0xa8774a), gC(0x74502e), gH(x >> 1, y >> 1, z >> 1, 22) * .55 + gH(x, y, z, 23) * .2));
gDef('hideD', (x, y, z) => gK(GM.hide.f(x, y, z), .66));
gDef('fur', (x, y, z) => gL(gC(0xece2c8), gC(0xb8a888), gH(x, y, z, 24) * .7));
gDef('stitch', (x, y, z) => gL(gC(0xeadcb4), gC(0xc8b890), gH(x, y, z, 25)));
gDef('cloth', (x, y, z) => gL(gC(0x8a2a24), gC(0x5e1a16), gH(x, y, z, 26) * .4));

// ----- the builder: shapes in metres, rasterised into 1/128 m cells, then meshed with per-corner shading -----
const G_FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]], G_AO = [.52, .68, .84, 1];
function gBuild(fn, opt = {}) {
  const c = GEAR.cell, prims = [], names = [0], ix = {};
  const mid = m => !m ? 0 : m === '-' ? 255 : (ix[m] || (ix[m] = names.push(m) - 1));
  const S = {
    fill(x0, y0, z0, x1, y1, z1, f) { prims.push([x0, y0, z0, x1, y1, z1, f]); },
    box(x0, y0, z0, x1, y1, z1, m) { prims.push([x0, y0, z0, x1, y1, z1, m]); },
    cyl(cx, cz, r, y0, y1, m) { prims.push([cx - r, y0, cz - r, cx + r, y1, cz + r, (x, y, z) => (x - cx) * (x - cx) + (z - cz) * (z - cz) <= r * r ? m : 0]); }
  };
  const info = fn(S) || {};
  const rnd = v => Math.round(v / c);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const rs = prims.map(p => { const r = [rnd(p[0]), rnd(p[1]), rnd(p[2])]; r.push(Math.max(r[0] + 1, rnd(p[3])), Math.max(r[1] + 1, rnd(p[4])), Math.max(r[2] + 1, rnd(p[5]))); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], r[k]); hi[k] = Math.max(hi[k], r[k + 3]); } return r; });
  const ox = lo[0] - 1, oy = lo[1] - 1, oz = lo[2] - 1, nx = hi[0] - ox + 1, ny = hi[1] - oy + 1, nz = hi[2] - oz + 1, Gd = new Uint8Array(nx * ny * nz);
  const id = (x, y, z) => ((y - oy) * nz + (z - oz)) * nx + (x - ox);
  prims.forEach((p, k) => {
    const r = rs[k], f = p[6], fixed = typeof f === 'function' ? -1 : mid(f);
    for (let y = r[1]; y < r[4]; y++) for (let z = r[2]; z < r[5]; z++) for (let x = r[0]; x < r[3]; x++) {
      const m = fixed >= 0 ? fixed : mid(f((x + .5) * c, (y + .5) * c, (z + .5) * c)); if (m) Gd[id(x, y, z)] = m === 255 ? 0 : m;
    }
  });
  const occ = (x, y, z) => x > ox && y > oy && z > oz && x < ox + nx && y < oy + ny && z < oz + nz && Gd[id(x, y, z)] !== 0;
  const sc = (opt.scale || 1) * c, cx = opt.center ? (lo[0] + hi[0]) / 2 : 0, cy = opt.center ? (lo[1] + hi[1]) / 2 : 0, cz = opt.center ? (lo[2] + hi[2]) / 2 : 0;
  const bk = [{ p: [], n: [], c: [], i: [] }, { p: [], n: [], c: [], i: [] }], P3 = [0, 0, 0], E = [0, 0, 0], Q = [0, 0, 0];
  for (let y = lo[1]; y < hi[1]; y++) for (let z = lo[2]; z < hi[2]; z++) for (let x = lo[0]; x < hi[0]; x++) {
    const m = Gd[id(x, y, z)]; if (!m) continue;
    let ex = 0; for (const [a, s] of G_FACES) { E[0] = E[1] = E[2] = 0; E[a] = s; if (!occ(x + E[0], y + E[1], z + E[2])) ex++; }
    if (!ex) continue;
    const mt = GM[names[m]] || GM.iron, glow = mt.glow && !opt.merge, b = bk[mt.glow && !opt.merge ? 1 : 0];
    let col = mt.f(x, y, z); if (mt.metal && ex >= 2) col = gK(col, 1.16); else if (mt.glow && opt.merge) col = gK(col, 1.1);
    P3[0] = x; P3[1] = y; P3[2] = z;
    for (const [a, s] of G_FACES) {
      E[0] = E[1] = E[2] = 0; E[a] = s; if (occ(x + E[0], y + E[1], z + E[2])) continue;
      const bA = (a + 1) % 3, cA = (a + 2) % 3, plane = P3[a] + (s > 0 ? 1 : 0), base = b.p.length / 3, aos = [];
      const corners = s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
      for (const [ub, uc] of corners) {
        const v = [0, 0, 0]; v[a] = plane; v[bA] = P3[bA] + ub; v[cA] = P3[cA] + uc;
        Q[0] = x + E[0]; Q[1] = y + E[1]; Q[2] = z + E[2];
        const db = ub ? 1 : -1, dc = uc ? 1 : -1, q1 = Q.slice(), q2 = Q.slice(), q3 = Q.slice(); q1[bA] += db; q2[cA] += dc; q3[bA] += db; q3[cA] += dc;
        const s1 = occ(q1[0], q1[1], q1[2]), s2 = occ(q2[0], q2[1], q2[2]), s3 = occ(q3[0], q3[1], q3[2]), ao = glow ? 3 : s1 && s2 ? 0 : 3 - (s1 + s2 + s3); aos.push(ao);
        const k = G_AO[ao]; b.p.push((v[0] - cx) * sc, (v[1] - cy) * sc, (v[2] - cz) * sc); b.n.push(E[0], E[1], E[2]); b.c.push(col[0] * k, col[1] * k, col[2] * k);
      }
      if (aos[0] + aos[2] >= aos[1] + aos[3]) b.i.push(base, base + 1, base + 2, base, base + 2, base + 3); else b.i.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    }
  }
  const mk = d => { if (!d.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3)); g.setIndex(d.i); g.computeBoundingSphere(); return g; };
  return { geo: mk(bk[0]), glow: mk(bk[1]), info, off: [cx * c, cy * c, cz * c] };
}

// ----- tiers: which material goes where on a tool -----
function gTier(it) {
  const k = it.key, m0 = k.split('_')[0];
  const m = k === 'club' || k === 'wood_rod' || k === 'wooden_shield' ? 'wood' : k === 'chisel' ? 'flint' : k === 'fine_chisel' || k === 'precision_chisel' ? 'iron' : GM[m0] ? m0 : 'iron';
  const prim = m === 'flint' || m === 'stone' || m === 'wood', metal = !!GM[m].metal;
  return { m, h: m, e: GM[m + 'E'] ? m + 'E' : m, f: GM[m + 'D'] ? m + 'D' : m, g: GM[m + 'G'] ? m + 'G' : null, w: prim ? 'fiber' : 'leather', s: prim ? 'cord' : m + 'D', a: m === 'voidheart' ? 'gold' : m === 'voidsteel' ? 'voidsteelD' : metal ? m : 'woodD' };
}
const gAbs = Math.abs;
// Each model: grip at the origin, handle up +y, metres. Returns the blade tip and base (for trails), how it swings, and how it sits in the hand.
const GMOD = {
  pick(S, T) {
    S.cyl(0, 0, .016, -.05, .56, 'wood'); S.cyl(0, 0, .019, -.02, .13, T.w); S.cyl(0, 0, .021, -.066, -.04, T.a);
    S.box(-.028, .49, -.028, .028, .6, .028, T.s);
    S.fill(-.25, .46, -.032, .25, .63, .032, (x, y, z) => { const u = gAbs(x) / .25, yc = .565 - .07 * u * u, th = .034 * (1 - .78 * u) + .006, tz = .024 * (1 - .55 * u) + .006; if (gAbs(y - yc) > th || gAbs(z) > tz) return 0; return u > .84 ? T.e : T.g && gAbs(y - yc) < th * .3 && u > .2 && u < .7 ? T.g : T.h; });
    return { tip: [.25, .495, 0], base: [0, .565, 0], kind: 'chop', rot: [-.5, -.2, -.25] };
  },
  axe(S, T) {
    S.cyl(0, 0, .017, -.05, .55, 'wood'); S.cyl(0, 0, .02, -.02, .13, T.w); S.cyl(0, 0, .022, -.066, -.04, T.a);
    S.box(-.03, .43, -.026, .03, .56, .026, T.s); S.box(-.075, .47, -.02, -.03, .53, .02, T.h);
    S.fill(.02, .36, -.026, .2, .64, .026, (x, y, z) => { const t = (x - .02) / .17, hh = .045 + .075 * Math.pow(Math.max(0, t), 1.6), yc = .5 + .01 * t; if (gAbs(y - yc) > hh) return 0; const ex = .19 - .018 * Math.pow((y - yc) / hh, 2); if (x > ex || gAbs(z) > .022 * (1 - t * .85) + .004) return 0; return x > ex - .022 ? T.e : T.g && t > .25 && t < .6 && gAbs(y - yc) < .012 ? T.g : T.h; });
    return { tip: [.19, .5, 0], base: [.03, .5, 0], kind: 'chop', rot: [-.5, -.2, -.25] };
  },
  shovel(S, T) {
    S.cyl(0, 0, .016, -.05, .6, 'wood'); S.cyl(0, 0, .019, -.02, .13, T.w); S.box(-.045, -.078, -.012, .045, -.05, .012, 'wood'); S.cyl(0, 0, .022, .56, .66, T.s);
    S.fill(-.08, .64, -.013, .08, .88, .013, (x, y, z) => { const w = .078 * Math.min(1, (.88 - y) / .09) * (y < .665 ? .8 : 1); if (gAbs(x) > w) return 0; const ridge = gAbs(x) < .008 && y < .8; if (gAbs(z) > (ridge ? .012 : .006)) return 0; return gAbs(x) > w - .012 && y > .76 ? T.e : T.h; });
    return { tip: [0, .88, 0], base: [0, .66, 0], kind: 'scoop', rot: [-.6, -.1, -.15] };
  },
  sword(S, T) {
    S.box(-.024, -.125, -.02, .024, -.085, .02, T.a); S.cyl(0, 0, .016, -.09, .06, T.w);
    S.box(-.11, .06, -.022, .11, .09, .022, T.a); S.box(-.122, .05, -.018, -.095, .1, .018, T.a); S.box(.095, .05, -.018, .122, .1, .018, T.a);
    S.fill(-.032, .09, -.012, .032, .76, .012, (x, y, z) => { const hw = .03 * Math.min(1, (.76 - y) / .12), ax = gAbs(x); if (ax > hw || gAbs(z) > (ax < hw * .5 ? .009 : .005)) return 0; if (ax > hw - .009) return T.e; if (ax < .006 && y > .11 && y < .6) return T.g || T.f; return T.h; });
    return { tip: [0, .76, 0], base: [0, .12, 0], kind: 'slash', rot: [-.35, -.3, -.35] };
  },
  spear(S, T) {
    S.cyl(0, 0, .015, -.38, .86, 'wood'); S.cyl(0, 0, .018, -.05, .1, T.w); S.cyl(0, 0, .018, -.4, -.36, T.a); S.cyl(0, 0, .02, .82, .88, T.s);
    S.fill(-.04, .86, -.012, .04, 1.08, .012, (x, y, z) => { const t = (y - .86) / .22, hw = Math.max(t < .1 ? .012 : 0, .038 * Math.sin(Math.PI * Math.pow(Math.min(1, t), .75))), ax = gAbs(x); if (ax > hw || gAbs(z) > (ax < hw * .45 ? .009 : .005)) return 0; return ax > hw - .008 ? T.e : T.g && ax < .005 && t > .15 && t < .7 ? T.g : T.h; });
    return { tip: [0, 1.08, 0], base: [0, .88, 0], kind: 'thrust', rot: [-.25, -.1, -.15], vs: .5, pos: [0, -.1, .04] };
  },
  club(S) {
    S.cyl(0, 0, .02, -.06, .32, 'wood'); S.cyl(0, 0, .023, -.03, .11, 'leather');
    S.fill(-.072, .28, -.072, .072, .65, .072, (x, y, z) => { const t = (y - .28) / .36, r = .024 + .04 * Math.pow(Math.max(0, t), .6) - (t > .88 ? (t - .88) * .35 : 0), d = Math.hypot(x, z) + (gH(Math.floor(x / .02), Math.floor(y / .02), Math.floor(z / .02), 11) - .5) * .012; return d < r ? (d > r - .01 ? 'bark' : 'wood') : 0; });
    for (let i = 0; i < 8; i++) { const a = i * .785, y = .42 + (i % 2) * .1, r = .056; S.box(Math.cos(a) * r - .009, y - .009, Math.sin(a) * r - .009, Math.cos(a) * r + .009, y + .009, Math.sin(a) * r + .009, 'ironD'); }
    return { tip: [0, .62, 0], base: [0, .3, 0], kind: 'chop', rot: [-.5, -.2, -.25] };
  },
  hammer(S, T) {
    S.cyl(0, 0, .016, -.05, .46, 'wood'); S.cyl(0, 0, .019, -.02, .12, T.w);
    S.fill(-.086, .42, -.044, .086, .53, .044, (x, y, z) => { const ax = gAbs(x), dy = gAbs(y - .475), az = gAbs(z); if (ax > .07) return dy > .045 || az > .04 ? 0 : T.e; if (dy > .03 && az > .032) return 0; return ax < .028 ? T.s : T.h; });
    return { tip: [.086, .475, 0], base: [0, .475, 0], kind: 'chop', rot: [-.5, -.2, -.25] };
  },
  hoe(S, T) {
    S.cyl(0, 0, .016, -.05, .7, 'wood'); S.cyl(0, 0, .019, -.02, .13, T.w); S.box(-.024, .64, -.024, .024, .73, .024, T.s);
    S.fill(-.07, .6, -.2, .07, .72, -.02, (x, y, z) => { const t = (-z - .02) / .17, hw = .035 + .03 * t, yc = .69 - .06 * t; if (gAbs(x) > hw || gAbs(y - yc) > .0065) return 0; return t > .86 ? T.e : T.h; });
    return { tip: [0, .63, -.19], base: [0, .69, -.02], kind: 'chop', rot: [-.5, -.2, -.2] };
  },
  knife(S, T) {
    S.cyl(0, 0, .013, -.06, .07, T.w === 'fiber' ? 'wood' : 'leather'); S.box(-.018, .07, -.014, .018, .085, .014, T.a);
    S.fill(-.016, .085, -.006, .024, .26, .006, (x, y, z) => { const t = (y - .085) / .175, xe = -.013 + .033 * (t > .65 ? (1 - t) / .35 : 1); if (x < -.013 || x > xe) return 0; return x > xe - .008 ? T.e : T.h; });
    return { tip: [-.012, .26, 0], base: [0, .09, 0], kind: 'stab', rot: [-.4, -.3, -.3], vs: .75 };
  },
  sickle(S, T) {
    S.cyl(0, 0, .015, -.06, .12, 'wood'); S.cyl(0, 0, .017, -.04, .08, T.w);
    S.fill(-.14, .1, -.006, .14, .38, .006, (x, y, z) => { const dy = y - .24, d = Math.hypot(x, dy); let a = Math.atan2(dy, x) + Math.PI / 2; if (a < 0) a += Math.PI * 2; a /= Math.PI * 4 / 3; if (a > 1) return 0; const th = .03 * (1 - a * .8) + .005; if (d > .125 || d < .125 - th) return 0; return d < .125 - th + .008 ? T.e : T.h; });
    return { tip: [-.108, .302, 0], base: [.125, .24, 0], kind: 'slash', rot: [-.35, -.3, -.3], vs: .75 };
  },
  scythe(S, T) {
    S.cyl(0, 0, .016, -.32, .98, 'wood'); S.cyl(0, 0, .019, -.3, -.18, T.w); S.box(0, .33, -.012, .09, .36, .012, 'wood'); S.cyl(.09, 0, .013, .3, .4, T.w);
    S.box(-.026, .92, -.026, .026, 1, .026, T.s);
    S.fill(-.57, .82, -.008, .02, 1, .008, (x, y, z) => { const t = Math.max(0, -x) / .56, yc = .975 - .13 * t * t, w = .05 * (1 - t) + .007; if (y > yc || y < yc - w || gAbs(z) > .006) return 0; return y < yc - w + .009 ? T.e : T.h; });
    return { tip: [-.56, .845, 0], base: [0, .96, 0], kind: 'slash', rot: [-.3, -.25, -.4], vs: .45, pos: [0, -.08, 0] };
  },
  shears(S, T) {
    const seg = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1); return [Math.hypot(px - ax - vx * t, py - ay - vy * t), t]; };
    S.fill(-.075, -.06, -.012, .075, .27, .012, (x, y, z) => {
      for (const s of [-1, 1]) {
        const zz = z * s; if (zz < 0 || zz > .01) continue;
        let [d, t] = seg(x, y, 0, .07, -.012 * s, .265); const w = .016 * (1 - t) + .003; if (d < w) return d > w - .006 && t > .2 ? T.e : T.h;
        [d] = seg(x, y, .035 * s, .012, 0, .07); if (d < .007) return T.h;
        const r = Math.hypot(x - .036 * s, y + .015); if (r < .032 && r > .02) return 'leather';
      }
      return 0;
    });
    S.box(-.008, .062, -.013, .008, .078, .013, 'gold');
    return { tip: [0, .265, 0], base: [0, .08, 0], kind: 'stab', rot: [-.4, -.3, -.3], vs: .75 };
  },
  rod(S, T) {
    const tr = T.m === 'wood' ? 'bark' : T.h;
    S.fill(-.02, -.12, -.02, .02, 1.32, .02, (x, y, z) => { const t = (y + .12) / 1.44, r = .02 - .012 * t; if (Math.hypot(x, z) > r) return 0; return y < .16 ? 'cork' : (y * 5) % 1 < .04 ? tr : 'cane'; });
    S.fill(0, .05, -.03, .065, .14, .03, (x, y, z) => { const d = Math.hypot(x - .035, y - .095); if (d < .028 && gAbs(z) < .012) return d < .008 ? 'gold' : T.m === 'wood' ? 'iron' : T.h; return x < .02 && gAbs(y - .095) < .006 && gAbs(z) < .006 ? 'iron' : 0; });
    for (const y of [.45, .8, 1.1]) S.box(.012, y, -.006, .03, y + .012, .006, 'iron');
    return { tip: [0, 1.32, 0], base: [0, .5, 0], kind: 'cast', rot: [-.55, -.1, -.15], vs: .45 };
  },
  chisel(S, T, it) {
    S.cyl(0, 0, .016, -.06, .1, 'wood'); S.cyl(0, 0, .018, .095, .12, it.key === 'precision_chisel' ? 'copper' : it.key === 'fine_chisel' ? 'bronze' : 'cord');
    S.fill(-.012, .12, -.008, .012, .27, .008, (x, y, z) => gAbs(x) > (y > .24 ? .012 : .008) ? 0 : y > .255 ? T.e : T.h);
    return { tip: [0, .27, 0], base: [0, .13, 0], kind: 'stab', rot: [-.5, -.2, -.25], vs: .8 };
  },
  shield(S, T, it) {
    const iron = it.key.startsWith('iron');
    S.fill(-.25, -.3, -.032, .25, .32, .006, (x, y, z) => {
      const ax = gAbs(x), lim = y > .12 ? .24 : .24 * Math.sqrt(Math.max(0, (y + .3) / .42)); if (ax > lim) return 0;
      const zf = -.012 - .012 * (1 - Math.pow(ax / .25, 2)); if (z < zf || z > .004) return 0;
      if (ax > lim - .022 || y > .298) return iron ? 'ironD' : 'iron';
      if (iron) return ax < .012 ? 'ironE' : gAbs(((y + .3) * 128 | 0) % 16) < 1 && ax > .2 ? 'ironD' : 'iron';
      if ((y * 128 | 0) % 18 === 0 && ax > .19 && ax < .215) return 'ironD';
      return (Math.floor((x + .25) / .0625) & 1) ? 'wood' : 'woodB';
    });
    S.fill(-.06, -.03, -.08, .06, .09, -.01, (x, y, z) => Math.hypot(x, y - .03, z + .02) < .05 && z < -.02 ? (iron ? 'ironE' : 'iron') : 0);
    S.box(-.05, 0, .004, .05, .06, .022, 'leather');
    return { tip: [0, .32, 0], base: [0, -.3, 0], kind: 'bash', rot: [-.1, -.5, 0], vs: .75 };
  }
};
const G_SPD = { chop: 3.2, slash: 3.8, thrust: 3.6, stab: 5, scoop: 3.6, cast: 2.6, bash: 4.5, punch: 4.5 };
const G_TRAIL = { chop: 1, slash: 1, thrust: 1 };
const G_TRC = { flint: 0x9aa4c0, stone: 0xc8c4bc, copper: 0xffb070, bronze: 0xffd890, iron: 0xdfeeff, voidsteel: 0xb070ff, voidheart: 0x50f0ff, wood: 0xd8c8a8, gold: 0xffe080 };
const G_RING = { flint: 900, stone: 700, wood: 0, copper: 1250, bronze: 1400, iron: 1800, voidsteel: 2300, voidheart: 2600 };
function gToolType(it) { const ty = it && it.tool && it.tool.type; return ty && ty !== 'bow' && GMOD[ty] ? ty : null; }
function gModel(it) {
  let md = GEAR.mod.get(it.key); if (md) return md;
  const ty = gToolType(it), T = gTier(it); let info;
  const r = gBuild(S => (info = GMOD[ty](S, T, it)));
  md = Object.assign({ geo: r.geo, glow: r.glow, m: T.m, vs: .62, pos: [0, -.06, 0] }, info); GEAR.mod.set(it.key, md); return md;
}

// ----- armor: pieces in the explorer's own part spaces (head, chest, arms, hips, legs) -----
const G_AM = { fiber: { b: 'weave', d: 'straw', t: 'straw', r: 'leather', soft: 1 }, hide: { b: 'hide', d: 'hideD', t: 'fur', r: 'stitch', soft: 1 }, copper: { b: 'copper', d: 'copperD', t: 'copperE', r: 'gold' }, iron: { b: 'iron', d: 'ironD', t: 'ironE', r: 'ironD' }, voidsteel: { b: 'voidsteel', d: 'voidsteelD', t: 'voidsteelE', r: 'voidsteelG' } };
const gRow = (v, n, k = 1) => ((v * 128 | 0) % n + n) % n < k;
const G_ARM = {
  0(M, mat) { // helmets: straw hat, leather cap with fur band, copper crested helm, iron helm with a nasal guard
    if (mat === 'fiber') return [['head', S => { S.fill(-.31, .3, -.31, .31, .335, .31, (x, y, z) => Math.hypot(x, z) < .3 ? 'straw' : 0); S.cyl(0, 0, .175, .33, .46, 'straw'); S.cyl(0, 0, .18, .34, .375, 'leather'); }]];
    if (mat === 'hide') return [['head', S => S.fill(-.19, .02, -.185, .19, .4, .18, (x, y, z) => { const k = (x / .19) ** 2 + (Math.max(0, y - .2) / .19) ** 2 + (z / .182) ** 2; if (y > .2 ? k > 1 : (x / .19) ** 2 + (z / .182) ** 2 > 1) return 0; if (z < -.06 && y < .19 && gAbs(x) < .15) return 0; if (y < .17 && gAbs(x) < .13) return 0; return gAbs(y - .185) < .022 ? 'fur' : gAbs(x) < .006 && y > .26 ? 'stitch' : 'hide'; })]];
    return [['head', S => {
      S.fill(-.19, 0, -.188, .19, .43, .18, (x, y, z) => {
        const k = (x / .19) ** 2 + (Math.max(0, y - .24) / .17) ** 2 + (z / (z < 0 ? .186 : .18)) ** 2; if (y > .24 ? k > 1 : (x / .19) ** 2 + (z / .184) ** 2 > 1) return 0;
        if (y < .24 && z < -.1 && gAbs(x) < .125 && y > .035 && gAbs(x) > .016) return 0; if (y < .035 && z < -.04) return 0;
        if (gAbs(x) < .012 && y > .3) return M.t; if (gAbs(y - .235) < .012) return M.d; if (y > .3 && gRow(z + .3, 10) && gAbs(x) > .1) return M.r; return M.b;
      });
      if (mat === 'copper') S.fill(-.016, .38, -.14, .016, .47, .16, (x, y, z) => y < .41 + .05 * Math.sqrt(Math.max(0, 1 - ((z - .01) / .15) ** 2)) ? (y > .44 ? 'cloth' : M.t) : 0);
    }]];
  },
  1(M, mat) { // chest: breastplate or vest, plus pauldrons on both arms (not on woven shirts)
    const out = [['spine', S => S.fill(-.256, -.016, -.172, .256, .476, .156, (x, y, z) => {
      const ax = gAbs(x), sw = y > .12 && y < .42 ? .014 * Math.cos(Math.min(1, ax / .21) * 1.5708) : 0, fz = -.155 - sw;
      if (z < fz || ax > .252 - (y > .39 ? (y - .39) * 1.6 : 0) || (y > .425 && ax < .12 && z < .1)) return 0;
      if (M.soft) { if (y > .41) return M.t; if (mat === 'hide' && gAbs(ax - .1) < .005 && (y * 128 | 0) % 3) return M.r; if (y < .03) return M.r; return M.b; }
      if (ax < .009 && y > .2 && z < fz + .02) return M.t; if (y < .2 && gRow(y, 7)) return M.d; if (y > .445 || ax > .234) return M.t;
      if (y > .3 && gRow(y - .01, 12) && gRow(ax, 8, 1) && ax > .03) return M.r; return M.b;
    })]];
    if (mat !== 'fiber') for (const p of ['arm', 'arm2']) out.push([p, S => S.fill(-.106, -.1, -.106, .106, .066, .106, (x, y, z) => { const r = (x / .106) ** 2 + (z / .106) ** 2; if (r > 1 || y > -.02 + .08 * Math.sqrt(Math.max(0, 1 - r))) return 0; return M.soft ? (y < -.08 ? 'fur' : M.b) : gRow(y + .1, 6) ? M.d : y < -.088 ? M.t : M.b; })]);
    return out;
  },
  2(M, mat) { // legs: cuisses, knee cops and greaves on each leg, a fauld over the hips
    const leg = S => {
      S.fill(-.108, -.43, -.118, .108, .012, .118, (x, y, z) => { if (gAbs(x) > .1 && gAbs(z) > .11) return 0; return M.soft ? (gAbs(x - .1) < .006 || y > .0 ? M.r : M.b) : gRow(y + 1, 9) ? M.d : M.b; });
      if (!M.soft) S.fill(-.1, -.53, -.135, .1, -.4, .1, (x, y, z) => z < -.12 && (gAbs(x) > .07 || gAbs(y + .465) > .05) ? 0 : gAbs(y + .465) < .008 ? M.t : M.b);
      S.fill(-.1, -.61, -.112, .1, -.5, .112, (x, y, z) => M.soft ? M.b : z < -.1 && gAbs(x) < .01 ? M.t : M.b);
    };
    return [['legs0', leg], ['legs1', leg], ['body', S => S.fill(-.262, -.25, -.158, .262, .072, .158, (x, y, z) => { if (y < -.06 && gAbs(x) < .03 && z < 0) return 0; return M.soft ? (y > .04 ? M.r : M.b) : y > .045 ? M.t : gRow(y + 1, 8) ? M.d : M.b; })]];
  },
  3(M, mat) { // boots: sandals, fur-cuffed boots, plate sabatons
    const foot = mat === 'fiber' ? S => { S.box(-.11, -.935, -.18, .11, -.9, .12, 'leather'); for (const y of [-.86, -.78, -.7]) S.box(-.108, y, -.15, .108, y + .018, .11, 'straw'); }
      : S => S.fill(-.116, -.93, -.19, .116, -.58, .128, (x, y, z) => { if (z < -.15 && y > -.8) return 0; if (z < -.17 && y > -.86) return 0; if (y > -.66) return M.soft ? 'fur' : M.t; if (y < -.9) return M.soft ? 'hideD' : M.d; return M.soft ? M.b : gRow(z + 1, 9) && z < -.05 ? M.d : M.b; });
    return [['legs0', foot], ['legs1', foot]];
  },
  4(M, mat) { // gauntlets on both hands
    const g = S => S.fill(-.09, -.625, -.094, .09, -.355, .094, (x, y, z) => { const cuff = y > -.43; if (!cuff && (gAbs(x) > .078 || gAbs(z) > .084)) return 0; if (M.soft) return cuff ? M.t : y < -.6 ? M.r : M.b; if (cuff) return y > -.37 ? M.t : M.b; return gRow(y + 1, 6) ? M.d : M.b; });
    return [['arm', g], ['arm2', g]];
  }
};
function gArmorPieces(mat, slot) {
  const key = mat + ':' + slot; let r = GEAR.arm.get(key); if (r) return r;
  const M = G_AM[mat] || G_AM.iron, list = (G_ARM[slot] || (() => []))(M, mat); r = [];
  const done = new Map(); for (const [p, fn] of list) { if (!done.has(fn)) done.set(fn, gBuild(fn).geo); r.push({ p, geo: done.get(fn), fn }); }
  GEAR.arm.set(key, r); return r;
}
// a piece on its own (in your hand, on the ground): the first part, centred
function gArmorShow(it, scale = 1) {
  const key = 'a:' + it.key + ':' + scale; let r = GEAR.drop.get(key); if (r) return r;
  const pc = gArmorPieces(it.mat, it.slot)[0]; if (!pc) return null; r = gBuild(pc.fn, { merge: true, center: true, scale }).geo; GEAR.drop.set(key, r); return r;
}

// ----- materials for the three places a model shows -----
GEAR.vmMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthTest: true, depthWrite: true });
GEAR.vmGlow = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: true, depthWrite: true });
GEAR.armMat = new THREE.MeshLambertMaterial({ vertexColors: true }); GEAR.armMat.userData.base = new THREE.Color(1, 1, 1);
function gClearDepth(r) { r.clearDepth(); } // the held model draws last over a fresh depth buffer: it never sinks into walls and still hides its own back faces

// ----- first person: models in the hand -----
const _gSVM = setViewModel;
setViewModel = function (id) {
  const u = vm.userData, was = u.id; if (was === id) return _gSVM(id);
  if (GEAR.vmG) { vm.remove(GEAR.vmG); GEAR.vmG = null; } GEAR.vmModel = null; GEAR.tipO = GEAR.baseO = null; GEAR.trS.length = 0;
  const it0 = id >= 0 ? ITEMS[id] : null;
  if (it0 && it0.block !== undefined && !BLOCKS[it0.block]) { const b = it0.block; it0.block = undefined; try { _gSVM(id); } finally { it0.block = b; } } else _gSVM(id); // shields store their block chance in .block
  const quiet = GEAR.quiet; GEAR.quiet = false; if (!quiet) { u.eq = 1; if (game.state === 'play' && performance.now() - GEAR.t0 > 1500) try { gEquipSnd(id >= 0 ? ITEMS[id] : null); } catch (e) { } }
  const it = id >= 0 ? ITEMS[id] : null; let md = null;
  try {
    if (it && gToolType(it)) md = gModel(it);
    else if (it && it.armor) { const g = gArmorShow(it); md = g && { geo: g, glow: null, kind: 'bash', rot: [-.25, -.6, .1], vs: .85, pos: [0, .02, 0], tip: [0, 0, 0], base: [0, 0, 0] }; }
    else if (!it && P.armor && P.armor[4]) { const g = gArmorShow(ITEMS[P.armor[4].id]); md = g && { geo: g, glow: null, kind: 'punch', rot: [Math.PI / 2 - .2, -.3, 0], vs: 1, pos: [.02, -.05, .05], tip: [0, 0, 0], base: [0, 0, 0] }; }
  } catch (e) { md = null; }
  if (!md) return;
  const g0 = vm.children[vm.children.length - 1]; if (g0) while (g0.children.length) { const c = g0.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const G = new THREE.Group(), mm = new THREE.Mesh(md.geo, GEAR.vmMat); mm.userData.base = new THREE.Color(1, 1, 1); mm.renderOrder = 999; mm.onBeforeRender = gClearDepth; mm.frustumCulled = false; G.add(mm);
  if (md.glow) { const gm = new THREE.Mesh(md.glow, GEAR.vmGlow); gm.userData.base = new THREE.Color(1, 1, 1); gm.renderOrder = 1000; gm.frustumCulled = false; G.add(gm); }
  const tip = new THREE.Object3D(), base = new THREE.Object3D(); tip.position.fromArray(md.tip); base.position.fromArray(md.base); G.add(tip, base);
  G.scale.setScalar(md.vs); G.rotation.fromArray(md.rot); G.position.fromArray(md.pos || [0, 0, 0]);
  vm.add(G); GEAR.vmG = G; GEAR.vmModel = md; GEAR.tipO = tip; GEAR.baseO = base;
};
const gSm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// the swing curve: wind up, strike past centre, recover (0 at both ends)
const gArc = t => t < .28 ? gSm(t / .28) : t < .55 ? 1 - 2.4 * gSm((t - .28) / .27) : -1.4 * (1 - gSm((t - .55) / .45));
const gPush = t => t < .25 ? gSm(t / .25) : t < .45 ? 1 - 2 * gSm((t - .25) / .2) : -(1 - gSm((t - .45) / .55));
function gPose(u, md, moving) {
  const t = u.swing > 0 ? 1 - clamp(u.swing, 0, 1) : 1, k = Math.sin(Math.PI * t), mv = moving ? 1 : .25;
  let px = .42 + Math.sin(u.bob) * .012 * mv, py = -.42 - Math.abs(Math.cos(u.bob)) * .016 * mv + Math.sin(performance.now() / 1400) * .005, pz = -.62, rx = 0, ry = 0, rz = 0;
  switch (md.kind) {
    case 'chop': case 'cast': { const w = gArc(t) * (md.kind === 'cast' ? 1.25 : 1); rx = w * .75; py += w < 0 ? w * .07 : w * .05; pz += w < 0 ? w * .05 : -w * .03; rz = w * .1; break; }
    case 'slash': { const w = gArc(t); ry = -w * .75; rz = k * .9; px += -w * .12; rx = -k * .3; pz -= k * .05; break; }
    case 'thrust': { const d = gPush(t); pz += d * .14; rx = -k * .9; py += k * .03; break; }
    case 'stab': { const d = gPush(t); pz += d * .09; rx = -k * .5; break; }
    case 'scoop': rx = -k * .75; py -= k * .08; pz -= k * .06; ry = k * .15; break;
    case 'punch': { const d = gPush(t); pz += d * .16; rx = -k * .15; break; }
    default: pz -= k * .1; ry += k * .3;
  }
  const e = (u.eq || 0) ** 2; py -= .35 * e; rx += .9 * e;
  vm.position.set(px, py, pz); vm.rotation.set(rx, ry, rz);
}
// blade trails: a ribbon from the edge's base to its tip over the last 0.16 s, glowing in the tier's colour
function gTrailInit() {
  const N = 16, g = new THREE.BufferGeometry(); GEAR.trP = new Float32Array(N * 6); GEAR.trA = new Float32Array(N * 2); GEAR.trN = N;
  g.setAttribute('position', new THREE.BufferAttribute(GEAR.trP, 3)); g.setAttribute('a', new THREE.BufferAttribute(GEAR.trA, 1));
  const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute float a;varying float vA;void main(){vA=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 c;varying float vA;void main(){gl_FragColor=vec4(c*vA,1.0);}' });
  const ms = new THREE.Mesh(g, m); ms.frustumCulled = false; ms.renderOrder = 1001; ms.visible = false; camera.add(ms); GEAR.tr = ms;
}
const _gv1 = new THREE.Vector3(), _gv2 = new THREE.Vector3();
function gTrail(dt, u, md) {
  if (!GEAR.tr) gTrailInit(); const S = GEAR.trS, LIFE = .16;
  for (const s of S) s.age += dt; while (S.length && S[S.length - 1].age > LIFE) S.pop();
  const t = u.swing > 0 ? 1 - u.swing : 1;
  if (md && GEAR.tipO && vm.visible && u.swing > 0 && !(u.calm > 0) && G_TRAIL[md.kind] && t > .22 && t < .8) {
    vm.updateMatrix(); GEAR.vmG.updateMatrix();
    _gv1.copy(GEAR.tipO.position).applyMatrix4(GEAR.vmG.matrix).applyMatrix4(vm.matrix); _gv2.copy(GEAR.baseO.position).applyMatrix4(GEAR.vmG.matrix).applyMatrix4(vm.matrix);
    S.unshift({ a: _gv1.toArray(), b: _gv2.toArray(), age: 0 }); if (S.length > GEAR.trN) S.pop();
    GEAR.tr.material.uniforms.c.value.setHex(G_TRC[md.m] || 0xdfeeff).multiplyScalar(md.m === 'voidsteel' || md.m === 'voidheart' ? .8 : .5);
  }
  const on = S.length > 1 && vm.visible; GEAR.tr.visible = on; if (!on) return;
  const Pp = GEAR.trP, A = GEAR.trA;
  for (let i = 0; i < GEAR.trN; i++) { const s = S[Math.min(i, S.length - 1)], f = i < S.length ? Math.max(0, 1 - s.age / LIFE) : 0; Pp.set(s.a, i * 6); Pp.set(s.b, i * 6 + 3); A[i * 2] = f * .75; A[i * 2 + 1] = f * .06; }
  GEAR.tr.geometry.attributes.position.needsUpdate = true; GEAR.tr.geometry.attributes.a.needsUpdate = true;
}
const _gUVM = updateViewModel;
updateViewModel = function (dt, moving, light) {
  const u = vm.userData, md = GEAR.vmModel;
  if (md && u.swing > 0 && !(u.calm > 0)) u.swing = Math.min(1, u.swing + dt * (4.5 - (G_SPD[md.kind] || 4.5))); // heavy gear swings a little slower
  _gUVM(dt, moving, light);
  u.eq = Math.max(0, (u.eq || 0) - dt * 3.2); u.flash = Math.max(0, (u.flash || 0) - dt * 6);
  try {
    if (md && !(u.calm > 0)) gPose(u, md, moving); else if (u.eq > 0) { vm.position.y -= .35 * u.eq * u.eq; vm.rotation.x += .9 * u.eq * u.eq; }
    if (md) { const f = 1 + u.flash * .9; GEAR.vmMat.color.multiplyScalar(f); GEAR.vmGlow.color.setScalar(f * (1 + .12 * Math.sin(performance.now() / 180))); }
    gTrail(dt, u, md); gArmorWatch();
  } catch (e) { }
};

// ----- worn armor on the explorer (third person) -----
function gArmorKey() { return (P.armor || []).map(s => s ? s.id : -1).join(','); }
function gArmorWatch() {
  const k = gArmorKey(); if (k === GEAR.armKey) return; const first = GEAR.armKey === ''; const old = GEAR.armKey.split(','); GEAR.armKey = k;
  if (first) return; const nw = k.split(','); let put = null;
  nw.forEach((v, i) => { if (v !== old[i] && +v >= 0) put = ITEMS[+v]; });
  try { gArmorSnd(put); } catch (e) { }
  if (nw[4] !== old[4] && vm.userData.id < 0) { GEAR.quiet = true; vm.userData.id = -99; } // rebuild the empty hand with or without the gauntlet
}
function gArmorSync() {
  const m = EXP.m; if (!m) return; const key = gArmorKey(); if (key === GEAR.armOn) return; GEAR.armOn = key;
  for (const o of GEAR.armM) if (o.parent) o.parent.remove(o); GEAR.armM = [];
  let helm = false;
  (P.armor || []).forEach((s, i) => {
    if (!s) return; const it = ITEMS[s.id]; if (!it || !it.armor) return; if (i === 0) helm = true;
    for (const pc of gArmorPieces(it.mat, i)) { const par = pc.p === 'legs0' ? m.parts.legs[0] : pc.p === 'legs1' ? m.parts.legs[1] : m.parts[pc.p]; if (!par || !pc.geo) continue; const ms = new THREE.Mesh(pc.geo, GEAR.armMat); ms.layers.enable(2); par.add(ms); GEAR.armM.push(ms); }
  });
  if (m.parts.head) m.parts.head.children.forEach(o => { if (o.isMesh && o.position.y > .3) o.visible = !helm; }); // the field hat comes off under a helmet
}
const _gExpTick = expTick;
expTick = function (dt) { _gExpTick(dt); try { if (EXP.m && EXP.m.g.visible) { gArmorSync(); GEAR.armMat.color.setScalar(clamp(mobLight(EXP.x) * 1.25, .15, 1.3)); } } catch (e) { } };

// ----- dropped gear lies on the ground as the real model -----
const _gDG = dropGeo;
dropGeo = function (id) {
  const it = ITEMS[id];
  if (DROPS.mats && !DROPS.geo.has(id) && it && (gToolType(it) || it.armor)) {
    try {
      let g;
      if (it.armor) g = gArmorShow(it, .8);
      else { const md = gModel(it), T = gTier(it); let info; g = gBuild(S => (info = GMOD[md.kind && gToolType(it)](S, T, it)), { merge: true, center: true, scale: 1 }).geo; }
      if (g) {
        if (!it.armor) { g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), k = .46 / Math.max(s.x, s.y, s.z); g.scale(k, k, k); g.rotateZ(-.9); }
        g.computeBoundingBox(); g.center(); const h = (g.boundingBox.max.y - g.boundingBox.min.y) / 2;
        if (!DROPS.mats.gear) DROPS.mats.gear = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x262626 });
        const r = { g, m: 'gear', h }; DROPS.geo.set(id, r); return r;
      }
    } catch (e) { }
  }
  return _gDG(id);
};

// ----- sounds: equip, swing by weight, hits by tier, armor on and armor clinks while walking -----
const gSndOk = () => AU.ctx && typeof hdBus === 'function' && hdBus();
function gEquipSnd(it) {
  if (!gSndOk()) return;
  if (!it) { hN(0, .07, 1400, .05, 'bandpass', 1); return; }
  if (it.armor) return gArmorSnd(it);
  const ty = gToolType(it); if (!ty) return; const m = gTier(it).m, f = G_RING[m] || 0, blade = /sword|knife|sickle|scythe|spear|shears/.test(ty);
  if (blade && f) { hN(0, .32, 1600, .13, 'bandpass', 4, 6800); hRing(.03, f, .55, .045); }
  else if (f && GM[m].metal) { hRing(0, f * .4, .35, .07); hdHit('wood', null, .1, .02); }
  else hdHit('wood', null, .15);
  if (m === 'voidsteel' || m === 'voidheart') { hT(0, .5, m === 'voidheart' ? 1320 : 990, .03, 'sine', m === 'voidheart' ? 1980 : 1480); hT(.05, .4, 2640, .012); }
}
function gSwingSnd() {
  const it = vm.userData.id >= 0 ? ITEMS[vm.userData.id] : null, md = GEAR.vmModel, kind = md ? md.kind : '';
  if (kind === 'chop' || kind === 'cast') { hN(0, .3, 260, .24, 'bandpass', 1.1, 1100); hN(.05, .2, 900, .08, 'bandpass', 2, 380); }
  else if (kind === 'slash') { hN(0, .18, 900, .2, 'bandpass', 2.5, 4800); hN(.03, .12, 3800, .06, 'highpass', 1); }
  else if (kind === 'thrust' || kind === 'stab') hN(0, .13, 700, .18, 'bandpass', 2, 2600);
  else hdWhoosh(.2);
  if (md && (md.m === 'voidsteel' || md.m === 'voidheart')) hT(0, .28, 1800, .025, 'sine', 2700);
  return it;
}
if (typeof HDS !== 'undefined') HDS.swing = function () { gSwingSnd(); };
function gArmorSnd(it) {
  if (!gSndOk() || !it) return; const m = it.mat;
  if (m === 'copper' || m === 'iron' || m === 'voidsteel') { const f = m === 'copper' ? 520 : 680; hRing(0, f, .45, .07); hRing(.06, f * 1.5, .3, .04); hN(0, .1, 2400, .1, 'bandpass', 2); hGr(.02, 5, .12, 3200, .6, .06); }
  else if (m === 'hide') { hN(0, .22, 700, .1, 'bandpass', 1.5, 300); hT(.02, .16, 120, .05, 'triangle', 90); }
  else hN(0, .2, 2200, .08, 'bandpass', 1.2, 1200);
}
if (typeof HDS !== 'undefined') { const _gStep = HDS.step; HDS.step = function (m, b) { _gStep(m, b); try { let n = 0; for (const s of P.armor || []) if (s && /copper|iron|voidsteel/.test(ITEMS[s.id].mat || '')) n++; if (n) for (let i = 0; i < Math.min(3, n); i++) hRing(i * .035 + Math.random() * .02, 2300 + Math.random() * 1600, .12, .01 + .004 * n); } catch (e) { } }; }
const _gAtk = attackMob;
attackMob = function (e) {
  const hp = e.hp, out = _gAtk(e);
  try {
    if (e.hp < hp) {
      vm.userData.flash = 1; const md = GEAR.vmModel; if (!md || !gSndOk()) return out;
      const f = G_RING[md.m] || 0; if (f && GM[md.m].metal) hRing(.01, f * .55, .3, .05); if (md.kind === 'slash' || md.kind === 'stab') hN(0, .07, 3200, .09, 'highpass', 1);
      const c = new THREE.Color(G_TRC[md.m] || 0xffffff), y = e.pos.y + (e.h || 1) * .6;
      if (typeof burst === 'function') burst(e.pos.x + (P.pos.x - e.pos.x) * .2, y, e.pos.z + (P.pos.z - e.pos.z) * .2, [c.r * 255, c.g * 255, c.b * 255], md.m === 'voidsteel' || md.m === 'voidheart' ? 16 : 7, 3, .06, .35);
    }
  } catch (er) { }
  return out;
};
GEAR.t0 = performance.now();
