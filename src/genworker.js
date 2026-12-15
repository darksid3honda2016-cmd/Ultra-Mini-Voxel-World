// ===== Background world builder =====
// New chunks are generated in a Web Worker so walking, flying or loading a big world never stalls the frame.
// The worker is built from the same functions the game uses (so worlds come out identical), and if a browser
// refuses workers the game falls back to building chunks on the main thread within a time budget.
const GW = { worker: null, ok: false, busy: new Set(), done: [], max: MOBILE ? 4 : 8, gid: 0 };
function genWorkerSource() {
  const meth = n => World.prototype[n].toString();
  return ['"use strict";', `const CS = ${CS}, WH = ${WH}, SEA = ${SEA};`,
    'const clamp = ' + clamp, 'const lerp = ' + lerp, 'const sstep = ' + sstep, 'const cidx = ' + cidx, 'const pk = ' + pk, 'const ck = ' + ck,
    mulberry32.toString(), hash3.toString(), hashQ.toString(), makeNoise.toString(),
    'const B = ' + JSON.stringify(B) + ';', 'const BLOCKS = ' + JSON.stringify(BLOCKS.map(b => ({ cutout: !!b.cutout, liquid: !!b.liquid, opaque: !!b.opaque, shape: b.shape }))) + ';',
    'const isLiquid = id => BLOCKS[id].liquid;', 'const GIANT_F = ' + GIANT_F + ';', 'const GIANT = ' + JSON.stringify(GIANT) + ';', 'const isOpq = ' + isOpq, 'const COSMIC_RG = ' + COSMIC_RG + ';',
    'class World { constructor(seed) { this.seed = seed; this.nz = makeNoise(seed); this.nc = makeNoise(seed + 101); this.no = makeNoise(seed + 202); }',
    meth('column'), meth('xmasF'), meth('isle1'), meth('genCore'), meth('genDeep'), meth('oakTree'), meth('beeNest'), meth('bigOak'), meth('pineTree'), meth('jungleTree'), meth('bareTree'), meth('palmTree'), meth('boulder'), meth('giantSite'), meth('giantFill'), meth('cosmicSite'), meth('cosmicTree'), meth('cosmicCarve'), meth('cosmicCeil'), meth('cosmicFill'), '}',
    'const worlds = new Map();',
    'onmessage = e => { const m = e.data; const wk = m.seed + \'/\' + m.gv; let w = worlds.get(wk); if (!w) { if (worlds.size > 3) worlds.clear(); worlds.set(wk, w = new World(m.seed)); w.gv = m.gv; }',
    '  w.layer = m.layer || 0; const r = w.genCore(m.cx, m.cz); postMessage({ gid: m.gid, cx: m.cx, cz: m.cz, d: r.d, chests: r.chests }, [r.d.buffer]); };'].join('\n');
}
function genInit() {
  try {
    const url = URL.createObjectURL(new Blob([genWorkerSource()], { type: 'text/javascript' }));
    GW.worker = new Worker(url); GW.ok = true;
    GW.worker.onmessage = e => { const m = e.data; GW.busy.delete(m.gid + ':' + m.cx + ',' + m.cz); GW.done.push(m); };
    GW.worker.onerror = e => { console.warn('World builder worker failed, building on the main thread', e.message || e); GW.ok = false; GW.busy.clear(); };
  } catch (e) { GW.ok = false; }
}
// ask for a chunk in the background; false when the worker is unavailable or full
function genRequest(w, cx, cz) {
  if (!GW.ok) return false; if (!w.gid) w.gid = ++GW.gid;
  const k = w.gid + ':' + cx + ',' + cz; if (GW.busy.has(k)) return true; if (GW.busy.size >= GW.max) return true;
  GW.busy.add(k); GW.worker.postMessage({ gid: w.gid, seed: w.seed, gv: w.gv, layer: w.layer || 0, cx, cz }); return true;
}
// add finished chunks to the world (cheap: edits, heights, lights)
function genCollect(w, pcx, pcz, R) {
  let n = 0;
  while (GW.done.length) {
    const m = GW.done.shift(); if (m.gid !== w.gid || w.chunks.has(ck(m.cx, m.cz))) continue;
    if (Math.max(Math.abs(m.cx - pcx), Math.abs(m.cz - pcz)) > R + 1) continue;
    w.generate(m.cx, m.cz, { d: m.d, chests: m.chests }); n++;
  }
  return n;
}
