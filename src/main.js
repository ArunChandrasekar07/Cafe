import './style.css';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import Lenis from 'lenis';

const WHATSAPP = '919999999999'; // <- put the café's WhatsApp number here (country code, no +)
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const $ = (s) => document.querySelector(s);

/* ---------- chapters: one hero model each ---------- */
const CH = [
  { file: 'latte', size: 3.3, bg: '#1b0f09', word: 'POUR', side: 'L', steam: 1.1,
    h: 'Poured, not made.', p: 'Ristretto, silk-steamed milk and a leaf drawn in the last ten seconds.', s: 'Cappuccino, ₹150' },
  { file: 'maker', size: 3.4, bg: '#0d1317', word: 'BREW', side: 'R', steam: 0,
    h: 'Slow drip, every morning.', p: 'Forty minutes of patience. The decoction is made before the doors open.', s: 'Filter kaapi, ₹90' },
  { file: 'takeaway', size: 3.5, bg: '#2a1208', word: 'CARRY', side: 'L', steam: 0,
    h: 'Take the room with you.', p: 'Double-walled, sleeved and sealed. Still hot when you reach the office.', s: 'Any cup, +₹10 for the sleeve' },
  { file: 'tea', size: 3.9, bg: '#0c1a12', word: 'STEEP', side: 'R', steam: .8,
    h: 'Mint tea, for the afternoon.', p: 'Fresh leaves from the terrace, steeped three minutes, poured at the table.', s: 'Mint tea, ₹110' },
  { file: 'reserve', size: 3.5, bg: '#0a0807', word: 'RESERVE', side: 'L', steam: .6,
    h: 'The reserve.', p: 'Single estate coffee in black porcelain. Friday evenings, by reservation.', s: 'Book a table below' }
];
const N = CH.length;

/* ---------- renderer / scene ---------- */
const canvas = $('#gl');
const mobile = matchMedia('(max-width:760px)').matches;
const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.6 : 2));
R.outputColorSpace = THREE.SRGBColorSpace;
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
cam.position.set(0, 0.4, 9);
const key = new THREE.DirectionalLight(0xffd7a0, 2.4); key.position.set(3, 5, 5); scene.add(key);
const rim = new THREE.DirectionalLight(0x9cc4ff, 1.6); rim.position.set(-5, 2, -4); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xffe6c8, 0x1a0e08, 0.5));

/* ---------- helpers: steam, blob shadow, dust ---------- */
const spriteTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,240,220,.9)'); g.addColorStop(1, 'rgba(255,240,220,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const blobTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
function makeSteam(n, w) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex, transparent: true, opacity: 0, depthWrite: false }));
    s.userData = { o: i / n, w }; g.add(s);
  }
  return g;
}
const dustN = mobile ? 120 : 260, dustGeo = new THREE.BufferGeometry(), dp = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) { dp[i * 3] = (Math.random() - .5) * 18; dp[i * 3 + 1] = (Math.random() - .5) * 10; dp[i * 3 + 2] = (Math.random() - .5) * 8 - 1; }
dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: spriteTex, size: .12, transparent: true, opacity: .45, depthWrite: false, color: 0xffd9a8 }));
scene.add(dust);

/* ---------- load models ---------- */
const mgr = new THREE.LoadingManager();
mgr.onProgress = (_, a, b) => { const p = Math.round(a / b * 100); $('#pct').textContent = p; $('#bar').style.width = p + '%'; };
mgr.onLoad = () => setTimeout(() => $('#loader').classList.add('off'), 350);
const loader = new GLTFLoader(mgr); loader.setMeshoptDecoder(MeshoptDecoder);
const M = CH.map(() => null);
CH.forEach((c, i) => loader.load((window.__MODELS && window.__MODELS[c.file]) || `./models/${c.file}.glb`, (g) => {
  const obj = g.scene, box = new THREE.Box3().setFromObject(obj), sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const k = c.size / Math.max(sz.x, sz.y, sz.z);
  obj.position.sub(ctr); // centre on pivot
  obj.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; const m = o.material; if (m) { m.envMapIntensity = 1; if (m.transparent && m.opacity < .98) m.depthWrite = false; } } });
  const pivot = new THREE.Group(); pivot.add(obj); pivot.scale.setScalar(k);
  const root = new THREE.Group(); root.add(pivot); scene.add(root);
  const h = sz.y * k;
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = -h / 2 - .35; blob.scale.setScalar(c.size * 1.3); root.add(blob);
  let steam = null; if (c.steam) { steam = makeSteam(12, c.size); root.add(steam); }
  M[i] = { root, pivot, steam, h, blob, tilt: ({ tea: .6, latte: .5, reserve: .38, takeaway: .1, maker: .08 })[c.file] };
}));

