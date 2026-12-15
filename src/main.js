// ===== Modes, adventure maps, saving, streaming, HUD, main loop =====
const MODES = {
  survival: { name: 'Survival', desc: 'Start with nothing. Gather, craft, eat and live through the nights.', rules: { damage: true, hunger: true, fly: false, unlimited: false, instantBreak: false, hostiles: true, keepInventory: false, canBuild: true, canBreak: 'all' } },
  creative: { name: 'Creative', desc: 'Every block and tool, flight, terrain brushes, no damage or hunger.', rules: { damage: false, hunger: false, fly: true, unlimited: true, instantBreak: true, hostiles: false, keepInventory: true, canBuild: true, canBreak: 'all' } },
  hardcore: { name: 'Hardcore', desc: 'Survival with one life. Hungrier, and creatures hit harder.', rules: { damage: true, hunger: true, fly: false, unlimited: false, instantBreak: false, hostiles: true, keepInventory: false, canBuild: true, canBreak: 'all', permadeath: true } },
  adventure: { name: 'Adventure', desc: 'A map with objectives, puzzles and its own building rules.', rules: { damage: true, hunger: true, fly: false, unlimited: false, instantBreak: false, hostiles: true, keepInventory: true, canBuild: true, canBreak: 'natural' } },
};
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };
// grass density: Off, Low, Medium, High, Ultra (blade tufts per grass block)
const GRASS_N = [0, 1, 3, 5, 8], grassLvl = () => { const v = settings.grass; return v >= 0 && v <= 4 ? v : MOBILE ? 1 : PCQ ? 3 : 2; };
function setGrass(v) { settings.grass = +v; saveSettings(); for (const id of ['tGrass', 'sGrass']) if ($(id)) $(id).value = settings.grass; if (game.w) for (const c of game.w.chunks.values()) c.dirty = true; }
const settings = Object.assign({ vol: .6, dist: MOBILE ? 3 : PCQ ? 6 : 4, sens: 1, padSens: 1, inv: 0, fov: 72, units: 'f', shatter: 2, dayLen: 43200, seasonLen: 6, away: 1, comics: true, mus: .5 }, JSON.parse(LS.get('umv_settings') || '{}'));
const saveSettings = () => LS.set('umv_settings', JSON.stringify(settings));

// ---------- adventure maps ----------
function findLand(w, x0, z0, test) {
  for (let r = 0; r < 400; r += 4) for (let a = 0; a < 16; a++) { const x = Math.round(x0 + Math.cos(a / 16 * 6.283) * r), z = Math.round(z0 + Math.sin(a / 16 * 6.283) * r); const c = w.column(x, z); if (c.h > SEA + 1 && !c.river && c.bio !== 'mountain' && (!test || test(c, x, z))) return [x, z]; if (!r) break; }
  return [x0, z0];
}
const ADV_MAPS = {
  shrine: { name: 'The Shattered Shrine', seed: 'shattered-shrine-7', build(w) {
    const [sx, sz] = findLand(w, 0, 0, c => c.bio === 'plains' || c.bio === 'forest');
    const [cx, cz] = findLand(w, sx + 46, sz - 10, (c, x, z) => { const a = w.column(x - 6, z - 13).h, b = w.column(x + 6, z + 6).h; return Math.abs(a - c.h) < 6 && Math.abs(b - c.h) < 6 && c.h < SEA + 16; });
    const base = w.column(cx, cz).h + 1, L = [], S = (x, y, z, id) => L.push([cx + x, base + y, cz + z, id]);
    const ruin = (x, y, z) => { const r = hash3(cx + x, y, cz + z, 77); return r < .3 ? B.mossy_bricks : r < .45 ? B.cracked_bricks : r < .52 ? B.lichen_stone : r < .62 ? B.moss_stone : B.stone_bricks; };
    for (let x = -7; x <= 7; x++) for (let z = -14; z <= 7; z++) {
      const inShrine = z >= -7;
      if (inShrine) { for (let y = -4; y <= 0; y++) S(x, y, z, y === 0 ? (Math.abs(x) <= 5 && Math.abs(z) <= 5 ? ((x + z) & 1 ? B.brick : B.moss_stone) : ruin(x, y, z)) : B.cobble); for (let y = 1; y <= 10; y++) S(x, y, z, B.air); }
      const edge = (Math.abs(x) === 6 && z >= -6 && z <= 6) || (Math.abs(z) === 6 && Math.abs(x) <= 6);
      if (edge && !(z === 6 && Math.abs(x) <= 1)) { const top = 2 + Math.floor(hash3(cx + x, 0, cz + z, 3) * 4); for (let y = 1; y <= top; y++) S(x, y, z, ruin(x, y, z)); }
    }
    for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) for (let y = 1; y <= 6; y++) S(x, y, z, y === 6 ? B.brick : B.cobble);
    const braz = [[-3, -3], [3, -3], [0, 3]];
    for (const [x, z] of braz) { S(x, 1, z, B.brazier); S(x - 1, 1, z, B.plank_slab); }
    // stair down to the crypt, under a gate grate
    for (let k = 0; k <= 6; k++) for (let x = -1; x <= 1; x++) { for (let y = -k - 1; y <= -k + 3 && y <= 0; y++) S(x, y, -k, B.air); S(x, -k - 2, -k, B.cobble); }
    for (let x = -1; x <= 1; x++) for (let z = -6; z <= 0; z++) S(x, 0, z, B.gate);
    for (let x = -6; x <= 6; x++) for (let z = -15; z <= -6; z++) for (let y = -9; y <= -2; y++) { const wall = Math.abs(x) === 6 || z === -15 || z === -6 || y === -9 || y === -2; if (z === -6 && Math.abs(x) <= 1 && y > -9 && y < -2) { S(x, y, z, B.air); continue; } S(x, y, z, wall ? ruin(x, y, z) : B.air); }
    S(-4, -8, -13, B.lantern); S(4, -8, -13, B.lantern); S(0, -8, -14, B.chest); S(-1, -8, -14, B.brick); S(1, -8, -14, B.brick);
    w.addStructure(L);
    const at = (x, y, z) => [cx + x, base + y, cz + z];
    return {
      spawn: [sx, sz], protect: [[cx - 7, base - 10, cz - 16, cx + 7, base + 12, cz + 7]],
      braziers: braz.map(([x, z]) => at(x, 1, z)), gate: (() => { const g = []; for (let x = -1; x <= 1; x++) for (let z = -6; z <= 0; z++) g.push(at(x, 0, z)); return g; })(),
      loot: { [pk(...at(0, -8, -14))]: [['relic', 1], ['iron_sword', 1], ['cooked_meat', 4], ['iron_armor', 1]] },
      rules: { canBuild: true, canBreak: 'natural', keepInventory: true, hostiles: true },
      objectives: [
        { type: 'collect', item: 'log', count: 6, text: 'Chop 6 logs from trees' },
        { type: 'craft', item: 'flint_pick', text: 'Craft a flint pick (flint comes from gravel)' },
        { type: 'craft', item: 'torch', text: 'Craft a torch' },
        { type: 'reach', at: at(0, 1, 4), r: 6, text: 'Find the ruined shrine (follow the compass)' },
        { type: 'brazier', count: 3, text: 'Light the 3 braziers with torches' },
        { type: 'kill', mob: 'warden', spawn: at(0, -8, -10), text: 'Go down to the crypt and defeat the warden' },
        { type: 'collect', item: 'relic', count: 1, text: 'Take the relic from the crypt chest' },
      ],
    };
  } },
};
function customMap(json, w) {
  const m = typeof json === 'string' ? JSON.parse(json) : json;
  if (!m || !Array.isArray(m.objectives) || !m.objectives.length) throw new Error('The map needs an "objectives" list.');
  for (const o of m.objectives) {
    if (!['collect', 'craft', 'reach', 'kill', 'place', 'survive'].includes(o.type)) throw new Error('Unknown objective type "' + o.type + '".');
    if ((o.type === 'collect' || o.type === 'craft' || o.type === 'place') && I[o.item] === undefined) throw new Error('Unknown item "' + o.item + '".');
    if (o.type === 'kill' && !MOBDEF[o.mob]) throw new Error('Unknown creature "' + o.mob + '". Use one of: ' + Object.keys(MOBDEF).join(', '));
    if (o.type === 'reach' && !(Array.isArray(o.at) && o.at.length === 3)) throw new Error('A reach objective needs "at": [x, y, z].');
  }
  const L = []; for (const s of m.structures || []) { if (B[s[3]] === undefined) throw new Error('Unknown block "' + s[3] + '".'); L.push([s[0] | 0, s[1] | 0, s[2] | 0, B[s[3]]]); }
  if (w) w.addStructure(L);
  const spawn = m.spawn ? [m.spawn[0] | 0, m.spawn[1] | 0] : w ? findLand(w, 0, 0) : [0, 0];
  const loot = {}; for (const k in m.loot || {}) loot[k] = m.loot[k];
  return { name: m.name || 'Custom map', spawn, protect: m.protect || [], loot, rules: m.rules || {}, objectives: m.objectives.map(o => Object.assign({ count: 1 }, o, { text: o.text || o.type + ' ' + (o.item || o.mob || '') })), mobs: m.mobs || [] };
}

