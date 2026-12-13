// Monde continu : l'accueil et la vue radiale d'une région partagent le même écran.
// Aller dans une région = zoomer à l'intérieur de sa bulle ; en sortir = dézoomer.
import { closure, level } from './state.js';
import { SPOTS, hubMarkup } from './hub.js';
import { radialMarkup, radialPos, FIT_RADIUS } from './radial.js';

const ZOOM = 6;
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function createWorld(host, { onRegion, onSkill, onSelect, onExit }) {
  host.innerHTML = `<svg class="world" id="world" role="group" aria-label="Carte des compétences"><g id="cam"><g id="hub-layer" class="hub"></g><g id="reg-layer" class="rad"></g></g></svg>`;
  const svg = host.querySelector('#world'), cam = svg.querySelector('#cam');
  const hubL = svg.querySelector('#hub-layer'), regL = svg.querySelector('#reg-layer');
  let W = 0, H = 0, hs = 1, ox = 0, oy = 0;
  const st = { mode: 'hub', rid: null, k: 1, x: 0, y: 0, sel: null };
  let anim = 0;

  const anchor = rid => [ox + SPOTS[rid].x * hs, oy + SPOTS[rid].y * hs];
  const localScale = () => Math.min(W, H) / 2 * 0.96 / FIT_RADIUS / ZOOM;
  const regionCam = rid => { const [ax, ay] = anchor(rid); return { k: ZOOM, x: W / 2 - ZOOM * ax, y: H * .53 - ZOOM * ay }; };

  function apply() {
    cam.setAttribute('transform', `translate(${st.x.toFixed(2)} ${st.y.toFixed(2)}) scale(${st.k.toFixed(4)})`);
    const t = Math.max(0, Math.min(1, (st.k - 1) / (ZOOM - 1)));
    const hubOp = 1 - smooth((t - .08) / .5), regOp = smooth((t - .42) / .45);
    hubL.style.opacity = hubOp; hubL.style.display = hubOp < .01 ? 'none' : '';
    regL.style.opacity = regOp; regL.style.display = regOp < .01 ? 'none' : '';
    svg.dataset.zoom = st.k >= ZOOM * 1.35 ? 'near' : 'mid';
    hubL.style.pointerEvents = t < .5 ? '' : 'none';
    regL.style.pointerEvents = t >= .5 ? '' : 'none';
  }
  function layout(snap = false) {
    const r = svg.getBoundingClientRect(); W = r.width; H = r.height;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    hs = Math.min(W / 400, H / 800); ox = (W - 400 * hs) / 2; oy = (H - 800 * hs) / 2;
    hubL.setAttribute('transform', `translate(${ox} ${oy}) scale(${hs})`);
    if (st.rid) {
      const [ax, ay] = anchor(st.rid);
      regL.setAttribute('transform', `translate(${ax} ${ay}) scale(${localScale()})`);
      if (snap && st.mode === 'region' && !anim) Object.assign(st, regionCam(st.rid));
    }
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

  function buildRegion(rid) {
    st.rid = rid; regL.innerHTML = radialMarkup(rid); layout();
    highlight(st.sel);
  }

  function goRegion(rid, animate = true) {
    document.activeElement?.blur?.();
    st.mode = 'region'; buildRegion(rid);
    const to = regionCam(rid);
    if (!animate) { Object.assign(st, to); apply(); } else tween(to, 700);
  }
  function goHub(animate = true) {
    st.mode = 'hub'; st.sel = null;
    const finish = () => { if (st.mode === 'hub') { regL.innerHTML = ''; st.rid = null; } };
    if (!animate) { Object.assign(st, { k: 1, x: 0, y: 0 }); apply(); finish(); } else tween({ k: 1, x: 0, y: 0 }, 600, finish);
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
    hubL.innerHTML = hubMarkup();
    if (st.rid) { regL.innerHTML = radialMarkup(st.rid); highlight(st.sel); }
  }

  // ----- Gestes (uniquement dans la vue région) -----
  const ptrs = new Map(); let moved = 0, pinch = 0;
  const kMin = ZOOM * .55, kMax = ZOOM * 3.2;
  const zoomAt = (sx, sy, f) => {
    const nk = Math.max(kMin, Math.min(kMax, st.k * f)), r = nk / st.k;
    st.x = sx - (sx - st.x) * r; st.y = sy - (sy - st.y) * r; st.k = nk; apply();
  };
  const active = () => st.mode === 'region' && !anim;
  svg.addEventListener('pointerdown', e => {
    if (!active()) return;
    svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  svg.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p || !active()) return;
    if (ptrs.size === 1) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
      st.x += dx; st.y += dy; p.x = e.clientX; p.y = e.clientY; apply();
    } else if (ptrs.size === 2) {
      p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = svg.getBoundingClientRect();
      if (pinch) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / pinch);
      pinch = d; moved = 99;
    }
  });
  const end = e => {
    const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); pinch = 0;
    if (!had || ptrs.size) return;
    if (e.type === 'pointerup' && moved < 8) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-skill]');
      onSelect(el ? el.dataset.skill : null);
    } else if (st.k < ZOOM * .82) onExit();   // dézoomer au-delà du seuil ramène à l'accueil
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('wheel', e => {
    if (!active()) return; e.preventDefault();
    const r = svg.getBoundingClientRect(); zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * .0015));
  }, { passive: false });

  // ----- Accueil : touches sur les régions et les mini-compétences -----
  svg.addEventListener('click', e => {
    if (st.mode !== 'hub' || anim) return;
    const sk = e.target.closest('[data-skill]'); if (sk) return onSkill(sk.dataset.skill);
    const rg = e.target.closest('[data-region]'); if (rg) onRegion(rg.dataset.region);
  });
  svg.addEventListener('keydown', e => {
    if (st.mode !== 'hub' || (e.key !== 'Enter' && e.key !== ' ')) return;
    const rg = e.target.closest('[data-region]'); if (rg) { e.preventDefault(); onRegion(rg.dataset.region); }
  });

  const ro = new ResizeObserver(() => layout(true)); ro.observe(svg);
  hubL.innerHTML = hubMarkup(); layout(true);

  return {
    goRegion, goHub, update, highlight, focusNode,
    zoomBy: f => { if (active()) { zoomAt(W / 2, H / 2, f); if (st.k < ZOOM * .82) onExit(); } },
    get mode() { return st.mode; }, get rid() { return st.rid; },
    destroy: () => { cancelAnimationFrame(anim); ro.disconnect(); },
  };
}
