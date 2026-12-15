// ---------- inventory look, fast moves and controller menus ----------
// The bag screen in the familiar block-game layout (armor, player, 2x2 crafting, 27-slot bag, hotbar) inside a panel framed
// by animated RGB light, with an RGB ring on the slot under the mouse or controller.
// Fast moves: double-click (double-press on a controller) sends an item to an empty slot on the other side; holding the
// controller's confirm button sends it to the hotbar; Shift+double-click, R1 or the Bulk move button moves every stack of
// that kind across. Every menu, Settings included, can be driven with the D-pad: it jumps between buttons, sliders, lists
// and slots, and left/right change the slider or list it is on.
const IUI = { on: false, foc: null, key: null, rep: 0, dir: '', hold: null, last: null, bulk: false, lastId: -1 };
const IU_SEL = 'button:not([disabled]),input:not([type=hidden]),select,textarea,[data-g],[data-c],.rec.ok,.rec[data-r],.gent,a[href]';
(function iuStyle() {
  const RGB = 'conic-gradient(from var(--ia),#22e6ff,#3a6bff,#ff3fd0,#ffb347,#22e6ff)';
  const css = `@property --ia{syntax:'<angle>';inherits:true;initial-value:0deg}
@keyframes iaspin{to{--ia:360deg}}
@keyframes iaglow{0%,100%{box-shadow:0 0 18px rgba(34,230,255,.35),0 0 46px rgba(255,63,208,.14),0 20px 60px rgba(0,0,0,.6)}33%{box-shadow:0 0 18px rgba(255,63,208,.38),0 0 46px rgba(255,179,71,.14),0 20px 60px rgba(0,0,0,.6)}66%{box-shadow:0 0 18px rgba(58,107,255,.4),0 0 46px rgba(34,230,255,.14),0 20px 60px rgba(0,0,0,.6)}}
#inv .tab{border:3px solid transparent;border-radius:14px;background:linear-gradient(#1e1d26,#121118) padding-box,${RGB} border-box;animation:iaspin 5s linear infinite,iaglow 6s ease-in-out infinite;max-width:1000px;padding:16px 18px}
#inv.nobook .tab{width:auto}#inv.nobook #bookBox{display:none}#inv.nobook .invwrap{grid-template-columns:minmax(0,auto)}
#inv .invwrap{justify-content:center}@media(min-width:761px){#inv:not(.nobook) #catBox{max-width:470px}}
.ihead{display:flex;align-items:center;gap:6px;margin:0 0 10px}.ihead b{font-size:17px;letter-spacing:.04em;margin-right:auto;background:linear-gradient(90deg,#9ff3ff,#c9a8ff,#ffb8e8);-webkit-background-clip:text;background-clip:text;color:transparent}
.ibtn{background:#24232e;border:2px solid #3b3a4a;border-radius:8px;padding:4px 10px;font-weight:800;font-size:12px;min-height:30px;color:#e8e4f4}
.ibtn.on{border-color:transparent;background:linear-gradient(#2e2c3c,#2e2c3c) padding-box,${RGB} border-box}
.ilbl{font-size:11px;font-weight:800;letter-spacing:.06em;color:#a9a4bd;margin:10px 0 4px;text-transform:uppercase}
#inv .slot{background:linear-gradient(#25242d,#18171f);border:2px solid;border-color:#0a090e #4b4959 #4b4959 #0a090e;border-radius:4px;transition:box-shadow .12s,transform .12s}
#inv .slot:hover,#inv .slot.pfoc{border-color:transparent;background:linear-gradient(#33313f,#201f2a) padding-box,${RGB} border-box;box-shadow:0 0 10px rgba(90,150,255,.55),0 0 18px rgba(255,70,210,.3);transform:scale(1.06);z-index:1}
#inv .slot.dragon{border-color:#7ee05a}#inv .slot.trash{background:rgba(160,40,30,.35);border-color:#7a3a30}
#inv .slot.out.ready{border-color:var(--ember2);box-shadow:0 0 10px rgba(255,178,90,.45)}
#inv #pview{width:80px;height:140px;background:radial-gradient(#2e2c3a,#100f15);border:2px solid;border-color:#0a090e #4b4959 #4b4959 #0a090e;border-radius:4px}
#topBox .pl .cg{position:relative;padding-top:16px}#topBox .pl .cg::before{content:'Crafting';position:absolute;top:0;left:0;font-size:11px;font-weight:800;letter-spacing:.06em;color:#a9a4bd;text-transform:uppercase}
#iuPadHint{display:none}body.pad #iuPadHint{display:block}body.pad #inv .invL>.note.small:not(#iuPadHint){display:none}
body.pad .screen .pfoc:not(.slot){outline:3px solid #ffe14a;outline-offset:2px;box-shadow:0 0 12px rgba(255,225,74,.55)}
@media(max-width:560px){#inv #pview{width:48px;height:84px}#inv .tab{padding:12px 10px}}
@media(max-width:420px){#inv .sgrid{grid-template-columns:repeat(9,33px);gap:2px}#inv .slot{width:33px;height:33px}#inv .slot img{width:24px;height:24px}#inv .cat{grid-template-columns:repeat(auto-fill,33px);gap:2px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();
function iuSetup() {
  const L = document.querySelector('#inv .invL'); if (!L || $('iuHead')) return;
  L.insertAdjacentHTML('afterbegin', '<div class="ihead" id="iuHead"><b>Inventory</b><button class="ibtn" id="iuBulk" title="Turn on, then click or tap an item to move every stack of that kind across">Bulk move</button><button class="ibtn" id="iuBook">Recipe book</button></div>');
  $('barGrid').insertAdjacentHTML('beforebegin', '<div class="ilbl">Hotbar</div>'); $('barGrid').style.marginTop = '0';
  $('barGrid').insertAdjacentHTML('afterend', '<p class="note small" id="iuPadHint"></p>');
  const n = L.querySelector('.note.small:not(#iuPadHint)'); if (n) n.textContent = 'Click to pick up or place. Right click (long press on phones) splits a stack. Shift-click (double tap) moves it across. Double-click sends it to an empty slot, Shift+double-click moves every stack of that kind. Drag with a stack to share it out. Number keys swap with the hotbar.';
  $('iuBulk').addEventListener('click', () => { IUI.bulk = !IUI.bulk; $('iuBulk').classList.toggle('on', IUI.bulk); });
  $('iuBook').addEventListener('click', iuBook);
  const inv = $('inv'), at = e => { const d = e.target.closest && e.target.closest('[data-g]'); return d ? [d.dataset.g, +d.dataset.i] : null; };
  const bulkTap = e => { const t = at(e); if (!IUI.bulk || !t || t[0] === 'out' || t[0] === 'trash' || P.cursor) return; const g = grids()[t[0]]; if (!g || !g.get(t[1])) return; e.stopPropagation(); e.preventDefault(); iuBulk(t[0], t[1]); };
  inv.addEventListener('mousedown', e => { const t = at(e); if (t && e.shiftKey) { const g = grids()[t[0]], s = g && g.get(t[1]); if (s) IUI.lastId = s.id; } bulkTap(e); }, true);
  inv.addEventListener('touchstart', bulkTap, { capture: true, passive: false });
  inv.addEventListener('dblclick', e => { const t = at(e); if (!t || t[0] === 'out' || t[0] === 'trash') return; e.preventDefault(); if (e.shiftKey) iuBulk(t[0], t[1], IUI.lastId); else if (!P.cursor) iuSend(t[0], t[1], 'empty'); });
}
function iuBook() { const on = $('inv').classList.toggle('nobook'); try { localStorage.setItem('umvBook', on ? '0' : '1'); } catch (e) { } $('iuBook').classList.toggle('on', !on); }
// stations always open with the recipe book showing
function iuBookInit() { let v = null; try { v = localStorage.getItem('umvBook'); } catch (e) { } const show = (typeof station !== 'undefined' && station !== 'hand') || (v ? v === '1' : innerWidth >= 900); $('inv').classList.toggle('nobook', !show); const b = $('iuBook'); if (b) b.classList.toggle('on', show); }
// send one stack across: 'hot' merges into the hotbar first (from the hotbar: into the bag), 'empty' takes the first empty slot on the other side
function iuSend(gn, i, mode) {
  const G = grids(), g = G[gn]; if (!g) return false; const s = g.get(i); if (!s) return false;
  const other = gn === 'bag' ? (G.chest && mode === 'empty' ? rng(G.chest, 0, G.chest.n) : rng(G.bar, 0, 9)) : gn === 'bar' ? (G.chest && mode === 'empty' ? rng(G.chest, 0, G.chest.n) : rng(G.bag, 0, 27)) : [...rng(G.bar, 0, 9), ...rng(G.bag, 0, 27)];
  if (mode === 'empty') for (const [t, k] of other) if (!t.get(k) && (!t.ok || t.ok(s, k)) && s.n <= lim(t, k, s.id)) { t.set(k, s); g.set(i, null); tookFrom(gn, s); sfx('pick'); renderInv(); return true; }
  const n0 = s.n; stackInto(s, other); if (s.n < n0) tookFrom(gn, s); if (!s.n) g.set(i, null);
  if (s.n === n0) { toast(gn === 'bag' ? 'Hotbar is full' : 'No room'); renderInv(); return false; }
  sfx('pick'); renderInv(); return true;
}
// move every stack of one kind out of the section it sits in
function iuBulk(gn, i, id) {
  const G = grids(), g = G[gn]; if (!g || gn === 'out' || gn === 'trash') return; const s = g.get(i); if (s) id = s.id; if (id == null || id < 0) return;
  let moved = 0; for (let k = 0; k < g.n; k++) { const t = g.get(k); if (!t || t.id !== id) continue; const n0 = t.n; quickMove(G, gn, k); const t2 = g.get(k); moved += n0 - (t2 ? t2.n : 0); }
  if (moved) { sfx('pick'); toast('Moved ' + moved + ' ' + ITEMS[id].name.toLowerCase()); } else toast('No room');
  renderInv();
}
// ----- D-pad focus for every menu -----
function iuRoot() {
  const inv = $('inv'); if (!inv.classList.contains('hide')) return inv;
  let best = null, bz = -1; document.querySelectorAll('.screen:not(.hide)').forEach(s => { const z = +getComputedStyle(s).zIndex || 0; if (z >= bz) { bz = z; best = s; } }); return best;
}
function iuEls(root) { return root ? Array.from(root.querySelectorAll(IU_SEL)).filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') : []; }
function iuKeyOf(e) { const d = e.dataset; return d.g != null ? `[data-g="${d.g}"][data-i="${d.i}"]` : d.c != null ? `[data-c="${d.c}"]` : d.r != null ? `.rec[data-r="${d.r}"]` : d.t != null ? `[data-t="${d.t}"]` : e.id ? '#' + e.id : null; }
function iuCur(root) {
  if (IUI.foc && IUI.foc.isConnected && root && root.contains(IUI.foc) && IUI.foc.getClientRects().length) return IUI.foc;
  const e = IUI.key && root && root.querySelector(IUI.key); if (e && e.getClientRects().length) { iuFocus(e, true); return e; }
  return null;
}
function iuFocus(e, quiet) {
  if (IUI.foc && IUI.foc !== e) IUI.foc.classList.remove('pfoc'); IUI.foc = e || null;
  if (!e) { IUI.key = null; $('tip').classList.add('hide'); return; }
  IUI.on = true; e.classList.add('pfoc'); IUI.key = iuKeyOf(e); if (!quiet) e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const r = e.getBoundingClientRect(); PAD.cx = r.left + r.width / 2; PAD.cy = r.top + r.height / 2; padCursor(false);
  const cu = $('cursor'); cu.style.left = PAD.cx + 14 + 'px'; cu.style.top = PAD.cy + 14 + 'px';
  const tip = $('tip'), d = e.dataset; let s = null;
  if (d.g != null && game.state === 'ui') { hover = [d.g, +d.i]; const g = grids()[d.g]; s = g && g.get(+d.i); }
  if (s && !quiet) { tip.innerHTML = itemTip(s); tip.style.left = Math.min(r.right + 8, innerWidth - 220) + 'px'; tip.style.top = r.top + 'px'; tip.classList.remove('hide'); }
  else if (d.c != null && !quiet) { tip.textContent = ITEMS[+d.c].name; tip.style.left = r.right + 8 + 'px'; tip.style.top = r.top + 'px'; tip.classList.remove('hide'); }
  else if (!quiet) tip.classList.add('hide');
}
function iuDefault(root, els) {
  if (root && root.id === 'inv') { const e = root.querySelector(`[data-g="bar"][data-i="${P.sel}"]`); if (e) return e; }
  return els[0];
}
function iuMove(root, dx, dy) {
  const els = iuEls(root); if (!els.length) return; const cur = iuCur(root);
  if (!cur) { const u = document.elementFromPoint(PAD.cx, PAD.cy), h = u && u.closest(IU_SEL); iuFocus(h && root.contains(h) && els.includes(h) ? h : iuDefault(root, els)); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
  const sc = new Map(), scroller = n => { if (!sc.has(n)) { const cs = getComputedStyle(n); sc.set(n, /auto|scroll|hidden/.test(cs.overflowY + cs.overflowX)); } return sc.get(n); };
  const clipOf = (e, x, y) => { for (let n = e.parentElement; n && n !== root; n = n.parentElement) if (scroller(n)) { const q = n.getBoundingClientRect(); if (x < q.left || x > q.right || y < q.top || y > q.bottom) return n; } return null; };
  for (const e of els) {
    if (e === cur) continue; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const cl = clipOf(e, x, y); if (cl && !cl.contains(cur)) continue; // scrolled out of a list: reachable only from inside that list
    const along = (x - ax) * dx + (y - ay) * dy, side = Math.abs((x - ax) * dy + (y - ay) * dx); if (along < 6) continue;
    const v = along + side * 2.4; if (v < bs) { bs = v; best = e; }
  }
  if (best) iuFocus(best); else padRumble(.1, 0, 40);
}
// left/right on a slider, list or tick box changes it; returns false when the focused thing isn't one
function iuAdjust(e, dir) {
  if (!e || e.tagName !== 'INPUT' && e.tagName !== 'SELECT') return false;
  if (e.type === 'range') { const mn = +e.min || 0, mx = e.max === '' ? 100 : +e.max, st = +e.step || 1, k = Math.max(st, Math.round((mx - mn) / 30 / st) * st); e.value = clamp(+e.value + dir * k, mn, mx); }
  else if (e.tagName === 'SELECT') { const n = e.options.length; if (!n) return true; e.selectedIndex = clamp(e.selectedIndex + dir, 0, n - 1); }
  else if (e.type === 'checkbox') { if (e.checked === (dir > 0)) return true; e.checked = dir > 0; }
  else return false;
  e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); sfx('pick'); return true;
}
function iuClickAt(e, btn) { const r = e.getBoundingClientRect(); PAD.cx = r.left + r.width / 2; PAD.cy = r.top + r.height / 2; padClick(btn); }
function iuHint() {
  const h = $('iuPadHint'); if (!h || !PAD.on) return; const L = padLabel;
  h.innerHTML = `D-pad or left stick moves between slots. ${L(0)} picks up or places, hold ${L(0)} sends it to the hotbar, press ${L(0)} twice to send it to an empty slot. ${L(2)} splits a stack, ${L(3)} moves it across, ${L(5)} moves every stack of that kind, ${L(4)} shows the recipe book, ${L(1)} closes.`;
}
// called by the controller code while a menu is open; true when it handled the frame
function padUI(g, b, hit, lx, ly, ry, dt, st) {
  const root = iuRoot(), inv = root && root.id === 'inv';
  let dir = b(12) ? 'u' : b(13) ? 'd' : b(14) ? 'l' : b(15) ? 'r' : '';
  if (!dir && inv && Math.hypot(lx, ly) > .55) dir = Math.abs(lx) > Math.abs(ly) ? (lx < 0 ? 'l' : 'r') : (ly < 0 ? 'u' : 'd');
  if (!inv && (lx || ly) && !dir) { if (IUI.foc) iuFocus(null); IUI.on = false; return false; } // the stick steers the free pointer outside the bag
  if (!root) { IUI.on = false; return false; }
  let cur = iuCur(root);
  if (dir) {
    const first = dir !== IUI.dir; IUI.rep = first ? .3 : IUI.rep - dt;
    if (first || IUI.rep <= 0) {
      if (!first) IUI.rep = .085;
      const dx = dir === 'l' ? -1 : dir === 'r' ? 1 : 0, dy = dir === 'u' ? -1 : dir === 'd' ? 1 : 0;
      if (!cur && dx) { const u = document.elementFromPoint(PAD.cx, PAD.cy), h = u && u.closest('input,select'); if (h && root.contains(h)) { iuFocus(h); cur = h; } }
      if (!(dx && iuAdjust(cur, dx))) iuMove(root, dx, dy);
      cur = IUI.foc;
    }
  }
  IUI.dir = dir;
  if (!cur && !dir) { if (inv && (hit(0) || hit(2) || hit(3) || hit(5))) { iuMove(root, 0, 0); cur = IUI.foc; } else if (!inv) { IUI.on = false; return false; } }
  if (ry && cur) { let n = cur.parentElement; while (n && n !== document.body && !(n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement; if (n && n !== document.body) n.scrollTop += ry * 700 * dt; }
  const d = cur ? cur.dataset : {}, slot = inv && cur && d.g != null && d.g !== 'out' && d.g !== 'trash', now = performance.now();
  if (inv) {
    iuHint();
    if (hit(1) || hit(9)) { closeInv(); return true; }
    if (hit(4)) iuBook();
    if (!cur) return true;
    if (hit(0)) {
      if (slot && IUI.last && IUI.last.key === IUI.key && now - IUI.last.at < 330) { // second press: send to an empty slot
        const G = grids(), gg = G[d.g], i = +d.i; if (IUI.last.picked && P.cursor && gg && !gg.get(i)) { gg.set(i, P.cursor); P.cursor = null; }
        IUI.last = null; IUI.hold = null; iuSend(d.g, i, 'empty');
      } else if (slot) IUI.hold = { key: IUI.key, t: 0, used: false };
      else { IUI.hold = null; iuClickAt(cur, 0); }
    }
    if (IUI.hold && b(0)) {
      IUI.hold.t += dt;
      if (!IUI.hold.used && IUI.hold.t > .42 && IUI.hold.key === IUI.key && !P.cursor) { IUI.hold.used = true; const gg = grids()[d.g]; if (gg && gg.get(+d.i)) { if (iuSend(d.g, +d.i, 'hot')) padRumble(.2, .35, 60); } }
    } else if (IUI.hold && !b(0)) {
      const h = IUI.hold; IUI.hold = null;
      if (!h.used && h.key === IUI.key) { const had = !!P.cursor; iuClickAt(cur, 0); IUI.last = { key: IUI.key, at: now, picked: !had && !!P.cursor }; }
    }
    if (hit(2)) iuClickAt(cur, 2);
    if (hit(3) && slot) slotClick(d.g, +d.i, false, true);
    if (hit(5) && slot) iuBulk(d.g, +d.i);
    IUI.on = true; return true;
  }
  // other menus
  if (hit(1) || hit(3) || (hit(9) && st === 'pause')) {
    if (st === 'ui') closeInv(); else if (st === 'pause' && root.id === 'pause') $('bResume').click();
    else { const bk = Array.from(root.querySelectorAll('button')).find(x => x.getClientRects().length && /^(back|close|done|resume)$/i.test(x.textContent.trim())); if (bk) bk.click(); else if (st === 'pause') $('bResume').click(); }
    iuFocus(null); IUI.on = false; return true;
  }
  if (cur && hit(0)) { if (cur.type === 'range') padRumble(.1, 0, 30); else iuClickAt(cur, 0); }
  if (cur && hit(2)) iuClickAt(cur, 2);
  IUI.on = !!IUI.foc || !!dir; return true;
}
{
  const _iuOpen = openInv; openInv = function (ctx) { const r = _iuOpen(ctx); iuSetup(); iuBookInit(); IUI.hold = IUI.last = null; iuFocus(null); if (PAD.on && document.body.classList.contains('pad')) { const root = iuRoot(); if (root) iuFocus(iuDefault(root, iuEls(root))); } return r; };
  const _iuClose = closeInv; closeInv = function () { const r = _iuClose(); iuFocus(null); IUI.on = false; IUI.hold = null; IUI.bulk = false; const b = $('iuBulk'); if (b) b.classList.remove('on'); return r; };
  const _iuRI = renderInv; renderInv = function () { const r = _iuRI(); if (IUI.key) { const c = iuCur($('inv')); if (c && PAD.on) iuFocus(c); } return r; };
  const _iuRT = renderTop; renderTop = function () { const r = _iuRT(); if (IUI.key && game.state === 'ui') iuCur($('inv')); return r; };
}
