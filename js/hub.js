// Accueil : un nid d'abeille. Un hexagone central (total maîtrisé) et une tuile hexagonale par région,
// avec son icône, son nom, son nombre de compétences et un mini-graphe de sa progression.
import { REGION, regionStats, totalStats, status, byId, idsOf } from './state.js';
import { icon, esc } from './ui.js';

const C = { x: 200, y: 398 };                // centre de l'accueil (repère 400 x 800)
const R = 86, RC = 54;                       // rayon d'une tuile, de l'hexagone central
const TILES = {
  push:    { x: 100, y: 192 },
  pull:    { x: 300, y: 205 },
  legs:    { x: 76,  y: 418 },
  core:    { x: 324, y: 431 },
  balance: { x: 204, y: 640 },
};
// Position des régions : la caméra zoome au centre de leur tuile.
export const SPOTS = new Proxy({}, { get: (_, rid) => ({ ...TILES[rid], minis: [] }) });

// Hexagone à sommet vers le haut, angles arrondis.
function hexPath(r, rc = 9) {
  const v = [0, 1, 2, 3, 4, 5].map(i => { const a = (-90 + 60 * i) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; });
  const toward = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * rc / d, p[1] + (q[1] - p[1]) * rc / d]; };
  return v.map((p, i) => {
    const a = toward(p, v[(i + 5) % 6]), b = toward(p, v[(i + 1) % 6]);
    return `${i ? 'L' : 'M'}${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  }).join('') + 'Z';
}

// Mini-graphe : cinq compétences repères, une par palier, reliées en zigzag.
const MINI = [[-44, 24], [-22, 44], [0, 26], [22, 44], [44, 24]];
function miniGraph(rid) {
  const ids = idsOf(rid), pick = [];
  for (let t = 1; t <= 5; t++) {
    const of = ids.filter(id => byId[id].tier === t);
    const s = of.find(id => byId[id].landmark) || of[0];
    if (s) pick.push(s);
  }
  const pts = MINI.slice(0, pick.length);
  const links = pts.slice(1).map((p, i) => `<path class="ml ${status(pick[i]) === 'mastered' ? 'on' : ''}" d="M${pts[i][0]} ${pts[i][1]}L${p[0]} ${p[1]}"/>`).join('');
  const nodes = pts.map((p, i) => {
    const st = status(pick[i]);
    return `<g class="mn ${st}" transform="translate(${p[0]} ${p[1]})"><path d="${hexPath(9, 2.5)}"/>${st === 'mastered' ? icon('check', 11, 'x="-5.5" y="-5.5"') : ''}</g>`;
  }).join('');
  return links + nodes;
}

function tile(rid) {
  const r = REGION[rid], t = TILES[rid], st = regionStats(rid);
  return `
  <g class="tile" data-region="${rid}" transform="translate(${t.x} ${t.y})" style="color:${r.color}" role="button" tabindex="0" aria-label="${esc(r.name)} : ${st.done} sur ${st.total}">
    <path class="glow" d="${hexPath(R)}"/>
    <path class="face" d="${hexPath(R)}" fill="url(#tg-${rid})"/>
    <g class="glyph" transform="translate(-15 -72)">${icon(rid, 30)}</g>
    <text class="tname" y="-20" text-anchor="middle">${esc(r.name)}</text>
    <text class="tcount" y="-4" text-anchor="middle">${st.done ? `${st.done} / ${st.total}` : st.total} skills</text>
    ${miniGraph(rid)}
  </g>`;
}

// Silhouette de montagnes, très discrète, au pied de l'accueil.
const MOUNTAINS = 'M-200 800V700L-90 640L-10 690L80 610L170 690L230 650L330 720L420 640L520 700L600 660V800Z';

export function hubMarkup() {
  const tot = totalStats(), rids = Object.keys(TILES);
  const frac = tot.total ? tot.done / tot.total : 0;
  return `
    <defs>
      ${rids.map(rid => `<linearGradient id="tg-${rid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${REGION[rid].color}" stop-opacity=".30"/><stop offset="1" stop-color="${REGION[rid].color}" stop-opacity=".07"/></linearGradient>`).join('')}
    </defs>
    <path class="mount" d="${MOUNTAINS}"/>
    ${rids.map(tile).join('')}
    <g class="center" transform="translate(${C.x} ${C.y})">
      <path class="c-glow" d="${hexPath(RC)}"/>
      <path class="c-bg" d="${hexPath(RC)}"/>
      <g class="c-bars"><rect x="-13" y="-28" width="6" height="10" rx="1.5"/><rect x="-3" y="-33" width="6" height="15" rx="1.5"/><rect x="7" y="-39" width="6" height="21" rx="1.5"/></g>
      <text class="c-num" y="6" text-anchor="middle">${tot.done} / ${tot.total}</text>
      <text class="c-sub" y="21" text-anchor="middle">skills</text>
      <rect class="c-bar-bg" x="-22" y="30" width="44" height="3" rx="1.5"/><rect class="c-bar" x="-22" y="30" width="${(44 * frac).toFixed(1)}" height="3" rx="1.5"/>
    </g>`;
}
