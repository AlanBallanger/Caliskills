// Vue radiale d'une région : le palier donne l'anneau, la famille de mouvements donne l'angle.
// Première livraison : sélection de compétences clés de Push (le reste arrive par lots).
import { REGION, byId, kids, closure, level, status, regionOf, idsOf } from './state.js';
import { pictogram, hasPictogram } from './figures.js';
import { icon, wrap, esc } from './ui.js';
import { FAMILIES, familyIndex } from './families.js';

// { id, tier, angle en degrés (0 = droite, -90 = haut) }
const CURATED = {
};

// Régions placées automatiquement : toutes leurs compétences, en arbre de progressions.
const AUTO = { push: 1, pull: 1, core: 1, legs: 1 };
let built = false;
export function buildCurated() {
  if (built) return; built = true;
  Object.keys(AUTO).forEach(rid => { CURATED[rid] = idsOf(rid).map(id => [id, byId[id].tier, 0]); });
}

// Structure d'une région : les compétences principales (points de repère, grosses) et leurs variations (petites, en orbite autour d'elles).
export const NODE_X = 2.4;   // taille d'affichage des skills sur le graphe : ×2,4
export const BIG_R = 66, MID_R = 35, SMALL_R = 19, PREP_R = 22;     // rayons locaux des trois tailles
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
export const radialHas = rid => rid in CURATED || rid in AUTO;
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
// Seuils étalés : clés d'abord, puis les grands, puis les moyens du plus simple au plus dur, puis les petits ; une petite part de hasard (stable) évite qu'un même palier apparaisse d'un coup.
const jit = id => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 997; return h / 997; };
export const lodOf = (rid, id) => {   // seuil en zoom brut k (celui affiché par l'outil de debug)
  const c = sizeClass(rid, id), j = jit(id);
  if (isKey(rid, id) || c === 'big') return 2 + .2 * j;
  if (c === 'small') return 7 + 1.2 * j;
  return 3.5 + .6 * j;
};
const rad = a => a * Math.PI / 180;

