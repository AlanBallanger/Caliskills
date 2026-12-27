// Effets de réussite : éclats, ondes et confettis dessinés sur un calque au-dessus de l'app, qui disparaît une fois fini.
let cv = null, cx = null, raf = 0, bits = [], last = 0;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
function open() {
  if (!cv) { cv = document.createElement('canvas'); cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true'); cx = cv.getContext('2d'); }
  if (!cv.isConnected) document.body.append(cv);
  const r = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(innerWidth * r) || cv.height !== Math.round(innerHeight * r)) { cv.width = Math.round(innerWidth * r); cv.height = Math.round(innerHeight * r); }
  cx.setTransform(r, 0, 0, r, 0, 0);
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
}
function tick(now) {
  const dt = Math.min(.04, (now - last) / 1000); last = now;
  cx.clearRect(0, 0, innerWidth, innerHeight);
  bits = bits.filter(b => (b.t += dt) < b.life);
  for (const b of bits) {
    if (b.t < 0) continue;
    const u = b.t / b.life;
    if (b.ring) {
      const e = 1 - Math.pow(1 - u, 3);
      cx.globalAlpha = 1 - u; cx.strokeStyle = b.c; cx.lineWidth = b.w * (1 - u) + .5;
      cx.beginPath(); cx.arc(b.x, b.y, b.r0 + (b.r1 - b.r0) * e, 0, 7); cx.stroke(); continue;
    }
    const k = Math.exp(-b.drag * dt); b.vx *= k; b.vy = b.vy * k + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt;
    cx.globalAlpha = u > .7 ? (1 - u) / .3 : 1; cx.fillStyle = b.c;
    cx.save(); cx.translate(b.x, b.y); cx.rotate(b.a);
    if (b.dot) { cx.beginPath(); cx.arc(0, 0, b.s * (1 - u * .6), 0, 7); cx.fill(); }
    else { cx.scale(1, Math.cos(b.t * b.flip)); cx.fillRect(-b.s, -b.s * .6, b.s * 2, b.s * 1.2); }   // confetti qui se retourne en tombant
    cx.restore();
  }
  cx.globalAlpha = 1;
  if (bits.length) raf = requestAnimationFrame(tick); else { raf = 0; cv.remove(); }
}
export const ring = (x, y, r1, c, { r0 = 10, w = 7, wait = 0, life = .7 } = {}) => { if (calm()) return; bits.push({ ring: 1, x, y, r0, r1, c, w, t: -wait, life }); open(); };
export function burst(x, y, colors, { n = 26, power = 420, wait = 0, confetti = false } = {}) {
  if (calm()) return;
  for (let i = 0; i < n; i++) {
    const a = confetti ? rnd(-Math.PI, 0) : i / n * 2 * Math.PI + rnd(-.15, .15), v = power * rnd(.45, 1);
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (confetti ? power * .35 : 60), g: confetti ? 620 : 520, drag: confetti ? 1.7 : 2.4, a: rnd(0, 6), spin: rnd(-7, 7), flip: rnd(6, 13), s: rnd(3, confetti ? 6 : 5), dot: !confetti && i % 2 === 0, c: pick(colors), t: -wait, life: confetti ? rnd(1.5, 2.3) : rnd(.6, 1) });
  }
  open();
}
// Grand mot qui claque au-dessus de la figure quand un skill est maîtrisé.
export function stamp(html, y) {
  document.querySelector('.stamp')?.remove();
  const e = document.createElement('div'); e.className = 'stamp'; e.setAttribute('role', 'status'); e.style.top = y + 'px'; e.innerHTML = html;
  document.body.append(e); setTimeout(() => e.remove(), 2300);
}
