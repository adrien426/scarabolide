'use strict';
// Manette tactile, clavier et vraie manette : tout aboutit au même état PAD.
const PAD = { x: 0, y: 0, lx: 0, ly: 0, cross: 0, circle: 0, square: 0, tri: 0, l1: 0, r1: 0, l2: 0, r2: 0, r3: 0, l3: 0, opt: 0, share: 0, up: 0, down: 0, left: 0, right: 0 };
const PADSRC = { touch: { ...PAD }, keys: { ...PAD }, gp: { ...PAD } };
// boutons réassignables : action → [nom, bouton d'origine, petit texte sur le bouton tactile]
const ACTIONS = { jump: ['Saut', 'cross', 'saut'], boost: ['Boost', 'circle', 'boost'], slide: ['Glisse', 'square', 'glisse'], cam: ['Caméra ballon', 'tri', 'caméra'], rollL: ['Tonneau à gauche', 'l1', 'tonneau'], rollR: ['Tonneau à droite', 'r1', 'tonneau'], gas: ['Accélérer', 'r2', 'gaz'], brake: ['Freiner et reculer', 'l2', 'frein'], rear: ['Regarder derrière', 'r3', 'arrière'], item: ['Pouvoir', 'l3', 'pouvoir'] };
const BUTTONS = { cross: '✕ Croix', circle: '○ Rond', square: '□ Carré', tri: '△ Triangle', l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', r3: 'R3 (stick droit)', l3: 'L3 (stick gauche)' };
const DEFBIND = Object.fromEntries(Object.entries(ACTIONS).map(([a, v]) => [a, v[1]]));
// chaque bouton a une action et une seule ; sinon on reprend la disposition d'origine
function cleanBind(b) {
  const out = {}, used = new Set();
  for (const a in ACTIONS) { const k = b?.[a]; if (Object.hasOwn(BUTTONS, k) && !used.has(k)) { out[a] = k; used.add(k); } }
  // une action ajoutée depuis (le pouvoir) prend son bouton d'origine, ou le premier libre : les réglages du joueur restent
  for (const a in ACTIONS) if (!out[a] && b?.[a] === undefined) { const k = used.has(DEFBIND[a]) ? Object.keys(BUTTONS).find(q => !used.has(q)) : DEFBIND[a]; if (k) { out[a] = k; used.add(k); } }
  return used.size === Object.keys(ACTIONS).length ? out : { ...DEFBIND };
}
// à la manette et au tactile, chaque action lit le bouton choisi ; le clavier garde ses touches, le tutoriel aussi
function remap(src) {
  const b = window.SET?.bind; if (!b || (typeof G !== 'undefined' && G.tuto)) return src;
  const out = { ...src }; for (const a in ACTIONS) out[ACTIONS[a][1]] = src[b[a]]; return out;
}
let device = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keys';
const setDevice = d => { if (d !== device) { device = d; document.body.dataset.device = d; } };
document.body.dataset.device = device;

{
  const $i = id => document.getElementById(id);
  const pad = $i('pad'), base = $i('stick'), knob = $i('knob'), rbase = $i('rstick'), rknob = $i('rknob'), dpad = $i('dpad');
  const btns = [...pad.querySelectorAll('[data-b]')], T = PADSRC.touch, ptr = new Map(); let boxes = [], cross = null;
  const mid = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, hw: r.width / 2, hh: r.height / 2 }; };
  const measure = () => {
    boxes = btns.filter(e => e.getClientRects().length).map(e => ({ e, k: e.dataset.b, ...mid(e), round: e.classList.contains('face'), dp: e.classList.contains('dp'), slim: e.classList.contains('sh'), tight: e.classList.contains('pw') }));
    cross = dpad.getClientRects().length ? mid(dpad) : null;
  };
  // croix directionnelle : une seule direction à la fois, celle de la branche sous le doigt
  const way = (x, y) => {
    if (!cross) return '';
    const dx = x - cross.x, dy = y - cross.y, far = Math.max(Math.abs(dx), Math.abs(dy)), off = Math.min(Math.abs(dx), Math.abs(dy)), arm = cross.hw / 3;
    if (far > cross.hw + 10 || far < arm * 0.5 || off > arm + 6) return '';
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  };
  const inside = (b, x, y) => b.dp ? way(x, y) === b.k
    : b.round ? Math.hypot(x - b.x, y - b.y) < b.hw * (b.tight ? 1.12 : 1.46) // les zones se chevauchent : un pouce entre rond et croix presse les deux ; celle du pouvoir reste serrée
      : Math.abs(x - b.x) < b.hw + 8 && Math.abs(y - b.y) < b.hh + (b.slim ? 2 : 8);
  const update = () => {
    const now = {}; // L1 et R1 peuvent exister en double (en haut et près du pouce) : l'un ou l'autre suffit
    for (const b of boxes) { let on = false; for (const p of ptr.values()) if (!p.stick && !p.look && inside(b, p.x, p.y)) on = true; b.e.classList.toggle('on', on); now[b.k] = now[b.k] || on; }
    for (const k in now) if (T[k] !== +now[k]) { T[k] = +now[k]; if (now[k] && window.SET?.vib && navigator.vibrate) navigator.vibrate(8); }
  };
  // pousse le champignon d'un stick et rend la direction, entre -1 et 1
  const push = (p, el, R, travel) => { let dx = p.x - p.ox, dy = p.y - p.oy; const m = Math.hypot(dx, dy); if (m > R) { dx *= R / m; dy *= R / m; } el.style.transform = `translate(${dx * travel / R}px,${dy * travel / R}px)`; return [dx / R, -dy / R]; };
  const stick = p => {
    const R = base.offsetWidth * 0.42, dx = p.x - p.ox, dy = p.y - p.oy, m = Math.hypot(dx, dy);
    if (m > R) { p.ox += dx * (1 - R / m); p.oy += dy * (1 - R / m); } // le centre suit le pouce qui déborde
    [T.x, T.y] = push(p, knob, R, R);
  };
  const look = p => { [T.lx, T.ly] = push(p, rknob, p.R, rbase.offsetWidth * 0.3); };
  // stick droit posé sans bouger : R3, le regard arrière
  const unhold = p => { clearTimeout(p.timer); if (T.r3) { T.r3 = 0; rknob.classList.remove('on'); } };
  pad.addEventListener('pointerdown', e => {
    e.preventDefault(); if (e.pointerType === 'touch') setDevice('touch'); measure();
    const p = { x: e.clientX, y: e.clientY }; pad.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, p);
    if (!boxes.some(b => inside(b, p.x, p.y))) {
      const r = pad.getBoundingClientRect(), busy = k => [...ptr.values()].some(q => q !== p && q[k]);
      const on = (el, k) => { const c = mid(el); return el.getClientRects().length && Math.hypot(p.x - c.x, p.y - c.y) < c.hw * k; };
      if (on(rbase, 1.3) && !busy('look')) {
        p.look = true; p.ox = p.x; p.oy = p.y; p.R = rbase.offsetWidth * 0.42;
        p.timer = setTimeout(() => { if (ptr.get(e.pointerId) === p) { T.r3 = 1; rknob.classList.add('on'); } }, 230);
      } else if ((on(base, 1.5) || p.x < r.left + r.width * 0.45) && !busy('stick')) {
        const c = mid(base), near = on(base, 1.5); p.stick = true; p.ox = near ? c.x : p.x; p.oy = near ? c.y : p.y; stick(p);
      } else if (!busy('look')) { p.look = true; p.ox = p.x; p.oy = p.y; p.R = 110; } // glisser ailleurs : regarder autour
    }
    update();
  });
  pad.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (p.stick) stick(p); else if (p.look) { if (Math.hypot(p.x - p.ox, p.y - p.oy) > 9) unhold(p); if (!T.r3) look(p); } else update();
  });
  const up = e => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (p.stick) { T.x = T.y = 0; knob.style.transform = ''; } if (p.look) { unhold(p); T.lx = T.ly = 0; rknob.style.transform = ''; } update(); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, up);
  pad.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('touchmove', e => { if (e.cancelable && e.target.closest('#pad,canvas')) e.preventDefault(); }, { passive: false });
  // un menu s'ouvre : plus aucun doigt ne compte
  window.padReset = () => { for (const p of ptr.values()) unhold(p); ptr.clear(); for (const k in T) T[k] = 0; knob.style.transform = rknob.style.transform = ''; btns.forEach(e => e.classList.remove('on')); };
}