/* ---------- UI build ---------- */
const ui = $('#ui'), words = $('#words'), dots = $('#dots');
CH.forEach((c, i) => {
  const d = document.createElement('div'); d.className = `p ${c.side}`;
  d.innerHTML = `${i === 0 ? '<h1>' : '<h2>'}${c.h}${i === 0 ? '</h1>' : '</h2>'}<p>${c.p}</p><small>${c.s}</small>`; ui.appendChild(d); c.el = d;
  const w = document.createElement('div'); w.className = 'w'; w.textContent = c.word; words.appendChild(w); c.wEl = w;
  const li = document.createElement('li'), b = document.createElement('button');
  b.setAttribute('aria-label', `Go to ${c.word.toLowerCase()}`); b.onclick = () => lenis.scrollTo(i * innerHeight, { duration: 1.6 });
  li.appendChild(b); dots.appendChild(li); c.dot = b;
});

/* ---------- scroll + input ---------- */
const lenis = new Lenis({ lerp: RM ? 1 : .085 });
let cur = 0, target = 0, mx = 0, my = 0, spin = 0, spinV = 0, drag = false, lx = 0, pulse = 0, t = 0;
const colA = new THREE.Color(), colB = new THREE.Color(), bgc = new THREE.Color();
lenis.on('scroll', () => { target = clamp(scrollY / innerHeight, 0, N - 1); });
addEventListener('pointermove', (e) => {
  mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
  const c = $('#cur'); c.classList.add('on'); c.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  if (drag) { spinV = (e.clientX - lx) * .01; spin += spinV; lx = e.clientX; }
});
addEventListener('pointerdown', (e) => { if (e.target.closest('a,button,input,select,form,nav')) return; drag = true; lx = e.clientX; pulse = 1; $('#cur').classList.add('dn'); });
addEventListener('pointerup', () => { drag = false; $('#cur').classList.remove('dn'); });
function resize() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); lenis.raf(now);
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  if (scrollY > innerHeight * (N + .2)) return; // menu covers the canvas: skip drawing
  cur += (target - cur) * (RM ? 1 : .09); spinV *= .94; if (!drag) spin += spinV; pulse *= .92;
  const asp = innerWidth / innerHeight, narrow = asp < .8, spread = narrow ? 0 : clamp(asp * .95, 1.2, 2.2);
  const idx = Math.round(cur);
  M.forEach((m, k) => {
    if (!m) return;
    const d = k - cur, a = Math.abs(d); m.root.visible = a < 1.4;
    if (!m.root.visible) return;
    const side = CH[k].side === 'L' ? 1 : -1, bx = side * spread, by = narrow ? .95 : 0;
    m.root.position.set(bx + d * 11, by + Math.sin(t * .8 + k) * .07, -a * 4);
    m.pivot.rotation.set(m.tilt + my * .2, d * 1.6 + t * (RM ? 0 : .28) + mx * .5 + (k === idx ? spin : 0), 0);
    m.root.scale.setScalar((narrow ? .62 : 1) * (1 - Math.min(a, 1) * .3) * (1 + (k === idx ? pulse * .05 : 0)));
    if (m.steam) m.steam.children.forEach((s) => {
      const u = s.userData; u.o = (u.o + dt * (.16 + pulse * .3) * (RM ? 0 : 1)) % 1;
      s.position.set(Math.sin(u.o * 6 + t + k) * .3, m.h * .5 + .1 + u.o * 2.2, Math.cos(u.o * 5 + k) * .25);
      s.scale.setScalar(.5 + u.o * 1.3); s.material.opacity = Math.sin(u.o * 3.14) * .26 * clamp(1 - a * 1.5, 0, 1) * CH[k].steam;
    });
  });
  dust.rotation.y = t * .02 + cur * .3; dust.position.y = -cur * .15;
  cam.position.x += (mx * .6 - cam.position.x) * .04; cam.position.y += (.4 - my * .4 - cam.position.y) * .04; cam.lookAt(0, 0, 0);
  // background colour blend
  const i0 = Math.floor(clamp(cur, 0, N - 1)), i1 = Math.min(N - 1, i0 + 1);
  colA.set(CH[i0].bg); colB.set(CH[i1].bg); bgc.copy(colA).lerp(colB, cur - i0);
  document.body.style.background = '#' + bgc.getHexString();
  CH.forEach((c, i) => {
    const d = i - cur, a = Math.abs(d), o = clamp(1 - a * 1.7, 0, 1);
    c.el.style.opacity = o; c.el.style.setProperty('--dy', `${d * 60}px`); c.el.style.pointerEvents = o > .5 ? 'auto' : 'none';
    c.wEl.style.opacity = clamp(1 - a, 0, 1) * .075; c.wEl.style.transform = `translateX(${d * -26}vw) scale(${1 + a * .15})`;
    c.dot.classList.toggle('on', i === idx);
  });
  R.render(scene, cam);
}
requestAnimationFrame(frame);

