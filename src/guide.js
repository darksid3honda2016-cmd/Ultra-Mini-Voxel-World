// ---------- Beginner guide (PC): a searchable master list in the main menu and the pause menu ----------
// Every recipe, forge, campfire, drying rack and cooking pot list is read from the live tables (RECIPES, SMELT, FUEL,
// COOK, DRY, POT_R), so the guide can never fall behind the game. Hand-written parts cover what tables can't say.
// Each entry is a button, so a controller's D-pad walks through it like any other menu.
const GUIDE = { tab: 'start', from: 'title', built: false };
const GD_TABS = [['start', 'Start here'], ['controls', 'Controls'], ['craft', 'Crafting recipes'], ['stations', 'Stations and cooking'], ['mats', 'Materials and uses'], ['harvest', 'Harvesting'], ['survive', 'Survival tips']];
const GD_GROUPS = ['Tools and weapons', 'Armor', 'Stations and furniture', 'Light', 'Materials', 'Building blocks', 'Leaves', 'Defense', 'Potions and dyes', 'Special and holiday'];
function gdGroup(it) {
  const k = it.key;
  if (it.armor) return 'Armor';
  if (/xmas|candy|gingerbread|icing|present|ornament|wreath|snowman|garland|pumpkin|jack_o|grave|cobweb|old_fence|hay|crystal_|honey|bee|wax|copper_block|exposed|weathered|oxidized|cosmic|pearl|void/.test(k)) return 'Special and holiday';
  if (it.tool || it.brush || it.weapon || it.dmg || /sword|axe|pick|shovel|hoe|scythe|sickle|hammer|knife|shears|chisel|club|spear|bow|arrow|sling|rod|shield|bucket/.test(k)) return 'Tools and weapons';
  if (/dye|potion|tonic|vial|elixir|brew|salve|bandage|soap|remedy/.test(k)) return 'Potions and dyes';
  if (/spike|trap|barricade|blast|charge|palisade|wall_/.test(k)) return 'Defense';
  if (/leaves|foliage/.test(k)) return 'Leaves';
  if (/torch|lamp|lantern|candle/.test(k) || (it.block !== undefined && BLOCKS[it.block].light > 0)) return 'Light';
  if (/bench|kiln|forge|rack|pot|chest|barrel|crate|bed|door|table|chair|shelf|rug|ladder|sign|campfire|fence|gate|trapdoor/.test(k)) return 'Stations and furniture';
  if (it.block !== undefined) return 'Building blocks';
  return 'Materials';
}
const gdN = id => ITEMS[id] ? ITEMS[id].name : '?';
const gdIco = id => { try { return ITEMS[id] ? `<img src="${itemIcon(id)}" alt="">` : ''; } catch (e) { return ''; } };
const gdOK = r => ITEMS[r.out] && r.ins.every(([id]) => ITEMS[id]); // skip anything this edition doesn't have
const gdEsc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// one entry: icon, title, detail; q is the text the search box looks through
const gdEnt = (ico, title, det, q) => `<button class="gent" data-q="${gdEsc((q || title + ' ' + det).toLowerCase().replace(/<[^>]+>/g, ''))}">${ico || ''}<span><b>${title}</b><small>${det}</small></span></button>`;
const gdIng = ins => ins.map(([id, n]) => `${n} ${gdN(id).toLowerCase()}`).join(', ');
const gdWhere = st => st === 'hand' ? 'by hand (or at any workbench)' : 'at a ' + STATIONS[st].toLowerCase();
function gdPotIng(k) { return k === 'fish' ? 'any fish' : I[k] !== undefined ? gdN(I[k]).toLowerCase() : k; }

