import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import Lenis from 'lenis';

const WHATSAPP = '919999999999'; // <- the café's WhatsApp number (country code, no +)
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sm = (u) => u * u * (3 - 2 * u);
const $ = (s) => document.querySelector(s);

/* Chapters 0-3 are the procedural cup story. Chapters 4+ show a real 3D model each. */
const CH = [
  { bg: '#120b08', word: 'KAAPI', side: 'L', h: 'Filter coffee, poured slow.', p: 'A coffee room built around the davara. Decoction dripped for forty minutes, milk boiled twice, nothing rushed.', s: 'Scroll to pour' },
  { bg: '#1c0e08', word: 'ROAST', side: 'R', h: 'Roasted on Tuesdays.', p: 'Peaberry from Coorg, roasted dark with a little chicory. Beans reach the grinder within the week, never a jar.' },
  { bg: '#2b1409', word: 'POUR', side: 'L', ml: 1, p: 'One pour from a height. The stream cools the coffee and wakes the foam.' },
  { bg: '#0d0807', word: 'SWIRL', side: 'R', h: 'Now, swirl it.', p: 'Tap anywhere and watch the surface ripple. Move your mouse to turn the cup.' },
  { file: 'maker', size: 3.4, bg: '#0d1317', word: 'BREW', side: 'L', h: 'Slow drip, every morning.', p: 'Forty minutes of patience. The decoction is made before the doors open.', s: 'Filter kaapi, ₹90' },
  { file: 'takeaway', size: 3.5, bg: '#2a1208', word: 'CARRY', side: 'R', h: 'Take the room with you.', p: 'Double-walled, sleeved and sealed. Still hot when you reach the office.', s: 'Any cup, +₹10 for the sleeve' },
  { file: 'tea', size: 3.9, bg: '#0c1a12', word: 'STEEP', side: 'L', steam: .8, tilt: .6, h: 'Mint tea, for the afternoon.', p: 'Fresh leaves from the terrace, steeped three minutes, poured at the table.', s: 'Mint tea, ₹110' },
  { file: 'reserve', size: 3.5, bg: '#0a0807', word: 'RESERVE', side: 'R', steam: .6, tilt: .38, h: 'The reserve.', p: 'Single estate coffee in black porcelain. Friday evenings, by reservation.', s: 'Book a table below' }
];
const ACC = ['#d9a566', '#e3b06a', '#f0a24a', '#e08a68', '#7fb0c9', '#e5804e', '#7fc28f', '#d4af37'];
CH[2].chips = [['92', '°C decoction'], ['40', 'min drip']];
CH[4].chips = [['40', 'min drip'], ['92', '°C brew'], ['10', 'cups']]; CH[4].steamY = .22; CH[4].steam = .7;
CH[5].chips = [['12', 'oz'], ['2', 'walls']]; CH[6].chips = [['3', 'min steep']]; CH[7].chips = [['Fri', 'by booking']];
const N = CH.length, STORY = 3; // last procedural chapter index

/* ---------- renderer / scene ---------- */
const canvas = $('#gl'), mobile = matchMedia('(max-width:760px)').matches;
let R; try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { document.body.classList.add('nogl'); $('#loader').classList.add('off'); throw e; }
let dpr = Math.min(devicePixelRatio, mobile ? 1.5 : 2), fpsAcc = 0, fpsN = 0;
R.setPixelRatio(dpr);
R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(R);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; // for the model chapters
const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
const key = new THREE.DirectionalLight(0xffd7a0, 2.6); key.position.set(3, 5, 5); scene.add(key);
const rim = new THREE.DirectionalLight(0x9cc4ff, 1.8); rim.position.set(-5, 2, -4); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xffe6c8, 0x1a0e08, 0.5));

/* warm studio reflection used only by the glass cup */
const envA = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#fff0dc'); g.addColorStop(.5, '#3a2418'); g.addColorStop(1, '#0c0705'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  x.fillStyle = '#fff'; x.fillRect(80, 40, 60, 90); x.fillRect(330, 60, 100, 40);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return pm.fromEquirectangular(t).texture;
})();
const radial = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
const steamTex = radial([[0, 'rgba(255,240,220,.9)'], [1, 'rgba(255,240,220,0)']]);
const blobTex = radial([[0, 'rgba(0,0,0,.65)'], [1, 'rgba(0,0,0,0)']]);
const makeSteam = (n) => { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, opacity: 0, depthWrite: false })); s.userData = { o: i / n }; g.add(s); } return g; };

