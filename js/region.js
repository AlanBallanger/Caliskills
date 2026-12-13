// Carte d'une région : graphe SVG déplaçable et zoomable, sélection avec mise en évidence des liens.
import { REGION, FOND, idsOf, byId, kids, closure, level, status, regionOf, store, goalSteps, MASTER_LEVEL, UNLOCK_LEVEL, depthOf } from './state.js';
import { layoutRegion, ROW } from './layout.js';
import { esc, wrap } from './ui.js';

const rOf = id => byId[id].landmark ? 25 : 14 + byId[id].tier * 1.6;
const color = id => (REGION[regionOf[id]] || REGION.prep).color;

function ringPaths(r, col, l, locked) {
  let out = '';
  for (let i = 0; i < 3; i++) {
    const a0 = -Math.PI / 2 + i * 2 * Math.PI / 3 + .16, a1 = a0 + 2 * Math.PI / 3 - .32;
    const p = a => [r * Math.cos(a), r * Math.sin(a)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    const c = i < l ? col : locked ? '#3b3f73' : col + '66';
    out += `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${c}" stroke-width="${Math.max(3.5, r * .22).toFixed(1)}" fill="none" stroke-linecap="round"/>`;
  }
  return out;
}

export function mountRegion(host, rid, { focusId, onSelect, getSelected }) {
  const meta = rid === 'fond' ? FOND : REGION[rid];
  const ids = idsOf(rid);
  const set = new Set(ids);
  const lay = layoutRegion(ids);
  const { pos } = lay;
  const PAD = 70;
  const W = lay.width + PAD * 2, H = lay.height + PAD * 2;

  // Arêtes (parent en bas, enfant en haut).
  const edges = [];
  ids.forEach(id => byId[id].prerequisites.forEach(p => { if (set.has(p)) edges.push([p, id]); }));
  const edgeSvg = edges.map(([a, b]) => {
    const A = pos[a], B = pos[b], ra = rOf(a), rb = rOf(b);
    const x1 = A.x + PAD, y1 = A.y + PAD - ra, x2 = B.x + PAD, y2 = B.y + PAD + rb, m = (y1 + y2) / 2;
    return `<path class="edge" data-a="${a}" data-b="${b}" d="M${x1} ${y1} C${x1} ${m}, ${x2} ${m}, ${x2} ${y2}"/>`;
  }).join('');

  const nodeSvg = ids.map(id => {
    const s = byId[id], p = pos[id], r = rOf(id), col = color(id);
    const st = status(id), l = level(id);
    const lines = wrap(s.name, 15);
    const cross = s.prerequisites.some(q => !set.has(q)) || kids[id].some(q => !set.has(q));
    let glyph = '';
    if (st === 'mastered') glyph = `<circle r="${r * .55}" fill="${col}"/><path d="M${-r * .26} 0 L${-r * .05} ${r * .22} L${r * .3} ${-r * .2}" stroke="#14172e" stroke-width="${Math.max(2, r * .14)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
    else if (st === 'locked') glyph = `<g stroke="#5a60a0" fill="none" stroke-width="${Math.max(1.6, r * .1)}" stroke-linecap="round"><rect x="${-r * .26}" y="${-r * .06}" width="${r * .52}" height="${r * .4}" rx="2" fill="#5a60a0"/><path d="M${-r * .15} ${-r * .06} v${-r * .1} a${r * .15} ${r * .15} 0 0 1 ${r * .3} 0 v${r * .1}"/></g>`;
    else glyph = `<text y="${r * .3}" text-anchor="middle" font-size="${r * .9}" font-weight="900" fill="${col}">${l || s.tier}</text>`;
    return `<g class="node st-${st}${s.landmark ? ' landmark' : ''}" data-id="${id}" transform="translate(${p.x + PAD} ${p.y + PAD})" role="button" aria-label="${esc(s.name)}">
      ${s.landmark ? `<circle class="halo" r="${r + 7}" stroke="${col}"/>` : ''}
      <circle class="body" r="${r}" fill="${st === 'locked' ? '#1c2046' : st === 'open' ? '#151833' : col + (st === 'mastered' ? '55' : '38')}"/>
      ${ringPaths(r, col, l, st === 'locked')}
      ${glyph}
      ${cross ? `<circle class="cross" cx="${r * .72}" cy="${-r * .72}" r="4.5"/>` : ''}
      <text class="label" y="${r + 15}" text-anchor="middle">${lines.map((t, i) => `<tspan x="0" dy="${i ? 12.5 : 0}">${esc(t)}</tspan>`).join('')}</text>
    </g>`;
  }).join('');

  // Bandeaux de paliers.
  const bands = [];
  for (let t = lay.minTier; t <= lay.maxTier; t++) {
    const y = (lay.maxTier - t) * ROW + PAD;
    bands.push(`<text class="band" x="10" y="${y - 38}">ÉTAPE ${t}</text><line class="bandline" x1="0" x2="${W}" y1="${y - 46}" y2="${y - 46}"/>`);
  }

  host.innerHTML = `<svg class="map" id="map" role="group" aria-label="Carte ${meta.name}">
    <g id="vp"><g>${bands.join('')}</g><g id="edges">${edgeSvg}</g><g id="nodes">${nodeSvg}</g></g></svg>`;
  const svg = host.querySelector('#map'), vp = svg.querySelector('#vp');

  // ----- Vue : déplacement, zoom, pincement -----
  const view = { x: 0, y: 0, k: 1 };
  let vw = 0, vh = 0;
  const kMin = 0.18, kMax = 2.4;
  const apply = () => {
    vp.setAttribute('transform', `translate(${view.x.toFixed(1)} ${view.y.toFixed(1)}) scale(${view.k.toFixed(3)})`);
    svg.dataset.zoom = view.k < .5 ? 'far' : view.k < .95 ? 'mid' : 'near';
  };
  const measure = () => { const b = svg.getBoundingClientRect(); vw = b.width; vh = b.height; };
  const zoomAt = (sx, sy, f) => {
    const nk = Math.max(kMin, Math.min(kMax, view.k * f)), r = nk / view.k;
    view.x = sx - (sx - view.x) * r; view.y = sy - (sy - view.y) * r; view.k = nk; apply();
  };
  // yFrac : position verticale visée (0,5 = milieu ; plus haut quand la fiche occupe le bas de l'écran).
  const centerOn = (id, k, yFrac = 0.5) => {
    const p = pos[id]; if (!p) return;
    view.k = k; view.x = vw / 2 - (p.x + PAD) * k; view.y = vh * yFrac - (p.y + PAD) * k; apply();
  };
  const fit = () => {
    measure();
    const k = Math.max(kMin, Math.min(1, Math.min(vw / W, vh / H) * 0.96));
    view.k = k; view.x = (vw - W * k) / 2; view.y = (vh - H * k) / 2; apply();
  };
  const startView = () => {
    measure();
    if (focusId && pos[focusId]) return centerOn(focusId, 1.05, 0.26);
    // Cadrage de départ : les premières étapes à travailler en bas d'écran, l'arbre qui monte au-dessus.
    const work = ids.filter(i => status(i) === 'open' || status(i) === 'progress');
    const k = Math.min(1, vw / W);
    if (k < .55 && work.length) {
      const kk = .7;
      const anchor = work.reduce((b, i) => closure(i, 'next').size > closure(b, 'next').size ? i : b, work[0]);
      const cx = pos[anchor].x, cy = pos[anchor].y;
      view.k = kk; view.x = vw / 2 - (cx + PAD) * kk; view.y = vh * .74 - (cy + PAD) * kk; apply();
    } else fit();
  };

  const ptrs = new Map(); let moved = 0, pinch = 0;
  svg.addEventListener('pointerdown', e => {
    svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  svg.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    if (ptrs.size === 1) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
      view.x += dx; view.y += dy; p.x = e.clientX; p.y = e.clientY; apply();
    } else if (ptrs.size === 2) {
      p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
      const rect = svg.getBoundingClientRect();
      if (pinch) zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, d / pinch);
      pinch = d; moved = 99;
    }
  });
  const end = e => {
    const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); pinch = 0;
    if (had && ptrs.size === 0 && moved < 8 && e.type === 'pointerup') {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.node');
      onSelect(el ? el.dataset.id : null);
    }
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => {
    e.preventDefault(); const r = svg.getBoundingClientRect();
    zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * .0015));
  }, { passive: false });

  // ----- Mise en évidence -----
  const nodeEls = new Map([...svg.querySelectorAll('.node')].map(n => [n.dataset.id, n]));
  const edgeEls = [...svg.querySelectorAll('.edge')];
  function highlight(sel, goalPath) {
    let on = null;
    if (sel) { on = new Set([sel, ...closure(sel, 'pre'), ...closure(sel, 'next')]); }
    else if (goalPath) on = goalPath;
    nodeEls.forEach((el, id) => {
      el.classList.toggle('dim', !!on && !on.has(id));
      el.classList.toggle('sel', id === sel);
      el.classList.toggle('rel', !!on && on.has(id));
    });
    edgeEls.forEach(el => {
      const a = el.dataset.a, b = el.dataset.b;
      el.classList.toggle('dim', !!on && !(on.has(a) && on.has(b)));
      el.classList.toggle('hot', !!on && on.has(a) && on.has(b));
      el.classList.toggle('done', level(a) >= UNLOCK_LEVEL);
    });
  }

  requestAnimationFrame(() => { startView(); });
  const ro = new ResizeObserver(() => { if (!vw) startView(); measure(); });
  ro.observe(svg);

  return {
    zoom: f => zoomAt(vw / 2, vh / 2, f),
    fit, centerOn, highlight,
    has: id => !!pos[id],
    destroy: () => ro.disconnect(),
    count: ids.length,
  };
}
