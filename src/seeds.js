// ===== World seeds: every new world gets a seed number you can see, copy and share =====
function newSeedText() { return String(1 + Math.floor(Math.random() * 2147483000)); }
function seedOf(text) { return /^-?\d+$/.test(text) ? (+text | 0) : strSeed(text); }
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
