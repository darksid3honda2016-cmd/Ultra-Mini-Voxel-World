// ===== PC: rebindable keys and controller buttons =====
// Loaded first so its listener runs before every other key handler. A rebound key is turned into the game's
// default key for that action (so every existing handler keeps working); the old default key then does nothing.
// Controller buttons work the same way, by remapping the buttons the game reads while you are playing.
const KACT = [
  ['forward', 'Move forward', 'KeyW'], ['back', 'Move back', 'KeyS'], ['left', 'Move left', 'KeyA'], ['right', 'Move right', 'KeyD'],
  ['jump', 'Jump / fly up', 'Space'], ['sneak', 'Sneak / fly down', 'KeyC'], ['sprint', 'Sprint', 'ShiftLeft'],
  ['inv', 'Bag and crafting', 'KeyE'], ['drop', 'Drop held item', 'KeyQ'], ['swap', 'Swap hands', 'KeyG'], ['fly', 'Fly (creative)', 'KeyF'],
  ['dodge', 'Dodge roll', 'KeyV'], ['map', 'World map', 'KeyM'], ['journal', 'Journal', 'KeyJ'], ['view', 'Camera view', 'F5'],
  ['rotate', 'Rotate log', 'KeyR'], ['shape', 'Build shape', 'KeyB'], ['structs', 'Structures', 'KeyL'],
  ['bless', 'Brush smaller / carve back', 'BracketLeft'], ['bmore', 'Brush bigger / carve next', 'BracketRight'],
  ['detLess', 'Brush detail down', 'KeyZ'], ['detMore', 'Brush detail up', 'KeyX'], ['debug', 'Debug info', 'F3'],
];
// standard gamepad layout: DualSense name / Xbox name
const PBTN = ['Cross / A', 'Circle / B', 'Square / X', 'Triangle / Y', 'L1 / LB', 'R1 / RB', 'L2 / LT', 'R2 / RT', 'Create / View', 'Options / Menu', 'L3 (left stick)', 'R3 (right stick)', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'PS / Xbox button', 'Touchpad'];
const PACT = [
  ['jump', 'Jump / swim up', 0], ['crouch', 'Sneak / fly down / close menus', 1], ['drop', 'Drop held item', 2], ['inv', 'Bag and crafting', 3],
  ['prev', 'Previous slot', 4], ['next', 'Next slot', 5], ['use', 'Use / place', 6], ['mine', 'Mine / attack', 7],
  ['sprint', 'Sprint', 10], ['pick', 'Dodge roll (creative: pick block)', 11], ['swap', 'Swap hands', 12], ['fly', 'Fly (creative)', 13],
  ['rotate', 'Rotate log', 14], ['shape', 'Build shape', 15], ['view', 'Journal (tap) / camera view (hold)', 8], ['map', 'World map', 17], ['pause', 'Pause', 9],
];
const KB = { bind: {}, pad: {}, map: null, pmap: null, capture: null };
const kbName = c => !c ? 'None' : c.startsWith('Key') ? c.slice(3) : c.startsWith('Digit') ? c.slice(5) : ({ Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt', BracketLeft: '[', BracketRight: ']', Backquote: '`', Minus: '-', Equal: '=', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', CapsLock: 'Caps Lock', ArrowUp: 'Up arrow', ArrowDown: 'Down arrow', ArrowLeft: 'Left arrow', ArrowRight: 'Right arrow' }[c] || c);
function kbLoad() {
  let k = {}, p = {}; try { k = JSON.parse(localStorage.getItem('umv_keys') || '{}') || {}; p = JSON.parse(localStorage.getItem('umv_pad') || '{}') || {}; } catch (e) { }
  KB.bind = {}; for (const [a, , d] of KACT) KB.bind[a] = typeof k[a] === 'string' ? k[a] : d;
  KB.pad = {}; for (const [a, , d] of PACT) KB.pad[a] = Number.isInteger(p[a]) ? p[a] : d;
  kbBuild();
}
function kbBuild() {
  const m = {}; for (const [a, , d] of KACT) if (KB.bind[a] !== d) m[KB.bind[a]] = d;
  for (const [a, , d] of KACT) if (KB.bind[a] !== d && !(d in m)) m[d] = null; // the old key of a moved action goes quiet
  KB.map = Object.keys(m).length ? m : null;
  const pm = {}; let moved = false; for (const [a, , d] of PACT) { pm[d] = KB.pad[a]; if (KB.pad[a] !== d) moved = true; }
  KB.pmap = moved ? pm : null;
}
function kbSave() { try { localStorage.setItem('umv_keys', JSON.stringify(KB.bind)); localStorage.setItem('umv_pad', JSON.stringify(KB.pad)); } catch (e) { } kbBuild(); }
// give an action a new key; the action that had that key gets this one's old key, so nothing is left doubled up
function kbSet(list, store, a, v) { const old = store[a]; for (const [b] of list) if (b !== a && store[b] === v) store[b] = old; store[a] = v; kbSave(); }
function kbReset(which) { if (which !== 'pad') for (const [a, , d] of KACT) KB.bind[a] = d; if (which !== 'keys') for (const [a, , d] of PACT) KB.pad[a] = d; kbSave(); }
function kbEvent(e) {
  if (e.__kb) return;
  if (KB.capture && e.type === 'keydown') { e.preventDefault(); e.stopImmediatePropagation(); const f = KB.capture; KB.capture = null; f(e.code); return; }
  if (!KB.map || !(e.code in KB.map) || /INPUT|TEXTAREA|SELECT/.test(e.target && e.target.tagName)) return;
  e.stopImmediatePropagation(); const to = KB.map[e.code];
  if (to === null) { if (e.code === 'Space' || e.code === 'Tab' || e.code.startsWith('Arrow') || /^F\d/.test(e.code)) e.preventDefault(); return; }
  const ev = new KeyboardEvent(e.type, { code: to, key: e.key, repeat: e.repeat, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey, bubbles: true, cancelable: true });
  ev.__kb = 1; (e.target || window).dispatchEvent(ev); if (ev.defaultPrevented || to === 'Space' || to === 'Tab' || /^F\d/.test(to)) e.preventDefault();
}
addEventListener('keydown', kbEvent, true); addEventListener('keyup', kbEvent, true);
// controller: while playing, the game reads the buttons through this remap
const PAD_RAW = navigator.getGamepads ? navigator.getGamepads.bind(navigator) : null;
const NOBTN = { pressed: false, touched: false, value: 0 };
function padView(g) {
  const src = g.buttons, out = Array.from(src);
  for (const d in KB.pmap) { const b = KB.pmap[d]; out[d] = src[b] || NOBTN; }
  return { id: g.id, index: g.index, connected: g.connected, mapping: g.mapping, timestamp: g.timestamp, axes: g.axes, buttons: out, vibrationActuator: g.vibrationActuator, hapticActuators: g.hapticActuators };
}
if (PAD_RAW) navigator.getGamepads = function () {
  const a = PAD_RAW(); if (!KB.pmap || typeof game === 'undefined' || !(game.state === 'play' || game.state === 'spectate')) return a;
  return Array.from(a, g => g ? padView(g) : g);
};
kbLoad();
