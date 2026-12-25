// Accueil : une roue de quatre quartiers (un par région), avec sa figure, son avancement, et le total maîtrisé au centre.
import { REGION, regionStats, totalStats } from './state.js';
import { esc } from './ui.js';
import { HUB_C, anchorOf } from './radial.js';

// Point d'ancrage de chaque région (la caméra s'y pose en zoomant) ; calculé à la demande car il dépend des données chargées après l'import.
export const SPOTS = new Proxy({}, { get: (_, rid) => ({ ...anchorOf(rid), minis: [] }) });

export const WHEEL_R = 176, CORE_R = 54;   // rayon de la roue et du disque central, dans le repère de la roue
// Quartier en haut à gauche, coins arrondis ; les trois autres en sont le reflet.
const QUAD = 'M-17 -4L-163 -4A13 13 0 0 1 -176 -17A159 159 0 0 1 -17 -176A13 13 0 0 1 -4 -163L-4 -17A13 13 0 0 1 -17 -4Z';
const SECTORS = [
  { rid: 'push', sx: 1, sy: 1, img: [-158, -120, 150, 56] },
  { rid: 'pull', sx: -1, sy: 1, img: [12, -140, 142, 75] },
  { rid: 'legs', sx: 1, sy: -1, img: [-118, 62, 96, 103] },
  { rid: 'core', sx: -1, sy: -1, img: [14, 58, 106, 103] },
];
// Nombre affiché au centre : il défile vers le nouveau total quand on revient à l'accueil.
export const shown = { n: null };

export function hubMarkup() {
  const tot = totalStats(), C = HUB_C;
  shown.n ??= tot.done;
  const quads = SECTORS.map(({ rid, sx, sy, img }) => {
    const st = regionStats(rid), m = REGION[rid], tf = `scale(${sx} ${sy})`, x = sx > 0 ? -162 : 162, an = sx > 0 ? 'start' : 'end', y = sy > 0 ? -38 : 34;
    const p = st.done ? CORE_R + 7 + (WHEEL_R - CORE_R - 7) * st.done / st.total : 0;
    return `<g class="zone" data-region="${rid}" role="button" tabindex="0" aria-label="${esc(m.name)} : ${st.done} sur ${st.total}">
      <clipPath id="q-${rid}"><path d="${QUAD}" transform="${tf}"/></clipPath>
      <g clip-path="url(#q-${rid})"><path d="${QUAD}" transform="${tf}" fill="${m.dim}"/>${p ? `<circle r="${p.toFixed(1)}" fill="${m.mid}"/>` : ''}
      <image href="./assets/muscle/hero/${rid}.webp" x="${img[0]}" y="${img[1]}" width="${img[2]}" height="${img[3]}"/></g>
      <text class="sec-name" x="${x}" y="${y}" text-anchor="${an}">${esc(m.name)}</text><text class="sec-n" x="${x}" y="${y + 18}" text-anchor="${an}">${st.done} / ${st.total}</text></g>`;
  }).join('');
  return `<g class="wheel" transform="translate(${C.x} ${C.y})">${quads}</g>
    <g class="center"><circle r="${CORE_R}" class="c-bg"/>
      <text class="c-num" y="7" text-anchor="middle">${shown.n}</text>
      <text class="c-sub" y="26" text-anchor="middle">sur ${tot.total}</text></g>`;
}
