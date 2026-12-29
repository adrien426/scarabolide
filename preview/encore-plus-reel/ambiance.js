'use strict';
// L'ambiance autour du terrain : drapeaux dans les tribunes, photographes derrière les cages, caméra sur câbles
// au-dessus de la verrière, confettis et feu d'artifice aux buts, battements de mains du public.

// petits volumes assemblés en une seule géométrie à couleurs par sommet
function mergeColored(parts) {
  const P = [], N = [], C = [];
  for (const [g, x, y, z, hex] of parts) {
    const n = g.toNonIndexed(), c = lin(hex); n.translate(x, y, z); P.push(...n.attributes.position.array); N.push(...n.attributes.normal.array);
    for (let i = 0; i < n.attributes.position.count; i++) C.push(c.r, c.g, c.b); g.dispose(); n.dispose();
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return out;
}

// des drapeaux aux couleurs des deux camps, tenus dans les gradins bas : hampe fixe, étoffe qui ondule
function makeFlags(w, seats) {
  const pos = [], uv = [], part = [], idx = [];
  const quad = (x0, x1, y0, y1, nx, ny, p) => {
    const base = pos.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(lerp(x0, x1, i / nx), lerp(y0, y1, j / ny), 0); uv.push(i / nx, j / ny); part.push(p); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  };
  quad(-0.11, 0.11, 0, 7.6, 1, 1, 0); quad(0.08, 5.4, 4.4, 7.55, 18, 6, 1);
  const low = seats.filter(s => s[1] < 9).slice(0, 56), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => +(k % 3 === 2)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(idx);
  const ip = new Float32Array(low.length * 4), ic = new Float32Array(low.length * 3), ph = new Float32Array(low.length);
  low.forEach((s, k) => { ip.set([s[0], s[1], s[2], s[3]], k * 4); const c = lin(TEAMS[s[4] + (Math.random() - 0.5) * 40 > 0 ? 1 : 0].c, 0.9); ic.set([c.r, c.g, c.b], k * 3); ph[k] = Math.random(); });
  g.setAttribute('ip', new THREE.InstancedBufferAttribute(ip, 4)); g.setAttribute('ic', new THREE.InstancedBufferAttribute(ic, 3)); g.setAttribute('ph', new THREE.InstancedBufferAttribute(ph, 1)); g.instanceCount = low.length;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { t: w.crowdU.t, hype: w.crowdU.hype });
    s.vertexShader = 'attribute vec4 ip;attribute vec3 ic;attribute float ph,part;uniform float t,hype;varying vec3 vC;varying vec3 vQ;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'float ca=cos(ip.w),sa=sin(ip.w);vec3 objectNormal=normalize(vec3(sa,.35,ca));')
      .replace('#include <begin_vertex>', `float u=part*uv.x,lean=sin(t*(1.1+ph)+ph*17.)*(.05+.14*hype);
      float wave=sin(u*5.2-t*(5.5+hype*5.)+ph*31.)*.66*u+sin(u*10.3-t*8.7+ph*11.)*.16*u;
      vec3 transformed=ip.xyz+vec3(ca,0.,-sa)*(position.x+position.y*lean)+vec3(0.,position.y+hype*1.2-u*u*.7*(1.-hype*.6),0.)+vec3(sa,0.,ca)*wave;
      vC=mix(vec3(.45),ic,part);vQ=vec3(uv,part);`);
    // l'emblème : un hexagone clair au milieu de l'étoffe, deux liserés en haut et en bas
    s.fragmentShader = 'varying vec3 vC;varying vec3 vQ;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec2 h=abs((vQ.xy-vec2(.5))*vec2(1.6,1.));float hex=max(h.x*.866+h.y*.5,h.y),mark=step(.5,vQ.z)*max(step(hex,.31)-step(hex,.2),step(.42,abs(vQ.y-.5)));diffuseColor.rgb*=mix(vC,vec3(.86),mark);').replace(/gl_FrontFacing/g, 'true');
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

