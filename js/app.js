// Routeur, fiche de compétence, objectifs, réglages.
import { MUSCLES_OF, MUSCLE_LABEL, MOVE3D, variantsOf } from './muscles.js';
import { preciseName } from './muscle-parts.js';
import * as S from './state.js';
import { beams, dust, crown, hush } from './fx.js';
import { haptic, hapticsOn, setHaptics } from './haptics.js';
import { REGION, FOND, TIER_NAMES, byId, kids, regionOf, store, level, status, setLevel, toggleGoal, goalSteps, closure, MASTER_LEVEL, UNLOCK_LEVEL, MAX_GOALS } from './state.js';
import { mountRegion } from './region.js';
import { createWorld } from './world.js';
import { exportLayout, importLayout, clearLayout, movedCount, loadShippedLayout, loadShippedIslands } from './radial.js';
import { radialHas, curatedIds } from './radial.js';
import { esc, icon } from './ui.js';
import * as G from './guides.js';
import { describe } from './descriptions.js';
import { searchSkills, namesLang, setNamesLang } from './names.js';
import { gearIcon, gripIcon, CHOICE } from './gear.js';
import { pictogram, hasPictogram } from './figures.js';
import { paintPhotos, closePhoto, clearPhotos, LINK_ON, linkOn, linkable } from './photos.js';

const $ = s => document.querySelector(s);
const view = $('#view'), sheet = $('#sheet'), title = $('#title'), headRight = $('#head-right');
let map = null, world = null, selected = null, route = { name: 'hub' }, focusGoal = null;
const isWorldRoute = r => r.name === 'hub' || (r.name === 'region' && radialHas(r.rid));

const meta = rid => rid === 'fond' ? FOND : REGION[rid];
const unitLabel = s => s.unit === 'seconds' ? 's' : 'reps';
// Un mot composé (« push-up ») ne se coupe pas en fin de ligne, sauf nom trop long (voir fitTitle).
// Nom long : on coupe aux tirets si ça évite une troisième ligne, puis le titre réduit juste assez pour tenir sur deux lignes.
const fitTitle = h => { h.style.fontSize = h.style.lineHeight = ''; let f = parseFloat(getComputedStyle(h).fontSize); const l = () => Math.round(f * 1.17); h.classList.remove('cut'); if (h.offsetHeight > 2 * l() + 3) h.classList.add('cut'); while (f > 16 && h.offsetHeight > 2 * l() + 3) { f -= 1; h.style.fontSize = f + 'px'; h.style.lineHeight = l() + 'px'; } };
const solid = n => esc(n).replace(/\S*-\S*/g, '<span>$&</span>');
// « 5 reps », « 1 rep », « 10 s », avec « par côté » si besoin.
const amount = (s, i) => `${s.levels[i]} ${s.unit === 'seconds' ? 's' : s.levels[i] > 1 ? 'reps' : 'rep'}${s.per_side ? ' par côté' : ''}`;
const regionName = id => REGION[regionOf[id]].name;

// Aspect des skills maîtrisés sur la carte : figure sur fond vert, ou grosse coche.
const LS_DONE = 'caliskills.done', doneMode = () => localStorage.getItem(LS_DONE) === 'check' ? 'check' : 'figure';
const paintDone = () => { document.documentElement.dataset.done = doneMode(); }; paintDone();

// ---------- Routage par hash ----------
function parse() {
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if (h[0] === 'r' && (REGION[h[1]] || h[1] === 'fond')) return { name: 'region', rid: h[1], focus: h[2] };
  if (h[0] === 'goals') return { name: 'goals' };
  if (h[0] === 'settings') return { name: 'settings' };
  return { name: 'hub' };
}
const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
addEventListener('hashchange', () => { closeSheet(true); render(); });
S.onChange(() => { if (route.name === 'goals' && sheet.classList.contains('open')) renderGoals(); });   // une étape validée depuis la fiche met la liste à jour

