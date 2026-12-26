// Forme des sous-catégories : des îlots souples dessinés autour des skills, là où ils sont (rien n'est déplacé).
// Unités accueil. Un membre = { x, y, r }. Deux îlots voisins se partagent le vide à mi-chemin, avec un petit écart.
export const PILL_F = 4.6, PILL_H = 8.4;
const MARGIN = 6.5, GAP = 1.2, K = 2.8, ST = 2.5;
// largeur du nom, estimée par type de lettre
const textW = s => [...s].reduce((t, c) => t + (/[ilj.,' ]/.test(c) ? .28 : /[ftr-]/.test(c) ? .39 : /[mwMW]/.test(c) ? .9 : /[A-Z]/.test(c) ? .69 : .59), 0);
const pillW = name => textW(name) * PILL_F + PILL_H * 1.7;
const boxDist = (x, y, b) => { const dx = Math.max(b[0] - x, x - b[2]), dy = Math.max(b[1] - y, y - b[3]); return dx > 0 || dy > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.max(dx, dy); };
const segDist = (x, y, s) => { const vx = s[2] - s[0], vy = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (y - s[1]) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(x - s[0] - t * vx, y - s[1] - t * vy); };
// distance signée au bord de la catégorie (négative dedans)
const polyDist = (x, y, P) => { let d = 1e9, c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; d = Math.min(d, segDist(x, y, [a[0], a[1], b[0], b[1]])); if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c ? -d : d; };

const inside = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const near = (ms, x, y) => { let d = 1e9; for (const m of ms) d = Math.min(d, Math.hypot(x - m.x, y - m.y) - m.r); return d; };

export function regionIslands(groups, poly) {
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), x0 = Math.min(...xs) - ST * 2, y0 = Math.min(...ys) - ST * 2, nx = Math.ceil((Math.max(...xs) + ST * 2 - x0) / ST), ny = Math.ceil((Math.max(...ys) + ST * 2 - y0) / ST);
  const N = (nx + 1) * (ny + 1), edge = new Float32Array(N); for (let q = 0; q < N; q++) edge[q] = polyDist(x0 + q % (nx + 1) * ST, y0 + Math.floor(q / (nx + 1)) * ST, poly) + 2.5;
  const G = groups.map(g => ({ g, ms: g.ms.slice(), dirty: true, D: new Float32Array(N), C: new Float32Array(N) }));
  const all = groups.flatMap(g => g.ms);
  for (let pass = 0; pass < 6; pass++) {
    G.forEach(o => {
      if (!o.dirty) return; const ms = o.ms, inT = new Set([0]), segs = [];   // bras entre membres voisins : l'îlot reste d'un seul tenant quand la place est libre
      while (inT.size < ms.length) { let b = null; for (const i of inT) for (let j = 0; j < ms.length; j++) if (!inT.has(j)) { const d = Math.hypot(ms[i].x - ms[j].x, ms[i].y - ms[j].y) - ms[i].r - ms[j].r; if (!b || d < b.d) b = { d, i, j }; } inT.add(b.j); segs.push([ms[b.i].x, ms[b.i].y, ms[b.j].x, ms[b.j].y]); }
      for (let q = 0; q < N; q++) {
        if (edge[q] > 6) { o.D[q] = o.C[q] = 26; continue; }
        const x = x0 + q % (nx + 1) * ST, y = y0 + Math.floor(q / (nx + 1)) * ST; let t = 0, c = 0;
        for (const m of ms) { const v = Math.hypot(x - m.x, y - m.y) - m.r; if (v < 40) { t += Math.exp(-v / K); c += Math.exp(-v / 1.6); } }
        for (const s of segs) { const v = segDist(x, y, s); if (v < 26) t += Math.exp(-v / K); }
        o.D[q] = t ? -K * Math.log(t) : 26; o.C[q] = c ? -1.6 * Math.log(c) : 40;
      }
    });
    G.forEach((o, a) => {
      const F = new Float32Array(N);
      for (let q = 0; q < N; q++) { let u = 1e9; for (let b = 0; b < G.length; b++) if (b !== a && G[b].C[q] < u) u = G[b].C[q]; let t = 0; for (const l of [o.D[q] - MARGIN, (o.C[q] - u) / 2 + GAP, edge[q]]) t += Math.exp(Math.min(40, l) * 1.3); F[q] = Math.log(t) / 1.3; }
      const L = loops(F, nx, ny, x0, y0).sort((p, q) => Math.abs(q.area) - Math.abs(p.area)), s = Math.sign(L[0]?.area || 1);
      o.outer = L.filter(l => l.area * s > 0); o.holes = L.filter(l => l.area * s < 0); o.F = F; o.dirty = false;
      o.outer.forEach(l => { l.ms = o.ms.filter(m => inside(m.x, m.y, l.pts)); });
      o.outer.sort((p, q) => q.ms.length - p.ms.length);
    });
    // un ou deux skills perdus au milieu d'une autre famille ne font pas un îlot à eux seuls : ils restent posés sur l'îlot voisin
    let moved = false;
    G.forEach(o => o.outer.slice(1).forEach(l => { if (l.ms.length && l.ms.length <= 2 && pass < 5) l.ms.forEach(m => {
      const to = G.filter(b => b !== o).map(b => [near(b.ms, m.x, m.y), b]).sort((p, q) => p[0] - q[0])[0]; if (to[0] > 14) return;
      o.ms = o.ms.filter(v => v !== m); to[1].ms.push(m); o.dirty = to[1].dirty = moved = true;
    }); }));
    if (!moved) break;
  }
  const placed = [], size = o => Math.abs(o.outer[0]?.area || 0);
  G.slice().sort((a, b) => size(a) - size(b)).forEach(o => {   // étiquettes : les petits îlots choisissent d'abord
    const w = pillW(o.g.name), h = PILL_H, P = o.outer[0].pts, X = P.map(p => p[0]), Y = P.map(p => p[1]), top = Math.min(...Y), left = Math.min(...X); let best = null;
    const at = (F, x, y) => { const i = Math.round((x - x0) / ST), j = Math.round((y - y0) / ST); return i < 0 || j < 0 || i > nx || j > ny ? 40 : F[j * (nx + 1) + i]; };
    for (let y = top - h * .6; y <= Math.max(...Y) - h * .4; y += 2) for (let x = left - w * .3; x <= Math.max(...X) - w * .7; x += 2.5) {
      const b = [x, y, x + w, y + h]; let c = (y - top) * .05 + (x - left) * .01;
      if (!inside(x + w / 2, y + h / 2, P)) continue;
      for (const m of all) { const d = boxDist(m.x, m.y, b) - m.r; if (d < .8) c += (.8 - d) * (m.big ? 4 : 2); }
      for (const p of placed) { const ox = Math.min(b[2], p[2]) - Math.max(b[0], p[0]) + 5, oy = Math.min(b[3], p[3]) - Math.max(b[1], p[1]) + 4; if (ox > 0 && oy > 0) c += 40 + ox * oy; }
      for (const px of [0, .25, .5, .75, 1]) for (const py of [0, 1]) { const X1 = x + w * px, Y1 = y + h * py; if (at(o.F, X1, Y1) > 0) c += at(edge, X1, Y1) > 0 ? 6 : G.some(b2 => b2 !== o && at(b2.F, X1, Y1) < 0) ? 2.5 : .6; }
      if (!best || c < best.c) best = { c, b };
    }
    o.box = best ? best.b : [X[0], Y[0], X[0] + w, Y[0] + h]; placed.push(o.box);
  });
  return G.map(o => ({ ...o.g, box: o.box, area: size(o), loops: o.outer.filter(l => l.ms.length).concat(o.holes.filter(l => Math.abs(l.area) > 160 && !o.ms.some(m => inside(m.x, m.y, l.pts)))).map(l => l.pts) })).sort((a, b) => b.area - a.area);
}
// Contours (carrés marchants), lissés, un point tous les 4 environ.
function loops(v, nx, ny, x0, y0) {
  const at = (i, j) => v[j * (nx + 1) + i], next = {}, pts = {};
  const H = (i, j) => { const k = `h${i},${j}`; pts[k] ||= [x0 + (i + at(i, j) / (at(i, j) - at(i + 1, j))) * ST, y0 + j * ST]; return k; }, V = (i, j) => { const k = `v${i},${j}`; pts[k] ||= [x0 + i * ST, y0 + (j + at(i, j) / (at(i, j) - at(i, j + 1))) * ST]; return k; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [at(i, j) < 0, at(i + 1, j) < 0, at(i + 1, j + 1) < 0, at(i, j + 1) < 0]; if (c[0] === c[1] && c[1] === c[2] && c[2] === c[3]) continue;
    const e = [() => H(i, j), () => V(i + 1, j), () => H(i, j + 1), () => V(i, j)], ins = [], outs = [];
    for (let q = 0; q < 4; q++) { const a = c[q], b = c[(q + 1) % 4]; if (a && !b) outs.push(q); if (!a && b) ins.push(q); }
    outs.forEach(q => { const t = ins.slice().sort((a, b) => ((a - q + 4) % 4) - ((b - q + 4) % 4)).pop(); next[e[q]()] = e[t](); });
  }
  const seen = new Set(), out = [];
  for (const k0 in next) {
    if (seen.has(k0)) continue; let l = [], k = k0; while (k && !seen.has(k)) { seen.add(k); l.push(pts[k]); k = next[k]; }
    const area = l.reduce((t, p, i) => { const q = l[(i + 1) % l.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
    for (let it = 0; it < 6; it++) l = l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    const o = [l[0]]; l.forEach(p => { const e = o[o.length - 1]; if (Math.hypot(p[0] - e[0], p[1] - e[1]) >= 4) o.push(p); });
    if (o.length > 4) out.push({ area, pts: o });
  }
  return out;
}