function gdCraft() {
  const by = {}; for (const g of GD_GROUPS) by[g] = [];
  for (const r of RECIPES) if (gdOK(r)) by[gdGroup(ITEMS[r.out])].push(r);
  return GD_GROUPS.filter(g => by[g].length).map(g => `<h4>${g} <i>${by[g].length}</i></h4>` + by[g].sort((a, b) => gdN(a.out).localeCompare(gdN(b.out)))
    .map(r => gdEnt(gdIco(r.out), gdN(r.out) + (r.n > 1 ? ' x' + r.n : ''), `${gdIng(r.ins)}, ${gdWhere(r.st)}`)).join('')).join('')
    + `<h4>Cooking pot <i>${POT_R.length}</i></h4>` + POT_R.map(r => gdEnt(gdIco(I[r[0]]), gdN(I[r[0]]) + (r[1] > 1 ? ' x' + r[1] : ''), `${Object.entries(r[3]).map(([k, n]) => n + ' ' + gdPotIng(k)).join(', ')}, plus a water bucket and fuel, in a cooking pot (${r[2]} s)`)).join('');
}
function gdStations() {
  const t = (T, verb) => Object.entries(T).map(([a, r]) => gdEnt(gdIco(+a), `${gdN(+a)} → ${gdN(r[0])}${r.length > 2 && r[1] > 1 ? ' x' + r[1] : ''}`, `${verb}, ${r[r.length - 1]} seconds`)).join('');
  return `<p class="note">You craft most things by hand in the bag (2 by 2 grid). Bigger things need a 3 by 3 grid at a workbench. Stand next to a station and use it to open its screen. The recipe book on the right of every station shows what it can make and what you still need; pick a recipe to fill the grid.</p>`
    + gdEnt('', 'Workbench', 'Made from 4 planks. Opens a 3 by 3 grid with every hand recipe plus the workbench ones: better tools, armor, furniture, building blocks.')
    + gdEnt('', 'Chemist bench', 'Opens its own 3 by 3 grid for dyes, potions and tonics.')
    + gdEnt('', 'Forge', 'Top slot takes what to smelt, bottom slot takes fuel, the result comes out on the right. Ore becomes ingots, sand becomes glass, logs char into coal.')
    + gdEnt('', 'Campfire', 'Four slots that cook raw food, and slowly char logs into coal. Stand close to keep warm at night and in winter.')
    + gdEnt('', 'Meat drying rack', 'Raw meat slowly turns into jerky, which keeps well. It dries faster in open sun and slower in rain.')
    + gdEnt('', 'Cooking pot', 'Three food slots, a water slot and a fuel slot. Each recipe needs a water bucket and firewood or coal. A bucket of snow melts into water here.')
    + `<h4>Forge: smelting</h4>` + t(SMELT, 'in the forge')
    + `<h4>Forge: fuel</h4>` + Object.entries(FUEL).map(([a, f]) => gdEnt(gdIco(+a), gdN(+a), `smelts ${f} item${f === 1 ? '' : 's'} per piece`)).join('')
    + `<h4>Campfire: cooking</h4>` + t(COOK, 'on a campfire')
    + `<h4>Drying rack</h4>` + t(DRY, 'in shade (about half that in sun)');
}
function gdMats() {
  const use = new Map(), from = new Map(), add = (m, id, t) => { if (id === undefined) return; if (!m.has(id)) m.set(id, new Set()); m.get(id).add(t); };
  for (const r of RECIPES) { if (!gdOK(r)) continue; for (const [id] of r.ins) add(use, id, gdN(r.out)); add(from, r.out, `crafting (${gdIng(r.ins)})`); }
  for (const [a, r] of Object.entries(SMELT)) { add(use, +a, 'forge → ' + gdN(r[0])); add(from, r[0], 'smelting ' + gdN(+a).toLowerCase()); }
  for (const [a, r] of Object.entries(COOK)) { add(use, +a, 'campfire → ' + gdN(r[0])); add(from, r[0], 'cooking ' + gdN(+a).toLowerCase() + ' on a campfire'); }
  for (const [a, r] of Object.entries(DRY)) { add(use, +a, 'drying rack → ' + gdN(r[0])); add(from, r[0], 'drying ' + gdN(+a).toLowerCase()); }
  for (const a of Object.keys(FUEL)) add(use, +a, 'forge and pot fuel');
  for (const r of POT_R) { for (const k of Object.keys(r[3])) if (I[k] !== undefined) add(use, I[k], 'cooking pot → ' + gdN(I[r[0]])); add(from, I[r[0]], 'the cooking pot'); }
  for (const b of BLOCKS) if (b.drop && b.drop !== b.key && I[b.drop] !== undefined && b.name) add(from, I[b.drop], 'mining ' + b.name.toLowerCase());
  for (const [k, t] of [['flint', 'gravel (about 1 in 3)'], ['fiber', 'tall grass and plants'], ['wheat_seeds', 'tall grass and wheat'], ['stick', 'leaves and dead bushes'], ['thatch', 'trees (more with a pickaxe)'], ['sapling', 'oak leaves'], ['berries', 'berry bushes in season'], ['moss_clump', 'mossy stone and mossy bricks'], ['kelp', 'seagrass'], ['wheat', 'ripe wheat'], ['log', 'trees']]) if (I[k] !== undefined) add(from, I[k], t);
  const ids = [...new Set([...use.keys(), ...from.keys()])].filter(id => ITEMS[id]).sort((a, b) => gdN(a).localeCompare(gdN(b)));
  return `<p class="note">${ids.length} items. "From" says how you get it, "Used for" says what it turns into.</p>` + ids.map(id => {
    const f = from.has(id) ? [...from.get(id)].slice(0, 4).join('; ') : 'found in the world', u = use.has(id) ? [...use.get(id)] : [];
    return gdEnt(gdIco(id), gdN(id), `From: ${f}.${u.length ? ' Used for: ' + u.slice(0, 10).join(', ') + (u.length > 10 ? ' and ' + (u.length - 10) + ' more' : '') + '.' : ''}`);
  }).join('');
}
const GD_TEXT = {
  start: [['Your first day', 'Punch a tree for logs (hold mine). Turn logs into planks, planks into sticks, and 4 planks into a workbench. Pick up gravel for flint and pull tall grass for plant fiber.'],
    ['First tools', 'Flint, a stick and fiber make a flint axe by hand. At the workbench make a pickaxe, a shovel and a sword. Stone and metal tools mine faster and last longer.'],
    ['Before night', 'Make torches (a stick and fiber, or a stick and coal) and a campfire (2 logs, a stick and flint). Build a small shelter with a roof. Creatures come out in the dark.'],
    ['Food and water', 'Hunt animals for raw meat and cook it on a campfire. Drink at water with an empty hand, or fill a glass vial to carry. Berries, bread and stews keep you going.'],
    ['Metal', 'Dig down for ore: coal near the top, copper and tin in the middle, iron lower, crystal and voidsteel at the bottom. Smelt ore in a forge with coal or logs as fuel.'],
    ['Recipes unlock as you go', 'A recipe shows its name once you pick up one of its materials. Locked recipes in the book still show the materials to look for.'],
    ['Game modes', 'Survival has hunger, thirst, cold and creatures. Hardcore is one life. Creative gives every item, flight and terrain brushes.']],
  harvest: [['Trees: axe or pickaxe', 'An axe gives logs most of the time with a little thatch. A pickaxe strips the bark: fewer logs, more thatch (for roofs and fuel). By hand you get logs slowly.'],
    ['Wheat: scythe or hand', 'By hand ripe wheat comes off one plant at a time. A scythe cuts the ripe wheat around it in a 3 by 3 sweep and gives an extra wheat each. A sickle harvests and replants.'],
    ['Grass and plants', 'Tall grass gives plant fiber and sometimes wheat seeds. Grass on top of dirt comes off first as turf, leaving the dirt.'],
    ['Leaves', 'Leaves drop sticks, oak leaves sometimes a sapling or berries in season. Shears keep the leaf block whole.'],
    ['Vines', 'Vines drop themselves. Hang them on any block as decoration. Pumpkin vines drop nothing.'],
    ['Gravel and stone', 'Gravel gives flint about a third of the time. Stone needs a pickaxe; mossy stone also drops a moss clump. Harder ores need a better pickaxe (iron for crystal).'],
    ['Water and lava', 'An empty bucket scoops still water or lava. Water cannot be placed; lava pours back out of a lava bucket and flows. If you mine a block next to lava, lava fills the hole straight away.'],
    ['Animals', 'Animals drop raw meat, hide and more. A knife skins extra hide and meat.']],
  survive: [['Health, hunger, thirst', 'Eat and drink to keep the bars up. Cooked food fills more than raw. Bandages (4 plant fiber) heal.'],
    ['Cold and heat', 'Winter, peaks and night are cold: wear hide or fiber clothes, stand by fire, build walls and a roof. In deserts and heat waves find shade and water.'],
    ['A safe home', 'Stone foundations stop night creatures spawning nearby. Spike traps hurt monsters that walk over them. A bed sets your return point and skips the night.'],
    ['Lava', 'Lava burns fast and sets you alight; jump into water to put it out. Items dropped in lava burn up. In survival lava is only a liquid you carry in a bucket. In creative you also get a lava source block that keeps pouring lava where you place it.'],
    ['Fuel', 'Coal burns longest. Logs, planks, sticks and thatch also burn. Rare ember cores and ember crystals burn for a very long time.'],
    ['Skills and journal', 'Mining, woodcutting, farming, combat and taming level up as you use them. Press J for the journal: quests, milestones and skill levels. Press M for the map and waypoints.'],
    ['Structures (PC)', 'Press L to import a saved structure file and place it; press U to undo the last placed structure.'],
    ['Third person (PC)', 'Press F5 (or the eye button, or the controller View button) to switch between first person and two third-person views.']]
};
function gdControls() {
  const P2 = PAD_LBL.ps, rows = [['Left stick', 'Move'], ['Right stick', 'Look'], [P2[7], 'Mine and attack'], [P2[6], 'Use and place'], [P2[0], 'Jump, twice to fly in creative'], [P2[1], 'Sneak, and close any menu or bag'], [P2[10], 'Sprint'], [P2[11], 'Dodge (creative: pick the block you look at)'], [P2[4] + ' ' + P2[5], 'Change hotbar slot'], [P2[3], 'Bag and crafting'], [P2[8], 'Journal'], [P2[2], 'Drop one item'], ['Touchpad', 'Map'], [P2[9], 'Pause'], ['D-pad', 'Up swap hands, left rotate logs, right build shape, down fly'], ['In the bag', P2[4] + ' shows or hides the recipe book; D-pad jumps between slots; hold ' + P2[0] + ' to send to the hotbar']];
  const help = document.querySelector('#help .keys');
  let keys = ''; if (help) { const k = help.querySelectorAll('kbd'); k.forEach(e => { const s = e.nextElementSibling; keys += gdEnt('', e.textContent, s ? s.textContent : ''); }); }
  return `<h4>Keyboard and mouse</h4>${keys}${gdEnt('', 'L and U', 'Import a structure file, undo the last placed structure')}${gdEnt('', 'F5', 'Third-person view')}<h4>PlayStation DualSense</h4>` + rows.map(r => gdEnt('', r[0], r[1])).join('');
}
function gdBody(tab) {
  if (tab === 'controls') return gdControls();
  if (tab === 'craft') return `<p class="note">Every recipe in the game, ${RECIPES.length + POT_R.length} in all. "By hand" recipes also work at a workbench.</p>` + gdCraft();
  if (tab === 'stations') return gdStations();
  if (tab === 'mats') return gdMats();
  return (GD_TEXT[tab] || []).map(([a, b]) => gdEnt('', a, b)).join('');
}
function gdShow(tab) {
  GUIDE.tab = tab; const q = ($('gdQ').value || '').trim().toLowerCase();
  document.querySelectorAll('#gdTabs .btn').forEach(b => b.classList.toggle('pri', b.dataset.t === tab && !q));
  const box = $('gdBody');
  if (q) { // search looks through every section at once
    let h = ''; for (const [t, nm] of GD_TABS) { const d = document.createElement('div'); d.innerHTML = gdBody(t); const hits = [...d.querySelectorAll('.gent')].filter(e => e.dataset.q.includes(q)); if (hits.length) h += `<h4>${nm} <i>${hits.length}</i></h4>` + hits.map(e => e.outerHTML).join(''); }
    box.innerHTML = h || '<p class="note">Nothing matches that. Try a material, like iron or wheat.</p>';
  } else box.innerHTML = gdBody(tab);
  box.scrollTop = 0;
}
function gdOpen(from) {
  GUIDE.from = from; $(from).classList.add('hide'); $('guide').classList.remove('hide'); gdShow(GUIDE.tab);
}
function gdClose() { $('guide').classList.add('hide'); $(GUIDE.from === 'pause' ? 'pause' : 'title').classList.remove('hide'); }
function guideSetup() {
  if (GUIDE.built || !document.getElementById('title')) return; GUIDE.built = true;
  document.head.insertAdjacentHTML('beforeend', `<style>#guide .tab{max-width:980px;width:min(980px,96vw);display:flex;flex-direction:column;max-height:92vh}
#gdTabs{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}#gdTabs .btn{padding:6px 10px;font-size:13px}
#gdBody{overflow:auto;flex:1;min-height:200px;padding-right:6px}#gdBody h4{margin:14px 0 6px;color:#ffd38a}#gdBody h4 i{font-style:normal;color:#a9a4bd;font-size:12px}
.gent{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:8px;padding:6px 9px;margin:3px 0;color:inherit;font:inherit;cursor:default}
.gent img{width:30px;height:30px;image-rendering:pixelated;flex:none}.gent b{display:block;font-size:14px}.gent small{display:block;color:#bdb6cf;font-size:12.5px;line-height:1.35}
.gent:focus,.gent.pfoc{outline:2px solid #ffe14a}#gdQ{width:100%;padding:8px 10px;border-radius:8px;border:2px solid #3b3a4a;background:#15141b;color:#eee;font-size:14px}</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="guide" class="screen hide"><div class="tab"><h2>Beginner guide</h2>
<input id="gdQ" type="search" placeholder="Search every recipe, material and tip (try: iron, bread, lava)" autocomplete="off">
<div id="gdTabs">${GD_TABS.map(([t, n]) => `<button class="btn" data-t="${t}">${n}</button>`).join('')}</div><div id="gdBody"></div>
<div class="row" style="margin-top:10px"><button class="btn pri" id="bGuideBack">Back</button></div></div></div>`);
  $('gdTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { $('gdQ').value = ''; gdShow(b.dataset.t); } });
  $('gdQ').addEventListener('input', () => gdShow(GUIDE.tab));
  $('gdQ').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') gdClose(); });
  $('bGuideBack').onclick = gdClose;
  if (typeof MENUS !== 'undefined') MENUS.push('guide');
  // title menu: a big button under Continue/New world; pause menu: a button under Controls
  const t = $('bHelp'); if (t) { const b = document.createElement('button'); b.className = 'mbtn'; b.id = 'bGuide'; b.innerHTML = '<span class="mi"><svg viewBox="0 0 24 24"><path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z M20 4h-7a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7z" fill="#2d6b3a" stroke="#bff5a0" stroke-width="1.6" stroke-linejoin="round"/></svg></span>Beginner guide'; const ref = $('bSet'); ref.parentNode.insertBefore(b, ref); b.onclick = () => gdOpen('title'); }
  const ph = $('bPHelp'); if (ph) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'bPGuide'; b.textContent = 'Beginner guide'; ph.after(b); b.onclick = () => gdOpen('pause'); }
}
setTimeout(guideSetup, 0);