function setNav() {
  document.querySelectorAll('nav a').forEach(a => {
    const on = a.dataset.nav === (route.name === 'region' ? 'hub' : route.name);
    a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
}

let lastView = null;   // où l'on était sur la carte avant d'ouvrir Objectifs ou Réglages
document.querySelector('nav [data-nav=hub]').addEventListener('click', e => { if (!isWorldRoute(route) && lastView) { e.preventDefault(); go('#/r/' + lastView.rid); } });
function render() {
  const prev = route, hadWorld = !!world;
  route = parse(); selected = null;
  map?.destroy(); map = null;
  setNav();
  document.body.dataset.route = route.name;
  if (isWorldRoute(route)) { renderWorldRoute(hadWorld); }
  else {
    if (world) lastView = world.view(); world?.destroy(); world = null;
    document.body.dataset.mode = '';
    if (route.name === 'region') renderRegion();
    else if (route.name === 'goals') renderGoals();
    else renderSettings();
  }
  view.scrollTop = 0;
}

// ---------- Accueil et régions radiales (même écran, zoom continu) ----------
const searchIcon = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>';
function renderWorldRoute(hadWorld) {
  const inRegion = route.name === 'region';
  if (!world) {
    view.innerHTML = `<div class="world-wrap" id="world-host"></div>
      <div class="next" id="next"></div>
      <div class="edit-bar" id="edit-bar" hidden><b id="edit-n"></b><button class="btn" id="ed-export">Exporter</button><label class="btn ghost file">Importer<input type="file" id="ed-import" accept="application/json" hidden></label><button class="btn ghost" id="ed-undo">Annuler tout</button><button class="btn ghost" id="ed-done">Terminer</button></div>`;
    paintNext();
    world = createWorld($('#world-host'), {
      onRegion: rid => { haptic('tap'); go('#/r/' + rid); },
      onSkill: id => openSheet(id),
      onSelect: id => (id ? openSheet(id) : closeSheet()),
      onMode: rid => syncMode(rid),
      onIsle: e => { isle = e; if (world && route.name === 'region') worldChrome(route.rid); },
      onEdit: () => editChrome(),
      insets: () => ({ top: 92, bottom: ($('#next')?.offsetHeight || 0) + 26 }),
    });
    world.setEdit(editOn());
    editChrome();
    $('#ed-export').onclick = async () => {
      const txt = JSON.stringify(exportLayout());
      try { await navigator.clipboard.writeText(txt); toast('Disposition copiée'); } catch (e) { toast('Fichier téléchargé'); }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = 'caliskills-layout.json'; a.click(); URL.revokeObjectURL(a.href);
    };
    $('#ed-import').onchange = async e => { try { importLayout(JSON.parse(await e.target.files[0].text())); location.reload(); } catch (err) { toast('Fichier invalide'); } };
    $('#ed-undo').onclick = () => { if (confirm('Annuler tous mes déplacements ?')) { clearLayout(); location.reload(); } };
    $('#ed-done').onclick = () => { localStorage.removeItem('caliskills.edit'); world.setEdit(false); editChrome(); };
  }
  worldChrome(inRegion ? route.rid : null); paintNext(); world.relayout();
  if (inRegion && !hadWorld && !route.focus && lastView?.rid === route.rid) world.restore(lastView);
  else if (inRegion) world.goRegion(route.rid, hadWorld); else world.goHub(hadWorld);
  if (inRegion && route.focus && byId[route.focus]) openSheet(route.focus);
}

const editOn = () => localStorage.getItem('caliskills.edit') === '1';
function editChrome() {
  const bar = $('#edit-bar'); if (!bar) return;
  bar.hidden = !editOn(); const n = movedCount(); $('#edit-n').textContent = `Édition · ${n} déplacée${n > 1 ? 's' : ''}`;
}
// En-tête selon la région au centre de l'écran (ou l'accueil).
const backIcon = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>';
let isle = null;   // sous-catégorie qui remplit l'écran : { name, ids }
function worldChrome(rid) {
  if (!rid) isle = null;
  title.innerHTML = rid ? `<button class="icon-btn" id="back" aria-label="${isle ? `Retour à ${meta(rid).name}` : "Retour à l'accueil"}">${backIcon}</button><span${isle ? ` class="sub"` : ''}>${isle ? esc(isle.name) : meta(rid).name}</span>` : '<span>Caliskills<small>Choisis une zone à explorer</small></span>';
  headRight.innerHTML = `${rid ? '<span class="cnt" id="cnt"></span>' : ''}<button class="icon-btn" id="search-btn" aria-label="Rechercher une compétence">${searchIcon}</button>`;
  $('#search-btn').onclick = openSearch;
  if (rid) $('#back').onclick = () => isle ? world.goRegion(rid) : go('#/');   // d'une sous-catégorie, on remonte d'abord à sa catégorie
  document.body.dataset.mode = rid ? 'region' : 'hub';
  pill(rid);
}
// Compteur de la région, dans l'en-tête.
function pill(rid) {
  const el = $('#cnt'); if (!el || !rid) return;
  // seules les compétences affichées sur la carte comptent (les autres arrivent par lots)
  const shown = isle ? isle.ids : radialHas(rid) ? curatedIds(rid) : null;
  const st = shown ? { done: shown.filter(i => S.level(i) >= S.MASTER_LEVEL).length, total: shown.length } : S.regionStats(rid);
  el.innerHTML = `<b>${st.done}</b> / ${st.total}`;
}
// Carte « prochain palier » de l'accueil ; on peut la fermer, elle se remet depuis Réglages.
const LS_NEXT = 'caliskills.next', nextOff = () => localStorage.getItem(LS_NEXT) === '0';
function paintNext() {
  const host = $('#next'); if (!host) return;
  host.hidden = nextOff(); if (host.hidden) { host.innerHTML = ''; return; }
  const id = S.nextSkill();
  if (!id) { host.innerHTML = '<p class="nx-all">Tout est maîtrisé. Chapeau.</p>'; return; }
  const l = level(id), s = byId[id];
  host.style.setProperty('--c', REGION[regionOf[id]].color);
  host.innerHTML = `<button class="nx-main"><span class="nx-t"><small>${l ? 'Ton prochain palier' : 'Par où commencer'}</small><b>${solid(s.name)}</b><small>${l ? `Niveau ${l} sur 3` : `Premier palier : ${amount(s, 0)}`}</small></span>${pictogram(id, 116)}</button>
    <div class="nx-bar"><i style="width:${l / 3 * 100}%"></i></div><button class="btn nx-go">${l ? 'Continuer' : 'Commencer'}</button><button class="nx-x" aria-label="Fermer"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>`;
  host.querySelector('.nx-x').onclick = () => {
    localStorage.setItem(LS_NEXT, '0'); host.classList.add('bye');
    setTimeout(() => { host.classList.remove('bye'); paintNext(); world?.relayout(); }, 260);
  };
  host.querySelectorAll('.nx-main, .nx-go').forEach(b => b.onclick = () => { originBox = host.querySelector('svg').getBoundingClientRect(); go('#/r/' + regionOf[id] + '/' + id); });
}
// Le geste a changé la région courante : on met à jour l'écran et l'adresse sans relancer l'animation.
function syncMode(rid) {
  route = rid ? { name: 'region', rid } : { name: 'hub' };
  history.replaceState(null, '', rid ? '#/r/' + rid : '#/');
  if (!rid) { closeSheet(true); paintNext(); }
  worldChrome(rid);
}

// ---------- Région ----------
function renderRegion() {
  const m = meta(route.rid);
  title.innerHTML = `<button class="back" id="back" aria-label="Retour à l'accueil">‹</button><span class="dot" style="background:${m.color}"></span>${m.name}`;
  const st = S.regionStats(route.rid);
  headRight.innerHTML = `<span class="count" style="--c:${m.color}">${st.done} / ${st.total}</span>`;
  view.innerHTML = `<div class="map-wrap" id="map-host"></div>
    <div class="zoom"><button id="zin" aria-label="Zoom avant">+</button><button id="zout" aria-label="Zoom arrière">−</button><button id="zfit" aria-label="Voir toute la région">⤢</button></div>
    ${focusGoal && byId[focusGoal] ? `<button class="goal-chip" id="goal-chip">Objectif : ${esc(byId[focusGoal].name)} ✕</button>` : ''}`;
  $('#back').onclick = () => go('#/');
  map = mountRegion($('#map-host'), route.rid, { focusId: route.focus, onSelect: id => id ? openSheet(id) : closeSheet() });
  $('#zin').onclick = () => map.zoom(1.35); $('#zout').onclick = () => map.zoom(1 / 1.35); $('#zfit').onclick = () => map.fit();
  $('#goal-chip')?.addEventListener('click', () => { focusGoal = null; renderRegion(); });
  applyHighlight();
  if (route.focus && byId[route.focus]) openSheet(route.focus);
}
function goalPath() {
  if (!focusGoal) return null;
  return new Set([focusGoal, ...closure(focusGoal, 'pre')]);
}
function applyHighlight() { if (world) world.highlight(selected); else map?.highlight(selected, selected ? null : goalPath()); }

// ---------- Fiche de compétence ----------
const link = id => `<button data-go="${id}" style="--c:${REGION[regionOf[id]].color}">${esc(byId[id].name)}${(map && !map.has(id)) || (world && route.name === 'region' && regionOf[id] !== route.rid) ? ` <small>· ${regionName(id)}</small>` : ''}</button>`;
// Plus facile / plus dur : les prérequis à gauche, ce que la compétence débloque à droite.
const thumb = id => hasPictogram(id) ? `<span class="th">${pictogram(id, 30)}</span>` : '';
const critOf = s => { const c = G.guideOf(s).count.split(/\s*[.;]\s+|\.$/).map(x => x.trim()).filter(Boolean); return c.length ? c : [G.guideOf(s).count]; };
const trainBody = (s, id) => {
  const [a, b, c] = s.levels, sec = s.unit === 'seconds', u = (sec ? 'secondes' : 'reps') + (s.per_side ? ' par côté' : '');
  const tile = (big, small) => `<div class="tile"><b>${big}</b><small>${small}</small></div>`;
  const tips = (G.guideOf(s).train || []).filter(Boolean), pre = s.prerequisites[0];
  return `<div class="tiles">${tile('3 à 5', sec ? 'tenues' : 'séries')}${tile(`${a} à ${b}`, u)}${tile(sec ? '1,5 à 2 min' : '2 min', 'de repos')}${tile('2 à 3', 'séances par semaine')}</div>
  <ul class="tips"><li>Garde 1 à 2 ${sec ? 'secondes' : 'reps'} en réserve à chaque série.</li>
  <li>${sec ? `Ajoute quelques secondes par semaine pour viser ${b} s, puis ${c} s.` : `Passe au palier suivant à ${b} reps propres, puis vise ${c}.`}</li>
  ${tips.map(x => `<li>${esc(x)}</li>`).join('')}<li>Au moins 1 jour de repos entre deux séances.</li>
  ${pre ? `<li>Bloqué ? Reviens à <button class="inl" data-go="${pre}">${esc(byId[pre].name)}</button> et consolide-le.</li>` : ''}</ul>`;
};
const DIFFC = ['', '#4fd67f', '#ffd84a', '#ff9b3d', '#ff5a5a', '#b07bff'];
// Cadre serré autour de la figure de chaque icône, pour qu'elle remplisse la carte quelle que soit sa forme.
const crops = new Map();
function cropFigures(root) {
  root.querySelectorAll('.nv').forEach(b => {
    const id = b.dataset.go || selected, svg = b.querySelector('.th svg'), im = svg?.querySelector('image'); if (!im) return;
    const fit = v => { if (v) svg.setAttribute('viewBox', v); };
    if (crops.has(id)) return fit(crops.get(id));
    const pic = new Image(); pic.onload = () => {
      const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(pic, 0, 0, n, n);
      const d = x.getImageData(0, 0, n, n).data; let a = n, t = n, r = -1, u = -1;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (d[(j * n + i) * 4 + 3] > 40) { a = Math.min(a, i); r = Math.max(r, i); t = Math.min(t, j); u = Math.max(u, j); }
      const v = r < 0 ? '' : `${a - 1} ${t - 1} ${r - a + 3} ${u - t + 3}`; crops.set(id, v); fit(v);
    };
    pic.src = im.getAttribute('href');
  });
}
// Bandeau d'étapes : prérequis · mouvement courant · suites. Pastille = couleur de difficulté ; toucher une carte l'ouvre.
const whole = n => esc(n).split(' ').map(w => w.includes('-') && w.length < 11 ? `<b>${w}</b>` : w).join(' ');   // « push-up » ne se coupe pas au tiret
const navStrip = id => {
  const card = (x, cur) => `<button class="nv${cur ? ' cur' : ''}${byId[x].name.length > 24 ? ' lg' : ''}" ${cur ? '' : `data-go="${x}"`} style="--dc:${DIFFC[byId[x].tier] || '#888'}">${cur ? '<em>Actuel</em>' : ''}${thumb(x)}<span>${whole(byId[x].name)}</span><i></i></button>`;
  return `<div class="nav-strip" id="navstrip">${byId[id].prerequisites.map(x => card(x)).join('')}${card(id, true)}${kids[id].map(x => card(x)).join('')}</div><div class="nav-dots" id="navdots">${Array.from({ length: byId[id].prerequisites.length + 1 + kids[id].length }, () => '<i></i>').join('')}</div>`;
};
const pickStep = (id, dir) => { const list = dir === 'easy' ? byId[id].prerequisites : kids[id]; return list.length ? list[Math.floor(Math.random() * list.length)] : null; };
const TICK = '<svg class="tick" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5 12.500l5 5L19.500 7"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>';
// Matériel : tuiles pleines pour ce qu'il faut, en pointillés pour ce qui est en option.
const gearTiles = list => {
  const free = list[0] === 'Aucun matériel', tile = (x, cls = '') => `<div class="gt${cls}">${free ? '<em>Option</em>' : ''}${gearIcon(x)}<span>${esc(x === 'Tapis ou sol propre' ? 'Tapis' : x)}</span></div>`;
  return `<div class="gts">${free ? `<div class="gt zero"><i>${TICK}</i><span>Poids du corps</span></div>` : ''}${(free ? list.slice(1) : list).map(x => (CHOICE[x] || [x]).map((y, i) => tile(y, free ? ' opt' : i ? ' or' : '')).join('')).join('')}</div>`;
};
const TABS = [   // clé, nom, icône : progression, traction à la barre, séries, parallettes, lecture
  ['lv', 'Progression', '<g fill="currentColor" stroke="none"><rect x="3" y="14" width="4.600" height="7" rx="2.300"/><rect x="9.700" y="8.500" width="4.600" height="12.500" rx="2.300"/><rect x="16.400" y="3" width="4.600" height="18" rx="2.300"/></g>'],
  ['tech', 'Technique', '<path d="M3 2.500h18M8 2.500l-.500 3.700 2.700 3.200h3.600l2.700-3.200L16 2.500M12 9.400v4.500M9.200 21.700l2.800-7.800 2.800 7.800"/><circle cx="12" cy="5.800" r="1.100" fill="currentColor"/>'],
  ['train', 'Séance', '<g fill="currentColor" stroke="none"><g><circle cx="4.700" cy="5.6" r="2.400"/><rect x="9.500" y="4" width="12" height="3.200" rx="1.600"/></g><g><circle cx="4.700" cy="12" r="2.400"/><rect x="9.500" y="10.4" width="9" height="3.200" rx="1.600"/></g><g opacity=".45"><circle cx="4.700" cy="18.4" r="2.400"/><rect x="9.500" y="16.8" width="12" height="3.200" rx="1.600"/></g></g>'],
  ['gear', 'Matériel', '<path d="M2 12h13M4.500 12v8M12.500 12v8M2.800 20h3.400M10.800 20h3.400M9 4.500h13M11.500 4.500v4M19.500 4.500v8M17.800 12.500h3.400"/>'],
  ['vid', 'Vidéos', '<rect x="3" y="5" width="18" height="14" rx="4"/><path d="M10.500 9.500v5l4-2.500z" fill="currentColor"/>'],
];
let redrawT = 0, redraw = null, tab = 'lv', won = null;   // onglet conservé d'une fiche à l'autre ; won : ce que la dernière validation a débloqué
// Tuiles de niveau, skills débloqués et bouton principal. `fresh` : niveau tout juste validé (sa coche se dessine).
// Bouton Objectif : à ajouter, choisi, ou atteint (vert et coché) quand toutes les étapes sont validées.
function paintGoal(id) {
  const b = $('#goal'); if (!b) return; const done = level(id) >= MASTER_LEVEL, on = store.goals.includes(id);
  b.className = 'goal-mini' + (done ? ' done' : on ? ' on' : ''); b.setAttribute('aria-pressed', done || on); b.setAttribute('aria-label', done ? 'Objectif atteint' : on ? 'Retirer des objectifs' : 'Ajouter aux objectifs');
  b.innerHTML = (done || on ? TICK : '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>') + 'Objectif';
}
function paintLevels(id, fresh = 0) {
  paintGoal(id);
  const s = byId[id], l = level(id), ok = S.isUnlocked(id), miss = s.prerequisites.filter(p => level(p) < UNLOCK_LEVEL);
  const host = $('#levels'); host.classList.toggle('shut', !ok); host.classList.toggle('full', l >= 3);
  host.style.gridTemplateColumns = [0, 1, 2].map(i => ok && i === l ? '1.45fr' : '1fr').join(' ');   // le palier à valider est le plus large
  host.innerHTML = [1, 2, 3].map(i => { const st = l >= i ? 'on' : ok && l === i - 1 ? 'now' : 'later', n = s.levels[i - 1];
    return `<button class="lvt ${st}${fresh === i ? ' fresh' : ''}${fresh && st === 'now' ? ' wake' : ''}" data-lv="${i}" aria-pressed="${l >= i}" aria-label="${st === 'on' ? 'Retirer' : 'Valider'} le niveau ${i} : ${amount(s, i - 1)}">
      <span class="lvn${n > 99 ? ' long' : ''}"><b>${n}</b>${s.unit === 'seconds' ? 's' : n > 1 ? 'reps' : 'rep'}</span>
      ${st === 'now' ? `<span class="lvgo"><i></i>Valider</span>` : `<span class="lvs">${ok || l >= i ? TICK : LOCK}</span>`}</button>`; }).join('');
  const rows = won?.id === id ? won.list : [];
  $('#won').innerHTML = rows.slice(0, 3).map(x => `<button class="won" data-won="${x}">${pictogram(x, 58)}<span><b>${esc(byId[x].name)} débloqué</b><small>Le voir sur la carte</small></span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>`).join('') + (rows.length > 3 ? `<p class="note">Et ${rows.length - 3} autre${rows.length > 4 ? 's' : ''}.</p>` : '');
  const set = (n, up, at) => {
    const before = new Set(kids[id].filter(S.isUnlocked));
    setLevel(id, n);
    won = up ? { id, list: kids[id].filter(x => S.isUnlocked(x) && !before.has(x)) } : null;
    if (up) haptic(n === 3 ? 'master' : 'done');
    if (up && tab !== 'lv') pickTab('lv');
    paintLevels(id, up ? n : 0);
    if (up) cheer(n, at);
    if (won?.list.length) $('#won').scrollIntoView({ block: 'end', behavior: 'smooth' });
    clearTimeout(redrawT); redraw = () => { redraw = null; clearTimeout(redrawT); refresh(id); }; redrawT = setTimeout(() => redraw?.(), up ? n === 3 ? 4000 : 1900 : 500);   // la carte se redessine après l'animation, ou à la fermeture
  };
  $('#levels').querySelectorAll('[data-lv]').forEach(b => b.onclick = e => { const i = +b.dataset.lv; if (i > l && !ok) return gate(id, miss, () => { S.openPath(id); set(i, true); }); i > l ? set(i, true, e) : set(l === i ? i - 1 : i, false); });
  $('#won').querySelectorAll('[data-won]').forEach(b => b.onclick = () => showOnMap(id, b.dataset.won));
}
// Étape verrouillée : on montre quoi réussir d'abord, avec un accès direct ; qui sait déjà le faire peut passer outre.
const ungate = () => { const g = $('#gate'); if (!g) return false; g.id = ''; g.classList.add('bye'); setTimeout(() => g.remove(), 180); return true; };
function gate(id, miss, already) {
  ungate(); haptic('snap');
  const g = document.createElement('div'); g.id = 'gate'; g.className = 'gate'; for (const k of ['color', 'mid', 'dim']) g.style.setProperty(k === 'color' ? '--c' : '--' + k, REGION[regionOf[id]][k]);
  const need = p => amount(byId[p], UNLOCK_LEVEL - 1), name = `<b>${esc(byId[id].name)}</b>`, know = '<button class="gate-ok">Je sais déjà le faire</button>', one = miss.length === 1 && miss[0];
  g.innerHTML = `<div class="gate-in" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="gate-t">` + (one
    ? `<div class="gate-way" aria-hidden="true"><span>${pictogram(one, 92)}</span><i></i><span>${pictogram(id, 60)}</span></div><h3 id="gate-t">${esc(byId[one].name)}</h3><p>${need(one)} pour débloquer ${name}</p>
      <div class="gate-b">${know}<button class="gate-go" data-p="${one}">Y aller</button></div>`
    : `<h3 id="gate-t">${miss.length} étapes avant</h3><p>${name}</p>${miss.map(p => `<button class="gate-row" data-p="${p}"><span>${pictogram(p, 50)}</span><span><b>${esc(byId[p].name)}</b><small>${need(p)}</small></span><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`).join('')}<div class="gate-b">${know}</div>`) + '</div>';
  document.body.append(g);
  g.onclick = e => {
    const p = e.target.closest('[data-p]')?.dataset.p;
    if (p) { ungate(); goSkill(p); } else if (e.target.closest('.gate-ok')) { ungate(); already(); } else if (e.target === g) ungate();
  };
  g.firstElementChild.focus({ preventScroll: true });
}
// Palier réussi : la carte se remplit depuis le doigt, éclats et onde. Skill maîtrisé : la figure est fêtée aussi.
function cheer(n, at) {
  const el = $(`#levels [data-lv="${n}"]`), b = el.getBoundingClientRect(), OK = '#3df07c';
  const x = at?.clientX || b.x + b.width / 2, y = at?.clientY || b.y + b.height / 2;
  el.style.setProperty('--px', x - b.x + 'px'); el.style.setProperty('--py', y - b.y + 'px');
  // la lumière part du palier, monte jusqu'à la figure et traverse le corps
  const box = $('#v3dbox'); if (!box || calm()) { if (n === 3) crown('Maîtrisé', innerHeight * .2); return; }
  const s = box.getBoundingClientRect(), top = Math.max(0, s.y), mx = s.x + s.width / 2, my = top + (s.bottom - top) * .52, big = n === 3;
  beams(b.x + b.width / 2, b.y + 8, mx, my, OK, big ? { n: 9, spread: 130, life: .62 } : { n: 3 + n, spread: 80, life: .56 });
  v3d?.celebrate(big, .42);
  box.classList.remove('yes', 'big'); void box.offsetWidth; box.classList.add('yes'); box.classList.toggle('big', big);
  if (!big) return;
  dust(mx, my, s.width * .42, (s.bottom - top) * .4, OK, { n: 34, wait: .6 });
  crown('Maîtrisé', top + (s.bottom - top) * .77);
}
// Ferme la fiche et montre sur la carte le skill qui vient de s'ouvrir.
function showOnMap(from, to) {
  const rid = regionOf[to], here = world && route.name === 'region' && route.rid === rid;
  clearTimeout(redrawT); closeSheet(true);
  if (here) { world.update(); world.reveal(from, to); return; }
  go('#/r/' + rid); setTimeout(() => world?.reveal(from, to), 850);
}
// La carte du mouvement courant au milieu de la rangée ; à refaire quand l'onglet se montre, car caché il n'a pas de largeur.
function midStrip() { const ns = $('#navstrip'), cu = ns?.querySelector('.cur'); if (cu) ns.scrollLeft = cu.offsetLeft - (ns.clientWidth - cu.offsetWidth) / 2; }
function pickTab(k) {
  tab = k; const i = TABS.findIndex(x => x[0] === k);
  $('#tabs').style.setProperty('--i', i);
  $('#tabs').style.gridTemplateColumns = TABS.map((_, j) => j === i ? '3fr' : '1fr').join(' ');
  $('#tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === k));
  sheet.querySelectorAll('.panel').forEach(p => { p.hidden = p.dataset.panel !== k; });
  if (k === 'lv') midStrip();
}
function openSheet(id) {
  const prevScroll = $('#sheet-in')?.scrollTop || 0, prevId = selected;
  if (prevId !== id || !sheet.classList.contains('open') || nextAlt) alt = nextAlt; nextAlt = null;
  if (prevId !== id) haptic('tap');
  selected = id; if (won && won.id !== id) won = null;
  const s = byId[id], r = REGION[regionOf[id]], ok = S.isUnlocked(id), g = G.guideOf(s);
  for (const k of ['color', 'mid', 'dim']) { sheet.style.setProperty(k === 'color' ? '--c' : '--' + k, r[k]); $('#scrim').style.setProperty(k === 'color' ? '--c' : '--' + k, r[k]); }
  sheet.innerHTML = `
    ${V3D_IDS.has(id) ? '<div class="v3dbox' + (variantsOf(id) ? ' two' : '') + '" id="v3dbox"><div class="v3d loading" id="v3d" aria-label="Démonstration 3D du mouvement"></div>' + muscleChips(id) + variantBtn(id) + WIDE() + '</div>' : ''}
    <div class="sh-band" id="band"><button class="grab" id="grab" aria-label="Fermer la fiche"></button>
      <div class="sh-head"><h2>${solid(s.name)}</h2><button class="goal-mini" id="goal"></button></div></div>
    <div class="sheet-in" id="sheet-in">
      <div class="tabs" id="tabs" role="tablist"><i></i>${TABS.map(([k, n, d]) => `<button role="tab" data-tab="${k}" aria-label="${n}"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg><span>${n}</span></button>`).join('')}</div>
      <div class="panel" data-panel="lv">${describe(id) ? `<p class="desc">${esc(describe(id))}</p>` : ''}
        ${navStrip(id)}
        <div class="lvg" id="levels"></div><div id="won"></div><div class="phs" id="phs"></div>
        <div class="crit"><b>Pour que ça compte</b><ul>${critOf(s).map(c => `<li>${esc(c)}</li>`).join('')}</ul></div></div>
      <div class="panel" data-panel="tech"><ol class="stepl">${g.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="errbox"><b>Erreurs fréquentes</b><ul>${g.mistakes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
      <div class="panel" data-panel="vid">${G.videosOf(s).map(v => `<button class="vid" data-vid><span class="pl"></span><b>${esc(v.t)}</b><small>Bientôt</small></button>`).join('')}</div>
      <div class="panel" data-panel="train">${trainBody(s, id)}</div>
      <div class="panel" data-panel="gear">${gearTiles(G.equipmentOf(s))}</div>
    </div>`;
  paintLevels(id); paintPhotos($('#phs'), id, toast); pickTab(tab);
  $('#tabs').querySelectorAll('button').forEach(b => b.onclick = () => { if (tab !== b.dataset.tab) haptic('tick'); pickTab(b.dataset.tab); });
  const from = sheet.classList.contains('open') ? null : originBox || nodeBox(id); originBox = null;
  if (!sheet.classList.contains('open')) { sheet.classList.add('enter'); setTimeout(() => sheet.classList.remove('enter'), 460); }   // montée un peu plus lente à l'ouverture
  sheet.classList.add('open');
  fitTitle(sheet.querySelector('.sh-head h2')); cropFigures(sheet);
  { const ns = $('#navstrip'); midStrip();
    const dots = [...$('#navdots')?.children || []], cards = [...ns?.children || []];
    let seen = -1; const upd = e => { const mid = ns.scrollLeft + ns.clientWidth / 2; let bi = 0, bd = 1e9; cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; bi = i; } }); dots.forEach((d, i) => d.classList.toggle('on', i === bi)); if (e && seen >= 0 && seen !== bi) haptic('tick'); seen = bi; };
    if (ns) { ns.addEventListener('scroll', upd, { passive: true }); upd(); } }
  document.body.classList.toggle('has-stage', V3D_IDS.has(id));
  $('#grab').onclick = () => closeSheet();
  if (!guard) { guard = true; history.pushState({ sheet: 1 }, '', location.href); }
  flyIn(id, from, mount3d(id, !!from && !calm()));
  G3.near(id);
  $('#sheet-in').scrollTop = prevId === id ? prevScroll : 0;
  sheet.querySelectorAll('[data-go]').forEach(b => b.onclick = () => goSkill(b.dataset.go));
  sheetId = id;
  $('#goal').onclick = () => {
    if (level(id) >= MASTER_LEVEL) { haptic('tick'); toast('Objectif déjà atteint'); return; }
    if (!toggleGoal(id)) { toast(`Tu as déjà ${MAX_GOALS} objectifs`); return; }
    haptic(store.goals.includes(id) ? 'goal' : 'tick');
    if (store.goals.includes(id)) { const n = document.querySelector('nav [data-nav=goals] svg'); n.classList.remove('beat'); void n.getBoundingClientRect(); n.classList.add('beat'); }
    openSheet(id);
  };
  sheet.querySelectorAll('[data-vid]').forEach(b => b.onclick = () => toast('Vidéo bientôt disponible'));
  applyHighlight();
  // En vue radiale, on ramène le nœud dans la partie visible au-dessus de la fiche.
  if (world && world.mode === 'region') requestAnimationFrame(() => {
    const room = innerHeight - sheet.offsetHeight;
    if (room > 60) world.focusNode(id, room);
  });
}
let sheetId = null;
// Swipe horizontal n'importe où sur la fiche : droite → plus simple, gauche → plus dur.
(() => {
  let sx = 0, sy = 0, on = false;
  sheet.addEventListener('touchstart', e => { on = e.touches.length === 1 && !e.target.closest('#v3dbox, #navstrip, .ph-row'); if (on) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
  sheet.addEventListener('touchend', e => {
    if (!on || !sheetId) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 1.5 * Math.abs(dy)) { const n = pickStep(sheetId, dx > 0 ? 'easy' : 'hard'); if (n) openSheet(n); }
  }, { passive: true });
  sheet.addEventListener('touchcancel', () => { on = false; });
})();
const V3D_IDS = new Set(Object.keys(MOVE3D));
function muscleChips(id) {
  const m = MUSCLES_OF[id]; if (!m) return '';
  const chip = (k, c) => `<button type="button" class="mus ${c}" data-m="${k}">${MUSCLE_LABEL[k]}</button>`;
  return `<button type="button" class="mbtn" id="mbtn" aria-pressed="false" aria-label="Voir les muscles"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7.400 2.600c1.500-.7 3.700-.6 4.600.3.800.8.700 2.300-.200 3-.700.600-1.600.700-2.400.500l-.300 6.700c1.300-1.200 2.800-1.700 4.400-1.500 1.900.200 3.200 1.200 4.300 2 .8.600 1.700.900 2.700 1 .7.100 1.100.5 1.100 1.100v3c0 .6-.4 1-1 1.200-3.100.9-6.200 1.200-9.200 1-3-.200-5.700-.900-7.500-2.200-.700-.500-.900-1.200-.800-2 .500-4.500 1.600-9 2.900-12.500.300-.800.700-1.300 1.400-1.600z"/><path class="no" d="M4 21L20.500 4.500" pathLength="1"/><path class="no in" d="M4 21L20.500 4.500" pathLength="1"/></svg></button><div class="muscles${m[0].length + m[1].length > 5 ? " many" : ""}">${m[0].length ? '<b>Principaux</b>' : ''}${m[0].map(k => chip(k, 'p')).join('')}${m[1].length ? '<b>Secondaires</b>' : ''}${m[1].map(k => chip(k, 's')).join('')}</div>`;
}
// ---------- Variantes de prise ou de matériel ----------
let keepView = false;   // changement de prise : la vue 3D ne bouge pas
let alt = null, nextAlt = null;   // variante montrée en 3D, et celle à montrer à la prochaine ouverture de fiche
const variantNow = id => variantsOf(id)?.find(x => x.id === id && (x.v || null) === (alt?.v || null));
function variantBtn(id) {
  const g = variantsOf(id); if (!g) return ''; const now = variantNow(id);
  return `<button type="button" class="vbtn" id="vbtn" aria-haspopup="true" aria-expanded="false" aria-label="Changer de prise, ${now.name}">${gripIcon(now.ico)}</button><div class="vmenu" id="vmenu" role="menu" hidden>${g.map((x, i) => `<button type="button" role="menuitemradio" data-alt="${i}" aria-checked="${x === now}">${gripIcon(x.ico)}<span>${x.name}</span></button>`).join('')}</div>`;
}
function showVariants(on) {   // renvoie vrai si la liste a changé d'état
  const m = $('#vmenu'); if (!m || m.hidden === !on) return false;
  m.hidden = !on; $('#vbtn').setAttribute('aria-expanded', on); $('#v3dbox').classList.toggle('picking', on); return true;
}
addEventListener('pointerdown', e => { if (!e.target.closest?.('#vmenu, #vbtn') && showVariants(false)) e.stopPropagation(); }, true);   // toucher ailleurs la referme
function bindVariants(id) {
  const g = variantsOf(id), btn = $('#vbtn'), menu = $('#vmenu'); if (!btn) return;
  const open = showVariants;
  btn.onclick = () => { haptic('tap'); if ($('#mbtn')?.getAttribute('aria-pressed') === 'true') v3d?.togglePanel(); open(menu.hidden); g.forEach(x => x.mv ? v3d?.prefetchClip(x.mv.clip) : v3d?.prefetch(x.id)); };
  menu.querySelectorAll('button').forEach(b => b.onclick = async () => {
    const x = g[+b.dataset.alt]; open(false); if (x === variantNow(id)) return;
    haptic('tick');
    if (x.id !== id) { nextAlt = x.mv ? x : null; keepView = true; goSkill(x.id); return; }
    alt = x.mv ? x : null; btn.innerHTML = gripIcon(x.ico); btn.setAttribute('aria-label', `Changer de prise, ${x.name}`);
    menu.querySelectorAll('button').forEach(o => o.setAttribute('aria-checked', o === b));
    try { await v3d.show($('#v3d'), id, false, !calm(), alt?.mv, true); } catch (e) { /* la figure précédente reste */ }
  });
}
// ---------- Figure en plein écran ----------
const WIDE = () => `<button type="button" class="wbtn" id="wbtn" aria-label="${isWide() ? 'Quitter le plein écran' : 'Voir en plein écran'}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="o" d="M14.500 4H20v5.500M20 4l-6.500 6.500M9.500 20H4v-5.500M4 20l6.500-6.500"/><path class="c" d="M19 10.500h-5.500V5M13.500 10.500L20 4M5 13.500h5.500V19M10.500 13.500L4 20"/></svg></button>`;
const isWide = () => sheet.classList.contains('wide');
function setWide(on) {
  if (on === isWide() || !v3d || $('#v3d')?.classList.contains('loading')) return;
  haptic('tap'); const stage = sheet.getBoundingClientRect().top;
  sheet.classList.toggle('wide', on); document.body.classList.toggle('wide3d', on); if (on) sheet.classList.add('big');
  $('#wbtn')?.setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Voir en plein écran');
  // noms affichés : une figure couchée revient au centre tout de suite, puis la place est recalculée dans le nouveau cadre
  const host = $('#v3d'), shift = x => v3d.setShift(x, (($('.muscles')?.offsetLeft ?? host.clientWidth) - host.clientWidth) / 2);
  const again = () => { if (host.isConnected && host.names && isWide() === on) { crowd(); shift(shiftFor(host)); } };
  if (host.names && on) { if (v3d.snapshot().body[2] > .6) shift(0); setTimeout(again, 620); }
  v3d.expand(on, stage, () => { sheet.classList.remove('big'); requestAnimationFrame(again); });
}
const dropWide = () => { if (!sheet.classList.contains('big')) return; sheet.classList.remove('wide', 'big'); document.body.classList.remove('wide3d'); v3d?.shrink(); };
// Glisser la fiche vers le bas (depuis la poignée, ou depuis le haut du texte) pour revenir au graphe.
(() => {
  let y0 = null, x0 = 0, dy = 0, on = false, up = false, armed = false, strip = false, slid = 0, grab = false;   // armed : assez tirée pour se fermer si on lâche
  sheet.addEventListener('scroll', e => { if (e.target.id === 'navstrip') slid = performance.now(); }, { capture: true, passive: true });
  const inner = () => $('#sheet-in');
  sheet.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || e.target.closest('#v3dbox')) { y0 = null; return; }   // sur la 3D, le doigt tourne le modèle
    grab = !!e.target.closest('#band'); const top = (inner()?.scrollTop || 0) <= 0;
    strip = !!e.target.closest('#navstrip');
    if (strip && performance.now() - slid < 300) { y0 = null; return; }   // les cartes défilent encore : ce geste les concerne
    y0 = grab || top ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; dy = 0; on = up = armed = false;
  }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (y0 == null) return;
    if (e.touches.length > 1 && !on) { y0 = null; return; }
    const d = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    // le sens se décide au début du geste et ne change plus : parti sur le côté, il ne peut plus réduire la fiche
    if (!on && dx > 6 && dx * (strip ? 1.6 : 1) > Math.abs(d)) { y0 = null; return; }
    if (Math.abs(d - dy) > 1) up = d < dy; dy = d;
    if (!on && grab && dy > 2 && e.cancelable) e.preventDefault();   // depuis le bandeau du nom, tirer vers le bas ferme toujours, même texte défilé
    if (!on && dy > 6 && (grab || (inner()?.scrollTop || 0) <= 0)) { on = true; pull.start(); }
    if (on) { e.preventDefault(); pull.to(Math.max(0, dy)); if (armed !== dy > 90) { armed = !armed; haptic(armed ? 'snap' : 'tick'); } }   // la fiche suit le doigt dans les deux sens
    else if (dy < 0) y0 = null;
  }, { passive: false });
  const end = () => {
    if (y0 == null) return; y0 = null; if (!on) return; on = false;
    if (dy > 90 && !up) { sheet.classList.remove('pull'); closeSheet(); } else pull.back();
    dy = 0;
  };
  sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
})();
let v3d = null;
// La 3D se prépare dès que l'appli est au repos, et le mouvement d'un skill se charge dès qu'on pose le doigt dessus.
const G3 = {
  start: () => { if (!navigator.connection?.saveData) setTimeout(() => (window.requestIdleCallback || setTimeout)(async () => { try { v3d ||= await import('./viewer3d.js'); await v3d.warm(); } catch (e) { /* la fiche réessaiera */ } }), 700); },
  near: id => setTimeout(() => sheet.querySelectorAll('.nv').forEach(b => v3d?.prefetch(b.dataset.go || b.dataset.id || '')), 600),
};
addEventListener('pointerdown', e => { const n = e.target.closest?.('[data-skill], [data-go]'); if (n) v3d?.prefetch(n.dataset.skill || n.dataset.go); }, { capture: true, passive: true });
// Noms des muscles affichés : le modèle garde sa taille et glisse au milieu de la place restante, sans sortir de l'écran.
function shiftFor(host) {
  const s = v3d?.snapshot(), list = $('.muscles'); if (!s || !list) return 0;
  const W = host.clientWidth, [bx, , bw] = isWide() ? s.body : s.box, x0 = bx * W - s.shift, w = bw * W, to = list.offsetLeft - 10;   // place libre à gauche des noms
  if (isWide() && (s.box[1] + s.box[3]) * host.clientHeight < (list.querySelector('b') || list).getBoundingClientRect().top - 12) return 0;   // plein écran : la figure passe au-dessus des noms
  return Math.round(Math.min(0, Math.max(to - w - Math.max(0, to - w) / 2 - x0, 6 - x0)));
}
// Liste des muscles trop haute pour la scène : ses titres partent ; si elle touche encore le bouton plein écran, il se range à gauche des noms.
function crowd() {
  const box = $('#v3dbox'), list = $('.muscles'), w = $('#wbtn'); if (!box || !list || !w) return;
  box.classList.remove('short', 'tight'); if (!box.classList.contains('detail')) return;
  const top = () => Math.min(...[...list.children].filter(c => c.offsetHeight).map(c => c.offsetTop)) + list.offsetTop, low = w.offsetTop + w.offsetHeight + 4;
  const aside = list.offsetLeft + list.offsetWidth < w.offsetLeft;
  if (top() < (aside ? 8 : 24)) box.classList.add('short');
  if (!aside && top() < low) { box.style.setProperty('--names', `${list.offsetWidth}px`); box.classList.add('tight'); }
}
async function mount3d(id, hold = false) {
  const host = $('#v3d'); if (!host) { v3d?.stop(); return false; }
  host.addEventListener('muscledetail', e => { v3d?.setShift(e.detail ? shiftFor(host) : 0, e.detail ? (($('.muscles')?.offsetLeft ?? host.clientWidth) - host.clientWidth) / 2 : 0); $('#v3dbox')?.classList.toggle('detail', !!e.detail); crowd(); host.names = !!e.detail; $('#mbtn')?.setAttribute('aria-pressed', !!e.detail); });
  $('#wbtn').onclick = () => setWide(!isWide()); bindVariants(id);
  if ($('#mbtn')) $('#mbtn').onclick = () => { haptic('tap'); v3d?.togglePanel?.(); };
  host.addEventListener('musclefocus', e => { document.querySelectorAll('.mus').forEach(b => { const k = b.dataset.m, on = k === e.detail; b.classList.toggle('on', on); const full = on && preciseName(sheetId, k); b.innerHTML = MUSCLE_LABEL[k] + (full && full !== MUSCLE_LABEL[k] ? `<small>${full}</small>` : ''); }); });   // touché, un muscle donne aussi son nom exact
  document.querySelectorAll('.mus').forEach(b => { b.onclick = ev => { ev.stopPropagation(); haptic('tick'); v3d?.focusMuscle(b.dataset.m); }; });
  const keep = keepView; keepView = false;
  try { v3d ||= await import('./viewer3d.js'); return await v3d.show(host, id, hold, !calm(), alt?.mv, keep); } catch (e) { host.hidden = true; return false; }
}
// ---------- La fiche s'ouvre depuis le rond touché, et s'y referme ----------
let originBox = null, flyer = null;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Cadre à l'écran de la figure d'un skill sur la carte, s'il est visible.
function nodeBox(id) {
  const n = document.querySelector(`.world .rad:not(.other) .node[data-skill="${id}"]`); if (!n || n.style.display === 'none') return null;
  const b = n.querySelector('.pic').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  return b.width > 4 && x > 0 && x < innerWidth && y > 0 && y < innerHeight ? b : null;
}
const stageBox = () => { const h = innerHeight - sheet.offsetHeight, w = Math.min(h * .98, innerWidth * .82), s = $('#scrim').getBoundingClientRect(); return { left: s.left + (s.width - w) / 2, top: (h - w) / 2 + 6, width: w, height: w }; };
const EASE = 'cubic-bezier(.25, .9, .3, 1)';
// Cercle de fond autour de la figure affichée : `full` couvre toute la scène, `tight` serre la figure comme le rond de la carte.
function halo() {
  const s = $('#scrim').getBoundingClientRect(), host = $('#v3d'), shot = host && !host.classList.contains('loading') && v3d?.snapshot(), dy = sheetShift();
  let x, y, m;
  if (shot) { const v = shot.view.getBoundingClientRect(), [a, b, w, h] = shot.box; x = v.left + (a + w / 2) * v.width; y = v.top + (b + h / 2) * v.height; m = Math.max(w * v.width, h * v.height); }
  else { const r = stageBox(); x = r.left + r.width / 2; y = r.top + r.height / 2; m = r.width * .8; }
  x -= s.left; y -= s.top;
  const low = innerHeight - sheet.offsetHeight + 34 + dy, full = Math.hypot(Math.max(x, s.width - x), Math.max(y, low - y));
  return { x, y, left: s.left, full, tight: Math.min(m * .63, full * .8), m };
}
// Contour et pastille de difficulté du rond : ils accompagnent le cercle pendant l'ouverture, le glissement et la fermeture.
const rim = {
  el: null, look: null,
  // aspect du rond sur la carte, hors sélection ; null si le skill n'y est pas
  read(id) {
    const n = document.querySelector(`.world .rad .node[data-skill="${id}"]`), c = n?.querySelector('.body'), d = n?.querySelector('.diff'); if (!c || !d) return null;
    const sel = n.classList.contains('sel'); n.classList.remove('sel');
    const cs = getComputedStyle(c), r = +c.getAttribute('r'), look = { fill: cs.fill, fa: cs.fillOpacity, color: cs.stroke, alpha: cs.strokeOpacity, bw: parseFloat(cs.strokeWidth) / r, dot: d.getAttribute('fill'), edge: getComputedStyle(d).stroke, dr: d.getAttribute('r') / r };
    n.classList.toggle('sel', sel); const b = c.getBoundingClientRect(); look.r = b.width / 2 || 60; look.x = b.left + look.r; look.y = b.top + look.r; look.node = n; return look;
  },
  start(id) {
    this.clear(); const k = this.look = this.read(id); if (!k) return false;
    const el = this.el = document.createElement('div'); el.className = 'contour'; el.innerHTML = '<b></b><i></i>';
    el.firstChild.style.borderColor = k.color; el.firstChild.style.opacity = k.alpha; el.lastChild.style.background = k.dot; el.lastChild.style.borderColor = k.edge;
    $('#scrim').after(el); return true;
  },
  // loin du rond, le trait et la pastille grossissent moins vite que le cercle
  box(x, y, r) {
    const k = this.look, g = Math.sqrt(Math.max(1, r / k.r)), w = k.bw * k.r * g, R = r + w / 2, d = k.dr * k.r * g + 1, o = r * .72, px = v => v.toFixed(2) + 'px';
    return [{ left: px(x - R), top: px(y - R), width: px(R * 2), height: px(R * 2), borderWidth: px(w) }, { left: px(x + o - d), top: px(y + o - d), width: px(d * 2), height: px(d * 2) }];
  },
  set(x, y, r) { if (!this.el) return; const [b, i] = this.box(x, y, r); Object.assign(this.el.firstChild.style, b); Object.assign(this.el.lastChild.style, i); },
  run(a, z, duration, easing) {
    const el = this.el; if (!el) return Promise.resolve(); const A = this.box(...a), Z = this.box(...z); this.set(...z);
    return Promise.all([...el.children].map((c, i) => c.animate([A[i], Z[i]], { duration, easing }).finished)).catch(() => {}).then(() => { if (this.el === el) this.clear(); });
  },
  clear() { this.el?.remove(); this.el = null; document.querySelectorAll('.node.landing').forEach(n => n.classList.remove('landing')); },
};
const sheen = p => `linear-gradient(143deg, rgb(255 255 255 / ${.26 * p}) 5%, transparent 50%, rgb(4 16 30 / ${.34 * p}) 95%)`;   // même dégradé que les ronds de la carte
const VEIL = 'rgb(8 15 28 / .8)', tone = k => k ? `color-mix(in srgb, ${k.fill} ${k.fa * 100}%, transparent)` : 'transparent';   // fond de la scène ; fond du rond
const ring = (h, r) => `circle(${r}px at ${h.x}px ${h.y}px)`;
// Fiche tirée vers le bas : le cercle se resserre autour de la 3D au rythme du doigt, puis les deux rétrécissent ensemble jusqu'à la place
// et la taille exactes du rond sur la carte. Au relâchement, il ne reste qu'à finir la même course.
const pull = {
  h: null,
  // Le voile s'éclaircit au rythme du doigt : du fond sombre de la scène à la couleur du rond sur la carte.
  veil(p) { const k = rim.look; $('#scrim').style.backgroundColor = p ? `color-mix(in srgb, ${tone(k)} ${(p * 100).toFixed(1)}%, ${VEIL})` : ''; if (rim.el) rim.el.firstChild.style.backgroundImage = sheen(p); },
  start() {
    $('#scrim').getAnimations().forEach(a => a instanceof CSSTransition || a.cancel()); this.h = document.body.classList.contains('has-stage') ? halo() : null; sheet.classList.add('pull');
    const h = this.h, box = $('#v3dbox'), n = h && rim.start(selected) && nodeBox(selected), k = rim.look; this.end = null;
    if (h) Object.assign(this, { x: h.x, y: h.y, r: h.full });
    if (n && box && k.r < h.tight) { const b = box.getBoundingClientRect(), s0 = $('#scrim').getBoundingClientRect(); this.end = { x: k.x - s0.left, y: k.y - s0.top, r: k.r, s: n.width * .92 / h.m }; box.style.transformOrigin = `${h.x + s0.left - b.left}px ${h.y + s0.top - b.top}px`; }
  },
  to(dy) {
    const p = Math.min(1, dy / (sheet.offsetHeight * .5)), box = $('#v3dbox');
    sheet.style.transform = `translateY(${dy}px)`; sheet.style.setProperty('--pull', p);
    const h = this.h, e = this.end; let sc = 1, mx = 0, my = 0;
    if (h) {
      this.veil(p);
      const r = this.r = e ? h.full * (e.r / h.full) ** p : h.full + (h.tight - h.full) * p;   // rétrécit à allure régulière pour l'œil
      if (e && r < h.tight) { const q = (h.tight - r) / (h.tight - e.r); sc = 1 + (e.s - 1) * q; mx = (e.x - h.x) * q; my = (e.y - h.y) * q; }
      this.x = h.x + mx; this.y = h.y + my; $('#scrim').style.clipPath = ring(this, r); rim.set(this.x + h.left, this.y, r);
    }
    if (box) box.style.transform = `translate(${mx}px, ${my - dy}px) scale(${sc})`;
  },
  back() {
    const s = $('#scrim'), from = s.style.clipPath, bg = getComputedStyle(s).backgroundColor; sheet.classList.remove('pull'); this.clear();
    if (from && this.h) s.animate([{ clipPath: from, backgroundColor: bg }, { clipPath: ring(this.h, this.h.full), backgroundColor: VEIL }], { duration: 300, easing: EASE });
    if (from && this.h) { const h = this.h; rim.run([this.x + h.left, this.y, this.r], [h.x + h.left, h.y, h.full], 300, EASE); } else rim.clear();
  },
  clear() { sheet.style.transform = ''; sheet.style.removeProperty('--pull'); $('#scrim').style.clipPath = $('#scrim').style.backgroundColor = ''; const b = $('#v3dbox'); if (b) b.style.transform = ''; },
};
// Le fond de la scène s'ouvre (ou se referme) en cercle autour du rond.
function iris(box, open) {
  const s = $('#scrim'), r = s.getBoundingClientRect(), at = `at ${box.left + box.width / 2 - r.left}px ${box.top + box.height / 2 - r.top}px`;
  const pulled = !open && s.style.clipPath && pull.h, h = open ? null : pulled ? { x: pull.x, y: pull.y, left: pull.h.left } : halo(), hr = open ? 0 : pulled ? pull.r : h.full, far = Math.hypot(r.width, r.height);   // d'où part le cercle à la fermeture
  const held = !open && rim.el && rim.look, k = (held || rim.start(selected)) && rim.look, nr = k ? k.r : box.width * .58;
  const small = { clipPath: `circle(${nr}px ${at})`, opacity: 1, backgroundColor: tone(k) }, big = { clipPath: open ? `circle(${far}px ${at})` : ring(h, hr), opacity: 1, backgroundColor: open ? VEIL : getComputedStyle(s).backgroundColor };
  s.getAnimations().forEach(a => a instanceof CSSTransition || a.cancel());
  s.animate(open ? [small, big] : [big, small], { duration: open ? 620 : 340, easing: open ? 'cubic-bezier(.4, 0, .3, 1)' : EASE });
  if (!k) return;
  if (!open) rim.el.firstChild.style.backgroundImage = sheen(1);
  const X = box.left + box.width / 2, Y = box.top + box.height / 2;
  if (open) rim.run([X, Y, nr], [X, Y, far], 620, 'cubic-bezier(.4, 0, .3, 1)');
  else { k.node.classList.add('landing'); rim.run([h.x + h.left, h.y, hr], [X, Y, nr], 340, EASE); }   // le vrai rond reparaît à l'arrivée
}
function launch(el, rest, start, ms, back) {
  flyer?.remove(); flyer = el; el.classList.add('flyer');
  Object.assign(el.style, { left: rest.left + 'px', top: rest.top + 'px', width: rest.width + 'px', height: rest.height + 'px' });
  document.body.append(el);
  const k = [{ transform: start }, { transform: 'none' }];
  el.done = el.animate(back ? k.reverse() : k, { duration: ms, easing: EASE, fill: 'forwards' }).finished.catch(() => {});
  return el;
}
// Vol de l'icône (secours, tant que la 3D n'est pas prête) ou de l'image même de la 3D, dont la figure se superpose à celle du rond.
const flyIcon = (id, node, rest, ms, back) => { const el = document.createElement('img'); el.alt = ''; el.src = `./assets/muscle/icons/${id}.webp`; return launch(el, rest, `translate(${node.left - rest.left}px, ${node.top - rest.top}px) scale(${node.width / rest.width})`, ms, back); };
const flyShot = (shot, node, rest, ms, back) => {
  const [x, y, w, h] = shot.box, s = node.width * .92 / Math.max(w * rest.width, h * rest.height);
  return launch(shot.canvas, rest, `translate(${node.left + node.width / 2 - rest.left - (x + w / 2) * rest.width * s}px, ${node.top + node.height / 2 - rest.top - (y + h / 2) * rest.height * s}px) scale(${s})`, ms, back);
};
const dropFlyer = el => { if (!el) return; if (flyer === el) flyer = null; el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.then(() => el.remove()); };
const sheetShift = () => new DOMMatrix(getComputedStyle(sheet).transform).m42;   // décalage de la fiche (ouverture en cours, ou tirée vers le bas)
const pageBox = (r, dy = 0) => ({ left: r.left, top: r.top - dy, width: r.width, height: r.height });
// La figure grandit du rond jusqu'à la scène en bougeant déjà : l'image de l'icône se fond dans le modèle vivant, qui part du début du mouvement.
async function flyIn(id, from, shown) {
  flyer?.remove(); flyer = null;
  const host = $('#v3d'); if (!from || !host || calm()) { if (host && !host.classList.contains('cont')) host.classList.add('soft'); return; }
  host.classList.add('posed'); iris(from, true);
  const quick = await Promise.race([shown, new Promise(r => setTimeout(r, 140, false))]);
  if (!host.isConnected || selected !== id || !sheet.classList.contains('open')) return;
  const shot = quick && v3d.snapshot();
  if (shot) {
    const still = shot.canvas; shot.canvas = document.createElement('div'); shot.canvas.append(still); still.className = 'still'; still.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });
    const el = flyShot(shot, from, pageBox(shot.view.getBoundingClientRect(), sheetShift()), 570);
    v3d.lend(el); v3d.release(); await el.done;
    if (flyer === el) { v3d.home(); flyer = null; }
    if (host.isConnected) { host.style.transition = 'none'; host.classList.remove('posed'); }
    el.remove(); return;
  } else {
    const el = flyIcon(id, from, stageBox(), 570); await Promise.all([el.done, shown]);
    if (selected === id) v3d?.release();
    host.classList.remove('posed'); if (flyer === el) dropFlyer(el);
  }
}
// Le retour du téléphone (ou Échap) ferme la fiche : elle occupe une étape d'historique tant qu'elle est ouverte.
let guard = false;
addEventListener('popstate', () => { if (guard && (closePhoto() || ungate() || showVariants(false) || (isWide() && (setWide(false), true)))) { history.pushState(history.state, ''); return; } if (guard) { guard = false; closeSheet(); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && (closePhoto() || ungate() || showVariants(false))) return; if (e.key === 'Escape' && isWide()) { setWide(false); return; } if (e.key === 'Escape' && sheet.classList.contains('open')) closeSheet(); });
function closeSheet(plain = false) {
  closePhoto(); ungate(); dropWide(); redraw?.(); hush(); v3d?.home();
  if (guard) { guard = false; if (!plain) history.back(); }
  const host = $('#v3d'), to = !plain && selected && host && sheet.classList.contains('open') && !calm() && nodeBox(selected);
  flyer?.remove(); flyer = null; if (!to) rim.clear();
  if (to) {
    // on part de l'endroit et de la pose où le modèle se trouve vraiment, même si la fiche a été tirée vers le bas
    const shot = !host.classList.contains('loading') && v3d?.snapshot();
    let el;
    if (shot) el = flyShot(shot, to, pageBox(shot.view.getBoundingClientRect()), 340, true);
    else el = flyIcon(selected, to, stageBox(), 340, true);
    iris(to, false); el.done.then(() => flyer === el && dropFlyer(el));
  }
  hideSheet();
}
function hideSheet() { v3d?.stop(); sheet.classList.remove('open', 'pull'); pull.clear(); document.body.classList.remove('has-stage'); selected = null; applyHighlight(); }
function refresh(id) {
  // Redessine l'écran courant en gardant la fiche ouverte.
  if (world) {
    world.update();
    pill(route.name === 'region' ? route.rid : null);
    if (selected) applyHighlight();
  }
  else if (route.name === 'region') { const keep = selected; renderRegion(); selected = keep; openSheet(id); }
  else if (route.name === 'goals') renderGoals();
}
function goSkill(id) {
  const rid = regionOf[id];
  if (world && route.name === 'region' && rid === route.rid) { openSheet(id); return; }
  if (route.name === 'region' && map?.has(id)) { openSheet(id); map.centerOn(id, 1.05, 0.26); return; }
  go('#/r/' + rid + '/' + id);
}

