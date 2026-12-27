// Forme des sous-catégories : des îlots souples dessinés autour des skills, là où ils sont (rien n'est déplacé).
// Unités accueil. Un membre = { x, y, r }. Deux îlots voisins ont exactement la même frontière.
import { FAMILY_FR } from './names.js';
export const PILL_F = 4.6, PILL_H = 8.4;
// Règle du tracé :
//   1. une marge constante (M) autour de chaque skill, et MN autour de son nom ;
//   2. chaque famille est enveloppée d'une seule courbe tendue (creux de rayon R au moins) ; là où deux enveloppes se croisent, chaque point va au skill le plus proche ;
//   3. un vide enfermé entre plusieurs familles, ou plus étroit que 2 × SEAM, est partagé entre elles ; pas d'angle sur le bord extérieur ;
//   4. le bord extérieur ignore les creux : c'est l'enveloppe bombée de tous les skills de la catégorie (arcs de rayon ROUND × sa taille), coupée au bord de la catégorie ;
//   5. deux familles qui se touchent partagent une seule et même frontière.
const M = 5.4, MN = 2.2, R = 90, SEAM = 24, SOFT = 6, BLUR = 26, CLEAR = 3.2, ROUND = 1.25, ST = 1;
// largeur du nom, estimée par type de lettre
export const textW = s => [...s].reduce((t, c) => t + (/[ilj.,' ]/.test(c) ? .28 : /[ftr-]/.test(c) ? .39 : /[mwMW]/.test(c) ? .9 : /[A-Z]/.test(c) ? .69 : .59), 0);
const pillW = name => Math.max(textW(name), textW(FAMILY_FR[name] || '')) * PILL_F + PILL_H * 1.7;
const boxDist = (x, y, b) => { const dx = Math.max(b[0] - x, x - b[2]), dy = Math.max(b[1] - y, y - b[3]); return dx > 0 || dy > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) : Math.max(dx, dy); };
const segDist = (x, y, s) => { const vx = s[2] - s[0], vy = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * vx + (y - s[1]) * vy) / (vx * vx + vy * vy || 1))); return Math.hypot(x - s[0] - t * vx, y - s[1] - t * vy); };
// distance signée au bord de la catégorie (négative dedans)
const polyDist = (x, y, P) => { let d = 1e9, c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; d = Math.min(d, segDist(x, y, [a[0], a[1], b[0], b[1]])); if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c ? -d : d; };

const inside = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
// Distance de chaque case à la case marquée la plus proche (Felzenszwalb).
const distTo = (test, W, H) => {
  const N = W * H, g = new Float64Array(N); for (let q = 0; q < N; q++) g[q] = test(q) ? 0 : 1e9;
  const n = Math.max(W, H), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const line = (o, s, len) => {
    for (let i = 0; i < len; i++) f[i] = g[o + i * s];
    let k = 0; v[0] = 0; z[0] = -1e18; z[1] = 1e18;
    for (let i = 1; i < len; i++) { let x; while ((x = ((f[i] + i * i) - (f[v[k]] + v[k] * v[k])) / (2 * i - 2 * v[k])) <= z[k]) k--; v[++k] = i; z[k] = x; z[k + 1] = 1e18; }
    k = 0; for (let i = 0; i < len; i++) { while (z[k + 1] < i) k++; g[o + i * s] = (i - v[k]) ** 2 + f[v[k]]; }
  };
  for (let i = 0; i < W; i++) line(i, W, H); for (let j = 0; j < H; j++) line(j * W, 1, W);
  const out = new Float32Array(N); for (let q = 0; q < N; q++) out[q] = Math.sqrt(g[q]) * ST; return out;
};
const cross = (a, b) => { const o = (px, py, qx, qy, rx, ry) => Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px)); return o(a[0], a[1], a[2], a[3], b[0], b[1]) !== o(a[0], a[1], a[2], a[3], b[2], b[3]) && o(b[0], b[1], b[2], b[3], a[0], a[1]) !== o(b[0], b[1], b[2], b[3], a[2], a[3]); };