/* ---------- the cup story (chapters 0-3) ---------- */
const SG = new THREE.Group(); scene.add(SG);
const G = new THREE.Group(); SG.add(G);
let LAND = null, FL = -.95, FH = 1.9, RT = .96, RB = .8, artM = null, artDisc = null, artFade = false; // liquid geometry, fitted to the real cup once it loads
const lg = new THREE.CylinderGeometry(.96, .8, 1.9, 64); lg.translate(0, .95, 0);
const liq = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0x4a2210, roughness: .25, metalness: .1, envMap: envA })); liq.position.y = -.95; G.add(liq);
const U = { t: { value: 0 }, rt: { value: 9 } };
const cre = new THREE.Mesh(new THREE.CircleGeometry(.96, 64), new THREE.ShaderMaterial({ uniforms: U, transparent: true,
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform float t,rt;varying vec2 v;void main(){vec2 p=(v-.5)*2.;float r=length(p),a=atan(p.y,p.x);
float sw=sin(a*3.+r*9.-t*.5+sin(a*2.+t*.3)*1.3),d=r-rt,ring=sin(d*40.)*exp(-d*d*60.)*smoothstep(1.5,.2,rt);
vec3 c=mix(vec3(.16,.07,.03),vec3(.78,.5,.26),smoothstep(-1.,1.,sw)*.7+ring*.35+(1.-r)*.2);
c=mix(c,vec3(.95,.88,.78),smoothstep(.62,.85,sw)*smoothstep(1.,.3,r)*.55);c*=1.-smoothstep(.8,1.,r)*.4;gl_FragColor=vec4(c,1.);}` }));
cre.rotation.x = -Math.PI / 2; G.add(cre);
/* brass pitcher + real pour */
const brass = new THREE.MeshStandardMaterial({ color: 0xc9923f, metalness: 1, roughness: .28, envMap: envA });
const KP = new THREE.Group(); SG.add(KP); // pivot sits on the spout tip
const kb = new THREE.Group(); kb.position.set(-1.24, -1.37, 0); KP.add(kb);
kb.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.55, 0], [.6, .1], [.64, .6], [.58, 1.1], [.46, 1.3], [.38, 1.38], [0, 1.4]].map(([x, y]) => new THREE.Vector2(x, y)), 48), brass));
const sp = new THREE.Mesh(new THREE.CylinderGeometry(.07, .22, .9, 24), brass); sp.position.set(.87, 1.11, 0); sp.rotation.z = -.96; kb.add(sp);
const hd = new THREE.Mesh(new THREE.TorusGeometry(.38, .06, 12, 28, Math.PI), brass); hd.position.set(-.62, .75, 0); hd.rotation.z = Math.PI / 2; kb.add(hd);
const knob = new THREE.Mesh(new THREE.SphereGeometry(.08, 16, 12), brass); knob.position.set(0, 1.46, 0); kb.add(knob);
KP.visible = false;
const kSteam = makeSteam(mobile ? 3 : 5); SG.add(kSteam);
const SS = 16, SR = 6, sPos = new Float32Array((SS + 1) * SR * 3), sIdx = [];
for (let i = 0; i < SS; i++) for (let j = 0; j < SR; j++) { const a = i * SR + j, b = i * SR + (j + 1) % SR, c2 = (i + 1) * SR + j, d2 = (i + 1) * SR + (j + 1) % SR; sIdx.push(a, c2, b, b, c2, d2); }
const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setIndex(sIdx);
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const stream = new THREE.Mesh(sGeo, new THREE.MeshPhysicalMaterial({ color: 0x4a2210, roughness: .08, clearcoat: 1, envMap: envA, emissive: 0x1a0a04 })); stream.frustumCulled = false; SG.add(stream);
const SPN = 70, spPos = new Float32Array(SPN * 3), spV = [], spL = new Float32Array(SPN);
for (let i = 0; i < SPN; i++) { spPos[i * 3 + 1] = -99; spV.push(new THREE.Vector3()); }
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
const splash = new THREE.Points(spGeo, new THREE.PointsMaterial({ map: steamTex, size: .12, transparent: true, opacity: .85, depthWrite: false, color: 0xc08a55 })); splash.frustumCulled = false; SG.add(splash);
let spNext = 0, rippleT = 0;
const bokeh = new THREE.Group(); scene.add(bokeh);
for (let i = 0; i < (mobile ? 6 : 10); i++) { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: 0xffa13a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); b.position.set((Math.random() - .5) * 15, (Math.random() - .5) * 7 + 1, -3 - Math.random() * 3); b.scale.setScalar(1 + Math.random() * 2.4); b.userData = { s: Math.random() * 6 }; bokeh.add(b); }
function beanTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#3d2214'; x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${90 + Math.random() * 40},${50 + Math.random() * 25},25,${Math.random() * .22})`; x.fillRect(Math.random() * 256, Math.random() * 128, 3, 2); }
  [64, 192].forEach((u) => { x.strokeStyle = '#150a05'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); for (let y = 6; y <= 122; y += 4) { const px = u + Math.sin(y / 128 * Math.PI * 2) * 6; y === 6 ? x.moveTo(px, y) : x.lineTo(px, y); } x.stroke(); x.strokeStyle = 'rgba(210,150,90,.18)'; x.lineWidth = 1.5; x.stroke(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const BN = mobile ? 60 : 95, beans = new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 14, 10), new THREE.MeshStandardMaterial({ map: beanTex(), roughness: .42, metalness: .1, envMap: envA }), BN);
const bd = [], MX = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), PV = new THREE.Vector3(), SC = new THREE.Vector3();
for (let i = 0; i < BN; i++) { const a = Math.random() * 6.28, r = 2.6 + Math.random() * 4; bd.push({ x: Math.cos(a) * r, y: Math.random() * 10 - 4, z: Math.sin(a) * r * .45 - 1.6, v: .25 + Math.random() * .6, rx: Math.random() * 6, ry: Math.random() * 6, s: .7 + Math.random() * .8 }); }
SG.add(beans);
const cupSteam = makeSteam(mobile ? 6 : 9); G.add(cupSteam);
const LB = mobile ? 6 : 12, landBeans = new THREE.InstancedMesh(beans.geometry, beans.material, LB), ld = [];
for (let i = 0; i < LB; i++) ld.push({ ph: 0, wait: 1 + Math.random() * 3, x: 0, y: 9, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, wx: 0, wy: 0, s: 1, b: 0, rest: 0, fade: 1 });
G.add(landBeans);
const mRing = new THREE.Mesh(new THREE.TorusGeometry(1, .008, 8, 64), new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: .55, envMap: envA })); mRing.rotation.x = Math.PI / 2; mRing.visible = false; G.add(mRing);
const rcBlob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); rcBlob.rotation.x = -Math.PI / 2; rcBlob.position.y = -1.3; rcBlob.scale.setScalar(5.2); SG.add(rcBlob);
const CAMK = [[0, 0, 1.3, 9, .1], [.15, 2.4, 1.5, 7.6, .5], [.45, -1.0, 1.7, 9.4, 1.4], [.7, .4, 1.8, 9.4, 1.4], [1, 0, 6.4, 1.4, 0]];

