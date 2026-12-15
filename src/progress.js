
// ---------- progress: tool tiers, skills, journal and fishing ----------
const SKN = { mine: 'Mining', wood: 'Woodcutting', farm: 'Farming', combat: 'Combat', tame: 'Taming' };
const SKP = { mine: '% faster mining', wood: '% faster chopping', farm: '% chance of extra wheat', combat: '% melee damage', tame: ' pet healing' };
function newSkills() { return { mine: 0, wood: 0, farm: 0, combat: 0, tame: 0 }; }
function skLvl(k) { return Math.min(20, Math.floor(Math.sqrt(((P.skills || {})[k] || 0) / 10))); }
function skPerk(k) { const L = skLvl(k); return k === 'mine' || k === 'wood' ? L * 3 : k === 'farm' ? L * 4 : k === 'combat' ? Math.round(L * 2.5) : L ? '+' + (L * .1).toFixed(1) + '/s' : 0; }
function progOn() { return game.mode === 'survival' || game.mode === 'hardcore'; }
function gainXP(k, n) {
  if (!progOn() || !P.skills || P.spectator) return; const a = skLvl(k); P.skills[k] += n; const b = skLvl(k);
  if (b > a) { const pk = skPerk(k); toast(SKN[k] + ' level ' + b + ' · ' + (typeof pk === 'string' ? pk : '+' + pk) + SKP[k]); sfx('win'); if (b >= 10) jrMile('skill10'); }
}

