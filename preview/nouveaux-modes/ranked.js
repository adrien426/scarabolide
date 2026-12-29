'use strict';
// Mode classé : un rang par jeu et dix matchs de placement. Les joueurs se trouvent sans serveur à nous : quelques files
// d'attente portent un nom connu sur le service de présentation de PeerJS. Le premier arrivé en occupe une et attend, les
// suivants l'y rejoignent ; si personne ne vient, le match se joue contre des bots du niveau du joueur.

const PLAYLISTS = {
  duel: { name: 'Duel', note: '1 contre 1', mode: 'foot', size: 1 },
  double: { name: 'Double', note: '2 contre 2', mode: 'foot', size: 2 },
  trio: { name: 'Trio', note: '3 contre 3', mode: 'foot', size: 3 },
  basket: { name: 'Basket', note: '2 contre 2', mode: 'basket', size: 2 },
  hockey: { name: 'Hockey', note: '3 contre 3', mode: 'hockey', size: 3 },
  pouvoirs: { name: 'Pouvoirs', note: '3 contre 3', mode: 'pouvoirs', size: 3 },
  alveoles: { name: 'Alvéoles', note: '3 contre 3', mode: 'alveoles', size: 3 }
};
const PLACEMENTS = 10, FILES = 4, WAIT = 25000, MORE = 8000; // matchs de placement, files par jeu, attentes en millisecondes
const TIERS = ['#c98a52', '#c9d3de', '#ffc531', '#5fdccb', '#5aa9ff', '#b57bff', '#ff5a7a', '#ffffff'];

// ---------- rangs, gardés sur cet appareil ----------
function classement() {
  const d = store.get('classe', { online: true });
  const start = PROF.m ? clamp(PROF.elo, 100, 1100) : 300; // l'ancien rang unique sert de point de départ
  for (const k in PLAYLISTS) { const e = d[k] || {}; d[k] = { mmr: clamp(Number.isFinite(e.mmr) ? e.mmr : start, 0, 2500), m: e.m | 0, w: e.w | 0, best: e.best | 0 }; }
  return d;
}
const rankName = r => r.m < PLACEMENTS ? `Placement ${r.m}/${PLACEMENTS}` : rank(r.mmr).name;
const badge = r => `<i class="badge" style="--c:${r.m < PLACEMENTS ? '#5c6b80' : TIERS[Math.min(7, Math.floor(r.mmr / 200))]}"></i>`;
// pendant les placements le rang bouge vite, ensuite plus doucement
function rankedApply(pl, opp, win) {
  const d = classement(), r = d[pl], before = r.mmr, k = r.m < PLACEMENTS ? 96 - r.m * 6 : 32;
  const gain = Math.round(k * (win - 1 / (1 + 10 ** ((opp - r.mmr) / 400))));
  r.mmr = clamp(r.mmr + (win ? Math.max(1, gain) : Math.min(-1, gain)), 0, 2500); r.m++; r.w += +win; r.best = Math.max(r.best, r.mmr);
  delete d.pending; store.set('classe', d); return { r, before };
}
// le match en cours est noté : s'il est quitté ou la page fermée, c'est une défaite
function rankedBegin(R) { const d = classement(); d.pending = { pl: R.pl, opp: R.opp }; store.set('classe', d); }
function rankedVoid() { const d = classement(); delete d.pending; store.set('classe', d); }
function rankedForfeit() {
  const p = store.get('classe', {}).pending; if (!p || !Object.hasOwn(PLAYLISTS, p.pl)) return;
  rankedApply(p.pl, +p.opp || 300, false); notice(`Match classé abandonné : une défaite est comptée en ${PLAYLISTS[p.pl].name}.`);
}
function rankedEnd(R, win) {
  const old = rankName(classement()[R.pl]), { r, before } = rankedApply(R.pl, R.opp, win), name = PLAYLISTS[R.pl].name;
  if (r.m < PLACEMENTS) return `${name} : match de placement ${r.m} sur ${PLACEMENTS}.`;
  const now = rank(r.mmr).name, D = r.mmr - before;
  if (r.m === PLACEMENTS) return `${name}, placements terminés : ${now}, ${r.mmr} points.`;
  return `${now !== old ? (D > 0 ? 'Promotion ! ' : 'Rétrogradation. ') : ''}${name} : ${now}, ${r.mmr} points (${D < 0 ? '−' : '+'}${Math.abs(D)}).`;
}