// souris : glisser sur l'image pour regarder autour, ou tourner la voiture dans les menus
{
  const c = document.getElementById('view'); let m = null;
  c.addEventListener('pointerdown', e => { if (e.target.id === 'c') m = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY }; });
  addEventListener('pointermove', e => { if (!m) return; window.onDrag?.(e.clientX - m.px, e.clientY - m.py); m.px = e.clientX; m.py = e.clientY; if (e.pointerType === 'mouse') { PADSRC.keys.lx = clamp((e.clientX - m.x) / 200, -1, 1); PADSRC.keys.ly = clamp((m.y - e.clientY) / 200, -1, 1); } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { m = null; PADSRC.keys.lx = PADSRC.keys.ly = 0; });
}

const KEYMAP = { Space: 'cross', ShiftLeft: 'circle', ShiftRight: 'circle', ControlLeft: 'square', KeyC: 'tri', KeyQ: 'l1', KeyE: 'r1', KeyV: 'r3', KeyF: 'l3', Tab: 'share', Digit1: 'up', Digit2: 'left', Digit3: 'right', Digit4: 'down' };
const held = new Set();
const keyState = () => {
  const K = PADSRC.keys, h = c => held.has(c); for (const k in K) if (k !== 'lx' && k !== 'ly') K[k] = 0;
  for (const c in KEYMAP) if (h(c)) K[KEYMAP[c]] = 1;
  K.r2 = +(h('KeyW') || h('ArrowUp')); K.l2 = +(h('KeyS') || h('ArrowDown'));
  K.x = (h('KeyD') || h('ArrowRight')) - (h('KeyA') || h('ArrowLeft')); K.y = K.r2 - K.l2;
};
addEventListener('keydown', e => {
  if (e.target.matches?.('input,select')) return;
  if (document.body.dataset.ui) { if (e.code === 'Escape') window.onOptions?.(); return; }
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) window.onOptions?.(); return; }
  setDevice('keys'); held.add(e.code); keyState();
});
addEventListener('keyup', e => { held.delete(e.code); keyState(); });
addEventListener('blur', () => { held.clear(); keyState(); });

