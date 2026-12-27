// Effets de réussite, dessinés en lumière sur un calque au-dessus de l'app, qui disparaît une fois fini.
let cv = null, cx = null, raf = 0, bits = [], last = 0;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const soft = {};   // point lumineux doux, une image par couleur
function glow(c) {
  if (soft[c]) return soft[c];
  const g = document.createElement('canvas'); g.width = g.height = 64; const x = g.getContext('2d'), f = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, '#fff'); f.addColorStop(.16, c); f.addColorStop(.42, c + '50'); f.addColorStop(1, c + '00');
  x.fillStyle = f; x.fillRect(0, 0, 64, 64); return soft[c] = g;
}
function open() {
  if (!cv) { cv = document.createElement('canvas'); cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true'); cx = cv.getContext('2d'); }
  if (!cv.isConnected) document.body.append(cv);
  const r = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== Math.round(innerWidth * r) || cv.height !== Math.round(innerHeight * r)) { cv.width = Math.round(innerWidth * r); cv.height = Math.round(innerHeight * r); }
  cx.setTransform(r, 0, 0, r, 0, 0);
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
}
const at = (b, u) => { const v = 1 - u; return [v * v * b.x0 + 2 * v * u * b.x1 + u * u * b.x2, v * v * b.y0 + 2 * v * u * b.y1 + u * u * b.y2]; };
function tick(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  cx.clearRect(0, 0, innerWidth, innerHeight); cx.globalCompositeOperation = 'lighter';
  bits = bits.filter(b => (b.t += dt) < b.life);
  for (const b of bits) {
    if (b.t < 0) continue;
    const u = b.t / b.life;
    if (b.beam) {
      // filet de lumière : la tête accélère vers la figure, la traîne s'affine derrière elle
      const h = u * u * (3 - 2 * u), q = Math.max(0, h - .55 * Math.sin(Math.PI * Math.min(1, u * 1.05)));
      let p = at(b, q); cx.strokeStyle = b.c; cx.lineCap = 'round';
      for (let i = 1; i <= 18; i++) { const n = at(b, q + (h - q) * i / 18), k = i / 18; cx.globalAlpha = k * k * .9; cx.lineWidth = b.w * k + .2; cx.beginPath(); cx.moveTo(...p); cx.lineTo(...n); cx.stroke(); p = n; }
      const s = b.w * 5; cx.globalAlpha = Math.min(1, (1 - u) * 5); cx.drawImage(glow(b.c), p[0] - s / 2, p[1] - s / 2, s, s); continue;
    }
    // poussière de lumière : monte lentement, tangue, s'éteint
    const X = b.x + Math.sin(b.t * b.f + b.p) * b.sway, Y = b.y - b.v * (b.t - .25 * b.t * u), s = b.s;
    cx.globalAlpha = Math.sin(Math.PI * u) * b.o; cx.drawImage(glow(b.c), X - s / 2, Y - s / 2, s, s);
  }
  cx.globalAlpha = 1;
  if (bits.length) raf = requestAnimationFrame(tick); else { raf = 0; cv.remove(); }
}
// Filets de lumière du bouton (x, y) vers la figure (X, Y). `life` : durée du trajet.
export function beams(x, y, X, Y, c, { n = 5, life = .6, spread = 90 } = {}) {
  if (calm()) return;
  for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) * 2 - 1 : 0; bits.push({ beam: 1, x0: x + k * 14, y0: y, x1: (x + X) / 2 + k * spread * 1.6, y1: (y + Y) / 2 + rnd(-20, 40), x2: X + k * spread * .18, y2: Y + rnd(-14, 14), w: rnd(1.2, 2.4), c, t: -Math.abs(k) * .09, life: life - Math.abs(k) * .04 }); }
  open();
}
// Poussière de lumière autour de la figure.
export function dust(x, y, w, h, c, { n = 26, wait = 0 } = {}) {
  if (calm()) return;
  for (let i = 0; i < n; i++) { const d = Math.random(); bits.push({ x: x + rnd(-w, w), y: y + rnd(-h * .4, h), v: 16 + 34 * d, s: d > .86 ? rnd(26, 44) : rnd(5, 13), o: d > .86 ? .28 : rnd(.5, 1), sway: rnd(4, 14), f: rnd(.8, 1.8), p: rnd(0, 6), c, t: -wait - rnd(0, .9), life: rnd(1.5, 2.6) }); }
  open();
}
// Tout s'éteint (fiche fermée pendant l'effet).
export const hush = () => { bits = []; document.querySelector('.crown')?.remove(); };
// Le mot se révèle au-dessus de la figure quand un skill est maîtrisé.
export function crown(text, y) {
  document.querySelector('.crown')?.remove();
  const e = document.createElement('div'); e.className = 'crown'; e.setAttribute('role', 'status'); e.style.top = y + 'px'; e.innerHTML = `<b>${text}</b><i></i>`;
  document.body.append(e); setTimeout(() => e.remove(), 3300);
}
