'use strict';
// Ce que les modes spéciaux montrent à l'écran : glace, rempart, champs et essaim, sol d'alvéoles, halo du ballon
// chercheur, icônes des pouvoirs. Aucune règle ici : on ne fait que lire l'état.

// ---------- icônes des pouvoirs (trait sur fond transparent, 24 × 24) ----------
const ICONS = {
  aimant: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4Z"/><path d="M6 8h4M14 8h4"/>',
  givre: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 3.5 12 6l3-2.5M9 20.5 12 18l3 2.5M2.8 11l3.4-1.2L5.6 6M21.2 13l-3.4 1.2.6 3.8M2.8 13l3.4 1.2L5.6 18M21.2 11l-3.4-1.2.6-3.8"/>',
  miel: '<path d="M12 3c4 5.5 6.5 8.7 6.5 12a6.5 6.5 0 0 1-13 0C5.500 11.7 8 8.500 12 3Z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  gelee: '<path d="M3 8l4.500 4L12 4l4.500 8L21 8l-2 11H5Z"/><path d="M6 22h12"/>',
  essaim: '<circle cx="8" cy="9" r="2.6"/><circle cx="16.5" cy="7" r="2.2"/><circle cx="13" cy="16" r="3"/><path d="M5 5.500 7 7M11 5.500 9 7M14.500 3.500 16 5M19.500 3.500 17.500 5M9.500 12.500 11.500 14M17 12.500 14.500 14"/>',
  criquet: '<path d="M3 20 9 9l5 4 7-9"/><path d="M15 4h6v6"/><path d="M9 9 6 21"/>',
  rempart: '<path d="M7 3 11 5.500v5L7 13l-4-2.500v-5ZM17 3l4 2.500v5L17 13l-4-2.500v-5ZM12 11.500l4 2.500v5L12 21.500 8 19v-5Z"/>',
  rafale: '<path d="M2 8h11a3 3 0 1 0-3-3M2 12h16a3 3 0 1 1-3 3M2 16h9a2.500 2.500 0 1 1-2.500 2.500"/>'
};
const icon = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id] || ''}</svg>`;

// Construit le décor propre au mode ; tout est rangé sous `root`, et libéré avec le stade
function buildModeView(root, mode) {
  if (mode === 'pouvoirs') return powerView(root);
  if (mode === 'alveoles') return tileView(root);
  if (mode === 'chercheur') return seekView(root);
  return null;
}
const hexRing = (a, b) => new THREE.RingGeometry(a, b, 6);
const glowMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// ---------- pouvoirs ----------
function powerView(root) {
  const add = o => { o.visible = false; root.add(o); return o; };
  // glace : un prisme à six pans autour du ballon, arêtes comprises
  const ice = add(new THREE.Group()), iceG = new THREE.CylinderGeometry(1.34, 1.34, 2.5, 6);
  ice.add(new THREE.Mesh(iceG, new THREE.MeshPhysicalMaterial({ color: lin(0xbfeeff), roughness: 0.08, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.42, depthWrite: false })));
  ice.add(new THREE.LineSegments(new THREE.EdgesGeometry(iceG), new THREE.LineBasicMaterial({ color: lin(0xe8fbff, 2), transparent: true, opacity: 0.9 })));
  // remparts de cire : des alvéoles empilées devant chaque cage
  const walls = [0, 1].map(t => {
    const g = add(new THREE.Group()), r = 3.4, hex = new THREE.CylinderGeometry(r * 0.96, r * 0.96, 1.1, 6); hex.rotateX(Math.PI / 2);
    const wax = new THREE.MeshStandardMaterial({ color: lin(0xf2b63a), roughness: 0.34, metalness: 0.15, emissive: lin(TEAMS[t].glow, 0.18), transparent: true, opacity: 0.84 }), cells = [];
    for (let i = -7; i <= 7; i++) for (let j = 0; j < 8; j++) { const x = i * r * 1.5, y = j * r * Math.sqrt(3) + (i & 1 ? r * Math.sqrt(3) / 2 : 0) + 1.5; if (Math.abs(x) <= STADE.GW + 5 && y <= STADE.GH + 5) cells.push([x, y]); }
    const m = new THREE.InstancedMesh(hex, wax, cells.length), o = new THREE.Object3D();
    cells.forEach(([x, y], k) => { o.position.set(x, y, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
    m.castShadow = true; m.frustumCulled = false; g.add(m);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(2 * STADE.GW + 12, 0.5), glowMat(lin(TEAMS[t].glow, 2))); edge.position.set(0, STADE.GH + 6.5, 0); g.add(edge);
    g.position.z = (t ? 1 : -1) * (STADE.L - WALL_IN); return g;
  });
  // champs autour des voitures : anneaux d'aimant, halo de miel et de gelée
  const rings = Array.from({ length: 8 }, () => { const g = add(new THREE.Group()), m = glowMat(new THREE.Color()); for (let k = 0; k < 3; k++) { const e = new THREE.Mesh(hexRing(0.9, 1), m); e.rotation.x = -Math.PI / 2; g.add(e); } g.userData.m = m; return g; });
  const tmp = new V3();
  return {
    update(dt, t, cars, ball, ballM, fx, cam, live) {
      if (!live) { ice.visible = false; walls.forEach(g => { g.visible = false; }); rings.forEach(g => { g.visible = false; }); return; }
      ice.visible = MX.freeze > 0 && ballM.visible;
      if (ice.visible) { ice.position.copy(ballM.position); ice.scale.setScalar(ball.r * Math.min(1, (3 - MX.freeze) * 6 + 0.3)); ice.rotation.y = t * 0.6; }
      walls.forEach((g, k) => { const left = MX.walls[k]; g.visible = left > 0; if (g.visible) { const grow = Math.min(1, (5 - left) * 5 + 0.15), fade = Math.min(1, left * 2); g.scale.y = grow * (0.2 + 0.8 * fade); } });
      rings.forEach((g, k) => {
        const c = cars[k], id = c && c.fxt > 0 ? POWERS[c.fx]?.id : null, on = !!id && c.mesh.visible;
        g.visible = on; if (!on) return;
        g.position.copy(c.mesh.position); g.userData.m.color.set(POWERS[c.fx].color).multiplyScalar(id === 'gelee' ? 0.9 : 0.6);
        g.children.forEach((e, n) => {
          const f = (t * (id === 'aimant' ? 1.4 : 0.7) + n / 3) % 1, r = id === 'aimant' ? lerp(9, 2.6, f) : 2.6 + Math.sin(t * 6 + n * 2) * 0.25;
          e.scale.setScalar(r); e.position.y = id === 'aimant' ? 0.3 : -0.3 + n * 0.45 * (id === 'gelee' ? 1.4 : 1); e.material.opacity = 1; e.rotation.z = t * (n % 2 ? -1 : 1) * 1.5;
        });
      });
      for (const c of cars) {
        if (!c.mesh.visible) continue;
        const p = c.mesh.position;
        if (c.swarm > 0) for (let n = Math.random() < dt * 90 ? 2 : 1; n--;) { const a = Math.random() * 6.28, r = 1.6 + Math.random() * 1.8; fx.emit(p.x + Math.cos(a) * r, p.y + rnd(1.4), p.z + Math.sin(a) * r, -Math.sin(a) * 9, rnd(5), Math.cos(a) * 9, n ? AMBER : DARK, 0.16 + Math.random() * 0.14, 0.34, 0.24, 1, n ? 0 : 1); }
        if (c.fxt > 0 && POWERS[c.fx]?.id === 'gelee' && Math.random() < dt * 40) fx.emit(p.x + rnd(1.6), p.y + rnd(0.8), p.z + rnd(1.6), rnd(2), 3 + Math.random() * 4, rnd(2), GOLD, 0.5, 0.28, 0.06, 1, 0, -2);
      }
      const k = MX.carrier;
      if (k >= 0 && cars[k] && Math.random() < dt * 30) { tmp.copy(ballM.position); fx.emit(tmp.x + rnd(ball.r), tmp.y - ball.r * 0.6, tmp.z + rnd(ball.r), rnd(1), -2 - Math.random() * 4, rnd(1), HONEY, 0.45, 0.42, 0.1, 0.9, 1, 14); }
    }
  };
}
const GOLD = new THREE.Color(2.4, 1.7, 0.35), HONEY = new THREE.Color(1.0, 0.56, 0.05), DARK = new THREE.Color(0.06, 0.045, 0.01);

// ---------- sol d'alvéoles ----------
function tileView(root) {
  const { R, list, n } = TILES, o = new THREE.Object3D(), col = new THREE.Color();
  const waxT = canvasTex(256, 256, g => {
    g.fillStyle = '#c9c4b6'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(70,52,20,.28)'; g.lineWidth = 3; const s = 17;
    for (let i = -1; i < 11; i++) for (let j = -1; j < 10; j++) { hexPath(g, i * s * 1.5, j * s * 1.732 + (i & 1 ? s * 0.866 : 0), s - 1); g.stroke(); }
    const r = g.createRadialGradient(128, 128, 20, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#efe6cf'; g.lineWidth = 7; hexPath(g, 128, 128, 120); g.stroke();
  }, false);
  const prism = new THREE.CylinderGeometry(R * 0.985, R * 0.985, 1.4, 6, 1, false, Math.PI / 6); prism.translate(0, -0.7, 0);
  const side = new THREE.MeshStandardMaterial({ color: lin(0x6b5530), roughness: 0.6, metalness: 0.2 }), top = new THREE.MeshStandardMaterial({ map: waxT, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.35 });
  const tiles = new THREE.InstancedMesh(prism, [side, top, side], n); tiles.receiveShadow = true; tiles.frustumCulled = false; root.add(tiles);
  // fêlures, dessinées une fois et posées sur les alvéoles abîmées
  const crackT = canvasTex(256, 256, g => {
    let s = 41; const rn = () => (s = s * 16807 % 2147483647) / 2147483647;
    g.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      let x = 128, y = 128, a = k / 7 * 6.283 + rn() * 0.5; const path = [[x, y]];
      for (let i = 0; i < 6; i++) { a += (rn() - 0.5) * 1.1; x += Math.cos(a) * 18; y += Math.sin(a) * 18; path.push([x, y]); }
      for (const [w, c] of [[9, 'rgba(40,20,4,.85)'], [3, 'rgba(255,214,120,.95)']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); path.forEach(p => g.lineTo(p[0], p[1])); g.stroke(); }
    }
  }, false);
  const crackG = new THREE.PlaneGeometry(R * 1.7, R * 1.7); crackG.rotateX(-Math.PI / 2);
  const cracks = new THREE.InstancedMesh(crackG, new THREE.MeshBasicMaterial({ map: crackT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); cracks.frustumCulled = false; root.add(cracks);
  // le vide sous le sol, et les parois des trous ouverts
  const pitT = canvasTex(256, 256, g => {
    g.fillStyle = '#05070c'; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(255,170,50,.2)'; g.lineWidth = 2; const s = 26;
    for (let i = -1; i < 8; i++) for (let j = -1; j < 7; j++) { hexPath(g, i * s * 1.5, j * s * 1.732 + (i & 1 ? s * 0.866 : 0), s - 2); g.stroke(); }
  }, true);
  pitT.repeat.set(5, 6);
  const pit = new THREE.Mesh(new THREE.PlaneGeometry(2 * STADE.W + 40, 2 * STADE.L + 40), new THREE.MeshBasicMaterial({ map: pitT, fog: false })); pit.rotation.x = -Math.PI / 2; pit.position.y = -18; root.add(pit);
  const shaftT = canvasTex(4, 128, g => { const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(0.35, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 4, 128); });
  const shaftG = new THREE.CylinderGeometry(R * 0.96, R * 0.72, 12, 6, 1, true, Math.PI / 6); shaftG.translate(0, -6.6, 0);
  const shafts = new THREE.InstancedMesh(shaftG, new THREE.MeshBasicMaterial({ map: shaftT, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false }), n); shafts.frustumCulled = false; root.add(shafts);
  const rimG = hexRing(R * 0.88, R * 0.985); rimG.rotateX(-Math.PI / 2); rimG.translate(0, 0.02, 0);
  const rims = new THREE.InstancedMesh(rimG, glowMat(new THREE.Color(1, 1, 1)), n); rims.frustumCulled = false; root.add(rims);
  // anneau de charge autour du ballon
  const charge = new THREE.Mesh(hexRing(1.22, 1.36), glowMat(new THREE.Color(1, 1, 1))); root.add(charge);
  const WAX = [lin(0xd8707c), lin(0xe3b34a)], CRACKED = [lin(0x9c2f43), lin(0xb87a0c)], FIXED = lin(0x6e747c), OPEN = [lin(TEAMS[0].glow, 1.6), lin(TEAMS[1].glow, 1.6)];
  let seen = -1; const prev = new Uint8Array(n);
  const place = (mesh, k, show, y = 0) => { const t = list[k]; o.position.set(t.x, y, t.z); o.scale.setScalar(show ? 1 : 0.0001); o.updateMatrix(); mesh.setMatrixAt(k, o.matrix); };
  const paint = () => {
    list.forEach((t, k) => {
      const s = TILES.state[k], half = t.half > 0 ? 1 : 0;
      place(tiles, k, s < 2); tiles.setColorAt(k, t.fixed ? FIXED : s ? CRACKED[half] : WAX[half]);
      place(cracks, k, s === 1, 0.03); place(shafts, k, s === 2); place(rims, k, s === 2);
      col.copy(OPEN[half]); shafts.setColorAt(k, col); rims.setColorAt(k, col);
    });
    for (const m of [tiles, cracks, shafts, rims]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  };
  return {
    update(dt, t, cars, ball, ballM, fx, cam) {
      if (seen !== TILES.version) {
        // des éclats de cire là où une alvéole vient de céder
        list.forEach((e, k) => { const s = TILES.state[k]; if (s > prev[k]) { tmpV.set(e.x, 0.6, e.z); fx.burst(tmpV, s === 2 ? 46 : 18, s === 2 ? 24 : 11, s === 2 ? OPEN[e.half > 0 ? 1 : 0] : AMBER, 0.8, 0.7, 0.08, 22); } prev[k] = s; });
        seen = TILES.version; paint();
      }
      const ring = chargeRing(), on = MX.side >= 0 && ballM.visible;
      charge.visible = on;
      if (on) { charge.position.copy(ballM.position); charge.quaternion.copy(cam.quaternion); charge.scale.setScalar(ball.r * (1 + Math.sin(t * (6 + ring * 4)) * 0.04)); charge.material.color.set(ring === 2 ? 0xff2a2a : ring === 1 ? 0xffa31a : 0xffffff).multiplyScalar(0.35 + ring * 0.3); charge.rotation.z += t * (1 + ring); }
      pitT.offset.y = t * 0.004;
    }
  };
}
const tmpV = new V3();

// ---------- ballon chercheur ----------
function seekView(root) {
  const g = new THREE.Group(), m = glowMat(new THREE.Color()), a = new THREE.Mesh(hexRing(1.28, 1.46), m), b = new THREE.Mesh(hexRing(1.75, 1.84), m), head = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.05, 6), m);
  g.add(a, b); root.add(g, head);
  const c = new THREE.Color(), to = new V3(), up = new V3(0, 1, 0);
  return {
    update(dt, t, cars, ball, ballM, fx, cam, live) {
      const on = live && !!MX.seek && !MX.off && ballM.visible; g.visible = head.visible = on; if (!on) return;
      // la couleur est celle de l'équipe qui attaque ; la pointe montre le but visé
      c.copy(lin(TEAMS[MX.seek > 0 ? 0 : 1].glow, 1.3)); m.color.copy(c);
      const fast = clamp((MX.speed - 34) / 62, 0, 1);
      g.position.copy(ballM.position); g.quaternion.copy(cam.quaternion); g.scale.setScalar(ball.r); a.rotation.z = t * (2 + fast * 6); b.rotation.z = -t * (1.5 + fast * 4);
      to.set(0, 4, MX.seek * STADE.L).sub(ballM.position).normalize();
      head.position.copy(ballM.position).addScaledVector(to, ball.r * 2.6); head.quaternion.setFromUnitVectors(up, to); head.scale.setScalar(ball.r / 2.9);
      if (Math.random() < dt * (30 + fast * 80)) fx.emit(ballM.position.x + rnd(1.4), ballM.position.y + rnd(1.4), ballM.position.z + rnd(1.4), -ball.v.x * 0.12, -ball.v.y * 0.12, -ball.v.z * 0.12, c, 0.35 + fast * 0.25, 1.1 + fast, 0.1, 0.9);
    }
  };
}
