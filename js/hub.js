// Accueil : un petit hexagone central (total maîtrisé) entouré de six hexagones, un par région.
import { REGION, regionStats, totalStats } from './state.js';
import { esc } from './ui.js';
import { HUB_C, anchorOf, blobPath } from './radial.js';

// Point d'ancrage de chaque région (la caméra s'y pose en zoomant) ; calculé à la demande car il dépend des données chargées après l'import.
export const SPOTS = new Proxy({}, { get: (_, rid) => ({ ...anchorOf(rid), minis: [] }) });

// Zones : un hexagone vitré de la couleur de chaque région, autour d'un petit hexagone central.
const SECTORS = ['push', 'pull', 'legs', 'core', 'balance', 'prep'];
const MOUNTAINS = 'M-200 800V730L-90 672L-10 716L80 645L170 716L230 680L330 744L420 672L520 724L600 692V800Z';
function zones() {
  return SECTORS.map(rid => {
    const st = regionStats(rid), col = REGION[rid].color, d = blobPath(rid);
    return `<g class="zone" data-region="${rid}" role="button" tabindex="0" aria-label="${esc(REGION[rid].name)} : ${st.done} sur ${st.total}" style="color:${col}">
      <path class="z-glow" d="${d}"/><path class="z-face" d="${d}"/></g>`;
  }).join('');
}
// Nom de chaque région, au centre de sa zone.
function labels() {
  return SECTORS.map(rid => { const c = anchorOf(rid);
    return `<text class="sec-name" x="${c.x.toFixed(1)}" y="${(c.y + 5).toFixed(1)}" text-anchor="middle">${esc(REGION[rid].name)}</text>`; }).join('');
}

const arc = (cx, cy, r, frac) => {
  if (frac <= 0) return '';
  if (frac >= 0.9999) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none"/>`;
  const a = -Math.PI / 2, b = a + frac * 2 * Math.PI, p = t => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
  const [x1, y1] = p(a), [x2, y2] = p(b);
  return `<path d="M${x1} ${y1} A${r} ${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${x2} ${y2}" fill="none"/>`;
};

export function hubMarkup() {
  const tot = totalStats(), C = HUB_C;
  return `
    <defs><radialGradient id="core-glow"><stop offset="0" stop-color="#ffc94d" stop-opacity=".3"/><stop offset="1" stop-color="#ffc94d" stop-opacity="0"/></radialGradient></defs>
    <path class="mount" d="${MOUNTAINS}"/>
    ${zones()}
    <circle cx="${C.x}" cy="${C.y}" r="70" fill="url(#core-glow)" pointer-events="none"/>
    <g class="center" transform="translate(${C.x} ${C.y})">
      <circle r="40" class="c-bg"/>
      <circle r="34" class="c-track"/>
      <g class="c-arc" transform="translate(${-C.x} ${-C.y})">${arc(C.x, C.y, 34, tot.done / tot.total)}</g>
      <text class="c-num" y="4" text-anchor="middle">${tot.done}</text>
      <text class="c-sub" y="18" text-anchor="middle">/ ${tot.total}</text>
    </g>
    ${labels()}`;
}