// ---------- objectives ----------
function curObj() { return game.map && game.map.objectives[game.objIdx]; }
function objEvent(type, val) {
  const o = curObj(); if (!o || game.state === 'title') return;
  const st = game.objState;
  if (type === 'craft' && o.type === 'craft' && val === I[o.item]) st.n = (st.n || 0) + 1;
  if (type === 'place' && o.type === 'place' && val === I[o.item]) st.n = (st.n || 0) + 1;
  if (type === 'kill' && o.type === 'kill' && val === o.mob) st.n = (st.n || 0) + 1;
  checkObj();
}
function objProgress(o) {
  const st = game.objState, w = game.w;
  switch (o.type) {
    case 'collect': return Math.min(countItem(I[o.item]), o.count);
    case 'craft': case 'place': case 'kill': return Math.min(st.n || 0, o.count || 1);
    case 'reach': return Math.hypot(P.pos.x - o.at[0], P.pos.y - o.at[1], P.pos.z - o.at[2]) <= (o.r || 4) ? 1 : 0;
    case 'brazier': return game.map.braziers.filter(b => w.loaded(b[0], b[2]) && w.get(...b) === B.brazier_lit).length;
    case 'survive': return Math.min(Math.floor(st.t || 0), o.seconds || 60);
  }
  return 0;
}
function objGoal(o) { return o.type === 'reach' ? 1 : o.type === 'survive' ? (o.seconds || 60) : (o.count || 1); }
function checkObj() {
  let o = curObj();
  while (o && objProgress(o) >= objGoal(o)) {
    sfx('win'); toast('Objective done: ' + o.text);
    if (o.type === 'brazier' && game.map.gate) { for (const g of game.map.gate) game.w.set(...g, B.air); toast('The grate in the shrine floor slides open'); sfx('boom'); }
    game.objIdx++; game.objState = {}; o = curObj(); startObj(o);
    if (!o) { setTimeout(() => showEnd('Map complete', 'You finished ' + game.map.name + ' with ' + game.stats.kills + ' creatures defeated. Your world is saved, so you can keep exploring it.', true), 900); }
  }
  renderObj();
}
function startObj(o) {
  if (!o) return;
  if (o.type === 'kill' && o.spawn && !mobs.some(e => e.type === o.mob)) { const e = spawnMob(o.mob, o.spawn[0] + .5, o.spawn[1], o.spawn[2] + .5, { persist: true, home: o.spawn }); }
}
function renderObj() {
  const el = $('obj'); if (!game.map) { el.classList.add('hide'); return; }
  el.classList.remove('hide');
  el.innerHTML = `<b>${esc(game.map.name)}</b>` + game.map.objectives.map((o, i) => { const cur = i === game.objIdx, g = objGoal(o); const pr = cur && g > 1 ? ` (${objProgress(o)}/${g})` : ''; return `<div class="o ${i < game.objIdx ? 'done' : cur ? 'cur' : ''}">${i + 1}. ${esc(o.text)}${pr}</div>`; }).join('');
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- world streaming + meshes ----------
const meshes = new Map(); let RING = [];
function growSapling(w, x, y, z) {
  for (let k = 1; k < 7; k++) { const id = w.get(x, y + k, z); if (id !== B.air && !BLOCKS[id].leafy) return; } // needs open sky room to grow
  w.set(x, y, z, B.air);
  w.oakTree.call(Object.assign(Object.create(w), { gv: 0 }), (a, b, c, id, soft) => { const t = w.get(a, b, c); if (t === B.air || (!soft && BLOCKS[t].shape === 'cross')) w.set(a, b, c, id); }, x, y, z, hash3(x, y, z, 21));
}
function buildRing(R) { RING = []; for (let x = -R - 1; x <= R + 1; x++) for (let z = -R - 1; z <= R + 1; z++) RING.push([x, z, x * x + z * z]); RING.sort((a, b) => a[2] - b[2]); }
function dropMesh(key) { const m = meshes.get(key); if (!m) return; for (const o of [m.o, m.c, m.w, m.g]) if (o) { scene.remove(o); o.geometry.dispose(); } meshes.delete(key); }
function clearMeshes() { MJ = null; for (const k of [...meshes.keys()]) dropMesh(k); }
function meshOne(c, lod = 0) { if (MJ && MJ.c === c) MJ = null; c.mseq = (c.mseq || 0) + 1; c.dirty = false; meshPut(c, lod, meshChunk(game.w, c, lod)); }
// background build: one chunk at a time, advanced a slice at a time until the frame's time budget is used
let MJ = null;
function meshStart(c, lod) { c.mseq = (c.mseq || 0) + 1; c.dirty = false; const w = game.w; MJ = { c, lod, w, key: ck(c.cx, c.cz), seq: c.mseq, it: meshGen(w, c, lod, SCR1 || (SCR1 = mkScratch())) }; }
function meshStep(t0, budget) { // true when the build finished this frame
  while (MJ) { const r = MJ.it.next(); if (r.done) { const j = MJ; MJ = null; if (j.w === game.w && j.w.chunks.get(j.key) === j.c && j.c.mseq === j.seq) meshPut(j.c, j.lod, r.value); return true; }
    if (performance.now() - t0 > budget) return false; }
  return false;
}
function meshPut(c, lod, r) {
  const key = ck(c.cx, c.cz); dropMesh(key);
  const m = { o: null, c: null, w: null, g: null, tris: r.tris, lod, x0: c.cx * CS, z0: c.cz * CS };
  if (r.opaque) { m.o = new THREE.Mesh(r.opaque, PCQ ? matO : matS); m.o.matrixAutoUpdate = false; m.o.updateMatrix(); m.o.layers.enable(1); scene.add(m.o); }
  if (r.cut) { m.c = new THREE.Mesh(r.cut, matO); m.c.matrixAutoUpdate = false; m.c.updateMatrix(); m.c.layers.enable(1); scene.add(m.c); }
  if (r.water) { m.w = new THREE.Mesh(r.water, matW); m.w.matrixAutoUpdate = false; m.w.updateMatrix(); m.w.renderOrder = 2; scene.add(m.w); }
  if (r.glass) { m.g = new THREE.Mesh(r.glass, matG); m.g.matrixAutoUpdate = false; m.g.updateMatrix(); m.g.renderOrder = 1; scene.add(m.g); }
  meshes.set(key, m);
}
function neighborsReady(cx, cz) { const w = game.w; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!w.chunks.has(ck(cx + a, cz + b))) return false; return true; }
// full detail out to this many chunks (everything a player normally looks at); past it chunks drop extra plants and leaf backs
const LOD_RING = PCQ ? 6 : MOBILE ? 4 : 5;
function stream(px, pz, budget) {
  const w = game.w, R = game.R, pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS), t0 = performance.now();
  for (const [key, c] of w.chunks) if (Math.max(Math.abs(c.cx - pcx), Math.abs(c.cz - pcz)) > R + 2) { w.unload(key); dropMesh(key); }
  // chunks next to the player are built at once; the rest come from the background builder
  let gen = genCollect(w, pcx, pcz, R), msh = 0;
  if (MJ && (MJ.w !== w || Math.max(Math.abs(MJ.c.cx - pcx), Math.abs(MJ.c.cz - pcz)) > R)) { MJ.c.dirty = true; MJ = null; } // the player moved away from it
  for (const [a, b] of RING) { if (performance.now() - t0 > budget && gen) break; const cx = pcx + a, cz = pcz + b; if (!w.chunks.has(ck(cx, cz))) { if (Math.max(Math.abs(a), Math.abs(b)) <= 1 || !genRequest(w, cx, cz)) { w.generate(cx, cz); gen++; } } }
  for (const [a, b, d2] of RING) {
    const ring = Math.max(Math.abs(a), Math.abs(b)); if (ring > R) continue; if (performance.now() - t0 > budget * 1.6 && msh) break;
    if (ring > 1 && FT.heavy && FT.alt && game.state === 'play') break; // far chunks wait a frame while the game is running slow
    const cx = pcx + a, cz = pcz + b, c = w.chunks.get(ck(cx, cz)); if (!c) continue;
    const lod = Math.max(Math.abs(a), Math.abs(b)) >= LOD_RING ? 1 : 0, m = meshes.get(ck(cx, cz));
    if (!((c.dirty || !m || (m.lod !== lod && msh < 1) || (MJ && MJ.c === c)) && neighborsReady(cx, cz))) continue;
    // chunks next to the player and edited chunks are built at once; new and far chunks are spread over frames
    if (ring <= 1 || (c.dirty && m)) { meshOne(c, lod); msh++; continue; }
    if (MJ && MJ.c !== c) { if (!meshStep(t0, budget)) break; msh++; }
    if (!MJ) { if (performance.now() - t0 > budget) break; meshStart(c, lod); }
    if (!meshStep(t0, budget)) break; msh++;
  }
  return { gen, msh };
}
// chunks whose far corner is inside the edge-dissolve ring use the shader without it
function edgeMats(px, pz) {
  if (PCQ) return; const lim = UNI.uEdge.value * .88;
  for (const m of meshes.values()) if (m.o) { const dx = Math.max(Math.abs(m.x0 - px), Math.abs(m.x0 + CS - px)), dz = Math.max(Math.abs(m.z0 - pz), Math.abs(m.z0 + CS - pz)), mt = dx * dx + dz * dz < lim * lim ? matSN : matS; if (m.o.material !== mt) m.o.material = mt; }
}
function streamDone(px, pz) { const R = game.R, pcx = Math.floor(px / CS), pcz = Math.floor(pz / CS); let need = 0, have = 0; for (const [a, b] of RING) { if (Math.max(Math.abs(a), Math.abs(b)) > R) continue; need++; if (meshes.has(ck(pcx + a, pcz + b))) have++; } return have / need; }

