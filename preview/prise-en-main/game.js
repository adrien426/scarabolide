'use strict';
// Déroulé du match, caméra, interface et boucle principale.
const $ = id => document.getElementById(id);
const pick = a => a[Math.random() * a.length | 0];
const store = { get(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem('scarabolide.' + k) || '{}') }; } catch { return { ...d }; } }, set(k, v) { try { localStorage.setItem('scarabolide.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } } };
// options de match, comme les parties privées du genre
const MUT = {
  goals: ['Buts pour gagner', [['0', 'Sans limite'], ['1', '1'], ['3', '3'], ['5', '5']]],
  mBoost: ['Boost', [['normal', 'Normal'], ['infini', 'Illimité'], ['recharge', 'Se recharge'], ['aucun', 'Aucun']]],
  mPower: ['Puissance du boost', [['1', '×1'], ['1.5', '×1,5'], ['2', '×2'], ['10', '×10']]],
  mGrav: ['Gravité', [['0.5', 'Faible'], ['1', 'Normale'], ['1.5', 'Forte'], ['2.5', 'Énorme']]],
  mSize: ['Taille du ballon', [['0.65', 'Petit'], ['1', 'Normale'], ['1.4', 'Grand'], ['1.9', 'Géant']]],
  mWeight: ['Poids du ballon', [['0.5', 'Léger'], ['1', 'Normal'], ['2', 'Lourd']]],
  mBounce: ['Rebond du ballon', [['0.3', 'Faible'], ['0.6', 'Normal'], ['0.8', 'Fort'], ['0.95', 'Fou']]],
  mDemo: ['Démolitions', [['normal', 'Normales'], ['non', 'Aucune'], ['contact', 'Au contact']]],
  mSpeed: ['Vitesse du jeu', [['0.6', 'Ralentie'], ['1', 'Normale'], ['1.25', 'Rapide']]]
};
const SKIES = { auto: 'Varié', couchant: 'Couchant', jour: 'Jour', nuit: 'Nuit' };
const QUAL = [
  { name: 'Basse', dpr: 0.85, sh: 0, post: false, tuft: 0, crowd: 0.35, tree: 0.4 },
  { name: 'Moyenne', dpr: 1.1, sh: 1024, post: false, tuft: 3500, crowd: 0.6, tree: 0.7 },
  { name: 'Haute', dpr: 1.5, sh: 1024, post: true, tuft: 9000, crowd: 1, tree: 1 },
  { name: 'Ultra', dpr: 2, sh: 2048, post: true, tuft: 15000, crowd: 1, tree: 1 }
];
// réglages conseillés : ceux, courants, des joueurs confirmés du genre (champ 110, recul 270, hauteur 110, angle -4, sans tremblement)
const CFG = { fov: 110, dist: 270, height: 110, angle: -4, stiff: 0.45, swivel: 5, trans: 1.2, shake: false, sens: 1.2, airSens: 1.2, dz: 0.08, dzDodge: 0.5, btnSize: 100, btnOpa: 100, rollKeys: false, auto: true };
const RULES = { goals: '0', mBoost: 'normal', mPower: '1', mGrav: '1', mSize: '1', mWeight: '1', mBounce: '0.6', mDemo: 'normal', mSpeed: '1' };
const DEF = { v: 5, size: '2', level: 'normal', time: '5', mood: 'auto', car: 'cetoine', livery: 'course', accent: 'ivoire', rim: 'cinq', finish: 'metal', quality: 'auto', fps: false, ...CFG, ...RULES, sound: true, vib: true, ballcam: true };
const SAVED = store.get('set', {}); if (!(SAVED.v >= 2)) delete SAVED.time; if (!(SAVED.v >= 3)) delete SAVED.sens; if (!(SAVED.v >= 4)) delete SAVED.rollKeys; if (!(SAVED.v >= 5) && SAVED.finish === 'vernis') delete SAVED.finish; // d'anciens réglages ne masquent pas les nouvelles valeurs conseillées
const SET = window.SET = { ...DEF, ...SAVED, v: 5 };
for (const [k, o] of Object.entries({ car: CHASSIS, livery: LIVERY, accent: ACCENTS, rim: RIMS, finish: FINISH, level: LEVELS, mood: SKIES })) if (!(SET[k] in o)) SET[k] = DEF[k];
for (const [k, [, opts]] of Object.entries(MUT)) if (!opts.some(o => o[0] === SET[k])) SET[k] = DEF[k];
const special = () => Object.keys(RULES).some(k => SET[k] !== RULES[k]) || SET.time === '0';
// les exercices et le menu gardent les règles standard
function rules(std) {
  Object.assign(TUNE, BASE); TUNE.dz = SET.dzDodge; if (std) return;
  TUNE.g *= +SET.mGrav; TUNE.ballR *= +SET.mSize; TUNE.mass *= +SET.mWeight; TUNE.bounce = +SET.mBounce; TUNE.boostGround *= +SET.mPower; TUNE.boostAir *= +SET.mPower;
  TUNE.boost = SET.mBoost; TUNE.demo = SET.mDemo; TUNE.speed = +SET.mSpeed;
}
const PROF = store.get('prof', { elo: 300, m: 0, w: 0, but: 0, tir: 0, passe: 0, arret: 0, demo: 0, best: 0, rings: 0, slalom: 0 });
const RANKS = ['Bronze', 'Argent', 'Or', 'Platine', 'Diamant', 'Maître', 'Grand maître', 'Légende de la Ruche'];
const DRILLS = {
  tuto: { name: 'Apprendre à jouer', note: 'Les commandes une à une, environ 2 minutes' },
  libre: { name: 'Entraînement libre', note: 'Boost infini, terrain pour toi seul' },
  tirs: { name: 'Tirs au sol', note: '10 ballons à cadrer, 9 secondes chacun' },
  aeriens: { name: 'Aériens', note: '10 ballons en l’air à reprendre de volée' },
  arrets: { name: 'Arrêts', note: '10 tirs à repousser devant ton but' },
  voltige: { name: 'Voltige', note: '10 anneaux à traverser en l’air, boost illimité, 90 secondes' },
  conduite: { name: 'Conduite', note: '12 portes à enchaîner à la glisse, chronométré, 90 secondes' }
};
// parcours de conduite : zigzag, long virage, puis deux demi-tours serrés
const SLALOM = [[0, -88], [17, -56], [-17, -24], [17, 8], [-17, 40], [4, 84], [48, 112], [86, 84], [78, 26], [50, -18], [82, -66], [34, -104]];
const RINGS = [[0, 9, -62], [18, 18, -28], [0, 28, 8], [-30, 32, 40], [-56, 22, 72], [-26, 38, 104], [22, 44, 86], [52, 30, 44], [36, 18, 2], [0, 12, -36]];
const BOTS = ['Bourdon', 'Cigale', 'Hanneton', 'Luciole', 'Criquet', 'Libellule'];
const LOOKS = [{ livery: 'lame', accent: 'noir', rim: 'turbine', finish: 'metal' }, { livery: 'bandes', accent: 'ivoire', rim: 'multi', finish: 'vernis' }, { livery: 'alveoles', accent: 'noir', rim: 'cinq', finish: 'mat' }, { livery: 'uni', accent: 'noir', rim: 'turbine', finish: 'metal' }, { livery: 'lame', accent: 'ivoire', rim: 'cinq', finish: 'vernis' }, { livery: 'bandes', accent: 'noir', rim: 'multi', finish: 'vernis' }];
const CHAT = { but: ['Bien joué !', 'Quel but !', 'Superbe !'], encaisse: ['On se reprend.', 'Pas de chance.', 'Je couvre.'], arret: ['Quel arrêt !', 'Merci !'], passe: ['Belle passe !'] };
// messages rapides : une branche de la croix choisit le thème, une seconde la phrase
const DIRS = ['up', 'left', 'right', 'down'], ARROWS = { up: '▲', left: '◀', right: '▶', down: '▼' };
const QUICK = {
  up: ['Infos', { up: 'Je la prends !', left: 'Je reste derrière.', right: 'À toi !', down: 'Besoin de boost !' }],
  left: ['Bravo', { up: 'Joli tir !', left: 'Belle passe !', right: 'Bien défendu !', down: 'Merci !' }],
  right: ['Réactions', { up: 'Oh là là !', left: 'Presque !', right: 'Waouh !', down: 'C’était chaud !' }],
  down: ['Excuses', { up: 'Oups…', left: 'Désolé !', right: 'Pour moi.', down: 'Pas grave !' }]
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches;
// Safari sur iPhone et iPad annonce toujours 2 cœurs : ce nombre n'y dit rien de la puissance
const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// ---------- scène ----------
const renderer = (() => { try { return new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('fail').hidden = false; $('load').remove(); throw e; } })();
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.4, 2200), W = buildWorld(scene, renderer);
const fx = new Parts(scene), rb = new Ribbons(scene), skids = new Skids(scene), boom = new Boom(scene), halo = lampHalos(scene, W), post = new Post(renderer);
const blobT = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.8)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const blob = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; scene.add(m); return m; };
// lueur du nitro sur la pelouse, derrière la voiture
const glowT = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,90,1)'); r.addColorStop(0.4, 'rgba(255,120,20,.45)'); r.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const flare = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.visible = false; scene.add(m); return m; };
const ballM = ballMesh(), ballB = blob(); scene.add(ballM);
const ringM = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); ringM.rotation.x = -Math.PI / 2; scene.add(ringM);

// Qualité : quatre paliers ; en automatique, on descend d'un palier si l'image rame.
const PERF = { lvl: 0, n: 0, t: 0, bad: 0 };
function applyQ(l) {
  PERF.lvl = l; PERF.n = PERF.t = PERF.bad = 0; const q = QUAL[l], s = W.sun;
  s.castShadow = !!q.sh; if (q.sh && s.shadow.mapSize.x !== q.sh) { s.shadow.mapSize.set(q.sh, q.sh); s.shadow.map?.dispose(); s.shadow.map = null; }
  W.tufts.visible = q.tuft > 0; W.tufts.geometry.instanceCount = q.tuft; W.crowd.geometry.instanceCount = Math.floor(W.crowdN * q.crowd); W.trees.count = Math.floor(W.trees.instanceMatrix.count * q.tree); resize();
}
const pickQ = () => applyQ(SET.quality === 'auto' ? coarse ? !apple && (navigator.hardwareConcurrency || 8) <= 4 ? 1 : 2 : 3 : clamp(+SET.quality, 0, 3));
function watchPerf(dt) {
  if (SET.quality !== 'auto' || PERF.stop || dt > 0.25 || document.hidden) return; PERF.n++; PERF.t += dt; if (PERF.t < 1.5) return;
  const fps = PERF.n / PERF.t, l = PERF.lvl, capped = f => f > 28.5 && f < 31; PERF.n = PERF.t = 0;
  // bridé à 30 images par seconde (économie d'énergie) : baisser la qualité n'y change rien, on la rétablit
  if (capped(PERF.was) && capped(fps)) { PERF.stop = true; return applyQ(l + 1); }
  PERF.was = 0; PERF.bad = fps < 45 ? PERF.bad + 1 : 0; if (PERF.bad >= 2 && l > 0) { applyQ(l - 1); PERF.was = fps; }
}
const FPS = { n: 0, t: 0 };
function showFps(dt) {
  const e = $('fpsv'); e.hidden = !SET.fps; if (!SET.fps || dt > 1) return;
  FPS.n++; FPS.t += dt; if (FPS.t >= 0.5) { e.textContent = `${Math.round(FPS.n / FPS.t)} images/s · ${QUAL[PERF.lvl].name}`; FPS.n = FPS.t = 0; }
}
function resize() {
  const w = $('view').clientWidth, h = $('view').clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QUAL[PERF.lvl].dpr)); renderer.setSize(w, h, false); cam.aspect = w / h; post.size(); fx.u.h.value = halo.h.value = post.h; layout(); camSnap = true;
}
let skyNow = '', skyTurn = 0;
function setSky(next) { const id = SET.mood === 'auto' ? ['couchant', 'nuit', 'jour'][next ? skyTurn++ % 3 : Math.max(0, skyTurn - 1) % 3] : SET.mood; if (id === skyNow) return; skyNow = id; W.setMood(id); halo.k.value = W.mood.flood; }
$('c').addEventListener('webglcontextlost', e => { e.preventDefault(); $('fail').hidden = false; });
$('c').addEventListener('webglcontextrestored', () => setTimeout(() => { skyNow = ''; setSky(); applyQ(PERF.lvl); $('fail').hidden = true; }));