// ---------- bots ----------
// réglages des bots pour un niveau donné, entre « facile », « normal » et « expert »
const BOT_STEPS = [[150, { speed: 0.5, err: 50, lag: 0.4, boost: 0.03, jump: 0.02, skill: 0.05, plan: 0, doze: 0.6 }], [400, LEVELS.facile], [800, LEVELS.normal], [1250, LEVELS.expert]];
function botLevel(mmr) {
  let i = 0; while (i < BOT_STEPS.length - 2 && mmr > BOT_STEPS[i + 1][0]) i++;
  const [e0, a] = BOT_STEPS[i], [e1, b] = BOT_STEPS[i + 1], t = clamp((mmr - e0) / (e1 - e0), 0, 1), L = { aerial: mmr >= 1050 ? 1 : 0 };
  for (const k in BOT_STEPS[0][1]) L[k] = a[k] + (b[k] - a[k]) * t;
  return L;
}

// ---------- écrans ----------
const SEARCH = { pl: null, since: 0, timer: 0, note: '' };
function drawRanked() {
  const d = classement();
  $('queues').innerHTML = Object.entries(PLAYLISTS).map(([k, p]) => `<button data-queue="${k}">${badge(d[k])}<b>${p.name} <small>${p.note}</small></b><em>${rankName(d[k])}${d[k].m < PLACEMENTS ? '' : ` · ${d[k].mmr}`}</em></button>`).join('');
  $('rkOnline').checked = d.online !== false;
}
function drawSearch() {
  if (current !== 'search' || !SEARCH.pl) return;
  const P = PLAYLISTS[SEARCH.pl], s = Math.floor((performance.now() - SEARCH.since) / 1000), found = NET.role === 'host' ? NET.players.length : NET.room?.players.length;
  $('searchT').textContent = `${P.name} · ${P.note}`;
  $('searchP').textContent = SEARCH.note || `Recherche de joueurs… ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}${found > 1 ? ` · ${found} joueurs sur ${P.size * 2}` : ''}`;
}

