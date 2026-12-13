// Vue radiale d'une région : le palier donne l'anneau, la famille de mouvements donne l'angle.
// Première livraison : sélection de compétences clés de Push (le reste arrive par lots).
import { REGION, byId, closure, level, status, regionOf } from './state.js';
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
export const isKey = (rid, id) => (KEY[rid] || []).includes(id);
export const keyIds = rid => KEY[rid] || [];
// Zoom relatif (zoom courant / zoom de la région) à partir duquel une compétence apparaît ; -1 : toujours visible.
const THR = [0, .5, .56, .62, .68, .74];
export const lodOf = (rid, id) => isKey(rid, id) ? -1 : THR[rid === 'prep' ? 3 : byId[id].tier];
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
function hubLayout(rid) {
  if (HUBPOS[rid]) return HUBPOS[rid];
  buildCurated();
  const out = {}, rows = {}, d = dirv(rid), ls = Math.hypot(d.vx, d.vy * EY), lr = Math.hypot(d.ux, d.uy * EY), SP = 21;
  CURATED[rid].forEach(([id, t, a]) => (rows[t] ||= []).push([id, ((a - OLD_AXIS[rid]) % 360 + 540) % 360 - 180]));
  const span = 2 * AO * lr;                                        // profondeur de la cellule en pixels d'accueil
  const nsubAt = (n, sv) => Math.max(1, Math.ceil(n * SP / (2 * hw(sv) * ls)));
  // Rangs empilés du côté du centre vers l'extérieur ; un rang trop plein se dédouble en sous-rangs décalés.
  let cur = .08; const plan = Object.keys(rows).map(Number).sort((p, q) => p - q).map(t => {
    const n = rows[t].length, ns0 = nsubAt(n, Math.min(.5, cur + .08)), sc = cur + ((ns0 - 1) * SP / 2 + 13) / span;
    const nsub = nsubAt(n, Math.min(.5, sc)); cur = sc + ((nsub - 1) * SP / 2 + 15) / span; return { t, sc, nsub };
  });
  const k = cur > .98 ? (.9 - .08) / (plan[plan.length - 1].sc - .08) : 1;   // trop de rangs : on resserre
  ROWPOS[rid] = {};
  plan.forEach(({ t, sc, nsub }) => {
    const sv = Math.min(.92, .08 + (sc - .08) * k), h = hw(sv), list = rows[t].sort((p, q) => p[1] - q[1]), n = list.length, step = 2 * h / n, r0 = (DD - AO) + 2 * AO * sv;
    ROWPOS[rid][t] = { r: r0, h };
    list.forEach(([id], i) => { out[id] = cellPt(rid, r0 + (i % nsub - (nsub - 1) / 2) * SP / lr, -h + step * (i + .5)); });
  });
  BOX[rid] = { ...cellCenter(rid), w: 2 * RO, h: SQ3 * RO * EY };   // la cellule entière : la caméra s'y pose et s'ajuste à elle
  return (HUBPOS[rid] = out);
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
  const meta = REGION[rid], col = meta.color;
  const ids = curatedIds(rid), set = new Set(ids);

  // Liens : réduction transitive sur la sélection (pointillés quand des étapes intermédiaires sont masquées).
  const edges = [];
  ids.forEach(id => {
    const anc = [...closure(id, 'pre')].filter(a => set.has(a));
    anc.filter(a => !anc.some(b => b !== a && closure(b, 'pre').has(a))).forEach(a => {
      const direct = byId[id].prerequisites.includes(a);
      edges.push([a, id, direct]);
    });
  });
  const pos = Object.fromEntries(ids.map(id => [id, radialPos(rid, id)]));
  const Cl = toLocal(rid, HUB_C);
  // Courbes qui partent vers l'extérieur (sens des anneaux), du prérequis vers la suite.
  const edgeSvg = edges.map(([a, b, direct]) => {
    const A = pos[a], B = pos[b], ax = A.x - Cl.x, ay = A.y - Cl.y, bx = B.x - Cl.x, by = B.y - Cl.y, rA = Math.hypot(ax, ay), rB = Math.hypot(bx, by);
    const k = Math.max(18, Math.abs(rB - rA) * .5), f = v => v.toFixed(1);
    const c1 = [A.x + ax / rA * k, A.y + ay / rA * k], c2 = [B.x - bx / rB * k, B.y - by / rB * k];
    const d = `M${f(A.x)} ${f(A.y)}C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(B.x)} ${f(B.y)}`;
    return `<g class="edge${direct ? '' : ' skip'}" data-lod="${Math.max(lodOf(rid, a), lodOf(rid, b)).toFixed(2)}" data-a="${a}" data-b="${b}"><path class="case" d="${d}"/><path class="line" d="${d}"/></g>`;
  }).join('');

  // Contour de la cellule et paliers : une corde par rang, du côté du centre vers l'extérieur.
  hubLayout(rid);
  const rows = [...new Set(CURATED[rid].map(c => c[1]))].filter(t => rid !== 'prep');
  const P = (r, l) => toLocal(rid, cellPt(rid, r, l)), f = v => v.toFixed(1);
  const rings = `<path class="rhex ring" style="stroke:${col};fill:${col}" d="${roundedPath(hexVerts(cellCenter(rid).x, cellCenter(rid).y, RO).map(([x, y]) => { const q = toLocal(rid, { x, y }); return [q.x, q.y]; }), 9 * L())}"/>`
    + rows.map(t => { const rp = ROWPOS[rid][t], h = rp.h + 7, p0 = P(rp.r, -h), p1 = P(rp.r, h);
      return `<path class="ring" d="M${f(p0.x)} ${f(p0.y)}L${f(p1.x)} ${f(p1.y)}"/>`; }).join('');

  // Bulle « bouton » : socle décalé pour le relief, disque, pictogramme, anneau de progression, badge d'état.
  const nodes = ids.map(id => {
    const s = byId[id], p = pos[id], st = status(id), l = level(id);
    const r = s.landmark ? 24 : 21, picSize = r * 1.7;
    const lines = wrap(s.name, 13).slice(0, 2);
    const locked = st === 'locked';
    const badge = st === 'mastered' ? `<g class="badge ok" transform="translate(${(r * .72).toFixed(1)} ${(-r * .72).toFixed(1)})"><circle r="7.5"/>${CHECK}</g>`
      : '';
    return `<g class="node st-${st}${s.landmark ? ' landmark' : ''}" data-skill="${id}" data-lod="${lodOf(rid, id).toFixed(2)}" data-key="${isKey(rid, id) ? 1 : 0}" data-r="${r}" data-x="${p.x.toFixed(1)}" data-y="${p.y.toFixed(1)}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})" role="button" aria-label="${esc(s.name)}" style="--c:${col};--d:${meta.deep}">
      <circle class="base" cy="3.5" r="${r}"/>
      <circle class="body" r="${r}"/>
      <circle class="rim" r="${r - 1.5}"/>
      <g class="pic" transform="translate(${-picSize / 2} ${-picSize / 2})">${hasPictogram(id) ? pictogram(id, picSize) : icon(rid, picSize * .62, `x="${picSize * .19}" y="${picSize * .19}"`)}</g>
      <circle class="track" r="${r + 4.5}"/>${progressArc(r + 4.5, l)}
      <circle class="diff" cx="${(r * .72).toFixed(1)}" cy="${(r * .72).toFixed(1)}" r="5.5" fill="${DIFF_COLOR[s.tier]}"><title>${TIER_LABEL[s.tier]}</title></circle>
      ${badge}
      <text class="label" y="${r + 17}" text-anchor="middle">${lines.map((t, i) => `<tspan x="0" dy="${i ? 12.5 : 0}">${esc(t)}</tspan>`).join('')}</text>
    </g>`;
  }).join('');

  return `<g class="rad" data-rid="${rid}">${rings}<g class="edges">${edgeSvg}</g><g class="nodes">${nodes}</g></g>`;
}
