// Accueil : un centre, un badge Fondations et cinq régions (plus Préparation en pastille).
import { REGION, FOND, regionStats, totalStats, nextUp, status, byId, level, MASTER_LEVEL } from './state.js';
import { icon, esc } from './ui.js';
import { pictogram, hasPictogram } from './figures.js';
import { radialHas, curatedIds, HUB_C, anchorOf, sectorLabelAt, WEDGE, EY } from './radial.js';

// Positions dans un repère 400 x 800 : centre, et point d'ancrage de chaque secteur (voir radial.js).
const C = HUB_C;
// Calculé à la demande : les positions dépendent des données, chargées après l'import.
export const SPOTS = new Proxy({}, { get: (_, rid) => ({ ...anchorOf(rid), minis: [] }) });

const arc = (cx, cy, r, frac) => {
  if (frac <= 0) return '';
  if (frac >= 0.9999) return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none"/>`;
  const a = -Math.PI / 2, b = a + frac * 2 * Math.PI;
  const p = t => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
  const [x1, y1] = p(a), [x2, y2] = p(b);
  return `<path d="M${x1} ${y1} A${r} ${r} 0 ${frac > 0.5 ? 1 : 0} 1 ${x2} ${y2}" fill="none"/>`;
};

// Région avec vue en cercles : de loin on ne voit qu'une étiquette discrète sous ses compétences clés (dessinées par le monde).
function chip(rid) {
  const r = REGION[rid], sp = SPOTS[rid], st = regionStats(rid), frac = st.total ? st.done / st.total : 0;
  return `
  <path class="spoke" d="M${C.x} ${C.y} C${(C.x + sp.x) / 2} ${C.y}, ${sp.x} ${(C.y + sp.y) / 2}, ${sp.x} ${sp.y}" style="color:${r.color}"/>
  <g class="chip" data-region="${rid}" transform="translate(${sp.x - 30} ${sp.y + 112})" style="color:${r.color}" role="button" tabindex="0" aria-label="${r.name} : ${st.done} sur ${st.total}">
    <rect class="chip-bg" x="-52" y="-17" width="104" height="38" rx="19"/>
    <text class="rname" y="-1" text-anchor="middle">${r.name}</text>
    <text class="rcount" y="13" text-anchor="middle">${st.done} / ${st.total}</text>
    <rect class="bar-bg" x="-34" y="17" width="68" height="4" rx="2"/><rect class="bar" x="-34" y="17" width="${68 * frac}" height="4" rx="2"/>
  </g>`;
}

// Région en vue circulaire : plus de plaque, seulement le fil vers ses compétences clés.
function cloud(rid) {
  if (radialHas(rid)) {
    return '';
  }
  const r = REGION[rid], sp = SPOTS[rid], st = regionStats(rid);
  const frac = st.total ? st.done / st.total : 0;
  const minis = nextUp(rid, 3, radialHas(rid) ? curatedIds(rid) : null);
  const miniSvg = sp.minis.map(([dx, dy], i) => {
    const id = minis[i];
    const cx = sp.x + dx, cy = sp.y + dy;
    if (!id) {
      return `<g transform="translate(${cx} ${cy})" class="mini done" style="color:${r.color}"><circle r="15"/>${st.done === st.total ? icon('check', 16, 'x="-8" y="-8"') : icon('lock', 14, 'x="-7" y="-7"')}</g>`;
    }
    const s = byId[id];
    return `<g transform="translate(${cx} ${cy})" class="mini ${status(id)}" data-skill="${id}" style="color:${r.color}" role="button" aria-label="${esc(s.name)}">
      <circle r="${s.landmark ? 19 : 16}"/>${hasPictogram(id) ? `<g transform="translate(-13 -13)">${pictogram(id, 26)}</g>` : `<text y="5" text-anchor="middle">${s.tier}</text>`}
      ${level(id) ? `<circle r="${s.landmark ? 19 : 16}" class="lvl" pathLength="3" stroke-dasharray="${level(id)} 3"/>` : ''}
    </g>`;
  }).join('');
  const links = sp.minis.map(([dx, dy]) => `<path d="M${sp.x} ${sp.y + 20} Q${sp.x + dx * .3} ${sp.y + dy * .5} ${sp.x + dx} ${sp.y + dy}" class="mini-link" style="color:${r.color}"/>`).join('');
  return `
  <path class="spoke" d="M${C.x} ${C.y} C${(C.x + sp.x) / 2} ${C.y}, ${sp.x} ${(C.y + sp.y) / 2}, ${sp.x} ${sp.y}" style="color:${r.color}"/>
  ${links}${miniSvg}
  <g class="region" data-region="${rid}" transform="translate(${sp.x} ${sp.y})" style="color:${r.color};--deep:${r.deep}" role="button" tabindex="0" aria-label="${r.name} : ${st.done} sur ${st.total}">
    <rect class="cloud" x="-72" y="-30" width="144" height="76" rx="38"/>
    <circle class="disc" cy="-34" r="33"/>
    <g class="glyph" transform="translate(-14 -48)">${icon(rid, 28)}</g>
    <text class="rname" y="14" text-anchor="middle">${r.name}</text>
    <text class="rcount" y="31" text-anchor="middle">${st.done} / ${st.total}</text>
    <rect class="bar-bg" x="-44" y="37" width="88" height="6" rx="3"/>
    <rect class="bar" x="-44" y="37" width="${88 * frac}" height="6" rx="3"/>
  </g>`;
}

