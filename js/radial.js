// Vue radiale d'une région : le palier donne l'anneau, la famille de mouvements donne l'angle.
// Première livraison : sélection de compétences clés de Push (le reste arrive par lots).
import { REGION, byId, kids, closure, level, status, regionOf } from './state.js';
import { pictogram, hasPictogram } from './figures.js';
import { icon, wrap, esc } from './ui.js';

// { id, tier, angle en degrés (0 = droite, -90 = haut) }
const CURATED = {
  // Préparation : pas de paliers, les compétences se rangent par rangées de trois (rang, ordre).
  prep: ['wrist-prep', 'shoulder-dislocate', 'wall-shoulder-opener', 'tuck-up-crunch', 'reverse-hyperextension', 'hyperextension', 'arch-hold', 'calf-raise', 'one-leg-deadlift', 'jumping-jack', 'mountain-climber', 'bear-crawl', 'jump-rope', 'squat-sky-reach'].map((id, i) => [id, Math.floor(i / 3) + 1, i]),
  push: [
    // Pompes
    ['wall-push-up', 1, 178], ['incline-push-up', 1, -150], ['push-up', 1, -118], ['diamond-push-up', 1, -80],
    ['archer-push-up', 3, -130], ['one-arm-push-up', 4, -135],
    // Poussée en pike et levier
    ['pike-push-up', 1, -22], ['elbow-lever', 2, -52],
    // Planche
    ['pseudo-planche-push-up', 2, -22], ['planche-lean', 2, 10], ['planche-tuck', 3, -18], ['planche-advanced-tuck', 3, 10],
    ['planche-straddle', 4, -6], ['planche', 4, 22], ['planche-push-up', 5, 8],
    // Dips
    ['support-hold', 1, 64], ['dip-negative', 1, 100], ['dip', 2, 88], ['l-sit-dip', 2, 122],
  ],
};

// Progressions : suites de compétences qui se suivent, rangées en ligne le long de l'axe vers l'extérieur (la plus facile au centre).
const CHAINS = {
  push: [['planche-lean', 'planche-tuck', 'planche-advanced-tuck', 'planche-straddle', 'planche', 'planche-push-up'], ['push-up', 'archer-push-up', 'one-arm-push-up']],
};
const chainOf = {};
Object.entries(CHAINS).forEach(([rid, cs]) => cs.forEach((c, k) => c.forEach((id, i) => { (chainOf[rid] ||= {})[id] = { k, i, c }; })));

