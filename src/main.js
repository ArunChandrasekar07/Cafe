import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import Lenis from 'lenis';

const WHATSAPP = '919999999999'; // <- the café's WhatsApp number (country code, no +)
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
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
const N = CH.length, STORY = 3; // last procedural chapter index

/* ---------- renderer / scene ---------- */
const canvas = $('#gl'), mobile = matchMedia('(max-width:760px)').matches;
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.6 : 2));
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
const metal = new THREE.MeshStandardMaterial({ color: 0xcfd3d6, metalness: .95, roughness: .25, envMap: envA });
const sauc = new THREE.Mesh(new THREE.CylinderGeometry(2, 1.7, .18, 64), metal); sauc.position.y = -1.1; G.add(sauc);
const lip = new THREE.Mesh(new THREE.TorusGeometry(2, .06, 16, 64), metal); lip.rotation.x = Math.PI / 2; lip.position.y = -1.02; G.add(lip);
G.add(new THREE.Mesh(new THREE.CylinderGeometry(1, .82, 2.05, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .14, roughness: .04, metalness: .2, side: THREE.DoubleSide, depthWrite: false, envMap: envA, envMapIntensity: 2 })));
const rimR = new THREE.Mesh(new THREE.TorusGeometry(1, .02, 12, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .5, roughness: .1, envMap: envA })); rimR.rotation.x = Math.PI / 2; rimR.position.y = 1.02; G.add(rimR);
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
const sg = new THREE.CylinderGeometry(.055, .045, 1, 12); sg.translate(0, .5, 0);
const stream = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0x5a2d14, roughness: .2, emissive: 0x1a0a04 })); G.add(stream);
const BN = mobile ? 70 : 120, beans = new THREE.InstancedMesh(new THREE.SphereGeometry(.14, 14, 10), new THREE.MeshStandardMaterial({ color: 0x3a1f12, roughness: .45, metalness: .1, envMap: envA }), BN);
const bd = [], MX = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), PV = new THREE.Vector3(), SC = new THREE.Vector3();
for (let i = 0; i < BN; i++) { const a = Math.random() * 6.28, r = 2.6 + Math.random() * 4; bd.push({ x: Math.cos(a) * r, y: Math.random() * 10 - 4, z: Math.sin(a) * r - 1, v: .25 + Math.random() * .6, rx: Math.random() * 6, ry: Math.random() * 6, s: .7 + Math.random() * .8 }); }
SG.add(beans);
const cupSteam = makeSteam(14); G.add(cupSteam);
const CAMK = [[0, 0, 1.3, 9, .1], [.2, 3.6, 1.6, 6.6, .2], [.45, -3.2, 1, 5.2, .8], [.7, 0, 3.4, 5.2, .5], [1, 0, 6.4, 1.4, 0]];

/* ---------- model chapters (4+) ---------- */
const mgr = new THREE.LoadingManager();
mgr.onProgress = (_, a, b) => { const p = Math.round(a / b * 100); $('#pct').textContent = p; $('#bar').style.width = p + '%'; };
mgr.onLoad = () => setTimeout(() => $('#loader').classList.add('off'), 350);
const loader = new GLTFLoader(mgr); loader.setMeshoptDecoder(MeshoptDecoder);
const M = CH.map(() => null);
CH.forEach((c, i) => { if (!c.file) return; loader.load((window.__MODELS && window.__MODELS[c.file]) || `./models/${c.file}.glb`, (g) => {
  const obj = g.scene, box = new THREE.Box3().setFromObject(obj), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()), k = c.size / Math.max(sz.x, sz.y, sz.z);
  obj.position.sub(ctr); obj.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material) o.material.envMapIntensity = 1; } });
  const pivot = new THREE.Group(); pivot.add(obj); pivot.scale.setScalar(k);
  const root = new THREE.Group(); root.add(pivot); scene.add(root); const h = sz.y * k;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = -h / 2 - .35; blob.scale.setScalar(c.size * 1.3); root.add(blob);
  const steam = c.steam ? makeSteam(12) : null; if (steam) root.add(steam);
  M[i] = { root, pivot, steam, h, tilt: c.tilt ?? .1 };
}); });

