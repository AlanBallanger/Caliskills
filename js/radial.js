// Vue radiale d'une région : le palier donne l'anneau, la famille de mouvements donne l'angle.
// Première livraison : sélection de compétences clés de Push (le reste arrive par lots).
import { REGION, byId, closure, level, status, regionOf } from './state.js';
import { pictogram, hasPictogram } from './figures.js';
import { icon, wrap, esc } from './ui.js';

// { id, tier, angle en degrés (0 = droite, -90 = haut) }
const CURATED = {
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
};
export const isKey = (rid, id) => (KEY[rid] || []).includes(id);
export const keyIds = rid => KEY[rid] || [];
// Zoom relatif (zoom courant / zoom de la région) à partir duquel une compétence apparaît ; -1 : toujours visible.
const THR = [0, .5, .56, .62, .68, .74];
export const lodOf = (rid, id) => isKey(rid, id) ? -1 : THR[byId[id].tier];
const rad = a => a * Math.PI / 180;

// Carte globale : chaque région occupe un secteur autour du centre de l'accueil ; plus une compétence
// est difficile (palier), plus elle est loin du centre. Unités « accueil » (repère 400 x 800).
export const HUB_C = { x: 200, y: 372 };
export const RAD_HUB = 70;                       // rayon (unités accueil) que remplit une région zoomée
export const WEDGE = { push: -126, pull: -54, core: 30, balance: 90, legs: 150 };   // angle central du secteur
const HALF_OF = { push: 34, pull: 32, core: 27, balance: 27, legs: 31 };
export const EY = 1.4;                       // demi-ouverture (degrés) ; étirement vertical (écran portrait)
const ringH = t => 80 + t * 28;                  // rayon du palier t
const L = () => FIT_RADIUS / RAD_HUB;            // unités locales par unité accueil
const ell = (R, deg) => ({ x: HUB_C.x + R * Math.cos(rad(deg)), y: HUB_C.y + EY * R * Math.sin(rad(deg)) });
const sectorLabelAt0 = (rid, R) => ell(R, WEDGE[rid]);
export const sectorLabelAt = sectorLabelAt0;
const HUBPOS = {}, BOX = {};
// Positions absolues (unités accueil), par palier : les compétences gardent l'ordre de leur famille et se répartissent dans le secteur.
function hubLayout(rid) {
  if (HUBPOS[rid]) return HUBPOS[rid];
  buildCurated();
  const out = {}, byTier = {};
  CURATED[rid].forEach(([id, t, a]) => (byTier[t] ||= []).push([id, ((a % 360) + 540) % 360 - 180]));
  Object.entries(byTier).forEach(([t, list]) => {
    list.sort((p, q) => p[1] - q[1]);
    const HALF = HALF_OF[rid], n = list.length, step = Math.min(2 * HALF / n, 22);
    list.forEach(([id], i) => {
      const deg = WEDGE[rid] + (i - (n - 1) / 2) * step;
      out[id] = ell(ringH(+t) + (step < 9.5 ? (i % 2 ? 5 : -5) : 0), deg);
    });
  });
  const xs = Object.values(out).map(p => p.x), ys = Object.values(out).map(p => p.y);
  BOX[rid] = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  return (HUBPOS[rid] = out);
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

  // Paliers : arcs centrés sur le centre de l'accueil, limités au secteur.
  const k = L(), A = anchorOf(rid);
  const HALF = HALF_OF[rid];
  const rings = [1, 2, 3, 4, 5].map(t => {
    const R = ringH(t), p0 = toLocal(rid, ell(R, WEDGE[rid] - HALF - 4)), p1 = toLocal(rid, ell(R, WEDGE[rid] + HALF + 4)), lb = toLocal(rid, ell(R, WEDGE[rid] + HALF + 9));
    return `<path class="ring" d="M${p0.x.toFixed(1)} ${p0.y.toFixed(1)} A${(R * k).toFixed(1)} ${(R * EY * k).toFixed(1)} 0 0 1 ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}"/><text class="ring-label" x="${lb.x.toFixed(1)}" y="${lb.y.toFixed(1)}" text-anchor="middle">${TIER_LABEL[t]}</text>`;
  }).join('');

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