// ---------- Objectifs ----------
// Les modèles 3D animés de la page Objectifs ; l'image fixe reste affichée tant qu'ils ne sont pas prêts.
async function playMinis() {
  const list = [...view.querySelectorAll('[data-mini]')]; if (!list.length || calm()) return;
  try { v3d ||= await import('./viewer3d.js'); await v3d.minis(list.filter(c => V3D_IDS.has(c.dataset.mini)).map(c => ({ id: c.dataset.mini, canvas: c }))); } catch (e) { /* les images fixes suffisent */ }
}
function renderGoals() {
  title.innerHTML = '<span>Objectifs</span>'; headRight.innerHTML = `<span class="cnt"><b>${store.goals.length}</b> / ${MAX_GOALS}</span>`;
  if (!store.goals.length) {
    // trois figures connues, une par grande famille, pour démarrer sans chercher
    const ideas = ['muscle-up', 'front-lever', 'handstand', 'pistol-squat', 'planche'].filter(i => byId[i] && level(i) < MASTER_LEVEL).slice(0, 3);
    view.innerHTML = `<div class="page"><div class="empty"><h2>Quelle figure veux-tu réussir ?</h2><p>Choisis-en une : l'app calcule toutes les étapes à franchir, dans l'ordre.</p></div>
      ${ideas.map(i => `<button class="idea" data-idea="${i}">${pictogram(i, 92)}<span><b>${esc(byId[i].name)}</b><small>${regionName(i)} · ${goalSteps(i).length} étapes</small></span><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`).join('')}
      <button class="btn quiet" id="to-hub">Chercher sur la carte</button></div>`;
    view.querySelectorAll('[data-idea]').forEach(b => b.onclick = () => { toggleGoal(b.dataset.idea); renderGoals(); });
    $('#to-hub').onclick = () => go('#/'); return;
  }
  const ico = d => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  view.innerHTML = `<div class="page">${store.goals.map(g => {
    const s = byId[g], steps = goalSteps(g), total = closure(g, 'pre').size + 1, done = total - steps.length, l = level(g), won = l >= MASTER_LEVEL;
    const next = steps.find(i => i !== g && S.isUnlocked(i));   // ce qui se travaille aujourd'hui pour y arriver
    return `<section class="goal" style="--c:${REGION[regionOf[g]].color}" data-goal="${g}">
      <button class="g3" data-open="${g}" aria-label="Ouvrir ${esc(s.name)}">${pictogram(g, 138)}<canvas data-mini="${g}"></canvas></button>
      <div class="gb">
        <h2 data-open="${g}">${solid(s.name)}</h2><p data-open="${g}">${target(s, Math.min(l, 2))}</p>
        <span class="gst${won ? ' won' : ''}">${won ? 'Atteint' : `${done ? 'En cours' : 'À commencer'}<b aria-label="${done} étapes franchies sur ${total}">${done}/${total}</b>`}</span>
      </div>
      <button class="gk" data-menu="${g}" aria-label="Plus d'options" aria-expanded="false"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2.100"/><circle cx="12" cy="12" r="2.100"/><circle cx="12" cy="19" r="2.100"/></svg></button>
      <button class="gm" data-map="${g}" aria-label="Voir sur la carte">${ico('M12 21s-6.500-5.600-6.500-11a6.500 6.500 0 0 1 13 0c0 5.400-6.500 11-6.500 11zM12 12.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z')}</button>
      <div class="gmenu" hidden>${next ? `<button data-open="${next}">${pictogram(next, 40)}<span><small>Prochaine étape</small>${esc(byId[next].name)}</span></button>` : ''}<button data-rm="${g}"><i>${ico('M6.500 6.500l11 11M17.500 6.500l-11 11')}</i><span>Retirer l'objectif</span></button></div>
    </section>`;
  }).join('')}${store.goals.length < MAX_GOALS ? `<button class="gadd" id="gadd">${ico('M12 5v14M5 12h14')}Ajouter un objectif</button>` : ''}</div>`;
  playMinis();
  const shut = () => view.querySelectorAll('.gmenu:not([hidden])').forEach(m => { m.hidden = true; m.closest('.goal').classList.remove('up'); m.closest('.goal').querySelector('.gk').setAttribute('aria-expanded', 'false'); });
  view.querySelector('.page').onclick = e => { if (!e.target.closest('.gk')) shut(); };
  view.querySelectorAll('[data-menu]').forEach(b => b.onclick = () => {
    const c = b.closest('.goal'), m = c.querySelector('.gmenu'), open = m.hidden; shut(); if (!open) return;
    haptic('tick'); m.hidden = false; c.classList.add('up'); b.setAttribute('aria-expanded', 'true');
    const low = m.getBoundingClientRect().bottom - document.querySelector('nav').getBoundingClientRect().top + 10; if (low > 0) view.scrollBy({ top: low, behavior: 'smooth' });
  });
  if ($('#gadd')) $('#gadd').onclick = () => openSearch(id => {
    if (store.goals.includes(id)) return toast('Déjà dans tes objectifs');
    if (level(id) >= MASTER_LEVEL) return toast('Objectif déjà atteint');
    toggleGoal(id); haptic('goal'); renderGoals(); view.querySelector(`[data-goal="${id}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  view.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
    // la carte glisse, puis la liste se referme sur l'espace libéré
    const c = b.closest('.goal'); c.style.height = c.offsetHeight + 'px'; void c.offsetHeight; c.classList.add('gone');
    c.style.height = c.style.minHeight = c.style.paddingBlock = '0px'; c.style.marginBottom = '-14px';
    setTimeout(() => { toggleGoal(b.dataset.rm); renderGoals(); }, 290);
  });
  view.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openSheet(b.dataset.open));
  view.querySelectorAll('[data-map]').forEach(b => b.onclick = () => { focusGoal = b.dataset.map; go('#/r/' + regionOf[b.dataset.map] + '/' + b.dataset.map); });
}
// Ce qu'il faut faire pour le palier i, en toutes lettres.
const target = (s, i) => { const n = s.levels[i], sec = s.unit === 'seconds', u = sec ? 'seconde' : 'répétition'; return `${sec ? 'Tenir' : 'Réaliser'} ${n} ${u}${n > 1 ? 's' : ''}${s.per_side ? ' par côté' : ''}`; };

// ---------- Réglages ----------
function renderSettings() {
  title.innerHTML = '<span>Réglages</span>'; headRight.innerHTML = '';
  const t = S.totalStats();
  const ic = d => `<i class="ri"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg></i>`;
  const row = (icon, name, end, tag = 'div', attr = '') => `<${tag} class="row" ${attr}>${ic(icon)}<span>${name}</span>${end}</${tag}>`;
  const sw = (id, on) => `<input type="checkbox" role="switch" class="tg" id="${id}" ${on ? 'checked' : ''}>`;
  const next = '<svg class="chev" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  const small = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.500l5 5L19.500 7"/></svg>';
  view.innerHTML = `<div class="page set">
    <h2>Affichage</h2><section class="rows">
      ${row('M4 6h10M9 3.500V6M6 6c1 4 4 7 7 8M12 6c-1 4-4 7-8 8.500M13 20.500l4-10 4 10M14.500 17h5', 'Noms', `<div class="sg" id="lang" role="radiogroup" aria-label="Langue des noms">${[['en', 'Push-up', 'anglais'], ['fr', 'Pompe', 'français']].map(([l, n, w]) => `<button role="radio" data-l="${l}" aria-label="Noms en ${w}" aria-checked="${namesLang() === l}">${n}</button>`).join('')}</div>`)}
      ${row('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.300l2.800 2.800L16 9.500', 'Skills maîtrisés', `<div class="sg" id="donem" role="radiogroup" aria-label="Aspect des skills maîtrisés">${[['figure', 'Figure', pictogram('push-up', 26)], ['check', 'Coche', small]].map(([k, n, d]) => `<button role="radio" data-k="${k}" aria-label="${n}" aria-checked="${doneMode() === k}"><i class="dm">${d}</i></button>`).join('')}</div>`)}
      ${row('M4 20h5v-5h5v-5h5V5M15.500 5H19v3.500', 'Prochain palier à l\'accueil', sw('next-on', !nextOff()), 'label')}
      ${row('M8.500 4h7a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 9v6M20 9v6', 'Vibrations', sw('haptics', hapticsOn()), 'label')}
    </section>
    <h2>Progression<small><b>${t.done}</b> / ${t.total}</small></h2><section class="rows">
      ${row('M3 12.500l4 4 7.500-8M11.500 15l1.500 1.500 8-8.500', 'Valider aussi les prérequis', sw('auto', store.auto), 'label')}
      ${row('M12 15V4M8 7.500L12 3.500l4 4M5 14v5.500h14V14', 'Exporter', next, 'button', 'id="export"')}
      ${row('M12 4v11M8 11.500l4 4 4-4M5 14v5.500h14V14', 'Importer', `${next}<input type="file" id="import" accept="application/json" hidden>`, 'label')}
      <button class="row btn hold" id="reset">${ic('M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13')}<span>Tout effacer</span><small>Maintenir</small></button>
    </section>
    <h2>Plus</h2><section class="rows">
      <details><summary class="row">${ic('M12 3.500v17M3.500 12h17M9.500 6L12 3.500 14.500 6M9.500 18l2.500 2.500 2.500-2.500M6 9.500L3.500 12 6 14.500M18 9.500l2.500 2.500-2.500 2.500')}<span>Avancé</span>${next}</summary>
        <button class="row" id="edit-on"><span>Déplacer les skills sur la carte</span>${next}</button><label class="row"><span>Points de la grille</span>${sw('grid-on', localStorage.getItem('caliskills.grid') === '1')}</label><label class="row"><span>Taux de zoom affiché</span>${sw('dbg-zoom', localStorage.getItem('caliskills.dbg') === '1')}</label>${linkable() ? `<label class="row"><span>Photos sans copie<small class="rs">Passe par Fichiers, photos et vidéos</small></span>${sw('plink', linkOn())}</label><a class="row" href="./js/test-lien.html"><span>Tester le lien vers mes photos</span>${next}</a>` : ''}</details>
      <details><summary class="row">${ic('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5.500M12 7.600v.1')}<span>Crédits</span>${next}</summary>
        <p>Modèle anatomique 3D human-muscle-rig © 2026 Robin Neubauer, licence <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Adapté de BodyParts3D, © The Database Center for Life Science, licence CC BY 4.0. Rendu avec three.js (MIT).</p></details>
    </section>
    <p class="foot">Tout reste sur cet appareil, sans compte.</p>
  </div>`;
  $('#lang').onclick = e => { const l = e.target.closest('[data-l]')?.dataset.l; if (!l || l === namesLang()) return; setNamesLang(l); S.applyNames(); renderSettings(); };
  $('#donem').onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; localStorage.setItem(LS_DONE, k); paintDone(); haptic('tick'); $('#donem').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b.dataset.k === k)); };
  $('#haptics').onchange = e => setHaptics(e.target.checked);
  $('#auto').onchange = e => S.setAuto(e.target.checked);
  $('#next-on').onchange = e => { localStorage.setItem(LS_NEXT, e.target.checked ? '1' : '0'); paintNext(); };
  $('#dbg-zoom').onchange = e => { localStorage.setItem('caliskills.dbg', e.target.checked ? '1' : '0'); world?.setDebug(e.target.checked); };
  $('#grid-on').onchange = e => { localStorage.setItem('caliskills.grid', e.target.checked ? '1' : '0'); world?.setGrid(e.target.checked); };
  if ($('#plink')) $('#plink').onchange = e => localStorage.setItem(LINK_ON, e.target.checked ? '1' : '0');
  $('#edit-on').onclick = () => { localStorage.setItem('caliskills.edit', '1'); location.hash = '#/'; world?.setEdit(true); };
  $('#export').onclick = () => {
    const blob = new Blob([JSON.stringify({ levels: store.levels, goals: store.goals }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'caliskills-progression.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  $('#import').onchange = async e => {
    try { S.importData(JSON.parse(await e.target.files[0].text())); toast('Progression importée'); renderSettings(); }
    catch (err) { toast('Fichier invalide'); }
  };
  holdToRun($('#reset'), () => { S.resetAll(); clearPhotos(); toast('Progression effacée'); renderSettings(); });
}

// Appui long : le bouton se remplit en 1,5 s ; relâcher avant annule.
function holdToRun(btn, run) {
  let t = 0;
  const stop = () => { clearTimeout(t); t = 0; btn.classList.remove('holding'); };
  const start = () => { if (t) return; btn.classList.add('holding'); t = setTimeout(() => { stop(); run(); }, 1500); };
  btn.addEventListener('pointerdown', start); ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(n => btn.addEventListener(n, stop));
  btn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); start(); } }); btn.addEventListener('keyup', stop);
  btn.addEventListener('contextmenu', e => e.preventDefault());
}

// ---------- Recherche ----------
// `pick` : choisir une figure pour en faire quelque chose, au lieu de l'ouvrir sur la carte.
function openSearch(pick) {
  const dlg = $('#search'); dlg.hidden = false;
  const input = $('#q'), out = $('#results');
  const show = () => {
    const q = input.value.trim().toLowerCase();
    const list = (searchSkills(S.skills, q) || S.skills.filter(s => s.landmark)).slice(0, 60);
    out.innerHTML = list.map(s => `<li><button data-id="${s.id}" style="--c:${REGION[regionOf[s.id]].color}">${pictogram(s.id, 52)}<span>${esc(s.name)}</span><small>${regionName(s.id)} · ${TIER_NAMES[s.tier]}</small></button></li>`).join('') || '<li class="none">Aucune compétence trouvée</li>';
  };
  input.value = ''; show(); input.focus(); input.oninput = show;
  out.onclick = e => { const b = e.target.closest('button'); if (!b) return; dlg.hidden = true; if (typeof pick === 'function') return pick(b.dataset.id); go('#/r/' + regionOf[b.dataset.id] + '/' + b.dataset.id); };
  $('#search-close').onclick = () => { dlg.hidden = true; };
}

function toast(msg, act) {   // act : { name, run }, un bouton à droite du message
  const t = $('#toast'), end = () => { t.classList.remove('show'); t.querySelector('button')?.remove(); }; t.textContent = msg; t.classList.toggle('act', !!act);
  if (act) { const b = document.createElement('button'); b.textContent = act.name; b.onclick = () => { clearTimeout(toast.t); end(); act.run(); }; t.append(b); }
  t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(end, act ? 5000 : 2200);
}

// ---------- Démarrage ----------
S.loadData().then(async () => { try { const [r, f] = await Promise.all([fetch('./data/layout.json'), fetch('./data/islands.json').catch(() => null)]); if (f?.ok) loadShippedIslands(await f.json().catch(() => null)); if (r.ok) loadShippedLayout(await r.json()); } catch (e) { /* pas de disposition livrée */ } render(); document.body.classList.add('ready'); G3.start(); }).catch(() => {
  view.innerHTML = '<div class="page"><div class="empty"><h2>Chargement impossible</h2><p>Les données n\'ont pas pu être lues. Vérifiez la connexion puis rechargez.</p></div></div>';
});
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  // une nouvelle version prend la main : on recharge une fois pour repartir d'un jeu de fichiers cohérent
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
