// ---------- live mini map ----------
// Top-down map of the loaded world around the player. Each chunk's 16x16 column colours are cached and
// refreshed a few chunks at a time, the map image is rebuilt 4 times a second, and only the CSS rotation
// changes per frame, so it costs almost nothing on phones. Tap or click it to switch north-up and rotating.
// Fog of war: the map starts black and fills in as you explore. Each chunk keeps a 16-bit mask of its 4x4-block
// cells you have seen (saved with the world as w.fog, a few bytes per chunk). Areas far away that are no longer
// loaded are coloured from the world's own biome and height, so saves stay small.
const MAP = { proc: new Map(), R: 48, t: 0, rr: 0, tiles: new Map(), rot: localStorage.getItem('umvMapRot') === '1', cols: [], img: null, yaw: 1e9 };
function mapInit() {
  if (MAP.el) return;
  const el = document.createElement('div'); el.id = 'mmap'; el.innerHTML = '<div class="mm-in"><canvas width="96" height="96"></canvas><canvas class="mm-dots" width="96" height="96"></canvas></div><i class="mm-me"></i><b class="mm-n">N</b>';
  $('hud').appendChild(el); MAP.el = el; MAP.in = el.firstChild; MAP.cv = MAP.in.children[0]; MAP.dv = MAP.in.children[1]; MAP.me = el.querySelector('.mm-me'); MAP.n = el.querySelector('.mm-n');
  MAP.cx = MAP.cv.getContext('2d'); MAP.dx = MAP.dv.getContext('2d'); MAP.img = MAP.cx.createImageData(96, 96); MAP.u32 = new Uint32Array(MAP.img.data.buffer);
  const flip = e => { e.preventDefault(); e.stopPropagation(); MAP.rot = !MAP.rot; localStorage.setItem('umvMapRot', MAP.rot ? '1' : '0'); MAP.yaw = 1e9; toast(MAP.rot ? 'Map turns with you' : 'Map faces north'); };
  el.addEventListener('click', flip); el.addEventListener('touchstart', flip, { passive: false });
}
// average top-face colour of a block, read once from the texture atlas
function mapCol(id) {
  let c = MAP.cols[id]; if (c !== undefined) return c;
  if (!MAP.atl || MAP.atlW !== atlas.width) { MAP.atl = atlas.getContext('2d').getImageData(0, 0, atlas.width, atlas.height).data; MAP.atlW = atlas.width; }
  const t = BLOCKS[id].faces[2], x0 = (t % ATW) * TS, y0 = Math.floor(t / ATW) * TS; let r = 0, g = 0, b = 0, n = 0;
  for (let y = 0; y < TS; y += 2) for (let x = 0; x < TS; x += 2) { const o = ((y0 + y) * atlas.width + x0 + x) * 4; if (MAP.atl[o + 3] < 128) continue; r += MAP.atl[o]; g += MAP.atl[o + 1]; b += MAP.atl[o + 2]; n++; }
  n = n || 1; return MAP.cols[id] = [r / n, g / n, b / n];
}
function mapTile(c) {
  const out = new Uint32Array(CS * CS), w = game.w;
  for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
    const h = w.layer ? WH - 1 : c.hm[lx + lz * CS]; let y = h, id = 0;
    if (w.layer) { y = Math.min(WH - 2, Math.floor(P.pos.y) + 1); while (y > 0 && !BLOCKS[c.d[cidx(lx, y, lz)]].opaque) y--; }
    id = y >= 0 ? c.d[cidx(lx, y, lz)] : 0; let col = mapCol(id), wet = 0;
    for (let k = y + 1; k < WH && k < y + 12; k++) { const a = c.d[cidx(lx, k, lz)]; if (!a) break; if (BLOCKS[a].liquid) wet++; }
    const hw = lx > 0 ? c.hm[lx - 1 + lz * CS] : h, hn = lz > 0 ? c.hm[lx + (lz - 1) * CS] : h, sh = 1 + clamp((h - hw + h - hn) * .07, -.25, .25) + (h - SEA) * .004;
    let r = col[0] * sh, g = col[1] * sh, b = col[2] * sh;
    if (wet) { const d = Math.min(1, .45 + wet * .06); r = r * (1 - d) + 40 * d; g = g * (1 - d) + 110 * d; b = b * (1 - d) + 200 * d; }
    out[lx + lz * CS] = 0xff000000 | (clamp(b, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(r, 0, 255);
  }
  return out;
}
function mmDraw() {
  const w = game.w, R = MAP.R, px = Math.floor(P.pos.x), pz = Math.floor(P.pos.z), u = MAP.u32, fog = mapReveal(w, px, pz); u.fill(0xff000000);
  const c0x = Math.floor((px - R) / CS), c1x = Math.floor((px + R - 1) / CS), c0z = Math.floor((pz - R) / CS), c1z = Math.floor((pz + R - 1) / CS);
  let fresh = 3; const keep = new Set();
  for (let cz = c0z; cz <= c1z; cz++) for (let cx = c0x; cx <= c1x; cx++) {
    const c = w.chunks.get(ck(cx, cz)); if (!c) continue; const k = ck(cx, cz); keep.add(k);
    let tl = MAP.tiles.get(k);
    if (!tl || tl.c !== c || (tl.dirty !== c.dirty && fresh > 0) || (MAP.rr++ % 40 === 0 && fresh > 0)) { tl = { c, dirty: c.dirty, px: mapTile(c) }; MAP.tiles.set(k, tl); fresh--; }
    const ox = cx * CS - (px - R), oz = cz * CS - (pz - R), fm = fog.get(k) | 0; if (!fm) continue;
    for (let lz = 0; lz < CS; lz++) { const y = oz + lz; if (y < 0 || y >= 96) continue; for (let lx = 0; lx < CS; lx++) { const x = ox + lx; if (x >= 0 && x < 96 && fm >> ((lz >> 2) * 4 + (lx >> 2)) & 1) u[y * 96 + x] = tl.px[lx + lz * CS]; } }
  }
  if (MAP.tiles.size > 900) for (const k of MAP.tiles.keys()) { if (!keep.has(k)) MAP.tiles.delete(k); if (MAP.tiles.size < 700) break; }
  MAP.cx.putImageData(MAP.img, 0, 0);
  const d = MAP.dx; d.clearRect(0, 0, 96, 96);
  for (const m of mobs) { if (!m.pos || m.hp <= 0) continue; const x = m.pos.x - px + R, z = m.pos.z - pz + R; if (x < 1 || z < 1 || x > 95 || z > 95) continue;
    const def = MOBDEF[m.type] || {}; d.fillStyle = def.boss ? '#ff3fd0' : def.kind === 'hostile' ? '#ff5040' : '#f4f0e0'; const s = def.boss ? 4 : 2.4; d.fillRect(x - s / 2, z - s / 2, s, s); }
  mapMarksDraw(d, px - R, pz - R, 1, 96, 4);
}
// map markers: other systems pin blinking dots (e.g. Santa's gifts) on the mini map and the world map
// mapMarkAdd(id, x, z, colour = '#ffd400'), mapMarkRemove(id), mapMarkClear(idPrefix)
MAP.marks = new Map();
function mapMarkAdd(id, x, z, color) { MAP.marks.set(id, { x, z, color: color || '#ffd400', layer: game.w ? game.w.layer || 0 : 0 }); }
function mapMarkRemove(id) { MAP.marks.delete(id); }
function mapMarkClear(pre) { if (!pre) MAP.marks.clear(); else for (const k of [...MAP.marks.keys()]) if (String(k).startsWith(pre)) MAP.marks.delete(k); }
function mapMarksDraw(d, x0, z0, sc, n, s) {
  if (!MAP.marks.size || (performance.now() / 350 | 0) % 2) return; const L = game.w.layer || 0;
  for (const m of MAP.marks.values()) { if (m.layer !== L) continue; const x = (m.x - x0) / sc, z = (m.z - z0) / sc; if (x < 0 || z < 0 || x > n || z > n) continue;
    d.fillStyle = 'rgba(0,0,0,.6)'; d.fillRect(x - s / 2 - 1, z - s / 2 - 1, s + 2, s + 2); d.fillStyle = m.color; d.fillRect(x - s / 2, z - s / 2, s, s); }
}
function mapTick(dt) {
  if (!game.w || game.state !== 'play') return; mapInit();
  MAP.t -= dt; if (MAP.t <= 0) { MAP.t = .25; mmDraw(); }
  MAP.pt = (MAP.pt || 0) - dt; if (MAP.pt <= 0) { MAP.pt = .5; // keep the map (and coordinates) just under the date/time info, whatever its height
    const h = $('hud'), r = $('info').getBoundingClientRect(), f = $('fpsM'), fr = f ? f.getBoundingClientRect() : null;
    const top = Math.round(Math.max(r.height ? r.bottom : r.top, fr && fr.height ? fr.bottom : 0) - h.getBoundingClientRect().top + 8);
    if (top !== MAP.top) { MAP.top = top; h.style.setProperty('--mmTop', top + 'px'); } }
  const y = P.yaw; if (Math.abs(y - MAP.yaw) < .003) return; MAP.yaw = y;
  const deg = y * 57.2958;
  if (MAP.rot) { MAP.in.style.transform = `rotate(${deg}deg)`; MAP.me.style.transform = 'translate(-50%,-50%)'; MAP.n.style.transform = `rotate(${deg}deg) translateY(var(--mmr)) rotate(${-deg}deg)`; }
  else { MAP.in.style.transform = ''; MAP.me.style.transform = `translate(-50%,-50%) rotate(${-deg}deg)`; MAP.n.style.transform = 'translateY(var(--mmr))'; }
}
// mark the 4x4 cells within sight as explored
function mapReveal(w, px, pz) {
  const fog = w.layer ? (w.fog || (w.fog = new Map())) : (w.fog = game.surfFog || (game.surfFog = w.fog || new Map())), r = 30, r2 = r * r;
  for (let gz = (pz - r) >> 2; gz <= (pz + r) >> 2; gz++) for (let gx = (px - r) >> 2; gx <= (px + r) >> 2; gx++) {
    const dx = gx * 4 + 2 - px, dz = gz * 4 + 2 - pz; if (dx * dx + dz * dz > r2) continue;
    const k = ck(gx >> 2, gz >> 2), b = 1 << ((gz & 3) * 4 + (gx & 3)), m = fog.get(k) | 0; if (!(m & b)) fog.set(k, m | b);
  }
  return fog;
}
// colour of an unloaded explored area, from the world's own biome and height (16 samples per chunk, cached)
const BIO_TOP = { desert: 'sand', beach: 'sand', tundra: 'snow', mountain: 'stone', volcanic: 'basalt' };
function mapProc(w, cx, cz) {
  const k = ck(cx, cz); let t = MAP.proc.get(k); if (t) return t; t = new Uint32Array(16);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const c = w.column(cx * CS + i * 4 + 2, cz * CS + j * 4 + 2), key = BIO_TOP[c.bio] || (c.bio && B[c.bio + '_grass'] !== undefined ? c.bio + '_grass' : 'grass');
    let col = mapCol(B[key] !== undefined ? B[key] : B.grass), sh = 1 + (c.h - SEA) * .006, r = col[0] * sh, g = col[1] * sh, b = col[2] * sh;
    if (c.h < SEA) { r = 40; g = 100; b = 190; } if (c.bio === 'forest' || c.bio === 'taiga' || c.bio === 'jungle' || c.bio === 'swamp') { r *= .78; g *= .85; b *= .78; }
    t[i + j * 4] = 0xff000000 | (clamp(b, 0, 255) << 16) | (clamp(g, 0, 255) << 8) | clamp(r, 0, 255);
  }
  if (MAP.proc.size > 6000) MAP.proc.clear(); MAP.proc.set(k, t); return t;
}
// ---------- full map (pause menu) ----------
// 128 x 128 pixels at 1, 2, 4 or 8 blocks per pixel (128 to 1024 blocks across), centred on you. Drag to pan,
// wheel or the buttons to zoom. Same fog of war as the mini map.
const BIG = { z: 2, cx: 0, cz: 0 };
function bigMapOpen() {
  mapInit(); const w = game.w; mapReveal(w, Math.floor(P.pos.x), Math.floor(P.pos.z));
  BIG.cx = Math.floor(P.pos.x); BIG.cz = Math.floor(P.pos.z); $('pause').classList.add('hide'); $('bigmap').classList.remove('hide'); bigMapDraw();
}
function bigMapDraw() {
  const w = game.w, cv = $('bmCv'), x = cv.getContext('2d'), img = BIG.img || (BIG.img = x.createImageData(128, 128)), u = new Uint32Array(img.data.buffer), z = BIG.z, fog = w.fog || new Map();
  for (let j = 0; j < 128; j++) { const wz = BIG.cz + (j - 64) * z; let lk = null, fm = 0, tl = null, pr = null, ccx = 0, ccz = Math.floor(wz / CS);
    for (let i = 0; i < 128; i++) {
      const wx = BIG.cx + (i - 64) * z, cx = Math.floor(wx / CS);
      if (cx !== ccx || lk === null) { ccx = cx; lk = ck(cx, ccz); fm = fog.get(lk) | 0; const c = fm && w.chunks.get(lk); tl = null; pr = null;
        if (c) { let t = MAP.tiles.get(lk); if (!t || t.c !== c) { t = { c, dirty: c.dirty, px: mapTile(c) }; MAP.tiles.set(lk, t); } tl = t.px; } else if (fm) pr = mapProc(w, cx, ccz); }
      const lx = wx - cx * CS, lz = wz - ccz * CS;
      u[j * 128 + i] = !(fm >> ((lz >> 2) * 4 + (lx >> 2)) & 1) ? 0xff000000 : tl ? tl[lx + lz * CS] : pr[(lx >> 2) + (lz >> 2) * 4];
    } }
  x.putImageData(img, 0, 0); mapMarksDraw(x, BIG.cx - 64 * z, BIG.cz - 64 * z, z, 128, 3);
  clearTimeout(BIG.blink); const blink = () => { if ($('bigmap').classList.contains('hide') || !MAP.marks.size) return; x.putImageData(img, 0, 0); mapMarksDraw(x, BIG.cx - 64 * z, BIG.cz - 64 * z, z, 128, 3); BIG.blink = setTimeout(blink, 350); };
  if (MAP.marks.size) BIG.blink = setTimeout(blink, 350);
  const me = $('bmMe'), mx = (P.pos.x - BIG.cx) / z + 64, mz = (P.pos.z - BIG.cz) / z + 64;
  me.style.display = mx < 0 || mz < 0 || mx > 128 || mz > 128 ? 'none' : ''; me.style.left = mx / 1.28 + '%'; me.style.top = mz / 1.28 + '%'; me.style.transform = `translate(-50%,-50%) rotate(${-P.yaw * 57.2958}deg)`;
  $('bmInfo').textContent = (128 * z) + ' blocks across · 1 pixel = ' + z + ' block' + (z > 1 ? 's' : '') + ' · centre ' + BIG.cx + ', ' + BIG.cz;
}
function bigMapZoom(d) { const l = [1, 2, 4, 8], i = clamp(l.indexOf(BIG.z) + d, 0, 3); if (l[i] !== BIG.z) { BIG.z = l[i]; bigMapDraw(); } }
function setupBigMap() {
  const cv = $('bmCv'); let drag = null;
  const down = (X, Y) => drag = { X, Y, cx: BIG.cx, cz: BIG.cz }, move = (X, Y) => { if (!drag) return; const s = 128 / cv.clientWidth * BIG.z; BIG.cx = Math.round(drag.cx - (X - drag.X) * s); BIG.cz = Math.round(drag.cz - (Y - drag.Y) * s); bigMapDraw(); };
  cv.addEventListener('mousedown', e => down(e.clientX, e.clientY)); addEventListener('mousemove', e => move(e.clientX, e.clientY)); addEventListener('mouseup', () => drag = null);
  cv.addEventListener('touchstart', e => { e.preventDefault(); const t = e.touches[0]; down(t.clientX, t.clientY); }, { passive: false });
  cv.addEventListener('touchmove', e => { e.preventDefault(); const t = e.touches[0]; move(t.clientX, t.clientY); }, { passive: false }); cv.addEventListener('touchend', () => drag = null);
  cv.addEventListener('wheel', e => { e.preventDefault(); bigMapZoom(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  $('bmIn').onclick = () => bigMapZoom(-1); $('bmOut').onclick = () => bigMapZoom(1);
  $('bmCtr').onclick = () => { BIG.cx = Math.floor(P.pos.x); BIG.cz = Math.floor(P.pos.z); bigMapDraw(); };
  $('bmClose').onclick = () => { $('bigmap').classList.add('hide'); $('pause').classList.remove('hide'); };
}