// tools: the hammer breaks building blocks fast, mining and woodcutting levels speed up breaking
const _pBT = breakTime;
breakTime = function (id) {
  let r = _pBT(id); if (typeof r !== 'object') return r;
  const b = BLOCKS[id], t = heldItem() && heldItem().tool;
  if (t && t.type === 'hammer' && !b.natural && (b.tool === 'pick' || b.tool === 'axe') && b.shape !== 'cross') r = { t: Math.max(.05, b.hard / t.power), ok: b.tier === 0 || t.tier >= b.tier };
  const sk = b.tool === 'pick' || b.tool === 'shovel' ? 'mine' : b.tool === 'axe' ? 'wood' : null;
  if (sk && progOn()) r.t = Math.max(.05, r.t / (1 + skLvl(sk) * .03));
  return r;
};
let _brk = null, _bbIn = 0;
const _pBD = blockDrops;
blockDrops = function (id, x, y, z) {
  const out = _pBD(id, x, y, z), k = BLOCKS[id].key, t = _brk && _brk.t;
  if ((k === 'leaves' || k === 'pine_leaves' || k === 'jungle_leaves') && t && t.type === 'shears') return [[k, 1], ['stick', 1 + (Math.random() < .5 ? 1 : 0)]];
  if (k === 'wheat_3') { if (Math.random() < skLvl('farm') * .04) out.push(['wheat', 1]); if (t && t.type === 'sickle') out.push(['wheat', 1]); }
  return out;
};
const isPlant = id => { const b = BLOCKS[id]; return b.shape === 'cross' && id !== B.torch && !(id >= B.wheat_0 && id <= B.wheat_2); };
const _pBB = breakBlock;
breakBlock = function (h, ok) {
  const w = game.w, it = heldItem(), t = it && it.tool, id = h.id, b = BLOCKS[id];
  _brk = { t }; const r = _pBB(h, ok); _brk = null;
  if (w.get(h.x, h.y, h.z) === id || _bbIn) return r; // refused, or part of a scythe sweep
  const k = b.key;
  if (ok !== false && !R().unlimited) {
    if (b.tool === 'pick' || b.tool === 'shovel') gainXP('mine', /_ore$/.test(k) ? 4 : b.tool === 'pick' ? 1 : .4);
    else if (b.tool === 'axe') gainXP('wood', /log/.test(k) ? 2 : .5);
    if (k === 'wheat_3') { gainXP('farm', 3); jrMile('wheat'); }
  }
  if (!t) return r;
  if (t.type === 'hammer' && !b.natural && (b.tool === 'pick' || b.tool === 'axe')) wearTool();
  else if (t.type === 'shears' && (k === 'leaves' || k === 'pine_leaves' || k === 'jungle_leaves')) wearTool();
  else if (t.type === 'scythe' && isPlant(id)) {
    const rr = t.tier >= 3 ? 2 : 1; _bbIn = 1;
    for (let dx = -rr; dx <= rr; dx++) for (let dz = -rr; dz <= rr; dz++) for (let dy = -1; dy <= 1; dy++) {
      const x = h.x + dx, y = h.y + dy, z = h.z + dz, id2 = w.get(x, y, z);
      if ((dx || dy || dz) && isPlant(id2) && canEdit(x, y, z)) _brk = { t }, _pBB({ x, y, z, id: id2 }, true), _brk = null;
    }
    _bbIn = 0; wearTool();
  } else if (t.type === 'sickle' && id === B.wheat_3) {
    const s = w.get(h.x, h.y - 1, h.z); if ((s === B.farmland || s === B.farmland_wet) && w.get(h.x, h.y, h.z) === B.air) { w.set(h.x, h.y, h.z, B.wheat_0); addCrop(h.x, h.y, h.z); }
    wearTool();
  }
  return r;
};
// the hoe tills a patch of ground at once
const _pFU = farmUse;
farmUse = function (h, it) {
  const t = it && it.tool, w = game.w;
  if (t && t.type === 'hoe' && (h.id === B.grass || h.id === B.dirt || h.id === B.farmland)) {
    const rr = t.tier >= 4 ? 2 : 1; let n = 0;
    for (let dx = -rr; dx <= rr; dx++) for (let dz = -rr; dz <= rr; dz++) {
      const x = h.x + dx, z = h.z + dz, id = w.get(x, h.y, z);
      if ((id === B.grass || id === B.dirt) && w.get(x, h.y + 1, z) === B.air && canEdit(x, h.y, z, true)) { w.set(x, h.y, z, waterNear(w, x, h.y, z) ? B.farmland_wet : B.farmland); n++; }
    }
    if (n) { sfx('dig', 'shovel'); vm.userData.swing = 1; vm.userData.calm = .5; wearTool(); gainXP('farm', .3 * n); return true; }
  }
  const pre = it && it.key === 'wheat_seeds', r = _pFU(h, it); if (r && pre) gainXP('farm', .5); return r;
};
// combat: the combat level adds damage, kills give experience, the knife skins extra hide and meat
let _pAtk = false;
const _pAM = attackMob; attackMob = function (e) { _pAtk = true; try { return _pAM(e); } finally { _pAtk = false; } };
const _pHM = hurtMob;
hurtMob = function (e, dmg, from) {
  if (_pAtk && game.mode !== 'creative') { dmg *= 1 + skLvl('combat') * .025; if (MOBDEF[e.type] && MOBDEF[e.type].kind !== 'passive') gainXP('combat', Math.min(dmg, Math.max(0, e.hp)) * .5); }
  return _pHM(e, dmg, from);
};
const _pKM = killMob;
killMob = function (e, byPlayer) {
  const d = MOBDEF[e.type];
  if (byPlayer && d) {
    const t = heldItem() && heldItem().tool;
    if (t && t.type === 'knife') for (const [k] of d.drops || []) if (/hide|meat|pelt|leather/.test(k) && I[k] !== undefined) spawnDrop(e.pos.x, e.pos.y + .5, e.pos.z, I[k], 1 + (t.tier >= 3 && Math.random() < .5 ? 1 : 0), 0, true);
    gainXP('combat', d.kind === 'passive' ? 1 : 4 + (d.hp || 10) / 4);
    if (d.boss) jrMile('crypt');
  }
  return _pKM(e, byPlayer);
};
const _pSM = spawnMob; spawnMob = function (type, x, y, z, opt = {}) { const e = _pSM(type, x, y, z, opt); if (e && opt.tame) e._jr = 1; return e; };

