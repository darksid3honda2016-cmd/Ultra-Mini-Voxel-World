// ===== Texture packs (PC copy only) =====
// A pack is a folder: manifest.json, materials/materials.json, and its images under terrain/, vegetation/, objects/, creatures/, effects/
// and thumbnails/. Materials are named by ID (terrain.grass.top, terrain.ore.gold, vegetation.leaves). Each can carry up to seven maps:
// albedo, normal, roughness, metallic, ao, height and emissive. A missing map falls back to a default, a missing material falls back to the
// pack it inherits from and in the end to Ultra Mini Default, the game's own drawn tiles. Switching packs only swaps textures on the GPU:
// worlds and saves are never touched. This is the three.js adapter; the pack format itself is engine-neutral.
const TPPC = EDITION === 'pc', TP = { on: true, phone: !TPPC, base: TPPC ? 'textures/' : 'pc/textures/', packs: [], active: 'builtin:ultra-mini-default', res: TPPC ? 128 : 64, pbr: true, ultra: false, busy: false, msg: '', cur: null, glow0: null, avg0: null };
// Visual standard (docs/visual-standard.md): one block is 1 m, so a 128 px tile is about 8 mm per texel (the 10 mm tier), 256 px about 4 mm (5 mm tier).
// PC starts on Ultra Mini HD at 128 px with every material map (256 and 512 px to choose), phones on 64 px albedo (128 px to choose).
const TP_STD = 2, TP_HD = 'builtin:ultra-mini-hd';
const TP_RES = TPPC ? [16, 32, 64, 128, 256, 512] : [32, 64, 128], TP_MAPS = ['albedo', 'normal', 'roughness', 'metallic', 'ao', 'height', 'emissive'];
const TP_TERR = new Set('stone bedrock cobble dirt grass_side grass_top sand gravel clay sandstone snow_side snow water moss_stone lichen_stone cracked_stone mud basalt ash magma lava obsidian deepstone farmland farmland_wet packed_snow'.split(' '));
const TP_VEG = /^(leaves|pine_leaves|jungle_leaves|autumn_|snow_leaves|xmas_|dense_leaves|pine_foliage|snowy_foliage|log_|pine_side|cosmic_|tallgrass|flower_|berry_bush|bush_empty|deadbush|seagrass|cactus_|fern|reeds|vine|roots|mushroom|wheat|grass_tuft|grass_fringe|moss_block)/;
const TP_REALMAN = { format: 'UMV-TEXTURE-PACK', formatVersion: 1, id: 'ultra-mini-realistic', name: 'Realistic', author: 'G3N3S1D3GAMING INC.', version: '1.0.0', resolution: 256, inherits: 'ultra-mini-hd',
  description: 'Normal, roughness and depth maps made from the game\'s own art, soft sun shadows, shiny water and metal, glossy stone in the rain, and photo-style colour. PC only.' };
const TP_DEFMAN = { format: 'UMV-TEXTURE-PACK', formatVersion: 1, id: 'ultra-mini-default', name: 'Ultra Mini Default', author: 'G3N3S1D3GAMING INC.', version: '1.0.0', resolution: 32, description: 'The game\'s own drawn pixel art.' };
// material ID for an atlas tile: ores are terrain.ore.*, crystals objects.crystal.*, the rest by kind
function tpId(n) {
  if (n === 'air' || n === 'micro') return null;
  if (/_ore$/.test(n)) return 'terrain.ore.' + n.slice(0, -4).replace(/_/g, '.');
  if (/^crys_/.test(n)) return 'objects.crystal.' + n.slice(5).replace(/_/g, '.');
  if (/^lamp_/.test(n)) return 'objects.lamp.' + n.slice(5).replace(/_/g, '.');
  const c = TP_TERR.has(n) ? 'terrain' : TP_VEG.test(n) ? 'vegetation' : /^(fire|wildfire|embers|crack\d)$/.test(n) ? 'effects' : 'objects';
  return c + '.' + n.replace(/_/g, '.');
}
let TP_CAT = null;
const tpResName = r => ' · ' + (Math.round(10000 / r) / 10) + ' mm texels' + (r === 512 ? ' (ultra, needs a strong graphics card)' : r === 256 ? ' (HD)' : r === 128 ? (TPPC ? ' (standard)' : ' (HD)') : r === 64 && !TPPC ? ' (standard)' : r <= 32 ? ' (classic pixel art)' : '');
function tpTile(id) { if (!TP_CAT) { TP_CAT = {}; for (const n in TILES) { const i = tpId(n); if (i) TP_CAT[i] = TILES[n]; } } return id in TP_CAT ? TP_CAT[id] : (id in TILES && tpId(id) ? TILES[id] : undefined); }
const tpSafe = p => typeof p === 'string' && p.length < 200 && !/(^|[\\/])\.\.([\\/]|$)|^[\\/]|:|\\/.test(p);
const tpKind = p => /\.(png|webp|jpe?g)$/i.test(p) ? 'img' : /\.ktx2$/i.test(p) ? 'ktx2' : 'bad';

// ---- checking a pack: clear reasons when it can't be used ----
function tpCheckManifest(m) {
  const E = [], W = [];
  if (!m || typeof m !== 'object') { E.push('manifest.json is missing or is not valid JSON'); return { E, W }; }
  if (m.format !== 'UMV-TEXTURE-PACK') E.push('manifest.json "format" must be "UMV-TEXTURE-PACK"');
  if (m.formatVersion !== 1) E.push('"formatVersion" must be 1, the version this game reads');
  if (typeof m.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{1,63}$/.test(m.id)) E.push('"id" must be 2 to 64 lower-case letters, digits, dots, dashes or underscores');
  if (!m.name || typeof m.name !== 'string') E.push('"name" is missing');
  const r = m.resolution; if (!(r >= 16 && r <= 2048 && (r & (r - 1)) === 0)) E.push('"resolution" must be a power of two from 16 to 2048');
  if (!m.version) W.push('"version" is missing');
  const gc = m.gameCompatibility; if (gc && Array.isArray(gc.engines) && !gc.engines.includes('threejs')) W.push('the pack does not list the three.js engine, so some materials may look different');
  if (m.materials !== undefined && !tpSafe(m.materials)) E.push('"materials" must be a path inside the pack');
  return { E, W };
}
function tpCheckMaterials(pk, mats) {
  const E = [], W = []; let n = 0;
  if (!mats || typeof mats !== 'object' || Array.isArray(mats)) { E.push('materials.json is missing or is not valid JSON'); return { E, W }; }
  for (const id in mats) {
    const e = mats[id]; if (++n > 2000) { E.push('more than 2000 materials'); break; }
    if (!e || typeof e !== 'object') { E.push(id + ': must be an object of maps'); continue; }
    if (tpTile(id) === undefined) W.push(id + ' is not a material in this version of the game');
    for (const k of TP_MAPS) { const p = e[k]; if (p === undefined) continue;
      if (!tpSafe(p)) { E.push(id + ': "' + k + '" must be a path inside the pack'); continue; }
      const t = tpKind(p); if (t === 'bad') E.push(id + ': ' + p + ' must be PNG, WebP or JPEG');
      else if (t === 'ktx2') W.push(id + ': KTX2 is not read by this version, the default is used');
      else if (pk.has && !pk.has(p)) E.push(id + ': ' + p + ' is not in the pack'); }
    for (const k of ['roughnessValue', 'metallicValue']) if (e[k] !== undefined && !(e[k] >= 0 && e[k] <= 1)) E.push(id + ': "' + k + '" must be between 0 and 1');
  }
  return { E, W };
}
async function tpMaterials(pk) {
  if (pk.mats) return pk;
  let mats = null; const path = pk.manifest.materials || 'materials/materials.json';
  try { const j = JSON.parse(await (await pk.read(path)).text()); mats = j && j.materials && typeof j.materials === 'object' ? j.materials : j; } catch (e) { mats = null; }
  const r = tpCheckMaterials(pk, mats); pk.errors = pk.errors.concat(r.E); pk.warnings = pk.warnings.concat(r.W); pk.ok = !pk.errors.length; pk.mats = pk.ok ? mats : {};
  return pk;
}

