// ===== Goals (PC): the road to the endgame and achievements =====
// After the first-hour quests in the journal, the Road leads through four chapters built from what the world already
// has: metal ages, the three great bosses, the deep void metals and the Star Gate. Beating Nyxhorn with a voidheart
// blade makes you the World Warden. Achievements are kept for this PC across every world, with a menu screen and
// unlock toasts. They only unlock in Survival and Hardcore.
const glKnown = k => I[k] !== undefined && P.known && P.known.has(I[k]);
const glSlain = k => !!(game.jr && game.jr.k && game.jr.k[k]);
const ROAD = [
  { ch: 'Metal ages', steps: [
    { t: 'Smelt bronze', d: 'Mix copper and tin into bronze at the forge.', ok: () => glKnown('bronze_ingot'), rw: [['torch', 8]] },
    { t: 'Smelt iron', d: 'Find iron ore deeper down and smelt it.', ok: () => glKnown('iron_ingot'), rw: [['bread', 4]] },
    { t: 'Clear a crypt', d: 'Light the brazier in a crypt and defeat the shrine warden.', ok: () => glSlain('warden'), rw: [['iron_ingot', 4]] }] },
  { ch: 'The old powers', steps: [
    { t: 'Defeat the Hollowhorn', d: 'About half of the crypts are its lair.', ok: () => glSlain('hollowhorn'), rw: [['healing_salve', 3]] },
    { t: 'Defeat Morvane', d: 'The Iron Castellan holds a castle keep.', ok: () => glSlain('castellan'), rw: [['gold_ingot', 4]] }] },
  { ch: 'Into the deep', steps: [
    { t: 'Smelt voidsteel', d: 'Voidsteel ore lies in the deepest stone.', ok: () => glKnown('voidsteel_ingot'), rw: [['glow_shard', 4]] },
    { t: 'Mine a voidheart', d: 'Voidheart ore glows blue in the deep. It needs a voidsteel pick.', ok: () => glKnown('voidheart'), rw: [['stardust', 2]] },
    { t: 'Craft a prism core', d: 'Five crystals and a voidheart, at the workbench.', ok: () => glKnown('prism_core'), rw: [['voidsteel_ingot', 2]] }] },
  { ch: 'The Star Gate', steps: [
    { t: 'Forge a voidheart sword', d: 'Two voidhearts, two voidsteel ingots and a stick.', ok: () => glKnown('voidheart_sword'), rw: [['healing_salve', 4]] },
    { t: 'Defeat Nyxhorn', d: 'A star gate temple stands beside every cosmic well. Its warden waits inside.', ok: () => glSlain('nyxhorn'), rw: [] }] }
];
const ROADN = ROAD.reduce((n, c) => n + c.steps.length, 0);
function roadStep(i) { let n = i; for (let c = 0; c < ROAD.length; c++) { if (n < ROAD[c].steps.length) return Object.assign({ c, n: c + 1, ch: ROAD[c].ch }, ROAD[c].steps[n]); n -= ROAD[c].steps.length; } return null; }

