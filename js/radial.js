// Vue radiale d'une région : le palier donne l'anneau, la famille de mouvements donne l'angle.
// Première livraison : sélection de compétences clés de Push (le reste arrive par lots).
import { REGION, byId, kids, closure, level, status, regionOf, idsOf } from './state.js';
import { pictogram, hasPictogram } from './figures.js';
import { icon, wrap, esc } from './ui.js';
import { BASES } from './guide-bases.js';

// { id, tier, angle en degrés (0 = droite, -90 = haut) }
const CURATED = {
  // Préparation : pas de paliers, les compétences se rangent par rangées de trois (rang, ordre).
  prep: ['wrist-prep', 'shoulder-dislocate', 'wall-shoulder-opener', 'tuck-up-crunch', 'reverse-hyperextension', 'hyperextension', 'arch-hold', 'calf-raise', 'one-leg-deadlift', 'jumping-jack', 'mountain-climber', 'bear-crawl', 'jump-rope', 'squat-sky-reach'].map((id, i) => [id, Math.floor(i / 3) + 1, i]),
};

// Régions placées automatiquement : toutes leurs compétences, en arbre de progressions.
const FAMILIES = { push: 1, pull: 1, core: 1, legs: 1, balance: 1 };
let built = false;
export function buildCurated() {
  if (built) return; built = true;
  Object.keys(FAMILIES).forEach(rid => { CURATED[rid] = idsOf(rid).map(id => [id, byId[id].tier, 0]); });
}