/* ---------- model chapters (4+) ---------- */
const mgr = new THREE.LoadingManager();
mgr.onProgress = (_, a, b) => { const p = Math.round(a / b * 100); $('#pct').textContent = p; $('#loader').style.setProperty('--p', p + '%'); };
mgr.onLoad = () => setTimeout(() => $('#loader').classList.add('off'), 350);
const loader = new GLTFLoader(mgr); loader.setMeshoptDecoder(MeshoptDecoder);
const M = CH.map(() => null);
loader.load((window.__MODELS && window.__MODELS.cup) || './models/cup.glb', (g) => {
  const obj = g.scene; let cup, art;
  obj.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material) o.material.envMapIntensity = 1.1; if (o.name.startsWith('Cylinder003')) cup = o; if (o.name.startsWith('Cylinder005')) art = o; } });
  const b0 = new THREE.Box3().setFromObject(obj), s0 = b0.getSize(new THREE.Vector3()), c0 = b0.getCenter(new THREE.Vector3()), kk = 4.2 / Math.max(s0.x, s0.z);
  const pivot = new THREE.Group(); pivot.add(obj); obj.position.set(-c0.x, -b0.min.y, -c0.z); pivot.scale.setScalar(kk); pivot.position.y = -1.19; pivot.updateMatrixWorld(true);
  /* measure the real cup's inside so the coffee fits exactly */
  const cb = new THREE.Box3().setFromObject(cup), ab = new THREE.Box3().setFromObject(art), cx = (cb.min.x + cb.max.x) / 2, cz = (cb.min.z + cb.max.z) / 2, rc = new THREE.Raycaster(), side = cup.material.side; cup.material.side = THREE.DoubleSide;
  rc.set(new THREE.Vector3(cx, cb.max.y + 1, cz), new THREE.Vector3(0, -1, 0)); const down = rc.intersectObject(cup, false)[0], floorY = down ? down.point.y : cb.min.y + (cb.max.y - cb.min.y) * .3, topY = (ab.min.y + ab.max.y) / 2;
  const wall = (y) => { const h = []; [[0, 0, 1], [0, 0, -1], [-1, 0, 0]].forEach((d) => { rc.set(new THREE.Vector3(cx, y, cz), new THREE.Vector3(...d)); const r = rc.intersectObject(cup, false)[0]; if (r) h.push(r.distance); }); return h.length ? Math.min(...h) : null; };
  const rTop = wall(topY - .02) ?? (ab.max.x - ab.min.x) / 2, rBot = wall(floorY + (topY - floorY) * .08) ?? rTop * .55; cup.material.side = side;
  FL = floorY + .01; FH = (topY - FL) / .94; RT = rTop; RB = Math.min(rBot, rTop * .9);
  liq.geometry.dispose(); liq.geometry = new THREE.CylinderGeometry(RT * .985, RB * .985, FH, 64); liq.geometry.translate(0, FH / 2, 0); liq.position.y = FL;
  cre.geometry.dispose(); cre.geometry = new THREE.CircleGeometry(RT * .985, 64);
  let sauc = null; obj.traverse((o) => { if (o.isMesh && o.name.startsWith('Cylinder001')) sauc = o; });
  if (sauc) { const sb = new THREE.Box3().setFromObject(sauc), cR = Math.min(cb.max.x - cb.min.x, cb.max.z - cb.min.z) / 2, sR = Math.min(sb.max.x - sb.min.x, sb.max.z - sb.min.z) / 2, mid = (cR + sR) / 2, sm0 = sauc.material.side; sauc.material.side = THREE.DoubleSide;
    rc.set(new THREE.Vector3(cx + mid, sb.max.y + 2, cz), new THREE.Vector3(0, -1, 0)); const sh = rc.intersectObject(sauc, false)[0]; sauc.material.side = sm0;
    if (sh) LAND = { y: sh.point.y, r0: cR + .2, r1: sR - .25 }; }
  artDisc = art; artM = art.material; G.add(pivot);
});
CH.forEach((c, i) => { if (!c.file) return; loader.load((window.__MODELS && window.__MODELS[c.file]) || `./models/${c.file}.glb`, (g) => {
  const obj = g.scene, box = new THREE.Box3().setFromObject(obj), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()), k = c.size / Math.max(sz.x, sz.y, sz.z);
  obj.position.sub(ctr); obj.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material) o.material.envMapIntensity = 1; } });
  const pivot = new THREE.Group(); pivot.add(obj); pivot.scale.setScalar(k);
  const root = new THREE.Group(); root.add(pivot); scene.add(root); const h = sz.y * k;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = -h / 2 - .35; blob.scale.setScalar(c.size * 1.3); root.add(blob);
  const steam = c.steam ? makeSteam(mobile ? 5 : 8) : null; if (steam) root.add(steam);
  let drops = null; if (c.file === 'maker') { drops = new THREE.Group(); for (let n = 0; n < 3; n++) drops.add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshStandardMaterial({ color: 0x2a120a, roughness: .1, metalness: .2, envMap: envA }))); root.add(drops); }
  M[i] = { root, pivot, steam, drops, h, tilt: c.tilt ?? .1 };
}); });