// ---------- saving ----------
function worldIndex() { try { return JSON.parse(LS.get('umv_worlds') || '[]'); } catch (e) { return []; } }
function setIndex(l) { LS.set('umv_worlds', JSON.stringify(l)); }
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
const unb64 = s => { const t = atob(s), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; };
function saveGame(quiet) {
  if (!game.meta || game.state === 'title') return false;
  const w = game.w, m = game.meta;
  const data = { v: 2, gv: w.gv, wp: game.wp || [], ikeys: ITEMS.map(i => i.key), id: m.id, name: m.name, mode: game.mode, seed: w.seed, seedText: m.seedText, hc: m.hc, mapId: m.mapId, mapJson: m.mapJson, R: game.R, time: game.time, day: game.day, savedAt: Date.now(), drops: dropSave().concat(game.layerPend ? game.layerPend.drops || [] : []), layer: w.layer, layers: layersOut(w), rain: game.rain, rainOn: game.rainOn, rainT: game.rainT, objIdx: game.objIdx, objState: game.objState, stats: game.stats, dead: !!m.dead,
    player: { pos: P.pos.toArray(), yaw: P.yaw, pitch: P.pitch, hp: P.hp, hunger: P.hunger, stamina: P.stamina, water: P.water, temp: P.temp, inv: P.inv, armor: P.armor, off: P.off, fx: P.fx, known: [...P.known], spawn: P.spawn, spawnL: P.spawnL || 0, fly: P.fly, spectator: P.spectator, skills: P.skills }, jr: game.jr,
    edits: {}, micro: {}, chests: {}, charges: [...w.charges], machines: [...w.machines], crops: w.crops ? [...w.crops.values()] : [], bees: [...(w.bees || [])],
    pets: petList(() => true).concat(game.layerPend ? game.layerPend.pets || [] : []) };
  for (const [k, e] of w.edits) { const a = []; for (const [i, id] of e) a.push(i, id); data.edits[k] = a; }
  for (const [k, u] of w.micro) if (!(w.genMicro && w.genMicro.has(k))) data.micro[k] = b64(octEncode(u));
  for (const [k, c] of w.chests) data.chests[k] = c;
  if (game.surfFog) data.fog = Object.fromEntries(game.surfFog);
  const ok = LS.set('umv_w_' + m.id, JSON.stringify(data));
  const idx = worldIndex().filter(x => x.id !== m.id); idx.unshift({ id: m.id, name: m.name, mode: game.mode, day: game.day, played: Date.now(), dead: !!m.dead, map: game.map ? game.map.name : '', seed: game.map ? '' : m.seedText }); setIndex(idx);
  if (!quiet) toast(ok ? 'World saved' : 'Could not save: this browser blocked storage or is full');
  return ok;
}
function deleteWorld(id) { LS.del('umv_w_' + id); setIndex(worldIndex().filter(x => x.id !== id)); }

// ---------- deep layers ----------
// The world has no floor. Digging out the bottom row drops you into the next layer down, built fresh as you
// arrive; climbing up the top of a deep layer brings you back. Each layer keeps its own changes, chests, drops and pets.
const petRow = e => [e.type, +e.pos.x.toFixed(2), +e.pos.y.toFixed(2), +e.pos.z.toFixed(2), e.hp, e.stay ? 1 : 0, e.home || null];
function petList(f) { return mobs.filter(e => e.tame && e.hp > 0 && MOBDEF[e.type] && f(e)).map(petRow); }
function layerOut(e) {
  const o = { edits: {}, micro: {}, chests: {}, charges: [...(e.charges || [])], machines: [...(e.machines || [])], crops: e.crops ? [...e.crops.values()] : [], bees: [...(e.bees || [])], drops: e.drops || [], pets: e.pets || [] };
  for (const [k, m] of e.edits || []) { const a = []; for (const [i, id] of m) a.push(i, id); o.edits[k] = a; }
  for (const [k, u] of e.micro || []) o.micro[k] = b64(octEncode(u));
  for (const [k, c] of e.chests || []) o.chests[k] = c;
  return o;
}
function layerIn(o) {
  const e = { edits: new Map(), micro: new Map(), chests: new Map(), charges: new Map(o.charges || []), machines: new Map(o.machines || []), crops: new Map(), bees: new Map(o.bees || []), drops: o.drops || [], pets: o.pets || [] };
  for (const k in o.edits || {}) { const a = o.edits[k], m = new Map(); for (let i = 0; i < a.length; i += 2) m.set(a[i], a[i + 1]); e.edits.set(k, m); }
  for (const k in o.micro || {}) e.micro.set(k, octDecode(unb64(o.micro[k])));
  for (const k in o.chests || {}) e.chests.set(k, o.chests[k]);
  for (const c of o.crops || []) e.crops.set(pk(c.x, c.y, c.z), c);
  return e;
}
function layersOut(w) { const o = {}; for (const [L, e] of w.stash) o[L] = layerOut(e); return o; }
function switchLayer(L, how, ax = P.pos.x, az = P.pos.z) {
  const w = game.w, follows = e => !e.stay && e.pos.distanceTo(P.pos) < 16, come = mobs.filter(e => e.tame && e.hp > 0 && MOBDEF[e.type] && follows(e));
  const nx = w.setLayer(L, { drops: dropSave().concat(game.layerPend ? game.layerPend.drops || [] : []), pets: petList(e => !follows(e)).concat(game.layerPend ? game.layerPend.pets || [] : []) });
  clearMobs(); clearDrops(); clearFlames(); clearMeshes(); if (typeof MAPV !== 'undefined') MAPV.cache.clear();
  // build the ground around where you arrive straight away, then open a safe pocket to stand in
  const cx = Math.floor(ax / CS), cz = Math.floor(az / CS); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!w.chunks.has(ck(cx + a, cz + b))) w.generate(cx + a, cz + b);
  const x = Math.floor(ax), z = Math.floor(az);
  if (how) {
    const lo = how === 'down' ? WH - 5 : 1, hi = how === 'down' ? WH - 1 : 3;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let y = lo - 1; y <= hi; y++) if (isLiquid(w.get(x + dx, y, z + dz))) w.set(x + dx, y, z + dz, B.deepstone);
    for (let y = lo; y <= hi; y++) w.set(x, y, z, B.air);
    if (!isOpq(w.get(x, lo - 1, z))) w.set(x, lo - 1, z, B.deepstone);
    P.pos.set(x + .5, lo + .01, z + .5);
  }
  P.vel.set(0, 0, 0); P.peakY = P.pos.y;
  for (const e of come) spawnMob(e.type, P.pos.x, P.pos.y + .1, P.pos.z, { persist: true, tame: true }).hp = e.hp;
  game.layerPend = nx ? { drops: nx.drops, pets: nx.pets } : null;
  if (how) toast(L === 0 ? 'Back in the top layer' : how === 'down' && !nx ? `Deep layer ${L}: richer ore below. Stack two blocks up the shaft to climb back` : `Deep layer ${L}`);
  sfx('break', 'pick');
}
// called every frame while playing: crossing a layer edge, and bringing back a layer's drops and pets once its ground is built
function depthCheck() {
  const w = game.w; if (!w || P.dead) return;
  if (game.layerPend && streamDone(P.pos.x, P.pos.z) >= 1) { const p = game.layerPend; game.layerPend = null; if (p.drops && p.drops.length) dropLoad(p.drops);
    for (const r of p.pets || []) if (MOBDEF[r[0]]) { const e = spawnMob(r[0], r[1], r[2] + .1, r[3], { persist: true, tame: true }); e.hp = Math.min(r[4] || MOBDEF[r[0]].hp, MOBDEF[r[0]].hp); e.stay = !!r[5]; e.home = r[6]; e.flee = e.aggro = 0; } }
  if (P.pos.y < .5) switchLayer(w.layer + 1, 'down');
  else if (w.layer > 0 && P.pos.y > WH - 3.3) switchLayer(w.layer - 1, 'up');
}