// ---- where packs come from: built in, the Windows app's texturepacks folder, and folders imported into this browser ----
function tpWrap(key, src, manifest, read, has, extra) {
  const r = tpCheckManifest(manifest); return Object.assign({ key, src, manifest: manifest || {}, read, has, errors: r.E, warnings: r.W, ok: !r.E.length }, extra || {});
}
const TPDB = { db: null };
function tpDb() {
  if (TPDB.db) return Promise.resolve(TPDB.db);
  return new Promise((res, rej) => { const q = indexedDB.open('umv_texpacks', 1); q.onupgradeneeded = () => q.result.createObjectStore('packs', { keyPath: 'id' }); q.onsuccess = () => res(TPDB.db = q.result); q.onerror = () => rej(q.error); });
}
async function tpDbOp(mode, fn) { const db = await tpDb(); return new Promise((res, rej) => { const t = db.transaction('packs', mode), s = t.objectStore('packs'), q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); }
async function tpDiscover() {
  const list = [tpWrap('builtin:ultra-mini-default', 'built-in', TP_DEFMAN, null, null, { procedural: true, mats: {} })], br = window.umvPacks;
  if (!TP.phone) list.push(tpWrap('builtin:realistic', 'built-in', TP_REALMAN, async () => { throw new Error('built in'); }, () => false, { real: true, mats: {} }));
  try {
    if (br && !TP.phone) for (const e of await br.list()) { let m = null; try { m = JSON.parse(e.manifest); } catch (x) { }
      if (m && m.procedural) continue; const files = new Set(e.files || []);
      list.push(tpWrap(e.key, e.src, m, async p => new Blob([await br.read(e.key, p)]), p => files.has(p), { dirName: e.name })); }
    else if (location.protocol !== 'file:') { const j = await (await fetch(TP.base + 'packs.json')).json();
      for (const d of (j.packs || []).slice(0, 50)) { if (!/^[a-z0-9._-]+$/.test(d)) continue; const base = TP.base + 'packs/' + d + '/';
        let m = null; try { m = await (await fetch(base + 'manifest.json')).json(); } catch (x) { } if (m && m.procedural) continue;
        list.push(tpWrap('builtin:' + d, 'built-in', m, p => fetch(base + p).then(r => { if (!r.ok) throw new Error(p + ' could not be read'); return r.blob(); }), null)); } }
  } catch (e) { }
  if (!TP.phone) try { for (const r of await tpDbOp('readonly', s => s.getAll())) list.push(tpWrap('imported:' + r.id, 'imported', r.manifest, async p => { if (!r.files[p]) throw new Error(p + ' is not in the pack'); return r.files[p]; }, p => p in r.files, { size: r.size })); } catch (e) { }
  const seen = new Set(); for (const p of list) { const id = p.manifest.id; if (id && seen.has(id)) p.warnings.push('another installed pack has the same id, so inheritance uses the first one'); seen.add(id); }
  TP.packs = list;
}
async function tpImport(files) {
  const all = Array.from(files || []); if (!all.length) return;
  const rel = f => (f.webkitRelativePath || f.name).replace(/\\/g, '/');
  const man = all.filter(f => /(^|\/)manifest\.json$/.test(rel(f))).sort((a, b) => rel(a).split('/').length - rel(b).split('/').length)[0];
  if (!man) { TP.msg = 'That folder has no manifest.json, so it is not a texture pack.'; return tpUI(); }
  const root = rel(man).slice(0, -'manifest.json'.length), out = {}; let size = 0;
  for (const f of all) { const p = rel(f); if (!p.startsWith(root)) continue; const q = p.slice(root.length);
    if (!tpSafe(q) || !/\.(png|webp|jpe?g|json|txt|md|ktx2)$/i.test(q)) continue; size += f.size; out[q] = f; }
  if (size > 512e6) { TP.msg = 'That pack is larger than 512 MB, which is more than this browser can keep.'; return tpUI(); }
  let m = null; try { m = JSON.parse(await man.text()); } catch (e) { }
  const pk = tpWrap('check', 'imported', m, async p => out[p], p => p in out); if (pk.ok) await tpMaterials(pk);
  if (!pk.ok) { TP.msg = 'This pack can\'t be used: ' + pk.errors.slice(0, 4).join('; ') + (pk.errors.length > 4 ? '; and ' + (pk.errors.length - 4) + ' more' : ''); return tpUI(); }
  if (pk.manifest.procedural || TP.packs.some(p => p.src !== 'imported' && p.manifest.id === pk.manifest.id)) { TP.msg = 'A pack with the id "' + pk.manifest.id + '" is already built in.'; return tpUI(); }
  if (TP.packs.some(p => p.key === 'imported:' + pk.manifest.id) && !confirm('Replace the imported pack "' + pk.manifest.name + '"?')) return;
  const files2 = {}; for (const q in out) files2[q] = out[q].slice(0, out[q].size, out[q].type || ''); // copy the data out of the File handles
  await tpDbOp('readwrite', s => s.put({ id: pk.manifest.id, manifest: pk.manifest, files: files2, size }));
  TP.msg = pk.manifest.name + ' was imported' + (pk.warnings.length ? ', with ' + pk.warnings.length + ' note' + (pk.warnings.length > 1 ? 's' : '') : '') + '.';
  await tpDiscover(); tpUI();
}
async function tpRemove(key) {
  const pk = TP.packs.find(p => p.key === key); if (!pk || pk.src !== 'imported') return;
  if (!confirm('Remove "' + (pk.manifest.name || pk.manifest.id) + '" from this browser? Your worlds are not affected.')) return;
  await tpDbOp('readwrite', s => s.delete(pk.manifest.id));
  if (TP.active === key) await tpApply('builtin:ultra-mini-default');
  await tpDiscover(); TP.msg = 'Removed.'; tpUI();
}

// ---- the three.js adapter: one atlas per map at the chosen resolution, with tile-aware mipmaps ----
const tpLoadImg = blob => createImageBitmap(blob);
async function tpPool(jobs, n, step) { let i = 0, done = 0; const run = async () => { while (i < jobs.length) { const j = jobs[i++]; await j(); step(++done, jobs.length); } }; await Promise.all(Array.from({ length: n }, run)); }
function tpAutoNormal(src, w, h, s) { // RGBA top-down -> normal RGBA, height from brightness, wrapping inside the tile
  const out = new Uint8ClampedArray(w * h * 4), L = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) L[i] = (src[i * 4] * .2126 + src[i * 4 + 1] * .7152 + src[i * 4 + 2] * .0722) / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (L[y * w + (x + 1) % w] - L[y * w + (x + w - 1) % w]) * .5 * s, dy = (L[((y + 1) % h) * w + x] - L[((y + h - 1) % h) * w + x]) * .5 * s;
    const il = 1 / Math.hypot(dx, dy, 1), o = (y * w + x) * 4; out[o] = (-dx * il * .5 + .5) * 255; out[o + 1] = (dy * il * .5 + .5) * 255; out[o + 2] = (il * .5 + .5) * 255; out[o + 3] = 255; }
  return out;
}
function tpBox(src, n, r) { // wrapping box blur, run twice (rows then columns) so the result is close to a soft tent
  const a = new Float32Array(n * n), b = new Float32Array(n * n), d = 1 / (2 * r + 1);
  for (let y = 0; y < n; y++) { let s = 0; for (let k = -r; k <= r; k++) s += src[y * n + ((k + n) % n)]; for (let x = 0; x < n; x++) { a[y * n + x] = s * d; s += src[y * n + (x + r + 1) % n] - src[y * n + (x - r + n) % n]; } }
  for (let x = 0; x < n; x++) { let s = 0; for (let k = -r; k <= r; k++) s += a[((k + n) % n) * n + x]; for (let y = 0; y < n; y++) { b[y * n + x] = s * d; s += a[((y + r + 1) % n) * n + x] - a[((y - r + n) % n) * n + x]; } }
  return b;
}
// [roughness, extra roughness in the dark parts, metal, bump strength] by kind of block
function tpClass(n) {
  return /^(metal_block|gold_block|silver_block|bell|gate|torch_iron|lantern|anvil|iron_block|copper_block)$/.test(n) ? [.16, .22, .95, 1] : /glass|^ice|packed_ice|^crys_|crystal|^lamp_/.test(n) ? [.05, .05, 0, .4]
    : n === 'obsidian' ? [.12, .15, 0, 1.2] : /_ore$/.test(n) ? [.72, .2, 0, 2.6] : /snow/.test(n) ? [.6, .15, 0, .9] : /^(mud|clay|farmland_wet)$/.test(n) ? [.5, .2, 0, 1.2]
    : /plank|^log_|pine_side|bookshelf|crate|chest|barrel|bench|door|^bed/.test(n) ? [.62, .25, 0, 2] : /stone|cobble|brick|basalt|bedrock|concrete|ash/.test(n) ? [.72, .22, 0, 2.6]
    : /^(sand|red_sand|dirt|coarse_dirt|gravel|grass_side|grass_top|farmland)$/.test(n) ? [.9, .08, 0, 1.6] : [.8, .15, 0, 1.6];
}
function tpReal(A, S, X, Y, res, n, N, P) { // height from brightness, rounded over about one art pixel, then normal, AO, roughness and metal from it
  const L = new Float32Array(res * res); let mn = 1, mx = 0;
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) { const o = ((Y + y) * S + X + x) * 4, l = (A[o] * .2126 + A[o + 1] * .7152 + A[o + 2] * .0722) / 255; L[y * res + x] = l; if (A[o + 3] > 128) { if (l < mn) mn = l; if (l > mx) mx = l; } }
  const H = tpBox(L, res, Math.max(1, Math.round(res / TS * .6))), Hb = tpBox(H, res, Math.max(2, res >> 3)), rg = mx - mn > .02 ? 1 / (mx - mn) : 0;
  const [r0, rv, m0, st] = tpClass(n), oreM = /_ore$/.test(n) && /gold|silver|iron|copper|tin|voidsteel/.test(n), k = .5 * res / TS * st * rg;
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) { const i = y * res + x, o = ((Y + y) * S + X + x) * 4, h = Math.min(1, Math.max(0, (H[i] - mn) * rg));
    const dx = (H[y * res + (x + 1) % res] - H[y * res + (x + res - 1) % res]) * k, dy = (H[((y + 1) % res) * res + x] - H[((y + res - 1) % res) * res + x]) * k, il = 1 / Math.hypot(dx, dy, 1);
    N[o] = (-dx * il * .5 + .5) * 255; N[o + 1] = (dy * il * .5 + .5) * 255; N[o + 2] = (il * .5 + .5) * 255; N[o + 3] = 255;
    const cav = Math.min(1, Math.max(0, (Hb[i] - H[i]) * rg * 3)), fl = /_ore$/.test(n) ? Math.min(1, Math.max(0, (h - .62) / .25)) : 0;
    P[o] = (r0 + rv * (1 - h)) * (1 - fl * .6) * 255; P[o + 1] = (oreM ? fl * .85 : m0) * 255; P[o + 2] = (1 - .55 * cav) * 255; P[o + 3] = h * 255; }
}
// micro-voxel HD fill: a 32 px art tile becomes res px of small raised cubes, the look of the HD pack, so every surface keeps the same texel density
const TP_FLAT = /^(water|lava|fire|wildfire|embers|crack\d|ice|packed_ice|air|micro|cobweb|candle_flame)$|glass/;
function tpMicro(src, n, res, name, seed) { // src: n*n RGBA; returns { A: res*res RGBA, H: res*res heights 0..1 }
  const k = res / n, A = new Uint8ClampedArray(res * res * 4), H = new Float32Array(res * res), lum = new Float32Array(n * n), lv = new Float32Array(n * n);
  let mn = 1, mx = 0;
  for (let i = 0; i < n * n; i++) { const l = (src[i * 4] * .2126 + src[i * 4 + 1] * .7152 + src[i * 4 + 2] * .0722) / 255; lum[i] = l; if (src[i * 4 + 3] > 128) { if (l < mn) mn = l; if (l > mx) mx = l; } }
  const rg = mx - mn > .03 ? 1 / (mx - mn) : 0;
  const at = (x, y) => ((y + n) % n) * n + (x + n) % n, cd = (a, b) => Math.abs(src[a * 4] - src[b * 4]) + Math.abs(src[a * 4 + 1] - src[b * 4 + 1]) + Math.abs(src[a * 4 + 2] - src[b * 4 + 2]);
  const ds = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) ds.push(cd(at(x, y), at(x + 1, y)), cd(at(x, y), at(x, y + 1)));
  ds.sort((a, b) => a - b); const thr = Math.max(28, ds[Math.floor(ds.length * .74)]); // only the bigger colour steps of this tile become cube edges
  // height: pixels inside wide patches of one colour stand up as cubes, thin lines (mortar, cracks, gaps) sit low; brightness adds a little
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = at(x, y); if (src[p * 4 + 3] < 128) { lv[p] = -.6; continue; } let s = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (cd(p, at(x + i, y + j)) <= thr && src[at(x + i, y + j) * 4 + 3] >= 128) s++;
    lv[p] = Math.round(Math.min(1, Math.max(0, (s - 6) / 16 * .7 + (rg ? (lum[p] - mn) * rg : .5) * .3)) * 4) / 4; }
  const diff = (a, b) => (src[a * 4 + 3] < 128) !== (src[b * 4 + 3] < 128) || cd(a, b) > thr;
  const wood = /plank|^log_|pine_side|bark|bookshelf|crate|chest|barrel|bench|door|^bed|palisade|rack|gate|shingles/.test(name), metal = /metal|gold_block|silver_block|iron|copper_block|bell|lantern|anvil/.test(name);
  const rel = Math.min(1, Math.max(.3, (mx - mn) / .3)), amp = metal ? .02 : wood ? .045 : .04, ew = Math.max(1, Math.round(k * .14)), crease = k >= 4 && rel > .5; // soft, low-contrast art (clay, snow) gets gentler relief
  const sd = (seed * 2654435761) >>> 0, hash = (x, y) => { let v = (x * 374761393 + y * 668265263 + sd) | 0; v = Math.imul(v ^ (v >>> 13), 1274126177); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };
  const rowN = new Float32Array(res); for (let y = 0; y < res; y++) rowN[y] = hash(7, y * 3 + 1) - .5;
  for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
    const p = at(px, py), hp = lv[p], al = src[p * 4 + 3], pv = (hash(px + 101, py + 57) - .5) * .05;
    const L = at(px - 1, py), T = at(px, py - 1), R = at(px + 1, py), D = at(px, py + 1);
    const eL = diff(p, L), eT = diff(p, T), eR = diff(p, R), eD = diff(p, D);
    // a taller cube to the top or left shows its shaded side face across this one (view from the top left)
    const sT = eT && lv[T] > hp ? Math.round(Math.min(.5, (lv[T] - hp) * .55 * rel) * k) : 0, sL = eL && lv[L] > hp ? Math.round(Math.min(.5, (lv[L] - hp) * .55 * rel) * k) : 0;
    for (let ly = 0; ly < k; ly++) for (let lx = 0; lx < k; lx++) {
      const X = px * k + lx, Y = py * k + ly, o = (Y * res + X) * 4; let f = 1 + pv, hh = Math.max(0, hp), c = p, a = al;
      // side faces only cover solid art, so cut-out plants keep their outline
      if (al >= 128 && ly < sT && (lx >= sL || lv[T] >= lv[L])) { c = T; f = .62 - ly / k * .1; hh = Math.max(0, lv[T]) - ly / k; a = src[T * 4 + 3]; }
      else if (al >= 128 && lx < sL) { c = L; f = .8 - lx / k * .08; hh = Math.max(0, lv[L]) - lx / k; a = src[L * 4 + 3]; }
      else if (al >= 128) {
        f *= .9 + .2 * hp;
        if (eT && ly - sT < ew && lv[T] <= hp) { f *= 1 + .15 * rel; hh -= .05; } if (eL && lx - sL < ew && lv[L] <= hp) { f *= 1 + .1 * rel; hh -= .05; }
        if (eD && k - 1 - ly < ew) { f *= 1 - .2 * rel; hh -= .08; } if (eR && k - 1 - lx < ew) { f *= 1 - .16 * rel; hh -= .08; }
        if (crease && ((eD && ly === k - 1) || (eR && lx === k - 1))) f *= .82;
        f += (wood ? rowN[Y] * .7 + (hash(X, Y) - .5) * .3 : metal ? rowN[Y] * .8 + (hash(X, Y) - .5) * .2 : hash(X, Y) - .5) * amp * 2;
      }
      A[o] = src[c * 4] * f; A[o + 1] = src[c * 4 + 1] * f; A[o + 2] = src[c * 4 + 2] * f; A[o + 3] = a; H[Y * res + X] = Math.min(1, Math.max(0, hh * .8 + .1));
    }
  }
  return { A, H };
}
function tpHMaps(H, res, n, N, P, X, Y, S) { // normal, roughness, metal, AO and height from a micro fill's own height map
  const Hs = tpBox(H, res, Math.max(1, Math.round(res / TS * .25))), Hb = tpBox(Hs, res, Math.max(2, res >> 3)), [r0, rv, m0, st] = tpClass(n), k = .45 * res / TS * Math.min(st, 2);
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) { const i = y * res + x, o = ((Y + y) * S + X + x) * 4, h = Hs[i];
    const dx = (Hs[y * res + (x + 1) % res] - Hs[y * res + (x + res - 1) % res]) * k, dy = (Hs[((y + 1) % res) * res + x] - Hs[((y + res - 1) % res) * res + x]) * k, il = 1 / Math.hypot(dx, dy, 1);
    N[o] = (-dx * il * .5 + .5) * 255; N[o + 1] = (dy * il * .5 + .5) * 255; N[o + 2] = (il * .5 + .5) * 255; N[o + 3] = 255;
    const cav = Math.min(1, Math.max(0, (Hb[i] - Hs[i]) * 3)); P[o] = (r0 + rv * (1 - h)) * 255; P[o + 1] = m0 * 255; P[o + 2] = (1 - .55 * cav) * 255; P[o + 3] = h * 255; }
}
function tpSharp(A, S, [X, Y], res, f) { // unsharp mask inside one tile after a downscale: the soft blend between source pixels goes back to crisp texels
  const amt = Math.min(.9, .35 + .2 * Math.log2(f)), L = new Float32Array(res * res * 3);
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) { const o = ((Y + y) * S + X + x) * 4; for (let c = 0; c < 3; c++) L[(y * res + x) * 3 + c] = A[o + c]; }
  for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) { const o = ((Y + y) * S + X + x) * 4, u = (y + res - 1) % res, d = (y + 1) % res, l = (x + res - 1) % res, r = (x + 1) % res;
    for (let c = 0; c < 3; c++) { const v = L[(y * res + x) * 3 + c], b = (L[(u * res + x) * 3 + c] + L[(d * res + x) * 3 + c] + L[(y * res + l) * 3 + c] + L[(y * res + r) * 3 + c]) * .25; A[o + c] = v + (v - b) * amt; } }
}
function tpMips(top, S, alphaW) { // flip to the GL row order and build every mip level with 2x2 boxes, which never cross a tile edge
  const row = S * 4, L0 = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) L0.set(top.subarray((S - 1 - y) * row, (S - y) * row), y * row);
  const mips = [{ data: L0, width: S, height: S }]; let src = L0, w = S;
  while (w > 1) { const h = w >> 1, d = new Uint8Array(h * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const a = (2 * y * w + 2 * x) * 4, b = a + 4, c = a + w * 4, e = c + 4, o = (y * h + x) * 4;
      if (alphaW) { const wa = src[a + 3], wb = src[b + 3], wc = src[c + 3], we = src[e + 3], s = wa + wb + wc + we;
        if (s) for (let k = 0; k < 3; k++) d[o + k] = (src[a + k] * wa + src[b + k] * wb + src[c + k] * wc + src[e + k] * we) / s + .5; d[o + 3] = s / 4 + .5; }
      else for (let k = 0; k < 4; k++) d[o + k] = (src[a + k] + src[b + k] + src[c + k] + src[e + k] + 2) >> 2; }
    mips.push({ data: d, width: h, height: h }); src = d; w = h; }
  return mips;
}
function tpTexture(mips, useMips) {
  const t = new THREE.DataTexture(mips[0].data, mips[0].width, mips[0].height, THREE.RGBAFormat);
  t.magFilter = THREE.NearestFilter; t.generateMipmaps = false;
  if (useMips) { t.mipmaps = mips; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = TPPC ? 8 : 4; } // sharp at slanted angles; the shader snaps to texel centres so a linear driver filter can't blur else t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true; t.onUpdate = () => { t.mipmaps = []; t.image = { data: null, width: t.image.width, height: t.image.height }; }; // the GPU has it now
  return t;
}
async function tpBuild(merged, res, pbr, step, real) {
  const S = res * ATW, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const cv = mk(), x = cv.getContext('2d'), gcv = mk(), gx = gcv.getContext('2d');
  for (const [c, s] of [[x, atlas], [gx, glowCv]]) { c.imageSmoothingEnabled = res < TS; c.imageSmoothingQuality = 'high'; c.drawImage(s, 0, 0, S, S); }
  const imgs = new Map(), jobs = [], warn = [];
  for (const [t, e] of merged) for (const k of TP_MAPS) { const p = e.m[k]; if (typeof p === 'string' && tpKind(p) === 'img' && (pbr || k === 'albedo' || k === 'emissive'))
    jobs.push(async () => { try { const im = await tpLoadImg(await e.pk.read(p)); if (im.width > 2048 || im.height > 2048) { warn.push(p + ' is larger than 2048 px'); im.close && im.close(); } else imgs.set(t + ':' + k, im); } catch (err) { warn.push(p + ' could not be read'); } }); }
  await tpPool(jobs, 8, step);
  const sc = document.createElement('canvas'); sc.width = sc.height = res; const sx = sc.getContext('2d', { willReadFrequently: true });
  const slot = t => [(t % ATW) * res, Math.floor(t / ATW) * res];
  const names = []; for (const n in TILES) names[TILES[n]] = n;
  const MH = new Map(); // tiles a pack doesn't draw get the micro fill above the art's own size, so texel density matches the HD maps
  if (res > TS) { const AD = atlas.getContext('2d').getImageData(0, 0, TS * ATW, TS * ATW).data, tb = new Uint8Array(TS * TS * 4);
    for (let t = 0; t < ATW * ATW; t++) { const nm = names[t]; if (!nm || TP_FLAT.test(nm) || imgs.has(t + ':albedo')) continue;
      const X0 = (t % ATW) * TS, Y0 = Math.floor(t / ATW) * TS; let op = 0;
      for (let y = 0; y < TS; y++) tb.set(AD.subarray(((Y0 + y) * TS * ATW + X0) * 4, ((Y0 + y) * TS * ATW + X0 + TS) * 4), y * TS * 4);
      for (let i = 3; i < tb.length; i += 4) if (tb[i] >= 128) op++; if (!op) continue;
      const m = tpMicro(tb, TS, res, nm, t + 1), [X, Y] = slot(t); x.putImageData(new ImageData(m.A, res, res), X, Y); MH.set(t, m.H);
      if (t % 16 === 15) { step(t + 1, ATW * ATW); await new Promise(r => setTimeout(r, 0)); } } }
  const draw = (c, im, X, Y) => { c.imageSmoothingEnabled = im.width > res; c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, im.width, im.height, X, Y, res, res); };
  for (const [t] of merged) { const [X, Y] = slot(t), a = imgs.get(t + ':albedo'), em = imgs.get(t + ':emissive');
    if (a) { x.clearRect(X, Y, res, res); draw(x, a, X, Y); }
    if (em) { gx.fillStyle = '#000'; gx.fillRect(X, Y, res, res); draw(gx, em, X, Y); } }
  const A = x.getImageData(0, 0, S, S).data, G = gx.getImageData(0, 0, S, S).data; let N = null, P = null, hasH = false;
  for (const [t] of merged) { const im = imgs.get(t + ':albedo'); if (im && im.width > res) tpSharp(A, S, slot(t), res, im.width / res); }
  if (pbr) {
    N = new Uint8ClampedArray(S * S * 4); P = new Uint8ClampedArray(S * S * 4);
    const dx = document.createElement('canvas'); dx.width = dx.height = TS; const dctx = dx.getContext('2d', { willReadFrequently: true });
    const put = (buf, X, Y, src, w, chan) => { for (let y = 0; y < res; y++) for (let xx = 0; xx < res; xx++) { const si = ((Math.floor(y * w / res)) * w + Math.floor(xx * w / res)) * 4, o = ((Y + y) * S + X + xx) * 4;
      if (chan < 0) { buf[o] = src[si]; buf[o + 1] = src[si + 1]; buf[o + 2] = src[si + 2]; buf[o + 3] = 255; } else buf[o + chan] = src[si]; } };
    const grab = im => { sx.clearRect(0, 0, res, res); draw(sx, im, 0, 0); return sx.getImageData(0, 0, res, res).data; };
    for (let t = 0; t < ATW * ATW; t++) { const [X, Y] = slot(t), e = merged.get(t), m = e ? e.m : {}, n = names[t] || '';
      const def = /^(metal_block|gold_block|silver_block|bell|gate|torch_iron|lantern)$/.test(n) ? [.3, .9] : /glass|ice|^crys_|crystal/.test(n) ? [.08, 0] : [.85, 0];
      const r0 = Math.round((m.roughnessValue !== undefined ? m.roughnessValue : def[0]) * 255), m0 = Math.round((m.metallicValue !== undefined ? m.metallicValue : def[1]) * 255);
      for (let y = 0; y < res; y++) for (let xx = 0; xx < res; xx++) { const o = ((Y + y) * S + X + xx) * 4; P[o] = r0; P[o + 1] = m0; P[o + 2] = 255; P[o + 3] = 128; }
      const nm = imgs.get(t + ':normal');
      if (nm) put(N, X, Y, grab(nm), res, -1);
      else if (MH.has(t)) { tpHMaps(MH.get(t), res, n, N, P, X, Y, S); hasH = true; }
      else if (real) tpReal(A, S, X, Y, res, n, N, P);
      else if (imgs.get(t + ':albedo')) { const src = A.slice(0, 0), w = res, buf = new Uint8ClampedArray(res * res * 4);
        for (let y = 0; y < res; y++) buf.set(A.subarray(((Y + y) * S + X) * 4, ((Y + y) * S + X + res) * 4), y * res * 4);
        put(N, X, Y, tpAutoNormal(buf, w, w, 2 * Math.sqrt(res / 32)), w, -1); }
      else { dctx.clearRect(0, 0, TS, TS); dctx.drawImage(atlas, (t % ATW) * TS, Math.floor(t / ATW) * TS, TS, TS, 0, 0, TS, TS); put(N, X, Y, tpAutoNormal(dctx.getImageData(0, 0, TS, TS).data, TS, TS, 2.6), TS, -1); }
      [['roughness', 0], ['metallic', 1], ['ao', 2], ['height', 3]].forEach(([k, ch]) => { const im = imgs.get(t + ':' + k); if (im) { put(P, X, Y, grab(im), res, ch); if (k === 'height') hasH = true; } }); }
  }
  for (const im of imgs.values()) im.close && im.close();
  const gl2 = renderer.capabilities.isWebGL2, am = tpMips(A, S, true);
  const avg = am[Math.round(Math.log2(res))].data.slice();
  return { res, A: tpTexture(am, gl2), G: tpTexture(tpMips(G, S, false), false), N: N && tpTexture(tpMips(N, S, false), gl2), P: P && tpTexture(tpMips(P, S, false), gl2), avg, hasH: real ? true : hasH, warn, gl2, real: !!real };
}
const tpPar = t => !t || !t.hasH ? 0 : t.real ? (TP.ultra ? .025 : 0) : .03; // Realistic keeps its depth maps; parallax is the Ultra switch
function tpSwap(t) {
  const u = matO.uniforms, avgT = u.avgMap.value, old = TP.cur;
  if (!TP.glow0) { TP.glow0 = UNI.uGlowMap.value; TP.avg0 = avgT.image.data.slice(); }
  if (!t) { u.map.value = atlasTex; UNI.uGlowMap.value = TP.glow0; avgT.image.data.set(TP.avg0); UNI.uTexRes.value = 32; u.nrmMap.value = u.pbrMap.value = null; u.uPar.value = 0; matO.defines = {}; }
  else { u.map.value = t.A; UNI.uGlowMap.value = t.G; avgT.image.data.set(t.avg); UNI.uTexRes.value = t.res; u.nrmMap.value = t.N; u.pbrMap.value = t.P; u.uPar.value = tpPar(t);
    matO.defines = Object.assign(t.gl2 ? { TEXGRAD: 1, ANISO: 1 } : {}, t.N ? { PBR: 1 } : {}, t.real ? { REAL: 1 } : {}); }
  UNI.uReal.value = t && t.real ? 1 : 0;
  avgT.needsUpdate = true; matO.needsUpdate = true; TP.cur = t; syncSolidMats(); cutReset();
  if (old) for (const k of ['A', 'G', 'N', 'P']) old[k] && old[k].dispose();
}
async function tpApply(key) {
  if (TP.busy) return; const pk = TP.packs.find(p => p.key === key); if (!pk) return;
  const mx = (typeof renderer !== 'undefined' && renderer && renderer.capabilities && renderer.capabilities.maxTextureSize) || 4096;
  if (TP.res * 16 > mx) { const r0 = TP.res; while (TP.res * 16 > mx && TP.res > 16) TP.res /= 2; toastMsg(r0 + ' px is more than this graphics card can hold, so ' + TP.res + ' px is used instead.'); tpSync(); }
  TP.busy = true; const name = pk.manifest.name || pk.manifest.id || 'pack'; TP.msg = 'Loading ' + name + '…'; tpUI();
  try {
    if (!pk.ok) throw new Error(pk.errors.join('; '));
    const chain = []; let cur = pk, guard = 0;
    while (cur && !cur.procedural && guard++ < 5) { await tpMaterials(cur); if (!cur.ok) throw new Error((cur === pk ? '' : 'the pack it builds on: ') + cur.errors.slice(0, 3).join('; '));
      chain.unshift(cur); const inh = cur.manifest.inherits;
      cur = inh && inh !== 'ultra-mini-default' ? TP.packs.find(p => p.manifest.id === inh && !p.procedural) : null;
      if (inh && inh !== 'ultra-mini-default' && !cur) pk.warnings.push('it builds on "' + inh + '", which is not installed, so Ultra Mini Default fills the gaps'); }
    const merged = new Map(); for (const c of chain) for (const id in c.mats) { const t = tpTile(id); if (t !== undefined) merged.set(t, { pk: c, m: c.mats[id] }); }
    if (pk.procedural && TP.res === 32) tpSwap(null);
    else { const t = await tpBuild(merged, TP.res, !TP.phone && (pk.real || TP.pbr && !pk.procedural), (d, n) => { if (d % 10 === 0 || d === n) { TP.msg = 'Loading ' + name + '… ' + Math.round(d / n * 100) + '%'; tpUI(true); } }, pk.real);
      tpSwap(t); if (t.warn.length) pk.warnings.push(...t.warn); }
    TP.active = key; tpSave();
    TP.msg = name + ' is on at ' + TP.res + ' px' + (pk.warnings.length ? '. ' + pk.warnings.length + ' note' + (pk.warnings.length > 1 ? 's' : '') + ' below' : '') + '.';
  } catch (e) { TP.msg = name + ' wasn\'t applied: ' + String(e && e.message || e).slice(0, 400); }
  TP.busy = false; tpUI();
}