// Autres régions : familles de mouvements [angle central, [compétences]] ; les angles sont répartis automatiquement sur chaque anneau.
const FAMILIES = {
  pull: [
    [-125, ['dead-hang', 'pull-up-negative', 'pull-up', 'chin-up', 'archer-pull-up', 'explosive-pull-up', 'one-arm-pull-up-negative', 'one-arm-pull-up']],
    [-62, ['muscle-up-negative', 'muscle-up', 'strict-bar-muscle-up', 'weighted-muscle-up']],
    [-5, ['front-lever-tuck', 'front-lever-advanced-tuck', 'front-lever-straddle', 'front-lever', 'front-lever-pull-up', 'one-arm-front-lever']],
    [60, ['skin-the-cat-tuck', 'back-lever-tuck', 'back-lever', 'hefesto']],
    [128, ['flag-tuck', 'human-flag', 'iron-cross-progression', 'iron-cross']],
  ],
  core: [
    [-125, ['l-sit-tuck', 'l-sit', 'v-sit-45', 'v-sit', 'manna']],
    [-45, ['dragon-flag-tuck-negative', 'dragon-flag-advanced-tuck', 'dragon-flag', 'dragon-press']],
    [25, ['hanging-knee-raise', 'hanging-leg-raise', 'toes-to-bar', 'one-arm-toes-to-bar']],
    [95, ['plank', 'hollow-hold', 'one-arm-plank', 'ab-wheel-knees', 'ab-wheel']],
    [160, ['shoulder-bridge', 'bridge', 'head-bridge', 'one-leg-bridge', 'closing-bridge']],
  ],
  legs: [
    [-115, ['assisted-squat', 'squat', 'bulgarian-split-squat', 'pistol-squat', 'weighted-pistol-squat', 'dragon-squat']],
    [-35, ['nordic-curl-90-hip', 'nordic-curl-negative', 'nordic-curl', 'nordic-curl-tuck-one-leg', 'nordic-curl-one-leg']],
    [40, ['shrimp-squat-beginner', 'shrimp-squat', 'sissy-squat', 'one-leg-sissy-squat']],
    [112, ['squat-jump', 'box-jump', 'tuck-jump', 'pike-jump', 'depth-jump']],
    [170, ['pike-stretch', 'pancake', 'front-split', 'side-split', 'oversplit']],
  ],
  balance: [
    [-160, ['box-handstand', 'wall-handstand', 'chest-to-wall-handstand', 'handstand', 'handstand-walk']],
    [-52, ['straddle-one-arm-handstand', 'one-arm-handstand']],
    [-5, ['wall-handstand-push-up', 'handstand-push-up', 'ring-handstand-push-up']],
    [62, ['handstand-press-negative', 'press-handstand', 'dip-to-handstand', 'straddle-planche-to-handstand']],
    [125, ['ring-strap-handstand', 'ring-handstand', 'ring-strap-handstand-push-up']],
  ],
};
function autoLayout(fams) {
  const out = [];
  fams.forEach(([ang, ids]) => {
    const byTier = {};
    ids.forEach(id => { (byTier[byId[id].tier] ||= []).push(id); });
    Object.entries(byTier).forEach(([t, list]) => {
      const step = Math.max(.1, 46 / ringR(+t));   // écart angulaire (rad) pour ~46 px d'arc
      list.forEach((id, i) => out.push([id, +t, ang + (+t % 2 ? -5 : 5) + (i - (list.length - 1) / 2) * step * 180 / Math.PI]));
    });
  });
  return out;
}
let built = false;
export function buildCurated() {
  if (built) return; built = true;
  Object.entries(FAMILIES).forEach(([rid, f]) => { CURATED[rid] = autoLayout(f); });
}