const gpPrev = {};
// l'état d'une vraie manette, écrit dans P (tout à zéro sans manette)
const gpRead = (g, P) => {
  for (const k in P) P[k] = 0; if (!g) return P;
  const b = n => g.buttons[n]?.value || +(g.buttons[n]?.pressed || 0), dz = v => Math.abs(v) < 0.14 ? 0 : v;
  P.x = dz(g.axes[0] || 0); P.y = -dz(g.axes[1] || 0);
  P.lx = dz(g.axes[2] || 0); P.ly = -dz(g.axes[3] || 0);
  ['cross', 'circle', 'square', 'tri', 'l1', 'r1', 'l2', 'r2', 'share', 'opt'].forEach((k, n) => P[k] = b(n)); P.r3 = b(11); P.l3 = b(10); ['up', 'down', 'left', 'right'].forEach((k, n) => P[k] = b(12 + n));
  return P;
};
const gamepads = () => { try { return [...navigator.getGamepads()].filter(p => p && p.connected); } catch { return []; /* manette non autorisée ici */ } };
function pollPads() {
  const all = gamepads(), M = { ...PAD }, ui = !!document.body.dataset.ui;
  // les menus et Options obéissent à toutes les manettes ; la voiture, à celle de son joueur
  for (const k in M) M[k] = 0;
  for (const g of all) {
    const one = gpRead(g, { ...PAD }); for (const k in M) if (Math.abs(one[k]) > Math.abs(M[k])) M[k] = one[k];
    if (ui && (one.cross || one.circle || one.opt)) DUO.menuPad = g.index; // celle qui lance le match sera au joueur 1
  }
  const hit = k => M[k] > 0.5 && !(gpPrev[k] > 0.5);
  if (hit('opt')) window.onOptions?.();
  const P = gpRead(duoPad1(all), PADSRC.gp);
  if (Object.values(ui ? M : P).some(v => Math.abs(v) > 0.3)) setDevice('gp');
  if (ui && gpPrev.ui) {
    // navigation des menus à la manette
    const dir = M.y > 0.5 || M.x < -0.5 || M.up || M.left ? -1 : M.y < -0.5 || M.x > 0.5 || M.down || M.right ? 1 : 0;
    if (dir && !gpPrev.dir) { const L = [...document.querySelectorAll('.screen:not([hidden]) :is(button,input,select,summary)')].filter(e => e.offsetParent), i = L.indexOf(document.activeElement); L[(i + dir + L.length) % L.length]?.focus(); }
    gpPrev.dir = dir;
    if (hit('cross')) document.activeElement?.click?.();
    if (hit('circle')) document.querySelector('.screen:not([hidden]) [data-back]')?.click();
  }
  gpPrev.ui = ui; Object.assign(gpPrev, M);
  duoPoll(all);
  const S = [remap(PADSRC.touch), PADSRC.keys, remap(PADSRC.gp)];
  for (const k in PAD) { let v = 0; for (const s of S) if (Math.abs(s[k]) > Math.abs(v)) v = s[k]; PAD[k] = ui ? 0 : v; }
}

