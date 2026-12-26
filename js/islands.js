// Forme des sous-catégories : des îlots souples dessinés autour des skills, là où ils sont (rien n'est déplacé).
// Unités accueil. Un membre = { x, y, r }. Deux îlots voisins se partagent le vide à mi-chemin, avec un petit écart.
export const PILL_F = 4.6, PILL_H = 8.4;
// Règle du tracé :
//   1. une marge constante (M) autour de chaque skill, et MN autour de son nom ;
//   2. les skills voisins d'une même famille sont reliés par un bras, sauf si un skill d'une autre famille est sur le chemin ;
//   3. rien que des arrondis : rayon R dans les creux, jamais d'angle ;
//   4. deux familles trop proches partagent l'espace à mi-chemin (écart GAP), mais un skill est toujours entier dans la sienne.
const M = 5.4, MN = 2.2, R = 26, GAP = .9, SOFT = 2, CLEAR = 3.2, ST = 1;
// largeur du nom, estimée par type de lettre
const textW = s => [...s].reduce((t, c) => t + (/[ilj.,' ]/.test(c) ? .28 : /[ftr-]/.test(c) ? .39 : /[mwMW]/.test(c) ? .9 : /[A-Z]/.test(c) ? .69 : .59), 0);
const pillW = name => textW(name) * PILL_F + PILL_H * 1.7;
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
  const all = groups.flatMap((g, a) => g.ms.map(m => ({ ...m, a }))), pad = M + 4, bx = all.map(m => m.x).concat(poly.map(p => p[0])), by = all.map(m => m.y).concat(poly.map(p => p[1]));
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
  const FAR = 30, G = groups.map((g, a) => {
    const D = new Float32Array(N).fill(FAR), A = new Float32Array(N).fill(FAR), T = new Float32Array(N).fill(FAR);   // skills ; skills et bras ; noms
    g.ms.forEach(m => { stamp(D, [m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r], FAR, (x, y) => Math.hypot(x - m.x, y - m.y) - m.r); const b = [m.x - m.w / 2, m.y + m.r, m.x + m.w / 2, m.y + m.r + m.h]; stamp(T, b, 14, (x, y) => boxDist(x, y, b)); });
    A.set(D); arms.filter(q => q.a === a).forEach(({ s }) => stamp(A, [Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3])], FAR, (x, y) => segDist(x, y, s)));
    return { g, D, A, T, ms: g.ms };
  });
  const edge = new Float32Array(N); for (let q = 0; q < N; q++) edge[q] = polyDist(x0 + q % W * ST, y0 + Math.floor(q / W) * ST, poly) + 1.5;
  G.forEach((o, a) => {
    // fenêtre de travail : la famille et de quoi loger les arrondis
    const P = R + M + 6, i0 = Math.floor((Math.min(...o.ms.map(m => m.x - m.r)) - P - x0) / ST), j0 = Math.floor((Math.min(...o.ms.map(m => m.y - m.r)) - P - y0) / ST), w = Math.ceil((Math.max(...o.ms.map(m => m.x + m.r)) + P - x0) / ST) - i0 + 1, h = Math.ceil((Math.max(...o.ms.map(m => m.y + m.r + m.h)) + P - y0) / ST) - j0 + 1, n = w * h;
    const lim = new Float32Array(n).fill(FAR), F0 = new Float32Array(n).fill(FAR), D = new Float32Array(n).fill(FAR);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const gi = i + i0, gj = j + j0; if (gi < 0 || gj < 0 || gi > nx || gj > ny) continue;
      const g = gj * W + gi, q = j * w + i; let u = FAR; for (let b = 0; b < G.length; b++) if (b !== a && G[b].A[g] < u) u = G[b].A[g];
      lim[q] = Math.max((o.A[g] - u + GAP) / 2, edge[g]); F0[q] = Math.min(o.A[g] - M, o.T[g] - MN); D[q] = o.D[g];
    }
    const close = (F, r) => { const d = distTo(q => F[q] <= 0, w, h), e = distTo(q => d[q] > r, w, h), out = new Float32Array(n); for (let q = 0; q < n; q++) out[q] = Math.min(F[q], d[q] > r ? d[q] - r : r - e[q]); return out; };
    let F = close(F0, R); for (let q = 0; q < n; q++) F[q] = Math.max(F[q], lim[q]);
    const inn = distTo(q => F[q] > 0, w, h), op = distTo(q => inn[q] > SOFT, w, h); for (let q = 0; q < n; q++) F[q] = op[q] - SOFT;   // angles sortants arrondis
    F = close(F, 5);                                                                                                              // angles rentrants arrondis
    for (let it = 0; it < 4; it++) { for (let q = 0; q < n; q++) F[q] = Math.min(F[q], D[q] - .7); const B = F.slice(); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const q = j * w + i; F[q] = (4 * B[q] + 2 * (B[q - 1] + B[q + 1] + B[q - w] + B[q + w]) + B[q - w - 1] + B[q - w + 1] + B[q + w - 1] + B[q + w + 1]) / 16; } }
    for (let q = 0; q < n; q++) F[q] = Math.min(F[q], D[q] - .5);
    const L = loops(F, w - 1, h - 1, x0 + i0 * ST, y0 + j0 * ST).sort((p, q) => Math.abs(q.area) - Math.abs(p.area)), s = Math.sign(L[0]?.area || 1);
    o.at = (x, y) => { const i = Math.round((x - x0) / ST) - i0, j = Math.round((y - y0) / ST) - j0; return i < 0 || j < 0 || i >= w || j >= h ? 40 : F[j * w + i]; };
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
      for (const px of [0, .25, .5, .75, 1]) for (const py of [0, 1]) { const X1 = x + w * px, Y1 = y + h * py; if (o.at(X1, Y1) > 0) c += at(edge, X1, Y1) > 0 ? 6 : G.some(b2 => b2 !== o && b2.at(X1, Y1) < 0) ? 2.5 : .6; }
      if (!best || c < best.c) best = { c, b };
    }
    o.box = best ? best.b : [X[0], Y[0], X[0] + w, Y[0] + h]; placed.push(o.box);
  });
  return G.map(o => ({ ...o.g, box: o.box, area: size(o), loops: o.outer.filter(l => l.ms.length).concat(o.holes).map(l => l.pts) })).sort((a, b) => b.area - a.area);
}
// Contours (carrés marchants), lissés, un point tous les 2,4 environ.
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
    for (let it = 0; it < 2; it++) l = l.map((p, i) => { const a = l[(i + l.length - 1) % l.length], b = l[(i + 1) % l.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    const o = [l[0]]; l.forEach(p => { const e = o[o.length - 1]; if (Math.hypot(p[0] - e[0], p[1] - e[1]) >= 2.4) o.push(p); });
    if (o.length > 4) out.push({ area, pts: o });
  }
  return out;
}