// Structure d'une région : les compétences principales (points de repère, grosses) et leurs variations (petites, en orbite autour d'elles).
export const MAIN_R = 30, SAT_R = 14, PREP_R = 22;     // rayons locaux
const STRUCT = {};
function structure(rid) {
  if (STRUCT[rid]) return STRUCT[rid];
  buildCurated();
  const ids = CURATED[rid].map(c => c[0]), set = new Set(ids);
  const mains = rid === 'prep' ? ids.slice() : ids.filter(id => byId[id].landmark || chainOf[rid]?.[id]);
  const isMain = new Set(mains), sat = {}, orbit = {};
  if (rid !== 'prep') {
    // une variation s'attache à la compétence principale la plus proche dans les prérequis (six variations au plus par orbite)
    const adj = id => [...byId[id].prerequisites, ...(kids[id] || [])], load = {};
    mains.forEach(m => { load[m] = 0; });
    const near = {};
    ids.filter(id => !isMain.has(id)).forEach(id => {
      const seen = new Set([id]); let front = [id]; const found = [];
      for (let d = 1; d <= 9; d++) { front = front.flatMap(adj).filter(x => !seen.has(x) && seen.add(x)); front.filter(x => isMain.has(x)).forEach(x => found.push([x, d])); }
      found.sort((p, q) => p[1] - q[1] || Math.abs(byId[p[0]].tier - byId[id].tier) - Math.abs(byId[q[0]].tier - byId[id].tier) || (p[0] < q[0] ? -1 : 1));
      near[id] = found.length ? found : [[mains[0], 9]];
    });
    Object.keys(near).sort((p, q) => near[p][0][1] - near[q][0][1] || (p < q ? -1 : 1)).forEach(id => {
      const c = near[id], pick = c.find(([m, d]) => load[m] < 6 && d <= c[0][1] + 3) || c.slice().sort((p, q) => load[p[0]] - load[q[0]])[0];
      sat[id] = pick[0]; load[pick[0]]++;
    });
  }
  mains.forEach(m => { orbit[m] = []; });
  Object.entries(sat).forEach(([id, m]) => orbit[m].push(id));
  // liens entre compétences principales : réduction transitive
  const links = [];
  mains.forEach(id => {
    const anc = [...closure(id, 'pre')].filter(a => isMain.has(a));
    anc.filter(a => !anc.some(b => b !== a && closure(b, 'pre').has(a))).forEach(a => links.push([a, id, byId[id].prerequisites.includes(a)]));
  });
  return (STRUCT[rid] = { mains, isMain, sat, orbit, links, set });
}
const orbitR = n => n <= 0 ? 0 : n <= 3 ? 56 : n <= 5 ? 58 : 62;          // rayon local de l'orbite
export const sizeOf = (rid, id) => rid === 'prep' ? PREP_R : structure(rid).isMain.has(id) ? MAIN_R : SAT_R;
export const isMainSkill = (rid, id) => rid !== 'prep' && structure(rid).isMain.has(id);
export const radialHas = rid => rid in CURATED || rid in FAMILIES;
export const curatedIds = rid => { buildCurated(); return (CURATED[rid] || []).map(c => c[0]); };
const ringR = t => 104 + (t - 1) * 60;
export const FIT_RADIUS = 210;   // unités locales pour RAD_HUB : 3 unités locales par unité accueil
export const radialRegions = () => { buildCurated(); return Object.keys(CURATED); };
// Les compétences les plus importantes de la région : seules visibles de loin, à leur vraie place.
const KEY = {
  push: ['push-up', 'pike-push-up', 'dip', 'planche'],
  pull: ['pull-up', 'muscle-up', 'front-lever', 'back-lever'],
  core: ['l-sit', 'dragon-flag', 'toes-to-bar', 'bridge'],
  legs: ['squat', 'pistol-squat', 'nordic-curl', 'front-split'],
  balance: ['handstand', 'handstand-push-up', 'press-handstand', 'one-arm-handstand'],
  prep: ['wrist-prep', 'bear-crawl', 'jump-rope', 'hyperextension'],
};
// Compétences clés visibles de loin, hors de la zone où s'écrit le nom de la région (centre de la cellule).
const KEYSET = {};
export const keyIds = rid => KEYSET[rid] || (KEYSET[rid] = (KEY[rid] || []).filter(id => {
  const p = hubLayout(rid)[id], c = anchorOf(rid);
  return p && !(Math.abs(p.x - c.x) < 54 && p.y - c.y > -38 && p.y - c.y < 18);
}));
export const isKey = (rid, id) => keyIds(rid).includes(id);
// Zoom relatif (zoom courant / zoom de la région) à partir duquel une compétence apparaît ; -1 : toujours visible.
const THR = [0, .5, .56, .62, .68, .74];
export const lodOf = (rid, id) => isKey(rid, id) ? -1 : (rid === 'prep' || structure(rid).isMain.has(id)) ? .5 : 1.15;
const rad = a => a * Math.PI / 180;

