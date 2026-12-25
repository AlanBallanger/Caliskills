// Pictogrammes de mouvements : silhouettes pleines (ombre) d'un pratiquant, de profil ou de face.
import { MOVE3D } from './muscles.js';
// Repère 64 x 64, sol à y = 58. Chaque pose empile des formes pleines (membres à épaisseur variable),
// fondues en une seule silhouette par un filtre ; les membres du second plan sont plus sombres.

let cur = null;
const add = (layer, s) => { cur[layer] += s; };

function capsule(p, q, r1, r2) {
  const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len, f = v => v.toFixed(1);
  return `<path d="M${f(p[0] + nx * r1)} ${f(p[1] + ny * r1)}L${f(q[0] + nx * r2)} ${f(q[1] + ny * r2)}L${f(q[0] - nx * r2)} ${f(q[1] - ny * r2)}L${f(p[0] - nx * r1)} ${f(p[1] - ny * r1)}Z"/>` +
    `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${f(r1)}"/><circle cx="${f(q[0])}" cy="${f(q[1])}" r="${f(r2)}"/>`;
}
// pts : articulations ; rr : [rayon au début, rayon à la fin], interpolés selon la longueur parcourue.
function chain(pts, rr, far = false) {
  const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  let acc = 0, out = '';
  const rad = d => rr[0] + (rr[1] - rr[0]) * (d / total);
  lens.forEach((l, i) => { out += capsule(pts[i], pts[i + 1], rad(acc), rad(acc + l)); acc += l; });
  add(far ? 'far' : 'main', out);
}
const body = (pts, far) => chain(pts, [3.8, 8.4], far);        // des pieds aux épaules
const torso = (pts, far) => chain(pts, [8.2, 6.6], far);       // épaules vers hanches
const arm = (pts, far) => { chain(pts, [4.8, 3.4], far); const e = pts[pts.length - 1]; add(far ? 'far' : 'main', `<circle cx="${e[0]}" cy="${e[1]}" r="3.9"/>`); };
const leg = (pts, far) => chain(pts, [6, 3.2], far);
const head = (x, y) => add('main', `<circle cx="${x}" cy="${y}" r="6.6"/>`);
const prop = (d, o = .5, w = 3.4) => add('props', `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`);
const floor = () => prop('M3 58.5H61', .45, 3);
const arrowDown = x => prop(`M${x} 4V12M${x - 5} 8L${x} 12L${x + 5} 8`, .9, 3.6);
const arrowUp = x => prop(`M${x} 24V6M${x - 5} 11L${x} 6L${x + 5} 11`, .9, 3.6);
const arrowFwd = (x, y) => prop(`M${x} ${y}H${x + 12}M${x + 7} ${y - 4}L${x + 12} ${y}L${x + 7} ${y + 4}`, .9, 3.6);
const bars2 = y => prop(`M3 ${y}H21M43 ${y}H61M12 ${y}V58M52 ${y}V58`, .6, 3.4);

