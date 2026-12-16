// ----- PC smooth lighting: flood-filled sky light and block light (Settings > Smooth lighting) -----
// Each chunk build floods light through a box round the chunk (15 blocks of margin, so every light that can reach
// it is inside). Sky light pours straight down from open sky (leaves and water dim it), then spreads sideways and
// down one level per block, so it fades into cave mouths and under trees. Torches, lava, lamps, crystals and glowing
// ore flood the same way, block by block, stopped by solid blocks and tinted by stained glass. The mesher blends the
// four cells round each corner (smooth light) with corner shadow (AO); Off gives flat Minecraft-style faces.
// The levels for the chunk itself are kept (c.lt) so a placed or broken block relights only the chunks it can reach.
const LM = 15, LR = CS + LM * 2, LRR = LR * LR, LN = LRR * WH;
const LT = (() => { // per block id: att 255 = blocks light, else extra loss; emit level; hue; glass tint
  const n = BLOCKS.length, att = new Uint8Array(n), emit = new Uint8Array(n), hue = new Uint8Array(n), tint = new Uint8Array(n), skyAtt = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const b = BLOCKS[i]; if (!b) continue;
    att[i] = isOpq(i) ? 255 : i === B.micro ? 1 : b.leafy ? 1 : 0; skyAtt[i] = isOpq(i) ? 255 : b.leafy ? 2 : b.liquid ? 1 : 0;
    emit[i] = Math.min(15, b.light || 0); hue[i] = b.lightHue || 0; tint[i] = b.glassTint || 0; }
  return { att, emit, hue, tint, skyAtt };
})();
const LSCR = { id: new Uint8Array(LN), sk: new Uint8Array(LN), bl: new Uint8Array(LN), hu: new Uint8Array(LN), q: new Int32Array(LN * 2) }, LQ = LN * 2;
// brightness for each level: sky falls off faster (caves go properly dark), block light keeps the old torch reach
const SKYB = Array.from({ length: 16 }, (_, l) => Math.pow(l / 15, 1.6)), BLB = Array.from({ length: 16 }, (_, l) => Math.min(.99, Math.pow(l / 14, .9)));
function lightVolume(w, c, lc, LW) {
  const { id, sk, bl, hu, q } = LSCR, { att, emit, hue, tint, skyAtt } = LT, x0 = c.cx * CS - LM, z0 = c.cz * CS - LM;
  // copy the block ids (unloaded ground counts as solid stone)
  for (let z = 0; z < LR; z++) for (let x = 0; x < LR; x++) { const wx = x0 + x, wz = z0 + z, ch = w.chunks.get(ck(Math.floor(wx / CS), Math.floor(wz / CS)));
    const o = x + z * LR; if (!ch) { for (let y = 0; y < WH; y++) id[o + y * LRR] = B.stone; continue; }
    const d = ch.d, lo = (wx - ch.cx * CS) + (wz - ch.cz * CS) * CS; for (let y = 0; y < WH; y++) id[o + y * LRR] = d[lo + y * CS * CS]; }
  sk.fill(0); bl.fill(0); hu.fill(0);
  // sky: straight down each column (a roof world has none)
  if (!w.layer) for (let o = 0; o < LRR; o++) { let l = 15, wd = 0; for (let y = WH - 1; y >= 0; y--) { const i = o + y * LRR, a = skyAtt[id[i]]; if (a === 255) break;
    if (a === 1) { if (++wd & 1) l--; } else if (a) l -= a; if (l <= 0) break; sk[i] = l; } }
  // then sideways: seed every lit cell with a darker open neighbour
  let h = 0, t = 0;
  for (let y = 0; y < WH; y++) for (let z = 0; z < LR; z++) for (let x = 0; x < LR; x++) { const i = x + z * LR + y * LRR, l = sk[i]; if (l < 2) continue;
    if ((x > 0 && sk[i - 1] < l - 1 && att[id[i - 1]] !== 255) || (x < LR - 1 && sk[i + 1] < l - 1 && att[id[i + 1]] !== 255) || (z > 0 && sk[i - LR] < l - 1 && att[id[i - LR]] !== 255) ||
      (z < LR - 1 && sk[i + LR] < l - 1 && att[id[i + LR]] !== 255) || (y > 0 && sk[i - LRR] < l - 1 && att[id[i - LRR]] !== 255)) q[t++ % LQ] = i; }
  const spread = (L, tinted) => { while (h < t) { const i = q[h++ % LQ], l = L[i]; if (l < 2) continue; const x = i % LR, z = (i / LR | 0) % LR, y = i / LRR | 0;
    for (let k = 0; k < 6; k++) { let j;
      if (k === 0) { if (x === 0) continue; j = i - 1; } else if (k === 1) { if (x === LR - 1) continue; j = i + 1; } else if (k === 2) { if (z === 0) continue; j = i - LR; }
      else if (k === 3) { if (z === LR - 1) continue; j = i + LR; } else if (k === 4) { if (y === 0) continue; j = i - LRR; } else { if (y === WH - 1) continue; j = i + LRR; }
      const a = att[id[j]]; if (a === 255) continue; const nl = l - 1 - a; if (nl <= L[j]) continue; L[j] = nl;
      if (tinted) hu[j] = tint[id[j]] || hu[i];
      if (nl > 1) q[t++ % LQ] = j; } } };
  spread(sk, false);
  // block light: every glowing block in the box (all lava cells, not one in nine), plus glowing ore open to the air
  h = t = 0;
  for (let i = 0; i < LN; i++) { const e = emit[id[i]]; if (e > bl[i]) { bl[i] = e; hu[i] = hue[id[i]]; q[t++ % LQ] = i; } }
  for (const e of w.lights.values()) { if (!BLOCKS[w.get(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z))].oreLight) continue;
    const x = Math.floor(e.x) - x0, y = Math.floor(e.y), z = Math.floor(e.z) - z0; if (x < 0 || z < 0 || x >= LR || z >= LR || y < 0 || y >= WH) continue;
    const i = x + z * LR + y * LRR, l = Math.min(15, Math.round(e.s)); if (l > bl[i]) { bl[i] = l; hu[i] = e.h || 0; q[t++ % LQ] = i; } }
  spread(bl, true);
  // keep the chunk's own levels for relighting after edits
  const lt = c.lt || (c.lt = new Uint8Array(CS * CS * WH));
  for (let y = 0; y < WH; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) { const i = x + LM + (z + LM) * LR + y * LRR; lt[cidx(x, y, z)] = sk[i] << 4 | bl[i]; }
  // fill the mesher's light cache for the chunk and a one-block rim: [sky, block + hue slot] per cell
  for (let y = -1; y <= WH; y++) for (let z = -1; z <= CS; z++) for (let x = -1; x <= CS; x++) { const o = ((x + 1) + (z + 1) * LW + (y + 1) * LW * LW) * 2;
    if (y < 0) { lc[o] = 0; lc[o + 1] = 0; continue; } if (y >= WH) { lc[o] = w.layer ? 0 : 1; lc[o + 1] = 0; continue; }
    const i = x + LM + (z + LM) * LR + y * LRR; lc[o] = SKYB[sk[i]]; lc[o + 1] = BLB[bl[i]] + hu[i]; }
}
// a placed or broken block: relight the neighbouring chunks its light change can reach
function lightEdit(w, x, y, z, old, id) {
  if (LT.att[old] === LT.att[id] && !LT.emit[old] && !LT.emit[id]) return;
  let m = 0; for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + dx, Y = y + dy, Z = z + dz, c = w.chunkAt(X, Z); if (!c || !c.lt || Y < 0 || Y >= WH) continue;
    const v = c.lt[cidx(X - c.cx * CS, Y, Z - c.cz * CS)]; m = Math.max(m, v >> 4 === 15 ? 0 : v >> 4, v & 15); }
  m = Math.max(m, LT.emit[old]); if (m < 2) return;
  const cx = Math.floor(x / CS), cz = Math.floor(z / CS);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const n = w.chunks.get(ck(cx + a, cz + b)); if (!n) continue;
    const dx = Math.max(n.cx * CS - x, 0, x - (n.cx * CS + CS - 1)), dz = Math.max(n.cz * CS - z, 0, z - (n.cz * CS + CS - 1)); if (dx + dz < m) n.dirty = true; }
}
{ // both editions; phones get lighter budgets and defaults
  LIGHT_HOOK = { vol: lightVolume, edit: lightEdit };
  BETA_SET.push(['smoothL', 'Smooth lighting', '<select><option value="1">On</option><option value="0">Off</option></select>']);
  const bsu = betaSettingsUI; betaSettingsUI = function (...a) { if (settings.smoothL == null) settings.smoothL = 1; const r = bsu(...a);
    for (const pre of ['t', 's']) { const el = $(pre + 'smoothL'); if (el && !el._lh) { el._lh = 1; el.addEventListener('change', () => { if (game.w) for (const c of game.w.chunks.values()) c.dirty = true; }); } }
    return r; };
}
