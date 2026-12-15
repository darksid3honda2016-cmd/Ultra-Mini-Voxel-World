// ===== Cooking pot and snow melting =====
// The owner's cooking pot: three lashed log legs, a chain and an iron pot over a stone and moss fire ring (model in world.js, shape 'cookpot').
// Built from 75 stone, 15 thatch, 10 wood and 5 flint. It burns firewood or coal (logs count as firewood). It does not cook plain raw meat:
// it takes a water bucket and fuel and makes soups and stews, dyes and soap, and it melts a bucket of snow into water (so does a campfire).
// Slots: 0-2 ingredients, 3 water bucket or snow bucket, 4 fuel, 5 output. Flames show (and the pot gives light) only while fuel burns.
defI('snow_bucket', 'Bucket of snow', { stack: 1 });
defI('firewood', 'Firewood');
defI('soap', 'Soap', { use: 'soap', heal: 3, stack: 16 });
defI('meat_stew', 'Meat stew', { food: { hunger: 14, heal: 6, water: 4 }, stack: 16 });
defI('fish_soup', 'Fish soup', { food: { hunger: 11, heal: 4, water: 6 }, stack: 16 });
defI('mushroom_soup', 'Mushroom soup', { food: { hunger: 9, heal: 3, water: 6 }, stack: 16 });
defI('berry_porridge', 'Berry porridge', { food: { hunger: 10, heal: 2, water: 3 }, stack: 16 });
for (const k of ['cooking_pot', 'cooking_pot_lit', 'snow_bucket', 'firewood', 'soap', 'meat_stew', 'fish_soup', 'mushroom_soup', 'berry_porridge']) NEW_KEYS.add(k);
const POT_CRAFT = { out: I.cooking_pot, n: 1, ins: [[I.stone, 75], [I.thatch, 15], [I.log, 10], [I.flint, 5]], st: 'bench' };
RECIPES.push(POT_CRAFT, { out: I.firewood, n: 4, ins: [[I.log, 1]], st: 'hand' });
STATIONS.pot = 'Cooking pot'; MSLOTS.pot = 6; MBLOCK.pot = 'cooking_pot';
FUEL[I.firewood] = 1.25;
COOK[I.snow_bucket] = [I.water_bucket, 20]; // a campfire melts snow too
const POT_FUEL = { [I.firewood]: 1.25, [I.coal]: 8, [I.log]: 2 };
const POT_FISH = new Set(['perch', 'trout', 'sea_bass', 'catfish', 'salmon', 'golden_koi']);
const potKey = id => POT_FISH.has(ITEMS[id].key) ? 'fish' : ITEMS[id].key;
// [output, count, seconds, {ingredient: count}] (every recipe also uses one water bucket); the fullest match wins
const POT_R = [['meat_stew', 1, 20, { raw_meat: 1, mushroom: 1, wheat: 1 }], ['fish_soup', 1, 16, { fish: 1, kelp: 1 }], ['berry_porridge', 1, 12, { wheat: 1, berries: 2 }],
  ['soap', 2, 18, { ash: 1, raw_meat: 1 }], ['soap', 1, 18, { coal: 1, raw_meat: 1 }], ['mushroom_soup', 1, 12, { mushroom: 2 }],
  ['red_dye', 3, 10, { flower_red: 1 }], ['yellow_dye', 3, 10, { flower_yellow: 1 }], ['blue_dye', 3, 10, { flower_blue: 1 }]]
  .filter(r => I[r[0]] !== undefined).sort((a, b) => Object.keys(b[3]).length - Object.keys(a[3]).length);