const POSES = {
  'wall-push-up': () => { prop('M58 6V58', .5, 4); body([[12, 55], [20, 45.5], [28.5, 35], [42, 18]]); arm([[42, 19], [50, 22], [57, 21]]); head(43.5, 9.5); },
  'incline-push-up': () => { prop('M42 40H60V58H42Z', .55, 3.4); body([[6, 55], [16, 48], [27, 40.6], [44, 28]]); arm([[44, 29], [48.5, 34], [51, 39]]); head(50, 22.5); },
  'push-up': () => { body([[7, 54], [26, 44.5], [45, 34]]); arm([[45, 34], [45.5, 45], [46, 55]]); head(52.5, 28.5); floor(); },
  'diamond-push-up': () => { body([[7, 54], [26, 44.5], [45, 34]]); arm([[45, 34], [45.5, 45], [46, 55]]); head(52.5, 28.5); prop('M46 46L53 52L46 58L39 52Z', .95, 3.2); floor(); },
  // Vue de face : le corps part vers le fond, un bras plié, un bras tendu.
  'archer-push-up': () => { chain([[30, 33], [30, 12]], [9, 7], true); chain([[19, 38], [43, 36]], [5, 5]); arm([[19, 38], [9, 47], [6, 56]]); arm([[43, 36], [51, 47], [59, 56]]); head(30, 28.5); floor(); },
  'one-arm-push-up': () => { body([[7, 54], [26, 44.5], [45, 34]]); arm([[44, 36], [37, 41.5], [29, 43.5]], true); arm([[45, 34], [45.5, 45], [46, 55]]); head(52.5, 28.5); floor(); },
  'pike-push-up': () => { body([[10, 55], [17.5, 35], [25, 14], [36, 30]]); arm([[36, 30], [47, 42], [42, 55]]); head(41, 36); floor(); },
  'elbow-lever': () => { body([[6, 41], [28, 41], [47, 39]]); arm([[46, 40], [34, 45], [34, 55]]); head(55, 34); floor(); },
  'pseudo-planche-push-up': () => { body([[5, 54], [24.5, 43.5], [40, 33]]); arm([[40, 33], [33, 44], [26, 55]]); head(47, 28.5); floor(); },
  'planche-lean': () => { body([[4, 54], [25, 45], [46, 34]]); arm([[46, 34], [41, 45], [36, 55]]); head(53.5, 29.5); arrowFwd(46, 12); floor(); },
  'planche-tuck': () => { body([[22, 46], [32, 43.5], [24, 34], [32, 31.5], [40, 35]]); arm([[40, 35], [39, 45], [38, 55]]); head(48, 31); floor(); },
  'planche-advanced-tuck': () => { body([[17, 47], [27, 44], [18, 36], [42, 36]]); arm([[42, 36], [41, 46], [40, 55]]); head(50, 32.5); floor(); },
  'planche-straddle': () => { leg([[18, 36], [3, 45]], true); body([[3, 29], [18, 36], [44, 36]]); arm([[44, 36], [43, 46], [42, 55]]); head(52, 32.5); floor(); },
  'planche': () => { body([[3, 36], [44, 36]]); arm([[44, 36], [43, 46], [42, 55]]); head(52, 32.5); floor(); },
  'planche-push-up': () => { body([[3, 43], [44, 43]]); arm([[44, 43], [36, 49.5], [42, 55]]); head(52, 39); arrowUp(57); floor(); },
  // Barres parallèles vues de face.
  'support-hold': () => { bars2(35); chain([[24, 17], [40, 17]], [5, 5]); arm([[24, 17], [18, 26], [13, 34]]); arm([[40, 17], [46, 26], [51, 34]]); torso([[32, 17], [32, 38]]); leg([[29, 38], [28, 47], [27, 56]], true); leg([[35, 38], [36, 47], [37, 56]], true); head(32, 9); },
  'dip': () => { bars2(35); chain([[24, 22], [40, 22]], [5, 5]); arm([[24, 22], [9, 28], [13, 34]]); arm([[40, 22], [55, 28], [51, 34]]); torso([[32, 22], [32, 42]]); leg([[29, 42], [28, 49], [27, 56]], true); leg([[35, 42], [36, 49], [37, 56]], true); head(32, 14); },
  'dip-negative': () => { bars2(35); chain([[24, 29], [40, 29]], [5, 5]); arm([[24, 29], [7, 32], [13, 35]]); arm([[40, 29], [57, 32], [51, 35]]); torso([[32, 29], [32, 46]]); leg([[29, 46], [28, 51], [27, 56]], true); leg([[35, 46], [36, 51], [37, 56]], true); head(32, 21); arrowDown(32); },
  // Côté : bras décalé pour se lire devant le torse, jambes à l'horizontale.
  'l-sit-dip': () => { prop('M10 29H46M14 29V58M42 29V58', .6, 3.4); body([[58, 34], [44, 34], [29, 34], [30, 15]]); arm([[30, 16], [23, 23], [34, 29]]); head(31, 7); },
};

const DEFS = '<defs><filter id="sil" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="1.15" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8"/></filter></defs>';

export const hasPictogram = id => id in POSES || id in MOVE3D;
export function pictogram(id, size = 28, attrs = '') {
  if (MOVE3D[id]) return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" ${attrs}><image href="./assets/muscle/icons/${id}.webp" width="64" height="64"/></svg>`;
  const draw = POSES[id];
  if (!draw) return '';
  cur = { main: '', far: '', props: '' };
  draw();
  const { main, far, props } = cur; cur = null;
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" fill="currentColor" stroke="none" aria-hidden="true" ${attrs}>${DEFS}` +
    `${props}${far ? `<g filter="url(#sil)" opacity=".55">${far}</g>` : ''}<g filter="url(#sil)">${main}</g></svg>`;
}
export const POSE_IDS = Object.keys(POSES);
