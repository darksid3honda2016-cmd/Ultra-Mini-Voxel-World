// Structure import (PC edition only). Players build structures from a JSON file made by a Python script,
// Claude or ChatGPT. L opens the Structures menu, U undoes the last build. The game only ever reads JSON:
// it never runs .py files or any other code from a structure file.
if (EDITION === 'pc' && !MOBILE) (function () {
  const MAX_BLOCKS = 20000, MAX_SPAN = 96, MAX_TEXT = 2e6, UNDO_KEEP = 5, LS = 'umvStructures';
  const NO_PLACE = new Set(['bedrock', 'water', 'flow', 'lava', 'lflow', 'wildfire', 'micro']);
  const KEEP = new Set(['chest', 'barrel', 'crate', 'micro', 'bedrock']);
  const ALIAS = { cobblestone: 'cobble', oak_planks: 'planks', wood_planks: 'planks', wooden_planks: 'planks', wood: 'planks', spruce_planks: 'dark_planks',
    oak_log: 'log', wood_log: 'log', spruce_log: 'pine_log', stone_brick: 'stone_bricks', bricks: 'brick', oak_leaves: 'leaves', glass_block: 'glass',
    empty: 'air', none: 'air', grass_block: 'grass', torchlight: 'torch', lamp: 'lantern', mossy_cobblestone: 'moss_stone', snow_block: 'packed_snow' };
  const SAMPLES = [
    { name: 'Sample: starter hut', text: JSON.stringify({ name: 'Starter hut', boxes: [
      { from: [-2, -1, 0], to: [2, -1, 4], b: 'cobble' }, { from: [-2, 0, 0], to: [2, 2, 4], b: 'planks', hollow: true },
      { from: [-2, 3, 0], to: [2, 3, 4], b: 'thatch' }, { from: [0, 0, 0], to: [0, 1, 0], b: 'air' }, { from: [-2, 1, 2], to: [-2, 1, 2], b: 'glass' },
      { from: [2, 1, 2], to: [2, 1, 2], b: 'glass' }], blocks: [{ x: 0, y: 2, z: 1, b: 'torch' }] }) },
    { name: 'Sample: stone watch tower', text: JSON.stringify({ name: 'Stone watch tower', boxes: [
      { from: [-2, -1, 0], to: [2, 7, 4], b: 'stone_bricks', hollow: true }, { from: [0, 0, 0], to: [0, 1, 0], b: 'air' },
      { from: [-3, 8, -1], to: [3, 8, 5], b: 'dark_planks' }, { from: [-3, 9, -1], to: [3, 9, 5], b: 'palisade', hollow: true },
      { from: [-3, 10, -1], to: [3, 10, 5], b: 'air' }, { from: [0, 0, 2], to: [0, 8, 2], b: 'log' }], blocks: [[0, 9, 2, 'lantern']] }) }];
  const S = { prev: null, undo: [], open: false };
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const blockNames = () => BLOCKS.filter(b => !NO_PLACE.has(b.key)).map(b => b.key);
  const resolve = n => { if (typeof n !== 'string') return -1; let k = n.trim().toLowerCase().replace(/^minecraft:/, '').replace(/[\s-]+/g, '_'); if (ALIAS[k]) k = ALIAS[k];
    if (!(k in B) && (k + '_0') in B) k += '_0'; return (k in B) && !NO_PLACE.has(k) ? B[k] : -1; };

  // Parse a structure text into a list of cells [x, y, z, blockId]. Accepts plain JSON, or JSON inside a ``` code fence as AI chats reply.
  function parse(text) {
    if (typeof text !== 'string' || !text.trim()) throw new Error('The file is empty');
    if (text.length > MAX_TEXT) throw new Error('The file is too big (over 2 MB)');
    let t = text.replace(/```[a-z]*\s*/gi, '').trim(); const a = t.search(/[\[{]/), z = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (a < 0 || z < a) throw new Error('No JSON found. The file should start with { or ['); t = t.slice(a, z + 1);
    let d; try { d = JSON.parse(t); } catch (e) { throw new Error('This is not valid JSON: ' + e.message); }
    if (Array.isArray(d)) d = { blocks: d };
    if (!d || typeof d !== 'object') throw new Error('The file should be a JSON object with "blocks" or "boxes"');
    const cells = new Map(), bad = new Set(), num = v => { const n = Math.round(+v); if (!isFinite(n) || Math.abs(n) > 512) throw new Error('A position is not a number or is too far out: ' + v); return n; };
    const put = (x, y, z, id) => { cells.set(x + ',' + y + ',' + z, [x, y, z, id]); if (cells.size > MAX_BLOCKS) throw new Error('Too many blocks. The limit is ' + MAX_BLOCKS); };
    for (const bx of Array.isArray(d.boxes) ? d.boxes : []) {
      const id = resolve(bx.b || bx.block); if (id < 0) { bad.add(String(bx.b || bx.block)); continue; }
      if (!Array.isArray(bx.from) || !Array.isArray(bx.to)) throw new Error('Each box needs "from": [x, y, z] and "to": [x, y, z]');
      const lo = [0, 1, 2].map(i => Math.min(num(bx.from[i]), num(bx.to[i]))), hi = [0, 1, 2].map(i => Math.max(num(bx.from[i]), num(bx.to[i])));
      if (hi.some((h, i) => h - lo[i] >= MAX_SPAN)) throw new Error('A box is bigger than ' + MAX_SPAN + ' blocks on a side');
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++)
        if (!bx.hollow || x === lo[0] || x === hi[0] || y === lo[1] || y === hi[1] || z === lo[2] || z === hi[2]) put(x, y, z, id);
    }
    for (const c of Array.isArray(d.blocks) ? d.blocks : []) {
      const v = Array.isArray(c) ? { x: c[0], y: c[1], z: c[2], b: c[3] } : c || {}; const id = resolve(v.b || v.block || v.name);
      if (id < 0) { bad.add(String(v.b || v.block || v.name)); continue; } put(num(v.x), num(v.y), num(v.z), id);
    }
    const list = [...cells.values()]; if (!list.length) throw new Error(bad.size ? 'None of the block names are in the game: ' + [...bad].slice(0, 6).join(', ') : 'The file has no "blocks" or "boxes"');
    const lo = [0, 1, 2].map(i => Math.min(...list.map(c => c[i]))), hi = [0, 1, 2].map(i => Math.max(...list.map(c => c[i])));
    if (hi.some((h, i) => h - lo[i] >= MAX_SPAN)) throw new Error('The structure is bigger than ' + MAX_SPAN + ' blocks on a side');
    return { name: String(d.name || 'Structure').slice(0, 60), cells: list, bad: [...bad], lo, hi };
  }

  // Structure-space x (right), z (away from you) are turned by rot, then laid out in front of the player.
  function layout(p) {
    const s = p.s, q = p.rot, f = Math.abs(Math.sin(P.yaw)) > Math.abs(Math.cos(P.yaw)) ? [-Math.sign(Math.sin(P.yaw)), 0] : [0, -Math.sign(Math.cos(P.yaw))];
    const r = [-f[1], f[0]], tr = (x, z) => q === 0 ? [x, z] : q === 1 ? [-z, x] : q === 2 ? [-x, -z] : [z, -x];
    let mnx = 1e9, mxx = -1e9, mnz = 1e9; for (const c of s.cells) { const [a, b] = tr(c[0], c[2]); mnx = Math.min(mnx, a); mxx = Math.max(mxx, a); mnz = Math.min(mnz, b); }
    const cx = Math.round((mnx + mxx) / 2), ox = Math.floor(P.pos.x) + f[0] * 3, oy = Math.floor(P.pos.y + .01) + p.ny, oz = Math.floor(P.pos.z) + f[1] * 3;
    return s.cells.map(c => { let [a, b] = tr(c[0], c[2]); a += -cx + p.nx; b += -mnz + p.nz; return [ox + a * r[0] + b * f[0], oy + c[1], oz + a * r[1] + b * f[1], c[3]]; });
  }
  const tint = id => { const h = (id * 0.6180339) % 1; return new THREE.Color().setHSL(h, .55, BLOCKS[id].key === 'air' ? .9 : .55); };
  function showPreview(s) {
    hidePreview(); const geo = new THREE.BoxGeometry(1.02, 1.02, 1.02), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .38, depthWrite: false });
    const m = new THREE.InstancedMesh(geo, mat, s.cells.length); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
    S.prev = { s, mesh: m, rot: 0, nx: 0, ny: 0, nz: 0, key: '' }; s.cells.forEach((c, i) => m.setColorAt(i, tint(c[3])));
    $('structHud').classList.remove('hide'); $('structHud').innerHTML = '<b>' + esc(s.name) + '</b> (' + s.cells.length + ' blocks)<br><kbd>Enter</kbd> build &nbsp;<kbd>R</kbd> turn &nbsp;<kbd>Arrows</kbd> move &nbsp;<kbd>PgUp/PgDn</kbd> up/down &nbsp;<kbd>Esc</kbd> cancel<br>Walk and look to move it.';
  }
  function hidePreview() { if (!S.prev) return; scene.remove(S.prev.mesh); S.prev.mesh.geometry.dispose(); S.prev.mesh.material.dispose(); S.prev = null; $('structHud').classList.add('hide'); }
  const M4 = new THREE.Matrix4();
  function tickPreview() {
    const p = S.prev; if (!p) return; const key = [Math.floor(P.pos.x), Math.floor(P.pos.y + .01), Math.floor(P.pos.z), Math.round(P.yaw / 1.5708), p.rot, p.nx, p.ny, p.nz].join();
    if (key === p.key) return; p.key = key; p.at = layout(p);
    p.at.forEach((c, i) => { M4.makeTranslation(c[0] + .5, c[1] + .5, c[2] + .5); p.mesh.setMatrixAt(i, M4); }); p.mesh.instanceMatrix.needsUpdate = true; if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
  }

  // Survival places only into air, plants and snow cover, and takes the blocks from the bag. Creative replaces anything except chests and protected spots.
  function build() {
    const p = S.prev; if (!p) return; tickPreview(); const w = game.w, free = R().unlimited, todo = [], need = new Map();
    for (const [x, y, z, id] of p.at) {
      const cur = w.get(x, y, z); if (cur === id || cur === undefined || KEEP.has(BLOCKS[cur].key) || !canEdit(x, y, z, true)) continue;
      if (!free && (id === B.air || !(cur === B.air || BLOCKS[cur].shape === 'cross' || cur === B.flow))) continue;
      todo.push([x, y, z, id, cur]); if (!free && id !== B.air) { const it = I[BLOCKS[id].key]; need.set(it, (need.get(it) || 0) + 1); }
    }
    if (!todo.length) { toast('Nothing to build here. The spot is already filled or protected'); return; }
    if (!free) { const miss = [...need].filter(([it, n]) => countItem(it) < n).map(([it, n]) => (n - countItem(it)) + ' ' + ITEMS[it].name);
      if (miss.length) { toast('Missing: ' + miss.slice(0, 4).join(', ') + (miss.length > 4 ? ' and more' : '')); return; }
      for (const [it, n0] of need) { let n = n0; for (let i = 0; i < P.inv.length && n; i++) { const s = P.inv[i]; if (s && s.id === it) { const t = Math.min(n, s.n); s.n -= t; n -= t; if (!s.n) P.inv[i] = null; } } } invDirty(); }
    const done = []; for (const [x, y, z, id, cur] of todo) if (w.set(x, y, z, id)) done.push([x, y, z, cur, id]);
    S.undo.push({ name: p.s.name, cells: done, free }); if (S.undo.length > UNDO_KEEP) S.undo.shift();
    toast('Built ' + p.s.name + ' (' + done.length + ' blocks). Press U to undo'); try { sfx('place'); } catch (e) { } hidePreview();
  }
  // Undo puts back only blocks that are still exactly what the build placed, so nothing outside the build or changed since is touched.
  function undo() {
    const u = S.undo.pop(); if (!u) { toast('No structure to undo'); return; } const w = game.w; let n = 0;
    for (const [x, y, z, old, id] of u.cells) if (w.get(x, y, z) === id && w.set(x, y, z, old)) { n++; if (!u.free && id !== B.air) give(I[BLOCKS[id].key], 1, true); }
    toast('Undid ' + u.name + ' (' + n + ' blocks)');
  }

  // Saved structures: pasted or imported ones live in this browser's storage; in the Windows app the structures folder next to the game is read too.
  const saved = () => { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } };
  const store = l => { try { localStorage.setItem(LS, JSON.stringify(l)); return true; } catch (e) { toast('Could not save it: browser storage is full'); return false; } };
  function addSaved(name, text) { const s = parse(text); const l = saved().filter(e => e.name !== (name || s.name)); l.unshift({ name: name || s.name, text, at: Date.now() }); store(l.slice(0, 60)); return s; }
  async function listAll() {
    let disk = []; try { if (window.umvStructs) disk = (await window.umvStructs.list()).map(e => ({ name: e.name, text: e.text, src: 'folder' })); } catch (e) { }
    return [...disk, ...saved().map(e => Object.assign({ src: 'saved' }, e)), ...SAMPLES.map(e => Object.assign({ src: 'sample' }, e))];
  }
  function prompt() {
    return 'Make a structure for my voxel game Ultra Mini Voxel World. Reply with only JSON in this format:\n' +
      '{"name": "Short name", "boxes": [{"from": [x, y, z], "to": [x, y, z], "b": "block_name", "hollow": false}], "blocks": [{"x": 0, "y": 0, "z": 0, "b": "block_name"}]}\n' +
      'Rules: one unit is one block. x goes left to right, y goes up (y 0 is the ground the player stands on, y -1 is the floor layer), z goes away from the player. ' +
      'Boxes fill every block between from and to; "hollow": true makes only the shell (good for rooms and walls). Later entries overwrite earlier ones, so carve doors and windows with "air" after the walls. ' +
      'Use boxes for big parts and blocks for details. At most ' + MAX_BLOCKS + ' blocks and ' + MAX_SPAN + ' blocks on any side. Use only these block names:\n' + blockNames().join(', ') + '\n\nWhat to build: ';
  }
  async function copy(t, what) { try { await navigator.clipboard.writeText(t); toast(what + ' copied'); } catch (e) { $('stText').value = t; toast('Copy it from the box'); } }

  function ui() {
    let el = $('structs'); if (el) return el;
    el = document.createElement('div'); el.id = 'structs'; el.className = 'screen hide';
    el.innerHTML = `<div class="tab" style="max-width:720px;max-height:92vh;overflow:auto"><h2>Structures</h2>
      <p class="note">Build things made with Python, Claude or ChatGPT. Pick one to see a see-through preview in front of you, then press <b>Enter</b> to build it. <b>U</b> undoes your last build. In Survival it uses blocks from your bag and only fills empty space.</p>
      <div id="stList" style="display:flex;flex-direction:column;gap:6px;margin:10px 0"></div>
      <h3 style="margin:12px 0 6px">Add one</h3>
      <textarea id="stText" placeholder="Paste structure JSON here, straight from Claude or ChatGPT"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn pri" id="stPaste">Preview pasted</button><button class="btn" id="stSave">Save pasted</button><button class="btn" id="stFile">Import .json files</button>${window.umvStructs ? '<button class="btn" id="stFolder">Open structures folder</button>' : ''}</div>
      <p class="note" id="stMsg" style="min-height:1.2em"></p>
      <h3 style="margin:12px 0 6px">Make one with AI or Python</h3>
      <p class="note">1. Press <b>Copy AI prompt</b>, paste it into Claude or ChatGPT and add what you want at the end, like "a two-floor stone house with a balcony". 2. Copy its reply, paste it in the box above and press Preview. A Python script can write the same JSON to a .json file${window.umvStructs ? ' in the structures folder next to the game' : ''}; the game reads the file and never runs the script. The full guide is in structures/README.md.</p>
      <div class="row" style="margin-top:8px"><button class="btn" id="stPrompt">Copy AI prompt</button><button class="btn" id="stNames">Copy block names</button><button class="btn" id="stUndo">Undo last build</button><button class="btn" id="stClose">Close (L)</button></div>
      <input type="file" id="stInput" accept=".json,.txt,application/json" multiple class="hide"></div>`;
    document.body.appendChild(el);
    const hud = document.createElement('div'); hud.id = 'structHud'; hud.className = 'hide';
    hud.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);background:rgba(20,18,15,.86);border:2px solid var(--edge);border-radius:10px;padding:8px 14px;font-size:13px;text-align:center;pointer-events:none;z-index:30;line-height:1.7';
    document.body.appendChild(hud);
    const msg = t => { $('stMsg').textContent = t; };
    $('stClose').onclick = close; $('stUndo').onclick = () => { close(); undo(); };
    $('stPrompt').onclick = () => copy(prompt(), 'AI prompt'); $('stNames').onclick = () => copy(blockNames().join(', '), 'Block names');
    $('stPaste').onclick = () => { try { const s = parse($('stText').value); close(); showPreview(s); if (s.bad.length) toast('Skipped unknown blocks: ' + s.bad.slice(0, 4).join(', ')); } catch (e) { msg(e.message); } };
    $('stSave').onclick = () => { try { const s = addSaved(null, $('stText').value); msg('Saved ' + s.name + '.'); render(); } catch (e) { msg(e.message); } };
    $('stFile').onclick = () => $('stInput').click();
    $('stInput').onchange = async e => { let ok = 0; for (const f of e.target.files) { try { addSaved(f.name.replace(/\.(json|txt)$/i, ''), await f.text()); ok++; } catch (er) { msg(f.name + ': ' + er.message); } } e.target.value = ''; if (ok) { msg('Imported ' + ok + ' file' + (ok > 1 ? 's' : '') + '.'); render(); } };
    if ($('stFolder')) $('stFolder').onclick = () => window.umvStructs.openFolder();
    return el;
  }
  async function render() {
    const box = $('stList'), l = await listAll(); box.innerHTML = '';
    for (const e of l) {
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;align-items:center;background:rgba(0,0,0,.25);border-radius:8px;padding:6px 10px';
      let info = ''; try { info = parse(e.text).cells.length + ' blocks'; } catch (er) { info = 'Problem: ' + er.message; }
      row.innerHTML = `<div style="flex:1;min-width:0"><b>${esc(e.name)}</b><div class="note">${e.src === 'folder' ? 'Structures folder' : e.src === 'sample' ? 'Built in' : 'Saved'} · ${esc(info)}</div></div><button class="btn pri" data-a="b">Preview</button>${e.src === 'saved' ? '<button class="btn" data-a="d">Remove</button>' : ''}`;
      row.querySelector('[data-a=b]').onclick = () => { try { const s = parse(e.text); close(); showPreview(s); } catch (er) { $('stMsg').textContent = er.message; } };
      const d = row.querySelector('[data-a=d]'); if (d) d.onclick = () => { if (confirm('Remove ' + e.name + ' from your saved structures?')) { store(saved().filter(x => x.name !== e.name)); render(); } };
      box.appendChild(row);
    }
  }
  function open() { ui(); hidePreview(); S.open = true; game.state = 'structs'; if (document.pointerLockElement) document.exitPointerLock(); mouse.l = mouse.r = false; $('structs').classList.remove('hide'); $('stMsg').textContent = ''; render(); }
  function close() { if (!S.open) return; S.open = false; $('structs').classList.add('hide'); game.state = 'play'; }

  // Keys: capture phase so R, arrows and Esc steer the preview instead of their usual jobs while it is up.
  addEventListener('keydown', e => {
    if (!game.w) return; const typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    if (S.open) { if (e.code === 'Escape' || (e.code === 'KeyL' && !typing)) { e.preventDefault(); e.stopImmediatePropagation(); close(); } return; }
    if (game.state !== 'play' || typing) return;
    const p = S.prev, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (p) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { stop(); build(); return; }
      if (e.code === 'Escape') { stop(); hidePreview(); toast('Structure preview closed'); return; }
      if (e.code === 'KeyR') { stop(); p.rot = (p.rot + 1) % 4; return; }
      const mv = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 0, 1], ArrowDown: [0, 0, -1], PageUp: [0, 1, 0], PageDown: [0, -1, 0] }[e.code];
      if (mv) { stop(); p.nx += mv[0]; p.ny += mv[1]; p.nz += mv[2]; return; }
    }
    if (e.code === 'KeyL') { stop(); open(); } else if (e.code === 'KeyU') { stop(); undo(); }
  }, true);
  const _stUp = updatePlayer; updatePlayer = function (dt) { const r = _stUp.apply(this, arguments); tickPreview(); return r; };
  const _stStart = startWorld; startWorld = function () { hidePreview(); S.undo = []; return _stStart.apply(this, arguments); };
  // Drop .json files on the game window to save them.
  addEventListener('dragover', e => { if (game.w && e.dataTransfer && [...e.dataTransfer.items].some(i => i.kind === 'file')) e.preventDefault(); });
  addEventListener('drop', async e => { if (!game.w || !e.dataTransfer || !e.dataTransfer.files.length) return; e.preventDefault(); let ok = 0;
    for (const f of e.dataTransfer.files) if (/\.(json|txt)$/i.test(f.name)) { try { addSaved(f.name.replace(/\.(json|txt)$/i, ''), await f.text()); ok++; } catch (er) { toast(f.name + ': ' + er.message); } }
    if (ok) toast('Saved ' + ok + ' structure' + (ok > 1 ? 's' : '') + '. Press L to build'); });
  // Controls screen and pause menu entries.
  addEventListener('load', () => {
    const k = document.querySelector('#help .keys'); if (k) k.insertAdjacentHTML('beforeend', '<kbd>L</kbd><span>Structures: build something made with Python, Claude or ChatGPT. Pick one, then Enter builds, R turns, arrows and PgUp/PgDn move, Esc cancels.</span><kbd>U</kbd><span>Undo your last structure build.</span>');
    const b = $('bMap'); if (b) { const s = document.createElement('button'); s.className = 'btn'; s.id = 'bStructs'; s.textContent = 'Structures (L)'; s.onclick = () => { $('pause').classList.add('hide'); game.state = 'play'; open(); }; b.after(s); }
  });
  window.umvStructParse = parse;
})();