// ----- achievements: kept in this PC's storage, across worlds -----
const ACH = [
  ['timber', 'Timber', 'Gather your first log', () => glKnown('log')],
  ['toolmaker', 'Toolmaker', 'Craft a flint pickaxe', () => glKnown('flint_pick')],
  ['hot_meal', 'Hot meal', 'Cook meat on a campfire', () => glKnown('cooked_meat')],
  ['home', 'Home base', 'Lay a stone foundation', () => glKnown('foundation')],
  ['first_steps', 'First steps', 'Finish the getting-started quests', () => game.jr && game.jr.q >= QUESTS.length],
  ['copper', 'Copper age', 'Smelt copper', () => glKnown('copper_ingot')],
  ['bronze', 'Bronze age', 'Smelt bronze', () => glKnown('bronze_ingot')],
  ['iron', 'Iron age', 'Smelt iron', () => glKnown('iron_ingot')],
  ['gold', 'Struck gold', 'Smelt a gold ingot', () => glKnown('gold_ingot')],
  ['voidsmith', 'Voidsmith', 'Smelt voidsteel', () => glKnown('voidsteel_ingot')],
  ['voidheart', 'Heart of the void', 'Mine a voidheart', () => glKnown('voidheart')],
  ['prism', 'Prism maker', 'Craft a prism core', () => glKnown('prism_core')],
  ['blade', 'Starforged', 'Forge a voidheart sword', () => glKnown('voidheart_sword')],
  ['nights', 'Five nights', 'Survive five nights', () => game.day >= 6],
  ['seasoned', 'Seasoned survivor', 'Survive thirty days', () => game.day >= 31],
  ['friend', 'Best friend', 'Tame an animal', () => game.jr && game.jr.m.tame],
  ['fish', 'Gone fishing', 'Catch a fish', () => game.jr && game.jr.m.fish],
  ['koi', 'Golden catch', 'Catch a golden koi', () => game.jr && game.jr.m.koi],
  ['farmer', 'Farmer', 'Harvest wheat', () => game.jr && game.jr.m.wheat],
  ['ruins', 'Explorer', 'Find hidden ruins', () => game.jr && game.jr.m.ruins],
  ['vault', 'Deep pockets', 'Open a deep treasure vault', () => game.jr && game.jr.m.vault],
  ['spec', 'Specialist', 'Reach level 10 in a skill', () => P.skills && Object.keys(SKN).some(k => skLvl(k) >= 10)],
  ['master', 'Master', 'Reach level 20 in a skill', () => P.skills && Object.keys(SKN).some(k => skLvl(k) >= 20)],
  ['inventor', 'Inventor', 'Find 50 recipes', () => game.jr && (game.jr.rk || []).length >= 50],
  ['hunter', 'Monster hunter', 'Defeat 50 monsters in one world', () => game.stats && game.stats.kills >= 50],
  ['crafter', 'Crafter', 'Craft 200 things', () => achN('craft') >= 200],
  ['builder', 'Builder', 'Place 1,000 blocks', () => achN('place') >= 1000],
  ['digger', 'Excavator', 'Break 2,000 blocks', () => achN('break') >= 2000],
  ['warden', 'Crypt breaker', 'Defeat a shrine warden', () => glSlain('warden')],
  ['hollowhorn', 'Antlers fall', 'Defeat the Hollowhorn', () => glSlain('hollowhorn')],
  ['castellan', 'Iron falls', 'Defeat Morvane, the Iron Castellan', () => glSlain('castellan')],
  ['pumpkin', 'Gourd grief', 'Defeat the Pumpkin Head', () => glSlain('pumpkinhead')],
  ['nyxhorn', 'Gatekeeper', 'Defeat Nyxhorn at the Star Gate', () => glSlain('nyxhorn')],
  ['legend', 'Legend', 'Defeat every great boss', () => ['warden', 'hollowhorn', 'castellan', 'nyxhorn'].every(glSlain)],
  ['warden_of_worlds', 'World Warden', 'Finish the Road and win the game', () => game.jr && game.jr.road >= ROADN],
  ['hardcore', 'Iron will', 'Finish the Road in Hardcore', () => game.mode === 'hardcore' && game.jr && game.jr.road >= ROADN],
  ['student', 'Ready to go', 'Finish the tutorial', () => false]
];
const GL = { got: null, n: null, t: 0, q: [], showT: 0 };
function achLoad() { if (GL.got) return; try { GL.got = JSON.parse(LS.get('umv_ach') || '{}'); GL.n = JSON.parse(LS.get('umv_ach_n') || '{}'); } catch (e) { GL.got = {}; GL.n = {}; } }
function achN(k) { achLoad(); return GL.n[k] || 0; }
function achCount(k, by = 1) { if (!progOn() || P.spectator) return; achLoad(); GL.n[k] = (GL.n[k] || 0) + by; GL.nDirty = 1; }
function achUnlock(id) {
  achLoad(); if (GL.got[id]) return; const a = ACH.find(x => x[0] === id); if (!a) return;
  GL.got[id] = Date.now(); LS.set('umv_ach', JSON.stringify(GL.got)); GL.q.push(a);
}
// a gold card at the top of the screen with a little rising chime, one at a time
function achToastTick(dt) {
  const el = $('achToast'); if (!el) return;
  if (GL.showT > 0) { GL.showT -= dt; if (GL.showT <= 0) el.classList.remove('on'); return; }
  const a = GL.q.shift(); if (!a) return;
  el.innerHTML = `<span class="achI">★</span><span><small>Achievement unlocked</small><b>${a[1]}</b><i>${a[2]}</i></span>`; el.classList.add('on'); GL.showT = 4.2;
  if (typeof tone === 'function') [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, .5, 'sine', .07, null, i * .09));
  if (typeof padRumble === 'function') padRumble(.3, .5, 160);
}
function achCheck() {
  if (!progOn() || P.spectator || !game.jr) return;
  achLoad(); for (const a of ACH) if (!GL.got[a[0]]) { let ok = false; try { ok = a[3](); } catch (e) { } if (ok) achUnlock(a[0]); }
  if (GL.nDirty) { GL.nDirty = 0; LS.set('umv_ach_n', JSON.stringify(GL.n)); }
}
function roadTick() {
  const j = game.jr; if (!progOn() || !j || P.spectator || j.q < QUESTS.length) return;
  j.road = j.road || 0; const s = roadStep(j.road); if (!s || !s.ok()) return;
  j.road++; const rw = s.rw.length ? ' · reward ' + jrReward(s.rw) : '';
  if (j.road >= ROADN) { toast('You defeated Nyxhorn and closed the Star Gate. You are the World Warden!'); sfx('win'); if (typeof padRumble === 'function') padRumble(1, 1, 600); }
  else { const nx = roadStep(j.road); toast('Road: ' + s.t + ' done' + rw + (nx && nx.c !== s.c ? ' · Chapter ' + nx.n + ': ' + nx.ch : '')); sfx('win'); }
  jrDraw();
}
// boss and monster kills, crafting, building and digging feed the Road and the counters
const _glObj = objEvent;
objEvent = function (type, val) {
  try {
    if (type === 'kill' && game.jr && progOn()) { game.jr.k = game.jr.k || {}; game.jr.k[val] = (game.jr.k[val] || 0) + 1; }
    if (type === 'craft' || type === 'place' || type === 'break') achCount(type);
  } catch (e) { }
  return _glObj(type, val);
};
// the tracker shows the next Road step once the getting-started quests are done
const _glJD = jrDraw;
jrDraw = function () {
  _glJD(); const el = $('jtrk'), j = game.jr; if (!el || el.classList.contains('hide') || !j || j.q < QUESTS.length) return;
  const s = roadStep(j.road || 0), h = s ? `<b>Chapter ${s.n}: ${s.ch}</b><span>${s.t}. ${s.d}</span>` : `<b>World Warden</b><span>The Road is done. The world is yours to build.</span>`;
  if (el._h !== h) { el.innerHTML = h; el._h = h; }
};
const _glJH = journalHTML;
journalHTML = function () {
  const j = game.jr || newJournal(), at = j.road || 0; let i = 0;
  const road = ROAD.map((c, ci) => `<li><b>Chapter ${ci + 1}: ${c.ch}</b><ol class="jl">${c.steps.map(s => { const k = i++; return `<li class="${k < at ? 'done' : k === at ? 'cur' : ''}">${s.t}${k === at ? ' <i>' + s.d + '</i>' : ''}</li>`; }).join('')}</ol></li>`).join('');
  const block = `<div class="jroad"><h4>The Road · ${at >= ROADN ? 'complete, you are the World Warden' : at + ' of ' + ROADN + ' steps'}</h4><ul class="jl">${road}</ul></div>`;
  const h = _glJH(), cut = h.indexOf('<div class="sks">');
  return cut >= 0 ? h.slice(0, cut) + block + h.slice(cut) : h + block;
};

