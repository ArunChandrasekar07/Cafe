import './interact.css';
/* Interactivity layer. Purely additive: it reads the page that main.js builds and never changes the 3D scene.
   Remove the import line in main.js and everything here disappears. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion:reduce)').matches, TOUCH = matchMedia('(hover:none)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const wa = () => window.__WA || '919999999999';
const lenis = () => window.__lenis;

/* ---- feedback: toast + soft tick (only when the sound button is on) ---- */
let tt, actx = null;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400); }
function tick(f = 880) { if ($('#snd')?.getAttribute('aria-pressed') !== 'true') return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.035, actx.currentTime); g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + .1); o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + .11); } catch (e) { /* ignore */ } }

/* ---- cart state ---- */
let cart = []; try { cart = JSON.parse(localStorage.getItem('kaapi-cart') || '[]'); } catch (e) { cart = []; }
const save = () => { try { localStorage.setItem('kaapi-cart', JSON.stringify(cart)); } catch (e) { /* ignore */ } };
const count = () => cart.reduce((a, i) => a + i.qty, 0), total = () => cart.reduce((a, i) => a + i.qty * i.unit, 0);

function init() {
  document.body.insertAdjacentHTML('beforeend', `
  <div id="toast" role="status" aria-live="polite"></div><div id="tip" role="tooltip"></div>
  <button id="bag" aria-label="Open your order"><span>Your order</span><b id="bagn">0</b></button>
  <div class="k-ov" id="kov"></div>
  <div class="k-modal" id="kmod" role="dialog" aria-modal="true" aria-labelledby="kmt"></div>
  <aside class="k-drawer" id="kdr" role="dialog" aria-modal="true" aria-labelledby="kdt"><button class="k-x" aria-label="Close">×</button><h3 id="kdt">Your order</h3><div class="k-list" id="klist"></div><div id="kfoot"></div></aside>`);
  const ov = $('#kov'), mod = $('#kmod'), dr = $('#kdr'); let openEl = null, last = null;

  const lock = (on) => { document.documentElement.classList.toggle('k-lock', on); on ? lenis()?.stop() : lenis()?.start(); };
  function closeAll() { [mod, dr, ov].forEach((e) => e.classList.remove('on')); lock(false); last?.focus?.(); openEl = null; }
  function show(el) { last = document.activeElement; ov.classList.add('on'); el.classList.add('on'); lock(true); openEl = el; setTimeout(() => $('button,input', el)?.focus(), 60); }
  ov.addEventListener('click', closeAll); dr.querySelector('.k-x').addEventListener('click', closeAll);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openEl) return closeAll();
    if (e.key === 'Tab' && openEl) { const f = $$('button,input,[tabindex="0"]', openEl).filter((x) => !x.disabled && x.offsetParent !== null); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });

  /* ---- bag ---- */
  const bag = $('#bag');
  function paintBag() { $('#bagn').textContent = count(); bag.classList.toggle('has', count() > 0); }
  function add(item) { const k = item.name + '|' + item.opts; const f = cart.find((c) => c.k === k); f ? f.qty += item.qty : cart.push({ ...item, k }); save(); paintBag(); tick(1040); toast(`${item.qty}× ${item.name} added`); if (bag.animate && !RM) bag.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 300 }); }
  function drawBag() {
    const l = $('#klist'), f = $('#kfoot');
    if (!cart.length) { l.innerHTML = '<div class="k-empty">Nothing here yet.<br>Pick a drink from the line-up.</div>'; f.innerHTML = ''; return; }
    l.innerHTML = cart.map((c, i) => `<div class="k-li"><b>${c.name}</b><span class="pr">₹${c.qty * c.unit}</span><small>${c.opts || 'Regular'}</small><div class="k-qty"><button data-i="${i}" data-d="-1" aria-label="Less">−</button><span>${c.qty}</span><button data-i="${i}" data-d="1" aria-label="More">+</button></div></div>`).join('');
    f.innerHTML = `<div class="k-tot"><small>Total</small>₹${total()}</div><div class="k-acts"><button class="k-btn" id="ksend">Send order on WhatsApp</button><button class="k-btn ghost" id="kclr">Clear</button></div>`;
  }
  dr.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.i !== undefined) { const i = +b.dataset.i; cart[i].qty += +b.dataset.d; if (cart[i].qty <= 0) cart.splice(i, 1); save(); paintBag(); drawBag(); tick(660); if (!cart.length) closeAll(); }
    if (b.id === 'kclr') { cart = []; save(); paintBag(); drawBag(); closeAll(); toast('Order cleared'); }
    if (b.id === 'ksend') { const lines = cart.map((c) => `• ${c.qty}× ${c.name}${c.opts ? ` (${c.opts})` : ''} - ₹${c.qty * c.unit}`).join('\n'); open(`https://wa.me/${wa()}?text=${encodeURIComponent(`Hi Kaapi Atelier, I'd like to order:\n${lines}\nTotal: ₹${total()}`)}`, '_blank'); toast('Opening WhatsApp…'); }
  });
  bag.addEventListener('click', () => { drawBag(); show(dr); });
  paintBag();

  /* ---- drink customiser ---- */
  const SIZES = [['Small', -10], ['Regular', 0], ['Large', 30]], MILK = [['Whole', 0], ['Oat', 20], ['No milk', 0]], SWEET = ['None', 'Light', 'Regular', 'Sweet'];
  function customise(name, desc, base, color) {
    let sz = 1, ml = 0, sw = 2, q = 1;
    const unit = () => base + SIZES[sz][1] + MILK[ml][1];
    mod.style.setProperty('--c', color || '#d9a566');
    mod.innerHTML = `<button class="k-x" aria-label="Close">×</button><div class="k-sw"></div><h3 id="kmt">${name}</h3><p class="k-d">${desc || ''}</p>
      <div class="k-g"><span class="l">Size</span><div class="k-chips" data-g="sz">${SIZES.map(([n, p], i) => `<button class="k-chip" data-v="${i}" aria-pressed="${i === sz}">${n}${p ? ` ${p > 0 ? '+' : '−'}₹${Math.abs(p)}` : ''}</button>`).join('')}</div></div>
      <div class="k-g"><span class="l">Milk</span><div class="k-chips" data-g="ml">${MILK.map(([n, p], i) => `<button class="k-chip" data-v="${i}" aria-pressed="${i === ml}">${n}${p ? ` +₹${p}` : ''}</button>`).join('')}</div></div>
      <div class="k-g"><label for="ksw">Sweetness <span id="ksl">${SWEET[sw]}</span></label><input id="ksw" type="range" min="0" max="3" step="1" value="${sw}"></div>
      <div class="k-row"><div class="k-qty"><button data-q="-1" aria-label="Less">−</button><span id="kq">1</span><button data-q="1" aria-label="More">+</button></div><button class="k-btn" id="kadd"></button></div>`;
    const paint = () => { $('#kadd', mod).textContent = `Add to order · ₹${unit() * q}`; $('#kq', mod).textContent = q; };
    paint();
    mod.onclick = (e) => {
      const x = e.target.closest('button'); if (!x) return;
      if (x.classList.contains('k-x')) return closeAll();
      if (x.classList.contains('k-chip')) { const g = x.parentElement.dataset.g, v = +x.dataset.v; if (g === 'sz') sz = v; else ml = v; $$('.k-chip', x.parentElement).forEach((c) => c.setAttribute('aria-pressed', c === x)); tick(760); paint(); }
      if (x.dataset.q) { q = clamp(q + +x.dataset.q, 1, 20); tick(700); paint(); }
      if (x.id === 'kadd') { add({ name, opts: `${SIZES[sz][0]}, ${MILK[ml][0]}, ${SWEET[sw].toLowerCase()} sweet`, qty: q, unit: unit() }); closeAll(); }
    };
    $('#ksw', mod).oninput = (e) => { sw = +e.target.value; $('#ksl', mod).textContent = SWEET[sw]; tick(500 + sw * 120); };
    show(mod);
  }
  const cardData = (n) => { const c = $$('.card').find((x) => $('h3', x).textContent === n); return c ? { name: n, desc: $('p', c).textContent, base: +$('b', c).textContent.replace(/\D/g, ''), color: c.style.getPropertyValue('--c') } : null; };
  document.addEventListener('click', (e) => { const b = e.target.closest('#cards button'); if (!b) return; e.stopImmediatePropagation(); e.preventDefault(); const d = cardData(b.dataset.i); if (d) customise(d.name, d.desc, d.base, d.color); }, true);

  /* ---- menu: search every category + one-tap add ---- */
  const tabs = $('.tabs'), items = $('#items');
  tabs.insertAdjacentHTML('beforebegin', '<div class="msearch"><input id="ms" type="search" placeholder="Search the menu: kaapi, tea, cake…" aria-label="Search the menu" autocomplete="off"><span id="mc"></span></div>');
  const ms = $('#ms'); let lastTab = 'Coffee';
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !ms.value) lastTab = b.dataset.k; });
  ms.addEventListener('input', () => {
    const q = ms.value.trim().toLowerCase(), M = window.__MENU || {};
    if (!q) { $('#mc').textContent = ''; $$('button', tabs).find((b) => b.dataset.k === lastTab)?.click(); return; }
    const hits = []; Object.entries(M).forEach(([cat, arr]) => arr.forEach(([n, d, p]) => { if ((n + ' ' + d + ' ' + cat).toLowerCase().includes(q)) hits.push([n, `${d} · ${cat}`, p]); }));
    $$('button', tabs).forEach((b) => b.setAttribute('aria-selected', 'false'));
    items.innerHTML = hits.length ? hits.map(([n, d, p], i) => `<li style="animation-delay:${i * 40}ms">${n}<span>${d}</span>&nbsp;₹${p}</li>`).join('') : '<li>No match. Try “kaapi” or “tea”.</li>';
    $('#mc').textContent = `${hits.length} found`;
  });
  const decorate = () => $$('#items li').forEach((li) => {
    if ($('.k-add', li) || /No match/.test(li.textContent)) return;
    const n = li.childNodes[0].textContent.trim(), p = +(li.lastChild.textContent.match(/\d+/) || [0])[0], b = document.createElement('button');
    b.className = 'k-add'; b.textContent = '+'; b.setAttribute('aria-label', `Add ${n} to order`);
    b.onclick = () => { add({ name: n, opts: 'Regular', qty: 1, unit: p }); b.classList.add('done'); b.textContent = '✓'; setTimeout(() => { b.classList.remove('done'); b.textContent = '+'; }, 900); };
    li.appendChild(b);
  });
  new MutationObserver(decorate).observe(items, { childList: true }); decorate();

  /* ---- reservation: time, seating, live summary ---- */
  const rf = $('#rf'), TIMES = ['6:00 pm', '6:30 pm', '7:00 pm', '7:30 pm', '8:00 pm', '8:30 pm'], SEATS = ['Window', 'Counter', 'Garden', 'No preference']; let tm = 2, st = 3;
  const btn = $('button', rf);
  btn.insertAdjacentHTML('beforebegin', `<div class="k-slots"><span class="l">Time</span><div class="k-chips" data-g="t">${TIMES.map((t, i) => `<button type="button" class="k-chip" data-v="${i}" aria-pressed="${i === tm}">${t}</button>`).join('')}</div><span class="l">Seating</span><div class="k-chips" data-g="s">${SEATS.map((t, i) => `<button type="button" class="k-chip" data-v="${i}" aria-pressed="${i === st}">${t}</button>`).join('')}</div></div><label class="note">Anything we should know?<input name="note" placeholder="Birthday, allergies, high chair…"></label><p id="rsum"></p>`);
  const sum = () => { const f = new FormData(rf), d = f.get('d'); $('#rsum').innerHTML = `A table for <b>${f.get('g')}</b>${d ? ` on <b>${new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</b>` : ''} at <b>${TIMES[tm]}</b>, <b>${SEATS[st].toLowerCase()}</b> seating.`; };
  rf.addEventListener('click', (e) => { const c = e.target.closest('.k-chip'); if (!c) return; const g = c.parentElement.dataset.g, v = +c.dataset.v; if (g === 't') tm = v; else st = v; $$('.k-chip', c.parentElement).forEach((x) => x.setAttribute('aria-pressed', x === c)); tick(800); sum(); });
  rf.addEventListener('input', sum); sum();
  document.addEventListener('submit', (e) => {
    if (e.target !== rf) return; e.stopImmediatePropagation(); e.preventDefault(); const f = new FormData(rf);
    open(`https://wa.me/${wa()}?text=${encodeURIComponent(`Hi Kaapi Atelier, I'd like to book a table.\nName: ${f.get('n')}\nDate: ${f.get('d')}\nTime: ${TIMES[tm]}\nGuests: ${f.get('g')}\nSeating: ${SEATS[st]}${f.get('note') ? `\nNote: ${f.get('note')}` : ''}`)}`, '_blank'); toast('Opening WhatsApp…');
  }, true);
  $('#nl')?.addEventListener('submit', () => toast('Opening your email app…'), true);

  /* ---- story highlights get hover/tap notes ---- */
  const tip = $('#tip'), NOTES = { 'darkest roast': 'Peaberry from Coorg with a little chicory.', 'jaggery': 'Stirred in last, so it stays soft.', 'menu twice': 'Once on the line-up, once in full below.' };
  $$('#tale mark').forEach((m) => { const t = NOTES[m.textContent.trim()] || ''; m.tabIndex = 0; const on = () => { const r = m.getBoundingClientRect(); tip.textContent = t; tip.style.left = clamp(r.left + r.width / 2 - 120, 10, innerWidth - 250) + 'px'; tip.style.top = (r.top - 62) + 'px'; tip.classList.add('on'); tick(900); }; const off = () => tip.classList.remove('on'); m.addEventListener('pointerenter', on); m.addEventListener('pointerleave', off); m.addEventListener('focus', on); m.addEventListener('blur', off); });

  /* ---- chapters: keyboard, clickable hints ---- */
  const story = $('#story'), NCH = $$('#ui .p').length, chH = () => story.offsetHeight / NCH;
  document.addEventListener('keydown', (e) => {
    if (openEl || e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA|BUTTON|A/.test(document.activeElement?.tagName) && e.key.length > 1 && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
    const h = chH(), y = scrollY; if (y > story.offsetHeight - h * .6) return;
    const i = Math.round(y / h); let to = null;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') to = i + 1; else if (e.key === 'ArrowUp' || e.key === 'PageUp') to = i - 1; else if (e.key === 'Home') to = 0; else if (e.key === 'End') to = NCH - 1;
    if (to === null) return; e.preventDefault(); lenis()?.scrollTo(clamp(to, 0, NCH - 1) * h, { duration: 1.3 }); tick(620);
  });
  $$('#ui .p small').forEach((s) => {
    const t = s.textContent.trim(); let fn = null;
    if (/^Scroll to pour/.test(t)) fn = () => lenis()?.scrollTo(2 * chH(), { duration: 2 });
    else if (/^Book a table/.test(t)) fn = () => lenis()?.scrollTo('#reserve', { duration: 1.6 });
    else { const d = cardData(t.split(',')[0]); if (d) fn = () => customise(d.name, d.desc, d.base, d.color); }
    if (!fn) return; s.classList.add('k-link'); s.tabIndex = 0; s.setAttribute('role', 'button'); s.addEventListener('click', fn); s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
  });

  /* ---- top progress line: always tracks the whole page, all the way to 100% at the footer ---- */
  const prog = $('#prog');
  const paintProg = () => { const max = Math.max(1, document.documentElement.scrollHeight - innerHeight); let v = scrollY / max; if (max - scrollY < 3) v = 1; prog.style.transform = `scaleX(${clamp(v, 0, 1).toFixed(4)})`; };
  addEventListener('scroll', paintProg, { passive: true }); addEventListener('resize', paintProg); new ResizeObserver(paintProg).observe(document.body); paintProg();

  /* ---- nav highlight: keeps working below the 3D chapters (Line-up, then Visit at the booking section and footer) ---- */
  const links = $$('#nav .lk'), lu = $('#lineup'), rs = $('#reserve');
  const navSync = () => { const y = scrollY + innerHeight * .4, act = y >= rs.offsetTop ? 3 : y >= lu.offsetTop ? 2 : scrollY / chH() >= 3.5 ? 1 : 0; links.forEach((a, n) => a.classList.toggle('on', n === act)); };
  addEventListener('scroll', navSync, { passive: true }); setInterval(navSync, 150); navSync();

  /* ---- polish: spotlight cards, magnetic buttons, marquee reacts to scroll ---- */
  $$('.card').forEach((c) => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px'); }));
  if (!TOUCH && !RM) $$('#nav .cta,.card button,#rf button,#nl button,#bag').forEach((b) => { b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.translate = `${(e.clientX - r.left - r.width / 2) * .22}px ${(e.clientY - r.top - r.height / 2) * .3}px`; }); b.addEventListener('pointerleave', () => { b.style.translate = ''; }); });
  const mq = $('.marq div'), an = mq?.getAnimations()[0];
  if (an && !RM) { let ly = scrollY, lt = performance.now(), rate = 1; (function loop(now) { const dt = Math.max(1, now - lt), v = (scrollY - ly) / dt * 16; ly = scrollY; lt = now; rate += (clamp(1 + v / 14, -4, 9) - rate) * .08; an.playbackRate = rate; requestAnimationFrame(loop); })(lt); }
}
setTimeout(init, 0);