// ---------- partie ----------
const ball = new Ball();
const G = { phase: 'menu', cars: [], score: [0, 0], clock: 180, t: 0, wait: 0, intro: 0, over: false, demo: true, drill: null, touches: [], hype: 0, shake: 0, rec: [], recT: 0, predT: 0, save: null, paused: false, win: [] };
let me = null, camSnap = true;
const GLOW = TEAMS.map(t => new THREE.Color(t.glow)), GLOWL = TEAMS.map(t => lin(t.glow)), AMBER = new THREE.Color(1, 0.4, 0.07), SMOKE = new THREE.Color(0.52, 0.52, 0.56), DUST = new THREE.Color(0.2, 0.25, 0.1), WHITE = new THREE.Color(1, 0.97, 0.9), SPARK = new THREE.Color(1, 0.72, 0.3);
function line(box, parts, ms) { if (G.demo) return; const d = document.createElement('div'), F = $(box); for (const [bold, s] of parts) { const e = document.createElement(bold ? 'b' : 'span'); e.textContent = s; d.append(e); } F.append(d); while (F.children.length > 3) F.firstChild.remove(); setTimeout(() => d.remove(), ms); }
const toast = (s, ms = 1700) => line('feed', [[0, s]], ms);
const Q = { cat: null, until: 0, sent: [] };
const closeQuick = () => { Q.cat = null; $('quick').hidden = true; };
function quick(dir) {
  const now = performance.now();
  if (!Q.cat || now > Q.until) {
    const [title, L] = QUICK[dir]; Q.cat = dir; Q.until = now + 3000;
    $('quick').innerHTML = `<b>${title}</b>` + DIRS.map(d => `<div><i>${ARROWS[d]}</i>${L[d]}</div>`).join(''); $('quick').hidden = false; return;
  }
  const s = QUICK[Q.cat][1][dir]; closeQuick();
  Q.sent = Q.sent.filter(t => now - t < 4000); if (Q.sent.length >= 3) return toast('Doucement avec les messages');
  Q.sent.push(now); line('chat', [[1, 'Toi : '], [0, s]], 2600);
}
function say(kind, team, not) { const L = G.cars.filter(c => !c.human && c !== not && c.team === team); if (!L.length || Math.random() < 0.35) return; const c = pick(L), s = pick(CHAT[kind]); setTimeout(() => line('chat', [[1, c.name + ' : '], [0, s]], 2200), 500 + Math.random() * 900); }
const big = (s = '', sub = '') => { $('big').textContent = s; if (sub) { const e = document.createElement('small'); e.textContent = sub; $('big').append(e); } };
const myLook = () => ({ livery: SET.livery, accent: SET.accent, rim: SET.rim, finish: SET.finish });
function nameTag(name, team) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 64, g => { g.font = '700 44px "Barlow Condensed","Arial Narrow",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(8,12,18,.85)'; g.strokeText(name, 128, 32); g.fillStyle = team ? '#ffd45c' : '#ff8096'; g.fillText(name, 128, 32); }), transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.renderOrder = 9; scene.add(s); return s;
}
function clearCars() { for (const c of G.cars) { scene.remove(c.mesh, c.blob, c.flare); freeCar(c.mesh); for (const m of [c.blob, c.flare]) { m.geometry.dispose(); m.material.dispose(); } if (c.tag) { scene.remove(c.tag); c.tag.material.map.dispose(); c.tag.material.dispose(); } } G.cars = []; }

function setup(o) {
  clearCars(); fx.clear(); rb.clear(); boom.t = 2.9; showGates(false); tutoHide(); document.body.classList.toggle('tuto', o.drill === 'tuto');
  rules(o.drill || o.demo); ball.r = TUNE.ballR; ballM.scale.setScalar(ball.r); ringM.scale.setScalar(ball.r);
  Object.assign(G, { score: [0, 0], demo: !!o.demo, drill: o.drill || null, over: false, touches: [], rec: [], paused: false, clock: +SET.time * 60, timed: +SET.time > 0, cap: o.drill || o.demo ? 0 : +SET.goals, rated: !special(), last: o, n: 0, ok: 0, save: null, win: [], shake: 0 });
  if (o.demo) { me = null; G.phase = 'menu'; ball.p.set(-5.2, ball.r, -9.5); ball.v.set(0, 0, 0); ballM.visible = true; for (const p of PADS) p.t = 0; hero(); W.drawAds(); W.drawScreen({}); setSky(); camSnap = true; return; }
  dropHero(); setSky(!o.keep);
  const size = o.drill ? 1 : +SET.size, types = Object.keys(CHASSIS), rot = Math.random() * types.length | 0;
  for (let t = 0; t < (o.drill ? 1 : 2); t++) for (let k = 0; k < size; k++) {
    const human = !t && !k, i = t * 3 + k, c = new Car(t, human ? SET.car : types[(rot + i) % types.length]);
    c.human = human; c.name = human ? 'Toi' : BOTS[i]; c.mesh = carMesh(c.type, t, human ? myLook() : LOOKS[i]); c.blob = blob(); c.flare = flare(); c.tag = human ? null : nameTag(c.name, t); scene.add(c.mesh); G.cars.push(c);
  }
  me = G.cars[0]; big(); $('feed').textContent = $('chat').textContent = ''; W.drawAds();
  if (o.drill) drillNext(); else { G.intro = calm || o.keep ? 0 : 2.8; kickoff(); if (G.intro) big('', `${TEAMS[0].name} contre ${TEAMS[1].name}, stade La Ruche`); }
  if (device === 'touch' && !o.drill && !store.get('hint', {}).pad) { store.set('hint', { ...store.get('hint', {}), pad: 1 }); setTimeout(() => toast('L1 et R1 en haut : tonneaux. La croix : messages', 4500), 1500); }
  hud(true); renderer.compile(scene, cam);
}
// engagements : deux en diagonale, deux en retrait, un au fond (côté -z ; l'autre équipe en symétrie centrale)
const SPOTS = [[-64, -80], [64, -80], [-8, -120], [8, -120], [0, -144]];
function kickoff() {
  ball.p.set(0, ball.r, 0); ball.v.set(0, 0, 0); ball.w.set(0, 0, 0); ballM.visible = true;
  const order = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
  for (const c of G.cars) {
    const k = G.cars.filter(q => q.team === c.team).indexOf(c), [x, z] = SPOTS[order[k]], f = c.team ? -1 : 1;
    c.reset(x * f, z * f, Math.abs(x) > 30 ? Math.atan2(-x * f, -z * f) : c.team ? Math.PI : 0); c.boost = 33; c.ai = null; c.mesh.visible = true;
  }
  for (const p of PADS) p.t = TUNE.boost === 'aucun' ? 1e9 : 0;
  G.phase = 'count'; G.wait = 3.01; G.kick = true; G.rec.length = 0; G.touches = []; G.lastTouch = null; G.save = null; camSnap = true; big(); W.drawAds(); HC.scr = '';
  predict(ball);
}
// anneaux de voltige, créés au premier besoin ; le prochain à franchir est le plus vif
const gates = [];
const posts = [], course = () => G.drill === 'voltige' ? gates : G.drill === 'conduite' ? posts : null;
function buildPosts() {
  const post = new THREE.CylinderGeometry(0.32, 0.42, 3.4, 10), ball_ = new THREE.SphereGeometry(0.55, 14, 10), bar = new THREE.BoxGeometry(11, 0.22, 0.22), mark = new THREE.PlaneGeometry(11, 0.7);
  SLALOM.forEach((p, k) => {
    const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false }), add = (geo, x, y, z) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); g.add(e); return e; };
    for (const x of [-5.5, 5.5]) { add(post, x, 1.7, 0); add(ball_, x, 3.6, 0); }
    add(bar, 0, 3.3, 0); add(mark, 0, 0.06, 0).rotation.x = -Math.PI / 2;
    // chaque porte fait face à la moyenne de l'entrée et de la sortie
    const a = SLALOM[k - 1] || [0, -125], b = SLALOM[k + 1] || p;
    g.position.set(p[0], 0, p[1]); g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); g.normal = new V3(Math.sin(g.rotation.y), 0, Math.cos(g.rotation.y)); g.mat = m; scene.add(g); posts.push(g);
  });
}
function showGates(on) {
  if (G.drill === 'conduite') {
    if (on && !posts.length) buildPosts();
    gates.forEach(m => { m.visible = false; });
    posts.forEach((g, k) => { g.visible = on && k >= G.n; g.mat.color.set(k === G.n ? 0xffb21a : 0xcfe4ff); g.mat.opacity = k === G.n ? 1 : k === G.n + 1 ? 0.55 : 0.16; });
    return;
  }
  posts.forEach(g => { g.visible = false; });
  if (on && !gates.length) RINGS.forEach((p, k) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(7, 0.45, 10, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    const a = RINGS[k - 1] || [0, 1, -100], b = RINGS[k + 1] || p; m.position.set(...p); m.lookAt(p[0] + b[0] - a[0], p[1] + b[1] - a[1], p[2] + b[2] - a[2]); m.normal = new V3(0, 0, 1).applyQuaternion(m.quaternion); scene.add(m); gates.push(m);
  });
  gates.forEach((m, k) => { m.visible = on && k >= G.n; m.material.color.set(k === G.n ? 0xffb21a : 0xcfe4ff); m.material.opacity = k === G.n ? 1 : k === G.n + 1 ? 0.5 : 0.18; m.scale.setScalar(1); });
}
function gateStep(dt) {
  const c = me, L = course(), m = L[G.n], ground = G.drill === 'conduite'; G.t0 += dt;
  const rel = _a.copy(c.p).sub(m.position), d1 = rel.dot(m.normal), d0 = d1 - c.v.dot(m.normal) * dt;
  if (ground) rel.y = 0;
  if (d0 * d1 <= 0 && rel.addScaledVector(m.normal, -rel.dot(m.normal)).length() < (ground ? 5.6 : 6.6)) {
    G.ok = ++G.n; SND.tone(520 + G.n * 60, 0.18, 'sine', 0.3, 900 + G.n * 90); fx.burst(_d.copy(m.position).setY(ground ? 2 : m.position.y), ground ? 36 : 60, 26, AMBER, 0.6, 0.8, 0.06, 6); if (G.n < L.length) showGates(true);
  }
  if (G.n >= L.length || G.t0 > 90) finish();
}
function drillNext() {
  const c = me, r = (a, b) => a + Math.random() * (b - a), d = G.drill;
  if (d === 'tuto') return G.n < TUTO.length ? tutoBegin() : finish();
  if (d === 'voltige' || d === 'conduite') {
    G.n = G.ok = G.t0 = 0; G.phase = 'play'; G.wait = 0; G.kick = false; G.rec.length = 0; ballM.visible = false; ball.p.set(0, -60, 0); ball.v.set(0, 0, 0); c.reset(0, d === 'voltige' ? -100 : -125, 0); c.boost = 100; c.mesh.visible = true; HC.scr = ''; showGates(true); camSnap = true; return;
  }
  if (d !== 'libre' && G.n >= 10) return finish();
  G.n++; G.phase = 'play'; G.wait = 0; G.t0 = 0; G.kick = false; G.rec.length = 0; ballM.visible = true; ball.w.set(0, 0, 0); c.mesh.visible = true; W.drawAds(); HC.scr = '';
  if (d === 'libre') { c.reset(0, -50, 0); ball.p.set(0, ball.r, 0); ball.v.set(0, 0, 0); }
  if (d === 'tirs') { const x = r(-45, 45), z = r(55, 85); ball.p.set(x, ball.r, z); ball.v.set(r(-9, 9), 0, r(-7, 5)); const cx = r(-36, 36); c.reset(cx, 5, Math.atan2(x - cx, z - 5)); }
  if (d === 'aeriens') { const x = r(-25, 25); ball.p.set(x, 5, r(80, 100)); ball.v.set(-x * 0.2, r(26, 32), r(-6, 3)); c.reset(r(-20, 20), 15, 0); }
  if (d === 'arrets') { ball.p.set(r(-60, 60), ball.r, r(-25, 10)); const T = r(1.6, 2.2), tx = r(-20, 20), ty = r(3.5, 15), k = 1 / (1 - TUNE.drag * T / 2); ball.v.set((tx - ball.p.x) / T * k, (ty - ball.p.y) / T * k + TUNE.g * T / 2, (-AR.L - ball.p.z) / T * k); c.reset(r(-12, 12), -AR.L + 15, 0); }
  c.boost = 100; camSnap = true; predict(ball);
}
function drillEnd(ok) {
  if (G.phase !== 'play') return; G.phase = 'drill'; G.wait = 1.3; if (ok) G.ok++;
  big(ok ? 'Réussi' : 'Raté'); if (ok) SND.goal(); else SND.tone(200, 0.3, 'sawtooth', 0.15, 90);
}