// Structure d'une région : les compétences principales (points de repère, grosses) et leurs variations (petites, en orbite autour d'elles).
export const BIG_R = 46, MID_R = 24, SMALL_R = 13, PREP_R = 22;     // rayons locaux des trois tailles
// Trois tailles : les mouvements de base (très gros), les variantes et progressions classiques (moyens), les variantes très avancées ou atypiques (petits).
const ATYPICAL = /weighted|clap|slap|behind-back|impossible|victorian|azaryan|maltese|van-gelder|cartwheel|roundoff|tiger|giant|gienger|typewriter|kipping|explosive|elevator|tkatchev|tornado|alley|airborne|matrix|banded|friction|felge|entrada|caruso|iron-cross|l-cross|v-cross|inverted-cross|circle|swing-|one-arm|one-leg|one-handed|straddle-one/;
const BIGSET = () => new Set(Object.values(KEY).flat());
let BIGS = null;
export const sizeClass = (rid, id) => {
  if (rid === 'prep') return 'mid';
  if ((BIGS ||= BIGSET()).has(id)) return 'big';
  const s = byId[id]; return ATYPICAL.test(id) || s.tier >= 4 ? 'small' : 'mid';
};
const CLASS_R = { big: BIG_R, mid: MID_R, small: SMALL_R };
const STRUCT = {};
function structure(rid) {
  if (STRUCT[rid]) return STRUCT[rid];
  buildCurated();
  const ids = CURATED[rid].map(c => c[0]), set = new Set(ids);
  const mains = rid === 'prep' ? ids.slice() : ids.filter(id => sizeClass(rid, id) === 'big');
  const isMain = new Set(mains), orbit = {}, sat = {};
  mains.forEach(m => { orbit[m] = []; });
  // un lien par prérequis direct (dans la région)
  const links = [];
  if (rid !== 'prep') { hubLayout(rid); Object.entries(TREE[rid] || {}).forEach(([c, a]) => links.push([a, c, true])); }
  return (STRUCT[rid] = { mains, isMain, sat, orbit, links, set });
}
export const sizeOf = (rid, id) => rid === 'prep' ? PREP_R : CLASS_R[sizeClass(rid, id)] * (hubLayout(rid), SC[rid] || 1);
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
export const lodOf = (rid, id) => isKey(rid, id) ? -1 : (rid === 'prep' || sizeClass(rid, id) !== 'small') ? .5 : .62;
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
  const out = HUBPOS[rid] = rid === 'prep' ? gridLayout(rid) : treeLayout(rid);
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
// Autres régions : un arbre de progressions, dessiné en rayons. Chaque compétence est reliée à son prérequis principal (même famille de
// mouvements, puis le plus proche) ; la difficulté (longueur de la chaîne de prérequis) donne la distance au centre, les variantes d'une
// même compétence se rangent de part et d'autre d'elle, et deux branches ne se croisent jamais.
const STEP = 70, TARGET = 280, ARCW = { big: 104, mid: 66, small: 50 };
const TREE = {}, SC = {}, HEAD = {};   // prérequis principal ; échelle de la région (l'ensemble est réduit pour tenir dans sa cellule, les ronds avec) ; têtes de famille
const TAU = 2 * Math.PI, norm = a => ((a % TAU) + TAU) % TAU;
const familyOf = id => { const i = BASES.findIndex(b => b[0].test(id)); return i < 0 ? 'x:' + id.split('-')[0] : i; };
function treeLayout(rid) {
  const ids = CURATED[rid].map(c => c[0]), set = new Set(ids), c0 = cellCenter(rid), arcOf = id => ARCW[sizeClass(rid, id)];
  const pre = id => byId[id].prerequisites.filter(p => set.has(p));
  const depth = {}, dep = id => depth[id] || (depth[id] = 1 + Math.max(0, ...pre(id).map(dep)));
  ids.forEach(dep);
  const stem = (a, b) => { const x = a.split('-'), y = b.split('-'); let n = 0; while (n < x.length && x[n] === y[n]) n++; return n; };
  const fam = {}; ids.forEach(id => { fam[id] = familyOf(id); });
  const par = TREE[rid] = {}, ch = {}; ids.forEach(id => { ch[id] = []; });
  ids.forEach(id => { const ps = pre(id); if (!ps.length) return; const p = ps.slice().sort((a, b) => (fam[b] === fam[id]) - (fam[a] === fam[id]) || stem(b, id) - stem(a, id) || depth[b] - depth[a] || ps.indexOf(a) - ps.indexOf(b))[0]; par[id] = p; ch[p].push(id); });
  const size = {}, sz = id => size[id] || (size[id] = 1 + ch[id].reduce((t, c) => t + sz(c), 0));
  ids.forEach(sz);
  // têtes de famille : la compétence la plus facile de chaque famille
  const first = {}; ids.forEach(id => { if (!(fam[id] in first) || depth[id] < depth[first[fam[id]]]) first[fam[id]] = id; });
  HEAD[rid] = new Set(Object.values(first));
  // feuilles dans l'ordre du parcours : la plus grosse branche d'un nœud au milieu de ses enfants, la progression continue en ligne droite
  const isRing = id => /(^|-)(ring|rto|rings)(-|$)|iron-cross|maltese|victorian|azaryan/.test(id);
  const arrange0 = list => { const s = list.slice().sort((p, q) => size[q] - size[p] || (p < q ? -1 : 1)), out = []; s.forEach((c, i) => { if (i % 2) out.push(c); else out.unshift(c); }); return out; };
  const arrange = list => { const a = arrange0(list.filter(c => !isRing(c))), r = list.filter(isRing).sort((p, q) => (p < q ? -1 : 1)); return a.concat(r); };
  let slot = 0; const th0 = {}, roots = arrange(ids.filter(id => !par[id]));
  const walk = id => {
    const k = arrange(ch[id]);
    if (!k.length) { th0[id] = slot++; return; }
    k.forEach(walk); th0[id] = k.length % 2 ? th0[k[(k.length - 1) / 2]] : (th0[k[0]] + th0[k[k.length - 1]]) / 2;
  };
  roots.forEach(walk);
  const th = {}; ids.forEach(id => { th[id] = -Math.PI / 2 + TAU * (th0[id] + .5) / slot; });
  // anneaux : assez de circonférence pour la couche la plus chargée
  const D = Math.max(...ids.map(id => depth[id])), layers = Array.from({ length: D + 1 }, () => []);
  ids.forEach(id => layers[depth[id]].push(id));
  const Rl = [0]; let prev = 20;
  for (let d = 1; d <= D; d++) { Rl[d] = Math.max(prev + (d === 1 ? 50 : STEP), layers[d].reduce((t, id) => t + arcOf(id), 0) / TAU); prev = Rl[d]; }
  // chaque couche : on garde l'ordre, on écarte juste ce qui se touche (moyennes par blocs)
  for (let d = 1; d <= D; d++) {
    const L = layers[d].slice().sort((p, q) => th[p] - th[q]); if (L.length < 2) continue;
    const gaps = L.map(id => arcOf(id) / Rl[d]);
    // coupure au plus grand vide pour dérouler le cercle
    let cut = 0, big = -1; L.forEach((id, i) => { const g = norm(th[L[(i + 1) % L.length]] - th[id]); if (g > big) { big = g; cut = (i + 1) % L.length; } });
    const O = L.slice(cut).concat(L.slice(0, cut)), g = O.map(id => gaps[L.indexOf(id)]), base = th[O[0]];
    const t = O.map(id => norm(th[id] - base)); let acc = 0; const off = O.map((id, i) => { if (i) acc += (g[i - 1] + g[i]) / 2; return acc; });
    const z = t.map((v, i) => v - off[i]), blocks = [];
    z.forEach(v => { blocks.push({ s: v, n: 1 }); while (blocks.length > 1 && blocks[blocks.length - 2].s / blocks[blocks.length - 2].n > blocks[blocks.length - 1].s / blocks[blocks.length - 1].n) { const b = blocks.pop(), a = blocks.pop(); blocks.push({ s: a.s + b.s, n: a.n + b.n }); } });
    const y = []; blocks.forEach(b => { for (let k = 0; k < b.n; k++) y.push(b.s / b.n); });
    O.forEach((id, i) => { th[id] = base + y[i] + off[i]; });
  }
  const k = L(), f = SC[rid] = Math.min(1, TARGET / Rl[D]);
  const out = {};
  ids.forEach(id => { const r = Rl[depth[id]] * f; out[id] = { x: c0.x + r * Math.cos(th[id]) / k, y: c0.y + EY * r * Math.sin(th[id]) / k }; });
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
    const A = pos[a], B = pos[b], dx = B.x - A.x, dy = B.y - A.y, n = Math.hypot(dx, dy) || 1, ga = 0, gb = 0;   // d'un centre à l'autre : les ronds, dessinés par-dessus, couvrent les extrémités
    const d = `M${f(A.x + dx / n * ga)} ${f(A.y + dy / n * ga)}L${f(B.x - dx / n * gb)} ${f(B.y - dy / n * gb)}`;
    return `<g class="edge" data-lod="${Math.max(.5, lodOf(rid, a), lodOf(rid, b)).toFixed(2)}" data-a="${a}" data-b="${b}"><path class="case" d="${d}"/><path class="line" d="${d}"/></g>`;
  }).join('');

  // Contour de la cellule et orbites des variations.
  hubLayout(rid);
  const blobLocal = BLOB[rid].map(([x, y]) => { const q = toLocal(rid, { x, y }); return [q.x, q.y]; });
  const rings = `<path class="rhex ring" style="stroke:${col};fill:${col}" d="${smoothPath(blobLocal)}"/>`;

  // Sous-groupes : une fine bordure arrondie autour de chaque compétence principale et de ses variations.
  const circ = (c, r) => Array.from({ length: 14 }, (_, i) => [c.x + r * Math.cos(i * Math.PI / 7), c.y + r * Math.sin(i * Math.PI / 7)]);
  const kidsOf = {}; Object.entries(TREE[rid] || {}).forEach(([c, par]) => { (kidsOf[par] ||= []).push(c); });
  const ringy = id => /(^|-)(ring|rto|rings)(-|$)|iron-cross|maltese|victorian|azaryan/.test(id);
  const groupSets = [];
  Object.entries(kidsOf).forEach(([par, kids_]) => {
    const rr = kids_.filter(ringy), oo = kids_.filter(c => !ringy(c));
    if (rr.length >= 2) groupSets.push({ ids: rr, ring: true });
    if (oo.length >= 3) groupSets.push({ ids: [par, ...oo], ring: false });
  });
  const groups = rid === 'prep' ? '' : groupSets.map(({ ids: gi, ring }) => {
    const pp = gi.filter(i => pos[i]); if (pp.length < 2) return '';
    let pts = []; pp.forEach(i => { pts = pts.concat(circ(pos[i], sizeOf(rid, i) + 11)); });
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), ext = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    if (ext > 330) return '';
    return `<path class="sgrp${ring ? ' ringgrp' : ''}" data-lod=".5" d="${smoothPath(convexHull(pts))}"/>`;
  }).join('');

  // Bulle « bouton » : socle décalé pour le relief, disque, pictogramme, anneau de progression, badge d'état.
  const nodes = ids.slice().sort((a, b) => isMainSkill(rid, a) - isMainSkill(rid, b)).map(id => {
    const s = byId[id], p = pos[id], st = status(id), l = level(id);
    const sc = rid === 'prep' ? 1 : SC[rid] || 1, r = sizeOf(rid, id) / sc, cls = sizeClass(rid, id), main = cls === 'big', picSize = r * 1.7, gap = main ? 5 : cls === 'mid' ? 4 : 3;
    const lines = wrap(s.name, 13).slice(0, 2);
    const badge = st === 'mastered' && main ? `<g class="badge ok" transform="translate(${f(r * .72)} ${f(-r * .72)})"><circle r="${f(Math.max(5, r * .25))}"/>${CHECK}</g>` : '';
    return `<g class="node st-${st}${main ? ' landmark main' : rid === 'prep' ? ' main' : ' sat'} ${cls}${(HEAD[rid] || new Set()).has(id) ? ' head' : ''}" data-skill="${id}" data-lod="${lodOf(rid, id).toFixed(2)}" data-key="${isKey(rid, id) ? 1 : 0}" data-r="${f(r * sc)}" data-sc="${sc.toFixed(3)}" data-x="${f(p.x)}" data-y="${f(p.y)}" transform="translate(${f(p.x)} ${f(p.y)}) scale(${sc.toFixed(3)})" style="--c:${col};--d:${meta.deep};--sc:${sc.toFixed(3)};--lf:${main ? 17 : cls === 'mid' ? 11.5 : 8}px" role="button" aria-label="${esc(s.name)}">
      <circle class="base" cy="${f(r * .08)}" r="${r}"/>
      <circle class="body" r="${r}"/>
      <circle class="rim" r="${r - 1.5}"/>
      <g class="pic" transform="translate(${-picSize / 2} ${-picSize / 2})">${hasPictogram(id) ? pictogram(id, picSize) : icon(rid, picSize * .62, `x="${picSize * .19}" y="${picSize * .19}"`)}</g>
      <circle class="track" r="${r + gap}"/>${progressArc(r + gap, l)}
      <circle class="diff" cx="${f(r * .72)}" cy="${f(r * .72)}" r="${f(Math.max(3.2, r * .2))}" fill="${DIFF_COLOR[s.tier]}"><title>${TIER_LABEL[s.tier]}</title></circle>
      ${badge}
      <text class="label" y="${r + gap + 1}" dy=".78em" text-anchor="middle">${lines.map((t, i) => `<tspan x="0"${i ? ' dy="1.1em"' : ''}>${esc(t)}</tspan>`).join('')}</text>
    </g>`;
  }).join('');

  return `<g class="rad" data-rid="${rid}" data-sc="${rid === 'prep' ? 1 : (SC[rid] || 1).toFixed(3)}">${rings}<g class="groups">${groups}</g><g class="edges">${edgeSvg}</g><g class="nodes">${nodes}</g></g>`;
}