export function regionIslands(groups, poly) {
  const all = groups.flatMap((g, a) => g.ms.map(m => ({ ...m, a }))), pad = R + 6, bx = all.map(m => m.x).concat(poly.map(p => p[0])), by = all.map(m => m.y).concat(poly.map(p => p[1]));
  const x0 = Math.min(...bx) - pad, y0 = Math.min(...by) - pad, W = Math.ceil((Math.max(...bx) + pad - x0) / ST) + 1, H = Math.ceil((Math.max(...by) + pad - y0) / ST) + 1, N = W * H, nx = W - 1, ny = H - 1;
  // bras : du plus court au plus long, sans jamais passer sur un skill ni croiser le bras d'une autre famille
  const pairs = [], root = all.map((_, i) => i), find = i => root[i] === i ? i : (root[i] = find(root[i])), arms = [];
  all.forEach((m, i) => { for (let j = i + 1; j < all.length; j++) if (all[j].a === m.a) pairs.push([Math.hypot(m.x - all[j].x, m.y - all[j].y) - m.r - all[j].r, i, j]); });
  pairs.sort((p, q) => p[0] - q[0]).forEach(([, i, j]) => {
    if (find(i) === find(j)) return; const m = all[i], n = all[j], s = [m.x, m.y, n.x, n.y];
    if (all.some(o => o.a !== m.a && segDist(o.x, o.y, s) < o.r + CLEAR) || arms.some(q => q.a !== m.a && (cross(q.s, s) || [[s[0], s[1]], [s[2], s[3]]].some(p => segDist(p[0], p[1], q.s) < CLEAR) || [[q.s[0], q.s[1]], [q.s[2], q.s[3]]].some(p => segDist(p[0], p[1], s) < CLEAR)))) return;
    root[find(i)] = find(j); arms.push({ a: m.a, s });
  });
  const stamp = (F, b, far, d) => { const i0 = Math.max(0, Math.floor((b[0] - far - x0) / ST)), i1 = Math.min(nx, Math.ceil((b[2] + far - x0) / ST)), j0 = Math.max(0, Math.floor((b[1] - far - y0) / ST)), j1 = Math.min(ny, Math.ceil((b[3] + far - y0) / ST)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = d(x0 + i * ST, y0 + j * ST), q = j * W + i; if (v < F[q]) F[q] = v; } };
  const FAR = 95, G = groups.map((g, a) => {
    const D = new Float32Array(N).fill(FAR), A = new Float32Array(N).fill(FAR), T = new Float32Array(N).fill(FAR);   // skills ; skills et bras ; noms
    g.ms.forEach(m => { stamp(D, [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r], FAR, (x, y) => Math.hypot(x - m.x, y - m.y) - m.r); const b = [m.x - m.w / 2, m.y + m.r, m.x + m.w / 2, m.y + m.r + m.h]; stamp(T, b, 14, (x, y) => boxDist(x, y, b)); });
    A.set(D); arms.filter(q => q.a === a).forEach(({ s }) => stamp(A, [Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3])], FAR, (x, y) => segDist(x, y, s)));
    return { g, D, A, T, ms: g.ms };
  });
  const edge = new Float32Array(N); for (let q = 0; q < N; q++) edge[q] = polyDist(x0 + q % W * ST, y0 + Math.floor(q / W) * ST, poly) + 1.5;
  // 1. territoire commun : chaque famille avec ses creux arrondis, puis les interstices étroits entre voisines sont comblés
  const w = W, h = H, some = f => { const u = new Uint8Array(N); for (let q = 0; q < N; q++) u[q] = f(q) ? 1 : 0; return u; };
  const grow = (u, r) => { const d = distTo(q => u[q], w, h); return some(q => d[q] <= r); }, shrink = (u, r) => { const d = distTo(q => !u[q], w, h); return some(q => d[q] > r); }, close = (u, r) => shrink(grow(u, r), r);
  let U = new Uint8Array(N); G.forEach(o => { o.env = close(some(q => o.A[q] <= M || o.T[q] <= MN), R); for (let q = 0; q < N; q++) U[q] |= o.env[q]; });
  U = bulge(close(U, SEAM), w, h); for (let q = 0; q < N; q++) if (edge[q] > 0) U[q] = 0; U = grow(shrink(U, SOFT), SOFT);
  // 2. chaque point va à la famille la plus proche ; -1 = hors de tout îlot
  const near = new Int16Array(N), lab = new Int16Array(N);
  for (let q = 0; q < N; q++) { let k = -1; for (const own of [1, 0]) if (k < 0) for (let b = 0; b < G.length; b++) if ((!own || G[b].env[q]) && (k < 0 || G[b].A[q] < G[k].A[q])) k = b; near[q] = k; lab[q] = U[q] || G[k].D[q] < .7 ? k : -1; }
  tidy(lab, near, all, w, h, (x, y) => Math.round((y - y0) / ST) * w + Math.round((x - x0) / ST));
  // 3. lissage commun : toutes les familles sont adoucies ensemble, leurs frontières restent donc confondues
  const soft = u => { for (let it = 0; it < BLUR; it++) { const v = new Float32Array(N); for (let q = 1; q < N - 1; q++) v[q] = (u[q - 1] + 2 * u[q] + u[q + 1]) / 4; for (let q = w; q < N - w; q++) u[q] = (v[q - w] + 2 * v[q] + v[q + w]) / 4; } return u; };
  const val = [...G, null].map((o, a) => soft(Float32Array.from(lab, l => l === (o ? a : -1) ? 1 : 0)));
  G.forEach((o, a) => { for (let q = 0; q < N; q++) if (o.D[q] < 1.2 && near[q] === a) val[a][q] = Math.max(val[a][q], 1.5 - .4 * Math.max(0, o.D[q])); });   // un skill reste entier chez lui
  for (let q = 0; q < N; q++) { let k = G.length; for (let b = 0; b < G.length; b++) if (val[b][q] > val[k][q]) k = b; lab[q] = k; }
  // 4. contours
  const lines = borders(lab, val, w, h, x0, y0);
  G.forEach((o, a) => {
    const L = lines(a).sort((p, q) => Math.abs(q.area) - Math.abs(p.area)), s = Math.sign(L[0]?.area || 1);
    o.at = (x, y) => { const i = Math.round((x - x0) / ST), j = Math.round((y - y0) / ST); return i < 0 || j < 0 || i >= w || j >= h ? 40 : lab[j * w + i] === a ? -1 : 1; };
    o.outer = L.filter(l => l.area * s > 0); o.holes = L.filter(l => l.area * s < 0 && all.some(m => m.a !== a && inside(m.x, m.y, l.pts)));
    o.outer.forEach(l => { l.ms = o.ms.filter(m => inside(m.x, m.y, l.pts)); }); o.outer.sort((p, q) => q.ms.length - p.ms.length);
  });
  const placed = [], size = o => Math.abs(o.outer[0]?.area || 0);
  G.slice().sort((a, b) => size(a) - size(b)).forEach(o => {   // étiquettes : les petits îlots choisissent d'abord
    const w = pillW(o.g.name), h = PILL_H, P = o.outer[0].pts, X = P.map(p => p[0]), Y = P.map(p => p[1]), top = Math.min(...Y), left = Math.min(...X); let best = null;
    const at = (F, x, y) => { const i = Math.round((x - x0) / ST), j = Math.round((y - y0) / ST); return i < 0 || j < 0 || i > nx || j > ny ? 40 : F[j * (nx + 1) + i]; };
    for (let y = top - h * .6; y <= Math.max(...Y) - h * .4; y += 2) for (let x = left - w * .3; x <= Math.max(...X) - w * .7; x += 2.5) {
      const b = [x, y, x + w, y + h]; let c = (y - top) * .05 + (x - left) * .01;
      if (!inside(x + w / 2, y + h / 2, P)) continue;
      for (const m of all) { const d = boxDist(m.x, m.y, b) - m.r; if (d < .8) c += (.8 - d) * (m.big ? 4 : 2); }
      for (const p of placed) { const ox = Math.min(b[2], p[2]) - Math.max(b[0], p[0]) + 5, oy = Math.min(b[3], p[3]) - Math.max(b[1], p[1]) + 4; if (ox > 0 && oy > 0) c += 40 + ox * oy; }
      for (const px of [0, .25, .5, .75, 1]) for (const py of [0, 1]) { const X1 = x + w * px, Y1 = y + h * py; if (o.at(X1, Y1) > 0) c += at(edge, X1, Y1) > 0 ? 20 : G.some(b2 => b2 !== o && b2.at(X1, Y1) < 0) ? 2.5 : .6; }
      if (!best || c < best.c) best = { c, b };
    }
    o.box = best ? best.b : [X[0], Y[0], X[0] + w, Y[0] + h]; placed.push(o.box);
  });
  return G.map(o => ({ ...o.g, box: o.box, area: size(o), loops: o.outer.filter(l => l.ms.length).concat(o.holes).map(l => l.pts) })).sort((a, b) => b.area - a.area);
}
// Enveloppe bombée : tout point contenu dans chacun des disques de rayon rho qui couvrent la forme. Aucun creux, et des arcs au lieu de lignes droites.
function bulge(u, w, h) {
  const rim = [];   // premières et dernières cases de chaque ligne : elles suffisent à décrire l'enveloppe
  for (let j = 0; j < h; j++) { let a = -1, b = -1; for (let i = 0; i < w; i++) if (u[j * w + i]) { if (a < 0) a = i; b = i; } if (a >= 0) { rim.push([a, j]); if (b > a) rim.push([b, j]); } }
  if (rim.length < 3) return u;
  const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const hull = P => { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = Q => { const o = []; for (const p of Q) { while (o.length > 1 && turn(o[o.length - 2], o[o.length - 1], p) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return half(P).concat(half(P.reverse())); };
  const far = (P, x, y) => { let d = 0; for (const p of P) d = Math.max(d, (p[0] - x) ** 2 + (p[1] - y) ** 2); return d; };
  const within = (P, x, y, r2) => { for (const p of P) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 > r2) return false; return true; };
  const H = hull(rim); let c = [0, 0]; H.forEach(p => { c[0] += p[0] / H.length; c[1] += p[1] / H.length; });
  for (let n = 1; n < 400; n++) { let f = H[0], d = -1; for (const p of H) { const e = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2; if (e > d) { d = e; f = p; } } c = [c[0] + (f[0] - c[0]) / (n + 1), c[1] + (f[1] - c[1]) / (n + 1)]; }   // plus petit cercle qui contient tout
  const small = Math.sqrt(far(H, ...c)), rho = small * ROUND, C = [], m = Math.ceil(rho);
  for (let y = Math.floor(c[1] - m); y <= c[1] + m; y++) { let a = null, b = null; for (let x = Math.floor(c[0] - m); x <= c[0] + m; x++) if (within(H, x, y, rho * rho)) { if (a === null) a = x; b = x; } if (a !== null) C.push([a, y], [b, y]); }
  const K = hull(C), v = new Uint8Array(w * h);
  for (let q = 0; q < v.length; q++) v[q] = u[q] || within(K, q % w, Math.floor(q / w), rho * rho) ? 1 : 0;
  return v;
}
// Morceaux sans skill rendus à la voisine, trous comblés.
function tidy(lab, near, all, w, h, cell) {
  const N = w * h, home = new Set(all.map(m => cell(m.x, m.y)));
  for (let pass = 0; pass < 2; pass++) {
    const seen = new Uint8Array(N);
    for (let s = 0; s < N; s++) {
      if (seen[s]) continue; const l = lab[s], C = [s], touch = {}; let has = false, rim = false; seen[s] = 1;
      for (let n = 0; n < C.length; n++) {
        const q = C[n], i = q % w; if (home.has(q)) has = true; if (i === 0 || i === w - 1 || q < w || q >= N - w) rim = true;
        for (const e of [i ? q - 1 : -1, i < w - 1 ? q + 1 : -1, q - w, q + w]) { if (e < 0 || e >= N) continue; if (lab[e] !== l) touch[lab[e]] = (touch[lab[e]] || 0) + 1; else if (!seen[e]) { seen[e] = 1; C.push(e); } }
      }
      const by = Object.keys(touch).sort((a, b) => touch[b] - touch[a]);
      if (l >= 0 ? !has && by.length : !rim && by.length === 1) C.forEach(q => { lab[q] = +by[0]; });
      else if (l < 0 && !rim) C.forEach(q => { lab[q] = near[q]; });
    }
  }
}
// Contours. Un trait entre deux familles est calculé une seule fois, toujours dans le même sens : les deux îlots reprennent les mêmes points.
function borders(lab, val, w, h, x0, y0) {
  const pts = {}, side = {};
  const cut = (k, p, q, dx, dy) => { if (!pts[k]) { const a = lab[p], b = lab[q], u = val[a][p] - val[b][p], v = val[b][q] - val[a][q], t = u + v > 1e-6 ? u / (u + v) : .5; pts[k] = [x0 + (p % w + t * dx) * ST, y0 + (Math.floor(p / w) + t * dy) * ST]; side[k] = [a, b]; } return k; };
  const arc = (P, flip, shut) => {   // points intérieurs lissés puis espacés, extrémités fixes
    let l = flip ? P.slice().reverse() : P; const n = l.length;
    for (let it = 0; it < 4; it++) l = l.map((p, i) => { if (!shut && (i === 0 || i === n - 1)) return p; const a = l[(i + n - 1) % n], b = l[(i + 1) % n]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    const o = [l[0]], z = l[n - 1]; for (let i = 1; i < n; i++) { const p = l[i], e = o[o.length - 1]; if (Math.hypot(p[0] - e[0], p[1] - e[1]) >= 2.4 && (shut || i === n - 1 || Math.hypot(p[0] - z[0], p[1] - z[1]) >= 1.4)) o.push(p); }
    if (!shut && o[o.length - 1] !== z) o.push(z);
    return flip ? o.reverse() : o;
  };
  return a => {
    const next = {}, via = {};
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const q = j * w + i, c = [q, q + 1, q + w + 1, q + w], l = c.map(k => lab[k]); if (!l.includes(a) || l.every(k => k === a)) continue;
      const e = [() => cut(`h${i},${j}`, c[0], c[1], 1, 0), () => cut(`v${i + 1},${j}`, c[1], c[2], 0, 1), () => cut(`h${i},${j + 1}`, c[3], c[2], 1, 0), () => cut(`v${i},${j}`, c[0], c[3], 0, 1)], X = [0, 1, 2, 3].filter(k => l[k] !== l[(k + 1) % 4]);
      const mid = X.length > 2 ? X.map(k => pts[e[k]()]).reduce((s, p) => [s[0] + p[0] / X.length, s[1] + p[1] / X.length], [0, 0]) : null;   // point de rencontre
      const outs = X.filter(k => l[k] === a), ins = X.filter(k => l[(k + 1) % 4] === a);
      outs.forEach(k => { const t = ins.slice().sort((x, y) => ((x - k + 4) % 4) - ((y - k + 4) % 4)).pop(), o = e[k](); next[o] = e[t](); if (mid) via[o] = mid; });
    }
    const seen = new Set(), out = [];
    for (const k0 in next) {
      if (seen.has(k0)) continue; let K = [], k = k0; while (k && !seen.has(k)) { seen.add(k); K.push(k); k = next[k]; }
      const area = K.reduce((t, p, i) => { const u = pts[p], v = pts[K[(i + 1) % K.length]]; return t + u[0] * v[1] - v[0] * u[1]; }, 0) / 2, other = p => side[p][0] === a ? side[p][1] : side[p][0], j0 = K.findIndex(p => via[p]); let o = [];
      if (j0 < 0) { const s = K.indexOf(K.slice().sort()[0]), P = K.slice(s).concat(K.slice(0, s)).map(p => pts[p]), flip = a > other(K[0]); o = arc(flip ? [...P.slice(1), P[0]] : P, flip, true); }
      else {
        K = K.slice(j0 + 1).concat(K.slice(0, j0 + 1)); let from = via[K[K.length - 1]], run = [];
        K.forEach(p => { run.push(p); if (via[p]) { o.push(...arc([from, ...run.map(r => pts[r]), via[p]], a > other(run[0]), false).slice(0, -1)); from = via[p]; run = []; } });
      }
      if (o.length > 4) out.push({ area, pts: o });
    }
    return out;
  };
}