// ---------- journal: a first-hour quest chain, then milestones ----------
const QUESTS = [
  { t: 'Gather wood', d: 'Punch a tree for logs.', ok: () => P.known.has(I.log), rw: [['stick', 4]] },
  { t: 'Make a workbench', d: 'Turn logs into planks, then planks into a workbench.', ok: () => P.known.has(I.workbench), rw: [['flint', 2]] },
  { t: 'Make a flint pickaxe', d: 'Flint comes from gravel. Craft the pick by hand.', ok: () => P.known.has(I.flint_pick), rw: [['torch', 4]] },
  { t: 'Light a campfire', d: 'Build a campfire and place it.', ok: () => P.known.has(I.campfire), rw: [['raw_meat', 2]] },
  { t: 'Cook some meat', d: 'Put raw meat on the campfire.', ok: () => P.known.has(I.cooked_meat), rw: [['berries', 4]] },
  { t: 'Make a stone pickaxe', d: 'Mine stone and craft a better pick.', ok: () => P.known.has(I.stone_pick), rw: [['torch', 4]] },
  { t: 'Build a shelter', d: 'Lay a stone foundation for your base.', ok: () => P.known.has(I.foundation), rw: [['cooked_meat', 3]] },
  { t: 'Smelt copper', d: 'Mine copper ore and smelt it in a forge.', ok: () => P.known.has(I.copper_ingot), rw: [['copper_ingot', 3]] },
];
const MILES = {
  tame: ['Tame an animal', [['raw_meat', 4]]], crypt: ['Clear a crypt', [['iron_ingot', 4]]], wheat: ['Harvest wheat', [['wheat_seeds', 6]]],
  fish: ['Catch a fish', [['stick', 6]]], koi: ['Catch a golden koi', [['bronze_ingot', 3]]], bronze: ['Smelt bronze', [['tin_ingot', 2]]],
  glow: ['Mine glowing crystal ore', [['torch', 6]]], ruins: ['Find hidden ruins', [['bronze_ingot', 2]]],
  dungeon: ['Loot a monster den or old mine', [['iron_ingot', 2]]], vault: ['Open a deep treasure vault', [['voidsteel_ingot', 2]]], voidsteel: ['Smelt voidsteel', [['glow_shard', 4]]],
  skill10: ['Reach level 10 in a skill', [['iron_ingot', 3]]], nights: ['Survive 5 nights', [['cooked_meat', 5]]],
};
function newJournal() { return { q: 0, m: {}, fish: 0 }; }
function jrReward(rw) { for (const [k, n] of rw) if (I[k] !== undefined) give(I[k], n, true); return rw.filter(([k]) => I[k] !== undefined).map(([k, n]) => n + ' ' + ITEMS[I[k]].name.toLowerCase()).join(', '); }
function jrMile(k) {
  const j = game.jr; if (!progOn() || !j || j.m[k] || !MILES[k]) return; j.m[k] = 1;
  toast('Milestone: ' + MILES[k][0] + ' · reward ' + jrReward(MILES[k][1])); sfx('win'); padRumble(.4, .4, 200); jrDraw();
}
let jrT = 0;
function jrTick(dt) {
  const el = $('jtrk'); if (!progOn() || !game.jr || P.spectator) { if (el && !el.classList.contains('hide')) el.classList.add('hide'); return; }
  jrT -= dt; if (jrT > 0) return; jrT = 1;
  const j = game.jr, q = QUESTS[j.q];
  if (q && q.ok()) { j.q++; toast('Quest done: ' + q.t + ' · reward ' + jrReward(q.rw)); sfx('win'); }
  discTick(); if (P.known.has(I.bronze_ingot)) jrMile('bronze'); if (P.known.has(I.glow_shard)) jrMile('glow'); if (P.known.has(I.voidsteel_ingot)) jrMile('voidsteel');
  if (game.day >= 6) jrMile('nights');
  for (const e of mobs) if (e.tame && !e._jr) { e._jr = 1; gainXP('tame', 25); jrMile('tame'); }
  const L = skLvl('tame'); if (L) for (const e of mobs) if (e.tame && e.hp > 0 && MOBDEF[e.type] && e.hp < MOBDEF[e.type].hp) e.hp = Math.min(MOBDEF[e.type].hp, e.hp + L * .1);
  jrDraw();
}
function jrDraw() {
  const el = $('jtrk'); if (!el) return; if (!el._c) { el._c = 1; el.addEventListener('click', () => { if (game.state === 'play') openJournal(); }); }
  const j = game.jr, q = j && QUESTS[j.q], obj = $('obj'), show = progOn() && !!j && !P.spectator && !(obj && !obj.classList.contains('hide'));
  if (!show) { el.classList.add('hide'); return; }
  const next = q ? q : Object.keys(MILES).map(k => !j.m[k] && MILES[k][0]).find(Boolean);
  const h = q ? `<b>${q.t}</b><span>${q.d}</span>` : next ? `<b>Next milestone</b><span>${next}</span>` : `<b>Journal complete</b>`;
  if (el._h !== h) { el.innerHTML = h; el._h = h; } el.classList.remove('hide');
}
function openJournal() { if (game.state === 'play') openInv({ journal: true }); }
function journalHTML() {
  const j = game.jr || newJournal();
  const qs = QUESTS.map((q, i) => `<li class="${i < j.q ? 'done' : i === j.q ? 'cur' : ''}">${q.t}${i === j.q ? ' <i>' + q.d + '</i>' : ''}</li>`).join('');
  const ms = Object.keys(MILES).map(k => `<li class="${j.m[k] ? 'done' : ''}">${MILES[k][0]}</li>`).join('');
  return `<h3>Journal</h3><div class="jcols"><div><h4>Getting started</h4><ol class="jl">${qs}</ol></div><div><h4>Milestones</h4><ul class="jl">${ms}</ul></div></div>${skillsHTML(true)}<p class="note">Recipes found: ${(j.rk || []).length} of ${RECIPES.length}. Fish caught: ${j.fish || 0}. Press J${PAD.on ? ' or ' + padLabel(8) : ''} to close.</p>`;
}
function skillsHTML(full) {
  if (!P.skills) return '';
  return `<div class="sks">${Object.keys(SKN).map(k => { const L = skLvl(k), x = P.skills[k], lo = L * L * 10, hi = (L + 1) * (L + 1) * 10, p = L >= 20 ? 100 : Math.round((x - lo) / (hi - lo) * 100), pk = skPerk(k);
    return `<span title="${SKN[k]}">${SKN[k]} <b>${L}</b><i class="skb"><i style="width:${p}%"></i></i>${full && pk ? `<em>${typeof pk === 'string' ? pk : '+' + pk}${SKP[k]}</em>` : ''}</span>`; }).join('')}</div>`;
}
const _pRT = renderTop;
renderTop = function () {
  if (invCtx && invCtx.journal) { $('topBox').innerHTML = journalHTML(); return; }
  _pRT(); if (progOn() && $('pview')) { const g = $('topBox').querySelector('.gtot'); if (g) g.insertAdjacentHTML('beforebegin', skillsHTML(false)); }
};
addEventListener('keydown', e => {
  if (e.code !== 'KeyJ' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (game.state === 'play' && progOn()) openJournal(); else if (game.state === 'ui' && invCtx && invCtx.journal) closeInv();
});
const _pPP = pollPad;
pollPad = function (dt) {
  let g = null; try { g = PAD.idx >= 0 && navigator.getGamepads ? navigator.getGamepads()[PAD.idx] : null; } catch (e) { }
  const now = !!(g && g.buttons[8] && g.buttons[8].pressed), was = !!(PAD.prev && PAD.prev[8]);
  _pPP(dt);
  // the same button also switches the camera view when held (explorer.js), so in play the journal opens on a short tap
  if (now && !was) PAD.b8T = performance.now();
  if (now && !was && progOn() && game.state === 'ui' && invCtx && invCtx.journal) closeInv();
  else if (!now && was && progOn() && game.state === 'play' && performance.now() - (PAD.b8T || 0) < 400) openJournal();
};

// ---------- fishing: cast a rod at water, wait for a bite, use again to reel in ----------
const FISH = { on: false, x: 0, y: 0, z: 0, wait: 0, bite: 0, mesh: null };
const FISHT = { perch: 30, trout: 0, sea_bass: 0, catfish: 0, salmon: 0, golden_koi: 0, junk: 8 };
function fishTable() {
  const bio = game.w.biomeAt(FISH.x, FISH.z), sz = SZN.idx, night = game.dayF < .3, T = Object.assign({}, FISHT);
  if (bio === 'beach') { T.sea_bass = 34; T.perch = 10; }
  if (bio === 'taiga' || bio === 'tundra' || bio === 'mountain') { T.trout = 30; T.salmon = sz === 2 ? 30 : 8; }
  else { T.trout = sz === 0 || sz === 2 ? 14 : 5; T.salmon = sz === 2 ? 12 : 2; }
  if (bio === 'forest' || bio === 'plains') T.catfish = night ? 26 : 8;
  if (sz === 1) T.perch += 10; if (sz === 3) { T.perch *= .5; T.trout += 10; }
  T.golden_koi = (night || sz === 0 ? 5 : 3) / 97 * Object.values(T).reduce((a, b) => a + b, 0);
  return T;
}
function rollFish() { const T = fishTable(); let r = Math.random() * Object.values(T).reduce((a, b) => a + b, 0); for (const k in T) { r -= T[k]; if (r <= 0) return k; } return 'perch'; }
function fishReset() { FISH.on = false; FISH.bite = 0; if (FISH.mesh) FISH.mesh.visible = false; }
function fishCast() {
  const w = game.w, d = lookDir(new THREE.Vector3()), o = new THREE.Vector3(P.pos.x, P.pos.y + 1.55, P.pos.z);
  for (let t = 1.5; t < 16; t += .25) {
    const x = Math.floor(o.x + d.x * t), y = Math.floor(o.y + d.y * t), z = Math.floor(o.z + d.z * t), b = w.get(x, y, z);
    if (b === B.water) { if (w.get(x, y + 1, z) !== B.air && w.get(x, y + 1, z) !== B.water) return false; let yy = y; while (w.get(x, yy + 1, z) === B.water) yy++; Object.assign(FISH, { on: true, x: x + .5, y: yy + .92, z: z + .5, bite: 0 }); break; }
    if (isOpq(b)) return false;
  }
  if (!FISH.on) return false;
  const t = heldItem().tool; FISH.wait = (3 + Math.random() * 7) * (t.tier >= 3 ? .65 : 1);
  if (!FISH.mesh) { FISH.mesh = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd8261c, emissive: 0x401010 })); scene.add(FISH.mesh); }
  FISH.mesh.visible = true; FISH.mesh.position.set(FISH.x, FISH.y, FISH.z); sfx('splash'); vm.userData.swing = 1; return true;
}
function fishReel() {
  const ok = FISH.bite > 0; fishReset(); vm.userData.swing = 1;
  if (!ok) { toast('Nothing on the line'); return; }
  const k = rollFish();
  if (k === 'junk') { const j = ['stick', 'fiber', 'bone'][Math.floor(Math.random() * 3)]; give(I[j], 1); }
  else { give(I[k], 1); game.jr.fish = (game.jr.fish || 0) + 1; jrMile('fish'); if (k === 'golden_koi') { jrMile('koi'); toast('A golden koi!'); } }
  gainXP('farm', 3); wearTool(); sfx('pick'); padRumble(.2, .5, 120);
}
const _pUA = useAction;
useAction = function () {
  const it = heldItem();
  if (it && it.tool && it.tool.type === 'rod' && !P.spectator && game.state === 'play') { if (FISH.on) return fishReel(); if (fishCast()) return; }
  return _pUA();
};
function fishTick(dt) {
  if (!FISH.on) return;
  const it = heldItem(), far = Math.hypot(FISH.x - P.pos.x, FISH.z - P.pos.z) > 18;
  if (!it || !it.tool || it.tool.type !== 'rod' || far || P.dead) { fishReset(); return; }
  const m = FISH.mesh, tm = performance.now() / 1000;
  if (FISH.bite > 0) {
    FISH.bite -= dt; m.position.y = FISH.y - .12 + Math.sin(tm * 30) * .04;
    if (FISH.bite <= 0) { toast('It got away'); FISH.wait = 2 + Math.random() * 6; }
  } else {
    m.position.y = FISH.y + Math.sin(tm * 2.4) * .025; FISH.wait -= dt;
    if (FISH.wait <= 0) { FISH.bite = 1.2; sfx('splash'); burst(FISH.x, FISH.y, FISH.z, [200, 225, 255], 10, 2, .07, .5); padRumble(.6, .3, 180); }
  }
}
const _pUP = updatePlayer;
updatePlayer = function (dt) { const r = _pUP(dt); try { fishTick(dt); jrTick(dt); } catch (e) { } return r; };