// annonces des figures du joueur, avec quelques points de bonus
const medal = (label, pts) => { if (!me) return; me.st.pts += pts; line('feed', [[0, pts ? label + ' ' : label], [1, pts ? '+' + pts : '']], 1500); };
// points sans statistique, annoncés seulement pour le joueur
const bonus = (c, pts, label) => { c.st.pts += pts; if (c.human) line('feed', [[0, label + ' '], [1, '+' + pts]], 1500); };
const award = (c, k, pts, label) => { if (!c) return; c.st[k]++; c.st.pts += pts; if (label) line('feed', c.human ? [[0, label + ' '], [1, '+' + pts]] : [[1, c.name + ' : '], [0, label.toLowerCase()]], 1700); };
function onTouch(c, s) {
  const hard = s * 0.5; // échelle des effets
  if (hard > 3) {
    const p = _d.copy(c.p).lerp(ball.p, 0.5); SND.hit(hard); fx.burst(p, Math.min(26, 4 + hard * 0.8 | 0), 7 + hard * 0.45, WHITE, 0.35, 0.3, 0.04, 14); if (hard > 14) { fx.emit(p.x, p.y, p.z, 0, 0, 0, WHITE, 0.16, 2.2, 6.5, Math.min(0.9, hard / 34)); fx.smoke(p, 4, 3.5, SMOKE, 0.5, 1.6, 0.2); }
    if (c.human) { G.shake = Math.min(0.5, hard / 70); rumble(Math.min(35, hard) | 0, clamp(hard / 30, 0.2, 1)); }
  }
  G.kick = false; c.st.touche++; if (G.tuto) { G.tuto.touched = true; G.tuto.frozen = false; }
  const flip = c.u.y < -0.35; G.lastTouch = { c, y: c.p.y, z: c.p.z, air: !c.grounded, flip };
  if (c.human && !c.grounded && c.p.y > 8 && G.t - (c.medalT ?? -9) > 2) { c.medalT = G.t; medal(flip ? 'Retourné' : 'Touche aérienne', 10); }
  const l = G.touches[G.touches.length - 1];
  if (!l || l.c !== c || G.t - l.t > 0.5) G.touches.push({ c, t: G.t }); else l.t = G.t;
  if (G.touches.length > 6) G.touches.shift();
  // état avant la touche : arrêt si le ballon partait dans notre but
  if (s > 3 && !G.save) G.save = { c, t: G.t, danger: PRED.goal === Math.sign(homeZ(c)) && PRED.at < 2.8, soon: PRED.at, x: ball.p.x, z: ball.p.z };
  G.predT = 0;
}
function afterTouch() {
  const s = G.save; if (!s || G.t - s.t < 0.15) return; G.save = null;
  const own = Math.sign(homeZ(s.c)), saved = s.danger && PRED.goal !== own;
  if (saved) { const epic = s.soon < 0.7; award(s.c, 'arret', epic ? 75 : 50, epic ? 'Arrêt héroïque' : 'Arrêt'); say('arret', s.c.team, s.c); SND.ooh(0.9); if (s.c.st.arret === 3) bonus(s.c, 25, 'Rempart'); }
  if (PRED.goal === -own && G.t - (s.c.lastShot ?? -9) > 2) { s.c.lastShot = G.t; award(s.c, 'tir', 20, 'Tir cadré'); SND.ooh(0.6); }
  // dégagement : le ballon quitte notre tiers vers l'avant ; centre : il part du côté adverse vers l'axe devant le but
  if (saved || PRED.goal || G.t - (s.c.lastClear ?? -9) < 4) return;
  const path = PRED.pts.slice(0, 80);
  if (s.z * own > 80 && path.some(p => p.z * own < 0)) { s.c.lastClear = G.t; bonus(s.c, 20, 'Dégagement'); }
  else if (s.z * -own > AR.L - 90 && Math.abs(s.x) > 55 && path.some(p => Math.abs(p.x) < 30 && p.z * -own > AR.L - 60)) { s.c.lastClear = G.t; bonus(s.c, 10, 'Centre'); }
}
function goal(z) {
  const team = z > 0 ? 0 : 1, side = Math.sign(z); rumble(380, 1);
  if (G.drill !== 'arrets') explode(ball.p, team, side);
  if (G.drill === 'tuto') return tutoGoal(team);
  if (G.drill && G.drill !== 'libre') { ballM.visible = false; return drillEnd(G.drill === 'arrets' ? false : team === 0); }
  G.score[team]++;
  const mine = G.touches.filter(t => t.c.team === team), last = mine[mine.length - 1], prev = [...mine].reverse().find(t => last && t.c !== last.c && last.t - t.t < 6);
  if (last) { award(last.c, 'but', 100); if (prev) { award(prev.c, 'passe', 50); if (prev.c.st.passe === 3) bonus(prev.c, 25, 'Meneur de jeu'); } if (G.t - (last.c.lastShot ?? -9) > 4) last.c.st.tir++; }
  if (last?.c.human && !G.drill) {
    const t = G.lastTouch;
    if (t?.c === last.c) { if (t.air && t.y > 8) medal('But aérien', 20); if (t.flip) medal('But en retourné', 20); if (Math.abs(z - t.z) > 200) medal('But de loin', 20); }
    if (last.c.st.but === 3) medal('Tour du chapeau', 25);
    if (G.over === 'extra') medal('But en or', 25);
  }
  const who = c => c.human ? 'Toi' : c.name, kmh = Math.round(ball.v.length() * 1.152); // même unité d'affichage que le genre : 2300 = 83 km/h
  G.phase = 'goal'; G.wait = 1.8; G.hype = 1; G.scorer = last ? last.c : null; G.goalInfo = { goal: team, who: last ? who(last.c) : 'Contre son camp', kmh }; ballM.visible = false; W.drawAds(team);
  for (const c of G.cars) { const d = _a.copy(c.p).sub(ball.p), n = d.length(); if (n < 70 && c.dead <= 0) { c.v.addScaledVector(d.setY(d.y + 10).normalize(), (70 - n) * 0.75); c.jt = 0; c.grounded = false; } }
  big('But !', last ? `${who(last.c)}${prev ? `, passe de ${prev.c.human ? 'toi' : prev.c.name}` : ''} · ${kmh} km/h` : `Contre son camp · ${kmh} km/h`); SND.goal();
  if (!G.drill) { say('but', team, G.scorer); say('encaisse', 1 - team); }
  hud(true);
}
function explode(p, team, side) {
  G.shake = 1; post.fc.copy(GLOW[team]); post.flash = 0.55; boom.fire(p, GLOWL[team], 1.7, side); fx.burst(p, 150, 55, GLOW[team], 1.2, 0.95, 0.08, 14); fx.burst(p, 100, 32, AMBER, 1, 0.85, 0.08, 18); fx.smoke(p, 30, 16, SMOKE, 1.8, 6, 0.45); G.lamp = 1;
}
function demolish(v, by) {
  v.dead = 3; v.mesh.visible = false; boom.fire(v.p, GLOWL[v.team], 0.55); fx.burst(v.p, 60, 18, AMBER, 0.8, 0.5, 0.05); fx.smoke(v.p, 16, 6, SMOKE, 1.4, 2.6, 0.6); SND.puff(0.9, 1800, 0.7); SND.tone(110, 0.5, 'sine', 0.6, 30); if (v.human || by.human) { G.shake = 0.8; rumble(v.human ? 260 : 140, 1); }
  award(by, 'demo', 20); toast(v.human ? `${by.name} t’a pulvérisé` : by.human ? `Tu pulvérises ${v.name}` : `${by.name} pulvérise ${v.name}`);
}