// les photographes en chasuble, un genou à terre derrière chaque cage, et leurs flashs
function makePhotographers() {
  const tube = (r0, r1, h, rx = 0, rz = 0) => new THREE.CylinderGeometry(r0, r1, h, 9).rotateX(rx).rotateZ(rz), ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 10, 8).scale(sx, sy, sz), H = Math.PI / 2;
  const body = mergeColored([
    [tube(0.15, 0.13, 0.8, H), -0.22, 0.14, -0.3, 0x1b1f26], [tube(0.16, 0.14, 0.66, H), 0.22, 0.56, 0.08, 0x1b1f26], [tube(0.12, 0.1, 0.56), 0.22, 0.28, 0.4, 0x1b1f26], [ball(0.13, 1, 0.8, 1.6), 0.22, 0.08, 0.5, 0x0c0d10], [tube(0.15, 0.17, 0.5), -0.22, 0.4, 0.04, 0x1b1f26],
    [tube(0.29, 0.25, 0.74, 0.16), 0, 0.98, -0.04, 0xd9a21b], [ball(0.32, 1.25, 0.6, 0.85), 0, 1.33, 0.02, 0xd9a21b],
    [tube(0.09, 0.08, 0.5, -0.5), 0.4, 1.14, 0.12, 0x23272e], [tube(0.09, 0.08, 0.5, -0.5), -0.4, 1.14, 0.12, 0x23272e], [tube(0.075, 0.065, 0.42, H - 0.5, 0.45), 0.29, 1.22, 0.33, 0x23272e], [tube(0.075, 0.065, 0.42, H - 0.5, -0.45), -0.29, 1.22, 0.33, 0x23272e],
    [tube(0.09, 0.1, 0.12), 0, 1.5, 0.04, 0xb4795a], [ball(0.2), 0, 1.68, 0.06, 0xb4795a], [ball(0.215, 1, 0.62, 1), 0, 1.8, 0.05, 0x15181d], [new THREE.BoxGeometry(0.22, 0.03, 0.16), 0, 1.8, 0.28, 0x15181d],
    [new THREE.BoxGeometry(0.38, 0.27, 0.2), 0, 1.55, 0.42, 0x0d0f13], [tube(0.1, 0.13, 0.46, H), 0, 1.55, 0.72, 0x1a1c22], [tube(0.135, 0.135, 0.05, H), 0, 1.55, 0.96, 0x9aa3b2]
  ]);
  const spots = [];
  for (const s of [1, -1]) for (let k = 0; k < 8; k++) { const side = k % 2 ? 1 : -1, x = side * (AR.GW + 5 + (k >> 1) * 4.2 + Math.random() * 1.6), z = s * (AR.L + 3.4 + Math.random() * 3.2); spots.push({ x, z, s, yaw: Math.atan2(-x * 0.7, s * (AR.L - 22) - z) }); }
  const mesh = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ vertexColors: true }), spots.length), m4 = new THREE.Matrix4(), q = new Q4(), one = new V3(1.15, 1.15, 1.15);
  spots.forEach((p, k) => mesh.setMatrixAt(k, m4.compose(new V3(p.x, -0.06, p.z), q.setFromAxisAngle(new V3(0, 1, 0), p.yaw), one)));
  mesh.frustumCulled = false;
  const flash = new THREE.SpriteMaterial({ map: canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(235,242,255,.85)'); r.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }), color: new THREE.Color(3, 3.1, 3.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const sprites = spots.map(p => { const o = new THREE.Sprite(flash); o.position.set(p.x + Math.sin(p.yaw) * 1.1, 1.75, p.z + Math.cos(p.yaw) * 1.1); o.scale.setScalar(1.9); o.visible = false; return o; });
  return { mesh, sprites, spots };
}

// la caméra suspendue à quatre câbles, qui suit le ballon au-dessus de la verrière
function makeCableCam() {
  const G = new THREE.Group(), grey = new THREE.MeshStandardMaterial({ color: lin(0xb9c2d0), roughness: 0.35, metalness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: lin(0x454d5c), roughness: 0.28, metalness: 0.55 });
  // un plateau tenu par les quatre câbles, et dessous la boule stabilisée qui porte l'objectif
  const part = (geo, mat, y, z = 0, x = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1, 1.8) }), led = part(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.1, 0.1) }), 0.66, 0.7, 0.7);
  const head = new THREE.Group(); head.name = 'cable-cam'; head.add(part(new THREE.BoxGeometry(1.8, 0.22, 1.8), grey, 0.45), part(new THREE.CylinderGeometry(0.12, 0.12, 0.8, 8), dark, 0), part(new THREE.SphereGeometry(0.64, 18, 14), dark, -0.78),
    part(new THREE.CylinderGeometry(0.3, 0.37, 0.55, 16).rotateX(Math.PI / 2), grey, -0.78, 0.66), part(new THREE.TorusGeometry(0.31, 0.06, 8, 18), grey, -0.78, 0.96), part(new THREE.CircleGeometry(0.25, 16), eyeM, -0.78, 0.95), led); G.add(head);
  const anchors = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => new V3(x * (AR.W + 8), AR.H + 26, z * (AR.L + 8)));
  const lines = new THREE.BufferGeometry(); lines.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24), 3));
  const cables = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: 0x8e98a8, transparent: true, opacity: 0.3 })); cables.frustumCulled = false; G.add(cables);
  head.position.set(0, AR.H + 8, 0);
  return { group: G, head, led, anchors, lines };
}