// Secteurs : un halo de la couleur de chaque région, qui s'estompe vers l'extérieur et se fond dans ses voisins.
const SECTORS = ['push', 'pull', 'legs', 'core', 'balance'];
// Fond des secteurs : la couleur dépend de l'angle autour du centre et passe directement d'une région
// à sa voisine ; elle reste pleine près du centre et ne s'estompe que vers l'extérieur.
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
let sectorImg = null;
function sectorImage() {
  if (sectorImg) return sectorImg;
  const X0 = -200, Y0 = -100, W = 800, H = 1000, S = .25;          // zone couverte (unités accueil), résolution
  const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
  const g = cv.getContext('2d'), img = g.createImageData(cv.width, cv.height);
  const stops = SECTORS.map(rid => [WEDGE[rid], hex(REGION[rid].color)]).sort((a, b) => a[0] - b[0]);
  const smooth = x => x * x * (3 - 2 * x);
  for (let j = 0; j < cv.height; j++) for (let i = 0; i < cv.width; i++) {
    const x = X0 + i / S - HUB_C.x, y = (Y0 + j / S - HUB_C.y) / EY;
    let a = Math.atan2(y, x) * 180 / Math.PI;
    // secteurs voisins de part et d'autre de l'angle
    let k = stops.findIndex(st => st[0] > a); if (k < 0) k = 0;
    const p = stops[(k + stops.length - 1) % stops.length], n = stops[k];
    let span = n[0] - p[0]; if (span <= 0) span += 360;
    let u = a - p[0]; if (u < 0) u += 360;
    const f = smooth(Math.min(1, Math.max(0, (u / span - .25) / .5)));   // couleur pure au cœur du secteur, fondu entre les deux
    const r = Math.hypot(x, y), fade = 1 - smooth(Math.min(1, Math.max(0, (r - 190) / 110)));
    const o = (j * cv.width + i) * 4;
    for (let c = 0; c < 3; c++) img.data[o + c] = p[1][c] + (n[1][c] - p[1][c]) * f;
    img.data[o + 3] = 255 * .42 * fade;
  }
  g.putImageData(img, 0, 0);
  return (sectorImg = `<image class="sectors" href="${cv.toDataURL()}" x="${X0}" y="${Y0}" width="${W}" height="${H}" preserveAspectRatio="none"/>`);
}
function sectors() {
  const names = SECTORS.map(rid => { const p = sectorLabelAt(rid, 232), x = Math.min(352, Math.max(48, p.x)) + (rid === 'legs' ? 4 : 0), st = regionStats(rid);
    return `<g class="sec-label" transform="translate(${x.toFixed(1)} ${(p.y + (rid === 'legs' ? 62 : 0)).toFixed(1)})">
      <g class="sec-ico" transform="translate(-11 -34)">${icon(rid, 22)}</g>
      <text class="sec-name" y="-2" text-anchor="middle">${esc(REGION[rid].name)}</text>
      <text class="sec-count" y="12" text-anchor="middle">${st.done ? `${st.done} / ${st.total}` : st.total} skills</text></g>`; }).join('');
  return { grads: '', halos: sectorImage(), names };
}

// Hexagone central (sommet vers le haut, angles arrondis).
const HEX = (() => { const r = 52, rc = 9, v = [0, 1, 2, 3, 4, 5].map(i => { const a = (-90 + 60 * i) * Math.PI / 180; return [r * Math.cos(a), r * Math.sin(a)]; });
  const to = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * rc / d, p[1] + (q[1] - p[1]) * rc / d]; };
  return v.map((p, i) => { const a = to(p, v[(i + 5) % 6]), b = to(p, v[(i + 1) % 6]); return `${i ? 'L' : 'M'}${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`; }).join('') + 'Z'; })();

export function hubMarkup() {
  const tot = totalStats();
  const sec = sectors();
  return `
    <defs>
      <radialGradient id="core-glow"><stop offset="0" stop-color="#ffc94d" stop-opacity=".35"/><stop offset="1" stop-color="#ffc94d" stop-opacity="0"/></radialGradient>
      ${sec.grads}
    </defs>
    ${sec.halos}
    <circle cx="${C.x}" cy="${C.y}" r="90" fill="url(#core-glow)"/>
    ${sec.names}
    ${['push', 'pull', 'legs', 'core', 'balance'].map(cloud).join('')}
    <g class="center" transform="translate(${C.x} ${C.y})">
      <path class="c-glow" d="${HEX}"/>
      <path class="c-bg" d="${HEX}"/>
      <g class="c-bars"><rect x="-13" y="-31" width="6" height="10" rx="1.5"/><rect x="-3" y="-36" width="6" height="15" rx="1.5"/><rect x="7" y="-42" width="6" height="21" rx="1.5"/></g>
      <text class="c-num" y="6" text-anchor="middle">${tot.done} / ${tot.total}</text>
      <text class="c-sub" y="21" text-anchor="middle">skills</text>
    </g>`;
}