// ----- the achievements screen, from the title menu and the pause menu -----
function achHTML() {
  achLoad(); const n = ACH.filter(a => GL.got[a[0]]).length;
  return `<p class="note" style="margin:4px 0 8px">${n} of ${ACH.length} unlocked on this PC. Achievements unlock in Survival and Hardcore.</p><div id="achGrid">${ACH.map(a => {
    const g = GL.got[a[0]]; return `<button class="gent ach${g ? ' got' : ''}"><span class="achI">${g ? '★' : '☆'}</span><span><b>${a[1]}</b><small>${a[2]}${g ? ' · ' + new Date(g).toLocaleDateString() : ''}</small></span></button>`;
  }).join('')}</div>`;
}
function achOpen(from) { GL.from = from; $(from).classList.add('hide'); $('achScr').classList.remove('hide'); $('achBody').innerHTML = achHTML(); const b = $('achBody').querySelector('button'); if (b) b.focus(); }
function achClose() { $('achScr').classList.add('hide'); $(GL.from === 'pause' ? 'pause' : 'title').classList.remove('hide'); }
function goalsSetup() {
  if (GL.built || !document.getElementById('title')) return; GL.built = true;
  document.head.insertAdjacentHTML('beforeend', `<style>#achScr .tab{max-width:900px;width:min(900px,96vw);display:flex;flex-direction:column;max-height:92vh}#achBody{overflow:auto;flex:1;padding-right:6px}
#achGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:6px}.ach{opacity:.55}.ach.got{opacity:1;border-color:rgba(255,211,106,.45)!important}.ach .achI{font-size:22px;color:#ffd36a;width:26px;text-align:center;flex:none}
#achToast{position:absolute;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translate(-50%,-130%);display:flex;gap:10px;align-items:center;background:linear-gradient(#2c2414ee,#1a160eee);border:2px solid #ffd36a;border-radius:10px;padding:8px 16px 8px 12px;transition:transform .45s cubic-bezier(.2,1.4,.4,1);pointer-events:none;z-index:40;box-shadow:0 6px 24px #0008}
#achToast.on{transform:translate(-50%,0)}#achToast .achI{font-size:30px;color:#ffd36a;text-shadow:0 0 12px #ffb02a}#achToast small{display:block;font-size:11px;color:#e8cf8f;letter-spacing:.06em;text-transform:uppercase}#achToast b{display:block;font-size:16px}#achToast i{display:block;font-style:normal;font-size:12px;color:#d6cdb6}
.jroad{margin-top:10px}.jroad>ul>li{list-style:none;margin:6px 0}.jroad>ul>li>b{color:#ffd38a;font-size:13px}</style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="achScr" class="screen hide"><div class="tab"><h2>Achievements</h2><div id="achBody"></div><div class="row" style="margin-top:10px"><button class="btn pri" id="bAchBack">Back</button></div></div></div>`);
  const hud = $('hud') || document.body; hud.insertAdjacentHTML('beforeend', '<div id="achToast"></div>');
  $('bAchBack').onclick = achClose; if (typeof MENUS !== 'undefined') MENUS.push('achScr');
  const ref = $('bSet'); if (ref) { const b = document.createElement('button'); b.className = 'mbtn'; b.id = 'bAch'; b.innerHTML = '<span class="mi"><svg viewBox="0 0 24 24"><path d="M7 3h10v4a5 5 0 0 1-10 0z M7 5H4a3 3 0 0 0 3 4 M17 5h3a3 3 0 0 1-3 4 M12 12v5 M8 21h8l-1-4H9z" fill="#6b5a1d" stroke="#ffd36a" stroke-width="1.6" stroke-linejoin="round"/></svg></span>Achievements'; ref.parentNode.insertBefore(b, ref); b.onclick = () => achOpen('title'); }
  const ph = $('bPGuide') || $('bPHelp'); if (ph) { const b = document.createElement('button'); b.className = 'btn'; b.id = 'bPAch'; b.textContent = 'Achievements'; ph.after(b); b.onclick = () => achOpen('pause'); }
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('achScr').classList.contains('hide')) { e.stopPropagation(); achClose(); } }, true);
}
setTimeout(goalsSetup, 1);
const _glHUD = updateHUD;
updateHUD = function (dt) {
  _glHUD(dt);
  GL.t -= dt; if (GL.t <= 0) { GL.t = 1; try { roadTick(); achCheck(); } catch (e) { } }
  achToastTick(dt);
};