// confettis : des milliers de papiers aux couleurs du buteur, qui tombent en tournoyant devant la cage
function makeConfetti() {
  const N = 900, g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4); for (let k = 0; k < seed.length; k++) seed[k] = Math.random();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.3, -0.18, 0, 0.3, -0.18, 0, 0.3, 0.18, 0, -0.3, 0.18, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = N;
  const U = { t: { value: 0 }, t0: { value: -99 }, side: { value: 1 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color(1, 0.95, 0.8) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed;uniform float t,t0,side;uniform vec3 c0,c1;varying vec3 vC;
void main(){float a=t-t0-seed.w*.7;if(a<0.||a>7.){gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 o=vec3((seed.x-.5)*${(2 * (AR.GW + 30)).toFixed(1)},${(AR.H * 0.3).toFixed(1)}+seed.y*18.,side*(${AR.L.toFixed(1)}-3.-seed.z*48.));
o.y=max(o.y-a*(4.4+seed.z*3.6),.07+seed.x*.05);o.x+=sin(a*2.7+seed.w*40.)*1.4;o.z+=cos(a*2.1+seed.x*40.)*1.2;
float r=a*(3.+seed.y*7.)+seed.x*6.28,k=o.y<.2?0.:1.,ch=cos(r*k),sh=sin(r*k),tl=cos(r*.7*k);vec3 p=position;p=vec3(p.x*ch,(p.x*sh*.6+p.y*tl)*k,p.y*sin(r*.7)*k+p.y*(1.-k));
p*=1.-smoothstep(6.,7.,a);vC=(seed.y<.55?c0:c1)*(.7+.6*abs(ch));gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.);}`,
    fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; return { mesh, U };
}

// feu d'artifice au-dessus des tribunes, derrière la cage : sept bouquets qui s'ouvrent l'un après l'autre
function makeFireworks() {
  const B = 7, P = 90, dir = new Float32Array(B * P * 3), id = new Float32Array(B * P), v = new V3();
  for (let b = 0; b < B; b++) for (let k = 0; k < P; k++) { const i = b * P + k; do v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01); v.normalize().multiplyScalar(0.55 + Math.random() * 0.5); dir.set([v.x, v.y, v.z], i * 3); id[i] = b; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(dir, 3)); g.setAttribute('burst', new THREE.BufferAttribute(id, 1));
  const U = { t: { value: 0 }, h: { value: 800 }, C: { value: Array.from({ length: B }, () => new V3()) }, T: { value: new Array(B).fill(-99) }, col: { value: Array.from({ length: B }, () => new THREE.Color()) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float burst;uniform float t,h;uniform vec3 C[${B}];uniform float T[${B}];uniform vec3 col[${B}];varying vec4 vC;
void main(){int i=int(burst+.5);float a=t-T[i];if(a<0.||a>2.4){gl_PointSize=0.;gl_Position=vec4(2.,2.,2.,1.);return;}
vec3 p=C[i]+position*(1.-exp(-a*2.4))*17.;p.y-=a*a*2.6;vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
float fade=1.-a/2.4,twinkle=step(1.3,a)*step(.5,fract(position.x*91.+t*9.));gl_PointSize=clamp(1.7*projectionMatrix[1][1]*h*.5/-mv.z,1.,24.);vC=vec4(col[i]*(1.6+2.4*exp(-a*6.)),fade*(1.-twinkle*.7));}`,
    fragmentShader: 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vC.rgb*vC.a*(1.-d*1.8),1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' });
  const points = new THREE.Points(g, m); points.frustumCulled = false; points.visible = false; return { points, U, B };
}

function makeShow(w, stage, seats, goals) {
  const root = new THREE.Group(); stage.add(root);
  root.add(makeFlags(w, seats));
  const press = goals ? makePhotographers() : null; if (press) root.add(press.mesh, ...press.sprites);
  const cable = makeCableCam(); root.add(cable.group);
  const paper = makeConfetti(), sky = makeFireworks(); root.add(paper.mesh, sky.points);
  const lit = press ? press.sprites.map(() => 0) : [], aim = new V3();
  let party = -99, partySide = 1, clap = 0, now = 0;
  return {
    // un but dans la cage du côté « side » : confettis et bouquets aux couleurs de l'équipe qui marque
    goal(side, team, t, calm) {
      if (calm) return;
      party = t; partySide = side; const c = lin(TEAMS[team].c);
      paper.U.t0.value = t; paper.U.side.value = side; paper.U.c0.value.copy(c);
      if (w.mood && w.mood.flood < 0.9) return; // en plein jour, le feu d'artifice ne se verrait pas
      for (let i = 0; i < sky.B; i++) {
        sky.U.T.value[i] = t + 0.2 + i * 0.33 + Math.random() * 0.15;
        sky.U.C.value[i].set((Math.random() - 0.5) * 150, 62 + Math.random() * 34, side * (AR.L + 46 + Math.random() * 40));
        sky.U.col.value[i].copy(i % 3 === 2 ? lin(0xffd98a) : c).multiplyScalar(i % 3 === 1 ? 1.5 : 1);
      }
    },
    view(h) { sky.U.h.value = h; },
    // ball : position du ballon ; live : le match se joue (le public peut taper dans ses mains)
    update(t, dt, ball, calm, live, hype) {
      now = t;
      paper.U.t.value = sky.U.t.value = t;
      paper.mesh.visible = t - party < 8.5 && t >= party; sky.points.visible = t - party < 6 && t >= party;
      // la caméra sur câbles suit le ballon avec un temps de retard
      aim.set(clamp(ball.x * 0.7, -AR.W + 18, AR.W - 18), AR.H + 8 + Math.sin(t * 0.4) * 1.2, clamp(ball.z * 0.75, -AR.L + 22, AR.L - 22));
      cable.head.position.lerp(aim, 1 - Math.exp(-1.3 * dt)); cable.head.rotation.y = Math.atan2(ball.x - cable.head.position.x, ball.z - cable.head.position.z); cable.led.visible = t % 1.2 < 0.6;
      const P = cable.lines.attributes.position.array, H = cable.head.position;
      cable.anchors.forEach((a, k) => { P.set([H.x, H.y + 0.45, H.z, a.x, a.y, a.z], k * 6); }); cable.lines.attributes.position.needsUpdate = true;
      // flashs : de temps en temps quand le ballon approche d'une cage, en rafale après un but
      if (press) press.spots.forEach((p, k) => {
        if (lit[k] > t) return;
        const near = !calm && ball.z * p.s > AR.L - 60 ? 0.5 : 0.02, burst = !calm && p.s === partySide && t >= party && t - party < 2.8 ? 5 : 0;
        const on = !calm && Math.random() < (burst || near) * dt;
        press.sprites[k].visible = on; lit[k] = on ? t + 0.07 : 0;
      });
      // le public frappe dans ses mains quand le jeu se calme
      if (live && !calm && t > clap && hype < 0.45) { if (clap) SND.chant((Math.random() - 0.5) * 1.4); clap = t + 24 + Math.random() * 22; }
    }
  };
}