/* ---------- UI ---------- */
const ui = $('#ui'), words = $('#words');
CH.forEach((c, i) => {
  const d = document.createElement('div'); d.className = `p ${c.side}`;
  const split = (t) => t.split(' ').map((w, n) => `<span class="wd"><span style="transition-delay:${n * 70}ms">${w}</span></span>`).join(' ');
  const head = c.ml ? '<div id="ml"><span id="mln">0</span><small>ml</small></div>' : (i === 0 ? `<h1>${split(c.h)}</h1>` : `<h2>${split(c.h)}</h2>`);
  const chips = c.chips ? `<div class="chips">${c.chips.map(([n, l]) => `<span><b${c.ml && l.startsWith('°') ? ' id="tmp"' : ''}>${n}</b>${l}</span>`).join('')}</div>` : '';
  d.innerHTML = `${head}<p>${c.p}</p>${chips}${c.s ? `<small>${c.s}</small>` : ''}`; ui.appendChild(d); c.el = d;
  const w = document.createElement('div'); w.className = 'w'; w.innerHTML = `<span>${c.word}</span>`; words.appendChild(w); c.wEl = w;
});
let VH = innerHeight, lastW = innerWidth; // phones: chapter length fixed in px so the collapsing address bar can't shift the scene
const setStory = () => { $('#story').style.height = mobile ? `${N * VH}px` : `${N * 100}vh`; }; setStory();
const mln = $('#mln'), tmp = $('#tmp');