// ---------- starting a world ----------
function resetPlayer() {
  P.inv = Array(36).fill(null); P.armor = Array(5).fill(null); P.off = null; P.fx = {}; P.sel = 0; P.cursor = null; P.known = new Set(); P.skills = newSkills(); game.jr = newJournal(); P.hp = 20; P.hunger = 20; P.stamina = 100; P.vel.set(0, 0, 0);
  P.fly = false; P.dead = false; P.spectator = false; P.spawn = null; P.spawnL = 0; game.layerPend = null; P.cold = 0; P.water = 20; P.temp = 37; P.thirstT = P.tempT = 0; P.yaw = 0; P.pitch = 0; P.rot = 0; P.shape = 0;
}
function remapSave(save) {
  let keys = save.ikeys;
  if (!keys) { keys = ITEMS.map(i => i.key).filter(k => !NEW_KEYS.has(k)); if (!save.savedAt) keys = keys.filter(k => k !== 'seagrass' && k !== 'precision_chisel'); }
  const map = keys.map(k => I[k]), id = n => map[n];
  const slot = s => { if (!s || typeof s.id !== 'number') return null; const n = id(s.id); if (n === undefined) return null; s.id = n; return s; };
  const p = save.player;
  p.inv = (p.inv || []).map(slot); while (p.inv.length < 36) p.inv.push(null);
  p.armor = Array.isArray(p.armor) ? p.armor.map(slot) : [null, slot(p.armor), null, null]; while (p.armor.length < 5) p.armor.push(null);
  p.off = slot(p.off); p.known = (p.known || []).map(id).filter(n => n !== undefined); p.fx = p.fx || {};
  for (const k in save.chests || {}) save.chests[k] = save.chests[k].map(slot);
  save.drops = (save.drops || []).filter(d => id(d[0]) !== undefined).map(d => (d[0] = id(d[0]), d));
  for (const [, m] of save.machines || []) m.s = m.s.map(slot);
  for (const k in save.layers || {}) { const l = save.layers[k]; for (const c in l.chests || {}) l.chests[c] = l.chests[c].map(slot); l.drops = (l.drops || []).filter(d => id(d[0]) !== undefined).map(d => (d[0] = id(d[0]), d)); for (const [, m] of l.machines || []) m.s = m.s.map(slot); }
}
function startWorld(cfg, save) {
  clearMobs(); clearFlames(); clearComics(); clearMeshes(); resetPlayer();
  game.mode = cfg.mode; game.meta = { id: cfg.id, name: cfg.name, seedText: cfg.seedText, hc: cfg.hc, mapId: cfg.mapId, mapJson: cfg.mapJson, dead: false };
  game.R = Math.min(cfg.R || settings.dist, PCQ ? 10 : 6); buildRing(game.R);
  const w = game.w = new World(cfg.seed); w.gv = save ? (save.gv || 1) : 6;
  w.fog = game.surfFog = new Map(save && save.fog ? Object.entries(save.fog) : []);
  game.rules = Object.assign({}, MODES[cfg.mode].rules);
  game.map = null; game.objIdx = 0; game.objState = {}; game.stats = { kills: 0 };
  let spawn;
  if (cfg.mode === 'adventure') {
    const map = cfg.mapId === 'custom' ? customMap(cfg.mapJson, w) : ADV_MAPS[cfg.mapId].build(w);
    if (cfg.mapId !== 'custom') map.name = ADV_MAPS[cfg.mapId].name;
    game.map = map; Object.assign(game.rules, map.rules); w.protect = map.protect || [];
    spawn = map.spawn;
  } else { spawn = findLand(w, 0, 0, c => c.bio === 'forest' && c.h < SEA + 14); const c0 = w.column(spawn[0], spawn[1]); if (c0.bio !== 'forest') spawn = findLand(w, 0, 0, c => c.bio === 'plains'); }
  game.spawnXZ = spawn;
  game.time = .02; game.day = 1; game.rain = 0; game.rainOn = false; game.rainT = 200 + Math.random() * 200; WX.wet = 0; clearDrops(); game.dayLen = settings.dayLen; SZN.len = settings.seasonLen; SZN.snap = true;
  if (save) {
    game.time = save.time; game.day = save.day; game.rain = save.rain; WX.wet = save.rain || 0; game.rainOn = save.rainOn; game.rainT = save.rainT; game.objIdx = save.objIdx || 0; game.objState = save.objState || {}; game.stats = save.stats || { kills: 0 }; game.meta.dead = save.dead;
    for (const k in save.edits) { const a = save.edits[k], e = new Map(); for (let i = 0; i < a.length; i += 2) e.set(a[i], a[i + 1]); w.edits.set(k, e); }
    for (const k in save.micro) w.micro.set(k, octDecode(unb64(save.micro[k])));
    for (const k in save.chests) w.chests.set(k, save.chests[k]);
    for (const [k, t] of save.charges || []) w.charges.set(k, t);
    remapSave(save); for (const [k, m] of save.machines || []) w.machines.set(k, m);
    w.crops = new Map(); for (const c of save.crops || []) w.crops.set(pk(c.x, c.y, c.z), c); w.bees = new Map(save.bees || []);
    // deep layers: the layer you were in comes back live, the others wait until you dig to them
    const L0 = save.layer || 0; if (L0) { const base = { struct: w.struct, protect: w.protect }; w.struct = new Map(); w.protect = []; w._dg = NO_SITES; w.layer = L0; w.stash.set(0, Object.assign(layerIn((save.layers || {})[0] || {}), base)); }
    for (const k in save.layers || {}) if (+k !== L0 && +k !== 0) w.stash.set(+k, layerIn(save.layers[k]));
    const p = save.player; P.pos.fromArray(p.pos); P.yaw = p.yaw; P.pitch = p.pitch; P.hp = p.hp; P.hunger = p.hunger; P.stamina = p.stamina; P.water = p.water ?? 20; P.temp = p.temp ?? 37; P.inv = p.inv; P.armor = p.armor; P.off = p.off; P.fx = p.fx; P.known = new Set(p.known); P.spawn = p.spawn; P.spawnL = p.spawnL || 0; P.fly = p.fly; P.spectator = p.spectator; P.skills = Object.assign(newSkills(), p.skills || {}); game.jr = Object.assign(newJournal(), save.jr || {});
    if (P.spectator) P.dead = true;
    if (save.savedAt) catchUp((Date.now() - save.savedAt) / 1000);
    game.pendingDrops = save.drops;
    game.pendingPets = save.pets || null;
  } else {
    P.pos.set(spawn[0] + .5, WH, spawn[1] + .5); game.needDrop = true;
    if (cfg.mode === 'creative') { const kit = ['grass', 'stone', 'planks', 'log', 'glass', 'brick', 'torch', 'chisel', 'brush_raise']; kit.forEach((k, i) => { P.inv[i] = { id: I[k], n: ITEMS[I[k]].stack }; if (ITEMS[I[k]].tool) P.inv[i].dur = ITEMS[I[k]].tool.dur; }); kit.forEach(k => P.known.add(I[k])); P.brushMat = B.grass; }
    else for (const k of ['workbench', 'kiln', 'campfire', 'iron_pick', 'iron_axe']) if (I[k] !== undefined) addItem(I[k], 1, ITEMS[I[k]].tool ? ITEMS[I[k]].tool.dur : undefined); // starter kit: bench, forge, campfire, metal pick and axe
    P.yaw = Math.PI * .75;
  }
  if (game.map) for (const mm of game.map.mobs || []) if (MOBDEF[mm[0]]) game.pendingMobs = (game.pendingMobs || []).concat([mm]);
  return loadAround();
}
function loadAround() {
  return new Promise(res => {
    game.state = 'loading'; $('loading').classList.remove('hide'); showMenu(null);
    $('loadTxt').textContent = game.meta.name + ' · ' + MODES[game.mode].name;
    const step = () => {
      stream(P.pos.x, P.pos.z, 30); const p = streamDone(P.pos.x, P.pos.z);
      $('loading').querySelector('i').style.width = Math.round(p * 100) + '%';
      if (p < 1) return requestAnimationFrame(step);
      if (game.needDrop) { game.needDrop = false; const x = Math.floor(P.pos.x), z = Math.floor(P.pos.z); let y = game.w.topAt(x, z) + 1; while (y < WH - 2 && (isOpq(game.w.get(x, y, z)) || isOpq(game.w.get(x, y + 1, z)))) y++; P.pos.y = y + .01; P.spawnPt = [P.pos.x, P.pos.y, P.pos.z]; }
      if (!P.spawnPt) P.spawnPt = [game.spawnXZ[0] + .5, game.w.topAt(game.spawnXZ[0], game.spawnXZ[1]) + 1.1, game.spawnXZ[1] + .5];
      for (const mm of game.pendingMobs || []) spawnMob(mm[0], mm[1] + .5, mm[2], mm[3] + .5, { persist: true, home: [mm[1], mm[2], mm[3]] }); game.pendingMobs = null;
      // tame animals come back where you left them, waiting or following as before
      for (const p of game.pendingPets || []) if (MOBDEF[p[0]]) { const e = spawnMob(p[0], p[1], p[2] + .1, p[3], { persist: true, tame: true }); e.hp = Math.min(p[4] || MOBDEF[p[0]].hp, MOBDEF[p[0]].hp); e.stay = !!p[5]; e.home = p[6]; e.flee = e.aggro = 0; } game.pendingPets = null;
      if (game.pendingDrops) { dropLoad(game.pendingDrops); game.pendingDrops = null; }
      startObj(curObj());
      try { prewarmMobs(); } catch (e) { }
      $('loading').classList.add('hide'); $('hud').classList.remove('hide');
      game.state = 'play'; P.peakY = P.pos.y; invDirty(); renderObj(); applyDeadUI();
      saveGame(true);
      if (game.mode === 'creative') toast('Creative: double-tap jump or press F to fly. The bag has every item');
      else if (game.mode === 'adventure') toast('Follow the objectives at the top right');
      else toast('Punch trees for logs, pull grass for fiber, dig gravel for flint');
      res();
    };
    step();
  });
}
function applyDeadUI() { $('bars').classList.toggle('hide', P.spectator || game.mode === 'creative'); if (P.spectator) toast('Spectating. Your Hardcore run has ended'); }