/* ---------- UI ---------- */
const ui = $('#ui'), words = $('#words'), dots = $('#dots');
CH.forEach((c, i) => {
  const d = document.createElement('div'); d.className = `p ${c.side}`;
  const head = c.ml ? '<div id="ml"><span id="mln">0</span><small>ml</small></div>' : (i === 0 ? `<h1>${c.h}</h1>` : `<h2>${c.h}</h2>`);
  d.innerHTML = `${head}<p>${c.p}</p>${c.s ? `<small>${c.s}</small>` : ''}`; ui.appendChild(d); c.el = d;
  const w = document.createElement('div'); w.className = 'w'; w.textContent = c.word; words.appendChild(w); c.wEl = w;
  const li = document.createElement('li'), b = document.createElement('button');
  b.setAttribute('aria-label', `Go to ${c.word.toLowerCase()}`); b.onclick = () => lenis.scrollTo(i * innerHeight, { duration: 1.6 }); li.appendChild(b); dots.appendChild(li); c.dot = b;
});
$('#story').style.height = `${N * 100}vh`;
const mln = $('#mln');

/* ---------- input ---------- */
const lenis = new Lenis({ lerp: RM ? 1 : .085 });
let cur = 0, target = 0, mx = 0, my = 0, spin = 0, spinV = 0, drag = false, lx = 0, pulse = 0, rtS = -1, t = 0;
const cA = new THREE.Color(), cB = new THREE.Color(), cC = new THREE.Color();
lenis.on('scroll', () => { target = clamp(scrollY / innerHeight, 0, N - 1); });
addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; if (drag) { spinV = (e.clientX - lx) * .01; spin += spinV; lx = e.clientX; } });
addEventListener('pointerdown', (e) => { if (e.target.closest('a,button,input,select,form,nav,#menu')) return; drag = true; lx = e.clientX; pulse = 1; if (cur < STORY + .5) rtS = 0; });
addEventListener('pointerup', () => { drag = false; });
function resize() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); lenis.raf(now);
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  if (scrollY > innerHeight * (N + .2)) return;
  cur += (target - cur) * (RM ? 1 : .09); spinV *= .94; if (!drag) spin += spinV; pulse *= .92;
  const asp = innerWidth / innerHeight, narrow = asp < .8, zf = asp < 1 ? 1 + (1 - asp) * .9 : 1, idx = Math.round(cur);
  const sp = RM ? 0 : 1, away = sm(clamp(cur - STORY, 0, 1));

  /* cup story */
  const OFF = [1.4, -1.4, 1.4, -1.4], oi = Math.floor(clamp(cur, 0, STORY - .001)), ox = OFF[oi] + (OFF[oi + 1] - OFF[oi]) * sm(clamp(cur - oi, 0, 1)) * (cur < STORY ? 1 : 0);
  SG.visible = cur < STORY + 1.3; SG.position.x = (narrow ? 0 : ox * (1 - away)) - away * 16;
  if (SG.visible) {
    const p = clamp(cur / STORY, 0, 1), f = sm(clamp((p - .2) / .5, 0, 1)) * .94, top = -.95 + 1.9 * f, k = (.8 + .16 * f) / .96;
    liq.scale.set(k, Math.max(f, .001), k); liq.visible = f > .002; cre.visible = f > .05; cre.position.y = top + .002; cre.scale.set(k, k, 1);
    const pour = p > .18 && p < .74 && f < .935; stream.visible = pour; stream.position.y = top; stream.scale.set(1 + Math.sin(now * .02) * .08, 3.8 - top, 1);
    U.t.value = now / 1000; if (rtS >= 0) { rtS += dt * .9; U.rt.value = rtS * 1.6; if (rtS > 1) { rtS = -1; U.rt.value = 9; } }
    if (mln) mln.textContent = Math.round(f / .94 * 180);
    G.rotation.y += ((mx * .7 + p * 1.4 + spin) - G.rotation.y) * .05; G.rotation.x += ((my * .18) - G.rotation.x) * .05; G.scale.setScalar(1 + pulse * .03);
    for (let j = 0; j < BN; j++) { const d = bd[j]; d.y -= d.v * dt * sp; if (d.y < -4) d.y = 6; d.rx += dt * .6 * sp; d.ry += dt * .4 * sp; PV.set(d.x, d.y, d.z); Q.setFromEuler(EU.set(d.rx, d.ry, 0)); MX.compose(PV, Q, SC.set(1, .62, .72).multiplyScalar(d.s)); beans.setMatrixAt(j, MX); }
    beans.instanceMatrix.needsUpdate = true;
    cupSteam.children.forEach((m) => { const o = m.userData; o.o = (o.o + dt * (.18 + pulse * .3) * sp) % 1; m.position.set(Math.sin(o.o * 6 + t * .4 * (1 + o.o)) * .35, top + .2 + o.o * 2.4, Math.cos(o.o * 5) * .3); m.scale.setScalar(.5 + o.o * 1.3); m.material.opacity = Math.sin(o.o * 3.14) * .22 * clamp((f - .6) * 3, 0, 1); });
    SG.scale.setScalar(narrow ? .72 : 1); SG.position.y = narrow ? .9 : 0;
  }

  /* camera: orbit path through the story, then settle into the model view */
  const pc = clamp(cur / STORY, 0, 1); let i0 = 0; while (i0 < CAMK.length - 2 && pc > CAMK[i0 + 1][0]) i0++;
  const a = CAMK[i0], b = CAMK[i0 + 1], u = sm(clamp((pc - a[0]) / (b[0] - a[0]), 0, 1));
  const px = (a[1] + (b[1] - a[1]) * u) * zf, py = (a[2] + (b[2] - a[2]) * u) * zf, pz = (a[3] + (b[3] - a[3]) * u) * zf, ly = a[4] + (b[4] - a[4]) * u;
  cam.position.set(px + (0 - px) * away + mx * .6 * away, py + (.4 * zf - py) * away - my * .4 * away, pz + (9 * zf - pz) * away); cam.lookAt(0, ly * (1 - away), 0);

  /* model chapters */
  const spread = narrow ? 0 : clamp(asp * .95, 1.2, 2.2);
  M.forEach((m, k) => {
    if (!m) return; const d = k - cur, ad = Math.abs(d); m.root.visible = ad < 1.4; if (!m.root.visible) return;
    const side = CH[k].side === 'L' ? 1 : -1;
    m.root.position.set(side * spread + d * 11, (narrow ? .95 : 0) + Math.sin(t * .8 + k) * .07, -ad * 4);
    m.pivot.rotation.set(m.tilt + my * .2, d * 1.6 + t * .28 * sp + mx * .5 + (k === idx ? spin : 0), 0);
    m.root.scale.setScalar((narrow ? .62 : 1) * (1 - Math.min(ad, 1) * .3) * (1 + (k === idx ? pulse * .05 : 0)));
    if (m.steam) m.steam.children.forEach((s) => { const o = s.userData; o.o = (o.o + dt * (.16 + pulse * .3) * sp) % 1; s.position.set(Math.sin(o.o * 6 + t + k) * .3, m.h * .5 + .1 + o.o * 2.2, Math.cos(o.o * 5 + k) * .25); s.scale.setScalar(.5 + o.o * 1.3); s.material.opacity = Math.sin(o.o * 3.14) * .26 * clamp(1 - ad * 1.5, 0, 1) * CH[k].steam; });
  });

  /* background + text */
  const j0 = Math.floor(clamp(cur, 0, N - 1)), j1 = Math.min(N - 1, j0 + 1);
  cA.set(CH[j0].bg); cB.set(CH[j1].bg); cC.copy(cA).lerp(cB, cur - j0); document.body.style.background = '#' + cC.getHexString();
  CH.forEach((c, i) => {
    const d = i - cur, ad = Math.abs(d), o = clamp(1 - ad * 1.7, 0, 1);
    c.el.style.opacity = o; c.el.style.setProperty('--dy', `${d * 60}px`); c.el.style.pointerEvents = o > .5 ? 'auto' : 'none';
    c.wEl.style.opacity = clamp(1 - ad, 0, 1) * .075; c.wEl.style.transform = `translateX(${d * -26}vw) scale(${1 + ad * .15})`; c.dot.classList.toggle('on', i === idx);
  });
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
document.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); lenis.scrollTo(a.getAttribute('href'), { duration: 1.6 }); }));
$('#rf').addEventListener('submit', (e) => { e.preventDefault(); const f = new FormData(e.target); open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(`Hi Thuli, I'd like to book a table. Name: ${f.get('n')}, date: ${f.get('d')}, guests: ${f.get('g')}.`)}`, '_blank'); });