// ---- Texture Library menu ----
const tpEsc = s => String(s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' })[c]);
let tpFrom = null;
function tpOpen(from) { tpFrom = from; $(from).classList.add('hide'); $('texLib').classList.remove('hide'); tpUI();
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { const el = $('tlStore'); if (el) el.textContent = 'Imported packs use ' + (e.usage / 1048576).toFixed(1) + ' MB of this browser\'s storage.'; }); }
function tpUI(msgOnly) {
  const el = $('texLib'); if (!el) return; $('tlMsg').textContent = TP.msg; if (msgOnly) return;
  const act = TP.packs.find(p => p.key === TP.active) || TP.packs[0];
  $('tlActive').textContent = 'Active pack: ' + (act ? act.manifest.name : 'Ultra Mini Default') + ' at ' + TP.res + ' px';
  $('tlRes').value = TP.res; $('tlPbr').checked = TP.pbr;
  $('tlList').innerHTML = TP.packs.map(p => { const m = p.manifest, bad = !p.ok;
    return `<div class="tlCard${p.key === TP.active ? ' on' : ''}"><div class="tlThumb" data-th="${tpEsc(p.key)}"></div><div style="flex:1;min-width:0"><b>${tpEsc(m.name || m.id || 'Unnamed pack')}</b>${p.key === TP.active ? ' <span class="tlTag">Active</span>' : ''}
      <div class="note">${tpEsc(m.author ? 'by ' + m.author : '')}${m.version ? ' · v' + tpEsc(m.version) : ''}${m.resolution ? ' · ' + tpEsc(m.resolution) + ' px' : ''} · ${p.src === 'folder' ? 'texturepacks folder' : tpEsc(p.src)}</div>
      ${m.description ? `<div class="note">${tpEsc(m.description)}</div>` : ''}
      ${bad ? `<div class="tlErr">Can't be used: ${p.errors.slice(0, 5).map(tpEsc).join('; ')}</div>` : ''}
      ${p.warnings.length ? `<details class="note"><summary>${p.warnings.length} note${p.warnings.length > 1 ? 's' : ''}</summary>${p.warnings.slice(0, 30).map(tpEsc).join('<br>')}</details>` : ''}
      <div class="row" style="justify-content:flex-start;margin-top:6px"><button class="btn" data-pv="${tpEsc(p.key)}">Preview</button>${!bad && p.key !== TP.active ? `<button class="btn pri" data-ap="${tpEsc(p.key)}">Apply</button>` : ''}${p.src === 'imported' ? `<button class="btn" data-rm="${tpEsc(p.key)}">Remove</button>` : ''}</div></div></div>`; }).join('');
  for (const d of el.querySelectorAll('[data-th]')) tpThumb(TP.packs.find(p => p.key === d.dataset.th), d);
  for (const b of el.querySelectorAll('[data-ap]')) b.onclick = () => tpApply(b.dataset.ap);
  for (const b of el.querySelectorAll('[data-rm]')) b.onclick = () => tpRemove(b.dataset.rm);
  for (const b of el.querySelectorAll('[data-pv]')) b.onclick = () => tpPreview(b.dataset.pv);
  for (const b of el.querySelectorAll('button')) b.disabled = TP.busy;
}
const tpUrls = [];
function tpImgEl(blob, d, cls) { const u = URL.createObjectURL(blob); tpUrls.push(u); const i = new Image(); i.className = cls; i.alt = ''; i.src = u; d.appendChild(i); }
async function tpThumb(pk, d) {
  if (!pk) return;
  if (pk.procedural || pk.real) { const c = tileCanvas(TILES[pk.real ? 'stone' : 'grass_side']); c.className = 'tlT'; d.appendChild(c); return; }
  const p = pk.manifest.thumbnail; if (!tpSafe(p) || tpKind(p) !== 'img' || (pk.has && !pk.has(p))) return;
  try { tpImgEl(await pk.read(p), d, 'tlT'); } catch (e) { }
}
async function tpPreview(key) {
  const pk = TP.packs.find(p => p.key === key), box = $('tlPrev'); if (!pk) return;
  while (tpUrls.length) URL.revokeObjectURL(tpUrls.pop()); box.innerHTML = '<h3>' + tpEsc(pk.manifest.name || pk.manifest.id) + '</h3>';
  const grid = document.createElement('div'); grid.className = 'tlGrid'; box.appendChild(grid);
  if (pk.procedural || pk.real) { if (pk.real) box.insertAdjacentHTML('beforeend', '<p class="note">Made in code from the art below and the HD pack: normal, roughness, metal, ambient occlusion and depth maps.</p>'); for (const n of ['grass_top', 'grass_side', 'dirt', 'stone', 'sand', 'log_side', 'leaves', 'planks', 'magma', 'gold_ore', 'amethyst_ore', 'brick']) { const f = document.createElement('figure'), c = tileCanvas(TILES[n]); c.className = 'tlP'; f.appendChild(c); f.insertAdjacentHTML('beforeend', '<figcaption>' + tpEsc(tpId(n)) + '</figcaption>'); grid.appendChild(f); } return; }
  if (pk.ok) await tpMaterials(pk);
  if (!pk.ok) { box.insertAdjacentHTML('beforeend', '<p class="tlErr">' + pk.errors.slice(0, 8).map(tpEsc).join('<br>') + '</p>'); tpUI(); return; }
  const ids = Object.keys(pk.mats).filter(i => pk.mats[i] && tpSafe(pk.mats[i].albedo) && tpKind(pk.mats[i].albedo) === 'img').slice(0, 16);
  box.insertAdjacentHTML('beforeend', '<p class="note">' + Object.keys(pk.mats).length + ' materials. Maps: ' + TP_MAPS.filter(k => Object.values(pk.mats).some(e => e && e[k])).join(', ') + '.</p>');
  for (const id of ids) { const f = document.createElement('figure'); grid.appendChild(f); try { tpImgEl(await pk.read(pk.mats[id].albedo), f, 'tlP'); } catch (e) { } f.insertAdjacentHTML('beforeend', '<figcaption>' + tpEsc(id) + '</figcaption>'); }
}
// ---- phones: a frames-per-second meter and a 32/64 px switch (64 uses the HD pack's colour maps only) ----
const fpsOn = () => settings.fps !== false;
function tpMeter() {
  document.body.insertAdjacentHTML('beforeend', '<div id="fpsM" style="position:fixed;left:calc(env(safe-area-inset-left) + 8px);top:calc(env(safe-area-inset-top) + 40px);z-index:60;pointer-events:none;font:600 13px system-ui;color:#fff;background:rgba(0,0,0,.55);padding:3px 7px;border-radius:6px"></div>');
  let n = 0, t0 = performance.now(), lo = 999; const m = $('fpsM');
  const tick = now => { n++; if (now - t0 >= 500) { const f = n * 1000 / (now - t0); lo = Math.min(lo, f); m.textContent = Math.round(f) + ' fps · ' + TP.res + ' px'; m.style.color = f >= 50 ? '#9f9' : f >= 30 ? '#ffd27a' : '#ff8a7a'; n = 0; t0 = now; }
    m.style.display = fpsOn() ? '' : 'none'; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
function tpPhone() {
  tpMeter();
  for (const [after, id] of [['tGrass', 'tTex'], ['sGrass', 'sTex']]) if ($(after)) {
    $(after).insertAdjacentHTML('afterend', `<label class="f" for="${id}">Block textures</label><select id="${id}">${TP_RES.map(r => `<option value="${r}">${r} px${tpResName(r)}</option>`).join('')}</select>
      <label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="${id}F" style="width:auto;flex:none;margin:0"> Show the speed meter</label>
      <label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="${id}L" style="width:auto;flex:none;margin:0"> Falling leaves</label>`);
    $(id + 'L').checked = fxLeafOn(); $(id + 'L').onchange = () => { settings.leaves = $(id + 'L').checked; saveSettings(); for (const x of ['tTexL', 'sTexL']) if ($(x)) $(x).checked = settings.leaves; };
    $(id).value = TP.res; $(id + 'F').checked = fpsOn();
    $(id).onchange = async () => { TP.res = +$(id).value; for (const x of ['tTex', 'sTex']) if ($(x)) $(x).value = TP.res; if (!TP.packs.length) await tpDiscover();
      await tpApply(TP.res >= 64 && TP.packs.some(p => p.key === TP_HD) ? TP_HD : 'builtin:ultra-mini-default'); if (TP.msg && /wasn't/.test(TP.msg)) toastMsg(TP.msg); };
    $(id + 'F').onchange = () => { settings.fps = $(id + 'F').checked; saveSettings(); for (const x of ['tTexF', 'sTexF']) if ($(x)) $(x).checked = settings.fps; }; }
}
const tpSave = () => LS.set('umv_texpack', JSON.stringify({ key: TP.active, res: TP.res, pbr: TP.pbr, ultra: TP.ultra, std: TP_STD }));
const toastMsg = s => { try { if (typeof toast === 'function') toast(s); else console.warn(s); } catch (e) { } };
function tpSync() { for (const p of ['t', 's']) { if ($(p + 'TexRes')) $(p + 'TexRes').value = TP.res; if ($(p + 'Cap')) $(p + 'Cap').value = settings.fpsCap || 0; if ($(p + 'FpsM')) $(p + 'FpsM').checked = fpsOn();
    if ($(p + 'Style')) $(p + 'Style').value = /^builtin:(ultra-mini-default|ultra-mini-hd|realistic)$/.test(TP.active) ? TP.active : ''; if ($(p + 'Par')) $(p + 'Par').checked = TP.ultra; if ($(p + 'Ssao')) $(p + 'Ssao').checked = settings.ssao === true; if ($(p + 'Leaf')) $(p + 'Leaf').checked = fxLeafOn(); } if ($('tlRes')) $('tlRes').value = TP.res; }
function tpBoot() {
  if (!document.head || !document.body || !document.body.insertAdjacentHTML) return;
  try { const s = JSON.parse(LS.get('umv_texpack') || '{}'); TP.ultra = s.ultra === true; // choices saved before the HD standard move once to it; later choices are kept
    if (s.std === TP_STD) { if (TP_RES.includes(s.res)) TP.res = s.res; if (typeof s.pbr === 'boolean') TP.pbr = s.pbr; if (typeof s.key === 'string') TP.want = s.key; } else TP.want = TP_HD; } catch (e) { TP.want = TP_HD; }
  if (TP.phone) { tpPhone(); if (TP.res !== 32) tpDiscover().then(() => tpApply(TP.packs.some(p => p.key === TP_HD) ? TP_HD : 'builtin:ultra-mini-default')); return; }
  document.head.insertAdjacentHTML('beforeend', `<style>.tlCard{display:flex;gap:12px;align-items:flex-start;text-align:left;padding:10px;margin:8px 0;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)}
.tlCard.on{border-color:#7fd17f}.tlThumb{width:72px;height:72px;flex:none;border-radius:6px;overflow:hidden;background:#222}.tlT{width:72px;height:72px;image-rendering:pixelated;display:block}
.tlTag{font-size:12px;padding:1px 6px;border-radius:6px;background:#2f6b2f}.tlErr{color:#ff9a8a;font-size:13px;margin-top:4px}.tlGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.tlGrid figure{margin:0}.tlP{width:96px;height:96px;image-rendering:pixelated;display:block;border-radius:4px}.tlGrid figcaption{font-size:11px;opacity:.75;word-break:break-all}</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="texLib" class="screen hide"><div class="tab" style="max-width:760px;max-height:92vh;overflow:auto">
  <h2>Texture Library</h2><p class="sub" id="tlActive"></p>
  <div class="row" style="flex-direction:column;align-items:stretch">
    <label class="f" for="tlRes">Texture resolution</label><select id="tlRes">${TP_RES.map(r => `<option value="${r}">${r} px${tpResName(r)}</option>`).join('')}</select>
    <label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="tlPbr"> Full material lighting for packs (normal, roughness, metal, AO and height maps)</label>
  </div>
  <p class="note" id="tlMsg" aria-live="polite"></p><div id="tlList"></div><div id="tlPrev"></div>
  <div class="row" style="margin-top:12px"><button class="btn" id="tlImport">Import a pack folder</button>${window.umvPacks ? '<button class="btn" id="tlFolder">Open the texturepacks folder</button>' : ''}<button class="btn" id="tlDefault">Restore default</button><button class="btn pri" id="tlBack">Back</button></div>
  <p class="note">Packs only change how blocks look. Your worlds and saves stay as they are. ${window.umvPacks ? 'Drop pack folders into the texturepacks folder next to the game, then reopen this menu.' : ''}</p><p class="note" id="tlStore"></p>
  <input type="file" id="tlFile" webkitdirectory multiple style="display:none"></div></div>`);
  $('tlBack').onclick = () => { $('texLib').classList.add('hide'); if (tpFrom) $(tpFrom).classList.remove('hide'); };
  $('tlRes').onchange = () => { TP.res = +$('tlRes').value; tpApply(TP.active); tpSync(); };
  $('tlPbr').onchange = () => { TP.pbr = $('tlPbr').checked; tpApply(TP.active); };
  $('tlDefault').onclick = () => { TP.res = TPPC ? 128 : 64; TP.pbr = true; tpApply(TP.packs.some(p => p.key === TP_HD) ? TP_HD : 'builtin:ultra-mini-default'); tpSync(); };
  $('tlImport').onclick = () => $('tlFile').click();
  $('tlFile').onchange = async () => { TP.busy = true; TP.msg = 'Checking the pack…'; tpUI(); try { await tpImport($('tlFile').files); } catch (e) { TP.msg = 'The pack could not be imported: ' + String(e && e.message || e).slice(0, 200); } TP.busy = false; tpUI(); $('tlFile').value = ''; };
  if ($('tlFolder')) $('tlFolder').onclick = () => window.umvPacks.openFolder();
  // PC graphics block at the top of Settings and in the pause menu: texture resolution, frame rate limit, speed meter, Texture Library
  tpMeter(); const resOpts = TP_RES.map(r => `<option value="${r}">${r} px${tpResName(r)}</option>`).join('');
  for (const [anchor, where, p, from] of [['tVol', 'beforebegin', 't', 'settings'], ['bPHelp', 'afterend', 's', 'pause']]) if ($(anchor)) {
    const lb = $(anchor).previousElementSibling, at = where === 'beforebegin' && lb && lb.tagName === 'LABEL' ? lb : $(anchor);
    at.insertAdjacentHTML(where, `<div class="f" style="font-weight:700;margin-top:6px">PC graphics</div>
      <label class="f" for="${p}TexRes">Texture resolution</label><select id="${p}TexRes">${resOpts}</select>
      <label class="f" for="${p}Style">Texture style</label><select id="${p}Style"><option value="builtin:ultra-mini-default">Standard</option><option value="builtin:ultra-mini-hd">HD</option><option value="builtin:realistic">Realistic (soft shadows, shiny water and metal)</option><option value="" disabled>Other pack (Texture Library)</option></select>
      <label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="${p}Par" style="width:auto;flex:none;margin:0"> Ultra: parallax depth on Realistic blocks</label>
      <label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="${p}Ssao" style="width:auto;flex:none;margin:0"> Ultra: screen-space corner shading</label>
      <label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="${p}Leaf" style="width:auto;flex:none;margin:0"> Falling leaves</label>
      <label class="f" for="${p}Cap">Frame rate limit</label><select id="${p}Cap"><option value="30">30 fps</option><option value="60">60 fps</option><option value="120">120 fps</option><option value="0">No limit</option></select>
      <label class="f" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="${p}FpsM" style="width:auto;flex:none;margin:0"> Show the speed meter</label>
      <button class="btn" id="${p}TexLib">Texture Library (packs and HD)</button>`);
    $(p + 'TexRes').onchange = () => { TP.res = +$(p + 'TexRes').value; tpApply(TP.active); tpSync(); };
    $(p + 'Style').onchange = async () => { const k = $(p + 'Style').value; if (!k) return; if (!TP.packs.length) await tpDiscover(); if (k !== 'builtin:ultra-mini-default' && TP.res < 128) TP.res = 256; await tpApply(k); tpSync(); if (TP.msg && /wasn't/.test(TP.msg)) toastMsg(TP.msg); };
    $(p + 'Par').onchange = () => { TP.ultra = $(p + 'Par').checked; if (TP.cur) matO.uniforms.uPar.value = tpPar(TP.cur); tpSave(); tpSync(); };
    $(p + 'Ssao').onchange = () => { settings.ssao = $(p + 'Ssao').checked; saveSettings(); tpSync(); };
    $(p + 'Leaf').onchange = () => { settings.leaves = $(p + 'Leaf').checked; saveSettings(); tpSync(); };
    $(p + 'Cap').onchange = () => { settings.fpsCap = +$(p + 'Cap').value; saveSettings(); tpSync(); };
    $(p + 'FpsM').onchange = () => { settings.fps = $(p + 'FpsM').checked; saveSettings(); tpSync(); };
    $(p + 'TexLib').onclick = async () => { tpOpen(from); await tpDiscover(); tpUI(); }; }
  tpSync(); for (const id of ['bSet', 'bPause']) if ($(id)) $(id).addEventListener('click', tpSync);
  tpDiscover().then(() => { if (TP.want && TP.packs.some(p => p.key === TP.want) && (TP.want !== TP.active || TP.res !== 32)) tpApply(TP.want); else if (TP.res !== 32) tpApply(TP.active); });
}