// ---------- recherche d'un match ----------
const fileId = (pl, k) => `scarabolide-file-v${NET_V}-${pl}-${k}`;
function rankedStop() { clearInterval(SEARCH.timer); clearTimeout(SEARCH.timer); SEARCH.pl = null; }
function rankedCancel() { rankedStop(); netLeave(); show('ranked'); }
async function rankedPlay(pl) {
  netGesture(); netLeave(); rankedStop(); const mine = NET.attempt;
  if (!G.demo) setup({ demo: true });
  Object.assign(SEARCH, { pl, since: performance.now(), note: '' }); SEARCH.timer = setInterval(rankedTick, 500); show('search'); drawSearch();
  if (classement().online === false) return rankedBots('');
  try {
    await loadPeer();
    // on prend la première file libre ; si elle est occupée, on rejoint celui qui y attend
    for (let k = 0; k < FILES && mine === NET.attempt; k++) {
      let peer = null;
      try { peer = await openPeer(fileId(pl, k)); } catch (e) { if (e.type !== 'unavailable-id') throw e; if (await rankedJoin(pl, k, mine)) return; continue; }
      if (mine !== NET.attempt) return peer.destroy();
      return rankedWait(peer);
    }
    if (mine === NET.attempt) rankedBots('Toutes les files sont occupées.');
  } catch (e) { if (mine === NET.attempt) rankedBots(netError(e)); }
}
// on attend les autres dans sa propre file
function rankedWait(peer) {
  const pl = SEARCH.pl, P = PLAYLISTS[pl];
  Object.assign(NET, { peer, role: 'host', id: 0, code: '', ranked: pl, playing: false, startAt: performance.now() + WAIT, cfg: { mode: P.mode, size: String(P.size), bots: '1', level: 'normal', time: '5' } });
  NET.players = [{ id: 0, name: netName(), team: 0, look: netLook(), dz: SET.dzDodge, mmr: classement()[pl].mmr }];
  peer.on('connection', netWelcome);
  peer.on('disconnected', () => setTimeout(() => { if (NET.peer === peer && !NET.playing && !peer.destroyed) peer.reconnect(); }, 1500));
  drawSearch();
}
// on rejoint celui qui attend ; faux si sa file est pleine, partie ou muette
async function rankedJoin(pl, k, mine) {
  let peer = null;
  try {
    peer = await openPeer(); if (mine !== NET.attempt) { peer.destroy(); return true; }
    const conn = await connectTo(peer, fileId(pl, k), 6000); if (mine !== NET.attempt) { peer.destroy(); return true; }
    Object.assign(NET, { peer, conn, role: 'client', ranked: pl, startAt: performance.now() + 45000 });
    const ok = await new Promise(answer => {
      NET.answer = answer; netWire(conn); setTimeout(() => answer(false), 6000);
      conn.send(['hello', { v: NET_V, name: netName(), look: netLook(), dz: SET.dzDodge, ranked: pl, mmr: classement()[pl].mmr }]);
    });
    if (mine !== NET.attempt) return true;
    NET.answer = null; if (ok) return true;
  } catch { /* file vide ou injoignable */ }
  if (mine === NET.attempt) Object.assign(NET, { peer: null, conn: null, role: null, ranked: null, answer: null, room: null });
  peer?.destroy(); return false;
}
function rankedTick() {
  if (!SEARCH.pl) return clearInterval(SEARCH.timer);
  drawSearch(); const now = performance.now();
  if (NET.role === 'host' && !NET.playing) {
    const n = NET.players.length;
    if (n >= 2 * PLAYLISTS[SEARCH.pl].size || now > NET.startAt) n > 1 ? rankedStart() : rankedBots('Personne d’autre en ligne pour le moment.');
  } else if (NET.role === 'client' && !NET.playing && now > NET.startAt) rankedBots('L’attente a été trop longue.');
}
function rankedStart() {
  const pl = SEARCH.pl, size = PLAYLISTS[pl].size, peer = NET.peer;
  // équipes équilibrées : du mieux au moins bien classé, en serpentin ; les bots valent la moyenne des joueurs
  const order = [...NET.players].sort((a, b) => b.mmr - a.mmr); order.forEach((p, i) => { p.team = [0, 1, 1, 0, 0, 1][i]; });
  const avg = order.reduce((s, p) => s + p.mmr, 0) / order.length;
  const mmr = [0, 1].map(t => { const H = order.filter(p => p.team === t); return Math.round((H.reduce((s, p) => s + p.mmr, 0) + avg * (size - H.length)) / size); });
  rankedStop(); netStart({ ranked: pl, mmr }, botLevel(avg));
  peer?.disconnect(); // la file se libère pour les suivants ; les liaisons entre joueurs restent ouvertes
}
function rankedBots(why) {
  const pl = SEARCH.pl; netLeave(); clearInterval(SEARCH.timer); // la file est rendue
  SEARCH.note = (why ? why + ' ' : '') + 'Match contre des bots de ton niveau…'; drawSearch();
  SEARCH.timer = setTimeout(() => {
    if (SEARCH.pl !== pl || current !== 'search') return;
    // les bots s'arrêtent au niveau expert : au-delà, les battre ne rapporte presque plus rien
    rankedStop(); const mmr = classement()[pl].mmr; launch({ ranked: { pl, opp: clamp(mmr, 150, 1300) }, bots: botLevel(mmr) });
  }, why ? 2200 : 600);
}

document.addEventListener('input', e => { if (e.target.id !== 'rkOnline') return; const d = classement(); d.online = e.target.checked; store.set('classe', d); });