function humanInput(c) {
  // réponse linéaire, zone morte réglable, puis sensibilité (au sol ou en l'air)
  const i = c.in, m = Math.hypot(PAD.x, PAD.y), k = m > SET.dz ? (m - SET.dz) / (1 - SET.dz) / m : 0, s = c.grounded ? SET.sens : SET.airSens;
  i.sx = clamp(PAD.x * k * s, -1, 1); i.sy = clamp(PAD.y * k * s, -1, 1); if (Math.abs(i.sx) < 0.04) i.sx = 0;
  i.thr = clamp(PAD.r2 - PAD.l2, -1, 1);
  if (SET.auto && device === 'touch' && !PAD.r2 && !PAD.l2 && m > 0.25) i.thr = PAD.y < -0.6 ? -1 : 1;
  i.jump = PAD.cross > 0.5; i.boost = PAD.circle > 0.5; i.slide = PAD.square > 0.5; i.roll = (PAD.r1 > 0.5) - (PAD.l1 > 0.5);
}
const wrecked = [];
function tick(dt) {
  G.t += dt;
  const live = G.phase === 'play';
  G.predT -= dt; if (G.predT <= 0) { if (live) predict(ball); G.predT = 0.08; afterTouch(); }
  for (const c of G.cars) {
    if (c.dead > 0) { c.dead -= dt; if (c.dead <= 0) { const s = Math.sign(homeZ(c)); c.reset(pick([-84, -72, 72, 84]), s * 144, s > 0 ? Math.PI : 0); c.boost = 33; c.mesh.visible = true; if (c.human) camSnap = true; } continue; }
    if (c.human) humanInput(c); else if (live) botThink(c, G.cars, ball, SET.level, dt, G.kick); else c.in = noInput();
    const flying = G.drill === 'libre' || G.drill === 'tuto' || !!course();
    c.step(dt, flying && c.human);
    // tonneau : un tour complet sur l'axe, hors pirouette
    if (c.human) { if (c.grounded) c.rollA = c.rolls = 0; else { if (c.spun >= 2 * Math.PI) c.rollA += c.w.dot(c.f) * dt; if (Math.abs(c.rollA) >= 2 * Math.PI) { c.rollA -= Math.sign(c.rollA) * 2 * Math.PI; medal(++c.rolls > 1 ? `Tonneau ×${c.rolls}` : 'Tonneau', 0); } } }
    if (TUNE.boost === 'infini') c.boost = 100; else if (TUNE.boost === 'aucun') c.boost = 0; else if (TUNE.boost === 'recharge' && !c.boosting) c.boost = Math.min(100, c.boost + 10 * dt);
    for (const e of c.ev) {
      if (c.human && G.tuto) G.tuto.ev[e] = true;
      if (c.human) { if (e === 'jump') SND.tone(180, 0.14, 'triangle', 0.3, 420); if (e === 'dodge') SND.puff(0.3, 2400, 0.3, 300); if (e === 'land') SND.tone(110, 0.08, 'sine', 0.35, 60); if (e === 'reset') { toast('Pirouette rechargée'); SND.tone(700, 0.15, 'sine', 0.25, 1100); } }
      if (e === 'bump') SND.crunch(hear(c.p)); if ((e === 'bump' || e === 'bumped') && c.human) { rumble(90, 0.8); G.shake = Math.max(G.shake || 0, 0.35); }
      if (e === 'dodge') fx.burst(c.p, 10, 5, GLOW[c.team], 0.3, 0.25); if (e === 'land' && c.p.y < 2) fx.smoke(_d.copy(c.p).setY(0.3), 5, 3, DUST, 0.5, 1, 0.25);
    }
    c.ev.length = 0;
    if (live && TUNE.boost !== 'aucun') for (const p of PADS) if (p.t <= 0 && c.boost < 100 && c.p.y < 3 && (p.x - c.p.x) ** 2 + (p.z - c.p.z) ** 2 < (p.big ? 42 : 20)) { p.t = p.big ? 10 : 4; c.boost = Math.min(100, c.boost + (p.big ? 100 : 12)); fx.burst(_d.set(p.x, p.big ? 2.4 : 0.6, p.z), p.big ? 26 : 8, p.big ? 13 : 7, AMBER, 0.5, 0.4, 0.05, 8); if (c.human) SND.tone(p.big ? 520 : 760, 0.16, 'sine', 0.22, p.big ? 1300 : 1100); }
  }
  for (const p of PADS) if (p.t > 0) p.t -= dt;
  for (let a = 0; a < G.cars.length; a++) for (let b = a + 1; b < G.cars.length; b++) { const v = hitCars(G.cars[a], G.cars[b]); if (v && live) wrecked.push(v, v === G.cars[a] ? G.cars[b] : G.cars[a]); }
  while (wrecked.length) { const by = wrecked.pop(), v = wrecked.pop(); if (v.dead <= 0) demolish(v, by); }
  if (!live) return;
  if (course()) return gateStep(dt);
  // au tutoriel, le ballon peut être absent ou attendre, immobile, qu'on le touche
  if (!G.tuto || (G.tuto.ball && !G.tuto.frozen)) {
    ball.step(dt);
    if (ball.impact > 8) { SND.bounce(ball.impact, ball.floor, hear(ball.p)); if (!ball.floor) { const n = arenaNormal(ball.p, _n); W.glassU.hit.value.set(ball.p.x - n.x * ball.r, ball.p.y - n.y * ball.r, ball.p.z - n.z * ball.r, 0); } }
  }
  for (const c of G.cars) { const s = hitBall(c, ball); if (s > 0) onTouch(c, s); }
  if (Math.abs(ball.p.z) > AR.L + ball.r) return goal(ball.p.z);
  if (G.tuto) return tutoTick(dt);
  if (G.drill) {
    G.t0 += dt;
    if (G.drill !== 'libre' && G.t0 > (G.drill === 'arrets' ? 4.5 : 9)) drillEnd(G.drill === 'arrets');
    return;
  }
  if (G.over === 'extra' || !G.timed) { if (!G.kick) G.clock += dt; return; }
  if (!G.kick) { const o = Math.ceil(G.clock); G.clock = Math.max(0, G.clock - dt); if (G.clock < 10 && Math.ceil(G.clock) !== o) SND.tone(660, 0.08, 'square', 0.1); }
  // à zéro, l'action continue jusqu'à ce que le ballon touche le sol
  if (G.clock <= 0 && ball.floor) {
    if (G.score[0] === G.score[1]) extra(); else finish();
  }
}
function extra() { G.over = 'extra'; G.clock = 0; kickoff(); toast('Prolongation : le prochain but gagne', 3500); }
const table = () => `<table><thead><tr><th>Joueur</th><th>Score</th><th>Buts</th><th>Passes</th><th>Arrêts</th><th>Tirs</th></tr></thead><tbody>${[...G.cars].sort((a, b) => a.team - b.team || b.st.pts - a.st.pts).map(c => `<tr class="${c.human ? 'me' : ''}"><td><i style="background:${TEAMS[c.team].css}"></i>${c.name}${c.mvp ? ' <em class="mvp">MVP</em>' : ''}</td><td>${c.st.pts}</td><td>${c.st.but}</td><td>${c.st.passe}</td><td>${c.st.arret}</td><td>${c.st.tir}</td></tr>`).join('')}</tbody></table>`;
function finish() {
  G.phase = 'end'; big(); $('feed').textContent = ''; showGates(false); tutoHide(); $('again').textContent = 'Rejouer';
  // podium : les vainqueurs devant la caméra, le meilleur au centre
  const team = G.drill || G.score[0] > G.score[1] ? 0 : 1; for (const c of G.cars) { c.mesh.visible = false; c.dead = 0; }
  G.win = G.cars.filter(c => c.team === team).sort((a, b) => b.st.pts - a.st.pts); const spots = G.win.length === 2 ? [[-1.6, 0.4, 0.45], [1.8, -0.9, 0.1]] : [[0, 0, 0.3], [3.1, -3.6, 0.1], [-3.1, -3.6, 0.5]]; G.win.forEach((c, k) => { c.reset(...spots[k]); c.mesh.visible = true; }); ballM.visible = false; ball.p.set(0, ball.r, -40); ball.v.set(0, 0, 0); camSnap = true;
  if (G.drill === 'tuto') {
    store.set('hint', { ...store.get('hint', {}), tuto: 1 });
    $('endT').textContent = G.ok > TUTO.length / 2 ? 'Tu sais jouer !' : 'Tutoriel terminé'; $('endP').textContent = `${G.ok} étape${G.ok > 1 ? 's' : ''} réussie${G.ok > 1 ? 's' : ''} sur ${TUTO.length}. Tu le retrouves dans Entraînement.`; $('endBody').textContent = ''; $('again').textContent = 'Premier match, bots faciles';
    return show('end');
  }
  if (G.drill === 'voltige' || G.drill === 'conduite') {
    const ground = G.drill === 'conduite', key = ground ? 'slalom' : 'rings', total = ground ? SLALOM.length : RINGS.length, full = G.ok >= total, t = Math.round(G.t0 * 10) / 10, best = full && (!PROF[key] || t < PROF[key]); if (best) { PROF[key] = t; store.set('prof', PROF); }
    $('endT').textContent = full ? `${fmt(t)} secondes` : `${G.ok} ${ground ? 'portes' : 'anneaux'} sur ${total}`; $('endP').textContent = full ? best ? `Nouveau record de ${ground ? 'conduite' : 'voltige'}.` : `Ton record : ${fmt(PROF[key])} secondes.` : ground ? 'Freine avant la porte, puis tiens □ dans les demi-tours pour pivoter sans perdre d’élan.' : 'En l’air, garde le nez vers l’anneau et dose le boost. Les tonneaux aident à se remettre à plat.'; $('endBody').textContent = '';
    return show('end');
  }
  if (G.drill) {
    $('endT').textContent = `${G.ok} sur 10`; $('endP').textContent = `${DRILLS[G.drill].name}. ${G.ok >= 8 ? 'Très solide, monte la difficulté en match.' : G.ok >= 4 ? 'Ça vient. Vise un point de contact plus propre.' : 'Prends ton temps : la trajectoire d’abord, la vitesse ensuite.'}`; $('endBody').textContent = '';
    return show('end');
  }
  const win = !team; for (const c of G.cars) c.mvp = false; G.win[0].mvp = G.win[0].st.pts > 0;
  $('endT').textContent = `${win ? 'Victoire' : 'Défaite'} ${G.score[0]} à ${G.score[1]}`; $('endBody').innerHTML = table(); if (win) SND.goal(); else SND.tone(300, 0.6, 'triangle', 0.25, 120);
  if (!G.rated) { $('endP').textContent = 'Règles spéciales : le rang ne change pas.'; return show('end'); }
  const L = LEVELS[SET.level].elo, exp = 1 / (1 + 10 ** ((L - PROF.elo) / 400)), before = PROF.elo;
  PROF.elo = Math.max(0, Math.round(PROF.elo + 48 * (win - exp))); PROF.m++; PROF.w += +win; PROF.best = Math.max(PROF.best, PROF.elo);
  for (const k of ['but', 'tir', 'passe', 'arret', 'demo']) PROF[k] += me.st[k];
  store.set('prof', PROF);
  const D = PROF.elo - before;
  $('endP').textContent = `${me.mvp ? 'Meilleur joueur du match. ' : ''}${rank(PROF.elo).name}, ${PROF.elo} points (${D < 0 ? '−' : '+'}${Math.abs(D)}).`; show('end');
}
const rank = e => { const t = clamp(Math.floor(e / 200), 0, 7), top = t === 7, d = Math.min(2, Math.floor((e - t * 200) / 67)); return { name: RANKS[t] + (top ? '' : ' ' + ['I', 'II', 'III'][d]), pct: top ? 100 : Math.min(100, (e - t * 200 - d * 67) / 67 * 100) }; };

