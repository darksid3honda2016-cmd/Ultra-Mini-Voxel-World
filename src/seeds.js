// ===== World seeds: every new world gets a seed number you can see, copy and share =====
// Seeds are whole numbers of any length, negative or positive, or any words. Numbers that fit the engine's
// 32-bit range are used as they are (so older shared seeds still match); longer ones are hashed from every digit.
function newSeedText() { const n = 10 + Math.floor(Math.random() * 9); let d = String(1 + Math.floor(Math.random() * 9)); while (d.length < n) d += Math.floor(Math.random() * 10); return (Math.random() < .5 ? '-' : '') + d; }
function normSeed(t) { t = String(t).trim(); const m = /^([+-]?)0*(\d+)$/.exec(t); if (!m) return t; return m[2] === '0' ? '0' : (m[1] === '-' ? '-' : '') + m[2]; }
function seedOf(text) {
  const t = normSeed(text); if (!/^-?\d+$/.test(t)) return strSeed(t);
  if (t.replace('-', '').length <= 10) { const v = Number(t); if (v >= -2147483648 && v <= 2147483647) return v | 0; }
  let h = 2166136261; for (const c of 'n' + t) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h | 0;
}
function copySeed(text) {
  const done = () => toast('Seed ' + text + ' copied');
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, () => toast('Seed: ' + text)); return; } } catch (e) { }
  toast('Seed: ' + text);
}
const _sdMenus = setupMenus;
setupMenus = function () {
  const r = _sdMenus.apply(this, arguments);
  const fill = () => { if ($('wSeed') && !$('wSeed').disabled && !$('wSeed').value.trim()) $('wSeed').value = newSeedText(); };
  const o = $('bNew').onclick; $('bNew').onclick = function () { const x = o && o.apply(this, arguments); fill(); return x; };
  $('wSeedNew').onclick = () => { if (!$('wSeed').disabled) $('wSeed').value = newSeedText(); };
  $('wSeedCopy').onclick = () => { const t = $('wSeed').value.trim(); if (t) copySeed(t); };
  return r;
};
const _sdPause = pauseGame;
pauseGame = function () {
  const r = _sdPause.apply(this, arguments); const el = $('pauseSeed'); if (!el || !game.meta) return r;
  const t = game.map ? '' : String(game.meta.seedText ?? game.w.seed);
  el.innerHTML = t ? 'World seed: <b></b><button class="btn sm" id="bCopySeed">Copy</button>' : ''; if (t) { el.querySelector('b').textContent = t; $('bCopySeed').onclick = () => copySeed(t); }
  return r;
};