// Carte globale : un petit hexagone central et six hexagones autour, un par région, chacun face à un côté du central
// (à distance, sans le toucher). Dans une région, plus une compétence est difficile (palier), plus elle s'éloigne du centre.
// Unités « accueil » (repère 400 x 800) ; le tout est étiré en hauteur (EY) pour l'écran portrait.
export const HUB_C = { x: 200, y: 392 };
export const RAD_HUB = 70;                       // rayon (unités accueil) que remplit une région zoomée
export const EY = 1.6;                          // étirement vertical
const SQ3 = Math.sqrt(3);
export const RC = 50, RO = 75, GAP = 6;          // rayon de l'hexagone central et des hexagones de région, écart entre hexagones de région
const AO = RO * SQ3 / 2, DD = 2 * AO + GAP;   // les six hexagones se côtoient autour du central, qui reste à distance
export const CELL_DIR = { prep: 270, pull: 330, core: 30, balance: 90, legs: 150, push: 210 };   // direction (degrés, 0 = droite, sens horaire)
const OLD_AXIS = { push: -126, pull: -54, core: 30, balance: 90, legs: 150, prep: 0 };            // sert seulement à ordonner les familles
const L = () => FIT_RADIUS / RAD_HUB;            // unités locales par unité accueil
const dirv = rid => { const a = rad(CELL_DIR[rid]); return { ux: Math.cos(a), uy: Math.sin(a), vx: -Math.sin(a), vy: Math.cos(a) }; };
const cellPt = (rid, r, l) => { const d = dirv(rid); return { x: HUB_C.x + r * d.ux + l * d.vx, y: HUB_C.y + EY * (r * d.uy + l * d.vy) }; };
export const cellCenter = rid => cellPt(rid, DD, 0);
export const hexVerts = (cx, cy, R) => [0, 1, 2, 3, 4, 5].map(i => { const a = rad(60 * i); return [cx + R * Math.cos(a), cy + EY * R * Math.sin(a)]; });
// Contour d'un polygone aux angles arrondis.
export function roundedPath(v, rc = 9) {
  const to = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * rc / d, p[1] + (q[1] - p[1]) * rc / d]; };
  return v.map((p, i) => { const a = to(p, v[(i + v.length - 1) % v.length]), b = to(p, v[(i + 1) % v.length]); return `${i ? 'L' : 'M'}${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }).join('') + 'Z';
}
const ROW_S = [.14, .32, .5, .68, .86];          // position d'un palier dans la cellule (0 = côté du centre, 1 = côté extérieur)
const rowR = t => (DD - AO) + 2 * AO * ROW_S[t - 1];
const hw = s => RO * (.5 + .5 * (1 - Math.abs(2 * s - 1))) - 13;   // demi-largeur utile de la cellule à la position s
const HUBPOS = {}, BOX = {};
// Positions absolues (unités accueil), par palier : les compétences gardent l'ordre de leur famille et se répartissent dans le secteur.
const ROWPOS = {};
const BLOB = {}, PULL = .76, PX = .98, PYS = .92, PY = .6;      // PULL : part de la distance au centre conservée
let SEPARATED = false;
function hubLayout(rid) {
  if (!SEPARATED) {
    SEPARATED = true;
    const all = Object.keys(CELL_DIR); all.forEach(baseLayout); separate(all);
  }
  return HUBPOS[rid];
}
// Les catégories ne se chevauchent jamais : on les écarte (formes convexes, translation minimale) et on les repousse hors du rond central.
function separate(all) {
  const ax = (poly, nx, ny) => { let lo = 1e9, hi = -1e9; poly.forEach(q => { const d = q[0] * nx + q[1] * ny; lo = Math.min(lo, d); hi = Math.max(hi, d); }); return [lo, hi]; };
  // vecteur de translation minimal (SAT) pour sortir A de B ; null si pas de contact
  const mtv = (A, B, pad) => {
    let best = null;
    for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
      const q = P[(i + 1) % P.length], ex = q[0] - P[i][0], ey = q[1] - P[i][1], n = Math.hypot(ex, ey); if (n < 1e-6) continue;
      const nx = -ey / n, ny = ex / n, [a0, a1] = ax(A, nx, ny), [b0, b1] = ax(B, nx, ny), o = Math.min(a1 - b0, b1 - a0) + pad;
      if (o <= 0) return null;
      if (!best || o < best.o) { const s = (a0 + a1) / 2 < (b0 + b1) / 2 ? -1 : 1; best = { o, x: nx * s, y: ny * s }; }
    }
    return best;   // pousse A dans (x, y) de o
  };
  const circle = Array.from({ length: 20 }, (_, i) => [HUB_C.x + 46 * Math.cos(i * Math.PI / 10), HUB_C.y + 46 * Math.sin(i * Math.PI / 10)]);
  const move = (rid, dx, dy) => { HUBPOS[rid] && Object.values(HUBPOS[rid]).forEach(p => { p.x += dx; p.y += dy; }); BLOB[rid].forEach(q => { q[0] += dx; q[1] += dy; }); BOX[rid].x += dx; BOX[rid].y += dy; };
  for (let it = 0; it < 300; it++) {
    let moved = false;
    for (let i = 0; i < all.length; i++) {
      const c = mtv(BLOB[all[i]], circle, 2);
      if (c) { move(all[i], c.x * c.o, c.y * c.o); moved = true; }
      for (let j = i + 1; j < all.length; j++) {
        const m = mtv(BLOB[all[i]], BLOB[all[j]], 3);
        if (m) { move(all[i], m.x * m.o / 2, m.y * m.o / 2); move(all[j], -m.x * m.o / 2, -m.y * m.o / 2); moved = true; }
      }
    }
    if (!moved) break;
  }
}
function baseLayout(rid) {
  buildCurated();
  const out = HUBPOS[rid] = rid === 'prep' ? gridLayout(rid) : clusterLayout(rid);
  // les régions se rapprochent du centre (translation rigide : leur disposition interne ne change pas)
  const c0 = cellCenter(rid), dx = -(1 - PX) * (c0.x - HUB_C.x), dy = -(1 - (rid === "prep" || rid === "balance" ? PY : PYS)) * (c0.y - HUB_C.y);
  Object.values(out).forEach(p => { p.x += dx; p.y += dy; });
  // contour arrondi qui épouse les compétences (et le nom des principales)
  const pts = [];
  Object.entries(out).forEach(([id, p]) => {
    const r = sizeOf(rid, id) / L() + 13;
    for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7; pts.push([p.x + r * Math.cos(a), p.y + r * Math.sin(a)]); }
    if (rid === 'prep' || isMainSkill(rid, id)) { const yb = p.y + (sizeOf(rid, id) + 30) / L(); pts.push([p.x - 16, yb], [p.x + 16, yb]); }
  });
  let h = convexHull(pts);
  for (let it = 0; it < 3; it++) h = h.flatMap((p, i) => { const q = h[(i + 1) % h.length]; return [[.75 * p[0] + .25 * q[0], .75 * p[1] + .25 * q[1]], [.25 * p[0] + .75 * q[0], .25 * p[1] + .75 * q[1]]]; });   // coins arrondis
  BLOB[rid] = h;
  const xs = h.map(q => q[0]), ys = h.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  BOX[rid] = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  return out;
}
function convexHull(P) {
  const q = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  q.forEach(p => { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); });
  q.slice().reverse().forEach(p => { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); });
  const h = lo.slice(0, -1).concat(up.slice(0, -1)), out = [];
  h.forEach(p => { const l = out[out.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 7) out.push(p); });
  return out;
}
// Courbe fermée lisse (Catmull-Rom) passant par les points.
export function smoothPath(v) {
  const n = v.length, f = x => x.toFixed(1); let d = `M${f(v[0][0])} ${f(v[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = v[(i + n - 1) % n], p1 = v[i], p2 = v[(i + 1) % n], p3 = v[(i + 2) % n];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}
export const blobPath = rid => { hubLayout(rid); return smoothPath(BLOB[rid]); };
// Préparation : pas de paliers, des rangées de trois côté centre vers l'extérieur.
function gridLayout(rid) {
  const out = {}, rows = {}, d = dirv(rid), ls = Math.hypot(d.vx, d.vy * EY), lr = Math.hypot(d.ux, d.uy * EY);
  CURATED[rid].forEach(([id, t, a]) => (rows[t] ||= []).push([id, a]));
  const ts = Object.keys(rows).map(Number).sort((p, q) => p - q);
  ts.forEach((t, i) => {
    const sv = .16 + (.84 - .16) * i / Math.max(1, ts.length - 1), h = hw(sv), list = rows[t], n = list.length, step = 2 * h / n;
    list.forEach(([id], k) => { out[id] = cellPt(rid, (DD - AO) + 2 * AO * sv, -h + step * (k + .5)); });
  });
  BOX[rid] = { ...cellCenter(rid), w: 2 * RO, h: SQ3 * RO * EY };
  return out;
}
// Autres régions : les compétences principales se rangent par palier (le plus difficile vers l'extérieur) en évitant de se chevaucher ;
// leurs variations s'installent en orbite autour d'elles.
const SPACE = 28, CH_STEP = 1.3;                                   // marge supplémentaire entre deux groupes
function clusterLayout(rid) {
  const { mains, links, orbit } = structure(rid), c0 = cellCenter(rid), L3 = L();
  const d = dirv(rid), lr = Math.hypot(d.ux, d.uy * EY), ls = Math.hypot(d.vx, d.vy * EY);
  const ux = d.ux * 1 / lr, uy = d.uy * EY / lr;                         // sens « vers l'extérieur » à l'écran
  const rad_ = m => (MAIN_R + 0) / L3, clR = m => { const n = orbit[m].length; return n ? (orbitR(n) + SAT_R + 4) / L3 : MAIN_R / L3 + 6; };
  // cibles
  const ch = chainOf[rid] || {};
  const byTier = {}; mains.forEach(m => { if (!(ch[m]?.i > 0)) (byTier[byId[m].tier] ||= []).push(m); });
  const ang = Object.fromEntries(CURATED[rid].map(([id, , a]) => [id, ((a - OLD_AXIS[rid]) % 360 + 540) % 360 - 180]));
  const T = {}, P = {};
  Object.entries(byTier).forEach(([t, list]) => {
    list.sort((p, q) => ang[p] - ang[q]);
    list.forEach((m, i) => { const l = (i - (list.length - 1) / 2) * 64 / ls; T[m] = cellPt(rid, (DD - AO) + 2 * AO * (.12 + (t - 1) * .19), l); T[m].lat = l; P[m] = { ...T[m] }; });
  });
  // les suites : même position latérale que leur premier maillon, régulièrement espacées vers l'extérieur
  Object.values(ch).filter(e => e.i > 0).forEach(({ c, i }) => {
    const m = c[i], f = c[0], n = c.length, t0 = byId[f].tier, t1 = Math.max(byId[c[n - 1]].tier, t0 + CH_STEP * (n - 1));
    const tt = t0 + (t1 - t0) * i / (n - 1), lat = T[f].lat;
    T[m] = cellPt(rid, (DD - AO) + 2 * AO * (.12 + (tt - 1) * .19), lat); P[m] = { ...T[m] };
  });
  const poly = hexVerts(c0.x, c0.y, RO - 5), inward = poly.map((v, i) => { const w = poly[(i + 1) % 6], ex = w[0] - v[0], ey = w[1] - v[1], n = Math.hypot(ex, ey); let nx = -ey / n, ny = ex / n; if (nx * (c0.x - v[0]) + ny * (c0.y - v[1]) < 0) { nx = -nx; ny = -ny; } return { v, nx, ny }; });
  const clamp = m => inward.forEach(({ v, nx, ny }) => { const dd = nx * (P[m].x - v[0]) + ny * (P[m].y - v[1]), need = clR(m) * .45; if (dd < need) { P[m].x += nx * (need - dd); P[m].y += ny * (need - dd); } });
  const sep = (gap) => { for (let i = 0; i < mains.length; i++) for (let j = i + 1; j < mains.length; j++) {
    const a = P[mains[i]], b = P[mains[j]], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || .01, need = clR(mains[i]) + clR(mains[j]) + gap;
    if (dist < need) { const k = (need - dist) / 2 / dist; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } } };
  const fix = () => mains.forEach(m => { if (ch[m]) P[m] = { ...T[m] }; });
  for (let it = 0; it < 500; it++) {
    mains.forEach(m => { const dx = T[m].x - P[m].x, dy = T[m].y - P[m].y, al = dx * ux + dy * uy, px = dx - al * ux, py = dy - al * uy;
      P[m].x += .22 * al * ux + .04 * px; P[m].y += .22 * al * uy + .04 * py; });
    sep(SPACE); mains.forEach(clamp); fix();
  }
  for (let it = 0; it < 80; it++) { sep(SPACE); mains.forEach(clamp); fix(); }
  const out = {};
  mains.forEach(m => {
    out[m] = { x: P[m].x, y: P[m].y };
    const sats = orbit[m], n = sats.length; if (!n) return;
    // l'orbite évite les directions des liens et l'étiquette (en bas)
    const bad = [60, 90, 120, ...links.filter(l => l[0] === m || l[1] === m).map(l => { const o = P[l[0] === m ? l[1] : l[0]]; return Math.atan2(o.y - P[m].y, o.x - P[m].x) * 180 / Math.PI; })];
    let best = 0, bs = -1;
    for (let ph = 0; ph < 360; ph += 6) { let sc = 1e9; for (let k = 0; k < n; k++) bad.forEach(b => { let dd = Math.abs(((ph + 360 * k / n - b) % 360 + 540) % 360 - 180); sc = Math.min(sc, dd); }); if (sc > bs) { bs = sc; best = ph; } }
    const R = orbitR(n) / L3;
    sats.sort((p, q) => byId[p].tier - byId[q].tier).forEach((id, k) => { const a = rad(best + 360 * k / n); out[id] = { x: P[m].x + R * Math.cos(a), y: P[m].y + R * Math.sin(a) }; });
  });
  BOX[rid] = { ...c0, w: 2 * RO, h: SQ3 * RO * EY };
  return out;
}
// Emplacement de l'étiquette de région : l'endroit de la cellule le plus éloigné des compétences clés (visibles de loin).
const inPoly = (pt, v) => { let c = false; for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (((v[i][1] > pt[1]) !== (v[j][1] > pt[1])) && pt[0] < (v[j][0] - v[i][0]) * (pt[1] - v[i][1]) / (v[j][1] - v[i][1]) + v[i][0]) c = !c; return c; };
const LABEL = {};
export function labelAt(rid) {
  if (LABEL[rid]) return LABEL[rid];
  const c = cellCenter(rid), poly = hexVerts(c.x, c.y, RO - 3), hp = hubLayout(rid), keys = keyIds(rid).map(id => hp[id]).filter(Boolean);
  const HW = 38, UP = 36, DN = 16;                  // demi-largeur, haut et bas de l'étiquette
  let best = null;
  for (let sv = .08; sv <= .96; sv += .04) for (let l = -50; l <= 50; l += 5) {
    const q = cellPt(rid, (DD - AO) + 2 * AO * sv, l);
    if (![[-HW, -UP], [HW, -UP], [-HW, DN], [HW, DN]].every(([dx, dy]) => inPoly([q.x + dx, q.y + dy], poly))) continue;
    const sep = Math.min(...keys.map(k => Math.max(Math.abs(k.x - q.x) - (HW + 14), k.y > q.y ? (k.y - 14) - (q.y + DN) : (q.y - UP) - (k.y + 14))), 99);
    const score = sep - Math.hypot(q.x - c.x, q.y - c.y) * .02;
    if (!best || score > best.score) best = { x: q.x, y: q.y, score };
  }
  return (LABEL[rid] = best || { x: c.x, y: c.y });
}
// Point d'ancrage d'une région = centre de ses compétences ; c'est là que la caméra se pose en zoomant.
export const anchorOf = rid => { hubLayout(rid); return { x: BOX[rid].x, y: BOX[rid].y }; };
export const regionSize = rid => { hubLayout(rid); return BOX[rid]; };
const toLocal = (rid, p) => { const a = anchorOf(rid), k = L(); return { x: (p.x - a.x) * k, y: (p.y - a.y) * k }; };
const POS = {};
function layout(rid) {
  if (POS[rid]) return POS[rid];
  const hp = hubLayout(rid);
  return (POS[rid] = Object.fromEntries(Object.entries(hp).map(([id, p]) => [id, toLocal(rid, p)])));
}
export function radialPos(rid, id) { return layout(rid)[id] || null; }

const TIER_LABEL = ['', 'FONDATIONS', 'DÉBUTANT', 'INTERMÉDIAIRE', 'AVANCÉ', 'ÉLITE'];

// Anneau de progression : un arc continu proportionnel au niveau (0 à 3).
function progressArc(r, l) {
  if (l <= 0) return '';
  if (l >= 3) return `<circle class="prog" r="${r}"/>`;
  const a = -Math.PI / 2 + l / 3 * 2 * Math.PI, x = r * Math.cos(a), y = r * Math.sin(a);
  return `<path class="prog" d="M0 ${-r} A${r} ${r} 0 ${l / 3 > .5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)}"/>`;
}
// Pastille de difficulté par palier : vert, jaune, orange, rouge, violet.
const DIFF_COLOR = ['', '#4fd67f', '#ffd84a', '#ff9b3d', '#ff5a5a', '#b07bff'];
const CHECK = '<path class="check" d="M-3.4 .2l2.2 2.3 4.4-4.6"/>';

export function radialMarkup(rid) {
  buildCurated();
  const meta = REGION[rid], col = meta.color, f = v => v.toFixed(1);
  const ids = curatedIds(rid), { links, orbit } = structure(rid);
  const pos = Object.fromEntries(ids.map(id => [id, radialPos(rid, id)]));

  // Liens entre compétences principales : des droites, du prérequis vers la suite (pointillés quand des étapes intermédiaires sont masquées).
  const edgeSvg = links.map(([a, b, direct]) => {
    const A = pos[a], B = pos[b], dx = B.x - A.x, dy = B.y - A.y, n = Math.hypot(dx, dy) || 1, g = MAIN_R + 6;
    const d = `M${f(A.x + dx / n * g)} ${f(A.y + dy / n * g)}L${f(B.x - dx / n * g)} ${f(B.y - dy / n * g)}`;
    return `<g class="edge" data-lod="${Math.max(.5, lodOf(rid, a), lodOf(rid, b)).toFixed(2)}" data-a="${a}" data-b="${b}"><path class="case" d="${d}"/><path class="line" d="${d}"/></g>`;
  }).join('');

  // Contour de la cellule et orbites des variations.
  hubLayout(rid);
  const blobLocal = BLOB[rid].map(([x, y]) => { const q = toLocal(rid, { x, y }); return [q.x, q.y]; });
  const rings = `<path class="rhex ring" style="stroke:${col};fill:${col}" d="${smoothPath(blobLocal)}"/>`;

  // Sous-groupes : une fine bordure arrondie autour de chaque compétence principale et de ses variations.
  const circ = (c, r) => Array.from({ length: 14 }, (_, i) => [c.x + r * Math.cos(i * Math.PI / 7), c.y + r * Math.sin(i * Math.PI / 7)]);
  const groups = rid === 'prep' ? '' : structure(rid).mains.filter(m => pos[m]).map(m => {
    const P = pos[m], rm = sizeOf(rid, m);
    let pts = circ(P, rm + 12);
    (orbit[m] || []).forEach(id => { if (pos[id]) pts = pts.concat(circ(pos[id], sizeOf(rid, id) + 9)); });
    pts.push([P.x - 30, P.y + rm + 40], [P.x + 30, P.y + rm + 40], [P.x, P.y + rm + 44]);
    return `<path class="sgrp" data-lod=".5" d="${smoothPath(convexHull(pts))}"/>`;
  }).join('');

  // Bulle « bouton » : socle décalé pour le relief, disque, pictogramme, anneau de progression, badge d'état.
  const nodes = ids.slice().sort((a, b) => isMainSkill(rid, a) - isMainSkill(rid, b)).map(id => {
    const s = byId[id], p = pos[id], st = status(id), l = level(id);
    const r = sizeOf(rid, id), main = isMainSkill(rid, id), picSize = r * 1.7, gap = main ? 4.5 : 3;
    const lines = wrap(s.name, 13).slice(0, 2);
    const badge = st === 'mastered' && main ? `<g class="badge ok" transform="translate(${f(r * .72)} ${f(-r * .72)})"><circle r="7.5"/>${CHECK}</g>` : '';
    return `<g class="node st-${st}${main ? ' landmark main' : rid === 'prep' ? ' main' : ' sat'}" data-skill="${id}" data-lod="${lodOf(rid, id).toFixed(2)}" data-key="${isKey(rid, id) ? 1 : 0}" data-r="${r}" data-x="${f(p.x)}" data-y="${f(p.y)}" transform="translate(${f(p.x)} ${f(p.y)})" style="--c:${col};--d:${meta.deep}" role="button" aria-label="${esc(s.name)}">
      <circle class="base" cy="${main ? 3.5 : 2.5}" r="${r}"/>
      <circle class="body" r="${r}"/>
      <circle class="rim" r="${r - 1.5}"/>
      <g class="pic" transform="translate(${-picSize / 2} ${-picSize / 2})">${hasPictogram(id) ? pictogram(id, picSize) : icon(rid, picSize * .62, `x="${picSize * .19}" y="${picSize * .19}"`)}</g>
      <circle class="track" r="${r + gap}"/>${progressArc(r + gap, l)}
      <circle class="diff" cx="${f(r * .72)}" cy="${f(r * .72)}" r="${main ? 6.5 : 4}" fill="${DIFF_COLOR[s.tier]}"><title>${TIER_LABEL[s.tier]}</title></circle>
      ${badge}
      <text class="label" y="${r + gap + 1}" dy=".78em" text-anchor="middle">${lines.map((t, i) => `<tspan x="0"${i ? ' dy="1.1em"' : ''}>${esc(t)}</tspan>`).join('')}</text>
    </g>`;
  }).join('');

  return `<g class="rad" data-rid="${rid}">${rings}<g class="groups">${groups}</g><g class="edges">${edgeSvg}</g><g class="nodes">${nodes}</g></g>`;
}