// ---------- ralenti ----------
function record() {
  G.rec.push({ b: ball.p.toArray(), bq: ball.q.toArray(), c: G.cars.map(c => ({ p: c.p.toArray(), q: c.q.toArray(), vf: c.v.dot(c.f), steer: c.steer, boost: c.boosting, air: !c.grounded, sonic: c.sonic, on: c.dead <= 0 })) });
  if (G.rec.length > 150) G.rec.shift();
}
function startReplay() {
  if (G.rec.length < 40) return afterGoal();
  G.phase = 'replay'; G.rt = Math.max(0, G.rec.length - 130); G.rend = 0; G.rside = Math.sign(G.rec[G.rec.length - 1].b[2]); G.rx = (Math.random() < 0.5 ? 1 : -1) * 62; G.rcam = Math.random() < 0.6 && G.scorer ? 1 : 0; ballM.visible = true; rb.clear(); fx.clear(); big(); camSnap = true;
}
function afterGoal() {
  if (G.drill) return drillNext();
  const out = G.timed && G.clock <= 0;
  if (G.over === 'extra' || (G.cap && Math.max(...G.score) >= G.cap) || (out && G.score[0] !== G.score[1])) return finish();
  if (out) return extra(); kickoff();
}
function replay(dt) {
  const n = G.rec.length - 1;
  if (PAD.cross && !G.skip) return afterGoal();
  if (G.rend) { G.rend -= dt; if (G.rend <= 0) afterGoal(); return; }
  G.rt += dt * 30 * (G.rt > n - 26 ? 0.38 : 0.9);
  if (G.rt >= n) { G.rt = n; G.rend = 1; ballM.visible = false; explode(ballM.position, G.rside > 0 ? 0 : 1, G.rside); SND.puff(1.2, 2200, 0.7); return; }
  if (G.rcam !== 2 && G.rt > n - 44) { G.rcam = 2; camSnap = true; }
  const i = Math.floor(G.rt), f = G.rt - i, a = G.rec[i], b = G.rec[i + 1];
  ballM.position.fromArray(a.b).lerp(_a.fromArray(b.b), f); ballM.quaternion.fromArray(a.bq).slerp(_q2.fromArray(b.bq), f);
  G.cars.forEach((c, k) => { const x = a.c[k], y = b.c[k]; c.mesh.visible = x.on; c.mesh.position.fromArray(x.p); if (y.on && x.on) c.mesh.position.lerp(_a.fromArray(y.p), f); c.mesh.quaternion.fromArray(x.q).slerp(_q2.fromArray(y.q), f); animCar(c.mesh, x, dt, G.rt / 30); carFx(c, k, x, dt); });
}

// ---------- effets liés aux voitures ----------
const eF = new V3(), eX = new V3(), eU = new V3(), eP = new V3();
function carFx(c, k, s, dt) {
  const m = c.mesh, on = m.visible, { w, l, ox } = c.box, q = m.quaternion, p = m.position; eF.set(0, 0, 1).applyQuaternion(q); eX.set(1, 0, 0).applyQuaternion(q); eU.set(0, 1, 0).applyQuaternion(q);
  const back = l / 2 - ox + 0.45;
  if (on && s.boost) {
    for (let n = Math.max(1, Math.round(dt * 150)); n--;) { const o = 1 + Math.random() * s.vf * dt; fx.emit(p.x - eF.x * (back + o) + rnd(0.15), p.y - eF.y * (back + o) + rnd(0.12), p.z - eF.z * (back + o) + rnd(0.15), eF.x * (s.vf * 0.4 - 8) + rnd(1.5), eF.y * -8 + rnd(1.5), eF.z * (s.vf * 0.4 - 8) + rnd(1.5), AMBER, 0.09 + Math.random() * 0.12, 0.62, 0.2, 0.17); }
    if (Math.random() < dt * 38) fx.emit(p.x - eF.x * back, p.y - eF.y * back, p.z - eF.z * back, eF.x * (s.vf - 16) + rnd(4), eF.y * -16 + rnd(3), eF.z * (s.vf - 16) + rnd(4), SPARK, 0.22 + Math.random() * 0.3, 0.16, 0.05, 1, 0, 14); // étincelles
    if (Math.random() < dt * 30) fx.emit(p.x - eF.x * (back + 1.6), p.y - eF.y * (back + 1.6), p.z - eF.z * (back + 1.6), rnd(1), 0.5 + Math.random(), rnd(1), SMOKE, 0.75, 0.5, 1.9, 0.13, 1, -0.6, 1.5);
  }
  const lit = c.flare; lit.visible = on && !!s.boost && p.y < 3.5;
  if (lit.visible) { lit.position.set(p.x - eF.x * (back + 0.7), 0.07, p.z - eF.z * (back + 0.7)); lit.scale.set(w + 1.6, 5.4, 1); lit.rotation.z = Math.atan2(eF.x, eF.z); lit.material.opacity = clamp(1 - p.y / 3.5, 0, 1) * (0.62 + Math.random() * 0.14); }
  for (const e of [1, -1]) {
    eP.copy(p).addScaledVector(eX, e * (w / 2 - 0.22)).addScaledVector(eU, 0.16 - REST).addScaledVector(eF, ox - l * 0.3); rb.col[k * 2 + (e > 0)].copy(GLOW[c.team]).lerp(WHITE, 0.45); rb.add(k * 2 + (e > 0), eP, eX, 0.09, on && s.sonic ? 0.5 : 0, dt);
    if (on && !s.air && c.slip > 5 && p.y < 1.4 && eP.y < 0.4) { skids.mark(c.name + e, eP.x, eP.z, eX.x * 0.18, eX.z * 0.18, clockT); if (Math.random() < dt * 14) fx.emit(eP.x, 0.2, eP.z, rnd(2), 1 + Math.random() * 2, rnd(2), DUST, 0.6, 0.4, 1.6, 0.2, 1, 0, 2); }
  }
  if (on && !s.air && s.vf > 45 && p.y < 1.4 && Math.random() < dt * 26) fx.emit(eP.x, 0.12, eP.z, rnd(2) - eF.x * 7, 3 + Math.random() * 4, rnd(2) - eF.z * 7, DUST, 0.45, 0.11, 0.06, 1, 1, 20, 0.5); // brins d'herbe arrachés
}

