// ===== Combat and people: blocking and parrying, dodging, bows, thrown spears; traders, raider camps, base raids =====
// Block: hold use with a sword, club or shield (a shield also works from the off hand). Block just as a hit lands to parry:
// no damage, and the attacker staggers back. Dodge (V, the DODGE button, or a quick tap of the controller's Circle / B):
// a quick dash that nothing can hit. Bow: hold use to draw, let go to shoot (a tap draws fully and shoots by itself).
// Spear: use to throw it; pick it back up where it lands. Wandering traders swap goods by day. Raider camps hold loot
// behind a palisade; killing every raider puts out the camp's war fire for good. Every fourth night from day 4 is a
// hard night: if you are at your base, three waves of creatures come for it and break through weak walls.
defI('bow', 'Hunting bow', tl('bow', 0, 1, 1, 240));
defI('arrow', 'Arrow', {});
defI('wooden_shield', 'Wooden shield', tl('shield', 0, 1, 1, 160, { guard: .6 }));
defI('iron_shield', 'Iron shield', tl('shield', 0, 1, 2, 480, { guard: .82 }));
for (const [o, n, ins, st] of [['bow', 1, [['stick', 3], ['fiber', 3]], 'bench'], ['arrow', 4, [['flint', 1], ['stick', 1], ['fiber', 1]], 'hand'], ['wooden_shield', 1, [['planks', 3], ['stick', 1]], 'hand'], ['iron_shield', 1, [['iron_ingot', 2], ['planks', 2], ['hide', 1]], 'bench']])
  RECIPES.push({ out: I[o], n, ins: ins.map(([k, c]) => [I[k], c]), st });
