// Vue radiale d'une région : le palier donne l'anneau, la famille de mouvements donne l'angle.
// Première livraison : sélection de compétences clés de Push (le reste arrive par lots).
import { REGION, byId, closure, level, status, regionOf } from './state.js';
import { pictogram, hasPictogram } from './figures.js';
import { icon, wrap, esc } from './ui.js';

// { id, tier, angle en degrés (0 = droite, -90 = haut) }
const CURATED = {
  push: [
    // Pompes
    ['wall-push-up', 1, -176], ['incline-push-up', 1, -146], ['push-up', 1, -140], ['diamond-push-up', 1, -78],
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
export const FIT_RADIUS = ringR(3) + 38;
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
const THR = [0, .55, .7, .88, 1.1, 1.25];
export const lodOf = (rid, id) => isKey(rid, id) ? -1 : THR[byId[id].tier];
const rad = a => a * Math.PI / 180;

export function radialPos(rid, id) {
  buildCurated();
  const c = CURATED[rid].find(n => n[0] === id);
  return c ? { x: ringR(c[1]) * Math.cos(rad(c[2])), y: ringR(c[1]) * Math.sin(rad(c[2])) } : null;
}

const TIER_LABEL = ['', 'FONDATIONS', 'DÉBUTANT', 'INTERMÉDIAIRE', 'AVANCÉ', 'ÉLITE'];

function levelRing(r, col, l, locked) {
  let out = '';
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + i * 2 * Math.PI / 3 + .2, a1 = a0 + 2 * Math.PI / 3 - .4;
    const p = a => [r * Math.cos(a), r * Math.sin(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    const c = i < l ? col : locked ? '#3b3f73' : col + '55';
    out += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  }
  return out;
}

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
  const edgeSvg = edges.map(([a, b, direct]) => {
    const A = pos[a], B = pos[b];
    const mx = (A.x + B.x) / 2 * .8, my = (A.y + B.y) / 2 * .8;
    return `<path class="edge${direct ? '' : ' skip'}" data-lod="${Math.max(lodOf(rid, a), lodOf(rid, b)).toFixed(2)}" data-a="${a}" data-b="${b}" d="M${A.x.toFixed(1)} ${A.y.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${B.x.toFixed(1)} ${B.y.toFixed(1)}"/>`;
  }).join('');

  const rings = [1, 2, 3, 4, 5].map(t => {
    const lx = ringR(t) * Math.cos(rad(152)), ly = ringR(t) * Math.sin(rad(152));
    return `<circle class="ring" r="${ringR(t)}"/><text class="ring-label" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle">${TIER_LABEL[t]}</text>`;
  }).join('');

  const nodes = ids.map(id => {
    const s = byId[id], p = pos[id], st = status(id), l = level(id);
    const r = 22;
    const lines = wrap(s.name, 13).slice(0, 2);
    const locked = st === 'locked';
    const fill = locked ? '#1b1f45' : st === 'open' ? '#161a38' : col + (st === 'mastered' ? '66' : '3a');
    const picSize = r * 1.6;
    return `<g class="node st-${st}${s.landmark ? ' landmark' : ''}" data-skill="${id}" data-lod="${lodOf(rid, id).toFixed(2)}" data-key="${isKey(rid, id) ? 1 : 0}" data-r="${r}" data-x="${p.x.toFixed(1)}" data-y="${p.y.toFixed(1)}" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})" role="button" aria-label="${esc(s.name)}" style="color:${locked ? '#98a0ea' : col}">
      ${s.landmark ? `<circle class="halo" r="${r + 7}" stroke="${col}"/>` : ''}
      <circle class="body" r="${r}" fill="${fill}"/>
      ${levelRing(r, col, l, locked)}
      <g transform="translate(${-picSize / 2} ${-picSize / 2})" ${locked ? 'opacity=".72"' : ''}>${hasPictogram(id) ? pictogram(id, picSize) : icon(rid, picSize * .62, `x="${picSize * .19}" y="${picSize * .19}" opacity=".85"`)}</g>
      ${st === 'mastered' ? `<circle class="tick" cx="${r * .7}" cy="${-r * .7}" r="8"/><path d="M${r * .7 - 3.6} ${-r * .7} l2.4 2.6 l4.4 -5" class="tickmark"/>` : ''}
      <text class="label" y="${r + 14}" text-anchor="middle">${lines.map((t, i) => `<tspan x="0" dy="${i ? 12.5 : 0}">${esc(t)}</tspan>`).join('')}</text>
    </g>`;
  }).join('');

  const center = `<g class="center-medal" data-region="${rid}" data-r="46" style="color:${col}">
      <circle r="46" fill="${meta.deep}" stroke="${col}" stroke-width="4"/>
      <g transform="translate(-15 -30)" style="color:#fff">${icon(rid, 30)}</g>
      <text y="26" text-anchor="middle" class="medal-name">${meta.name}</text>
    </g>`;
  return `<g class="rad" data-rid="${rid}">${rings}<g class="edges">${edgeSvg}</g>${center}<g class="nodes">${nodes}</g></g>`;
}