// ---------- death / end ----------
const CAUSE = { fall: 'You fell too far.', starve: 'You starved.', thirst: 'You died of thirst.', cold: 'You froze to death.', heat: 'You died of heatstroke.', mob: 'A creature got you.', blast: 'You were caught in a blast.', void: 'You fell out of the world.' };
function onDeath(src) {
  P.dead = true; mouse.l = mouse.r = false; touch.mine = false;
  if (document.pointerLockElement) document.exitPointerLock();
  const cr = R(); let msg = CAUSE[src] || 'You died.';
  if (cr.permadeath) {
    game.meta.dead = true;
    if (game.meta.hc === 'delete') { deleteWorld(game.meta.id); showEnd('Your run is over', msg + ' This Hardcore world has been deleted, as you chose.', false, [['Back to title', () => toTitle(false)]]); }
    else { saveGame(true); showEnd('Your run is over', msg + ' You survived ' + game.day + ' day' + (game.day > 1 ? 's' : '') + '. You can stay and look around the world as a spectator.', false, [['Spectate', () => { P.spectator = true; P.dead = true; hideEnd(); applyDeadUI(); }], ['Back to title', () => toTitle(true)]]); }
    return;
  }
  if (!cr.keepInventory) {
    const items = [...P.inv, ...P.armor, P.off].filter(Boolean);
    if (items.length) {
      const w = game.w, x = Math.floor(P.pos.x), z = Math.floor(P.pos.z); let y = Math.max(1, Math.floor(P.pos.y));
      while (y < WH - 1 && isOpq(w.get(x, y, z))) y++;
      if (canEdit(x, y, z, true) && w.set(x, y, z, B.chest)) { const k = pk(x, y, z), chest = Array(Math.max(18, items.length)).fill(null); items.forEach((s, i) => chest[i] = s); w.chests.set(k, chest); msg += ' Your things are in a chest where you fell (' + x + ', ' + y + ', ' + z + ').'; P.inv = Array(36).fill(null); P.armor = Array(5).fill(null); P.off = null; game.grave = [x, y, z]; }
    }
  }
  showEnd('You died', msg + (P.spawn ? ' You will wake at your bed or campfire.' : ''), false, [['Respawn', respawn]]);
}
function respawn() {
  if (P.spawn && (P.spawnL || 0) !== game.w.layer) switchLayer(P.spawnL || 0, null, P.spawn[0], P.spawn[2]);
  const w = game.w; let sp = P.spawn && [B.campfire, B.bed].includes(w.get(P.spawn[0], P.spawn[1] - 1, P.spawn[2])) ? [P.spawn[0] + .5, P.spawn[1], P.spawn[2] + .5] : null;
  if (!sp) { P.spawn = null; sp = P.spawnPt; if (w.layer) switchLayer(0, null, sp[0], sp[2]); }
  P.pos.set(sp[0], sp[1] + .5, sp[2]); P.vel.set(0, 0, 0); P.hp = 20; P.burnT = 0; P.hunger = Math.max(P.hunger, 14); P.stamina = 100; P.dead = false; P.peakY = P.pos.y; P.cold = 0; P.water = Math.max(P.water, 14); P.temp = 37;
  for (const e of [...mobs]) if (!e.persist && Math.hypot(e.pos.x - sp[0], e.pos.z - sp[2]) < 14 && MOBDEF[e.type].kind !== 'passive') removeMob(e);
  hideEnd(); invDirty();
  if (game.grave) toast('Your chest is at ' + game.grave.join(', '));
}
function showEnd(h, t, win, btns) {
  game.state = 'dead'; $('deadH').textContent = h; $('deadT').textContent = t; const b = $('deadBtns'); b.innerHTML = '';
  for (const [l, f] of btns || [['Keep exploring', hideEnd], ['Back to title', () => toTitle(true)]]) { const e = document.createElement('button'); e.className = 'btn' + (b.children.length ? '' : ' pri'); e.textContent = l; e.onclick = f; b.appendChild(e); }
  $('dead').classList.remove('hide'); if (document.pointerLockElement) document.exitPointerLock();
}
function hideEnd() { $('dead').classList.add('hide'); game.state = 'play'; }