/* ---------- menu tabs ---------- */
const MENU = {
  Coffee: [['Filter kaapi', 'Davara tumbler, decoction-forward', 90], ['Cappuccino', 'Ristretto, silky milk, leaf art', 150], ['Decoction cortado', 'Double shot, jaggery rim', 140], ['Cardamom latte', 'Fresh-ground pods, oat or whole milk', 170], ['Coorg pour-over', 'Single estate, brewed to order', 190]],
  Cold: [['Jaggery cold brew', 'Steeped 18 hours over one large cube', 160], ['Iced filter kaapi', 'Chilled decoction, cold milk', 120], ['Espresso tonic', 'Orange peel, tonic, double shot', 170]],
  Tea: [['Mint tea', 'Terrace leaves, three-minute steep', 110], ['Masala chai', 'Ginger, cardamom, black pepper', 90], ['Ginger lemon', 'Honey optional, served hot', 100]],
  Bites: [['Ghee podi toast', 'Sourdough, gunpowder, curry leaf', 140], ['Banana walnut cake', 'Baked each morning', 160], ['Mini idli sampler', 'Three chutneys, sambar shot', 150]]
};
const tabs = $('.tabs'), items = $('#items');
function show(k) {
  items.innerHTML = MENU[k].map(([n, d, p], i) => `<li style="animation-delay:${i * 60}ms">${n}<span>${d}</span>&nbsp;₹${p}</li>`).join('');
  tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', b.dataset.k === k));
}
Object.keys(MENU).forEach((k) => { const b = document.createElement('button'); b.textContent = k; b.dataset.k = k; b.role = 'tab'; b.onclick = () => show(k); tabs.appendChild(b); });
show('Coffee');
$('#items').parentElement.querySelectorAll('a[href^="#"]').forEach(() => {});
document.querySelectorAll('nav a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); lenis.scrollTo(a.getAttribute('href'), { duration: 1.6 }); }));
$('#rf').addEventListener('submit', (e) => {
  e.preventDefault(); const f = new FormData(e.target);
  const msg = `Hi Thuli, I'd like to book a table. Name: ${f.get('n')}, date: ${f.get('d')}, guests: ${f.get('g')}.`;
  open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank');
});