const CB = { draw: -1, held: false, blocking: false, blockT: 0, dodgeT: 0, dodgeCd: 0, dash: [0, 0], touchBlock: false, padPrev: false, padT: 0, told: {}, raid: null, lastRaid: 0, warned: 0, trader: null, tradeT: 0, uiT: 0, hud: null };
const _cbV = new THREE.Vector3(), _cbD = new THREE.Vector3(), _cbF = new THREE.Vector3(), _cbT = new THREE.Vector3(), _cbE = new THREE.Vector3();
// ----- icons and the held view of the new items
const CB_ICON = {
  bow: p => { for (const [x, y] of [[4, 1], [5, 2], [6, 3], [7, 4], [8, 5], [8, 6], [9, 7], [9, 8], [8, 9], [8, 10], [7, 11], [6, 12], [5, 13], [4, 14]]) p('#8a6236', [x, y, 2, 1]); p('#e8e0c8', [3, 1, 1, 14]); p('#4a3020', [9, 7, 1, 2]); },
  arrow: p => { for (let i = 0; i < 9; i++) p('#8a6236', [3 + i, 12 - i]); p('#5a5a62', [11, 2, 3, 2], [12, 4, 2, 1], [13, 1, 1, 1]); p('#e8e0d0', [2, 12, 2, 1], [2, 13, 1, 2], [4, 13, 1, 1]); },
  wooden_shield: p => { p('#8a6236', [3, 2, 10, 12]); p('#5a3d22', [3, 2, 10, 1], [3, 13, 10, 1], [3, 2, 1, 12], [12, 2, 1, 12], [3, 6, 10, 1], [3, 10, 10, 1]); p('#9aa0a6', [7, 7, 2, 2]); },
  iron_shield: p => { p('#b8bec4', [3, 2, 10, 12]); p('#7a8086', [3, 2, 10, 1], [3, 13, 10, 1], [3, 2, 1, 12], [12, 2, 1, 12], [7, 2, 2, 12]); p('#e8ecef', [5, 4, 1, 3]); },
  rare_pelt: p => { p('#f0ead8', [3, 3, 10, 10], [2, 5, 1, 6], [13, 5, 1, 6], [5, 2, 6, 1], [5, 13, 6, 1]); p('#e0c060', [6, 6, 3, 3]); p('#fff8e8', [4, 4, 2, 2]); },
};
const _cbIcon = itemIcon;
itemIcon = function (id) { if (iconCache[id]) return iconCache[id]; const f = ITEMS[id] && CB_ICON[ITEMS[id].key]; if (!f) return _cbIcon(id); const c = pix(f); iconCvs[id] = c; return iconCache[id] = c.toDataURL(); };
const _cbVM = setViewModel;
setViewModel = function (id) {
  const was = vm.userData.id; _cbVM(id); if (was === id || id < 0 || id === undefined) return;
  const it = ITEMS[id], ty = it.tool && it.tool.type; if (ty !== 'bow' && ty !== 'shield') return;
  const g = vm.children[vm.children.length - 1]; if (!g) return; while (g.children.length) g.remove(g.children[0]);
  const add = (w, h, d, x, y, z, col, rz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), vmMat(col)); m.position.set(x, y, z); m.rotation.z = rz || 0; m.renderOrder = 999; g.add(m); };
  if (ty === 'bow') { cbBowVM(g); return; }
  else { const iron = it.key.startsWith('iron'); add(.36, .44, .04, 0, .06, 0, iron ? 0xb8bec4 : 0x8a6236); add(.4, .04, .05, 0, .27, 0, iron ? 0x7a8086 : 0x5a3d22); add(.4, .04, .05, 0, -.15, 0, iron ? 0x7a8086 : 0x5a3d22); add(.08, .08, .06, 0, .06, -.02, 0x4a4a52); g.rotation.set(-.1, -.5, 0); }
};
const CB_BOW = { pal: 'cca884d8b490b4906c9c7860d8b49ca88460c09c78603c24543024909c9c90909c9ca8a89c9ca8849090848490909ca8787878603c30786c608478787860546030249c9c9c6c54486c48306c3c30906c5478543c90848484786c846048a878609c78549c6c54784830543018b4846ca8846cb49078a8b4b4c0c0cca8a8b4b4c0c0b4b4c09ca8b4846c6c543c247860606c5454c09c846c3c2484544890604884543c', c: "1=701>711<721<631?741?801>851@811A811A961B961C95176709580319022:020;000<100<200;001<101:010<2019011=102<110:210<021>111>112:120?211>220?032@121>131>042A0437122=221>130:041:0538033B222:231:141C14270637133D0527054714371527153E06470448123>233D232C241F1447242G163A073H0747162I173J1547065716572447243A252A1Q311R6K0G;H0G<I0F;A0F<L0E<L2E:E2D:E3E:73E;70D;A0C;H0C:I0C9H1D9E0D9H0D:82D<71D<80D<M2E<E2E;70B:N0A:31E<83D;71C<E0A930@:O0@9O0?930>830<7N0=7P0=830?830B9Q1B:R2D971D:E2F;82F<71E:S1E9E0E:80E;H3F:71F<E3F;A2F:E2E970E9A2F9E0F:80F9E1G<A2G<A1F9E2G;A3G;H2G:I3G:I2G9I1H;J1G;72H;P1G970G9A0G:A2I;O0H;O1I;32J;53H;51J;32J:T2H:P0I;T2K;U2K:22I:U2H9J1H9Q0H9J0J;U1J:31K;31K:O3H:O1I9P0I9J0H:Q0J:52L:22I9P2J931J930I:P0K:U1L:52L920J9Q0L:U2M:22M9V2K950L9O0M951M9U1L9U1M:51K9P1K830K930N9U1N9U1N8U2N922N822M8T2L8O2K8Q1L830L8Q0N8U1O8T0O8U2O8T2N7U2M7O1M831M730M8O0O7T1P7U1O7O1P822O7T1N730P7T1Q7T2P7T2P8V0N7O0P621Q6U1N6O0Q6U1P652Q722P6T2O6U1O6O0O6O2R6K2Q6U0R6K1R571S5A0Q5K1W2W0W2X2W2X1X2Y1W3Z1W1[2W3Z1V3\\2W1W2V3;1U3:0V3X0W3[0V2;0V191V1;0W1<1U4<2V1\\2V2Y2U3<0U3;2U4\\1T4]0T4B0U2<1U1<2U2<2S5A2P5U1P550R571T5A1U292U1\\2T4C2T5H2R572Q5N1Q5N1S4H0T3<2S4H0S570S4A1T292T3Y0T2<2T2<1Q472Q470R4^1T392S3_0S3`2R471R471S3G1S2<2R3I1R3a1P311:341934183108470757085715572547174b2537263H184726572647273H07671757274I08672757284719471957096727672857294A186729570:570:6828671:571:670;671;670;7H0977187728770<6H087H2:570<8O1?952C9I3D:I2D;82C<70C<H0>9O0:7A1977297729671=831@950B;J0;8c2:672C:I2C;70?:52;673C:H3C;H1B<I1B;Q0A;U0=9U1:772B9J2B:J1A;30@;20>:T0<9T0:871:872<6H2B<b2:772;7H2>8O2?952@9O2A9P2B;Q0?;U1;8N2:872<7d2=7U2=852?832A:O3B;S1@;O1<9U1<8O2;8e3B:E2A;51?;O1=952@;51>;U1>:51=:U2>9T2@:U2?;51;952<8T2?:T2>;22<952=9T2>:T2=:5" };
// the player's own bow (made in Rodin, rebuilt as small cubes): limbs bend, the string pulls back to a nocked arrow, then snaps forward
const CB_BS = .015, CB_BGZ = 3.5, CB_BGY = 20.5; // cube size; string line and grip centre in the model's cells
function cbBowGeo(keep) {
  const c = CB_BOW.c, cells = new Map(), pal = []; for (let i = 0; i < CB_BOW.pal.length; i += 6) pal.push(new THREE.Color('#' + CB_BOW.pal.substr(i, 6)));
  for (let i = 0; i < c.length; i += 4) { const x = c.charCodeAt(i) - 48, y = c.charCodeAt(i + 1) - 48, z = c.charCodeAt(i + 2) - 48; if (keep(y)) cells.set(x + ',' + y + ',' + z, c.charCodeAt(i + 3) - 48); }
  const pos = [], col = [], F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [k, ci] of cells) {
    const [x, y, z] = k.split(',').map(Number), cc = pal[ci];
    for (const [dx, dy, dz] of F) {
      if (cells.has((x + dx) + ',' + (y + dy) + ',' + (z + dz))) continue;
      // model axes: z across the bow (string to belly), y up, x through it. Here: belly points +x, up is +y
      const q = [], ax = dx ? 0 : dy ? 1 : 2, u = (ax + 1) % 3, v = (ax + 2) % 3, sgn = dx + dy + dz;
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const pt = [x, y, z]; pt[ax] += sgn > 0 ? 1 : 0; pt[u] += sgn > 0 ? a : b; pt[v] += sgn > 0 ? b : a; q.push(pt); }
      const shade = dy > 0 ? 1.1 : dy < 0 ? .7 : dx ? .85 : 1;
      for (const [px, py, pz] of q) { pos.push((pz - CB_BGZ) * CB_BS, (py - CB_BGY) * CB_BS, (px - 2) * CB_BS); col.push(cc.r * shade, cc.g * shade, cc.b * shade); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function cbBowVM(g) {
  const mat = vmMat(0xffffff); mat.vertexColors = true; mat.side = THREE.DoubleSide;
  const part = (keep, py) => { const piv = new THREE.Group(); piv.position.set(5.5 * CB_BS, py, 0); const m = new THREE.Mesh(cbBowGeo(keep), mat); m.position.set(-5.5 * CB_BS, -py, 0); m.renderOrder = 999; piv.add(m); g.add(piv); return piv; };
  const top = part(y => y >= 24, 3.5 * CB_BS), bot = part(y => y <= 17, -3.5 * CB_BS); part(y => y > 17 && y < 24, 0);
  const str = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.006, 1, .006), vmMat(0xe8dcc0)); m.renderOrder = 1000; g.add(m); return m; };
  const arrow = new THREE.Group(), am = (w, h, d, x, col) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), vmMat(col)); m.position.x = x; m.renderOrder = 1001; arrow.add(m); return m; };
  am(.5, .012, .012, .25, 0x8a6236); am(.05, .026, .026, .51, 0x5a5a62); am(.018, .034, .006, .535, 0x8a8e94);
  for (const r of [0, 2.09, 4.19]) { const f = am(.09, .03, .004, .06, r ? 0xe8e0d0 : 0xc0392b); f.rotation.x = r; f.position.y = Math.cos(r) * .016; f.position.z = Math.sin(r) * .016; f.rotation.x = r; }
  g.add(arrow); g.rotation.order = 'ZYX'; g.userData.bow = { top, bot, s1: str(), s2: str(), arrow }; CB.bowG = g; cbBowAnim(0);
}
const CB_TIP = [[3.5, 33.5], [3.5, 8.5]].map(([z, y]) => [(z - CB_BGZ) * CB_BS, (y - CB_BGY) * CB_BS]);
function cbBowAnim(dt) {
  const g = CB.bowG; if (!g || !g.parent || !g.userData.bow) return; const B = g.userData.bow;
  const drawing = CB.draw >= 0; CB.relT = (CB.relT ?? 9) + dt; CB.pose = CB.pose || 0;
  CB.pose += ((drawing || CB.relT < .35 ? 1 : 0) - CB.pose) * Math.min(1, dt * 9);
  const pw = drawing ? Math.min(1, CB.draw / .8) : 0; CB.pull = drawing ? pw : Math.max(0, (CB.pull || 0) - dt * 25);
  const vib = Math.sin(CB.relT * 95) * .014 * Math.exp(-CB.relT * 11), e = CB.pose * CB.pose * (3 - 2 * CB.pose), t = performance.now() / 1000;
  // limbs bend back as the string comes to the face, a little shake once fully drawn
  const a = .22 * CB.pull + vib * 1.5; B.top.rotation.z = a; B.bot.rotation.z = -a;
  const tip = (k, s) => { const piv = k ? B.bot : B.top, x0 = CB_TIP[k][0] - piv.position.x, y0 = CB_TIP[k][1] - piv.position.y, c = Math.cos(s), sn = Math.sin(s); return [piv.position.x + x0 * c - y0 * sn, piv.position.y + x0 * sn + y0 * c]; };
  const t1 = tip(0, a), t2 = tip(1, -a), nx = -.27 * CB.pull + vib, ny = 0;
  for (const [m, [x, y]] of [[B.s1, t1], [B.s2, t2]]) { const dx = x - nx, dy = y - ny, l = Math.hypot(dx, dy); m.position.set((x + nx) / 2, (y + ny) / 2, 0); m.scale.y = l; m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; }
  B.arrow.visible = drawing && (R().unlimited || countItem(I.arrow) > 0); B.arrow.position.set(nx, .004, 0);
  const shake = drawing && CB.draw > 1.6 ? .0025 * Math.min(1, (CB.draw - 1.6) / 2) : 0, kick = Math.exp(-CB.relT * 9) * (CB.relT < 1 ? 1 : 0);
  g.rotation.set(-.2 + .5 * e + kick * .06, -.4 + (Math.PI / 2 + .52) * e, .1 - .1 * e + kick * .05);
  g.position.set(-.3 * e + Math.sin(t * 31) * shake, .27 * e + Math.cos(t * 27) * shake - kick * .015, .08 * e + kick * .05);
}
// ----- arrows and thrown spears
const PROJ = [];
function cbShaft(len, col, tip, fl) {
  const g = new THREE.Group(), s = new THREE.Mesh(mobGeo, new THREE.MeshLambertMaterial({ color: col })); s.scale.set(.05, .05, len); g.add(s);
  const h = new THREE.Mesh(mobGeo, new THREE.MeshLambertMaterial({ color: tip })); h.scale.set(.09, .09, .16); h.position.z = len / 2; g.add(h);
  if (fl) for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(mobGeo, new THREE.MeshLambertMaterial({ color: k ? 0xe8e0d0 : fl })); f.scale.set(.012, .07, .13); const r = k * 2.094; f.position.set(Math.sin(r) * .04, Math.cos(r) * .04, -len / 2 + .08); f.rotation.z = -r; g.add(f); }
  scene.add(g); return g;
}
// flight: nose first along the arc, a spin and a fading wobble, a faint trail
function cbPose(p) {
  p.m.position.copy(p.pos); p.m.lookAt(_cbV.copy(p.pos).add(p.vel));
  const k = p.kind === 'spear' ? .4 : 1; p.m.rotateZ(p.age * 16 * k); p.m.rotateX(Math.sin(p.age * 42) * .08 * k * Math.exp(-p.age * 5)); p.m.rotateY(Math.cos(p.age * 37) * .05 * k * Math.exp(-p.age * 5));
  const tr = p.tr; if (!tr) return; const a = tr.geometry.attributes.position.array;
  for (let i = a.length - 3; i >= 3; i--) a[i] = a[i - 3]; a[0] = p.pos.x; a[1] = p.pos.y; a[2] = p.pos.z; tr.geometry.attributes.position.needsUpdate = true; tr.geometry.computeBoundingSphere();
}
function cbShoot(kind, from, vel, owner, dmg, item) {
  const p = { kind, pos: from.clone(), vel, owner, dmg, item, life: 6, age: 0, m: kind === 'spear' ? cbShaft(1.5, 0x7a5232, 0x9aa0a6) : cbShaft(.7, 0x8a6236, 0x4a4a52, owner === 'P' ? 0xc0392b : 0x2a2a2a) };
  const n = 9, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) arr.set([from.x, from.y, from.z], i * 3);
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  p.tr = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xf4ecd8, transparent: true, opacity: kind === 'spear' ? .25 : .4, depthWrite: false })); p.tr.frustumCulled = false; scene.add(p.tr);
  PROJ.push(p); cbPose(p); return p;
}
function cbDrop(p) { p.tr && (scene.remove(p.tr), p.tr.geometry.dispose(), p.tr.material.dispose(), p.tr = null); }
// stuck arrows and spears: in blocks, trees, the ground and creatures. Walk over them to pick them back up before they vanish
const STUCK = [];
function cbStick(p, at, dir, mob, b) {
  cbDrop(p); const len = p.kind === 'spear' ? 1.5 : .7, pen = (p.kind === 'spear' ? .32 : .2) + (mob ? .12 : 0);
  p.m.position.copy(at).addScaledVector(dir, pen - len / 2); p.m.lookAt(_cbV.copy(p.m.position).add(dir)); p.m.rotateZ(Math.random() * 6.3);
  const st = { m: p.m, kind: p.kind, item: p.owner === 'P' ? p.item || (p.kind === 'arrow' && !R().unlimited ? { id: I.arrow } : null) : p.kind === 'arrow' && Math.random() < .6 ? { id: I.arrow } : null, mob, b, age: 0, life: p.kind === 'spear' ? 180 : 60, q: p.m.quaternion.clone() };
  if (mob && mob.mesh && mob.mesh.parent) { scene.updateMatrixWorld(); mob.mesh.attach(p.m); st.q.copy(p.m.quaternion); }
  STUCK.push(st);
  const on = STUCK.filter(o => o.mob && o.mob === mob); if (on.length > 8) cbUnstick(on[0], true);
  if (STUCK.length > 60) cbUnstick(STUCK.find(o => !o.mob) || STUCK[0], false);
  if (!mob) tone(p.kind === 'spear' ? 120 : 190, .08, 'square', .04, 70);
}
function cbUnstick(st, drop) {
  const i = STUCK.indexOf(st); if (i >= 0) STUCK.splice(i, 1);
  if (drop && st.item) { st.m.getWorldPosition(_cbT); spawnDrop(_cbT.x, _cbT.y + .2, _cbT.z, st.item.id, 1, st.item.dur, true); }
  st.m.parent && st.m.parent.remove(st.m); st.m.traverse(o => { if (o.material) o.material.dispose(); });
}
function cbStuck(dt) {
  const w = game.w, play = game.state === 'play' && !P.dead && !P.spectator;
  for (let i = STUCK.length - 1; i >= 0; i--) {
    const st = STUCK[i]; st.age += dt;
    if (st.mob) { if (st.mob.hp <= 0 || !st.mob.mesh || !st.mob.mesh.parent) cbUnstick(st, true); continue; }
    if (st.b && !isOpq(w.get(st.b[0], st.b[1], st.b[2]))) { cbUnstick(st, true); continue; }
    st.life -= dt; if (st.life <= 0) { cbUnstick(st, false); continue; }
    if (st.age < .5) { st.m.quaternion.copy(st.q); st.m.rotateX(Math.sin(st.age * 75) * .14 * (1 - st.age / .5)); }
    if (play && st.age > .6) {
      st.m.getWorldPosition(_cbT); const dx = _cbT.x - P.pos.x, dy = _cbT.y - (P.pos.y + .9), dz = _cbT.z - P.pos.z;
      if (dx * dx + dz * dz < 1.7 && Math.abs(dy) < 1.6) {
        if (st.item) { if (addItem(st.item.id, 1, st.item.dur) > 0) continue; toast('+1 ' + ITEMS[st.item.id].name); }
        tone(520, .06, 'triangle', .04, 300); cbUnstick(st, false);
      }
    }
  }
}
function cbEnd(p, i) { PROJ.splice(i, 1); cbDrop(p); scene.remove(p.m); p.m.traverse(o => { if (o.material) o.material.dispose(); }); }
function cbProj(dt) {
  const w = game.w;
  for (let i = PROJ.length - 1; i >= 0; i--) {
    const p = PROJ[i]; p.life -= dt; p.age += dt; p.vel.y -= (p.kind === 'spear' ? 14 : 15) * dt; p.vel.multiplyScalar(1 - .1 * dt);
    const step = p.vel.length() * dt, dir = _cbD.copy(p.vel).normalize(); let hit = null, ht = step;
    for (const e of mobs) {
      if (e === p.owner || e === RIDE.e || e.hp <= 0 || (p.owner === 'P' && e.tame) || (p.owner !== 'P' && (MOBDEF[e.type].human || MOBDEF[e.type].camp))) continue;
      const r = rayBox(p.pos, dir, [e.pos.x - e.hw - .05, e.pos.y, e.pos.z - e.hw - .05, e.pos.x + e.hw + .05, e.pos.y + e.h, e.pos.z + e.hw + .05]); if (r && r.t >= 0 && r.t < ht) { ht = r.t; hit = e; }
    }
    if (p.owner !== 'P' && !P.dead && !P.spectator) { const r = rayBox(p.pos, dir, [P.pos.x - .35, P.pos.y, P.pos.z - .35, P.pos.x + .35, P.pos.y + 1.8, P.pos.z + .35]); if (r && r.t >= 0 && r.t < ht) { ht = r.t; hit = 'P'; } }
    let wall = null; for (let s = 0; s < ht; s += .08) { const b = [Math.floor(p.pos.x + dir.x * s), Math.floor(p.pos.y + dir.y * s), Math.floor(p.pos.z + dir.z * s)]; if (isOpq(w.get(b[0], b[1], b[2]))) { ht = s; hit = null; wall = b; break; } }
    p.pos.addScaledVector(dir, ht);
    if (hit === 'P') { damage(p.dmg, 'mob', p.owner && p.owner.pos ? p.owner.pos.clone() : null); cbEnd(p, i); continue; }
    if (hit) {
      if (p.owner === 'P') { hurtMob(hit, p.dmg, P.pos); hitMarker(hit.hp <= 0); comicPop(hit.pos.x, hit.pos.y + hit.h + .25, hit.pos.z, hit.hp <= 0 ? 'K.O.!' : p.kind === 'spear' ? 'THUNK!' : 'THWIP!', hit.hp <= 0 ? 'ko' : 'hit'); }
      else hurtMob(hit, p.dmg, p.owner.pos);
      PROJ.splice(i, 1); cbStick(p, p.pos.clone(), dir.clone(), hit, null); continue;
    }
    if (wall) { PROJ.splice(i, 1); cbStick(p, p.pos.clone(), dir.clone(), null, wall); continue; }
    if (p.life <= 0 || p.pos.y < -5) { if (p.owner === 'P' && p.kind === 'spear' && p.item) spawnDrop(p.pos.x, Math.max(p.pos.y, 1), p.pos.z, p.item.id, 1, p.item.dur, true); cbEnd(p, i); continue; }
    cbPose(p);
  }
  cbStuck(dt);
}
function cbLook() { camera.getWorldPosition(_cbE); const d = lookDir(new THREE.Vector3()); return [_cbE.clone().addScaledVector(d, .4), d]; }
function cbFire(power) {
  CB.draw = -1;
  if (!R().unlimited) { if (!countItem(I.arrow)) { toast('No arrows'); return; } removeItem(I.arrow, 1); }
  const [o, d] = cbLook(); cbShoot('arrow', o, d.multiplyScalar(14 + 22 * power), 'P', Math.round(2 + 6 * power), null);
  wearTool(); CB.relT = 0; tone(240, .12, 'triangle', .07, 110); tone(90, .06, 'sine', .05, 60);
}
function cbThrow() {
  const s = held(), it = heldItem(), [o, d] = cbLook(); let item = null;
  if (!R().unlimited) { item = { id: s.id, dur: Math.max(1, (s.dur ?? it.tool.dur) - 1) }; P.inv[P.sel] = null; invDirty(); }
  d.multiplyScalar(22); d.y += 2; cbShoot('spear', o, d, 'P', Math.round(it.tool.dmg * 1.4), item); vm.userData.swing = 1; tone(160, .15, 'triangle', .06, 90);
}
// ----- blocking, parrying and dodging
function cbBlocker() {
  const it = heldItem(); if (it && it.tool && /shield|sword|club/.test(it.tool.type)) return [it, 'main'];
  const o = P.off && ITEMS[P.off.id]; if (o && o.tool && o.tool.type === 'shield' && !(it && (it.block !== undefined || (it.tool && it.tool.type === 'bow')))) return [o, 'off'];
  return null;
}
function cbWearBlock(b) {
  if (R().unlimited) return; if (b[1] === 'main') return wearTool();
  const s = P.off; s.dur = (s.dur ?? ITEMS[s.id].tool.dur) - 1; if (s.dur <= 0) { toast('Your ' + ITEMS[s.id].name.toLowerCase() + ' broke'); P.off = null; } invDirty();
}
function cbParry(from) {
  comicScreen('PARRY!', 'buff'); sfx('hit'); tone(900, .08, 'square', .05, 1300);
  let best = null, bd = 4; for (const e of mobs) { const d = e.pos.distanceTo(from); if (d < bd) { bd = d; best = e; } }
  if (best) { best.atkCd = Math.max(best.atkCd, 1.8); best.shootT = Math.max(best.shootT || 0, 1.5); _cbV.subVectors(best.pos, P.pos).setY(0).normalize(); best.vel.x += _cbV.x * 7; best.vel.z += _cbV.z * 7; best.vel.y = Math.max(best.vel.y, 4); }
}
const _cbDamage = damage;
damage = function (n, src, from) {
  if ((src === 'mob' || src === 'blast') && CB.dodgeT > 0) { comicScreen('MISS!', 'buff'); return; }
  if (src === 'mob' && from && CB.blocking) {
    const f = lookDir(_cbF).setY(0).normalize(), to = _cbT.subVectors(from, P.pos).setY(0), l = to.length();
    if (l < .05 || f.dot(to.divideScalar(l)) > .34) { // in front of you, within about 70 degrees
      const b = cbBlocker(); if (!b) return _cbDamage(n, src, from);
      if (CB.blockT < .28) return cbParry(from);
      if (R().hunger) P.stamina = Math.max(0, P.stamina - 9); cbWearBlock(b); tone(320, .06, 'square', .05, 200);
      const k = b[0].tool.type === 'shield' ? 1 - b[0].guard : .55; if (n * k < .5) { comicScreen('BLOCK!', 'buff'); return; }
      return _cbDamage(n * k, src, null);
    }
  }
  return _cbDamage(n, src, from);
};
function cbDodge() {
  if (CB.dodgeCd > 0 || P.dead || game.state !== 'play' || RIDE.e || P.fly || P.spectator || !(P.onGround || P.inWater)) return;
  if (R().hunger && P.stamina < 18) { toast('Too tired to dodge'); return; }
  let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + touch.mx + PAD.mx, mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + touch.mz + PAD.mz;
  if (Math.hypot(mx, mz) < .2) { mx = 0; mz = -1; } const l = Math.hypot(mx, mz); mx /= l; mz /= l;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  CB.dash = [(fx * mz + rx * mx) * 13, (fz * mz + rz * mx) * 13]; CB.dodgeT = .32; CB.dodgeCd = .75; P.vel.y = Math.max(P.vel.y, 3.4);
  if (R().hunger) P.stamina -= 18; tone(520, .12, 'sine', .04, 260);
}
addEventListener('keydown', e => { if (e.code === 'KeyV' && game.state === 'play' && e.target.tagName !== 'INPUT') cbDodge(); });
const _cbUpdatePlayer = updatePlayer;
updatePlayer = function (dt) {
  if (CB.dodgeT > 0) { P.vel.x = CB.dash[0]; P.vel.z = CB.dash[1]; }
  const r = _cbUpdatePlayer(dt);
  if ((CB.blocking || CB.draw >= 0) && !RIDE.e && CB.dodgeT <= 0) { const k = Math.hypot(P.vel.x, P.vel.z); if (k > 2.4) { P.vel.x *= 2.4 / k; P.vel.z *= 2.4 / k; } }
  return r;
};
// ----- use: draw the bow, throw the spear, trade with a trader
const CB_INTER = new Set(['chest', 'workbench', 'chemist_bench', 'kiln', 'campfire', 'drying_rack', 'bed', 'bedroll', 'berry_bush', 'brazier'].map(k => B[k]).filter(x => x !== undefined));
const cbInter = () => { const h = ix.target; return h && (CB_INTER.has(h.id) || isDoor(h.id)); };
const cbPad = i => { if (!PAD.on || !navigator.getGamepads) return false; const g = navigator.getGamepads()[PAD.idx], b = g && g.buttons[i]; return !!(b && (b.pressed || b.value > .5)); };
const _cbUse = useAction;
useAction = function () {
  const it = heldItem(), e = ix.ent;
  if (e && MOBDEF[e.type].npc) return cbOpenTrade(e);
  if (it && it.tool && !P.spectator && !cbInter() && !(e && e.tame)) {
    if (it.tool.type === 'bow') { if (CB.draw < 0) { CB.draw = 0; CB.held = mouse.r || cbPad(6); } return; }
    if (it.tool.type === 'spear') return cbThrow();
  }
  return _cbUse();
};
// ----- people: wandering traders and raiders, built from blocks like the old creatures
MOBDEF.trader = { name: 'Wandering trader', hp: 20, hw: .3, h: 1.85, speed: 1.4, run: 4.6, kind: 'npc', npc: true, human: true, drops: [], col: [0x2f5a7a, 0x4a3a2a, 0xe0b890], snd: 240 };
MOBDEF.raider = { name: 'Rock golem', hp: 40, hw: .65, h: 2.2, speed: 1.7, run: 3.3, kind: 'hostile', camp: true, dmg: 4, drops: [['flint', 1, 3], ['copper_ingot', 0, 2]], col: [0x4a4844, 0x3a5a2a, 0xff6a1a], snd: 70 }; // the camps' stone guardians, with a molten core
MOBDEF.archer = { name: 'Raider archer', hp: 12, hw: .3, h: 1.85, speed: 2.4, run: 4.2, kind: 'hostile', human: true, dmg: 2, drops: [['arrow', 1, 4], ['fiber', 0, 2]], col: [0x4a4a22, 0x2a3a22, 0xd8a878], snd: 170 };
function cbHuman(type) {
  const d = MOBDEF[type], g = new THREE.Group(), parts = { legs: [] }, mats = [];
  const M = c => { const m = new THREE.MeshLambertMaterial({ color: c }); m.userData.base = new THREE.Color(c); mats.push(m); return m; };
  const box = (w, h, dd, x, y, z, c, par) => { const m = new THREE.Mesh(mobGeo, M(c)); m.scale.set(w, h, dd); m.position.set(x, y, z); m.layers.enable(2); (par || g).add(m); return m; };
  const limb = (w, h, x, y, c) => { const p = new THREE.Group(); p.position.set(x, y, 0); box(w, h, w, 0, -h / 2, 0, c, p); g.add(p); return p; };
  const [coat, legs, skin] = d.col;
  box(.48, .62, .28, 0, 1.12, 0, coat); const hd = new THREE.Group(); hd.position.set(0, 1.64, 0); g.add(hd); parts.head = hd;
  box(.4, .4, .4, 0, 0, 0, skin, hd); box(.08, .06, .02, .1, .02, -.205, 0x222222, hd); box(.08, .06, .02, -.1, .02, -.205, 0x222222, hd);
  if (type === 'trader') { box(.64, .05, .64, 0, .23, 0, 0x6a4a22, hd); box(.38, .18, .38, 0, .34, 0, 0x6a4a22, hd); box(.46, .52, .22, 0, 1.12, .26, 0x8a6a3a); box(.5, .1, .26, 0, 1.4, .26, 0x5a4a2a); }
  else { box(.44, .14, .44, 0, .22, 0, 0x2a221c, hd); box(.42, .14, .04, 0, -.1, -.205, 0x7a1a14, hd); box(.5, .12, .3, 0, 1.43, 0, 0x5a4a3a); if (type === 'archer') box(.06, .74, .06, .16, 1.15, .18, 0x7a5232); }
  const aL = limb(.16, .64, .33, 1.42, coat), aR = limb(.16, .64, -.33, 1.42, coat), lR = limb(.2, .8, -.12, .8, legs), lL = limb(.2, .8, .12, .8, legs);
  if (type === 'raider') box(.1, .44, .1, 0, -.72, -.12, 0x6a4a2a, aR);
  parts.legs.push(aL, aR, lR, lL); return { g, parts, mats };
}
// the rock golem's molten core: the cracks in its stone glow and dim like breathing, brighter when it fights or is hurt,
// and sparks rise off it now and then
function cbMagma(e, dt) {
  const F = e.mg || (e.mg = { t: Math.random() * 9, ei: new Map() }); F.t += dt;
  const hot = e.state === 'chase' || e.hurtT > 0 ? 1.5 : 1, k = (.75 + .3 * Math.sin(F.t * 2.1) + .1 * Math.sin(F.t * 5.3)) * hot * (e.hp > 0 ? 1 : Math.max(0, 1 - (e.dieT || 0)));
  for (const m of e.mats) if (m.emissiveMap) { if (!F.ei.has(m)) F.ei.set(m, m.emissiveIntensity); m.emissiveIntensity = F.ei.get(m) * k; }
  if (e.hp > 0 && typeof gkFlame === 'function' && Math.random() < dt * 4 * hot && Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) < 28)
    gkFlame(e.pos.x + (Math.random() - .5) * .9, e.pos.y + e.h * (.35 + Math.random() * .45), e.pos.z + (Math.random() - .5) * .9, (Math.random() - .5) * .3, .5 + Math.random() * .7, (Math.random() - .5) * .3, .04 + Math.random() * .04, .6 + Math.random() * .5, 1);
}
const _cbModel = mobModel;
mobModel = function (type) {
  if (!(MOBDEF[type] && MOBDEF[type].human)) return _cbModel(type);
  const r = typeof c3dMake === 'function' && c3dMake(type); if (!r) return cbHuman(type);
  if (type === 'trader') cbLantern(r); return r;
};
// the trader's lantern: a warm glow that flickers softly, on a marker the model carries where the lantern hangs
let _cbGlowTex = null;
function cbLantern(r) {
  const lamp = r.g.getObjectByName('Lamp'); if (!lamp) return;
  if (!_cbGlowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,240,190,1)'); gr.addColorStop(.25, 'rgba(255,190,90,.55)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); _cbGlowTex = new THREE.CanvasTexture(c); }
  const m = new THREE.SpriteMaterial({ map: _cbGlowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .85 }), sp = new THREE.Sprite(m);
  r.g.updateMatrixWorld(true); const ws = lamp.getWorldScale(new THREE.Vector3()).x || 1; sp.scale.setScalar(.75 / ws); lamp.add(sp);
  const ph = Math.random() * 9; sp.onBeforeRender = () => { const t = performance.now() / 1000 + ph; m.opacity = .7 + .12 * Math.sin(t * 7.3) + .08 * Math.sin(t * 13.1); };
}
const _cbHurt = hurtMob;
hurtMob = function (e, dmg, from) { if (MOBDEF[e.type].npc) { e.scared = true; e.flee = 40; if (CB.trader === e) cbCloseTrade(); } return _cbHurt(e, dmg, from); };
// raider archers keep their distance and shoot, leading a moving target a little
function cbSight(e) {
  const w = game.w, ax = e.pos.x, ay = e.pos.y + 1.5, az = e.pos.z, bx = P.pos.x - ax, by = P.pos.y + 1.4 - ay, bz = P.pos.z - az, n = Math.ceil(Math.hypot(bx, by, bz) / .5);
  for (let k = 1; k < n; k++) if (isOpq(w.get(Math.floor(ax + bx * k / n), Math.floor(ay + by * k / n), Math.floor(az + bz * k / n)))) return false; return true;
}
function cbMobShoot(e) {
  const o = new THREE.Vector3(e.pos.x, e.pos.y + 1.45, e.pos.z), tgt = new THREE.Vector3(P.pos.x, P.pos.y + 1.1, P.pos.z), sp = 24, t = o.distanceTo(tgt) / sp;
  tgt.addScaledVector(P.vel, t * .6); const v = tgt.sub(o).normalize().multiplyScalar(sp); v.y += 7.5 * t; v.x += (Math.random() - .5) * 1.4; v.z += (Math.random() - .5) * 1.4;
  cbShoot('arrow', o, v, e, MOBDEF[e.type].dmg + 1, null); tone(260, .1, 'triangle', .05, 130);
}
function cbArcher(e, dt) {
  const d = MOBDEF[e.type], toP = _cbT.set(P.pos.x - e.pos.x, 0, P.pos.z - e.pos.z), dist = toP.length() || 1;
  const can = !P.dead && !P.spectator && R().damage && R().hostiles !== false; let tx = 0, tz = 0, spd = 0, state = 'idle';
  if (can && dist < 26) {
    const ux = toP.x / dist, uz = toP.z / dist;
    if (dist < 7) { tx = -ux; tz = -uz; spd = d.run; state = 'flee'; }
    else if (dist > 15) { tx = ux; tz = uz; spd = d.run; state = 'chase'; }
    else { if (!e.strafe || Math.random() < dt * .3) e.strafe = Math.random() < .5 ? 1 : -1; tx = -uz * e.strafe; tz = ux * e.strafe; spd = d.speed * .7; state = 'wander'; }
    const s0 = e.shootT ?? 1.5; e.shootT = s0 - dt; if (e.anim && typeof c3dOnce === 'function' && s0 > .7 && e.shootT <= .7 && dist < 22) c3dOnce(e, 'attack', 1); if (e.shootT <= 0 && dist < 22 && cbSight(e)) { e.shootT = 2.2 + Math.random(); cbMobShoot(e); }
  } else if (e.home && Math.hypot(e.pos.x - e.home[0], e.pos.z - e.home[2]) > 6) { const hx = e.home[0] - e.pos.x, hz = e.home[2] - e.pos.z, l = Math.hypot(hx, hz); tx = hx / l; tz = hz / l; spd = d.speed; state = 'wander'; }
  _xMove(e, dt, { tx, tz, spd, state, chase: state === 'chase' });
  if (can && dist < 26) e.yaw = Math.atan2(-toP.x, -toP.z);
}
// ----- traders
const TRADES = [[['hide', 3], ['arrow', 8]], [['rare_pelt', 1], ['iron_ingot', 4]], [['rare_pelt', 1], ['bronze_ingot', 4]], [['wheat', 10], ['copper_ingot', 2]], [['bone', 6], ['arrow', 6]], [['coal', 8], ['iron_ingot', 1]],
  [['berries', 12], ['wheat_seeds', 6]], [['copper_ingot', 3], ['bow', 1]], [['iron_ingot', 2], ['iron_shield', 1]], [['flint', 6], ['arrow', 10]], [['raw_meat', 6], ['jerky', 4]], [['rare_pelt', 2], ['iron_sword', 1]],
  [['hide', 4], ['healing_salve', 1]], [['cooked_meat', 4], ['bandage', 3]], [['iron_ingot', 1], ['lantern', 1]]].filter(t => I[t[0][0]] !== undefined && I[t[1][0]] !== undefined);