// ---------- pause / title ----------
function pauseGame() {
  if (game.state !== 'play') return; game.state = 'pause'; if (document.pointerLockElement) document.exitPointerLock();
  mouse.l = mouse.r = false; for (const k in keys) keys[k] = false;
  $('pauseInfo').textContent = game.meta.name + ' · ' + MODES[game.mode].name + ' · ' + SEASONS[SZN.idx] + ', day ' + game.day;
  const rb = $('rulesBox'); if (game.map) { const r = game.rules; rb.classList.remove('hide'); rb.innerHTML = `<b>Map rules</b><br>Building: ${r.canBuild === false ? 'off' : 'on'}. Breaking: ${{ all: 'anything', natural: 'only natural blocks like trees, stone and dirt', none: 'off' }[r.canBreak || 'all']}. Items kept on death: ${r.keepInventory ? 'yes' : 'no'}. Night creatures: ${r.hostiles === false ? 'off' : 'on'}.`; } else rb.classList.add('hide');
  $('sDist').value = game.R; $('pause').classList.remove('hide');
}
function resume() { $('pause').classList.add('hide'); game.state = 'play'; if (!MOBILE && !game.noLock) { try { const p = $('gl').requestPointerLock(); if (p && p.catch) p.catch(() => { game.noLock = true; }); } catch (e) { game.noLock = true; } } }
function toTitle(save) {
  if (save && !game.meta.dead || save && game.meta.dead && game.meta.hc !== 'delete') saveGame(true);
  ['pause', 'dead', 'inv', 'hud'].forEach(id => $(id).classList.add('hide'));
  clearMobs(); clearMeshes(); game.meta = null; game.map = null; startTitle();
}
const MENUS = ['title', 'newworld', 'worlds', 'settings', 'credits', 'exitScr', 'help'];
function showMenu(id) { for (const m of MENUS) $(m).classList.toggle('hide', m !== id); }
function latestWorld() { return worldIndex().filter(x => !x.dead).sort((a, b) => (b.played || 0) - (a.played || 0))[0]; }
async function loadWorld(id) {
  let save; try { save = JSON.parse(LS.get('umv_w_' + id)); } catch (er) { save = null; }
  if (!save) { toast('That save could not be read'); return; }
  try { await startWorld({ id: save.id, name: save.name, mode: save.mode, seed: save.seed, seedText: save.seedText, hc: save.hc, mapId: save.mapId, mapJson: save.mapJson, R: settings.dist }, save); } catch (er) { console.error(er); toast('Could not load: ' + er.message); startTitle(); }
}
function renderWorldList() {
  const l = worldIndex(); $('wlNone').classList.toggle('hide', !!l.length);
  const lw = latestWorld(), c = $('bCont'); c.disabled = !lw; c.querySelector('.ml').innerHTML = 'Continue World' + (lw ? `<small>${esc(lw.name)} · ${MODES[lw.mode] ? MODES[lw.mode].name : ''} · Day ${lw.day || 1}</small>` : '<small>No saved world yet</small>');
  $('wlist').innerHTML = l.map(x => `<div class="world"><div class="n"><b>${esc(x.name)}</b><small>${MODES[x.mode] ? MODES[x.mode].name : x.mode}${x.map ? ' · ' + esc(x.map) : ''} · Day ${x.day || 1}${x.seed ? ' · Seed ' + esc(x.seed) : ''}${x.dead ? ' · run ended' : ''} · ${new Date(x.played).toLocaleDateString()}</small></div><button class="btn sm pri" data-play="${x.id}">${x.dead ? 'Spectate' : 'Play'}</button><button class="btn sm" data-del="${x.id}">Delete</button></div>`).join('');
}
function startTitle() {
  game.state = 'title'; game.mode = 'creative'; game.rules = Object.assign({}, MODES.creative.rules, { hostiles: false }); game.map = null;
  clearFlames(); clearComics();
  game.R = MOBILE ? 2 : 3; buildRing(game.R); game.w = new World(strSeed('umv-title-ridge')); game.time = .14; seasonsOff(); clearDrops(); game.rain = 0; game.titleT = 0;
  const [x, z] = findLand(game.w, 0, 0); game.titleC = [x, z]; P.pos.set(x, 40, z);
  showMenu('title'); renderWorldList();
}
let selMode = 'survival';
function setupMenus() {
  $('modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button class="mode ${k === selMode ? 'on' : ''}" data-m="${k}"><b>${m.name}</b><span>${m.desc}</span></button>`).join('');
  $('wMap').innerHTML = Object.entries(ADV_MAPS).map(([k, m]) => `<option value="${k}">${m.name}</option>`).join('') + '<option value="custom">Custom map from JSON below</option>';
  const sync = () => { $('hcOpt').classList.toggle('hide', selMode !== 'hardcore'); $('advOpt').classList.toggle('hide', selMode !== 'adventure'); $('wSeed').disabled = selMode === 'adventure'; $('wSeed').placeholder = selMode === 'adventure' ? 'Set by the map' : ''; };
  $('modes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; selMode = b.dataset.m; [...$('modes').children].forEach(c => c.classList.toggle('on', c.dataset.m === selMode)); sync(); });
  const openNew = (mode) => { if (mode) { selMode = mode; [...$('modes').children].forEach(c => c.classList.toggle('on', c.dataset.m === selMode)); } };
  $('bBuild').onclick = () => { $('bNew').onclick(); openNew('creative'); sync(); $('wName').value = 'Builder world ' + (worldIndex().length + 1); };
  $('bCont').onclick = () => { audioInit(); const lw = latestWorld(); if (lw) loadWorld(lw.id); };
  $('bWorlds').onclick = () => { renderWorldList(); showMenu('worlds'); };
  $('bWorldsBack').onclick = () => showMenu('title');
  $('bSet').onclick = () => { $('tDay').value = settings.dayLen; $('tSeason').value = settings.seasonLen; $('tVol').value = settings.vol; $('tSens').value = settings.sens; $('tDist').value = settings.dist; $('tGrass').value = grassLvl(); showMenu('settings'); };
  $('tGrass').onchange = () => setGrass($('tGrass').value); $('sGrass').onchange = () => setGrass($('sGrass').value);
  $('bSetBack').onclick = () => showMenu('title');
  $('tVol').oninput = () => { settings.vol = +$('tVol').value; AU.vol = settings.vol; $('sVol').value = settings.vol; if (AU.master) AU.master.gain.value = AU.vol; saveSettings(); };
  $('tSens').oninput = () => { settings.sens = +$('tSens').value; saveSettings(); };
  $('tDist').onchange = () => { settings.dist = +$('tDist').value; saveSettings(); };
  $('bCred').onclick = () => showMenu('credits'); $('bCredBack').onclick = () => showMenu('title');
  $('bExit').onclick = () => { showMenu('exitScr'); try { window.close(); } catch (er) { } };
  $('bExitBack').onclick = () => showMenu('title');
  $('bNew').onclick = () => { audioInit(); showMenu('newworld'); $('wName').value = 'World ' + (worldIndex().length + 1); $('wDist').value = settings.dist; $('nwErr').textContent = ''; sync(); };
  $('bBack').onclick = () => showMenu('title');
  $('bHelp').onclick = () => { showMenu('help'); game.helpFrom = 'title'; };
  $('bMap').onclick = bigMapOpen; setupBigMap();
  $('bPHelp').onclick = () => { $('pause').classList.add('hide'); $('help').classList.remove('hide'); game.helpFrom = 'pause'; };
  $('bHelpBack').onclick = () => { $('help').classList.add('hide'); $(game.helpFrom === 'pause' ? 'pause' : 'title').classList.remove('hide'); };
  $('bCreate').onclick = async () => {
    audioInit(); const name = $('wName').value.trim() || 'World'; const R = +$('wDist').value; settings.dist = R; saveSettings();
    const cfg = { id: 'w' + Date.now().toString(36), name, mode: selMode, R, hc: $('wHc').value };
    if (selMode === 'adventure') {
      cfg.mapId = $('wMap').value;
      if (cfg.mapId === 'custom') { try { const m = JSON.parse($('wJson').value || ''); customMap(m, null); cfg.mapJson = m; cfg.seedText = String(m.seed ?? 'custom'); } catch (er) { $('nwErr').textContent = 'That map could not be loaded: ' + er.message; return; } }
      else cfg.seedText = ADV_MAPS[cfg.mapId].seed;
    } else cfg.seedText = $('wSeed').value.trim() || newSeedText();
    if (!cfg.mapId) cfg.seedText = normSeed(cfg.seedText); cfg.seed = seedOf(cfg.seedText);
    try { await startWorld(cfg); } catch (er) { console.error(er); $('loading').classList.add('hide'); $('newworld').classList.remove('hide'); $('nwErr').textContent = 'Could not start: ' + er.message; }
  };
  $('wlist').addEventListener('click', async e => {
    const p = e.target.closest('[data-play]'), d = e.target.closest('[data-del]');
    if (d) { const b = d; if (b.dataset.sure) { deleteWorld(b.dataset.del); renderWorldList(); } else { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; b.classList.add('pri'); } return; }
    if (!p) return; audioInit(); loadWorld(p.dataset.play);
  });
  $('bResume').onclick = resume; $('bSave').onclick = () => saveGame(false); $('bQuit').onclick = () => toTitle(true);
  $('sVol').value = settings.vol; AU.vol = settings.vol; $('sGrass').value = grassLvl();
  $('sMus').value = settings.mus; AU.musVol = settings.mus;
  $('sMus').oninput = () => { settings.mus = +$('sMus').value; AU.musVol = settings.mus; if (AU.mus) AU.mus.gain.value = settings.mus; saveSettings(); };
  $('sVol').oninput = () => { settings.vol = +$('sVol').value; AU.vol = settings.vol; if (AU.master) AU.master.gain.value = AU.vol; saveSettings(); };
  if (PCQ && $('sDist').insertAdjacentHTML) $('sDist').insertAdjacentHTML('beforeend', '<option value="8">Extreme</option><option value="10">Maximum</option>');
  $('sDist').onchange = () => { game.R = +$('sDist').value; settings.dist = game.R; saveSettings(); buildRing(game.R); };
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => { const inWorld = game.state === 'play' || game.state === 'ui' || game.state === 'pause';
    if (document.hidden && inWorld) { hiddenAt = Date.now(); saveGame(true); if (game.state === 'play') pauseGame(); }
    else if (!document.hidden && hiddenAt && inWorld) { catchUp((Date.now() - hiddenAt) / 1000); hiddenAt = 0; } });
  const fillTime = (d, sl) => { $(d).innerHTML = DAY_OPTS.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); $(sl).innerHTML = SEASON_OPTS.map(v => `<option value="${v}">${v} days</option>`).join(''); $(d).value = settings.dayLen; $(sl).value = settings.seasonLen;
    $(d).onchange = () => { settings.dayLen = +$(d).value; game.dayLen = settings.dayLen; saveSettings(); };
    $(sl).onchange = () => { settings.seasonLen = +$(sl).value; SZN.len = settings.seasonLen; SZN.snap = true; saveSettings(); }; };
  fillTime('tDay', 'tSeason'); fillTime('sDay', 'sSeason');
  for (const a of ['tAway', 'sAway']) { $(a).value = String(settings.away); $(a).onchange = () => { settings.away = +$(a).value; for (const b of ['tAway', 'sAway']) $(b).value = String(settings.away); saveSettings(); }; }
}

