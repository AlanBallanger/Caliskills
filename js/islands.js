// Îlots de la carte : chaque famille est un îlot aux bords souples, avec son étiquette en haut.
// Tout est en unités accueil. Un membre = { x, y, r, w, h } : son rond, et la boîte de son nom juste dessous.
export const PILL_F = 5.8, PILL_H = 10.5, MARGIN = 5.2;
// largeur du nom, estimée par type de lettre (la même ici et dans le calcul de la disposition)
export const textW = s => [...s].reduce((t, c) => t + (/[ilj.,' ]/.test(c) ? .28 : /[ftr-]/.test(c) ? .39 : /[mwMW]/.test(c) ? .9 : /[A-Z]/.test(c) ? .69 : .59), 0);
export const pillW = name => textW(name) * PILL_F + PILL_H * 1.7;
const LF = { big: 3.25, mid: 2.17, small: 1.56 };
export const member = (id, x, y, r, cls, lines) => ({ id, x, y, r, w: Math.max(...lines.map(l => l.length)) * LF[cls] * .57, h: LF[cls] * (lines.length * 1.1 + .35) });
export const nameBox = m => [m.x - m.w / 2, m.y + m.r, m.x + m.w / 2, m.y + m.r + m.h];
const boxDist = (x, y, b) => { const dx = Math.max(b[0] - x, x - b[2]), dy = Math.max(b[1] - y, y - b[3]); return dx > 0 || dy > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.max(dx, dy); };
const segDist = (x, y, s) => { const vx = s[2] - s[0], vy = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (y - s[1]) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(x - s[0] - t * vx, y - s[1] - t * vy); };

// Place de l'étiquette : posée sur le haut de l'îlot, plutôt à gauche, dans un creux s'il y en a un.
export function pillSpot(ms, name) {
  const w = pillW(name), x0 = Math.min(...ms.map(m => m.x - m.r)), x1 = Math.max(...ms.map(m => m.x + m.r)), y0 = Math.min(...ms.map(m => m.y - m.r)), y1 = Math.max(...ms.map(m => m.y + m.r));
  const lo = Math.min(x0 - 1, (x0 + x1 - w) / 2), hi = Math.max(x1 - w, (x0 + x1 - w) / 2), hit = (x, y) => ms.some(m => boxDist(m.x, m.y, [x, y, x + w, y + PILL_H]) < m.r + 1.2 || (nameBox(m)[0] < x + w + 1 && nameBox(m)[2] > x - 1 && nameBox(m)[1] < y + PILL_H + 1 && nameBox(m)[3] > y - 1));
  let best = null;
  for (let x = lo; x <= hi + .01; x += 1.5) {
    let y = y0 - PILL_H - 2; while (y < y0 + (y1 - y0) * .3 && !hit(x, y + 1)) y += 1;
    const sc = y - .22 * (x - lo); if (!best || sc > best.sc) best = { sc, x, y };
  }
  return { x: best.x, y: best.y, w, h: PILL_H };
}
// Contour : tout ce que l'îlot contient, réuni en une forme lisse (union douce), avec une marge.
export function shapes(ms, pill) {
  const segs = [], inT = new Set([0]);
  while (inT.size < ms.length) {   // un bras relie les membres éloignés : l'îlot reste d'un seul tenant
    let b = null; for (const i of inT) for (let j = 0; j < ms.length; j++) if (!inT.has(j)) { const d = Math.hypot(ms[i].x - ms[j].x, ms[i].y - ms[j].y) - ms[i].r - ms[j].r; if (!b || d < b.d) b = { d, i, j }; }
    inT.add(b.j); segs.push([ms[b.i].x, ms[b.i].y, ms[b.j].x, ms[b.j].y]);
  }
  const boxes = ms.map(nameBox);
  if (pill) {
    const px = pill.x + pill.w / 2, py = pill.y + pill.h / 2, n = ms.reduce((a, m) => Math.hypot(m.x - px, m.y - py) - m.r < Math.hypot(a.x - px, a.y - py) - a.r ? m : a);
    boxes.push([pill.x, pill.y, pill.x + pill.w, pill.y + pill.h]); segs.push([px, py, n.x, n.y]);
  }
  return { ms, boxes, segs };
}
const K = 3.2;
export function field(s, x, y) {
  let t = 0; const add = d => { if (d < 40) t += Math.exp(-d / K); };
  for (const m of s.ms) add(Math.hypot(x - m.x, y - m.y) - m.r);
  for (const b of s.boxes) add(boxDist(x, y, b) + .8);
  for (const g of s.segs) add(segDist(x, y, g) - 2);
  return (t ? -K * Math.log(t) : 40) - MARGIN;
}
export function outline(s) {
  const st = 2.5, all = s.ms.map(m => [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r]).concat(s.boxes), P = 22;
  const x0 = Math.min(...all.map(b => b[0])) - P, y0 = Math.min(...all.map(b => b[1])) - P, nx = Math.ceil((Math.max(...all.map(b => b[2])) + P - x0) / st), ny = Math.ceil((Math.max(...all.map(b => b[3])) + P - y0) / st);
  const v = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(field(s, x0 + i * st, y0 + j * st));
  const at = (i, j) => v[j * (nx + 1) + i], next = {}, pts = {};
  // carrés marchants : arêtes orientées, l'intérieur toujours du même côté, puis on suit la plus longue boucle
  const H = (i, j) => { const k = `h${i},${j}`; pts[k] ||= [x0 + (i + at(i, j) / (at(i, j) - at(i + 1, j))) * st, y0 + j * st]; return k; }, V = (i, j) => { const k = `v${i},${j}`; pts[k] ||= [x0 + i * st, y0 + (j + at(i, j) / (at(i, j) - at(i, j + 1))) * st]; return k; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [at(i, j) < 0, at(i + 1, j) < 0, at(i + 1, j + 1) < 0, at(i, j + 1) < 0], e = [() => H(i, j), () => V(i + 1, j), () => H(i, j + 1), () => V(i, j)], ins = [], outs = [];
    for (let q = 0; q < 4; q++) { const a = c[q], b = c[(q + 1) % 4]; if (a && !b) outs.push(q); if (!a && b) ins.push(q); }
    outs.forEach(q => { const t = ins.slice().sort((a, b) => ((a - q + 4) % 4) - ((b - q + 4) % 4)).pop(); next[e[q]()] = e[t](); });
  }
  const seen = new Set(); let best = [], area = -1;
  for (const k0 in next) {
    if (seen.has(k0)) continue; const loop = []; let k = k0; while (k && !seen.has(k)) { seen.add(k); loop.push(pts[k]); k = next[k]; }
    const a = Math.abs(loop.reduce((t, p, i) => { const q = loop[(i + 1) % loop.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)); if (a > area) { area = a; best = loop; }
  }
  // lissage, puis un point tous les 5 : la courbe reste souple et légère
  for (let it = 0; it < 6; it++) best = best.map((p, i) => { const a = best[(i + best.length - 1) % best.length], b = best[(i + 1) % best.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  const out = [best[0]]; best.forEach(p => { const l = out[out.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 5) out.push(p); });
  if (out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 2.5) out.pop();
  return out;
}