const POT_ING = new Set(POT_R.flatMap(r => Object.keys(r[3])));
const POT_NAME = k => k === 'fish' ? 'any fish' : ITEMS[I[k]].name.toLowerCase();
function potJob(m) {
  const s = m.s, wtr = s[3];
  if (wtr && wtr.id === I.snow_bucket) return { t: 10, name: 'Melting snow', done() { s[3] = { id: I.water_bucket, n: 1 }; } };
  if (!wtr || wtr.id !== I.water_bucket) return null;
  const have = {}; for (let i = 0; i < 3; i++) if (s[i]) have[potKey(s[i].id)] = (have[potKey(s[i].id)] || 0) + s[i].n;
  for (const r of POT_R) {
    const need = r[3]; if (!Object.keys(need).every(k => (have[k] || 0) >= need[k])) continue;
    const out = s[5], oid = I[r[0]]; if (out && (out.id !== oid || out.n + r[1] > maxStack(oid))) continue;
    return { t: r[2], name: 'Making ' + ITEMS[oid].name.toLowerCase(), done() {
      for (const k in need) { let n = need[k]; for (let i = 0; i < 3 && n > 0; i++) if (s[i] && potKey(s[i].id) === k) { const d = Math.min(n, s[i].n); s[i].n -= d; n -= d; if (s[i].n <= 0) s[i] = null; } }
      s[3] = { id: I.bucket, n: 1 }; if (s[5]) s[5].n += r[1]; else s[5] = { id: oid, n: r[1] };
    } };
  }
  return null;
}
function potTick(m, dt) {
  let guard = 300;
  while (dt > 1e-6 && guard-- > 0) {
    const job = potJob(m);
    if (m.burn <= 0) { const f = m.s[4]; m.burn = 0; if (!job || !f || !POT_FUEL[f.id]) { m.prog = 0; break; } m.burn = m.burnMax = POT_FUEL[f.id] * SMELT_T; if (--f.n <= 0) m.s[4] = null; }
    if (!job) { const d = Math.min(dt, m.burn); m.burn -= d; dt -= d; m.prog = 0; continue; }
    const d = Math.min(dt, job.t - m.prog, m.burn); m.prog += d; m.burn -= d; dt -= d;
    if (m.prog >= job.t - 1e-6) { m.prog = 0; job.done(); }
  }
  // flames and light only while fuel burns: swap to the lit block and back
  const w = game.w; if (!w.loaded(m.x, m.z)) return; const id = w.get(m.x, m.y, m.z), lit = m.burn > 0;
  if (lit && id === B.cooking_pot) w.set(m.x, m.y, m.z, B.cooking_pot_lit); else if (!lit && id === B.cooking_pot_lit) w.set(m.x, m.y, m.z, B.cooking_pot);
}
const potMt0 = machineTick; machineTick = function (m, dt) { return m.t === 'pot' ? potTick(m, dt) : potMt0(m, dt); };
const potAcc0 = mAccept; mAccept = function (m, s, i) {
  if (m.t !== 'pot') return potAcc0(m, s, i);
  return i < 3 ? POT_ING.has(potKey(s.id)) : i === 3 ? [I.water_bucket, I.snow_bucket, I.bucket].includes(s.id) : i === 4 ? !!POT_FUEL[s.id] : false;
};
const potFeed0 = feedMachine; feedMachine = function (m, it) { // the held item goes straight into the right slot
  if (m.t !== 'pot') return potFeed0(m, it);
  const add = i => { const s = m.s[i]; if (s && (s.id !== it.id || s.n >= maxStack(it.id))) return false; if (s) s.n++; else m.s[i] = { id: it.id, n: 1 }; useHeld(); sfx('place'); return true; };
  if (it.id === I.water_bucket || it.id === I.snow_bucket) { if (!m.s[3] && add(3)) toast(it.id === I.snow_bucket ? 'Snow goes in to melt' : 'Water poured in'); else toast('Take the bucket out of the pot first'); return true; }
  if (POT_FUEL[it.id]) { if (add(4)) toast('Fuel added'); else toast('The fuel spot is full'); return true; }
  if (POT_ING.has(potKey(it.id))) { for (let i = 0; i < 3; i++) if (m.s[i] && m.s[i].id === it.id && add(i)) return toast('Added ' + it.name.toLowerCase()), true; for (let i = 0; i < 3; i++) if (!m.s[i] && add(i)) return toast('Added ' + it.name.toLowerCase()), true; toast('No free spot'); return true; }
  if (it.id === I.raw_meat || COOK[it.id]) { toast('The pot makes soups, stews, dyes and soap. Cook plain food on a campfire'); return true; }
  return false;
};
function potUI(m, S, N) {
  const fl = m.burnMax ? m.burn / m.burnMax : 0, j = potJob(m), pr = j ? m.prog / j.t : 0;
  const rec = POT_R.map(r => `${ITEMS[I[r[0]]].name}${r[1] > 1 ? ' x' + r[1] : ''}: ${Object.entries(r[3]).map(([k, n]) => (n > 1 ? n + ' ' : '') + POT_NAME(k)).join(', ')}`).join('<br>');
  return `<h3>Cooking pot</h3><div class="forge"><div class="fcol"><div class="mrow">${N(3, i => S('m', i, 'Food'))}${S('m', 3, 'Water')}</div><div class="flame"><i style="height:${fl * 100}%"></i></div>${S('m', 4, 'Fuel')}</div><div class="parr"><i style="width:${pr * 100}%"></i></div>${S('m', 5).replace('class="slot', 'class="slot big')}</div>`
    + `<p class="note">${j && m.burn > 0 ? j.name + '. ' : ''}Each recipe uses a water bucket and firewood or coal (logs count as firewood). A bucket of snow melts into water here or on a campfire. Plain raw meat cooks on a campfire, not here.<br>${rec}</p>`;
}
// an empty bucket scoops snow: snow blocks, snowy ground, and the snow layer that builds up in cold weather
function snowScoop(h) {
  const w = game.w, k = BLOCKS[h.id].key; let ok = false;
  if (k === 'snow_cap' || k === 'packed_snow' || k === 'snow') {
    if (!canEdit(h.x, h.y, h.z)) { toast('This place is protected by the map rules'); return true; }
    w.set(h.x, h.y, h.z, k === 'snow' ? B.dirt : B.air); ok = true;
  } else if (h.n && h.n[1] === 1 && BLOCKS[h.id].solid) {
    const i = typeof rwCell === 'function' ? rwCell(h.x, h.z) : -1;
    if (i >= 0 && RW.H[i] === h.y) { if (RW.S[i] < .25) return false; RW.S[i] = Math.max(0, RW.S[i] - .6); ok = true; } // PC: per-column snow depth
    else if (SZN.cover > .4 && w.skyAt(h.x, h.y + 1, h.z) > .7) ok = true; // phone: the season's snow cover
  }
  if (!ok) return false;
  useHeld(); if (addItem(I.snow_bucket, 1) > 0) spawnDrop(P.pos.x, P.pos.y + 1, P.pos.z, I.snow_bucket, 1); sfx('pick'); toast('Scooped a bucket of snow'); return true;
}
// icons: the pot, firewood, soap and the meals
const potIcon0 = itemIcon; itemIcon = function (id) {
  if (iconCache[id]) return iconCache[id]; const k = ITEMS[id].key; let c = null;
  if (k === 'cooking_pot') c = pix(p => { p('#8a5a2e', [3, 13, 1, 2], [4, 10, 1, 3], [5, 7, 1, 3], [6, 4, 1, 3], [7, 1, 2, 3], [12, 13, 1, 2], [11, 10, 1, 3], [10, 7, 1, 3], [9, 4, 1, 3]); p('#d9b45e', [6, 3, 4, 1], [4, 9, 1, 1], [11, 9, 1, 1]);
    p('#8a8f96', [8, 4, 1, 3]); p('#3a3d42', [5, 7, 6, 1], [4, 8, 8, 3], [5, 11, 6, 1]); p('#d8642a', [6, 7, 4, 1]); p('#6aa04a', [7, 7, 1, 1]); p('#ffb030', [6, 12, 4, 1], [7, 13, 2, 1]); p('#9a9ea4', [1, 13, 2, 2], [13, 13, 2, 2], [3, 14, 2, 1], [11, 14, 2, 1]); p('#6aa04a', [1, 13, 1, 1], [14, 13, 1, 1]); });
  else if (k === 'firewood') c = pix(p => { p('#7a4a24', [2, 9, 12, 3], [4, 5, 10, 3]); p('#c89a5a', [2, 9, 2, 3], [4, 5, 2, 3]); p('#5a3418', [7, 10, 5, 1], [8, 6, 4, 1]); });
  else if (k === 'soap') c = pix(p => { p('#e8dcc0', [3, 6, 10, 6]); p('#fff6e0', [4, 6, 8, 1], [3, 7, 1, 2]); p('#c8b898', [3, 11, 10, 1]); p('#bfe4ff', [12, 3, 2, 2], [10, 2, 1, 1]); });
  else if (/^(meat_stew|fish_soup|mushroom_soup|berry_porridge)$/.test(k)) { const f = { meat_stew: ['#a8481e', '#e07a3a'], fish_soup: ['#d8c48a', '#f0e6c0'], mushroom_soup: ['#8a6a4a', '#c8a07a'], berry_porridge: ['#d8c8a8', '#a03a5a'] }[k];
    c = pix(p => { p('#6a4a2a', [2, 8, 12, 1], [3, 9, 10, 2], [4, 11, 8, 1], [5, 12, 6, 1]); p('#8a6038', [3, 9, 10, 1]); p(f[0], [3, 7, 10, 2]); p(f[1], [5, 7, 2, 1], [9, 8, 2, 1], [12, 7, 1, 1]); p('#ffffff', [6, 4, 1, 2], [9, 3, 1, 2]); }); }
  if (!c) return potIcon0(id);
  if (typeof iconCvs !== 'undefined') iconCvs[id] = c; return iconCache[id] = c.toDataURL();
};
// the pot takes whole stacks (75 stone, 15 thatch, 10 wood, 5 flint) at a workbench, so its grid match and fill count items, not slots
const potCM0 = craftMatch; craftMatch = function () {
  const r = potCM0(); if (r) return r; const g = invCtx.grid; if (!g || invCtx.m || invCtx.chest || g.length < 9) return null;
  const sum = {}; for (const s of g) if (s) sum[s.id] = (sum[s.id] || 0) + s.n;
  return Object.keys(sum).length === 4 && POT_CRAFT.ins.every(([id, n]) => sum[id] >= n) ? POT_CRAFT : null;
};
const potCO0 = craftOnce; craftOnce = function (r) {
  if (r !== POT_CRAFT) return potCO0(r); const g = invCtx.grid;
  for (const [id, n] of r.ins) { let left = n; for (let i = 0; i < g.length && left > 0; i++) if (g[i] && g[i].id === id) { const d = Math.min(left, g[i].n); g[i].n -= d; left -= d; if (g[i].n <= 0) g[i] = null; } }
  P.known.add(r.out); objEvent('craft', r.out);
};
const potFill0 = fillGrid; fillGrid = function (r, many) {
  if (r !== POT_CRAFT) return potFill0(r, many);
  returnGrid(); const g = invCtx.grid; if (g.length < 9) { toast('Build the cooking pot at a workbench'); return renderInv(); }
  const free = R().unlimited; if (!free && !r.ins.every(([id, n]) => countItem(id) >= n)) { toast('Missing materials'); return renderInv(); }
  let k = 0; for (const [id, n] of r.ins) for (let left = n; left > 0;) { const c = Math.min(left, maxStack(id)); if (!free) removeItem(id, c); g[k++] = { id, n: c }; left -= c; }
  renderInv();
};