// ---------- caméra ----------
const HERO = { g: null, yaw: 0.75, idle: 0 }, OFF = { x: 0, y: 0, tx: 0, ty: 0 };
function dropHero() { if (HERO.g) { scene.remove(HERO.g); freeCar(HERO.g); HERO.g = null; } }
function hero() { dropHero(); const g = HERO.g = carMesh(SET.car, 0, { ...myLook(), big: true }); g.position.set(0, REST, -CHASSIS[SET.car].ox); animCar(g, { vf: 0, steer: 0.55, boost: false, air: false }, 1, 0); scene.add(g); if (!HERO.b) HERO.b = blob(); }
window.onDrag = dx => { if (G.phase === 'menu') { HERO.yaw -= dx * 0.008; HERO.idle = 4; } };
// décale l'image pour que la voiture occupe la place laissée libre par le panneau
// Share et Options se placent de part et d'autre du score
const flank = () => { const w = $('score').offsetWidth; if (w) document.documentElement.style.setProperty('--half', w / 2 + 'px'); };
function layout() {
  flank();
  const t = document.querySelector('h1'); t.style.fontSize = ''; if (t.offsetWidth && t.scrollWidth > t.clientWidth) t.style.fontSize = parseFloat(getComputedStyle(t).fontSize) * t.clientWidth / t.scrollWidth * 0.99 + 'px'; // le titre tient toujours sur une ligne
  // tenu droit : les sticks s'écartent quand ils tiennent sous les symboles
  const pad = $('pad'); if (!pad.hidden) pad.classList.toggle('sym', innerHeight > innerWidth && $('rstick').getBoundingClientRect().top > $('faces').getBoundingClientRect().bottom + 4);
  const p = document.querySelector('.screen:not([hidden]) .panel'), w = $('view').clientWidth, h = $('view').clientHeight; OFF.tx = OFF.ty = 0; if (!p) return;
  const r = p.getBoundingClientRect(); if (r.width > w * 0.8) OFF.ty = r.top > h * 0.18 ? (h - r.top) / 2 : 0; else OFF.tx = -r.right / 2;
}
const camDir = new V3(0, 0, 1), camOff = new V3(0, 3, -8), look = new V3(), cp = new V3(), swing = { x: 0, y: 0 };
let camYaw = 0;
const setFov = f => { if (Math.abs(cam.fov - f) > 0.02) { cam.fov = f; cam.updateProjectionMatrix(); } };
function camera(dt) {
  const quick = SET.trans / 1.2, k = camSnap ? 1 : 1 - Math.exp(-9 * quick * dt), up = cam.up.set(0, 1, 0), tall = cam.aspect < 1;
  if (G.phase === 'menu' || G.phase === 'end') {
    const s = camSnap ? 1 : 1 - Math.exp(-7 * dt), w = $('view').clientWidth, h = $('view').clientHeight; OFF.x += (OFF.tx - OFF.x) * s; OFF.y += (OFF.ty - OFF.y) * s;
    if (HERO.idle > 0) HERO.idle -= dt; else if (!calm) HERO.yaw += dt * 0.09;
    const end = G.phase === 'end', a = end ? Math.sin(clockT * 0.3) * 0.2 : HERO.yaw, n = end ? G.win.length : 1, fov = tall ? 46 : 36;
    // podium : on recule juste assez pour que les voitures tiennent dans la place laissée libre par le panneau
    const room = 2 * Math.tan(fov * Math.PI / 360) * Math.max(120, w + 2 * OFF.tx), R = n > 1 ? clamp((n > 2 ? 9.4 : 7.4) * h / room, 11.5, 30) : tall ? 14.5 : end ? clamp(5.6 * h / room, 10.8, 18) : 10.8, y = n > 1 ? R * 0.17 : 2.3;
    cam.position.set(Math.sin(a) * R, y, Math.cos(a) * R); cam.lookAt(0, end ? 1.2 : 0.95, 0); cam.setViewOffset(w, h, OFF.x, OFF.y, w, h); setFov(fov); camSnap = false; return;
  }
  // au tactile en paysage, l'image remonte un peu : la voiture reste au-dessus du compteur
  if (device === 'touch' && !tall && G.phase !== 'replay') { const w = $('view').clientWidth, h = $('view').clientHeight; cam.setViewOffset(w, h, 0, h * 0.05, w, h); } else if (cam.view?.enabled) cam.clearViewOffset();
  if (G.phase === 'replay') {
    const b = ballM.position, s = G.rside, m = G.scorer?.mesh; setFov(tall ? 70 : 52);
    if (G.rcam === 1 && m) { const d = _a.copy(b).sub(m.position).setY(0).normalize(); cp.copy(m.position).addScaledVector(d, -10); cp.y += 3.4; if (camSnap) cam.position.copy(cp); else cam.position.lerp(cp, 1 - Math.exp(-6 * dt)); }
    else if (G.rcam === 2) cam.position.set(Math.sign(G.rx) * 11, 13, s * (AR.L + 21)); else cam.position.set(G.rx, 17, s * (AR.L - 75)).lerp(b, 0.22);
    look.lerp(b, camSnap ? 1 : 1 - Math.exp(-8 * dt)); cam.lookAt(look); shake(dt); camSnap = false; return;
  }
  const c = me, focus = ballM.visible ? ball.p : G.drill === 'voltige' ? gates[G.n]?.position : null, bc = SET.ballcam && !!focus, d = _a, D = SET.dist / 32 * (tall ? 1.15 : 1), H = SET.height / 32 * (tall ? 1.15 : 1);
  if (bc) { d.copy(focus).sub(c.p); d.y *= 0.8; const n = d.length(); if (n < 7) d.addScaledVector(camDir, 7 - n); }
  else { d.copy(c.grounded || c.v.lengthSq() < 30 ? c.f : c.v); if (c.grounded && c.n.y > 0.9) d.y = 0; }
  if (d.lengthSq() > 0.01) camDir.lerp(d.normalize(), k).normalize();
  const cu = _b.set(0, 1, 0); if (!bc && c.grounded && c.n.y < 0.9) cu.copy(c.n);
  // stick droit : tourne autour de la voiture ; R3 : regarde derrière
  const sw = 1 - Math.exp(-2.8 * SET.swivel * dt); swing.x += ((PAD.r3 > 0.5 ? 1 : PAD.lx) - swing.x) * sw; swing.y += (PAD.ly - swing.y) * sw;
  const dir = _d.copy(camDir), turned = Math.abs(swing.x) + Math.abs(swing.y) > 0.02; if (turned) dir.applyAxisAngle(cu, -swing.x * Math.PI).addScaledVector(cu, swing.y * 0.7).normalize();
  cp.copy(dir);
  if (bc) {
    // ballon haut : le sol limite la plongée de la caméra, qui garde son recul ; près de la verticale, elle tourne doucement autour de la voiture
    const flat = Math.hypot(dir.x, dir.z), rate = camSnap || turned ? 9 : (1.2 + 14 * flat * flat) * dt, to = Math.atan2(dir.x, dir.z) - camYaw;
    camYaw += clamp(Math.atan2(Math.sin(to), Math.cos(to)), -rate, rate);
    const y = Math.min(dir.y, clamp((c.p.y + H - 0.8) / D, 0.2, 1)), h = Math.sqrt(1 - y * y); cp.set(Math.sin(camYaw) * h, y, Math.cos(camYaw) * h);
  }
  // du centre de la voiture vers la place voulue, par petits pas, en glissant le long des parois
  const step = _e.copy(cp).multiplyScalar(-D / 8).addScaledVector(cu, H / 8); cp.copy(c.p);
  const high = bc ? clamp((dir.y - 0.1) / 0.4, 0, 1) : 0, slide = n => {
    for (let j = 0; j < n; j++) {
      const q = arenaDist(cp.add(step).x, cp.y, cp.z); if (q >= 0.6) continue;
      const m = arenaNormal(cp, _c), y = m.y; if (y > 0 && y < 0.9) m.y *= 1 - high; // ballon haut : ne pas grimper sur l'arrondi du mur, d'où l'on ne verrait que le sol
      cp.addScaledVector(m, (0.6 - q) / (m.x * m.x + m.z * m.z + m.y * y));
    }
  };
  slide(8);
  const gapped = cp.distanceTo(c.p), room = D * 0.62;
  if (gapped < room) {
    // dos au mur : monter si le ballon est bas, sinon reculer le long de la paroi, du côté où se trouve déjà la caméra
    const n = arenaNormal(cp, _c), flat = Math.abs(n.y) > 0.8, w = flat ? 1 : high, s = camOff.x * n.z - camOff.z * n.x, g = Math.abs(s) > 0.3 ? Math.sign(s) : dir.z * n.x > dir.x * n.z ? 1 : -1;
    if (flat) step.set(-Math.sin(camYaw), 0, -Math.cos(camYaw)); else step.set(n.z * g * w, 1 - w, -n.x * g * w);
    step.setLength(Math.sqrt(room * room - gapped * gapped) / 5); slide(5);
  }
  // elle rejoint cette place en tournant autour de la voiture, sans la traverser, à 7 rad/s au plus ; la vitesse la laisse un peu en arrière
  const aim = _e.copy(cp).sub(c.p).addScaledVector(c.v, camSnap ? 0 : -0.055 * (1 - SET.stiff)), ease = 1 - Math.exp(-22 * dt), turn = camOff.angleTo(aim);
  if (camSnap) camOff.copy(aim);
  else {
    const axis = _c.crossVectors(camOff, aim); if (axis.lengthSq() < 1e-4) axis.set(0, 1, 0);
    camOff.applyAxisAngle(axis.normalize(), Math.min(turn * ease, 7 * quick * dt)).setLength(lerp(camOff.length(), aim.length(), ease));
  }
  cam.position.copy(c.p).add(camOff); cam.position.y = Math.max(cam.position.y, 0.6);
  if (!bc && c.grounded) up.lerp(c.n, 0.8).normalize();
  look.copy(c.p).addScaledVector(dir, 12).addScaledVector(cu, H + (D + 12) * Math.tan(SET.angle * Math.PI / 180)); if (bc && !turned) look.lerp(focus, 0.35);
  // la voiture reste toujours dans le cadre ; le champ s'élargit quand le ballon est loin au-dessus d'elle
  const toCar = _a.copy(c.p).addScaledVector(cu, 0.4).sub(cam.position).normalize(), toLook = _b.copy(look).sub(cam.position).normalize(), gap = Math.acos(clamp(toCar.dot(toLook), -1, 1)), most = cam.fov * 0.0063;
  if (gap > most) look.copy(cam.position).addScaledVector(toLook.applyAxisAngle(_c.crossVectors(toLook, toCar).normalize(), gap - most), 10);
  const need = bc && !turned ? Math.acos(clamp(toCar.dot(_b.copy(focus).sub(cam.position).normalize()), -1, 1)) * 57.3 * 1.3 : 0;
  if (G.phase === 'count' && G.intro > 0) { const t = 1 - G.intro / 2.8, e = t * t * (3 - 2 * t); cam.position.lerpVectors(_a.set(105, 46, 34), cp, e); look.lerp(_a.set(-20, 10, -95), 1 - Math.min(1, e * 1.25)); }
  // champ vertical correspondant au réglage, exprimé comme dans le genre : horizontal sur un écran 16:9 ; sur un écran de téléphone plus large, on resserre pour que buts et voitures gardent leur présence
  const fv = 2 * Math.atan(Math.tan(SET.fov * Math.PI / 360) / Math.max(16 / 9, cam.aspect * 0.97)) * 180 / Math.PI, base = tall ? Math.min(92, fv * 1.12) : fv;
  cam.lookAt(look); const v = clamp((c.v.length() - 45) / 25, 0, 1); setFov(lerp(cam.fov, Math.max(base + (calm ? 0 : v * 3 + (c.boosting ? 4 : 0)), Math.min(need, base + 8)), camSnap ? 1 : 1 - Math.exp(-5 * dt))); shake(dt); camSnap = false;
}
function shake(dt) { if (!calm && SET.shake && G.shake > 0.01) { cam.position.x += rnd(G.shake * 0.4); cam.position.y += rnd(G.shake * 0.4); } G.shake *= Math.exp(-6 * dt); }

// ---------- interface ----------
const HC = {};
const put = (id, v) => { if (HC[id] !== v) { HC[id] = v; $(id).textContent = v; } };
function hud(force) {
  if (force) for (const k in HC) delete HC[k];
  if (G.demo) return;
  const s = G.timed && !G.over ? Math.ceil(G.clock) : Math.floor(G.clock), clock = G.drill === 'libre' ? 'Libre' : G.drill === 'tuto' ? `${Math.min(G.n + 1, TUTO.length)}/${TUTO.length}` : course() ? `${Math.floor(G.t0)} s` : G.drill ? `${Math.min(G.n, 10)}/10` : (G.over ? '+' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), sc = !G.drill || G.drill === 'libre' ? G.score : G.drill === 'tuto' ? [G.ok, TUTO.length - G.n] : course() ? [G.ok, (G.drill === 'conduite' ? SLALOM : RINGS).length - G.ok] : [G.ok, G.n - G.ok];
  // en entraînement, le tableau compte des essais et non des équipes
  const tn = G.drill === 'tuto' ? ['Réussies', 'Restantes'] : course() ? [G.drill === 'conduite' ? 'Passées' : 'Passés', G.drill === 'conduite' ? 'Restantes' : 'Restants'] : G.drill && G.drill !== 'libre' ? ['Réussis', 'Ratés'] : [TEAMS[0].name, TEAMS[1].name];
  if (HC.tn !== tn[0]) { HC.tn = tn[0]; document.querySelectorAll('#score .tn').forEach((e, k) => { e.textContent = tn[k]; }); flank(); }
  put('sA', sc[0]); put('sB', sc[1]); put('clock', clock); $('clock').classList.toggle('low', G.timed && !G.over && !G.drill && s <= 30);
  document.body.classList.toggle('replay', G.phase === 'replay');
  put('info', G.phase === 'replay' ? `${G.goalInfo.who === 'Toi' ? 'Ton but' : G.goalInfo.who === 'Contre son camp' ? G.goalInfo.who : 'But de ' + G.goalInfo.who} · ${G.goalInfo.kmh} km/h · ✕ pour passer` : me?.dead > 0 ? 'Retour en jeu…' : '');
  const key = G.phase === 'goal' ? 'but' : clock + sc; if (HC.scr !== key) { HC.scr = key; W.drawScreen(G.phase === 'goal' ? G.goalInfo : { score: sc, clock, sub: G.drill ? DRILLS[G.drill].name : G.over ? 'Prolongation' : 'Stade La Ruche' }); }
  const free = G.drill === 'libre' || G.drill === 'tuto' || !!course() || TUNE.boost === 'infini', b = free ? 100 : Math.round(me.boost), shown = free ? '∞' : b; if (HC.b !== shown) { HC.b = shown; $('gv').textContent = shown; $('gauge').style.setProperty('--p', b); }
  // flèche vers le ballon quand il est hors champ
  const aim = course() ? course()[G.n]?.position || ball.p : G.tuto ? tutoAim() : ball.p, v = _a.copy(aim || ball.p).project(cam), off = v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1, A = $('arrow'); A.hidden = !aim || !off || G.phase !== 'play';
  if (!A.hidden) { let x = v.x, y = v.y; if (v.z > 1) { x = -x; y = -y; } const m = Math.max(Math.abs(x), Math.abs(y)) || 1; x /= m; y /= m; const w = $('view').clientWidth, h = $('view').clientHeight; A.style.transform = `translate(${w / 2 + x * w * 0.4}px,${h / 2 - y * h * 0.36}px) rotate(${Math.atan2(-y * h, x * w)}rad)`; }
}
let current = 'home', setFrom = 'home';
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.hidden = s.id !== id); current = id;
  if (id) { document.body.dataset.ui = '1'; if (device === 'gp') document.querySelector(`#${id} button`)?.focus(); } else delete document.body.dataset.ui;
  const live = !G.demo && G.phase !== 'end' && (!id || id === 'pause' || (id === 'settings' && setFrom === 'pause')); document.body.classList.toggle('paused', live && !!id); $('hud').hidden = !live; $('pad').hidden = !live || !!id; document.body.classList.toggle('playing', live);
  if (id) { window.padReset?.(); closeQuick(); $('board').hidden = true; }
  if (id === 'stats') drawStats(); if (id === 'home') { playSub(); $('learn').hidden = !!store.get('hint', {}).tuto || PROF.m > 2; } if (!id && G.tuto) tutoShow(); layout();
}
// l'écran ne s'éteint pas tant qu'on joue, même à la manette
let awake = null;
async function stayAwake(on) {
  try {
    if (!on) { await awake?.release(); awake = null; } else if (navigator.wakeLock && !document.hidden && (!awake || awake.released)) awake = await navigator.wakeLock.request('screen');
  } catch { /* refusé, batterie faible par exemple : sans gravité */ }
}
function launch(o) {
  stayAwake(true); SND.start(); SND.on = SET.sound; for (const c in PADSRC.touch) PADSRC.touch[c] = 0; held.clear(); keyState(); setup(o); show('');
  if (device === 'touch') try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* plein écran refusé */ }
}
function menu() { stayAwake(false); setup({ demo: true }); show('home'); }
window.onOptions = () => { if (G.demo) return; if (current === 'pause') { SND.start(); SND.on = SET.sound; G.paused = false; show(''); } else if (!current && G.phase !== 'end') { G.paused = true; pauseBody(); show('pause'); } };
const pauseBody = () => { $('pauseBody').innerHTML = G.drill ? '' : `<p class="pscore"><b class="ta">${TEAMS[0].name} ${G.score[0]}</b><b class="tb">${G.score[1]} ${TEAMS[1].name}</b><span>${$('clock').textContent}</span></p>` + table(); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !G.demo && !current) window.onOptions();
  // en arrière-plan le son se tait ; au retour, l'écran reste de nouveau allumé
  if (document.hidden) SND.ctx?.suspend().catch(() => {}); else { SND.ctx?.resume().catch(() => {}); if (!G.demo) stayAwake(true); }
});
// iOS ne rend le son qu'à l'occasion d'un appui
for (const n of ['touchend', 'click', 'keydown']) addEventListener(n, () => { if (SND.ctx && SND.ctx.state !== 'running' && !document.hidden) SND.ctx.resume().catch(() => {}); }, true);

