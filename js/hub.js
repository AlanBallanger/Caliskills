// Accueil : un centre, un badge Fondations et cinq régions (plus Préparation en pastille).
import { REGION, FOND, regionStats, totalStats, nextUp, status, byId, level, MASTER_LEVEL } from './state.js';
import { icon, esc } from './ui.js';
import { pictogram, hasPictogram } from './figures.js';
import { radialHas, curatedIds } from './radial.js';

// Positions dans un repère 400 x 800.
const C = { x: 200, y: 372 };
export const SPOTS = {
  push:    { x: 108,  y: 218, minis: [[-58, 78], [-2, 94], [58, 74]] },
  pull:    { x: 292, y: 218, minis: [[-58, 74], [2, 94], [58, 78]] },
  legs:    { x: 108,  y: 508, minis: [[-60, 70], [-4, 86], [52, 62]] },
  core:    { x: 292, y: 508, minis: [[-52, 62], [4, 86], [60, 70]] },
  balance: { x: 200, y: 636, minis: [[-124, 16], [-112, 74], [124, 46]] },
};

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

export function hubMarkup() {
  const tot = totalStats();
  const fs = regionStats('fond');
  const fdone = fs.done === fs.total;
  const prep = regionStats('prep');
  return `
    <defs>
      <radialGradient id="core-glow"><stop offset="0" stop-color="#ffc94d" stop-opacity=".35"/><stop offset="1" stop-color="#ffc94d" stop-opacity="0"/></radialGradient>
    </defs>
    <circle cx="${C.x}" cy="${C.y}" r="140" fill="url(#core-glow)"/>
    <path class="spoke fond" d="M200 140 L200 ${C.y - 66}"/>
    ${['push', 'pull', 'legs', 'core', 'balance'].map(cloud).join('')}
    <g class="fond-badge ${fdone ? 'done' : ''}" data-region="fond" transform="translate(200 92)" role="button" tabindex="0" aria-label="Fondations : ${fs.done} sur ${fs.total}">
      <path class="hex" d="M0 -46 L40 -23 L40 23 L0 46 L-40 23 L-40 -23 Z"/>
      <g transform="translate(-16 -26)" class="hexicon">${icon(fdone ? 'fondDone' : 'fond', 32)}</g>
      <rect class="pill" x="-62" y="30" width="124" height="34" rx="17"/>
      <text class="pname" y="45" text-anchor="middle">Fondations</text>
      <text class="psub" y="59" text-anchor="middle">${fdone ? 'Terminé' : `${fs.done} / ${fs.total}`}</text>
    </g>
    <g class="center" transform="translate(${C.x} ${C.y})">
      <circle r="68" class="c-bg"/>
      <circle r="62" class="c-track"/>
      <g class="c-arc" transform="translate(${-C.x} ${-C.y})">${arc(C.x, C.y, 62, tot.done / tot.total)}</g>
      <text class="c-num" y="10" text-anchor="middle">${tot.done}</text>
      <text class="c-sub" y="30" text-anchor="middle">/ ${tot.total}</text>
      <text class="c-sub" y="44" text-anchor="middle">maîtrisées</text>
    </g>
    <g class="region prep" data-region="prep" transform="translate(200 752)" style="color:${REGION.prep.color}" role="button" tabindex="0" aria-label="Préparation : ${prep.done} sur ${prep.total}">
      <rect class="pillbtn" x="-84" y="-18" width="168" height="36" rx="18"/>
      <g transform="translate(-72 -10)">${icon('prep', 20)}</g>
      <text x="-46" y="5" class="pname2">Préparation</text>
      <text x="76" y="5" text-anchor="end" class="pcount">${prep.done}/${prep.total}</text>
    </g>`;
}
