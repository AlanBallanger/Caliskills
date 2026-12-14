// Monde continu : l'accueil et la vue radiale d'une région partagent le même écran.
// Aller dans une région = zoomer à l'intérieur de sa bulle ; en sortir = dézoomer.
import { closure, level } from './state.js';
import { SPOTS, hubMarkup } from './hub.js';
import { radialMarkup, radialPos, radialRegions, regionSize, FIT_RADIUS, RAD_HUB } from './radial.js';

let ZOOM = 2.5;
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function createWorld(host, { onRegion, onSkill, onSelect, onMode }) {
  host.innerHTML = `<svg class="world" id="world" role="group" aria-label="Carte des compétences"><g id="cam"><g id="hub-layer" class="hub"></g><g id="reg-layer"></g></g></svg>`;
  const svg = host.querySelector('#world'), cam = svg.querySelector('#cam');
  const hubL = svg.querySelector('#hub-layer'), regL = svg.querySelector('#reg-layer');
  let W = 0, H = 0, hs = 1, ox = 0, oy = 0;
  const st = { mode: 'hub', rid: null, k: 1, x: 0, y: 0, sel: null };
  let anim = 0;

  const anchor = rid => [ox + SPOTS[rid].x * hs, oy + SPOTS[rid].y * hs];
  const localScale = () => RAD_HUB * hs / FIT_RADIUS;
  const regionCam = rid => { const [ax, ay] = anchor(rid); return { k: ZOOM, x: W / 2 - ZOOM * ax, y: H * .5 - ZOOM * ay }; };

  let lodEls = [];
  const collectLod = () => { lodEls = [...regL.querySelectorAll('[data-lod]')].map(el => ({ el, thr: +el.dataset.lod, key: el.dataset.key === '1', x: +el.dataset.x, y: +el.dataset.y, rad: +el.dataset.r, sc: +el.dataset.sc || 1 })); };
  function apply() {
    const k = st.k, r = k / ZOOM, ls = localScale(), far = r < .55;
    cam.setAttribute('transform', `translate(${st.x.toFixed(2)} ${st.y.toFixed(2)}) scale(${k.toFixed(4)})`);
    // La plaque de catégorie s'efface en zoomant ; les compétences clés restent à leur place, les autres apparaissent autour.
    const hubOp = 1 - smooth((r - .5) / .3), ringOp = smooth((r - .5) / .35);
    hubL.style.opacity = hubOp; hubL.style.display = hubOp < .01 ? 'none' : '';
    hubL.style.pointerEvents = hubOp > .5 ? '' : 'none';
    regL.querySelectorAll('.ring, .ring-label').forEach(e => { e.style.opacity = ringOp; });
    // Taille minimale à l'écran : les nœuds restent lisibles de loin.
    const grow = (el, x, y, rad, sc, minR, max) => {
      const g = Math.min(max, Math.max(1, minR / (rad * ls * k)));
      el.setAttribute('transform', `translate(${x} ${y}) scale(${(g * sc).toFixed(3)})`);
    };
    for (const { el, thr, key, x, y, rad, sc } of lodEls) {
      if (!el.dataset.skill) { el.style.setProperty('--lod', smooth((r - thr) / .28).toFixed(3)); el.classList.toggle('off', smooth((r - thr) / .28) < .12); continue; }
      const o = smooth((r - thr) / .28);
      el.style.setProperty('--lod', o.toFixed(3)); el.classList.toggle('off', o < .12);
      grow(el, x, y, rad, sc, key ? (far ? 10 : 13) : el.classList.contains('main') ? 9 : 6.5, key ? 12 : 8);
    }
    regL.querySelectorAll('.rad').forEach(g => { const o = r > .8 && st.rid && g.dataset.rid !== st.rid; g.style.opacity = o ? .07 : 1; g.classList.toggle('other', !!o); });
    // textes de taille constante à l'écran, quel que soit le zoom
    const sk = ls * k; svg.style.setProperty('--fs', (Math.min(12.5, Math.max(9.5, 11.5 * sk)) / sk).toFixed(3) + 'px'); svg.style.setProperty('--fm', (Math.min(14, Math.max(11, 14 * sk)) / sk).toFixed(3) + 'px');
    svg.dataset.zoom = r >= 1.4 ? 'near' : 'mid'; svg.dataset.far = far ? 1 : 0;
  }
  function layout(snap = false) {
    const r = svg.getBoundingClientRect(); W = r.width; H = r.height;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // la vue d'ensemble s'adapte à l'étendue réelle des catégories
    const bs = radialRegions().map(regionSize), x0 = Math.min(...bs.map(b => b.x - b.w / 2)), x1 = Math.max(...bs.map(b => b.x + b.w / 2)), y0 = Math.min(...bs.map(b => b.y - b.h / 2)), y1 = Math.max(...bs.map(b => b.y + b.h / 2));
    hs = Math.min(W * .95 / (x1 - x0), (H - 150) / (y1 - y0), W / 400, H / 800 * 1.15); ox = W / 2 - (x0 + x1) / 2 * hs; oy = (H - 30) / 2 - (y0 + y1) / 2 * hs;
    // à ce zoom, chaque région (boîte de ses compétences, avec étiquettes) tient dans l'écran
    ZOOM = Math.min(...radialRegions().map(rid => { const b = regionSize(rid); return Math.min(W * .97 / ((b.w + 10) * hs), H * .95 / ((b.h + 30) * hs)); }));
    hubL.setAttribute('transform', `translate(${ox} ${oy}) scale(${hs})`);
    regL.querySelectorAll('[data-rid]').forEach(g => {
      const [ax, ay] = anchor(g.dataset.rid);
      g.setAttribute('transform', `translate(${ax} ${ay}) scale(${localScale()})`);
    });
    if (snap && st.mode === 'region' && st.rid && !anim) Object.assign(st, regionCam(st.rid));
    apply();
  }

  function tween(to, ms, done) {
    cancelAnimationFrame(anim);
    const from = { k: st.k, x: st.x, y: st.y }, t0 = performance.now();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = now => {
      const u = reduce ? 1 : Math.min(1, (now - t0) / ms), e = ease(u);
      // Le zoom est exponentiel pour une vitesse perçue régulière ; la translation suit le même rythme.
      const k = from.k * Math.pow(to.k / from.k, e);
      const f = from.k === to.k ? e : (k - from.k) / (to.k - from.k);
      st.k = k; st.x = from.x + (to.x - from.x) * f; st.y = from.y + (to.y - from.y) * f;
      apply();
      if (u < 1) anim = requestAnimationFrame(step); else { anim = 0; done && done(); }
    };
    anim = requestAnimationFrame(step);
  }

  function buildAll() { regL.innerHTML = radialRegions().map(radialMarkup).join(''); collectLod(); }

  function goRegion(rid, animate = true) {
    document.activeElement?.blur?.();
    st.mode = 'region'; st.rid = rid; layout(); highlight(st.sel);
    const to = regionCam(rid);
    if (!animate) { Object.assign(st, to); apply(); } else tween(to, 700);
  }
  function goHub(animate = true) {
    st.mode = 'hub'; st.sel = null; st.rid = null; highlight(null);
    if (!animate) { Object.assign(st, { k: 1, x: 0, y: 0 }); apply(); } else tween({ k: 1, x: 0, y: 0 }, 600);
  }
  // Après un geste : la région au centre de l'écran (si on est assez zoomé) devient la région courante.
  function settle() {
    if (anim) return;
    let rid = null;
    if (st.k >= ZOOM * .75) {
      const wx = (W / 2 - st.x) / st.k, wy = (H * .5 - st.y) / st.k;
      let best = 1e9;
      radialRegions().forEach(r => { const [ax, ay] = anchor(r), d = Math.hypot(ax - wx, ay - wy); if (d < best) { best = d; rid = r; } });
      if (best > 100 * hs) rid = null;
    }
    const mode = rid ? 'region' : 'hub';
    if (mode !== st.mode || rid !== st.rid) { st.mode = mode; st.rid = rid; if (!rid) { st.sel = null; highlight(null); } onMode(rid); }
  }

  // ----- Mise en évidence d'une sélection -----
  function highlight(sel) {
    st.sel = sel;
    const nodes = [...regL.querySelectorAll('.node')], edges = [...regL.querySelectorAll('.edge')];
    const on = sel ? new Set([sel, ...closure(sel, 'pre'), ...closure(sel, 'next')]) : null;
    nodes.forEach(n => {
      const id = n.dataset.skill;
      n.classList.toggle('dim', !!on && !on.has(id));
      n.classList.toggle('sel', id === sel);
      n.classList.toggle('rel', !!on && on.has(id));
    });
    edges.forEach(e => {
      const a = e.dataset.a, b = e.dataset.b;
      e.classList.toggle('dim', !!on && !(on.has(a) && on.has(b)));
      e.classList.toggle('hot', !!on && on.has(a) && on.has(b));
      e.classList.toggle('done', level(a) >= 2);
    });
  }
  // Recentre la carte sur un nœud, dans la partie de l'écran que la fiche ne recouvre pas.
  function focusNode(id, visibleH) {
    if (st.mode !== 'region' || !st.rid) return;
    const p = radialPos(st.rid, id); if (!p) return;
    const [ax, ay] = anchor(st.rid), ls = localScale();
    const sx = st.k * (ax + ls * p.x) + st.x, sy = st.k * (ay + ls * p.y) + st.y;
    tween({ k: st.k, x: st.x + (W / 2 - sx), y: st.y + (visibleH / 2 - sy) }, 350);
  }

  function update() {
    hubL.innerHTML = hubMarkup(); buildAll(); layout(); highlight(st.sel);
  }

  // ----- Gestes (uniquement dans la vue région) -----
  let wt = 0; const ptrs = new Map(); let moved = 0, pinch = 0;
  const kMin = 1, kMax = () => ZOOM * 3.2;
  const clamp = () => {   // on ne s'éloigne pas de la carte
    const mx = W * .35, my = H * .35;
    st.x = Math.max(W - st.k * W - mx, Math.min(mx, st.x)); st.y = Math.max(H - st.k * H - my, Math.min(my, st.y));
  };
  const zoomAt = (sx, sy, f) => {
    const nk = Math.max(kMin, Math.min(kMax(), st.k * f)), r = nk / st.k;
    st.x = sx - (sx - st.x) * r; st.y = sy - (sy - st.y) * r; st.k = nk; clamp(); apply();
  };
  const active = () => { if (anim) { cancelAnimationFrame(anim); anim = 0; } return true; };
  svg.addEventListener('pointerdown', e => {
    if (!active()) return;
    svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  svg.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p || !active()) return;
    if (ptrs.size === 1) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
      st.x += dx; st.y += dy; p.x = e.clientX; p.y = e.clientY; clamp(); apply();
    } else if (ptrs.size === 2) {
      p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = svg.getBoundingClientRect();
      if (pinch) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / pinch);
      pinch = d; moved = 99;
    }
  });
  // Toucher le fond près d'un groupe de compétences clés : on y zoome.
  const nearestRegion = (cx, cy) => {
    const r = svg.getBoundingClientRect(), wx = (cx - r.left - st.x) / st.k, wy = (cy - r.top - st.y) / st.k;
    let best = 1e9, rid = null;
    radialRegions().forEach(g => { const [ax, ay] = anchor(g), d = Math.hypot(ax - wx, ay - wy); if (d < best) { best = d; rid = g; } });
    return best < RAD_HUB * hs * 1.05 ? rid : null;
  };
  const end = e => {
    const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); pinch = 0;
    if (!had || ptrs.size) return;
    if (e.type === 'pointerup' && moved < 8) {
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const el = hit?.closest('[data-skill]'), rg = hit?.closest('[data-region]');
      if (el && el.closest('.rad')) onSelect(el.dataset.skill);
      else if (el) onSkill(el.dataset.skill);
      else if (rg && st.k < ZOOM * .75) onRegion(rg.dataset.region);
      else if (st.k < ZOOM * .75 && nearestRegion(e.clientX, e.clientY)) onRegion(nearestRegion(e.clientX, e.clientY));
      else onSelect(null);
    } else settle();
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => {
    if (!active()) return; e.preventDefault();
    const r = svg.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * .0015));
    clearTimeout(wt); wt = setTimeout(settle, 180);
  }, { passive: false });

  // ----- Accueil : touches sur les régions et les mini-compétences -----
  svg.addEventListener('keydown', e => {
    if ((e.key !== 'Enter' && e.key !== ' ')) return;
    const rg = e.target.closest('[data-region]'); if (rg) { e.preventDefault(); onRegion(rg.dataset.region); }
  });

  const ro = new ResizeObserver(() => layout(true)); ro.observe(svg);
  hubL.innerHTML = hubMarkup(); buildAll(); layout(true);

  return {
    goRegion, goHub, update, highlight, focusNode,
    zoomBy: f => { active(); const a = { k: st.k }; tween((() => { const nk = Math.max(kMin, Math.min(kMax(), st.k * f)), r = nk / st.k; return { k: nk, x: W / 2 - (W / 2 - st.x) * r, y: H / 2 - (H / 2 - st.y) * r }; })(), 280, settle); },
    get mode() { return st.mode; }, get rid() { return st.rid; },
    destroy: () => { cancelAnimationFrame(anim); ro.disconnect(); },
  };
}