// ---------- HUD ----------
let capT = 0, hudT = 0, fpsN = 0, fpsT = 0, fps = 0;
const fF = c => settings.units === 'c' ? Math.round(c) : Math.round(c * 9 / 5 + 32), uT = () => settings.units === 'c' ? '°C' : '°F';
let bodyFx = '';
function bodyHUD() {
  const on = R().hunger && !P.spectator, tp = $('tp'); tp.classList.toggle('hide', !on); if (!on) return;
  const t = P.temp, cls = t < 35 ? 'cold' : t < 36.3 ? 'cool' : t > 38.5 ? 'hot' : t > 37.6 ? 'warm' : '';
  tp.className = 'tp ' + cls; tp.innerHTML = `<b>${(settings.units === 'c' ? t : t * 9 / 5 + 32).toFixed(1)}${uT()}</b> body · air ${fF(BODY.air)}${uT()}${BODY.roof && BODY.walls > .75 ? ' · indoors' : BODY.roof ? ' · under a roof' : ''}${cls === 'cold' ? ' · Hypothermia' : cls === 'hot' ? ' · Heat exhaustion' : cls === 'cool' ? ' · Chilly' : cls === 'warm' ? ' · Overheating' : ''}`;
  const c = clamp((36.4 - t) / 3, 0, 1), h = clamp((t - 37.8) / 2.5, 0, 1), fx = c > .02 ? `inset 0 0 ${120 + c * 80}px ${20 + c * 40}px rgba(150,210,255,${(c * .6).toFixed(2)})` : h > .02 ? `inset 0 0 ${120 + h * 80}px ${20 + h * 40}px rgba(255,140,40,${(h * .45).toFixed(2)})` : '';
  if (fx !== bodyFx) { bodyFx = fx; $('bodyfx').style.boxShadow = fx; }
}
let hudNums = '', hudDay = -1, hudXYZ = '';
function updateHUD(dt) {
  if (_invDirty) { _invDirty = false; renderHotbar(); }
  mapTick(dt);
  hudT -= dt; if (hudT > 0) return; hudT = .12;
  const w = game.w;
  $('hp').querySelector('i').style.width = P.hp / 20 * 100 + '%'; $('hu').querySelector('i').style.width = P.hunger / 20 * 100 + '%'; $('st').querySelector('i').style.width = P.stamina + '%'; $('wa').querySelector('i').style.width = P.water / 20 * 100 + '%'; $('wa').classList.toggle('low', P.water <= 4); bodyHUD();
  $('hp').classList.toggle('low', P.hp <= 6); $('hu').classList.toggle('low', P.hunger <= 4);
  const nums = [Math.ceil(P.hp), Math.round(P.hunger), Math.round(P.water), armorPct()];
  if (nums.join() !== hudNums) { hudNums = nums.join(); ['hp', 'hu', 'wa', 'ar'].forEach((k, i) => $(k).querySelector('.n').textContent = nums[i]); $('ar').querySelector('i').style.width = Math.min(100, nums[3] / .8) + '%'; }
  if (game.day !== hudDay || !$('dayTag')) { hudDay = game.day; let d = $('dayTag'); if (!d) { d = document.createElement('div'); d.id = 'dayTag'; $('toasts').appendChild(d); } d.textContent = 'DAY ' + game.day; }
  { // always-on coordinates and facing, so a spot can be written down and found again
    const a = ((-P.yaw / (Math.PI / 4)) % 8 + 8.5) % 8 | 0, f = ['North', 'North-east', 'East', 'South-east', 'South', 'South-west', 'West', 'North-west'][a];
    const t = Math.floor(P.pos.x) + '|' + Math.floor(P.pos.y) + '|' + Math.floor(P.pos.z) + '|' + f;
    if (t !== hudXYZ || !$('coords')) { hudXYZ = t; let e = $('coords'); if (!e) { e = document.createElement('div'); e.id = 'coords'; $('hud').appendChild(e); } const v = t.split('|');
      e.innerHTML = `<span><b>X</b>${v[0]}</span><span><b>Y</b>${v[1]}</span><span><b>Z</b>${v[2]}</span><em>Facing ${f}</em>`; } }
  const hr = (6 + game.time * 24) % 24, hh = Math.floor(hr), mm = Math.floor((hr - hh) * 60);
  const wxw = WEV.kind === 'blizzard' ? 'Blizzard' : game.rain > .3 ? (SZN.cold > .5 ? 'Snow' : game.rain > .75 ? 'Storm' : 'Rain') : '';
  const pills = [`${SEASONS[SZN.idx]} ${(game.day - 1) % SZN.len + 1}/${SZN.len} · Day ${game.day} · ${(hh + 11) % 12 + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}${wxw ? ' · ' + wxw : ''}`, MODES[game.mode].name];
  if (w.layer) pills.push(`Deep layer ${w.layer} · ${w.layer * WH + SEA - Math.floor(P.pos.y)} blocks down`);
  if (P.water <= 4 && R().hunger) pills.push('Thirsty: drink from water or a water vial'); if (P.hunger <= 4 && R().hunger) pills.push('Starving'); if (P.fly) pills.push('Flying');
  if (heldItem() && (heldItem().brush || heldItem().block !== undefined) && P.shape && !heldItem().brush) pills.push('Shape: ' + SHAPES[P.shape]);
  if (heldItem() && heldItem().tool && heldItem().tool.type === 'chisel') pills.push('Carve ' + carveName(carveSize(heldItem())) + (P.chiselMat ? ' · builds ' + BLOCKS[P.chiselMat].name : '') + (heldItem().precise ? (MOBILE ? ' · tap slot to change' : ' · [ ] to change') : ''));
  const hbr = !!(heldItem() && heldItem().brush); if (hbr !== game.hbr) { game.hbr = hbr; for (const el of document.querySelectorAll('.bru')) el.style.display = hbr && MOBILE ? '' : 'none'; }
  if (hbr) pills.push(ITEMS[heldItem().id].name + ' · size ' + P.brush + ((heldItem().brush === 'raise' || heldItem().brush === 'dig') ? ' · detail ' + detailName(DETAIL[P.det]) : '') + ' · ' + BLOCKS[P.brushMat || B.dirt].name);
  $('info').innerHTML = pills.map(p => `<span class="pill">${p}</span>`).join('');
  // compass
  const o = curObj(); let tgt = null; if (o) { if (o.at) tgt = o.at; else if (o.spawn) tgt = o.spawn; else if (o.type === 'brazier') tgt = game.map.braziers[0]; }
  if (!tgt && game.grave && !P.dead) tgt = game.grave;
  if (tgt) { const a = Math.atan2(tgt[0] - P.pos.x, tgt[2] - P.pos.z), rel = a - Math.atan2(-Math.sin(P.yaw), -Math.cos(P.yaw)); $('compass').classList.remove('hide'); $('compass').querySelector('i').style.transform = `rotate(${-rel}rad)`; $('compass').querySelector('span').textContent = Math.round(Math.hypot(tgt[0] - P.pos.x, tgt[2] - P.pos.z)) + ' m'; } else $('compass').classList.add('hide');
  if (game.map) { renderObj(); if (o) checkObj(); }
  if (game.grave && Math.hypot(game.grave[0] - P.pos.x, game.grave[2] - P.pos.z) < 2 && w.get(...game.grave) !== B.chest) game.grave = null;
  if (!$('dbg').classList.contains('hide')) { let tris = 0; for (const m of meshes.values()) tris += m.tris; $('dbg').textContent = `${fps} fps · ${MOBILE ? 'touch' : 'desktop'}\nxyz ${P.pos.x.toFixed(1)} ${P.pos.y.toFixed(1)} ${P.pos.z.toFixed(1)}\nbiome ${w.biomeAt(P.pos.x, P.pos.z)}\nchunks ${w.chunks.size} loaded, ${meshes.size} drawn, ${(tris / 1000).toFixed(0)}k tris\ncreatures ${mobs.length} · lights ${w.lights.size} · carved blocks ${w.micro.size}\nseed ${w.seed}`; }
}