function cbOffers(e) { if (!e.offers) { const r = mulberry32(e.seed || 1), pool = TRADES.slice(); e.offers = []; while (e.offers.length < 5 && pool.length) e.offers.push(pool.splice(Math.floor(r() * pool.length), 1)[0]); } return e.offers; }
function cbOpenTrade(e) {
  if (e.scared) { toast('The trader will not deal with you now'); return; }
  CB.trader = e; game.state = 'ui'; if (document.pointerLockElement) document.exitPointerLock(); mouse.l = mouse.r = false; touch.mine = false;
  let el = $('cbTrade');
  if (!el) {
    el = document.createElement('div'); el.id = 'cbTrade';
    el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;background:rgba(20,18,15,.95);border:2px solid rgba(239,230,210,.35);border-radius:12px;padding:12px 14px;color:#efe6d2;font:600 14px system-ui,sans-serif;width:min(360px,92vw);max-height:84vh;overflow:auto';
    el.addEventListener('click', ev => { const b = ev.target.closest('[data-t]'); if (b) cbTrade(+b.dataset.t); if (ev.target.closest('[data-x]')) cbCloseTrade(); });
    el.addEventListener('touchstart', ev => ev.stopPropagation(), { passive: true }); document.body.appendChild(el);
  }
  cbRenderTrade(); el.style.display = ''; sfx('pick');
}
function cbRenderTrade() {
  const e = CB.trader, el = $('cbTrade'); if (!e || !el) return;
  const img = id => `<img src="${itemIcon(id)}" alt="" style="width:28px;height:28px;image-rendering:pixelated;vertical-align:middle">`;
  el.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b>Wandering trader</b><span data-x style="cursor:pointer;padding:4px 10px;border:1px solid rgba(239,230,210,.35);border-radius:8px">Close</span></div>' +
    cbOffers(e).map(([a, b], i) => { const ok = R().unlimited || countItem(I[a[0]]) >= a[1]; return `<div style="display:flex;align-items:center;gap:6px;margin:6px 0;opacity:${ok ? 1 : .5}">${img(I[a[0]])}<span style="min-width:110px">${a[1]} ${ITEMS[I[a[0]]].name.toLowerCase()}</span>&#10140; ${img(I[b[0]])}<span style="flex:1">${b[1]} ${ITEMS[I[b[0]]].name.toLowerCase()}</span><span data-t="${i}" style="cursor:pointer;padding:4px 10px;border-radius:8px;background:${ok ? '#b8642c' : '#444'}">Trade</span></div>`; }).join('');
}
function cbTrade(i) {
  const e = CB.trader; if (!e) return; const [a, b] = cbOffers(e)[i];
  if (!R().unlimited) { if (countItem(I[a[0]]) < a[1]) { toast('You need ' + a[1] + ' ' + ITEMS[I[a[0]]].name.toLowerCase()); return; } removeItem(I[a[0]], a[1]); }
  give(I[b[0]], b[1]); sfx('pick'); cbRenderTrade();
}
function cbCloseTrade() { const el = $('cbTrade'); if (el) el.style.display = 'none'; if (CB.trader) { CB.trader = null; if (game.state === 'ui') game.state = 'play'; invDirty(); } }
const _cbCloseInv = closeInv;
closeInv = function () { if (CB.trader) return cbCloseTrade(); return _cbCloseInv(); };
function cbTraders(dt) {
  const w = game.w; let tr = mobs.find(e => e.type === 'trader');
  CB.tradeT -= dt;
  if (!tr && CB.tradeT <= 0) {
    CB.tradeT = 20; if (game.map || game.day < 2 || game.dayF < .45 || Math.random() > .07) return;
    const a = Math.random() * 6.283, x = Math.floor(P.pos.x + Math.cos(a) * 22), z = Math.floor(P.pos.z + Math.sin(a) * 22);
    if (!w.loaded(x, z)) return; const y = w.topAt(x, z) + 1; if (!canStand(x, y, z) || isLiquid(w.get(x, y - 1, z))) return;
    tr = spawnMob('trader', x + .5, y, z + .5, { persist: true, home: [x + .5, y, z + .5] }); tr.seed = (Math.random() * 1e9) | 0; tr.leaveT = 420; toast('A wandering trader has come by'); return;
  }
  if (!tr) return;
  tr.leaveT -= dt; const dd = Math.hypot(tr.pos.x - P.pos.x, tr.pos.z - P.pos.z);
  if ((tr.leaveT < 0 || game.dayF < .3) && dd > 24 && CB.trader !== tr) { removeMob(tr); return; }
  if (dd < 5 && !tr.scared) { tr.t = 1; tr.state = 'idle'; tr.vel.x *= .5; tr.vel.z *= .5; tr.yaw = Math.atan2(P.pos.x - tr.pos.x, P.pos.z - tr.pos.z) + Math.PI; }
  if (CB.trader === tr && dd > 7) cbCloseTrade();
}
// ----- raider camps: a palisade, tents, a war fire and a loot chest in about 4 of every 10 open areas of 192 blocks
const CAMP = { size: 192, told: new Set() };
function cbCamp(w, rx, rz) {
  if (!w._cb) w._cb = new Map(); const key = rx + ',' + rz; if (w._cb.has(key)) return w._cb.get(key);
  let site = null;
  if (!game.map && hash3(rx, 31, rz, w.seed + 5) < .42) {
    const cx = rx * CAMP.size + 28 + Math.floor(hash3(rx, 32, rz, w.seed) * (CAMP.size - 56)), cz = rz * CAMP.size + 28 + Math.floor(hash3(rx, 33, rz, w.seed) * (CAMP.size - 56)), h = w.column(cx, cz).h;
    let flat = h > SEA + 1 && h < SEA + 24 && Math.hypot(cx, cz) > 90;
    for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [0, 0]]) { const c = w.column(cx + dx, cz + dz); if (Math.abs(c.h - h) > 4 || c.h <= SEA) flat = false; }
    if (flat) site = cbCampBuild(w, cx, cz, h, 'c' + key);
  }
  w._cb.set(key, site); return site;
}
function cbCampBuild(w, cx, cz, h, id) {
  const L = [], put = (x, y, z, b) => { if (b !== undefined && y > 1 && y < WH - 1) L.push([x, y, z, b]); }, R2 = 11 * 11;
  const thatch = B.thatch !== undefined ? B.thatch : B.planks, ground = w.column(cx, cz).bio === 'desert' ? B.sand : B.grass;
  for (let x = -11; x <= 11; x++) for (let z = -11; z <= 11; z++) {
    if (x * x + z * z > R2) continue; const c = w.column(cx + x, cz + z);
    for (let y = h + 1; y <= c.h + 1; y++) put(cx + x, y, cz + z, B.air); for (let y = c.h + 1; y < h; y++) put(cx + x, y, cz + z, B.dirt); put(cx + x, h, cz + z, ground);
    const r = Math.round(Math.hypot(x, z)); if (r === 10 && Math.abs(z) > 1 && Math.abs(x) > 1 || r === 10 && Math.abs(x) <= 1) for (let y = h + 1; y <= h + 3; y++) put(cx + x, y, cz + z, B.log); // palisade, gates east and west
  }
  put(cx + 10, h + 4, cz - 2, B.torch); put(cx - 10, h + 4, cz + 2, B.torch);
  const tents = [[-6, -5], [3, -6], [-4, 4]];
  for (const [tx, tz] of tents) for (let d = 0; d < 4; d++) { put(cx + tx + d, h + 1, cz + tz - 1, thatch); put(cx + tx + d, h + 1, cz + tz + 1, thatch); put(cx + tx + d, h + 2, cz + tz, thatch); }
  put(cx, h + 1, cz, B.log); put(cx, h + 2, cz, B.brazier_lit); put(cx + 3, h + 1, cz + 3, B.campfire);
  const chest = [cx + tents[0][0] + 1, h + 1, cz + tents[0][1]]; put(...chest, B.chest);
  w.addStructure(L); w.genChests.add(pk(...chest)); if (!w._cbChest) w._cbChest = new Map();
  const site = { id, cx, cz, h, fire: [cx, h + 2, cz], chest, left: 3 + Math.floor(hash3(cx, h, cz, w.seed) * 3), spawned: false };
  w._cbChest.set(pk(...chest), site); return site;
}
const _cbGenerate = World.prototype.generate;
World.prototype.generate = function (cx, cz, pre) {
  const rx = Math.floor(cx * CS / CAMP.size), rz = Math.floor(cz * CS / CAMP.size);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cbCamp(this, rx + a, rz + b);
  return _cbGenerate.call(this, cx, cz, pre);
};
const cbCleared = s => game.w.get(...s.fire) !== B.brazier_lit;
const _cbRollLoot = rollLoot;
rollLoot = function (key) {
  const w = game.w; if (!(w._cbChest && w._cbChest.has(key))) return _cbRollLoot(key);
  const r = mulberry32(strSeed(key) ^ w.seed), out = Array(18).fill(null);
  const table = [['arrow', 6, 14], ['iron_ingot', 1, 3], ['bronze_ingot', 1, 3], ['copper_ingot', 2, 4], ['cooked_meat', 2, 5], ['bandage', 1, 3], ['rare_pelt', 1, 1], ['hide', 2, 4], ['jerky', 2, 4]].filter(t => I[t[0]] !== undefined);
  const n = 4 + Math.floor(r() * 3); for (let k = 0; k < n; k++) { const [it, a, b] = table[Math.floor(r() * table.length)]; out[Math.floor(r() * 18)] = { id: I[it], n: a + Math.floor(r() * (b - a + 1)) }; }
  const gear = ['bow', 'wooden_shield', 'iron_shield', 'bronze_sword', 'iron_spear'].filter(k => I[k] !== undefined); let s = Math.floor(r() * 18); while (out[s]) s = (s + 1) % 18;
  out[s] = { id: I[gear[Math.floor(r() * gear.length)]], n: 1, dur: 200 }; return out;
};
function cbCamps(dt) {
  const w = game.w; if (!w._cb || R().hostiles === false) return;
  for (const s of w._cb.values()) {
    if (!s) continue; const dd = Math.hypot(P.pos.x - s.cx, P.pos.z - s.cz);
    if (dd > 80 || !w.loaded(s.cx, s.cz) || cbCleared(s)) continue;
    if (dd < 40 && !CAMP.told.has(s.id)) { CAMP.told.add(s.id); toast('Smoke rises from a raider camp'); }
    const alive = mobs.filter(e => e.camp === s.id);
    if (!s.spawned && dd < 32 && s.left > 0) {
      s.spawned = true;
      for (let k = 0; k < s.left; k++) { const a = k / s.left * 6.283, x = s.cx + Math.cos(a) * 5, z = s.cz + Math.sin(a) * 5; const e = spawnMob(k % 3 === 2 ? 'archer' : 'raider', x, s.h + 1.05, z, { home: [s.cx, s.h + 1, s.cz] }); e.camp = s.id; }
    }
    if (s.spawned && !alive.length && dd > 50) s.spawned = false; // they come back if you leave
    for (const e of alive) if (Math.hypot(e.pos.x - s.cx, e.pos.z - s.cz) > 16 && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) > 18) { e.vel.x += (s.cx - e.pos.x) * .02; e.vel.z += (s.cz - e.pos.z) * .02; }
  }
}
// ----- hard nights: creatures raid your base
const cbHardNight = () => game.day >= 4 && game.day % 4 === 0;
function cbHard(id) { const k = BLOCKS[id].key; if (/door|plank|thatch|log_wall|fence|roof|glass|leaves/.test(k)) return 3; if (/log|wood/.test(k)) return 5; return 9; }
function cbDig(e, dt) {
  const w = game.w, sp = Math.hypot(e.vel.x, e.vel.z), tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, l = Math.hypot(tx, tz);
  if (sp > .6 || l < 1.6 || l > 18) { e.digT = 0; return; }
  const fx = Math.floor(e.pos.x + tx / l * (e.hw + .5)), fz = Math.floor(e.pos.z + tz / l * (e.hw + .5));
  for (const dy of [0, 1]) {
    const y = Math.floor(e.pos.y + .1) + dy, id = w.get(fx, y, fz); if (!isOpq(id) && !isDoor(id)) continue; if (id === B.bedrock) return;
    const k = pk(fx, y, fz); e.digT = (e.digK === k ? e.digT : 0) + dt; e.digK = k;
    if (Math.random() < dt * 4) { burst(fx + .5, y + .5, fz + .5, [120, 100, 80], 3, 1.5, .08, .4); sfx('dig', BLOCKS[id].tool); }
    if (e.digT >= cbHard(id)) { w.set(fx, y, fz, B.air); if (isDoor(id)) for (const d of [-1, 1]) if (isDoor(w.get(fx, y + d, fz))) w.set(fx, y + d, fz, B.air); sfx('break', BLOCKS[id].tool); e.digT = 0; }
    return;
  }
}
function cbRaid(dt) {
  if (game.map || R().hostiles === false || !R().damage || P.spectator) return;
  const atBase = r => nearBase(P.pos.x, P.pos.z, r);
  if (cbHardNight() && game.dayF < .45 && game.dayF > .3 && CB.warned !== game.day && atBase(40)) { CB.warned = game.day; toast('The air feels wrong. Tonight is a hard night: creatures will come for your base'); }
  if (!CB.raid && cbHardNight() && game.dayF < .3 && CB.lastRaid !== game.day && atBase(30)) { CB.lastRaid = game.day; CB.raid = { wave: 0, next: 4, c: [P.pos.x, P.pos.z] }; toast('Hard night! Hold your base'); sfx('boom'); }
  const r = CB.raid; if (!r) return;
  const left = mobs.filter(e => e.raid);
  if (game.dayF > .35) { for (const e of left) e.raid = false; CB.raid = null; toast('Dawn breaks. The raid is over'); return; }
  r.next -= dt;
  if (r.wave < 3 && r.next <= 0) {
    r.next = 45; r.wave++; const w = game.w, n = 2 + r.wave + (game.mode === 'hardcore' ? 2 : 0); let made = 0;
    for (let k = 0; k < n * 4 && made < n; k++) {
      const a = Math.random() * 6.283, x = Math.floor(r.c[0] + Math.cos(a) * 24), z = Math.floor(r.c[1] + Math.sin(a) * 24); if (!w.loaded(x, z)) continue;
      const y = w.topAt(x, z) + 1; if (!canStand(x, y, z)) continue;
      const t = r.wave === 1 ? 'husk' : ['husk', 'crawler', 'wolf'][made % 3], e = spawnMob(t, x + .5, y, z + .5); e.raid = true; e.aggro = 999; made++;
      if (r.wave === 3 && made === 1 && t === 'husk') { e.hp = 44; e.brute = true; wlSize(e, 1.3); }
    }
    toast(r.wave === 3 ? 'The last wave comes, with a brute' : 'Wave ' + r.wave + ' of 3 is coming'); sfx('mob', 90);
  }
  if (r.wave >= 3 && r.next < 40 && !left.length) {
    CB.raid = null; toast('You held your base through the hard night'); sfx('win');
    for (const [k, a] of [['iron_ingot', 2], ['arrow', 8], ['cooked_meat', 3]]) if (I[k] !== undefined) spawnDrop(P.pos.x, P.pos.y + 1, P.pos.z, I[k], a, 0, true);
  }
}
const _cbKill = killMob;
killMob = function (e, byPlayer) {
  const w = game.w;
  if (e.camp && w && w._cb) for (const s of w._cb.values()) if (s && s.id === e.camp && !cbCleared(s)) { s.left = Math.max(0, s.left - 1); if (!s.left) { w.set(...s.fire, B.brazier); toast('The raider camp is cleared. Its war fire goes out'); sfx('win'); } }
  e.camp = null; return _cbKill(e, byPlayer);
};
// ----- every frame: arrows, the bow, blocking, dodging, archers and raiders, traders, camps, raids
const _cbUpdateMobs = updateMobs;
updateMobs = function (dt) {
  const mine = mobs.filter(e => e.type === 'archer' || (e.raid && e.pos.distanceTo(P.pos) > 18));
  for (const e of mine) mobs.splice(mobs.indexOf(e), 1);
  _cbUpdateMobs(dt); mobs.push(...mine.filter(e => !mobs.includes(e) && e.hp > 0 && e.mesh.parent));
  for (const e of mobs) if (e.type === 'raider' && e.anim) cbMagma(e, dt);
  for (const e of mine) {
    if (!mobs.includes(e)) continue;
    if (e.type === 'archer') { cbArcher(e, dt); continue; }
    const tx = P.pos.x - e.pos.x, tz = P.pos.z - e.pos.z, l = Math.hypot(tx, tz) || 1; _xMove(e, dt, { tx: tx / l, tz: tz / l, spd: MOBDEF[e.type].run, state: 'chase', chase: true });
  }
  if (!game.w) return;
  cbProj(dt);
  for (const e of mobs) if (e.raid) cbDig(e, dt);
  if (game.state === 'play' || game.state === 'ui') { cbTraders(dt); cbCamps(dt); cbRaid(dt); }
  cbInput(dt);
};
function cbInput(dt) {
  CB.dodgeT -= dt; CB.dodgeCd -= dt;
  const play = game.state === 'play' && !P.dead && !P.spectator, it = heldItem();
  // controller: a quick tap of Circle / B dodges (holding it still sneaks); Create / View is left to the journal
  const pd = cbPad(1); if (pd && !CB.padPrev) CB.padT = 0; if (pd) CB.padT += dt; if (!pd && CB.padPrev && CB.padT < .25 && play && R().damage) cbDodge(); CB.padPrev = pd;
  const hold = mouse.r || cbPad(6) || CB.touchBlock;
  if (CB.draw >= 0) {
    if (!play || !it || !it.tool || it.tool.type !== 'bow') CB.draw = -1;
    else { CB.draw += dt; const pw = Math.min(1, CB.draw / .8); if (CB.held ? !(mouse.r || cbPad(6)) : pw >= 1) { if (CB.draw > .15) cbFire(pw); else CB.draw = -1; } }
  }
  const b = play && hold && CB.draw < 0 && !RIDE.e && (P.stamina > 5 || !R().hunger) && cbBlocker();
  if (b) { if (!CB.blocking) CB.blockT = 0; CB.blocking = true; CB.blockT += dt; } else CB.blocking = false;
  // first-time tips, the draw bar, touch buttons
  const ty = it && it.tool && it.tool.type; if (play && ty && !CB.told[ty]) {
    const tip = { bow: 'Hold use to draw the bow, let go to shoot', spear: 'Use to throw your spear, then pick it up again', shield: 'Hold use to block. Block just as a hit lands to parry', sword: 'Hold use to block. Block just as a hit lands to parry' }[ty];
    CB.told[ty] = 1; if (tip) toast(tip);
  }
  if (!CB.hud) { CB.hud = document.createElement('div'); CB.hud.style.cssText = 'position:fixed;left:50%;top:57%;transform:translateX(-50%);pointer-events:none;z-index:20;font:800 12px system-ui,sans-serif;color:#efe6d2;text-shadow:0 1px 2px #000;text-align:center'; document.body.appendChild(CB.hud); }
  const txt = CB.draw >= 0 ? `<div style="width:90px;height:6px;background:rgba(0,0,0,.5);border-radius:3px"><div style="height:100%;width:${Math.min(1, CB.draw / .8) * 100}%;background:#e8642c;border-radius:3px"></div></div>` : CB.blocking ? 'BLOCKING' : '';
  cbBowAnim(dt);
  if (CB.hud._t !== txt) { CB.hud.innerHTML = txt; CB.hud._t = txt; }
  CB.uiT -= dt; if (CB.uiT > 0) return; CB.uiT = .4;
  const tc = $('touch'); if (!tc || !document.body.classList.contains('touch')) return;
  if (!$('tBlock')) {
    const mk = (id, txt, css) => { const d = document.createElement('div'); d.className = 'b'; d.id = id; d.textContent = txt; d.style.cssText = css; tc.appendChild(d); return d; };
    const bl = mk('tBlock', 'BLOCK', 'right:calc(104px + env(safe-area-inset-right));bottom:calc(46px + env(safe-area-inset-bottom));width:54px;height:54px;font-size:10px');
    bl.addEventListener('touchstart', e => { e.preventDefault(); CB.touchBlock = true; bl.classList.add('on'); }, { passive: false });
    bl.addEventListener('touchend', e => { e.preventDefault(); CB.touchBlock = false; bl.classList.remove('on'); });
    const dg = mk('tDodge', 'DODGE', 'left:calc(160px + env(safe-area-inset-left));bottom:calc(160px + env(safe-area-inset-bottom));width:50px;height:50px;font-size:10px');
    dg.addEventListener('touchstart', e => { e.preventDefault(); cbDodge(); }, { passive: false });
  }
  $('tBlock').style.display = cbBlocker() ? '' : 'none'; $('tDodge').style.display = R().damage ? '' : 'none';
}
// hints, controller help, the extra save (last raid night), a fresh world clears arrows in flight
const _cbInteract = interact;
interact = function (dt) {
  _cbInteract(dt); const e = ix.ent, h = $('hint');
  if (e && MOBDEF[e.type].npc) h.textContent = e.scared ? 'Wandering trader · scared of you' : 'Wandering trader · Use: trade';
  else if (!e && !ix.target && heldItem() && heldItem().tool && heldItem().tool.type === 'bow') h.textContent = 'Use: draw · ' + (R().unlimited ? 'unlimited' : countItem(I.arrow)) + ' arrows';
};
const _cbPadHelp = padHelp;
padHelp = function () { _cbPadHelp(); const el = document.getElementById('padHelp'); if (el && PAD.on) el.innerHTML += '<kbd>' + padLabel(8) + '</kbd><span>Dodge</span><kbd>' + padLabel(6) + ' held</kbd><span>Block with a sword or shield, draw a bow</span>'; };
function cbSaveData() { return { raidDay: CB.lastRaid }; }
function cbLoadData(x) {
  CB.lastRaid = x.raidDay || 0; CB.raid = null; CB.draw = -1; CB.blocking = false; cbCloseTrade(); CAMP.told.clear();
  while (PROJ.length) { const p = PROJ.pop(); cbDrop(p); scene.remove(p.m); }
  while (STUCK.length) cbUnstick(STUCK[0], false);
}
