// Monde continu : l'accueil et la vue radiale d'une région partagent le même écran.
// Aller dans une région = zoomer à l'intérieur de sa bulle ; en sortir = dézoomer.
import { closure, level, totalStats, MASTER_LEVEL } from './state.js';
import { SPOTS, hubMarkup, shown, WHEEL_R, CORE_R } from './hub.js';
import { HUB_C, NODE_X, radialMarkup, radialPos, radialRegions, regionSize, FIT_RADIUS, RAD_HUB, dropNode } from './radial.js';

let ZOOM = 2.5;
const smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function createWorld(host, { onRegion, onSkill, onSelect, onMode, onIsle, onEdit, insets = () => ({ top: 90, bottom: 0 }) }) {
  // La caméra est une transformation CSS posée sur le <svg> entier, pas sur un groupe à l'intérieur : dans le SVG,
  // chaque changement d'échelle ferait remesurer tous les textes, à chaque image. Sans will-change : la carte resterait floue après un zoom.
  host.innerHTML = `<div class="world" id="world" role="group" aria-label="Carte des compétences"><svg id="cam"><defs><linearGradient id="sheen" x1=".15" y1=".05" x2=".85" y2=".95"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#04101e" stop-opacity="0"/><stop offset="1" stop-color="#04101e" stop-opacity=".34"/></linearGradient></defs><g id="hub-layer" class="hub"></g><g id="reg-layer"></g></svg></div>`;
  const svg = host.querySelector('#world'), cam = svg.querySelector('#cam');   // svg : la fenêtre, fixe ; cam : la carte
  const hubL = svg.querySelector('#hub-layer'), regL = svg.querySelector('#reg-layer');
  let W = 0, H = 0, hs = 1, ox = 0, oy = 0, wheel = 1;
  const st = { mode: 'hub', rid: null, k: 1, x: 0, y: 0, sel: null };
  let anim = 0;

  const anchor = rid => [ox + SPOTS[rid].x * hs, oy + SPOTS[rid].y * hs];
  const localScale = () => RAD_HUB * hs / FIT_RADIUS;
  const regionCam = rid => { const [ax, ay] = anchor(rid); return { k: ZOOM, x: W / 2 - ZOOM * ax, y: H * .5 - ZOOM * ay }; };

  // Éléments à niveau de détail : mis en cache une fois, positions monde recalculées à chaque mise en page.
  const DPR = Math.min(3, window.devicePixelRatio || 1);
  let lodEls = [], rings = [], rads = [];
  const bounds = q => { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of q) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } return b; };
  const collectLod = () => {
    const byNode = {};
    lodEls = [...regL.querySelectorAll('[data-lod]')].map(el => {
      const e = { el, thr: +el.dataset.lod, nthr: +el.dataset.nlod, no: -1, tvis: null, key: el.dataset.key === '1', x: +el.dataset.x, y: +el.dataset.y, rad: +el.dataset.r, sc: +el.dataset.sc || 1,
        cls: el.classList.contains('big') ? 'big' : el.classList.contains('small') ? 'small' : 'mid', skill: el.dataset.skill, pill: +el.dataset.pill || 0, nw: +el.dataset.nw || 0, nh: +el.dataset.nh || 0, pw: +el.dataset.w, ph: +el.dataset.h, poly: el.dataset.poly?.split('|').map(l => l.split(' ').map(q => q.split(',').map(Number))), rid: el.closest('.rad')?.dataset.rid, a: el.dataset.a, b: el.dataset.b, o: -1, g: -1, vis: null, wx: 0, wy: 0 };
      if (e.skill) { byNode[e.rid + ':' + e.skill] = e; e.tag = el.closest('.rad').querySelector(`[data-tag="${e.skill}"]`); }
      return e;
    });
    // ce qui porte un trait de largeur constante ; et le cadre de chaque sous-zone, qui est aussi celui de son étiquette (même ordre)
    lodEls.forEach(e => { if (!e.skill) { e.line = e.pill ? e.el.querySelector('rect') : e.a ? e.el.querySelector('.line') : e.el; } });
    const lab = lodEls.filter(e => e.pill), zone = lodEls.filter(e => !e.skill && !e.pill && !e.a);
    lab.forEach((e, i) => { e.bb = bounds(e.poly.flat()); zone[i].bb = e.bb; });
    lodEls.forEach(e => { if (!e.skill && e.a) { e.na = byNode[e.rid + ':' + e.a]; e.nb = byNode[e.rid + ':' + e.b]; } });
    rings = [...regL.querySelectorAll('.ring, .ring-label')]; rads = [...regL.querySelectorAll('.rad')];
    place();
  };
  // position monde (coordonnées de la caméra) de chaque nœud
  const place = () => { const ls = localScale(); lodEls.forEach(e => { if (!e.skill || !e.rid) return; const [ax, ay] = anchor(e.rid); e.wx = ax + ls * e.x; e.wy = ay + ls * e.y; }); };
  // Étiquette « collante » : dès que sa place sort de l'écran, elle glisse vers la partie visible de son îlot.
  const spans = (Q, y) => { const xs = []; Q.forEach(P => P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if ((p[1] > y) !== (q[1] > y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); })); return xs.sort((a, b) => a - b); };
  let pills = [];   // étiquettes déjà posées dans cette image : la suivante les évite
  let before = [];  // celles de l'image précédente : sert à celle qui doit faire de la place à une autre
  let busy = [];    // ronds et noms visibles : les étiquettes les évitent
  const onSkills = (x, y, w, h) => busy.reduce((t, b) => {
    const dx = Math.max(x - b.x, b.x - x - w, 0), dy = Math.max(y - b.y, b.y - y - h, 0), d = b.r + 3 - Math.hypot(dx, dy);
    const ox = Math.min(x + w, b.x + b.w) - Math.max(x, b.x - b.w) + 2, oy = Math.min(y + h, b.y + b.r + b.h) - Math.max(y, b.y + b.r) + 2;
    return t + (d > 0 ? 60 + d * 3 : 0) + (ox > 0 && oy > 0 ? 60 + Math.min(ox, oy) * 3 : 0);
  }, 0);
  // Une étiquette garde sa place sur la carte tant qu'elle y est bien : elle suit le doigt sans bouger dans son îlot, glisse le long du bord
  // de l'écran (comme un titre collant), et ne change de place qu'une fois le geste fini, si elle couvre un skill ou sort de son îlot.
  let still = 0, lastCam = '', movedAt = 0, frameAt = 0, dt = 16, stillT = 0;   // `still` : numéro de la pause en cours, 0 pendant un geste
  const watch = now => {
    const c = `${st.x.toFixed(1)} ${st.y.toFixed(1)} ${st.k.toFixed(3)}`; dt = Math.min(48, now - frameAt); frameAt = now;
    if (c !== lastCam) { lastCam = c; movedAt = now; still = 0; clearTimeout(stillT); stillT = setTimeout(() => schedule(), 170); }
    else if (!still && now - movedAt > 150) still = now;
  };
  const damp = (e, k, to, w = 11) => { const x = e[k] - to, s = dt / 1000, v = e.v[k] || 0, q = (v + w * x) * s, d = Math.exp(-w * s); e.v[k] = (v - w * q) * d; e[k] = to + (x + q) * d; };   // ressort amorti, sans rebond
  const setMute = (e, m) => { if (!!e.mute !== m) { e.mute = m; e.el.classList.toggle('mute', m); } };
  const placePill = (e, g0, sk) => {
    const [ax, ay] = anchor(e.rid), X = st.x + st.k * ax, Y = st.y + st.k * ay, on = e.rid === st.rid, w0 = e.pw * g0 * sk, h0 = e.ph * g0 * sk;
    const L = 8, R = W - 8, T = topPx() + 6, B = H - 8;   // la fenêtre utile
    const bb = e.bb, x0 = X + sk * bb[0], y0 = Y + sk * bb[1], x1 = X + sk * bb[2], y1 = Y + sk * bb[3], seen = x0 < W && x1 > 0 && y0 < H && y1 > T - 40;
    if (e.cx == null || !seen) { e.cx = e.tx = e.x + e.pw / 2; e.cy = e.ty = e.y + e.ph / 2; e.v = {}; e.at = 0; }
    // collée au bord de l'écran, puis emportée par le bord de son îlot quand il s'en va
    const stick = (v, s, lo, hi, a, b) => { const o = Math.min(s / 2, Math.max(s * .42, (s - (b - a)) * 1.5)); return Math.max(a - o, Math.min(b - s + o, Math.max(lo, Math.min(hi - s, v)))); };   // au bord de l'écran, un nom peut dépasser un peu de son îlot plutôt que d'être coupé
    const spot = (cx, cy) => { const w = w0, h = h0, x = X + sk * cx - w / 2, y = Y + sk * cy - h / 2; return on && seen ? [stick(x, w, L, R, x0 + 5, x1 - 5), stick(y, h, T, B, y0 + 5, y1 - 5), w, h] : [x, y, w, h]; };
    if (on && seen) {
      let P = null; const poly = () => P ||= e.poly.map(l => l.map(q => [X + sk * q[0], Y + sk * q[1]]));
      const others = e.yield === still && still ? [...pills, ...before.filter(p => p[4] !== e && !pills.some(o => o[4] === p[4]))] : pills;
      const clash = (x, y, w, h) => others.reduce((t, p) => t + (x < p[2] + 4 && x + w > p[0] - 4 && y < p[3] + 4 && y + h > p[1] - 4 ? 400 : 0), 0);
      const inside = (x, y, w, h) => [y + 2, y + h - 2].every(yy => { const s = spans(poly(), yy); for (let i = 0; i + 1 < s.length; i += 2) if (s[i] <= x + 2 && s[i + 1] >= x + w - 2) return true; return false; });
      const bad = (x, y, w, h) => onSkills(x, y, w, h) * 2.5 + clash(x, y, w, h) + (inside(x, y, w, h) ? 0 : 200) + (x > L - 2 && x + w < R + 2 && y > T - 2 && y + h < B + 2 ? 0 : 300);   // hors de l'îlot, ou coupée par l'écran
      const rest = still && e.at !== still, lost = !still && frameAt - (e.at || 0) > 400 && !inside(...spot(e.tx, e.ty));
      if (rest || lost) {
        e.at = still || frameAt;
        const [ux, uy, uw, uh] = spot(e.tx, e.ty), now = bad(ux, uy, uw, uh), mx = ux + uw / 2, my = uy + uh / 2;
        if (now) {
          const w = w0, h = h0, hx = mx - w / 2, hy = Math.max(T, Math.min(B - h, my - h / 2)); let top = null;
          const row = yy => {
            const a = spans(poly(), yy + 2), b = spans(poly(), yy + h - 2);
            for (let i = 0; i + 1 < a.length; i += 2) for (let j = 0; j + 1 < b.length; j += 2) {
              const lo = Math.max(L, Math.max(a[i], b[j]) + 5), hi = Math.min(R, Math.min(a[i + 1], b[j + 1]) - 5); if (hi - lo < 16) continue;
              const fit = v => Math.max(L, Math.min(R - w, v)), miss = Math.max(0, w - (hi - lo)), near = Math.max(lo, Math.min(hi - w, hx));
              const xs = miss ? [fit((lo + hi - w) / 2), fit(lo), fit(hi - w)] : [near, lo, hi - w, ...Array.from({ length: Math.floor((hi - w - lo) / 24) }, (_, i) => lo + 24 * (i + 1))];
              for (const x of xs) {
                const far = Math.abs(x - hx) * .3 + Math.abs(yy - hy) * .45, out = Math.min(150, miss * 2); if (top && far + out >= top.c) continue;
                const q = out + clash(x, yy, w, h) + onSkills(x, yy, w, h) * 2.5, c = q + far;
                if (!top || c < top.c) top = { c, q, x: x + w / 2, y: yy + h / 2 };
              }
            }
          };
          for (let yy = hy; yy <= B - h; yy += 8) row(yy); for (let yy = hy - 8; yy >= T; yy -= 8) row(yy);
          if (top && top.q < now * .6) { e.tx = (top.x - X) / sk; e.ty = (top.y - Y) / sk; }   // on ne bouge que si c'est nettement mieux
          // pas de place libre : l'étiquette gênante cherche à son tour, une seule fois par pause
          if (still) { const [x, y] = spot(e.tx, e.ty); for (const p of pills) if (p[4].yield !== still && x < p[2] + 4 && x + w > p[0] - 4 && y < p[3] + 4 && y + h > p[1] - 4) { p[4].yield = still; p[4].at = 0; schedule(); } }
        }
      }
    }
    if (e.o < .1 || calmer.matches) { e.cx = e.tx; e.cy = e.ty; e.v = {}; }
    else if (Math.hypot(e.tx - e.cx, e.ty - e.cy) * sk > .4) { damp(e, 'cx', e.tx); damp(e, 'cy', e.ty); schedule(); }
    else { e.cx = e.tx; e.cy = e.ty; e.v = {}; }
    if (on && seen) {
      const [x, y, w, h] = spot(e.tx, e.ty), hit = pills.find(p => x < p[2] && x + w > p[0] && y < p[3] && y + h > p[1]);
      // deux noms coincés au même endroit alors que chacun a déjà cherché ailleurs : un seul reste, celui de l'îlot regardé d'abord
      let mute = hit ? !!e.mute : false;
      if (hit && still && hit[4].yield === still) { mute = e !== cur; if (!mute) { setMute(hit[4], true); pills.splice(pills.indexOf(hit), 1); } }
      setMute(e, mute); if (!mute) pills.push([x, y, x + w, y + h, e]);
    } else setMute(e, false);
    const [x, y] = spot(e.cx, e.cy), tf = `translate(${((x - X) / sk).toFixed(2)} ${((y - Y) / sk).toFixed(2)}) scale(${g0.toFixed(3)})`;
    if (x > W + 4 || y > H + 4 || x + w0 < -4 || y + h0 < -4) return false;   // hors de l'écran : pas dessinée
    if (tf !== e.tfm) { e.tfm = tf; e.el.setAttribute('transform', tf); }
    return true;
  };
  const calmer = matchMedia('(prefers-reduced-motion: reduce)');
  let topH = 0; const topPx = () => topH || (topH = (document.querySelector('.top')?.offsetHeight || 78));
  let hubCache = null; const hubParts = () => hubCache || (hubCache = [...hubL.children].filter(e => !e.matches('.center, defs')));
  let lastHub = -1, lastRing = -1, lastZoom = '', lastFar = '';
  // Outil de debug : affiche le taux de zoom (Réglages → « Afficher le taux de zoom »).
  let dbg = null;
  const setDebug = on => { if (on && !dbg) { dbg = document.createElement('pre'); dbg.className = 'zoom-dbg'; host.appendChild(dbg); queueMicrotask(() => schedule()); } else if (!on && dbg) { dbg.remove(); dbg = null; } };
  setDebug(localStorage.getItem('caliskills.dbg') === '1');
  svg.classList.toggle('grid', localStorage.getItem('caliskills.grid') === '1');
  function apply() {
    const k = st.k, r = .4 + .6 * (k - 1) / Math.max(.3, ZOOM - 1), ls = localScale(), far = r < .55;   // 0,4 à l'accueil, 1 quand une région remplit l'écran
    svg.classList.toggle('far', st.mode === 'hub');
    if (dbg) requestAnimationFrame(() => { if (!dbg) return; const vis = lodEls.reduce((n, e) => n + (e.skill && e.vis ? 1 : 0), 0); dbg.textContent = `zoom k ${k.toFixed(2)} · relatif r ${r.toFixed(2)}\nrégion ${ZOOM.toFixed(2)} · max ${(ZOOM * 10).toFixed(1)}\nskills affichés ${vis}`; });
    cam.style.transform = `translate(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px) scale(${k.toFixed(4)})`;
    // La plaque de catégorie s'efface en zoomant ; les compétences clés restent à leur place, les autres apparaissent autour.
    const hubOp = 1 - smooth((r - .5) / .3), ringOp = smooth((r - .5) / .35);
    // le grand cercle central reste toujours là ; le reste de l'accueil s'efface
    if (Math.abs(hubOp - lastHub) > .005) { lastHub = hubOp; hubParts().forEach(e => { e.style.opacity = hubOp; e.style.display = hubOp < .01 ? 'none' : ''; }); }
    // disque central : à la taille de la roue sur l'accueil, à celle de la carte ensuite
    hubL.querySelector('.center')?.setAttribute('transform', `translate(${HUB_C.x} ${HUB_C.y}) scale(${(wheel * hubOp + 31 / CORE_R * (1 - hubOp)).toFixed(3)})`);
    hubL.style.pointerEvents = hubOp > .5 ? '' : 'none';
    if (Math.abs(ringOp - lastRing) > .01) { lastRing = ringOp; rings.forEach(e => { e.style.opacity = ringOp; }); }
    // fenêtre visible en coordonnées monde (avec une marge) : ce qui est dehors n'est pas dessiné du tout
    const m = 60, x0 = (-st.x - m) / k, x1 = (W - st.x + m) / k, y0 = (-st.y - m) / k, y1 = (H - st.y + m) / k;
    const sk = ls * k;
    const show = (e, v) => { if (e.vis !== v) { e.vis = v; e.el.style.display = v ? '' : 'none'; } };
    for (const e of lodEls) {
      if (!e.skill) continue;
      const o = smooth((k - e.thr) / Math.max(.3, e.thr * .18)), inView = e.wx > x0 && e.wx < x1 && e.wy > y0 && e.wy < y1;
      e.on = o >= .02 && inView;
      show(e, e.on);
      // le nom a son propre seuil : il attend que son rond soit assez grand à l'écran
      const no = e.on ? Math.round(smooth((k - e.nthr) / Math.max(.3, e.nthr * .18)) * 50) / 50 : 0, tv = no >= .02;
      if (e.tag && tv !== e.tvis) { e.tvis = tv; e.tag.style.display = tv ? '' : 'none'; }
      if (no !== e.no) { e.no = no; if (tv) e.tag?.style.setProperty('--lod', no); }
      if (!e.on) continue;
      // la figure apparaît avec le nom ; avant, le rond reste nu (visibility et non display : sa place sert à la fiche)
      const np = r >= (e.gate ??= e.el.matches('.main') ? .8 : e.el.matches('.mid') ? 1.6 : 2.6) ? no : 0;
      if (np !== e.np) { e.np = np; const p = e.pic ??= e.el.querySelector('.pic').firstElementChild; if (p) { p.style.opacity = np; p.style.visibility = np < .02 ? 'hidden' : ''; } }
      const oq = Math.round(o * 50) / 50;
      if (oq !== e.o) { e.o = oq; e.el.style.setProperty('--lod', oq); e.el.classList.toggle('off', oq < .12); }
      // taille minimale à l'écran : les nœuds restent lisibles de loin
      // la taille suit le zoom (plus on s'éloigne, plus les skills rapetissent) ; seul un plancher de 5 px évite qu'ils disparaissent
      const g = Math.round(Math.max(1, 5 / (e.rad * NODE_X * sk)) * NODE_X * e.sc * 1000) / 1000;
      // image légère tant que le rond est petit à l'écran, image complète ensuite (chargée avant d'être posée : pas de clignotement)
      const px = e.rad * NODE_X * sk * 2 * DPR, full = px > (e.full ? 80 : 95);
      if (full !== !!e.full) { e.full = full; const im = e.img ??= e.el.querySelector('.pic image'); if (im) { const src = `./assets/muscle/${full ? 'icons' : 'mini'}/${e.skill}.webp`, pre = new Image(); pre.src = src; pre.decode().then(() => { if (e.full === full) im.setAttribute('href', src); }).catch(() => {}); } }
      if (g !== e.g) { e.g = g; const tf = `translate(${e.x} ${e.y}) scale(${g})`; e.el.setAttribute('transform', tf); e.tag?.setAttribute('transform', tf); }
    }
    watch(performance.now()); before = pills; pills = []; busy = [];
    if (st.rid) for (const e of lodEls) if (e.skill && e.rid === st.rid && e.o > .06) { const x = st.x + st.k * e.wx, y = st.y + st.k * e.wy, sc = st.k * localScale(), r = e.rad * NODE_X * sc; if (x > -r * 3 && x < W + r * 3 && y > -r * 3 && y < H + r * 2) busy.push({ x, y, r, w: e.no > .06 ? e.nw * sc / 2 : 0, h: e.no > .06 ? e.nh * sc : 0 }); }
    const ew = (1.6 / sk).toFixed(3), at = {};   // traits de largeur constante à l'écran, quel que soit le zoom
    for (const e of lodEls) {
      if (e.skill) continue;
      const o = smooth((k - e.thr) / Math.max(.3, e.thr * .18)); let v = o >= .02 && (!e.na || e.na.on || (e.nb && e.nb.on));
      if (v && e.bb && !e.pill) { const [ax, ay] = at[e.rid] ||= anchor(e.rid), X = st.x + k * ax, Y = st.y + k * ay; v = X + sk * e.bb[0] < W + m && X + sk * e.bb[2] > -m && Y + sk * e.bb[1] < H + m && Y + sk * e.bb[3] > -m; }
      if (!v) { show(e, false); continue; }
      // étiquette d'îlot : la même taille pour toutes, qui ne dépend que du zoom (11,5 à 17 px à l'écran)
      if (e.pill) { const px = e.pill * sk, g = Math.max(11.5, Math.min(17, px)) / px; v = placePill(e, g, sk); }
      show(e, v); if (!v) continue;
      if (ew !== e.ew) { e.ew = ew; e.line.style.setProperty('--ew', ew); }   // sur le trait lui-même : posée plus haut, elle ferait recalculer toute la carte
      const oq = Math.round(o * 50) / 50;
      if (oq !== e.o) { e.o = oq; e.el.style.setProperty('--lod', oq); e.el.classList.toggle('off', oq < .12); }
    }
    rads.forEach(g => {
      const o = r > .8 && st.rid && g.dataset.rid !== st.rid; if (g._o !== o) { g._o = o; g.style.opacity = o ? .07 : 1; g.classList.toggle('other', !!o); }
      // les noms de toutes les compétences n'apparaissent que lorsque deux voisines sont assez écartées à l'écran pour ne pas se chevaucher
      // les noms ont une taille fixe par rapport à leur rond : on ne les montre que lorsqu'ils sont lisibles à l'écran
      const gs = (+g.dataset.sc || 1) * sk, lb = r >= 2.6, lc = r >= 1.6, lm = r >= .8;
      if (g._lb !== lb) { g._lb = lb; g.classList.toggle('lbl', lb); }
      if (g._lc !== lc) { g._lc = lc; g.classList.toggle('lblc', lc); }
      if (g._lm !== lm) { g._lm = lm; g.classList.toggle('lblm', lm); }
    });
    whereAmI();
    const z = r >= 1.4 ? 'near' : 'mid', fa = far ? '1' : '0';
    if (z !== lastZoom) { lastZoom = z; svg.dataset.zoom = z; }
    if (fa !== lastFar) { lastFar = fa; svg.dataset.far = fa; }
  }
  // Sous-catégorie regardée : celle du centre de l'écran, dès qu'elle le remplit à peu près (seuils d'entrée et de sortie distincts, pour ne pas clignoter).
  let cur = null;
  function whereAmI() {
    let e = null;
    if (st.rid && st.mode === 'region') {
      const sk = st.k * localScale(), at = isleAt(W / 2, topPx() + (H - topPx()) / 2, st.rid) || (cur?.rid === st.rid ? cur : null);
      if (at) { const fit = Math.min((W - 20) / (at.bb[2] - at.bb[0]), (H - topPx() - 24) / (at.bb[3] - at.bb[1])); if (sk > fit * (cur ? .62 : .75)) e = at; }
    }
    if (e?.el !== cur?.el) { cur = e; onIsle?.(e && { name: e.el.dataset.fam, ids: e.el.dataset.ids.split(',') }); }
  }
  // une seule mise à jour par image, même si les gestes en demandent plus
  let pend = 0; const schedule = () => { if (!pend) pend = requestAnimationFrame(() => { pend = 0; apply(); }); };
  function layout(snap = false) {
    const r = svg.getBoundingClientRect(); W = r.width; H = r.height;
    cam.setAttribute('viewBox', `0 0 ${W} ${H}`);
    // la vue d'ensemble s'adapte à l'étendue réelle des catégories
    const bs = radialRegions().map(regionSize), x0 = Math.min(...bs.map(b => b.x - b.w / 2)), x1 = Math.max(...bs.map(b => b.x + b.w / 2)), y0 = Math.min(...bs.map(b => b.y - b.h / 2)), y1 = Math.max(...bs.map(b => b.y + b.h / 2));
    hs = Math.min(W * .95 / (x1 - x0), (H - 150) / (y1 - y0), W / 400, H / 800 * 1.15); 
    // la roue est centrée entre l'en-tête et la carte « prochain palier »
    const ins = insets(), free = Math.max(160, H - ins.top - ins.bottom), rpx = Math.min(W * .45, free / 2 - 6, 230);
    ox = W / 2 - HUB_C.x * hs; oy = ins.top + free / 2 - HUB_C.y * hs; wheel = rpx / WHEEL_R / hs;
    hubL.querySelector('.wheel')?.setAttribute('transform', `translate(${HUB_C.x} ${HUB_C.y}) scale(${wheel.toFixed(4)})`);
    // à ce zoom, chaque région (boîte de ses compétences, avec étiquettes) tient dans l'écran
    ZOOM = Math.min(...radialRegions().map(rid => { const b = regionSize(rid); return Math.min(W * .97 / ((b.w + 10) * hs), H * .95 / ((b.h + 30) * hs)); }));
    hubL.setAttribute('transform', `translate(${ox} ${oy}) scale(${hs})`);
    regL.querySelectorAll('[data-rid]').forEach(g => {
      const [ax, ay] = anchor(g.dataset.rid);
      g.setAttribute('transform', `translate(${ax} ${ay}) scale(${localScale()})`);
    });
    place();
    if (snap && st.mode === 'region' && st.rid && !anim) Object.assign(st, regionCam(st.rid));
    apply();
  }

  function tween(to, ms, done, curve = ease) {
    cancelAnimationFrame(anim);
    const from = { k: st.k, x: st.x, y: st.y }, t0 = performance.now();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = now => {
      const u = reduce ? 1 : Math.min(1, (now - t0) / ms), e = curve(u);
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
    if (!animate) { Object.assign(st, { k: 1, x: 0, y: 0 }); apply(); roll(); } else tween({ k: 1, x: 0, y: 0 }, 600, roll);
  }
  // Le total du centre défile vers sa nouvelle valeur, puis bat une fois.
  let rolling = 0;
  function roll() {
    const to = totalStats().done, from = shown.n ?? to, el = () => hubL.querySelector('.c-num');
    cancelAnimationFrame(rolling); if (from === to) return;
    const t0 = performance.now(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700;
    const step = now => {
      const u = ms ? Math.min(1, (now - t0) / ms) : 1; shown.n = Math.round(from + (to - from) * (1 - Math.pow(1 - u, 3)));
      const n = el(); if (n) n.textContent = shown.n;
      if (u < 1) rolling = requestAnimationFrame(step); else n?.classList.add('beat');
    };
    rolling = requestAnimationFrame(step);
  }
  // Montre un skill qui vient de s'ouvrir : on cadre les deux ronds, le chemin se trace, le nouveau s'allume.
  function reveal(from, to) {
    const e = lodEls.find(x => x.skill === to && x.rid === st.rid), f = lodEls.find(x => x.skill === from && x.rid === st.rid) || e;
    if (!e) return;
    const d = Math.hypot(e.wx - f.wx, e.wy - f.wy), k = Math.min(kMax(), 16, Math.max(e.thr * 1.3, f.thr * 1.3, Math.min(W, H) * .42 / Math.max(d, 1)));
    const line = regL.querySelector(`.edge[data-a="${from}"][data-b="${to}"]`), path = line?.querySelector('.line');
    highlight(to); st.sel = null; e.el.classList.remove('sel');
    e.el.classList.add('fresh-wait'); if (path) { path.setAttribute('pathLength', '1'); line.classList.add('fresh-wait'); }
    tween({ k, x: W / 2 - k * (e.wx + f.wx) / 2, y: H * .52 - k * (e.wy + f.wy) / 2 }, 700, () => {
      e.el.classList.replace('fresh-wait', 'fresh'); line?.classList.replace('fresh-wait', 'fresh');
      setTimeout(() => { e.el.classList.remove('fresh'); line?.classList.remove('fresh'); path?.removeAttribute('pathLength'); if (!st.sel) highlight(null); }, 2600);
    });
  }
  // Après un geste : la région au centre de l'écran (si on est assez zoomé) devient la région courante.
  function settle() {
    if (anim) return;
    let rid = null;
    if (st.k >= ZOOM * .75) {
      const wx = (W / 2 - st.x) / st.k, wy = (H * .5 - st.y) / st.k;
      let best = 1e9; const isle = isleAt(W / 2, H / 2);   // la sous-zone au centre dit la catégorie ; à défaut, la plus proche
      if (isle) rid = isle.rid; else radialRegions().forEach(r => { const [ax, ay] = anchor(r), d = Math.hypot(ax - wx, ay - wy); if (d < best) { best = d; rid = r; } });
    }
    const mode = rid ? 'region' : 'hub';
    if (mode !== st.mode || rid !== st.rid) { st.mode = mode; st.rid = rid; if (!rid) { st.sel = null; highlight(null); } onMode(rid); }
  }

  // ----- Sous-zones : on touche leur fond ou leur nom, la carte les cadre -----
  const isleAt = (sx, sy, rid) => lodEls.find(e => {
    if (!e.pill || (rid && e.rid !== rid)) return false;
    const [ax, ay] = anchor(e.rid), sk = st.k * localScale(), x = (sx - st.x - st.k * ax) / sk, y = (sy - st.y - st.k * ay) / sk;
    return spans(e.poly, y).filter(v => v > x).length % 2 === 1;
  });
  const pillAt = (sx, sy) => lodEls.find(e => {
    if (!e.pill || e.mute || e.rid !== st.rid || !e.vis || e.o < .5) return false;
    const r = e.el.querySelector('rect').getBoundingClientRect(); return sx >= r.left - 4 && sx <= r.right + 4 && sy >= r.top - 6 && sy <= r.bottom + 6;
  });
  const isleCam = e => {
    const [ax, ay] = anchor(e.rid), ls = localScale(), q = e.poly.flat(), xs = q.map(p => p[0]), ys = q.map(p => p[1]), T = topPx();
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const k = Math.min(kMax(), (W - 20) / ((x1 - x0) * ls), (H - T - 24) / ((y1 - y0) * ls));
    return { k, x: W / 2 - k * (ax + ls * (x0 + x1) / 2), y: T + (H - T) / 2 - k * (ay + ls * (y0 + y1) / 2) };
  };
  // Renvoie false s'il n'y a rien à cadrer : pas de sous-zone sous le doigt, ou déjà cadrée (ou vue de plus près).
  function focusIsle(e) {
    if (!e) return false;
    const to = isleCam(e);
    if (st.k > to.k * .92 && isleAt(W / 2, topPx() + (H - topPx()) / 2, st.rid) === e) return false;
    tween(to, 600); return true;
  }

  // ----- Mise en évidence d'une sélection -----
  function highlight(sel) {
    st.sel = sel;
    const nodes = [...regL.querySelectorAll('.node')], edges = [...regL.querySelectorAll('.edge')];
    const on = sel ? new Set([sel, ...closure(sel, 'pre'), ...closure(sel, 'next')]) : null;
    nodes.forEach(n => {
      const id = n.dataset.skill || n.dataset.tag;
      n.classList.toggle('dim', !!on && !on.has(id));
      n.classList.toggle('sel', id === sel);
      n.classList.toggle('rel', !!on && on.has(id));
    });
    edges.forEach(e => {
      const a = e.dataset.a, b = e.dataset.b;
      e.classList.toggle('dim', !!on && !(on.has(a) && on.has(b)));
      e.classList.toggle('hot', !!on && on.has(a) && on.has(b));
      e.classList.toggle('done', level(a) >= MASTER_LEVEL && level(b) >= MASTER_LEVEL);
    });
  }
  // Recentre la carte sur un nœud, dans la partie de l'écran que la fiche ne recouvre pas.
  function focusNode(id, visibleH) {
    if (st.mode !== 'region' || !st.rid) return;
    const p = radialPos(st.rid, id); if (!p) return;
    const [ax, ay] = anchor(st.rid), ls = localScale();
    const X = ax + ls * p.x, Y = ay + ls * p.y;
    // Zoom sur le skill (k ≈ 11 : le skill et ses voisins ; on ne dézoome jamais), centré dans la partie que la fiche ne recouvre pas.
    const k = Math.max(st.k, Math.min(kMax(), 11));
    tween({ k, x: W / 2 - k * X, y: (visibleH || H) / 2 - k * Y }, 780);
  }

  function update() {
    hubL.innerHTML = hubMarkup(); hubCache = null; lastHub = -1; buildAll(); layout(); highlight(st.sel);
  }

  // ----- Gestes (uniquement dans la vue région) -----
  let wt = 0; const ptrs = new Map(); let moved = 0, pinch = 0;
  const kMin = 1, kMax = () => ZOOM * 13.5;   // assez pour lire les plus petites compétences des grandes régions
  const clamp = () => {   // on ne s'éloigne pas de la carte
    Object.assign(st, inside(st));
  };
  // Position autorisée la plus proche : une marge autour de la carte, qui s'annule à l'accueil pour que la roue revienne au centre.
  const inside = ({ k, x, y }) => {
    const m = .35 * Math.max(0, Math.min(1, (k - 1) / .5)), fit = (v, size) => Math.max(size - k * size - size * m, Math.min(size * m, v));
    return { k, x: fit(x, W), y: fit(y, H) };
  };
  // Bord élastique : au-delà de la limite le doigt entraîne de moins en moins la carte ; au relâcher, elle revient.
  const pull = (v, d, lim, size) => { const over = v - lim; return over * d > 0 ? d * .5 * Math.max(0, 1 - Math.abs(over) / (size * .4)) : d; };
  const spring = () => {
    const k = Math.max(kMin, Math.min(kMax(), st.k)), r = k / st.k, to = inside({ k, x: W / 2 - (W / 2 - st.x) * r, y: H / 2 - (H / 2 - st.y) * r });
    if (Math.abs(to.x - st.x) + Math.abs(to.y - st.y) < .5 && Math.abs(r - 1) < .001) return false;
    tween(to, 380, settle, u => 1 - Math.pow(1 - u, 3)); return true;
  };
  const zoomAt = (sx, sy, f, soft = false) => {
    if (soft && (f < 1 ? st.k <= kMin : st.k >= kMax())) f = Math.pow(f, .3);
    const nk = Math.max(soft ? kMin * .8 : kMin, Math.min(kMax() * (soft ? 1.25 : 1), st.k * f)), r = nk / st.k;
    st.x = sx - (sx - st.x) * r; st.y = sy - (sy - st.y) * r; st.k = nk; if (!soft) clamp(); schedule();
  };
  const active = () => { if (anim) { cancelAnimationFrame(anim); anim = 0; } return true; };
  // Mode édition : un nœud se glisse où l'on veut ; à la dépose, la position est enregistrée et les contours des sous-sections se recalculent.
  let edit = false, drag = null;
  svg.addEventListener('pointerdown', e => {
    if (!active()) return;
    if (edit && !ptrs.size) {
      const n = e.target.closest?.('.node[data-skill]'), rg = n?.closest('.rad'), ent = n && lodEls.find(x => x.el === n);
      if (ent && rg) { drag = { ent, rid: rg.dataset.rid, pid: e.pointerId, lx: null, ly: null }; svg.setPointerCapture(e.pointerId); n.classList.add('dragging'); return; }
    }
    svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  svg.addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.pid) {
      const r = svg.getBoundingClientRect(), [ax, ay] = anchor(drag.rid), ls = localScale();
      drag.lx = ((e.clientX - r.left - st.x) / st.k - ax) / ls; drag.ly = ((e.clientY - r.top - st.y) / st.k - ay) / ls;
      drag.ent.x = drag.lx; drag.ent.y = drag.ly; drag.ent.el.setAttribute('transform', `translate(${drag.lx.toFixed(2)} ${drag.ly.toFixed(2)}) scale(${drag.ent.g > 0 ? drag.ent.g : drag.ent.sc})`); drag.ent.tag?.setAttribute('transform', drag.ent.el.getAttribute('transform'));
      return;
    }
    const p = ptrs.get(e.pointerId); if (!p || !active()) return;
    if (ptrs.size === 1) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy);
      const lim = inside(st); st.x += pull(st.x, dx, lim.x, W); st.y += pull(st.y, dy, lim.y, H); p.x = e.clientX; p.y = e.clientY; schedule();
    } else if (ptrs.size === 2) {
      p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = svg.getBoundingClientRect();
      if (pinch) zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / pinch, true);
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
    if (drag && e.pointerId === drag.pid) {
      const d = drag; drag = null; d.ent.el.classList.remove('dragging');
      if (d.lx != null && e.type === 'pointerup') { const sp = SPOTS[d.rid]; dropNode(d.rid, d.ent.skill, sp.x + d.lx * RAD_HUB / FIT_RADIUS, sp.y + d.ly * RAD_HUB / FIT_RADIUS); update(); onEdit && onEdit(); }
      else update();
      return;
    }
    const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); pinch = 0;
    if (!had || ptrs.size) return;
    const back = spring();
    if (e.type === 'pointerup' && moved < 8) {
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      const b = svg.getBoundingClientRect(), near = st.k >= ZOOM * .75 && !st.sel, label = near && pillAt(e.clientX, e.clientY);
      const on = hit?.closest('[data-skill]'), el = on?.closest('.rad.other') ? null : on, rg = hit?.closest('[data-region]');
      // de loin, toucher une compétence zoome sur sa région ; de près, on l'ouvre, mais seulement dans la catégorie active :
      // celles d'à côté, estompées, ne réagissent qu'une fois la carte glissée jusqu'à elles
      if (label && focusIsle(label)) return;
      if (el && el.closest('.rad') && st.k < ZOOM * .75) onRegion(el.closest('.rad').dataset.rid);
      else if (el && el.closest('.rad')) onSelect(el.dataset.skill);
      else if (el) onSkill(el.dataset.skill);
      else if (rg && st.k < ZOOM * .75) onRegion(rg.dataset.region);
      else if (st.k < ZOOM * .75 && nearestRegion(e.clientX, e.clientY)) onRegion(nearestRegion(e.clientX, e.clientY));
      else if (!(near && focusIsle(isleAt(e.clientX - b.left, e.clientY - b.top, st.rid)))) onSelect(null);
    } else if (!back) settle();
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

  const ro = new ResizeObserver(() => { const r = svg.getBoundingClientRect(); if (r.width !== W || r.height !== H) layout(true); }); ro.observe(svg);
  hubL.innerHTML = hubMarkup(); buildAll(); layout(true);

  return {
    // vue courante (point au centre de l'écran et zoom), pour la retrouver après un passage par un autre onglet
    view: () => st.rid && st.mode === 'region' ? { rid: st.rid, k: st.k, cx: (W / 2 - st.x) / st.k, cy: (H / 2 - st.y) / st.k } : null,
    restore: v => { goRegion(v.rid, false); Object.assign(st, inside({ k: v.k, x: W / 2 - v.k * v.cx, y: H / 2 - v.k * v.cy }), { k: v.k }); apply(); },
    goRegion, goHub, update, reveal, highlight, relayout: () => layout(), focusNode, setDebug,
    setGrid: on => svg.classList.toggle('grid', !!on), setEdit: on => { edit = !!on; svg.classList.toggle('editing', edit); },
    zoomBy: f => { active(); const a = { k: st.k }; tween((() => { const nk = Math.max(kMin, Math.min(kMax(), st.k * f)), r = nk / st.k; return { k: nk, x: W / 2 - (W / 2 - st.x) * r, y: H / 2 - (H / 2 - st.y) * r }; })(), 280, settle); },
    get mode() { return st.mode; }, get rid() { return st.rid; },
    destroy: () => { cancelAnimationFrame(anim); ro.disconnect(); },
  };
}