// Carte globale : un petit hexagone central et six hexagones autour, un par région, chacun face à un côté du central
// (à distance, sans le toucher). Dans une région, plus une compétence est difficile (palier), plus elle s'éloigne du centre.
// Unités « accueil » (repère 400 x 800) ; le tout est étiré en hauteur (EY) pour l'écran portrait.
export const HUB_C = { x: 200, y: 392 };
export const RAD_HUB = 70;                       // rayon (unités accueil) que remplit une région zoomée
export const EY = 1;                          // étirement vertical
const SQ3 = Math.sqrt(3);
export const RC = 50, RO = 75, GAP = 6;          // rayon de l'hexagone central et des hexagones de région, écart entre hexagones de région
const AO = RO * SQ3 / 2, DD = 2 * AO + GAP;   // les six hexagones se côtoient autour du central, qui reste à distance
const FAN_W = Math.PI, ORIG = .5;     // ouverture de l'éventail ; décalage de l'origine vers le centre
export const CELL_DIR = { pull: 330, core: 30, legs: 150, push: 210 };   // direction (degrés, 0 = droite, sens horaire)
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
    const all = Object.keys(CELL_DIR); all.forEach(baseLayout);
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
  const move = (rid, dx, dy) => { if (GEO[rid]) { GEO[rid].cx += dx; GEO[rid].cy += dy; } HUBPOS[rid] && Object.values(HUBPOS[rid]).forEach(p => { p.x += dx; p.y += dy; }); BLOB[rid].forEach(q => { q[0] += dx; q[1] += dy; }); BOX[rid].x += dx; BOX[rid].y += dy; };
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
// Positions placées à la main (glisser-déposer) : brouillon local par-dessus le fichier data/layout.json livré avec l'appli.
const LS_LAYOUT = 'caliskills.layout', SHIPPED = {};
let LOCAL = {};
try { LOCAL = JSON.parse(localStorage.getItem(LS_LAYOUT) || '{}') || {}; } catch (e) { LOCAL = {}; }
const ovr = id => LOCAL[id] || SHIPPED[id];
export const loadShippedLayout = o => { Object.entries(o?.nodes || o || {}).forEach(([id, v]) => { if (Array.isArray(v)) SHIPPED[id] = v; }); };
export function setNodePos(rid, id, x, y) {
  LOCAL[id] = [+x.toFixed(2), +y.toFixed(2)];
  try { localStorage.setItem(LS_LAYOUT, JSON.stringify(LOCAL)); } catch (e) { /* stockage plein */ }
  if (HUBPOS[rid]) HUBPOS[rid][id] = { x, y };
  delete POS[rid];
}
export const importLayout = o => { LOCAL = {}; Object.entries(o?.nodes || o || {}).forEach(([id, v]) => { if (Array.isArray(v)) LOCAL[id] = v; }); localStorage.setItem(LS_LAYOUT, JSON.stringify(LOCAL)); };
export const clearLayout = () => { LOCAL = {}; localStorage.removeItem(LS_LAYOUT); };
export const movedCount = () => Object.keys(LOCAL).length;
export function exportLayout() {
  const nodes = {};
  Object.keys(CELL_DIR).forEach(rid => { const hp = hubLayout(rid); Object.entries(hp).forEach(([id, q]) => { nodes[id] = [+q.x.toFixed(2), +q.y.toFixed(2)]; }); });
  return { version: 1, note: 'positions en unités accueil (repère 400 x 800) ; le centre du monde est en (200, 392)', center: [HUB_C.x, HUB_C.y], nodes };
}
function baseLayout(rid) {
  buildCurated();
  const raw = rid === 'prep' ? gridLayout(rid) : treeLayout(rid);
  const out = HUBPOS[rid] = Object.fromEntries(Object.entries(raw).map(([id, q]) => { const o = ovr(id); return [id, o ? { x: o[0], y: o[1] } : { ...q }]; }));
  let h;
  if (rid === 'prep') h = sectorPoly(rad(CELL_DIR.prep), SECT / 2 - rad(1.4), RW0 - 15, PREPR + 34);
  else h = globalTree().polys[rid];
  BLOB[rid] = h;
  const xs = h.map(q => q[0]), ys = h.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  BOX[rid] = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  if (rid !== 'prep') { const b = globalTree().boxes[rid]; BOX[rid] = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, w: b.x1 - b.x0, h: (b.y1 - b.y0) / 1 }; }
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
function gridLayout(rid) {
  const out = {}, rows = {}, DIR = rad(CELL_DIR[rid]);
  CURATED[rid].forEach(([id, t, a]) => (rows[t] ||= []).push([id, a]));
  const ts = Object.keys(rows).map(Number).sort((p, q) => p - q);
  ts.forEach((t, i) => {
    const R = 92 + i * 30, list = rows[t], m = list.length;
    list.forEach(([id], j) => { const a = DIR + (j - (m - 1) / 2) * .4; out[id] = { x: HUB_C.x + R * Math.cos(a), y: HUB_C.y + EY * R * Math.sin(a) }; });
  });
  PREPR = 92 + (ts.length - 1) * 30;
  return out;
}
let PREPR = 0;
// Autres régions : un secteur par famille de mouvements (pompes, dips, planche…), la difficulté donne la distance au centre :
// plus on s'éloigne, plus c'est dur. Dans une famille, une progression part du centre en ligne droite et ses variantes sont à côté.
const STEP = 66, TARGET = 280, ARCW = { big: 100, mid: 66, small: 50 }, RISE = .95;
const TREE = {}, SC = {}, GEO = {};   // prérequis principal ; échelle de la région ; géométrie des secteurs de famille
const TAU = 2 * Math.PI, norm = a => ((a % TAU) + TAU) % TAU;
// Carte globale d'un seul tenant : cinq secteurs de 60° autour du centre (Préparation occupe le sixième, en haut),
// le rayon est la difficulté — le même anneau pour toutes les régions —, et chaque famille de mouvements a sa sous-zone dans son secteur.
const KC = .9, RW0 = 60, RMAXW = 215, SECT = rad(60), GAPA = rad(3);
let GLOBAL = null;
function treeCtx(rid) {
  const ids = CURATED[rid].map(c => c[0]), set = new Set(ids), arcOf = id => ARCW[sizeClass(rid, id)];
  const fam = {}; ids.forEach(id => { fam[id] = familyIndex(rid, id); });
  const prs = id => byId[id].prerequisites.filter(p => set.has(p));
  const sameFam = id => prs(id).filter(p => fam[p] === fam[id]);
  const lev = {}, lv = id => lev[id] ?? (lev[id] = Math.min(byId[id].tier + 2.2, Math.max(byId[id].tier, ...sameFam(id).map(p => lv(p) + RISE))));
  ids.forEach(lv);
  const par = TREE[rid] = {}, ch = {}; ids.forEach(id => { ch[id] = []; });
  ids.forEach(id => { const ps = sameFam(id); if (!ps.length) return; const p = ps.slice().sort((a, b) => lev[b] - lev[a] || (a < b ? -1 : 1))[0]; par[id] = p; ch[p].push(id); });
  const size = {}, sz = id => size[id] || (size[id] = 1 + ch[id].reduce((t, c) => t + sz(c), 0));
  ids.forEach(sz);
  const isRing = id => /(^|-)(ring|rto|rings)(-|$)|iron-cross|maltese|victorian|azaryan/.test(id);
  const arrange0 = list => { const s = list.slice().sort((p, q) => size[q] - size[p] || (p < q ? -1 : 1)), out = []; s.forEach((c, i) => { if (i % 2) out.push(c); else out.unshift(c); }); return out; };
  const arrange = list => arrange0(list.filter(c => !isRing(c))).concat(list.filter(isRing).sort());
  const F = (FAMILIES[rid] || []).map(() => []); ids.forEach(id => F[fam[id]].push(id));
  const th0 = {}, slots = F.map(() => 0);
  F.forEach((members, f) => {
    let slot = 0; const walk = id => { const k = arrange(ch[id]); if (!k.length) { th0[id] = slot++; return; } k.forEach(walk); th0[id] = k.length % 2 ? th0[k[(k.length - 1) / 2]] : (th0[k[0]] + th0[k[k.length - 1]]) / 2; };
    arrange(members.filter(id => !par[id])).forEach(walk); slots[f] = Math.max(1, slot);
  });
  const isPar = new Set(Object.values(par)), leaves = F.map(m => m.filter(id => !isPar.has(id)));
  return { rid, ids, fam, lev, par, F, th0, slots, arcOf, leaves, key: id => Math.round(lev[id] * 10) / 10 };
}
function sectorPoly(DIR, half, r0, r1) {
  const n = typeof r1 === 'function' ? 40 : 64, m = 12, pt = (r, t) => [HUB_C.x + r * Math.cos(t), HUB_C.y + EY * r * Math.sin(t)];
  let P = [];
  const R1 = typeof r1 === 'function' ? r1 : () => r1, rEnd = a => R1(a);
  for (let i = 0; i < n; i++) { const a = DIR - half + 2 * half * i / n; P.push(pt(R1(a), a)); }
  for (let i = 0; i < m; i++) P.push(pt(rEnd(DIR + half) + (r0 - rEnd(DIR + half)) * i / m, DIR + half));
  for (let i = 0; i < n; i++) P.push(pt(r0, DIR + half - 2 * half * i / n));
  for (let i = 0; i < m; i++) P.push(pt(r0 + (rEnd(DIR - half) - r0) * i / m, DIR - half));
  return P;
}
function globalTree() {
  if (GLOBAL) return GLOBAL;
  buildCurated();
  const regs = ['pull', 'core', 'legs', 'push'], C = regs.map(treeCtx), k = L();
  // secteurs proportionnels au nombre de compétences, tout le tour (360°), à partir du haut (270°) en tournant dans le sens horaire
  const wt = C.map(c => Math.pow(c.ids.length, .85)), wsum = wt.reduce((t, w) => t + w, 0), DIRS = {}, FANS = {};
  let a0 = rad(270);
  C.forEach((c, i) => { const w = rad(360) * wt[i] / wsum; DIRS[c.rid] = a0 + w / 2; FANS[c.rid] = w - GAPA; a0 += w; });
  const levels = [...new Set(C.flatMap(c => c.ids.map(c.key)))].sort((p, q) => p - q), Lmax = levels[levels.length - 1];
  const SSw = (RMAXW - RW0) / Math.max(1, Lmax - 1);
  let f = .9, RL = {}, ok = false;
  const radii = f => {
    let prev = RW0 - 44 * f / k; const R = {};
    levels.forEach(Lv => {
      const need = Math.max(...C.map(c => c.ids.filter(id => c.key(id) === Lv).reduce((t, id) => t + c.arcOf(id) * f / k, 0) / FANS[c.rid])) * 1.15;
      R[Lv] = Math.max(RW0 + (Lv - 1) * SSw, need, prev + 44 * f / k); prev = R[Lv];
    });
    return R;
  };
  const near = (R, Lv) => { let b = levels[0]; levels.forEach(x => { if (Math.abs(x - Lv) < Math.abs(b - Lv)) b = x; }); return R[b]; };
  const famW = (c, i, f, R) => { const ls = c.leaves[i].length ? c.leaves[i] : c.F[i], mr = ls.reduce((t, id) => t + (R[c.key(id)] ?? near(R, c.lev[id])), 0) / ls.length; return Math.max(.05, c.slots[i] * 58 * f / k / mr); };
  for (; f > .04; f *= .97) {
    RL = radii(f);
    if (RL[Lmax] > RMAXW * 1.12) continue;
    if (C.every(c => c.F.reduce((t, m, i) => t + (m.length ? famW(c, i, f, RL) : 0), 0) <= FANS[c.rid])) { ok = true; break; }
  }
  const out = {}, polys = {}, boxes = {}, RMX = {};
  C.forEach(c => {
    const { rid, ids, fam, lev, par, F, th0, slots, arcOf, key } = c, DIR = DIRS[rid], FANR = FANS[rid];
    SC[rid] = f;
    // compactage (d'après la disposition de Push faite à la main) : une progression s'éloigne du centre d'un cran serré, pas d'un anneau entier
    const Rof = Lv => RW0 + KC * ((RL[Math.round(Lv * 10) / 10] ?? near(RL, Lv)) - RW0);
    const W = F.map((m, i) => m.length ? famW(c, i, f, RL) : 0), nf = W.filter(w => w).length || 1;
    const slack = (FANR - W.reduce((t, w) => t + w, 0)) / nf;
    const th = {}, mid = {}; let a = DIR - FANR / 2;
    F.forEach((m, i) => { if (!m.length) return; const start = a, w = W[i] + slack; a += w; mid[i] = start + w / 2; m.forEach(id => { th[id] = start + w * ((th0[id] + .5) / slots[i]); }); });
    const rings = {}; ids.forEach(id => { (rings[key(id)] ||= []).push(id); });
    Object.entries(rings).forEach(([Lv, list]) => {
      const R = Rof(+Lv), L2 = list.slice().sort((p, q) => th[p] - th[q]); if (L2.length < 2) return;
      const g = L2.map(id => arcOf(id) * f / k / R), t = L2.map(id => th[id] - th[L2[0]]); let acc = 0;
      const off = L2.map((id, i) => { if (i) acc += (g[i - 1] + g[i]) / 2; return acc; });
      const z = t.map((v, i) => v - off[i]), blocks = [];
      z.forEach(v => { blocks.push({ s: v, n: 1 }); while (blocks.length > 1 && blocks[blocks.length - 2].s / blocks[blocks.length - 2].n > blocks[blocks.length - 1].s / blocks[blocks.length - 1].n) { const b = blocks.pop(), p = blocks.pop(); blocks.push({ s: p.s + b.s, n: p.n + b.n }); } });
      const y = []; blocks.forEach(b => { for (let q = 0; q < b.n; q++) y.push(b.s / b.n); });
      let ths = L2.map((id, i) => th[L2[0]] + y[i] + off[i]);
      // reste dans le secteur : on recentre si l'étalement déborde
      const lo = DIR - FANR / 2 + g[0] / 2, hi = DIR + FANR / 2 - g[g.length - 1] / 2, sh = ths[0] < lo ? lo - ths[0] : ths[ths.length - 1] > hi ? hi - ths[ths.length - 1] : 0;
      // si l'étalement dépasse le secteur, on le resserre pour rester chez soi
      const span = ths[ths.length - 1] - ths[0], room = hi - lo;
      if (span > room && room > 0) { const c0 = (ths[0] + ths[ths.length - 1]) / 2, mid0 = (lo + hi) / 2, k2 = room / span; ths = ths.map(v => mid0 + (v - c0) * k2); L2.forEach((id, i) => { th[id] = ths[i]; }); }
      else L2.forEach((id, i) => { th[id] = ths[i] + sh; });
    });
    // détente : les skills se serrent en « buissons » le long de leur progression (comme la disposition faite à la main), sans se chevaucher
    const PP = {}; ids.forEach(id => { const rr = Rof(lev[id]); PP[id] = [rr * Math.cos(th[id]), rr * Math.sin(th[id])]; });
    const fr = {}; F.forEach((m, i) => { if (!m.length) return; const as_ = m.map(id => th[id]), pad = .02; m.forEach(id => { fr[id] = [Math.min(...as_) - pad, Math.max(...as_) + pad]; }); });
    const RAD = id => ({ big: 9.5, mid: 5.2, small: 3.8 })[sizeClass(rid, id)], lo0 = DIR - FANR / 2 + .01, hi0 = DIR + FANR / 2 - .01;
    for (let it = 0; it < 260; it++) {
      const cool = 1 - it / 300, F2 = {}; ids.forEach(id => { F2[id] = [0, 0]; });
      for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
        const A = ids[a], B = ids[b], dx = PP[B][0] - PP[A][0], dy = PP[B][1] - PP[A][1], d = Math.hypot(dx, dy) || .01, want = RAD(A) + RAD(B) + 3;
        if (d < want) { const f2 = (want - d) * .5 / d; F2[A][0] -= dx * f2; F2[A][1] -= dy * f2; F2[B][0] += dx * f2; F2[B][1] += dy * f2; }
      }
      ids.forEach(id => {
        const q = par[id];
        if (q) {   // ressort vers le parent, à distance courte
          const dx = PP[id][0] - PP[q][0], dy = PP[id][1] - PP[q][1], d = Math.hypot(dx, dy) || .01, rest = RAD(id) + RAD(q) + 5, f2 = (d - rest) * .06 / d;
          F2[id][0] -= dx * f2; F2[id][1] -= dy * f2; F2[q][0] += dx * f2; F2[q][1] += dy * f2;
        } else { const rr = Math.hypot(PP[id][0], PP[id][1]), want = RW0 + 9 * (byId[id].tier - 1), f2 = (want - rr) * .05 / (rr || 1); F2[id][0] += PP[id][0] * f2; F2[id][1] += PP[id][1] * f2; }
      });
      ids.forEach(id => {
        PP[id][0] += F2[id][0] * cool; PP[id][1] += F2[id][1] * cool;
        let rr = Math.hypot(PP[id][0], PP[id][1]), t = Math.atan2(PP[id][1], PP[id][0]);
        while (t < DIR - Math.PI) t += TAU; while (t > DIR + Math.PI) t -= TAU;
        const [a0, a1] = fr[id] || [lo0, hi0]; t = Math.max(Math.max(a0, lo0), Math.min(Math.min(a1, hi0), t));
        const q = par[id]; if (q) rr = Math.max(rr, Math.hypot(PP[q][0], PP[q][1]) + 2);
        rr = Math.max(rr, RW0 - 4);
        PP[id] = [rr * Math.cos(t), rr * Math.sin(t)];
      });
    }
    out[rid] = {}; ids.forEach(id => { out[rid][id] = { x: HUB_C.x + PP[id][0], y: HUB_C.y + EY * PP[id][1] }; });
    RMX[rid] = Math.max(...ids.map(id => Math.hypot(PP[id][0], PP[id][1])));
    const groups = [];
    F.forEach((m, fi) => { if (m.length < 2) return; const as_ = m.map(id => th[id]); groups.push({ name: FAMILIES[rid][fi][0], ids: m, r0: 0, r1: 0, a0: Math.min(...as_), a1: Math.max(...as_) }); });
    GEO[rid] = { cx: HUB_C.x, cy: HUB_C.y, groups };
  });
  // Zones d'après les positions réelles (disposition à la main comprise) : chaque zone couvre l'angle occupé par ses skills, les frontières passent au milieu des écarts ; contour extérieur commun (cercle).
  const PS = id => { const o = ovr(id); return o ? { x: o[0], y: o[1] } : null; };
  const ang = {}; let RALL = 0;
  C.forEach(c => {
    const pts = c.ids.map(id => ({ ...(PS(id) || out[c.rid][id]), s: sizeOf0(c.rid, id, f) * NODE_X + 1.5 }));
    const rel = pts.map(q => ({ a: Math.atan2(q.y - HUB_C.y, q.x - HUB_C.x), r: Math.hypot(q.x - HUB_C.x, q.y - HUB_C.y), s: q.s }));
    const m = Math.atan2(rel.reduce((s, q) => s + Math.sin(q.a), 0), rel.reduce((s, q) => s + Math.cos(q.a), 0));
    const d = rel.map(q => { let x = q.a - m; while (x > Math.PI) x -= 2 * Math.PI; while (x < -Math.PI) x += 2 * Math.PI; return { x, w: Math.asin(Math.min(.9, q.s / Math.max(40, q.r))) }; });
    ang[c.rid] = { m, lo: Math.min(...d.map(q => q.x - q.w)), hi: Math.max(...d.map(q => q.x + q.w)) }; RALL = Math.max(RALL, ...rel.map(q => q.r + 12));
  });
  const order = C.map(c => c.rid).sort((p, q) => ang[p].m - ang[q].m), cyc = (x, ref) => { while (x < ref) x += 2 * Math.PI; while (x >= ref + 2 * Math.PI) x -= 2 * Math.PI; return x; };
  const edge = {};   // frontière entre une zone et la suivante (sens horaire)
  order.forEach((rid, i) => {
    const nx = order[(i + 1) % order.length], s = ang[rid].m + ang[rid].hi, e = cyc(ang[nx].m + ang[nx].lo, s - Math.PI);
    edge[rid] = (s + e) / 2;
  });
  C.forEach(c => {
    const { rid, ids } = c, i = order.indexOf(rid), prev = order[(i + order.length - 1) % order.length];
    const a0 = cyc(edge[prev], edge[rid] - 2 * Math.PI), a1 = edge[rid];
    const half = (a1 - a0) / 2 - rad(1.4), r0 = RW0 - 15, r1 = RALL + 12;
    // bord extérieur : un arc de cercle régulier, au rayon du skill le plus éloigné de la zone (propre à chaque zone)
    const rOut = Math.max(...ids.map(id => { const q = PS(id) || out[rid][id]; return Math.hypot(q.x - HUB_C.x, q.y - HUB_C.y) + sizeOf0(rid, id, f) * NODE_X; })) + 7;
    polys[rid] = sectorPoly((a0 + a1) / 2, half, r0, rOut);
    const nb = ids.map(id => { const q = PS(id) || out[rid][id], rr = (sizeOf0(rid, id, f) + 4); return [q.x - rr, q.y - rr * EY, q.x + rr, q.y + rr * EY]; });
    boxes[rid] = { x0: Math.min(...nb.map(b => b[0])) - 8, y0: Math.min(...nb.map(b => b[1])) - 8, x1: Math.max(...nb.map(b => b[2])) + 8, y1: Math.max(...nb.map(b => b[3])) + 22 };
  });
  return (GLOBAL = { out, polys, boxes, f, ok });
}
const sizeOf0 = (rid, id, f) => CLASS_R[sizeClass(rid, id)] * f / L();
function treeLayout(rid) { return globalTree().out[rid]; }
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
    return `<g class="edge" data-lod="${Math.max(1.2, lodOf(rid, a), lodOf(rid, b)).toFixed(2)}" data-a="${a}" data-b="${b}"><path class="case" d="${d}"/><path class="line" d="${d}"/></g>`;
  }).join('');

  // Contour de la cellule et orbites des variations.
  hubLayout(rid);
  const blobLocal = BLOB[rid].map(([x, y]) => { const q = toLocal(rid, { x, y }); return [q.x, q.y]; });
  const rings = `<path class="rhex ring" style="--dim:${meta.dim};--mid:${meta.mid}" d="${smoothPath(blobLocal)}"/><clipPath id="zc-${rid}"><path d="${smoothPath(blobLocal)}"/></clipPath>`;

  // Sous-groupes : une fine bordure arrondie autour de chaque compétence principale et de ses variations.
  const circ = (c, r) => Array.from({ length: 14 }, (_, i) => [c.x + r * Math.cos(i * Math.PI / 7), c.y + r * Math.sin(i * Math.PI / 7)]);
  // secteurs de famille : une zone arrondie par famille (portion de couronne), avec son nom
  const geo = GEO[rid], ctr = geo ? toLocal(rid, { x: geo.cx, y: geo.cy }) : null;
  const polar = (r, a) => [ctr.x + r * Math.cos(a), ctr.y + EY * r * Math.sin(a)];
  // Une zone par famille : enveloppe convexe de ses skills (taille réelle d'affichage + marge), puis découpée pour ne jamais empiéter sur une famille voisine ; le nom se place là où il y a le plus de vide.
  const clipHalf = (poly, nx, ny, c) => {   // garde les points avec nx·x + ny·y <= c
    const out = [];
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length], dp = nx * p[0] + ny * p[1] - c, dq = nx * q[0] + ny * q[1] - c;
      if (dp <= 0) out.push(p);
      if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) { const s = dp / (dp - dq); out.push([p[0] + s * (q[0] - p[0]), p[1] + s * (q[1] - p[1])]); }
    });
    return out;
  };
  const gs = (rid === 'prep' || !geo) ? [] : geo.groups.map(g => {
    const mem = g.ids.map(id => ({ id, p: pos[id], r: sizeOf(rid, id) * NODE_X })).filter(m => m.p);
    const pts0 = [];
    mem.forEach(m => { const r = m.r + 9; for (let k = 0; k < 12; k++) { const t = k * Math.PI / 6; pts0.push([m.p.x + r * Math.cos(t), m.p.y + r * Math.sin(t)]); } });
    return { g, mem, h: convexHull(pts0) };
  });
  for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) {
    const A = gs[i], B = gs[j]; let best = null;
    for (let k = 0; k < 36; k++) {   // meilleure droite séparatrice parmi 36 orientations
      const th = k * Math.PI / 36, nx = Math.cos(th), ny = Math.sin(th);
      for (const sg of [1, -1]) {
        const ax = Math.max(...A.mem.map(m => sg * (nx * m.p.x + ny * m.p.y) + m.r)), bn = Math.min(...B.mem.map(m => sg * (nx * m.p.x + ny * m.p.y) - m.r)), gap = bn - ax;
        if (!best || gap > best.gap) best = { gap, nx: sg * nx, ny: sg * ny, c: (ax + bn) / 2 };
      }
    }
    // séparables : la ligne passe au milieu du vide ; sinon on ne découpe pas (familles imbriquées)
    if (best && best.gap > -2) {
      const ha = clipHalf(A.h, best.nx, best.ny, best.c - 1.5), hb = clipHalf(B.h, -best.nx, -best.ny, -best.c - 1.5);
      if (ha.length > 2) A.h = ha; if (hb.length > 2) B.h = hb;
    }
  }
  const hslOf = hex => { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
  const [rh, rs, rl] = hslOf(col);
  // Une seule couleur par région, en nuances : deux sous-zones qui se touchent n'ont jamais la même clarté.
  const SHADES = [[0, .37], [4, .46], [-6, .29], [6, .415], [-3, .33]];
  const near = gs.map(A => gs.map(B => A !== B && Math.min(...A.h.map(p => Math.min(...B.h.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))))) < 26));
  const shade = [];
  gs.map((_, i) => i).sort((a, b) => near[b].filter(Boolean).length - near[a].filter(Boolean).length).forEach(i => {
    const cost = SHADES.map((s, k) => shade.reduce((t, v, j) => t + (near[i][j] ? (v === k ? 100 : Math.max(0, .1 - Math.abs(SHADES[v][1] - s[1])) * 60) : v === k ? .5 : 0), 0) + k * .1);
    shade[i] = cost.indexOf(Math.min(...cost));
  });
  const placed = [], names = [];
  const groups = gs.map(({ g, mem, h }, gi) => {
    const [dh, li] = SHADES[shade[gi]], tint = `hsl(${((rh + dh + 360) % 360).toFixed(0)} ${Math.round(Math.min(.5, rs * .5) * 100)}% ${(li * 100).toFixed(1)}%)`;
    for (let it = 0; it < 2; it++) h = h.flatMap((p, i) => { const q = h[(i + 1) % h.length]; return [[.75 * p[0] + .25 * q[0], .75 * p[1] + .25 * q[1]], [.25 * p[0] + .75 * q[0], .25 * p[1] + .75 * q[1]]]; });
    // nom : dans sa zone, loin des skills, sans toucher ni les autres noms ni le bord de la région (mesuré à la taille vue de loin)
    const xs = h.map(q => q[0]), ys = h.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2;
    const near2 = ids.map(id => ({ p: pos[id], r: sizeOf(rid, id) * NODE_X })).filter(m => m.p), hwid = g.name.length * 5.6 + 6;
    let mid = [cxm, cym], bs = -1e9;
    for (let x = x0; x <= x1; x += 4) for (let y = y0; y <= y1; y += 4) {
      if (!inPoly([x, y], h)) continue;
      const clr = Math.min(...near2.map(m => Math.hypot(m.p.x - x, m.p.y - y) - m.r));
      const hit = placed.reduce((s, q) => s + Math.max(0, hwid + q.w - Math.abs(q.x - x)) * Math.max(0, 27 - Math.abs(q.y - y)), 0);
      const out = [[-hwid, -8], [hwid, -8], [-hwid, 8], [hwid, 8]].filter(([a, b]) => !inPoly([x + a, y + b], blobLocal)).length;
      const sc = Math.min(clr, 30) - .05 * Math.hypot(x - cxm, y - cym) - hit * .2 - out * 14;
      if (sc > bs) { bs = sc; mid = [x, y]; }
    }
    placed.push({ x: mid[0], y: mid[1], w: hwid });
    names[gi] = `<text class="famlab" x="${f(mid[0])}" y="${f(mid[1] + 4)}" text-anchor="middle" data-lod="1.2">${esc(g.name)}</text>`;
    const d = smoothPath(h);
    return `<path class="sgrp" data-lod="1.2" d="${d}" style="fill:${tint};stroke:none;filter:url(#sgblur)"/>`;
  }).join('');

  // Bulle « bouton » : socle décalé pour le relief, disque, pictogramme, anneau de progression, badge d'état.
  const tags = [];
  const nodes = ids.slice().sort((a, b) => isMainSkill(rid, a) - isMainSkill(rid, b)).map(id => {
    const s = byId[id], p = pos[id], st = status(id), l = level(id);
    const sc = rid === 'prep' ? 1 : SC[rid] || 1, r = sizeOf(rid, id) / sc, cls = sizeClass(rid, id), main = cls === 'big', picSize = r * 1.7, gap = main ? 5 : cls === 'mid' ? 4 : 3;
    const lines = wrap(s.name, 13).slice(0, 2);
    // le nom vit dans un calque au-dessus de tous les ronds : un voisin ne le cache jamais
    tags.push(`<g class="node tag st-${st}${main || rid === 'prep' ? ' main' : ''} ${cls}" data-tag="${id}" transform="translate(${f(p.x)} ${f(p.y)}) scale(${sc.toFixed(3)})" style="display:none;--lf:${main ? 24 : cls === 'mid' ? 16 : 11.5}px"><text class="label" y="${r + gap + 1}" dy=".78em" text-anchor="middle">${lines.map((t, i) => `<tspan x="0"${i ? ' dy="1.1em"' : ''}>${esc(t)}</tspan>`).join('')}</text></g>`);
    const badge = st === 'mastered' ? `<g class="badge ok" transform="translate(${f(r * .72)} ${f(-r * .72)})"><circle r="${f(Math.max(5, r * .25))}"/>${CHECK}</g>` : '';
    return `<g class="node st-${st}${main ? ' landmark main' : rid === 'prep' ? ' main' : ' sat'} ${cls}" data-skill="${id}" data-lod="${lodOf(rid, id).toFixed(2)}" data-key="${isKey(rid, id) ? 1 : 0}" data-r="${f(r * sc)}" data-sc="${sc.toFixed(3)}" data-x="${f(p.x)}" data-y="${f(p.y)}" transform="translate(${f(p.x)} ${f(p.y)}) scale(${sc.toFixed(3)})" style="--c:${col};--mid:${meta.mid};--dim:${meta.dim};--sc:${sc.toFixed(3)};--lf:${main ? 24 : cls === 'mid' ? 16 : 11.5}px" role="button" aria-label="${esc(s.name)}">
      <circle class="body" r="${r}"/>
      <circle class="rim" r="${r - 1.5}"/>
      <g class="pic" transform="translate(${-picSize / 2} ${-picSize / 2})">${hasPictogram(id) ? pictogram(id, picSize) : icon(rid, picSize * .62, `x="${picSize * .19}" y="${picSize * .19}"`)}</g>
      <circle class="track" r="${r + gap}"/>${progressArc(r + gap, l)}
      <circle class="diff" cx="${f(r * .72)}" cy="${f(r * .72)}" r="${f(Math.max(3.2, r * .2))}" fill="${DIFF_COLOR[s.tier]}"><title>${TIER_LABEL[s.tier]}</title></circle>
      ${badge}
    </g>`;
  }).join('');

  return `<g class="rad" style="--rc:${col};--sc:${rid === 'prep' ? 1 : (SC[rid] || 1).toFixed(3)}" data-rid="${rid}" data-sc="${rid === 'prep' ? 1 : (SC[rid] || 1).toFixed(3)}">${rings}<g class="groups" clip-path="url(#zc-${rid})">${groups}</g><g class="edges">${edgeSvg}</g><g class="names">${names.join('')}</g><g class="nodes">${nodes}</g><g class="tags">${tags.join('')}</g></g>`;
}