/* ---------- input ---------- */
const lenis = new Lenis({ lerp: RM ? 1 : .1, wheelMultiplier: .9 });
let pourLvl = 0, intro = 0, cur = 0, target = 0, mx = 0, my = 0, spin = 0, spinV = 0, drag = false, lx = 0, pulse = 0, rtS = -1, t = 0;
const cA = new THREE.Color(), cB = new THREE.Color(), cC = new THREE.Color();
lenis.on('scroll', () => { target = clamp(scrollY / (mobile ? VH : innerHeight), 0, N - 1); });
addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; if (drag) { spinV = (e.clientX - lx) * .01; spin += spinV; lx = e.clientX; } });
addEventListener('pointerdown', (e) => { if (e.target.closest('a,button,input,select,form,nav,#menu')) return; drag = e.pointerType !== 'touch'; lx = e.clientX; pulse = 1; if (cur < STORY + .5) rtS = 0; });
addEventListener('pointerup', () => { drag = false; }); addEventListener('pointercancel', () => { drag = false; });
function resize() { if (mobile) { if (Math.abs(innerWidth - lastW) > 40) { VH = innerHeight; lastW = innerWidth; } else VH = Math.max(VH, innerHeight); setStory(); } R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

/* ---------- loop ---------- */
let last = performance.now(), lastAct = -1; const LU = $('#lineup'), RS = $('#reserve'), NAV = [...document.querySelectorAll('#nav .lk')];
function frame(now) {
  requestAnimationFrame(frame); lenis.raf(now);
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  if (scrollY > innerHeight * (N + .2)) return;
  const kd = 1 - Math.exp(-dt * 6.5); cur += (target - cur) * (RM ? 1 : kd); spinV *= Math.pow(.94, dt * 60); if (!drag) spin += spinV; pulse *= .92;
  const asp = innerWidth / innerHeight, narrow = asp < .8, zf = asp < 1 ? 1 + (1 - asp) * .9 : 1, idx = Math.round(cur);
  const sp = RM ? 0 : 1, away = sm(clamp(cur - STORY, 0, 1));
  intro = Math.min(1, intro + dt * .45); const ie = RM ? 1 : 1 - Math.pow(1 - intro, 3);
  fpsAcc += dt; fpsN++; if (fpsAcc > 2) { const ms = fpsAcc / fpsN * 1000; if (ms > 26 && dpr > .9) { dpr = Math.max(.9, dpr - .25); R.setPixelRatio(dpr); resize(); } fpsAcc = 0; fpsN = 0; }

  /* cup story */
  const OFF = [1.4, -1.4, 1.4, -1.4], oi = Math.floor(clamp(cur, 0, STORY - .001)), ox = OFF[oi] + (OFF[oi + 1] - OFF[oi]) * sm(clamp(cur - oi, 0, 1));
  SG.visible = cur < STORY + 1.3; SG.position.x = (narrow ? 0 : ox * (1 - away)) - away * 16;
  if (SG.visible) {
    const p = clamp(cur / STORY, 0, 1), f = sm(clamp((p - .2) / .5, 0, 1)) * .94, top = FL + FH * f, k = (RB + (RT - RB) * f) / RT, gA = sm(clamp((cur - .12) / .55));
    liq.scale.set(k, Math.max(f, .001), k); liq.visible = f > .002; cre.visible = f > .05; cre.position.y = top + .002; cre.scale.set(k, k, 1);
    const enter = sm(clamp((cur - .25) / .45)) * (1 - sm(clamp((cur - 2.2) / .4))), tiltAmt = sm(clamp((cur - .5) / .35)) * (1 - sm(clamp((cur - 2.05) / .3)));
    key.intensity = 2.6 * (1 + .025 * Math.sin(t * 1.7) + .015 * Math.sin(t * 4.3));
    if (KP.visible = enter > .01) { knob.getWorldPosition(_p); SG.worldToLocal(_p); kSteam.children.forEach((q) => { const o = q.userData; o.o = (o.o + dt * .22 * sp) % 1; q.position.set(_p.x + Math.sin(o.o * 6 + t) * .12, _p.y + .1 + o.o * 1.3, _p.z); q.scale.setScalar(.3 + o.o * .7); q.material.opacity = Math.sin(o.o * 3.14) * .2 * enter; }); }
    KP.visible = enter > .01; KP.position.set(-1.5, 1.9 + (1 - enter) * 3.6, 0); KP.rotation.z = -(.1 + 1.0 * tiltAmt) + Math.sin(now * .003) * .01 * tiltAmt;
    const flow = f < .93 ? sm(clamp((tiltAmt - .45) / .4, 0, 1)) : 0; pourLvl = flow; stream.visible = flow > .01;
    if (stream.visible) {
      const tip = KP.position, tg = new THREE.Vector3(0, top - .03, 0), crv = new THREE.QuadraticBezierCurve3(tip.clone().add(new THREE.Vector3(.05, -.04, 0)), new THREE.Vector3(tip.x + .75, tip.y - .1, 0), tg);
      const rad = .05 * flow * (1 + .12 * Math.sin(now * .04));
      for (let i = 0; i <= SS; i++) { const u = i / SS; crv.getPoint(u, _p); crv.getTangent(u, _t); _n.crossVectors(_t, Z).normalize(); const rr = rad * (1 - u * .25);
        for (let j = 0; j < SR; j++) { const th = j / SR * 6.2832, cs = Math.cos(th) * rr, sn = Math.sin(th) * rr, o = (i * SR + j) * 3; sPos[o] = _p.x + _n.x * cs; sPos[o + 1] = _p.y + _n.y * cs; sPos[o + 2] = _p.z + sn; } }
      sGeo.attributes.position.needsUpdate = true; sGeo.computeVertexNormals();
      for (let n = 0; n < (flow > .3 ? 2 : 0); n++) { const q = spNext++ % SPN; spPos[q * 3] = (Math.random() - .5) * .15; spPos[q * 3 + 1] = top; spPos[q * 3 + 2] = (Math.random() - .5) * .15; spV[q].set((Math.random() - .5) * 1.2, 1.2 + Math.random() * 1.8, (Math.random() - .5) * 1.2); spL[q] = 1; }
      rippleT += dt; if (flow > .3 && rippleT > .9) { rippleT = 0; rtS = 0; }
    }
    for (let q = 0; q < SPN; q++) { if (spL[q] > 0) { spV[q].y -= 9 * dt; spPos[q * 3] += spV[q].x * dt; spPos[q * 3 + 1] += spV[q].y * dt; spPos[q * 3 + 2] += spV[q].z * dt; if (spPos[q * 3 + 1] < top - .05) { spL[q] = 0; spPos[q * 3 + 1] = -99; } } }
    spGeo.attributes.position.needsUpdate = true;
    U.t.value = now / 1000; if (rtS >= 0) { rtS += dt * .9; U.rt.value = rtS * 1.6; if (rtS > 1) { rtS = -1; U.rt.value = 9; } }
    if (mln) mln.textContent = Math.round(f / .94 * 180); if (tmp) tmp.textContent = Math.round(f / .94 * 92);
    const k3 = 1 - Math.exp(-dt * 3.2); G.rotation.y += ((mx * .7 + p * 1.4 + spin) - G.rotation.y) * k3; G.rotation.x += ((my * .18 + .3 * (1 - gA)) - G.rotation.x) * k3; G.scale.setScalar(1 + pulse * .03);
    if (artM) { const fn = gA > .002; if (fn !== artFade) { artFade = fn; artM.transparent = fn; artM.needsUpdate = true; } artM.opacity = 1 - gA; artDisc.visible = gA < .999; }
    for (let j = 0; j < BN; j++) { const d = bd[j]; d.vv = Math.min(d.v * 2.4, (d.vv ?? d.v * .5) + 2.2 * dt); d.y -= d.vv * dt * sp; if (d.y < -4) { d.y = 6; d.vv = d.v * .5; } d.rx += dt * .6 * sp; d.ry += dt * .4 * sp; PV.set(d.x + Math.sin(t * .6 + d.rx) * .1 * sp, d.y, d.z); Q.setFromEuler(EU.set(d.rx, d.ry, 0)); MX.compose(PV, Q, SC.set(1, .62, .72).multiplyScalar(d.s)); beans.setMatrixAt(j, MX); }
    beans.instanceMatrix.needsUpdate = true;
    if (LAND) {
      const act = cur > .55 && cur < 3.4;
      for (let j = 0; j < LB; j++) {
        const d = ld[j];
        if (d.ph === 0) { if (act && t > d.wait) { const r = LAND.r0 + Math.random() * Math.max(.2, LAND.r1 - LAND.r0), a = Math.random() * 6.283; d.x = Math.cos(a) * r; d.z = Math.sin(a) * r; d.y = LAND.y + 3.2 + Math.random() * 1.6; d.vx = (Math.random() - .5) * .3; d.vz = (Math.random() - .5) * .3; d.vy = 0; d.rx = Math.random() * 6; d.ry = Math.random() * 6; d.wx = (Math.random() - .5) * 9; d.wy = (Math.random() - .5) * 9; d.s = .75 + Math.random() * .35; d.b = 0; d.fade = 1; d.ph = 1; } }
        else if (d.ph === 1) {
          d.vy -= 12 * dt; d.y += d.vy * dt; d.x += d.vx * dt; d.z += d.vz * dt; d.rx += d.wx * dt; d.ry += d.wy * dt;
          const fl = LAND.y + .09 * d.s;
          if (d.y <= fl) { d.y = fl; if (Math.abs(d.vy) > 1.6 && d.b < 2) { d.vy = -d.vy * .36; d.b++; d.vx *= .5; d.vz *= .5; d.wx *= .55; d.wy *= .55; } else { d.ph = 2; d.vy = 0; d.rest = 3 + Math.random() * 3; } }
        } else if (d.ph === 2) { d.rx *= Math.pow(.02, dt); d.rest -= dt; if (d.rest < 0 || !act) { d.ph = 3; d.fade = 1; } }
        else { d.fade -= dt * 1.6; if (d.fade <= 0) { d.ph = 0; d.wait = t + .5 + Math.random() * 2.5; } }
        const sc = d.ph === 0 ? 0 : d.s * (d.ph === 3 ? Math.max(d.fade, 0) : 1);
        PV.set(d.x, d.y, d.z); Q.setFromEuler(EU.set(d.ph === 2 ? 0 : d.rx, d.ry, 0)); MX.compose(PV, Q, SC.set(1, .62, .72).multiplyScalar(sc)); landBeans.setMatrixAt(j, MX);
      }
      landBeans.instanceMatrix.needsUpdate = true;
    }
    mRing.visible = cre.visible; if (mRing.visible) { mRing.position.y = top + .003; mRing.scale.setScalar(RT * .985 * k); }
    cupSteam.children.forEach((m) => { const o = m.userData; o.o = (o.o + dt * (.18 + pulse * .3) * sp) % 1; m.position.set(Math.sin(o.o * 6 + t * .4 * (1 + o.o)) * .35, FL + FH * Math.max(f, 1 - gA) + .2 + o.o * 2.4, Math.cos(o.o * 5) * .3); m.scale.setScalar(.5 + o.o * 1.3); m.material.opacity = Math.sin(o.o * 3.14) * .22 * Math.max(clamp((f - .6) * 3, 0, 1), (1 - gA) * 1.1); });
    SG.scale.setScalar(narrow ? .76 : 1); SG.position.y = narrow ? 1.45 : 0;
  }

  /* camera: orbit path through the story, then settle into the model view */
  const pc = clamp(cur / STORY, 0, 1); let i0 = 0; while (i0 < CAMK.length - 2 && pc > CAMK[i0 + 1][0]) i0++;
  const a = CAMK[i0], b = CAMK[i0 + 1], u = sm(clamp((pc - a[0]) / (b[0] - a[0]), 0, 1));
  const px = (a[1] + (b[1] - a[1]) * u) * zf, py = (a[2] + (b[2] - a[2]) * u) * zf, pz = (a[3] + (b[3] - a[3]) * u) * zf, ly = a[4] + (b[4] - a[4]) * u;
  cam.position.set(px + (0 - px) * away + mx * .6 * away + (1 - ie) * 1.5, py + (.4 * zf - py) * away - my * .4 * away, pz + (9 * zf - pz) * away + (1 - ie) * 4); cam.lookAt(0, ly * (1 - away), 0);

  /* model chapters */
  const spread = narrow ? 0 : clamp(asp * .95, 1.2, 2.2);
  M.forEach((m, k) => {
    if (!m) return; const d = k - cur, ad = Math.abs(d); m.root.visible = ad < 1.4; if (!m.root.visible) return;
    const side = CH[k].side === 'L' ? 1 : -1;
    m.root.position.set(side * spread + d * 11, (narrow ? 1.2 : 0) + Math.sin(t * .8 + k) * .07, -ad * 4);
    const front = CH[k].file === 'maker';
    m.pivot.rotation.set(m.tilt + my * .2, d * 1.6 + (front ? Math.sin(t * .35) * .5 : t * .28 * sp) + mx * .5 + (k === idx ? spin : 0), 0);
    if (m.drops) { m.drops.rotation.copy(m.pivot.rotation); m.drops.children.forEach((q, n) => { const u = (t * 1.1 + n / 3) % 1; q.position.set(0, .42 - u * u * .25, .1); q.scale.set(.03, .045, .03).multiplyScalar(1 - u * .4); }); }
    m.root.scale.setScalar((narrow ? .74 : 1) * (1 - Math.min(ad, 1) * .3) * (1 + (k === idx ? pulse * .05 : 0)));
    if (m.steam) m.steam.children.forEach((s) => { const o = s.userData; o.o = (o.o + dt * (.16 + pulse * .3) * sp) % 1; s.position.set(Math.sin(o.o * 6 + t + k) * .3, (CH[k].steamY ?? m.h * .5 + .1) + o.o * 2.2, Math.cos(o.o * 5 + k) * .25); s.scale.setScalar(.5 + o.o * 1.3); s.material.opacity = Math.sin(o.o * 3.14) * .26 * clamp(1 - ad * 1.5, 0, 1) * CH[k].steam; });
  });

  const bk = clamp(1 - Math.abs(cur - 1.9) * .7, 0, 1); bokeh.visible = bk > .02; if (bokeh.visible) bokeh.children.forEach((b, i) => { b.material.opacity = .4 * bk * (.55 + .45 * Math.sin(t * .8 + b.userData.s)); b.position.y += Math.sin(t * .3 + b.userData.s) * .0015; });

  /* background + text */
  const j0 = Math.floor(clamp(cur, 0, N - 1)), j1 = Math.min(N - 1, j0 + 1);
  cA.set(CH[j0].bg); cB.set(CH[j1].bg); cC.copy(cA).lerp(cB, cur - j0); document.body.style.background = '#' + cC.getHexString();
  CH.forEach((c, i) => {
    const d = i - cur, ad = Math.abs(d), o = clamp(1 - ad * 1.7, 0, 1), vis = ad < 1.05;
    if (vis !== c.vis) { c.vis = vis; c.wEl.style.display = vis ? '' : 'none'; if (!vis) c.el.style.opacity = 0; }
    if (!vis) return;
    c.el.style.opacity = o.toFixed(3); c.el.style.setProperty('--dy', `${(d * 60).toFixed(1)}px`); c.el.style.pointerEvents = o > .5 ? 'auto' : 'none'; c.el.classList.toggle('in', ad < .35);
    c.wEl.style.opacity = (clamp(1 - ad, 0, 1) * .11).toFixed(3); c.wEl.style.transform = `translate3d(${(d * -26).toFixed(2)}vw,0,0) scale(${(1 + ad * .15).toFixed(3)})`;
  });
  $('#prog').style.transform = `scaleX(${clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4)})`;
  document.documentElement.style.setProperty('--acc', ACC[clamp(idx, 0, N - 1)]);
  const yy = scrollY + innerHeight * .4, act = yy >= RS.offsetTop ? 3 : yy >= LU.offsetTop ? 2 : cur >= 3.5 ? 1 : 0;
  if (act !== lastAct) { lastAct = act; NAV.forEach((a, n) => a.classList.toggle('on', n === act)); }
  if (!SG.visible) pourLvl = 0;
  if (snd && soundOn) snd.g.gain.setTargetAtTime(pourLvl * .22, snd.ctx.currentTime, .08);
  R.render(scene, cam);
}
requestAnimationFrame(frame);

/* ---------- menu + booking ---------- */
const MENU = {
  Coffee: [['Filter kaapi', 'Davara tumbler, decoction-forward', 90], ['Cappuccino', 'Ristretto, silky milk, leaf art', 150], ['Decoction cortado', 'Double shot, jaggery rim', 140], ['Cardamom latte', 'Fresh-ground pods, oat or whole milk', 170], ['Coorg pour-over', 'Single estate, brewed to order', 190]],
  Cold: [['Jaggery cold brew', 'Steeped 18 hours over one large cube', 160], ['Iced filter kaapi', 'Chilled decoction, cold milk', 120], ['Espresso tonic', 'Orange peel, tonic, double shot', 170]],
  Tea: [['Mint tea', 'Terrace leaves, three-minute steep', 110], ['Masala chai', 'Ginger, cardamom, black pepper', 90], ['Ginger lemon', 'Honey optional, served hot', 100]],
  Bites: [['Ghee podi toast', 'Sourdough, gunpowder, curry leaf', 140], ['Banana walnut cake', 'Baked each morning', 160], ['Mini idli sampler', 'Three chutneys, sambar shot', 150]]
};
const tabs = $('.tabs'), items = $('#items');
function show(k) { items.innerHTML = MENU[k].map(([n, d, p], i) => `<li style="animation-delay:${i * 60}ms">${n}<span>${d}</span>&nbsp;₹${p}</li>`).join(''); tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === k)); }
Object.keys(MENU).forEach((k) => { const b = document.createElement('button'); b.textContent = k; b.dataset.k = k; b.role = 'tab'; b.onclick = () => show(k); tabs.appendChild(b); });
show('Coffee');
document.querySelectorAll('#nav [data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const g = a.dataset.go; lenis.scrollTo(/^\d+$/.test(g) ? +g * innerHeight : g, { duration: 1.6 }); }));
/* line-up cards */
const LINE = [['Filter kaapi', 'Davara, decoction-forward', 90, '#f2a33a'], ['Cold brew', 'Jaggery, 18 hours steeped', 160, '#5aa0d8'], ['Cardamom latte', 'Fresh-ground pods', 170, '#7fb069'], ['Mint tea', 'Terrace leaves', 110, '#3fae86'], ['Cappuccino', 'Leaf art, silk milk', 150, '#d0704a'], ['Coorg pour-over', 'Single estate', 190, '#8e63c4']];
const cup = (c) => `<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M44 18c-8 10 8 14 0 24M62 14c-8 10 8 16 0 28M80 18c-8 10 8 14 0 24" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-linecap="round"/><path d="M22 52h72v22c0 18-14 30-36 30S22 92 22 74z" fill="#fff"/><path d="M94 58h8a10 10 0 010 24h-10" fill="none" stroke="#fff" stroke-width="7"/><ellipse cx="58" cy="52" rx="36" ry="7" fill="${c}" stroke="#fff" stroke-width="3"/><ellipse cx="58" cy="52" rx="26" ry="4" fill="#4a2210"/></svg>`;
$('#cards').innerHTML = LINE.map(([n, d, p, c]) => `<article class="card" style="--c:${c}">${cup(c)}<h3>${n}</h3><p>${d}</p><div><b>₹${p}</b><button data-i="${n}">Order</button></div></article>`).join('');
document.querySelectorAll('.card').forEach((c) => { c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.transform = `perspective(700px) rotateY(${((e.clientX - r.left) / r.width - .5) * 14}deg) rotateX(${-((e.clientY - r.top) / r.height - .5) * 14}deg) translateY(-8px)`; }); c.addEventListener('pointerleave', () => { c.style.transform = ''; }); });
$('#cards').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Hi Kaapi Atelier, I would like to order: ' + b.dataset.i)}`, '_blank'); });
$('#nl').addEventListener('submit', (e) => { e.preventDefault(); location.href = `mailto:hello@kaapiatelier.com?subject=Add me to the list&body=${encodeURIComponent($('#nl input').value)}`; });
$('#rf').addEventListener('submit', (e) => { e.preventDefault(); const f = new FormData(e.target); open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi Kaapi Atelier, I'd like to book a table. Name: ${f.get('n')}, date: ${f.get('d')}, guests: ${f.get('g')}.`)}`, '_blank'); });

/* ---------- sound (procedural, off by default) ---------- */
let snd = null, soundOn = false;
function initSound() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)(), len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = .7;
  const g = ctx.createGain(); g.gain.value = 0; src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start();
  const o = ctx.createOscillator(), og = ctx.createGain(); o.frequency.value = 110; og.gain.value = .012; o.connect(og); og.connect(ctx.destination); o.start();
  snd = { ctx, g, tick() { const o2 = ctx.createOscillator(), gg = ctx.createGain(); o2.frequency.value = 900; gg.gain.setValueAtTime(.04, ctx.currentTime); gg.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .12); o2.connect(gg); gg.connect(ctx.destination); o2.start(); o2.stop(ctx.currentTime + .13); } };
}
$('#snd').addEventListener('click', (e) => { if (!snd) initSound(); soundOn = !soundOn; snd.ctx[soundOn ? 'resume' : 'suspend'](); e.currentTarget.setAttribute('aria-pressed', soundOn); e.currentTarget.classList.toggle('on', soundOn); if (soundOn) snd.tick(); });
document.addEventListener('pointerover', (e) => { if (soundOn && e.target.closest && e.target.closest('.card,#items li')) snd.tick(); });