// vibrations : le moteur du téléphone au tactile, ceux de la manette branchée sinon ; à deux, la manette du joueur concerné
function rumble(ms, strong = 0.6, car) {
  if (!window.SET?.vib) return;
  try {
    const buzz = g => g?.vibrationActuator?.playEffect('dual-rumble', { duration: Math.max(90, ms), strongMagnitude: strong, weakMagnitude: strong * 0.7 })?.catch(() => {});
    if (DUO.on) { for (const k of [0, 1]) if (car?.duoK == null || car.duoK === k) buzz(gamepads().find(g => g.index === DUO.pads[k])); }
    else if (device === 'touch') navigator.vibrate?.(ms);
    else if (device === 'gp') buzz(gamepads()[0]);
  } catch { /* vibrations refusées ici */ }
}

// Sons synthétisés
const SND = {
  ctx: null, on: true,
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try {
      const A = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), out = this.out = A.createGain(); this.volume(); out.connect(A.destination);
      const nb = this.noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = nb.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
      const loop = (type, f, q) => { const s = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(); return { g, fl }; };
      this.crowd = loop('bandpass', 700, 0.6); this.jet = loop('bandpass', 1500, 0.8); this.roar = loop('lowpass', 230, 1.1); this.wind = loop('highpass', 900, 0.5);
      const o = A.createOscillator(), o2 = A.createOscillator(), lp = A.createBiquadFilter(), g = A.createGain(); o.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 420; g.gain.value = 0; o.connect(lp); o2.connect(lp); lp.connect(g).connect(out); o.start(); o2.start();
      // battement des cylindres : le volume du moteur palpite avec le régime
      const beat = A.createOscillator(), depth = A.createGain(); beat.type = 'square'; beat.frequency.value = 20; depth.gain.value = 0; beat.connect(depth).connect(g.gain); beat.start(); this.eng = { o, o2, lp, g, beat, depth };
    } catch { this.ctx = null; }
  },
  volume() { if (this.out) this.out.gain.value = 0.5 * (window.SET?.vol ?? 100) / 100; },
  frame(car, live, hype) {
    if (!this.ctx) return; const t = this.ctx.currentTime, s = (p, v) => p.setTargetAtTime(v, t, 0.06), on = this.on && live, motor = (window.SET?.volCar ?? 100) / 100, stands = (window.SET?.volCrowd ?? 100) / 100;
    // moteur à quatre rapports : le régime monte, retombe au passage ; il force quand on accélère
    const sp = car ? car.v.length() / 72 : 0, gear = Math.min(3, Math.floor(sp * 4.2)), rpm = clamp(sp * 4.2 - gear, 0, 1), load = car && (Math.abs(car.in.thr) > 0.1 || car.boosting) ? 1 : 0.35, f = 44 + rpm * (58 + gear * 6) + gear * 13 + load * 6;
    s(this.eng.o.frequency, f); s(this.eng.o2.frequency, f * 0.502); s(this.eng.lp.frequency, 190 + rpm * 520 + gear * 90 + load * 320); s(this.eng.beat.frequency, f * 0.251);
    s(this.eng.g.gain, on ? (0.045 + load * 0.032) * motor : 0); s(this.eng.depth.gain, on ? (0.014 + load * 0.006) * motor : 0);
    // nitro : souffle aigu, grondement et claquement à l'allumage
    const burn = on && !!car?.boosting; if (burn && !this.was) this.puff(0.26, 3400, 0.32, 260); this.was = burn;
    // vent qui monte avec la vitesse ; coup sourd au passage en supersonique
    const sonic = on && !!car?.sonic; if (sonic && !this.fastWas) this.puff(0.55, 1500, 0.22, 90); this.fastWas = sonic;
    s(this.wind.g.gain, on ? (clamp(sp * 2.4 - 1.4, 0, 1) ** 2 * 0.06 + (sonic ? 0.035 : 0)) * motor : 0); s(this.wind.fl.frequency, 500 + sp * 1100);
    s(this.jet.fl.frequency, 1300 + sp * 900); s(this.jet.g.gain, burn ? 0.13 * motor : 0); s(this.roar.g.gain, burn ? 0.34 * motor : 0); s(this.crowd.g.gain, on ? (0.03 + hype * 0.22) * stands : 0);
  },
  tone(f, d = 0.15, type = 'sine', vol = 0.3, to = f, at = 0) { if (!this.ctx || !this.on) return; const A = this.ctx, t = A.currentTime + at, o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(this.out); o.start(t); o.stop(t + d); },
  hit(s) { const v = clamp(s / 40, 0.05, 1); this.tone(190, 0.2, 'sine', v * 0.8, 55); this.tone(900, 0.05, 'triangle', v * 0.25, 300); },
  // rebond du ballon : sourd sur l'herbe, sec et sonore contre la verrière ; near baisse avec l'éloignement
  bounce(v, floor, near) { const k = clamp(v / 45, 0.08, 1) * near; if (floor) { this.tone(125, 0.17, 'sine', 0.6 * k, 46); this.puff(0.08, 900, 0.22 * k, 200); } else { this.tone(330, 0.24, 'triangle', 0.26 * k, 140); this.tone(1150, 0.1, 'sine', 0.08 * k, 640); this.puff(0.16, 3400, 0.34 * k, 500); } },
  // choc entre deux voitures
  crunch(near) { this.tone(95, 0.2, 'square', 0.13 * near, 42); this.tone(520, 0.07, 'sawtooth', 0.08 * near, 160); this.puff(0.22, 2200, 0.42 * near, 150); },
  // souffle : bruit filtré, pour les explosions et les pirouettes
  puff(d = 0.5, f = 900, vol = 0.4, to = 80) { if (!this.ctx || !this.on) return; const A = this.ctx, t = A.currentTime, s = A.createBufferSource(), l = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.noise; l.type = 'lowpass'; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(l).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + d); },
  // la foule retient son souffle : « oooh » qui monte puis retombe
  ooh(v = 0.8) { v *= (window.SET?.volCrowd ?? 100) / 100; if (!this.ctx || !this.on || !v) return; const A = this.ctx, t = A.currentTime; if (t < (this.oohAt || 0)) return; this.oohAt = t + 1.6; for (const [f, q, k] of [[330, 5, 0.5], [640, 6, 0.3]]) { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = this.noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * 0.8, t); b.frequency.linearRampToValueAtTime(f * 1.18, t + 0.45); b.frequency.linearRampToValueAtTime(f * 0.82, t + 1.5); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * k, t + 0.32); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.55); s.connect(b).connect(g).connect(this.out); s.start(t); s.stop(t + 1.6); } },
  // corne de stade puis arpège
  goal() { this.puff(1.6, 2600, 0.9, 60); this.tone(80, 1.3, 'sine', 0.9, 26); for (const f of [146.8, 220, 293.7]) for (const d of [0, 1.5]) this.tone(f + d, 1.5, 'sawtooth', 0.09, f + d, 0.12); [0, 4, 7, 12, 16].forEach((n, k) => this.tone(587 * 2 ** (n / 12), 0.6, 'triangle', 0.16, 587 * 2 ** (n / 12), 0.35 + k * 0.09)); }
};
