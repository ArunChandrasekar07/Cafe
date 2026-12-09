/* Entrance: a glass cup slowly fills while coffee pours in. Smooth by design: the shown level eases toward the real
   loading progress and never jumps, and it always lasts long enough to enjoy. Then "Enter" opens the doors. */
(function entrance() {
const L = document.getElementById('loader');
if (L) {
  window.__enter = false; document.body.classList.add('k-gate');
  const $ = (s) => L.querySelector(s), RM = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const liq = $('#liq'), stm = $('#stm'), rip = $('#rip'), pc = $('#pc2'), stx = $('#stx'), pct = document.getElementById('pct');
  const wave = (ph, amp) => { let d = `M-80 ${amp}`; for (let x = -80; x <= 400; x += 8) d += ` L${x} ${(Math.sin((x + ph) / 80 * Math.PI * 2) * amp).toFixed(2)}`; return d + ' L400 12 L-80 12Z'; };
  $('#w1').setAttribute('d', wave(0, 3.2)); $('#w2').setAttribute('d', wave(30, 2.4));
  let dp = 0, real = 0, ready = false, entered = false; const t0 = performance.now(); let last = t0;
  window.__K_ready = () => { real = 100; };
  setTimeout(() => { real = 100; }, 14000); // never trap anyone on a slow network
  function frame(now) {
    if (entered) return; requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    real = Math.max(real, parseFloat(pct.textContent) || 0);
    const goal = Math.min(real, RM ? 100 : Math.min(100, (now - t0) / 3000 * 100));
    dp += (goal - dp) * (RM ? 1 : 1 - Math.exp(-dt * 4.2));
    if (!ready && real >= 100 && dp > 99.3) { ready = true; dp = 100; L.classList.add('ready'); setTimeout(() => $('#enter').focus({ preventScroll: true }), 500); }
    const lv = dp / 100, Y = 190 - lv * 94;
    liq.setAttribute('transform', `translate(0 ${Y.toFixed(2)})`);
    stm.setAttribute('height', (Y + 40).toFixed(1)); stm.setAttribute('width', (3.2 + Math.sin(now / 90) * .5).toFixed(2)); stm.setAttribute('x', (118.4 - Math.sin(now / 90) * .25).toFixed(2));
    rip.setAttribute('cy', Y.toFixed(2));
    pc.textContent = String(Math.round(dp)).padStart(2, '0');
    stx.textContent = ready ? 'Ready' : lv < .3 ? 'Grinding' : lv < .8 ? 'Brewing' : 'Pouring';
  }
  requestAnimationFrame(frame);
  function go(sound) {
    if (entered || !ready) return; entered = true;
    if (sound) document.getElementById('snd')?.click();
    L.classList.add('go');
    setTimeout(() => { window.__enter = true; document.body.classList.remove('k-gate'); }, 260);
    setTimeout(() => L.classList.add('off'), 1700);
  }
  $('#enter').addEventListener('click', () => go(false)); $('#enters').addEventListener('click', () => go(true));
  addEventListener('keydown', (e) => { if (ready && !entered && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(false); } });
}
})();