/* ---------- reveal on scroll + open-now badge ---------- */
const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('rv-in'); io.unobserve(x.target); } }), { threshold: .12 });
document.querySelectorAll('#lineup h2,#lineup .sub,.card,#tale p,#menu h2,.tabs,#reserve h2,#reserve .sub,#rf,#foot h3,#nl').forEach((el) => { el.classList.add('rv'); io.observe(el); });
document.querySelectorAll('.card').forEach((c, i) => { c.style.transitionDelay = `${i * 70}ms`; });
const hr = +new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }) % 24, openNow = hr >= 7 && hr < 22;
$('#open').innerHTML = `<i style="background:${openNow ? '#5fd38a' : '#e0705a'}"></i>${openNow ? 'Open now, until 10 pm' : 'Closed now, opens 7 am'}`;

/* ---------- fine details ---------- */
const chapEl = $('#chap'); let lastChap = -1;
setInterval(() => { const i = clamp(Math.round(cur), 0, N - 1); if (i !== lastChap) { lastChap = i; chapEl.innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b> / ${String(N).padStart(2, '0')} &nbsp; ${CH[i].word}`; } chapEl.style.opacity = scrollY > innerHeight * (N - .4) ? 0 : 1; }, 120);
const dIn = document.querySelector('#rf input[type=date]'); if (dIn) dIn.min = new Date().toISOString().slice(0, 10);
