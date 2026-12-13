// Accueil : un petit hexagone central (total maîtrisé) entouré de six hexagones, un par région.
import { REGION, regionStats, totalStats } from './state.js';
import { icon, esc } from './ui.js';
import { HUB_C, RC, RO, EY, anchorOf, cellCenter, labelAt, hexVerts, roundedPath } from './radial.js';

// Point d'ancrage de chaque région (la caméra s'y pose en zoomant) ; calculé à la demande car il dépend des données chargées après l'import.
export const SPOTS = new Proxy({}, { get: (_, rid) => ({ ...anchorOf(rid), minis: [] }) });

// Zones : un hexagone vitré de la couleur de chaque région, autour d'un petit hexagone central.
const SECTORS = ['push', 'pull', 'legs', 'core', 'balance', 'prep'];
const hexAt = (c, r) => roundedPath(hexVerts(c.x, c.y, r), 10);
const MOUNTAINS = 'M-200 800V730L-90 672L-10 716L80 645L170 716L230 680L330 744L420 672L520 724L600 692V800Z';
function zones() {
  return SECTORS.map(rid => {
    const c = cellCenter(rid), st = regionStats(rid), col = REGION[rid].color, d = hexAt(c, RO);
    return `<g class="zone" data-region="${rid}" role="button" tabindex="0" aria-label="${esc(REGION[rid].name)} : ${st.done} sur ${st.total}" style="color:${col}">
      <path class="z-glow" d="${d}"/><path class="z-face" d="${d}" fill="url(#zg-${rid})"/></g>`;
  }).join('');
}
function zoneDefs() {
  return SECTORS.map(rid => `<linearGradient id="zg-${rid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${REGION[rid].color}" stop-opacity=".30"/><stop offset="1" stop-color="${REGION[rid].color}" stop-opacity=".07"/></linearGradient>`).join('');
}
// Étiquette d'une région : icône, nom et nombre de skills, au centre haut de sa cellule.
function labels() {
  return SECTORS.map(rid => {
    const c = labelAt(rid), st = regionStats(rid);
    return `<g class="sec-label" transform="translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})">
      <g class="sec-ico" transform="translate(-11 -34)">${icon(rid, 22)}</g>
      <text class="sec-name" y="-2" text-anchor="middle">${esc(REGION[rid].name)}</text>
      <text class="sec-count" y="12" text-anchor="middle">${st.done ? `${st.done} / ${st.total}` : st.total} skills</text></g>`;
  }).join('');
}

export function hubMarkup() {
  const tot = totalStats(), HEX = hexAt(HUB_C, RC);
  return `
    <defs>${zoneDefs()}</defs>
    <path class="mount" d="${MOUNTAINS}"/>
    ${zones()}
    <g class="center" transform="translate(${HUB_C.x} ${HUB_C.y})">
      <path class="c-glow" transform="translate(${-HUB_C.x} ${-HUB_C.y})" d="${HEX}"/>
      <path class="c-bg" transform="translate(${-HUB_C.x} ${-HUB_C.y})" d="${HEX}"/>
      <g class="c-bars"><rect x="-13" y="-34" width="6" height="10" rx="1.5"/><rect x="-3" y="-39" width="6" height="15" rx="1.5"/><rect x="7" y="-45" width="6" height="21" rx="1.5"/></g>
      <text class="c-num" y="6" text-anchor="middle">${tot.done} / ${tot.total}</text>
      <text class="c-sub" y="22" text-anchor="middle">skills</text>
    </g>
    ${labels()}`;
}