// ---------- main loop ----------
const AMB = { t: 0, fire: 99, bio: 'plains' };
let last = performance.now(), fluidT = 0, regrowT = 0, saveT = 0;
const camPos = new THREE.Vector3();
const tCtl = document.getElementById('touch');
// Auto resolution: lowers the render scale when frames drop and raises it again when there is headroom.
const RES = { max: Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2), min: MOBILE ? .6 : .75, cur: 0, t: 0, n: 0, acc: 0, slow: 0, best: 0, hz: 60, up: 0, cool: 0 };
// frame time, smoothed: heavy frames make the chunk builder and shadows back off so a spike doesn't stack on a spike
const FT = { ema: 16, alt: 0, heavy: false };
function autoRes(dt) {
  if (!RES.cur) RES.cur = RES.max; if (game.state !== 'play' || settings.autoRes === false) { RES.t = 0; RES.acc = 0; RES.n = 0; return; }
  RES.t += dt; RES.acc += dt; RES.n++; if (dt > 1.6 / RES.hz) RES.slow++; if (RES.t < 1.2) return;
  // the screen's own refresh cap (30, 60, 90 or 120) sets the goal, so a phone in low power mode isn't pushed to a blurry picture for nothing
  const f = RES.n / RES.acc, hitch = RES.slow / RES.n; RES.t = 0; RES.acc = 0; RES.n = 0; RES.slow = 0; let nx = RES.cur;
  RES.best = Math.max(RES.best * .99, f); RES.hz = RES.best > 100 ? 120 : RES.best > 72 ? 90 : RES.best > 34 ? 60 : 30;
  const goal = Math.min(RES.hz, 60) * .93; RES.cool--;
  if ((f < goal * .8 || hitch > .12) && RES.cur > RES.min) { nx = Math.max(RES.min, RES.cur - (f < goal * .6 ? .2 : .1)); RES.cool = 3; RES.up = 0; }
  else if (f > goal * .98 && hitch < .03 && RES.cur < RES.max && RES.cool <= 0) { if (++RES.up >= 2) { nx = Math.min(RES.max, RES.cur + .08); RES.up = 0; } }
  else RES.up = 0;
  if (nx !== RES.cur) { RES.cur = nx; renderer.setPixelRatio(nx); onResize(); }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (EDITION === 'pc' && settings.fpsCap > 0) { const iv = 1000 / settings.fpsCap; if (now - capT < iv - 1.5) return; capT = now - capT > 2 * iv ? now : capT + iv; }
  const dt = Math.min(.05, (now - last) / 1000); last = now; UNI.uTime.value = now / 1000;
  FT.ema += (dt * 1000 - FT.ema) * .08; FT.heavy = FT.ema > (MOBILE ? 24 : 19); FT.alt ^= 1; SHQ.every = (MOBILE ? 2 : 1) + (FT.heavy ? 1 : 0);
  fpsN++; fpsT += dt; if (fpsT >= 1) { fps = fpsN; fpsN = 0; fpsT = 0; }
  autoRes(dt);
  try { pollPad(dt); } catch (e) { padErr(e); }
  const tv = game.state === 'play' || game.state === 'spectate' ? '' : 'none'; if (tCtl.style.display !== tv) tCtl.style.display = tv;
  if (!game.w) return;
  const w = game.w, st = game.state;
  if (st === 'title') {
    game.titleT += dt; const [x, z] = game.titleC; stream(x, z, 8);
    const a = game.titleT * .05, top = Math.max(SEA, w.loaded(x, z) ? w.topAt(x, z) : SEA);
    camera.position.set(x + Math.cos(a) * 26, top + 16, z + Math.sin(a) * 26); camera.lookAt(x, top + 2, z);
    game.time = .08 + Math.sin(game.titleT * .02) * .04;
    const s = updateSky(game.time, 0, 0, false, 2); updateWeather(dt, w, camera.position, 0); game.dayF = s.day; hemi.intensity = 1.1; dirL.intensity = .95;
    UNI.uHeld.value = 0; updateParticles(dt); renderShadows(x, top, z); renderFrame(); return;
  }
  if (st === 'loading') { renderFrame(); return; }
  const active = st === 'play' || st === 'ui' || (st === 'dead' && !P.dead);
  let moving = false;
  if (st !== 'pause') {
    // time + weather
    game.time += dt / game.dayLen; if (game.time >= 1) { game.time -= 1; game.day++; const ns = (game.day - 1) % SZN.len === 0; if (ns) toast(SEASONS[Math.floor((game.day - 1) / SZN.len) % 4] + ' begins'); else if (R().hunger) toast('Day ' + game.day); }
    game.rainT -= dt; if (game.rainT <= 0) { game.rainOn = !game.rainOn; game.rainT = game.rainOn ? 90 + Math.random() * 120 : (240 + Math.random() * 360) * [.7, 1.3, .9, .8][SZN.idx]; }
    game.rain += ((game.rainOn ? (PCQ ? RW.lvl : 1) : 0) - game.rain) * Math.min(1, dt * .15);
    if (st === 'play' && !P.dead) moving = updatePlayer(dt) || false;
    else if (P.spectator && st === 'play') moving = updatePlayer(dt) || false;
    if (st === 'play') interact(dt); else { selBox.visible = false; crackMesh.visible = false; }
    updateMobs(dt); updateDrops(dt); updateMachines(dt); if (!P.spectator) spawnTick(dt); chargesTick(dt);
    fluidT += dt; if (game.settleT > 0) { game.settleT--; w.fluidTick(300); } else if (fluidT > .3) { fluidT = 0; w.fluidTick(70); }
    regrowT += dt; if (regrowT > 1) { for (const [k, t] of w.regrow) { if (t - regrowT <= 0) { const [x, y, z] = k.split(',').map(Number); const id = w.get(x, y, z); if (id === B.sapling) { if (w.loaded(x, z)) { growSapling(w, x, y, z); w.regrow.delete(k); } continue; } if (!berrySeason()) continue; if (id === B.bush_empty) w.set(x, y, z, B.berry_bush); w.regrow.delete(k); } else w.regrow.set(k, t - regrowT); } regrowT = 0; }
    saveT += dt; if (settings.autosave !== 0 && saveT > (settings.autosave || 2) * 60) { saveT = 0; if (st === 'play' && !(game.meta.dead && game.meta.hc === 'delete')) saveGame(true); }
    if (game.map) { const o = curObj(); if (o && o.type === 'survive') { game.objState.t = (game.objState.t || 0) + dt; } }
  }
  stream(P.pos.x, P.pos.z, FT.heavy ? 2.5 : MOBILE ? 4 : 6); // the builder backs off when frames run long so moving stays smooth
  // camera
  const sneak = keys.KeyC && !P.fly && st === 'play';
  camPos.set(P.pos.x, P.pos.y + EYE - (sneak ? .14 : 0), P.pos.z);
  camera.position.copy(camPos); camera.rotation.order = 'YXZ'; camera.rotation.set(P.pitch, P.yaw, 0);
  if (P.hurtT > 0) camera.rotation.z = Math.sin(P.hurtT * 30) * .03;
  if (game.shake > 0) { game.shake -= dt; camera.position.x += (Math.random() - .5) * game.shake * .3; camera.position.y += (Math.random() - .5) * game.shake * .3; }
  if (P.dead && !P.spectator) { camera.position.y -= 1.2; camera.rotation.z = .6; }
  // lighting / sky
  const cx = Math.floor(camPos.x), cy = Math.floor(camPos.y), cz = Math.floor(camPos.z);
  const skyHere = w.loaded(cx, cz) ? w.skyAt(cx, cy, cz) : 1, under = clamp((.5 - skyHere) * 2.2, 0, 1) * (cy < SEA + 6 ? 1 : .5);
  const camB = w.get(cx, cy, cz), inWater = isLiquid(camB) ? (BLOCKS[camB].lava ? 2 : 1) : 0;
  updateSeason(dt); const s = updateSky(skyTime(game.time), game.rain, under, inWater, game.R); updateWeather(dt, w, camPos, under); farTick(w, camPos, s.day); applyFlash(under); game.dayF = s.day; game.dayL = s.day * (1 - game.rain * .3);
  hemi.intensity = 1.1; dirL.intensity = .95;
  updateRain(dt, under > .5 ? 0 : game.rain, camPos);
  const it = heldItem(), lt = s => { const d = s && ITEMS[s.id]; return d && d.block !== undefined && BLOCKS[d.block] ? BLOCKS[d.block].light : 0; }, hl = Math.max(it && it.block !== undefined && BLOCKS[it.block] ? BLOCKS[it.block].light : 0, lt(P.off)); UNI.uMin.value = P.fx.night ? .45 : .03;
  UNI.uHeld.value = hl && !P.spectator ? hl / 15 : 0; UNI.uHeldPos.value.copy(camPos); UNI.uPlayer.value.set(P.pos.x, P.dead || P.spectator ? -999 : P.pos.y, P.pos.z);
  $('water').classList.toggle('hide', !inWater);
  const lightHere = Math.max(skyHere * (.15 + .85 * game.dayL), w.blockLightAt(camPos.x, camPos.y, camPos.z), UNI.uHeld.value);
  vm.visible = !P.spectator && !(P.dead && !P.spectator); updateViewModel(dt, moving && P.onGround, clamp(lightHere * 1.2, .15, 1));
  updateParticles(dt); updateFlames(dt); updateComics(dt);
  fxLeaves(dt, camPos);
  AMB.t -= dt; if (AMB.t <= 0) { AMB.t = .5; AMB.fire = 99; AMB.bio = w.biomeAt(P.pos.x, P.pos.z); for (const l of w.lights.values()) { const id = w.get(Math.floor(l.x), Math.floor(l.y), Math.floor(l.z)); if (id === B.campfire || id === B.brazier_lit || id === B.cooking_pot_lit || id === B.torch) { const d = Math.hypot(l.x - P.pos.x, l.y - P.pos.y - 1, l.z - P.pos.z) * (id === B.torch ? 2.2 : 1); if (d < AMB.fire) AMB.fire = d; } } }
  ambience(dt, { under: under > .5, y: P.pos.y, rain: game.rain, inWater, day: s.day, bio: AMB.bio, fire: AMB.fire });
  if (st === 'play' || st === 'ui') updateHUD(dt);
  edgeMats(camPos.x, camPos.z);
  const fw = SHQ.half * .45; renderShadows(camPos.x - Math.sin(P.yaw) * fw, camPos.y, camPos.z - Math.cos(P.yaw) * fw);
  BLOOM.on = !(RES.cur && RES.cur <= RES.min + .05); // a device already at its lowest resolution skips bloom to stay smooth
  renderFrame();
}

// ---------- boot ----------
function boot() {
  if (EDITION === 'pc') { document.title += ' · PC'; const v = document.querySelector('.mver'); if (v) v.textContent = 'PC build · progress saves in this browser'; }
  try { buildArt(); initRenderer(); initWeather(); genInit(); } catch (e) { console.error(e); document.body.insertAdjacentHTML('beforeend', '<div class="screen"><div class="tab"><h2>This device could not start the 3D view</h2><p class="sub">The game needs WebGL. Try another browser or turn on hardware acceleration.</p></div></div>'); return; }
  try { tpBoot(); } catch (e) { console.error(e); }
  // a shapeless recipe that needs more than 4 items can't fit the 2 by 2 bag grid: it belongs at a workbench
  for (const r of RECIPES) if (r.st === 'hand' && r.ins.reduce((a, [, n]) => a + n, 0) > 4) r.st = 'bench';
  setupInput(); setupInvUI(); setupMenus(); startTitle();
  requestAnimationFrame(frame);
  window.__umv = { game, P, mobs, B, I, ITEMS, BLOCKS, RECIPES, saveGame, startWorld, give, raycast, breakBlock, place, explode, spawnMob, meshes, MOBDEF, objProgress, curObj, useAction };
}
boot();