const seg = (key, label, opts, sw) => `<fieldset><legend>${label}</legend><div class="seg${sw ? ' sw' : ''}">${(Array.isArray(opts) ? opts : Object.entries(opts)).map(([v, n]) => `<label><input type="radio" name="${key}" id="${key}-${v}" value="${v}" ${String(SET[key]) === v ? 'checked' : ''}><span${sw ? ` style="--c:${sw[v].c}"><em>${n}</em>` : `>${n}`}</span></label>`).join('')}</div></fieldset>`;
const names = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.name || v]));
const keys = L => '<dl>' + L.map(([a, b, c]) => `<div><dt>${a}</dt><dd>${b}${c ? `. Clavier : ${c}` : ''}</dd></div>`).join('') + '</dl>';
const PLURAL = { facile: 'faciles', normal: 'normaux', expert: 'experts' };
const playSub = () => { const n = LEVELS[SET.level].name.toLowerCase(), t = SET.time === '0' ? 'sans limite de temps' : `${SET.time} minutes`; $('playSub').textContent = `${SET.size} contre ${SET.size}, bots ${PLURAL[n] || n}, ${t}${Object.keys(RULES).some(k => SET[k] !== RULES[k]) ? ', règles spéciales' : ''}`; };
const drawSetup = () => {
  const open = $('mut')?.open ? ' open' : '';
  $('setup').innerHTML = seg('size', 'Format', { 1: '1 v 1', 2: '2 v 2', 3: '3 v 3' }) + seg('level', 'Niveau des bots', names(LEVELS)) + seg('time', 'Durée', [['2', '2 min'], ['3', '3 min'], ['5', '5 min'], ['10', '10 min'], ['0', 'Sans fin']]) + seg('mood', 'Ciel', SKIES) +
    `<details id="mut"${open}><summary>Options spéciales</summary>${Object.entries(MUT).map(([k, [label, opts]]) => seg(k, label, opts)).join('')}<button data-reset="rules">Règles standard</button></details>`;
};
drawSetup();
$('garageOpts').innerHTML = seg('car', 'Voiture', names(CHASSIS)) + '<p class="note" id="carNote"></p>' + seg('livery', 'Livrée', LIVERY) + seg('accent', 'Couleur secondaire', names(ACCENTS), ACCENTS) + seg('rim', 'Jantes', RIMS) + seg('finish', 'Peinture', FINISH);
$('drills').innerHTML = Object.entries(DRILLS).map(([k, d]) => `<button data-drill="${k}">${d.name}<small>${d.note}</small></button>`).join('');
$('helpKeys').innerHTML = keys([['✕ Croix', 'Saut, deux fois pour un double saut ou une pirouette', 'Espace'], ['○ Rond', 'Boost, consomme la jauge', 'Maj'], ['□ Carré', 'Glisse au sol, tonneau en l’air avec le stick', 'Ctrl'], ['△ Triangle', 'Caméra ballon ou voiture', 'C'], ['R2 et L2', 'Accélérer, freiner et reculer', 'Z et S'], ['L1 et R1', 'Tonneau à gauche, à droite', 'A et E'], ['Stick gauche', 'Diriger ; en l’air, incliner le nez. Au doigt, pose le pouce n’importe où à gauche', 'ZQSD ou flèches'], ['Stick droit et R3', 'Regarder autour ; R3 regarde derrière (au doigt : tiens le stick sans le bouger)', 'souris, et V'], ['Croix directionnelle', 'Messages rapides : une direction pour le thème, une autre pour la phrase', '1 à 4'], ['Share', 'Maintenu : tableau des scores. En entraînement libre : nouveau ballon', 'Tab'], ['Options', 'Pause', 'Échap']]);
$('helpTech').innerHTML = keys([['Tonneau', 'En l’air, maintiens L1 ou R1, ou □ avec le stick. Avec ○ en même temps pour voler en vrille.'], ['Pirouette', '✕, puis une direction et ✕. Gagne de la vitesse et frappe plus fort.'], ['Aérien', '✕ en tirant le stick vers le bas, puis ○ pour voler vers le ballon.'], ['Aérien rapide', '✕ maintenu, ○, puis ✕ sans direction pour monter plus vite.'], ['Dribble', 'Laisse le ballon se poser sur ton toit et garde la même vitesse que lui.'], ['Flick', 'En dribble, ballon plutôt vers l’avant du toit : ✕, puis aussitôt une direction et ✕.'], ['Demi-tour salto', 'Stick bas, ✕ ✕, puis stick haut aussitôt et □ avec une direction pour te redresser.'], ['Atterrissage lancé', 'Petit saut, incline-toi, puis pirouette juste avant de toucher le sol.'], ['Pirouette rechargée', 'En l’air, touche le ballon avec les quatre roues.'], ['Double touche', 'Vise la vitre au-dessus du but, puis reprends le rebond.'], ['Pulvérisation', 'Percute un adversaire de face à pleine vitesse. Il revient 3 secondes plus tard.']]);
const fmt = v => String(v).replace('.', ',').replace('-', '−');
const range = (k, label, min, max, step) => `<label class="rg" for="${k}">${label} <output id="o-${k}">${fmt(SET[k])}</output></label><input type="range" id="${k}" min="${min}" max="${max}" step="${step}" value="${SET[k]}">`;
const check = (k, label) => `<label class="chk"><input type="checkbox" id="${k}" ${SET[k] ? 'checked' : ''}>${label}</label>`;
const drawSettings = () => {
  $('settingsBody').innerHTML = '<h3>Caméra</h3>' + range('fov', 'Champ de vision', 60, 110, 1) + range('dist', 'Distance', 100, 400, 10) + range('height', 'Hauteur', 40, 200, 10) + range('angle', 'Angle', -15, 0, 1) + range('stiff', 'Rigidité', 0, 1, 0.05) + range('swivel', 'Vitesse de pivot (stick droit)', 1, 10, 0.5) + range('trans', 'Vitesse de transition', 1, 2, 0.1) + check('shake', 'Tremblement de la caméra') +
    '<h3>Manette</h3>' + range('sens', 'Sensibilité au volant', 0.6, 2.5, 0.1) + range('airSens', 'Sensibilité en l’air', 0.6, 2.5, 0.1) + range('dz', 'Zone morte du stick', 0, 0.3, 0.01) + range('dzDodge', 'Zone morte de pirouette', 0.2, 0.9, 0.05) + range('btnSize', 'Taille des boutons tactiles, en %', 80, 130, 5) + range('btnOpa', 'Opacité des boutons tactiles, en %', 40, 100, 5) + check('rollKeys', 'Ajouter des boutons de tonneau près du pouce') + check('auto', 'Accélération automatique au tactile') + check('vib', 'Vibrations (téléphone Android, manette)') +
    '<h3>Image et son</h3>' + seg('quality', 'Qualité de l’image', [['auto', 'Auto'], ...QUAL.map((q, k) => [String(k), q.name])]) + check('sound', 'Son') + check('fps', 'Afficher les images par seconde') + '<button data-reset="cfg">Revenir aux réglages conseillés</button><button data-to="credits">Crédits</button>';
};
drawSettings();
const padStyle = () => { const s = document.documentElement.style; s.setProperty('--ps', SET.btnSize / 100); s.setProperty('--po', SET.btnOpa / 100); $('pad').classList.toggle('noroll', !SET.rollKeys); document.body.classList.toggle('rolls', SET.rollKeys); };
padStyle();
$('modelCredit').textContent = ASSETS.credit;
const note = () => { const c = CHASSIS[SET.car], n = v => v.toFixed(2).replace('.', ','); $('carNote').textContent = `${c.note} ${n(c.l)} × ${n(c.w)} × ${n(c.h)} m.`; }; note();
document.addEventListener('input', e => {
  const t = e.target, k = t.type === 'radio' ? t.name : t.id; if (!(k in SET)) return;
  SET[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; store.set('set', SET); if (t.type === 'range') $('o-' + k).textContent = fmt(t.value);
  if (k === 'btnSize' || k === 'btnOpa' || k === 'rollKeys') padStyle(); if (k === 'dzDodge') TUNE.dz = SET.dzDodge;
  if (k === 'quality') pickQ(); if (k === 'sound') SND.on = SET.sound; if (k === 'mood') setSky(); if (['car', 'livery', 'accent', 'rim', 'finish'].includes(k)) { note(); hero(); }
});
function drawStats() {
  const r = rank(PROF.elo), pc = (a, b) => b ? Math.min(100, Math.round(a / b * 100)) + ' %' : '0 %';
  $('statsBody').innerHTML = `<div class="rank">${PROF.m ? r.name : 'Non classé'}</div><div class="bar"><i style="width:${PROF.m ? r.pct : 0}%"></i></div><p>${PROF.m ? `${PROF.elo} points, record ${Math.max(PROF.best, PROF.elo)}. Battre des bots plus forts rapporte plus.` : 'Joue un match aux règles standard pour obtenir ton rang.'}${PROF.slalom ? ` Conduite : ${fmt(PROF.slalom)} s.` : ''}${PROF.rings ? ` Voltige : ${fmt(PROF.rings)} s.` : ''}</p><div class="nums">${[[PROF.m, 'matchs'], [pc(PROF.w, PROF.m), 'victoires'], [PROF.but, 'buts'], [pc(PROF.but, PROF.tir), 'réussite au tir'], [PROF.passe, 'passes'], [PROF.arret, 'arrêts']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.drill) return launch({ drill: b.dataset.drill });
  if (b.dataset.reset) { Object.assign(SET, b.dataset.reset === 'cfg' ? CFG : RULES); store.set('set', SET); drawSetup(); drawSettings(); padStyle(); if (!G.demo) TUNE.dz = SET.dzDodge; document.querySelector(`[data-reset=${b.dataset.reset}]`).focus(); return; }
  if (b.dataset.to) { if (b.dataset.to === 'settings' && current !== 'credits') setFrom = 'home'; return show(b.dataset.to); }
  ({ play: () => launch({}), play2: () => launch({}), bPause: () => window.onOptions(), bReset: () => drillNext(), resume: () => window.onOptions(), restart: () => launch({ ...G.last, keep: true }), again: () => { if (G.drill !== 'tuto') return launch(G.last); SET.level = 'facile'; store.set('set', SET); drawSetup(); launch({}); }, coachSkip: () => tutoSkip(), quit: menu, endQuit: menu, pSettings: () => { setFrom = 'pause'; show('settings'); }, setBack: () => show(setFrom) })[b.id]?.();
});
// un deuxième doigt (l'autre pouce tient le stick) ne produit pas de clic : on l'écoute à part
$('coachSkip').addEventListener('pointerup', e => { if (!e.isPrimary) tutoSkip(); });
addEventListener('keydown', e => { if (e.code === 'KeyR' && G.drill === 'libre' && !current) drillNext(); });

// ---------- boucle ----------
const STEP = 1 / 120; let acc = 0, prev = performance.now(), clockT = 0, triPrev = 0;
function sync(dt) {
  ballM.position.copy(ball.p); ballM.quaternion.copy(ball.q);
  G.cars.forEach((c, k) => { c.mesh.position.copy(c.p); c.mesh.quaternion.copy(c.q); c.slip = Math.abs(c.v.dot(c.x)); const s = { vf: c.v.dot(c.f), vn: c.v.dot(c.u), steer: c.steer, boost: c.boosting && c.dead <= 0, air: !c.grounded, sonic: c.sonic }; animCar(c.mesh, s, dt, clockT); if (dt > 0) carFx(c, k, s, dt); });
}
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - prev) / 1000, dt = Math.min(0.05, real); prev = now; clockT += dt; watchPerf(real); showFps(real);
  pollPads(); update(dt); renderer.setRenderTarget(null); renderer.render(scene, cam); if (QUAL[PERF.lvl].post) post.run();
}
function play(dt) {
  if (G.phase === 'replay') return replay(dt);
  if (G.phase === 'count') {
    if (G.intro > 0) { G.intro -= dt; if (PAD.cross) G.intro = 0; if (G.intro <= 0) big(); }
    else { const a = Math.ceil(G.wait); G.wait -= dt; const b = Math.ceil(G.wait); if (b !== a) { if (b > 0) { big(b); SND.tone(440, 0.12, 'square', 0.12); } else { big('Partez !'); SND.tone(880, 0.3, 'square', 0.12); G.phase = 'play'; setTimeout(() => { if (G.phase === 'play') big(); }, 600); } } }
  } else if (G.phase === 'end') {
    for (const c of G.win) { c.in = noInput(); if (c.jt > 1.2 && Math.random() < dt * 0.9) c.hop = 0.03; if (c.hop > 0) { c.hop -= dt; c.in.jump = true; } }
    acc += dt; while (acc >= STEP) { acc -= STEP; for (const c of G.win) { c.step(STEP, true); c.ev.length = 0; } }
    if (!calm && !G.drill && Math.random() < dt * 45) fx.emit(rnd(7), 8, rnd(5) - 1, rnd(1.5), -1, rnd(1.5), Math.random() < 0.3 ? WHITE : GLOW[G.win[0].team], 4, 0.16, 0.16, 1, 1, 2.2, 1.1);
  } else {
    acc += dt * TUNE.speed; let n = 0; const ph = G.phase; while (acc >= STEP && n++ < 8) { acc -= STEP; tick(STEP); if (G.phase !== ph) break; } if (n >= 8) acc = 0;
    if (G.phase === 'play') { G.recT += dt; if (G.recT > 1 / 30) { G.recT %= 1 / 30; record(); } }
    if (G.phase === 'goal' && ph === 'goal') { G.wait -= dt; if (G.wait <= 0) { if (G.drill) { big(); afterGoal(); } else startReplay(); } }
    if (G.phase === 'drill' && ph === 'drill') { G.wait -= dt; if (G.wait <= 0) { big(); drillNext(); } }
  }
  if (G.phase !== 'replay') sync(dt);
}
const eV = new V3(), before = {};
const hear = p => 1 / (1 + cam.position.distanceTo(p) / 70);
function buttons() {
  // ce qui ne sert pas à conduire : croix, Share, Options
  const hit = k => PAD[k] > 0.5 && !(before[k] > 0.5), playing = !current && !G.demo && G.phase !== 'end';
  if (PADSRC.touch.opt && !before.tOpt) window.onOptions();
  before.tOpt = PADSRC.touch.opt;
  if (playing) { const d = DIRS.find(hit); if (d) quick(d); if (hit('share') && G.drill === 'libre') drillNext(); if (hit('share') && device !== 'touch') tutoSkip(); }
  if (Q.cat && (current || performance.now() > Q.until)) closeQuick();
  const board = playing && !G.drill && PAD.share > 0.5;
  if (board === $('board').hidden) { if (board) $('board').innerHTML = table(); $('board').hidden = !board; }
  for (const k of [...DIRS, 'share']) before[k] = PAD[k];
}
function update(dt) {
  buttons();
  if (G.tuto && !current && G.tuto.dev !== device) tutoShow();
  if (PAD.tri > 0.5 && !triPrev && me && !current) { SET.ballcam = !SET.ballcam; store.set('set', SET); toast(SET.ballcam ? 'Caméra ballon' : 'Caméra voiture', 900); } triPrev = PAD.tri > 0.5;
  if (!PAD.cross) G.skip = false; else if (G.phase !== 'replay') G.skip = true; // ne pas passer le ralenti avec un appui déjà tenu
  if (!G.paused) {
    if (G.phase === 'menu') ballM.position.copy(ball.p); else play(dt);
    eV.crossVectors(ball.v, _b.set(0, 1, 0)); if (eV.lengthSq() > 1) eV.normalize(); rb.col[12].copy(WHITE); rb.add(12, ballM.position, eV, ball.r * 0.42, ballM.visible && G.phase === 'play' && ball.v.lengthSq() > 2500 ? 0.22 : 0, dt);
    fx.step(dt); rb.flush(); boom.step(dt, cam); skids.u.now.value = clockT; W.glassU.hit.value.w += dt; W.stepPads(clockT, cam.position); W.ads.offset.x = clockT * 0.006;
  }
  const near = G.phase === 'menu' ? 0.08 : G.phase === 'end' ? 0.7 : Math.abs(ball.p.z) > AR.L - 55 ? 0.45 : 0.12; G.hype += (near - G.hype) * (1 - Math.exp(-(G.hype > near ? 0.7 : 2) * dt)); W.crowdU.hype.value = calm ? 0 : G.hype; W.crowdU.t.value = clockT;
  const bp = ballM.position; ringM.visible = ballB.visible = ballM.visible && Math.abs(bp.z) < AR.L + AR.GD; ringM.position.set(bp.x, 0.05, bp.z); ballB.position.set(bp.x, 0.03, bp.z); ballB.scale.setScalar(ball.r * (1.7 + bp.y * 0.025)); ballB.material.opacity = clamp(1.15 - bp.y / 45, 0.2, 1); ringM.material.opacity = clamp(bp.y / 12 - 0.35, 0, 0.75); W.glassU.ball.value.copy(bp);
  for (const c of G.cars) { const m = c.mesh, y = m.position.y; c.blob.visible = m.visible && y < 14; eV.set(0, 0, 1).applyQuaternion(m.quaternion); c.blob.position.set(m.position.x + eV.x * c.box.ox, 0.03, m.position.z + eV.z * c.box.ox); c.blob.scale.set(c.box.w + 1.1, c.box.l + 1.2, 1); c.blob.rotation.z = Math.atan2(eV.x, eV.z); c.blob.material.opacity = clamp(1 - y / 11, 0, 0.85); }
  if (HERO.b) { HERO.b.visible = !!HERO.g; HERO.b.position.set(0, 0.03, 0); HERO.b.scale.set(3.8, 5.2, 1); }
  camera(dt);
  for (const c of G.cars) if (c.tag) { const t = c.tag, d = cam.position.distanceTo(c.mesh.position), s = clamp(d / 22, 0.6, 7) * (cam.aspect < 1 ? 1.35 : 1); t.visible = c.mesh.visible && G.phase !== 'replay' && G.phase !== 'end' && d > 9; t.position.copy(c.mesh.position); t.position.y += 2 + s * 0.42; t.scale.set(3 * s, 0.75 * s, 1); }
  // ombre et herbe suivent l'action
  const f = _e.set(0, 0, -1).applyQuaternion(cam.quaternion).setY(0).normalize(); aimSun(W, eV.copy(cam.position).addScaledVector(f, 15).setY(0)); W.tuftU.focus.value.set(cam.position.x + f.x * 9, cam.position.z + f.z * 9); W.tuftU.time.value = calm ? 0 : clockT;
  post.speed += ((me && G.phase === 'play' && !calm ? me.sonic ? 1 : me.boosting ? 0.45 : 0 : 0) - post.speed) * (1 - Math.exp(-5 * dt)); post.flash *= Math.exp(-5 * dt); G.lamp = (G.lamp || 0) * Math.exp(-1.2 * dt); for (const g of W.goals) g.lm.color.copy(g.base).multiplyScalar(1 + G.lamp * (1 + Math.sin(clockT * 26)) * 1.5);
  $('bReset').hidden = G.drill !== 'libre';
  put('bShare', G.drill === 'libre' ? 'BALLON' : 'SHARE');
  if (G.drill === 'voltige' && gates[G.n]) gates[G.n].scale.setScalar(1 + 0.035 * Math.sin(clockT * 6));
  hud(); SND.frame(me, !G.demo && !G.paused && G.phase !== 'end', G.hype);
}
pickQ(); menu(); resize(); new ResizeObserver(resize).observe($('view'));
document.fonts?.load('800 40px "Barlow Condensed"').then(() => { W.drawAds(); HC.scr = ''; if (G.demo) { W.drawScreen({}); hero(); } layout(); }).catch(() => {});
// si la page est mise à jour pendant un match, on retrouve le score et le chrono, en pause
function boot(d) {
  if (d?.last && Array.isArray(d.score)) { setup({ ...d.last, keep: true }); Object.assign(G, { score: d.score, clock: d.clock, over: d.over, n: d.n, ok: d.ok, paused: true }); G.cars.forEach((c, k) => Object.assign(c.st, d.st?.[k])); if (course()) showGates(true); hud(true); pauseBody(); show('pause'); }
  requestAnimationFrame(t => { prev = t; frame(t); $('load').remove(); });
}
const hot = window.claude?.hot; hot?.snapshot(() => G.demo || G.phase === 'end' ? {} : { last: G.last, score: G.score, clock: G.clock, over: G.over, n: G.n, ok: G.ok, st: G.cars.map(c => c.st) });
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
