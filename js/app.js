// Routeur, fiche de compétence, objectifs, réglages.
import { MUSCLES_OF, MUSCLE_LABEL, MOVE3D } from './muscles.js';
import * as S from './state.js';
import { REGION, FOND, TIER_NAMES, byId, kids, regionOf, store, level, status, setLevel, toggleGoal, goalSteps, closure, MASTER_LEVEL, UNLOCK_LEVEL, MAX_GOALS } from './state.js';
import { mountRegion } from './region.js';
import { createWorld } from './world.js';
import { exportLayout, importLayout, clearLayout, movedCount, loadShippedLayout } from './radial.js';
import { radialHas, curatedIds } from './radial.js';
import { esc, icon } from './ui.js';
import * as G from './guides.js';
import { describe } from './descriptions.js';
import { gearIcon } from './gear.js';
import { pictogram, hasPictogram } from './figures.js';

const $ = s => document.querySelector(s);
const view = $('#view'), sheet = $('#sheet'), title = $('#title'), headRight = $('#head-right');
let map = null, world = null, selected = null, route = { name: 'hub' }, focusGoal = null;
const isWorldRoute = r => r.name === 'hub' || (r.name === 'region' && radialHas(r.rid));

const meta = rid => rid === 'fond' ? FOND : REGION[rid];
const unitLabel = s => s.unit === 'seconds' ? 's' : 'reps';
const regionName = id => REGION[regionOf[id]].name;

// ---------- Routage par hash ----------
function parse() {
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if (h[0] === 'r' && (REGION[h[1]] || h[1] === 'fond')) return { name: 'region', rid: h[1], focus: h[2] };
  if (h[0] === 'goals') return { name: 'goals' };
  if (h[0] === 'settings') return { name: 'settings' };
  return { name: 'hub' };
}
const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
addEventListener('hashchange', () => { closeSheet(); render(); });
S.onChange(() => { if (route.name !== 'region') return; });

function setNav() {
  document.querySelectorAll('nav a').forEach(a => {
    const on = a.dataset.nav === (route.name === 'region' ? 'hub' : route.name);
    a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
}

function render() {
  const prev = route, hadWorld = !!world;
  route = parse(); selected = null;
  map?.destroy(); map = null;
  setNav();
  document.body.dataset.route = route.name;
  if (isWorldRoute(route)) { renderWorldRoute(hadWorld); }
  else {
    world?.destroy(); world = null;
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
      <div class="count-pill" id="count-pill"><b id="pill-n"></b><span>skills</span></div>
      <div class="edit-bar" id="edit-bar" hidden><b id="edit-n"></b><button class="btn" id="ed-export">Exporter</button><label class="btn ghost file">Importer<input type="file" id="ed-import" accept="application/json" hidden></label><button class="btn ghost" id="ed-undo">Annuler tout</button><button class="btn ghost" id="ed-done">Terminer</button></div>`;
    world = createWorld($('#world-host'), {
      onRegion: rid => go('#/r/' + rid),
      onSkill: id => openSheet(id),
      onSelect: id => (id ? openSheet(id) : closeSheet()),
      onMode: rid => syncMode(rid),
      onEdit: () => editChrome(),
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
  worldChrome(inRegion ? route.rid : null);
  if (inRegion) world.goRegion(route.rid, hadWorld); else world.goHub(hadWorld);
  if (inRegion && route.focus && byId[route.focus]) openSheet(route.focus);
}

const editOn = () => localStorage.getItem('caliskills.edit') === '1';
function editChrome() {
  const bar = $('#edit-bar'); if (!bar) return;
  bar.hidden = !editOn(); const n = movedCount(); $('#edit-n').textContent = `Édition · ${n} déplacée${n > 1 ? 's' : ''}`;
}
// En-tête et pastilles selon la région au centre de l'écran (ou l'accueil).
function worldChrome(rid) {
  const inRegion = !!rid;
  title.textContent = 'Caliskills';
  headRight.innerHTML = `<button class="icon-btn" id="search-btn" aria-label="Rechercher une compétence">${searchIcon}</button>`;
  $('#search-btn').onclick = openSearch;
  document.body.dataset.mode = inRegion ? 'region' : 'hub';
  pill(rid);
}
// Pastille en bas à gauche : compteur de la catégorie zoomée, dans sa couleur.
// Sans région : total des compétences maîtrisées, en or.
function pill(rid) {
  // seules les compétences affichées sur la carte comptent (les autres arrivent par lots)
  const shown = rid && radialHas(rid) ? curatedIds(rid) : null;
  const st = shown ? { done: shown.filter(i => S.level(i) >= S.MASTER_LEVEL).length, total: shown.length } : rid ? S.regionStats(rid) : S.totalStats();
  $('#pill-n').textContent = `${st.done} / ${st.total}`;
  $('#count-pill').style.setProperty('--c', rid ? meta(rid).color : 'var(--gold)');
}
// Le geste a changé la région courante : on met à jour l'écran et l'adresse sans relancer l'animation.
function syncMode(rid) {
  route = rid ? { name: 'region', rid } : { name: 'hub' };
  history.replaceState(null, '', rid ? '#/r/' + rid : '#/');
  if (!rid) closeSheet();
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
const accOpen = new Set(['lv']);
// Plus facile / plus dur : les prérequis à gauche, ce que la compétence débloque à droite.
const thumb = id => hasPictogram(id) ? `<span class="th">${pictogram(id, 30)}</span>` : '';
// Symboles vert (plus simple) et rouge (plus difficile) de part et d'autre du modèle 3D : un toucher ou un glissement mène à un mouvement au hasard.
const stepBtn = (cls, label, n, d) => n ? `<button class="step-btn ${cls}" data-step="${cls}" aria-label="${label}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg></button>` : '';
const stepBtns = id => stepBtn('easy', 'Un peu plus simple', byId[id].prerequisites.length, 'M15 5l-7 7 7 7') + stepBtn('hard', 'Plus difficile', kids[id].length, 'M9 5l7 7-7 7');
const critOf = s => { const c = G.guideOf(s).count.split(/\s*[.;]\s+|\.$/).map(x => x.trim()).filter(Boolean); return c.length ? c : [G.guideOf(s).count]; };
const trainBody = (s, id) => {
  const [a, b, c] = s.levels, sec = s.unit === 'seconds', u = sec ? 's' : 'reps';
  const tile = (ic, big, small) => `<div class="tl2"><span>${ic}</span><b>${big}</b><small>${small}</small></div>`;
  const g = G.guideOf(s), tips = (g.train || []).filter(Boolean);
  return `<div class="tiles">${tile('<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>', '3-5', sec ? 'tenues' : 'séries')}${tile('<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5"/></svg>', `${a}–${b}`, u + (s.per_side ? ' / côté' : ''))}${tile('<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/></svg>', sec ? '1,5–2 min' : '2 min', 'repos')}${tile('<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>', '2-3', 'séances / sem.')}</div>
  <div class="rir"><i><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/></svg></i>1–2 ${sec ? 'secondes' : 'reps'} en réserve</div>
  <div class="pcard"><i><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z" fill="currentColor"/></svg></i><p><b>Progression :</b> ${sec ? `ajoute quelques secondes par semaine pour viser ${b} s, puis ${c} s.` : `passe au palier suivant à ${b} reps propres, puis vise ${c}.`}</p></div>
  ${tips.map(x => `<div class="pcard"><i><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg></i><p>${esc(x)}</p></div>`).join('')}
  <div class="pcard rest"><i><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V6M3 14h18v4M3 11h8a3 3 0 013 3"/></svg></i><p>Au moins <b>1 jour de repos</b> entre deux séances.</p></div>
  ${s.prerequisites.length ? `<p class="note">Bloqué ? Reviens à <button class="inl" data-go="${s.prerequisites[0]}">${esc(byId[s.prerequisites[0]].name)}</button> et consolide-le.</p>` : ''}`;
};
const DIFFC = ['', '#4fd67f', '#ffd84a', '#ff9b3d', '#ff5a5a', '#b07bff'];
// Bandeau d'étapes : prérequis · mouvement courant · suites. Bordure = couleur de difficulté ; toucher une carte l'ouvre.
const navStrip = id => {
  const card = (x, cur) => `<button class="nv${cur ? ' cur' : ''}" ${cur ? '' : `data-go="${x}"`} style="--dc:${DIFFC[byId[x].tier] || '#888'}">${thumb(x)}<span>${esc(byId[x].name)}</span></button>`;
  return `<div class="nav-strip" id="navstrip">${byId[id].prerequisites.map(x => card(x)).join('')}${card(id, true)}${kids[id].map(x => card(x)).join('')}</div><div class="nav-dots" id="navdots">${Array.from({ length: byId[id].prerequisites.length + 1 + kids[id].length }, () => '<i></i>').join('')}</div>`;
};
const pickStep = (id, dir) => { const list = dir === 'easy' ? byId[id].prerequisites : kids[id]; return list.length ? list[Math.floor(Math.random() * list.length)] : null; };
function ladder(id) {
  // une seule ligne : « plus simple » (prérequis) et « plus difficile » (ce que ça débloque) ; le toucher déplie la liste dessous
  const chev = '<svg class="cv" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const sets = { easy: byId[id].prerequisites, hard: kids[id] };
  const head = (cls, label) => `<button class="lad ${cls}${ladOpen === cls ? ' open' : ''}" data-lad="${cls}" ${sets[cls].length ? '' : 'disabled'}><b>${label}</b><small>${sets[cls].length || '–'}</small>${sets[cls].length ? chev : ''}</button>`;
  const list = cls => `<div class="ll ${cls}"${ladOpen === cls ? '' : ' hidden'}>${sets[cls].map(x => `<button data-go="${x}" style="--c:${REGION[regionOf[x]].color}">${thumb(x)}<span>${esc(byId[x].name)}</span></button>`).join('')}</div>`;
  return `<div class="ladder"><div class="lad-row">${head('easy', 'Un peu plus simple ?')}${head('hard', 'Plus difficile !')}</div>${list('easy')}${list('hard')}</div>`;
}
let ladOpen = null;
// Section dépliable de la fiche (l'état ouvert/fermé est conservé d'une fiche à l'autre).
const acc = (key, label, path, count, body) => `<details class="acc" data-acc="${key}" ${accOpen.has(key) ? 'open' : ''}><summary><span class="ai"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg></span><span class="at"><b>${label}</b>${['tech', 'train', 'gear', 'vid'].includes(key) ? '' : `<small>${esc(String(count))}</small>`}</span><span class="cv"><svg class="chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span></summary><div class="acc-body">${body}</div></details>`;
function openSheet(id) {
  const prevScroll = $('#sheet-in')?.scrollTop || 0, prevId = selected;
  selected = id;
  const s = byId[id], r = REGION[regionOf[id]], ok = S.isUnlocked(id), l = level(id);
  const isGoal = store.goals.includes(id);
  sheet.style.setProperty('--c', r.color);
  const steps = isGoal ? goalSteps(id).length : null;
  sheet.innerHTML = `
    ${V3D_IDS.has(id) ? '<div class="v3dbox" id="v3dbox"><div class="v3d loading" id="v3d" aria-label="Démonstration 3D du mouvement"></div>' + muscleChips(id) + '</div>' : ''}
    <div class="grab" id="grab"></div>
    <div class="sheet-in" id="sheet-in">
    ${navStrip(id)}
    <div class="desc-row">${describe(id) ? `<p class="desc">${esc(describe(id))}</p>` : '<p class="desc"></p>'}<button class="goal-mini${isGoal ? ' on' : ''}" id="goal" aria-label="${isGoal ? 'Retirer des objectifs' : 'Ajouter aux objectifs'}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${isGoal ? '<path d="M5 12.5l4.5 4.5L19 7.5"/>' : '<path d="M12 5v14M5 12h14"/>'}</svg>Objectifs</button></div>
    ${s.per_side ? '<div class="meta"><span class="pill alt">Par côté</span></div>' : ''}
    ${acc('lv', 'Ma maîtrise', 'M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z', `Niveau ${l} / 3`, `<div class="lvs">${[1, 2, 3].map(i => `<button class="lvc ${l >= i ? 'on' : ''}" data-lv="${i}" ${ok ? '' : 'disabled'}><span class="lvd">${ok ? (l >= i ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : i) : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>'}</span><b>Niveau ${i}</b><small>${s.levels[i - 1]} ${unitLabel(s)}${s.per_side ? ' / côté' : ''}</small></button>`).join('')}</div>
    <div class="lknote"><span class="ai">${ok ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 017.5-2"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>'}</span><p>${ok ? `Le niveau ${UNLOCK_LEVEL} débloque les compétences suivantes.` : `Atteignez le niveau ${UNLOCK_LEVEL} de tous les prérequis pour la débloquer.`}</p></div>
    <div class="crit-t">Critères de validation</div><ul class="crit">${critOf(s).map(c => `<li><i><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>${esc(c)}</li>`).join('')}</ul>`)}
    ${acc('tech', 'Technique', 'M4 6h16M4 12h16M4 18h10', 'Étapes et erreurs', `<ol class="tl">${G.guideOf(s).steps.map((x, i) => `<li><span class="n">${i + 1}</span><p>${esc(x)}</p></li>`).join('')}</ol><div class="errbox"><div class="et"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3L2 20h20L12 3z"/><path d="M12 10v5M12 17.5v.5"/></svg> Erreurs fréquentes</div><ul>${G.guideOf(s).mistakes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`)}
    ${acc('train', 'S\'entraîner', 'M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12', 'Séries, repos, rythme', trainBody(s, id))}
    ${acc('gear', 'Matériel', 'M3 9h3v6H3zM18 9h3v6h-3zM6 12h12', 'Ce qu\'il te faut', `<div class="gear2">${G.equipmentOf(s).map(t => `<div class="gi-row">${gearIcon(t)}<span>${esc(t)}</span></div>`).join('')}</div>`)}
    ${acc('vid', 'Vidéos', 'M5 4l14 8-14 8z', 'Bientôt', `<div class="vids2">${G.videosOf(s).map((v, i) => `<button class="vid2" data-vid><span class="vth"><span class="pl"></span>${i ? '<span class="vx">✕</span>' : ''}</span><b>${esc(v.t)}</b><em>${v.d}</em></button>`).join('')}</div>`)}
    <div class="actions">
      ${isGoal && !world ? '<button class="btn ghost" id="isolate">Voir le chemin</button>' : ''}
      <button class="btn ghost" id="close">Fermer</button>
    </div></div>`;
  sheet.classList.add('open');
  { const ns = $('#navstrip'), cu = ns?.querySelector('.cur'); if (cu) ns.scrollLeft = cu.offsetLeft - (ns.clientWidth - cu.offsetWidth) / 2;
    const dots = [...$('#navdots')?.children || []], cards = [...ns?.children || []];
    const upd = () => { const mid = ns.scrollLeft + ns.clientWidth / 2; let bi = 0, bd = 1e9; cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; bi = i; } }); dots.forEach((d, i) => d.classList.toggle('on', i === bi)); };
    if (ns) { ns.addEventListener('scroll', upd, { passive: true }); upd(); } }
  document.body.classList.toggle('has-stage', V3D_IDS.has(id));
  mount3d(id);
  $('#sheet-in').scrollTop = prevId === id ? prevScroll : 0;
  sheet.querySelectorAll('[data-go]').forEach(b => b.onclick = () => goSkill(b.dataset.go));
  sheet.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { const i = +b.dataset.lv; setLevel(id, l === i ? i - 1 : i); refresh(id); });
  sheet.querySelectorAll('[data-step]').forEach(b => b.onclick = e => { e.stopPropagation(); const n = pickStep(id, b.dataset.step); if (n) openSheet(n); });
  sheetId = id;
  $('#goal').onclick = () => { if (!toggleGoal(id)) toast(`Vous avez déjà ${MAX_GOALS} objectifs`); openSheet(id); };
  $('#isolate')?.addEventListener('click', () => { focusGoal = id; selected = null; closeSheet(); if (route.name === 'region') { renderRegion(); } else go('#/r/' + regionOf[id] + '/' + id); });
  $('#close').onclick = closeSheet;
  sheet.querySelectorAll('button.lad').forEach(b => b.onclick = () => {
    ladOpen = ladOpen === b.dataset.lad ? null : b.dataset.lad;
    sheet.querySelectorAll('button.lad').forEach(x => x.classList.toggle('open', x.dataset.lad === ladOpen));
    sheet.querySelectorAll('.ll').forEach(x => { x.hidden = !x.classList.contains(ladOpen); });
  });
  sheet.querySelectorAll('[data-vid]').forEach(b => b.onclick = () => toast('Vidéo bientôt disponible'));
  sheet.querySelectorAll('details.acc').forEach(d => d.addEventListener('toggle', () => { d.open ? accOpen.add(d.dataset.acc) : accOpen.delete(d.dataset.acc); }));
  applyHighlight();
  // En vue radiale, on ramène le nœud dans la partie visible au-dessus de la fiche.
  if (world && world.mode === 'region') requestAnimationFrame(() => {
    const room = view.getBoundingClientRect().height - sheet.getBoundingClientRect().height;
    if (room > 60) world.focusNode(id, room);
  });
}
let sheetId = null;
// Swipe horizontal n'importe où sur la fiche : droite → plus simple, gauche → plus dur.
(() => {
  let sx = 0, sy = 0, on = false;
  sheet.addEventListener('touchstart', e => { on = e.touches.length === 1 && !e.target.closest('#v3dbox, #navstrip'); if (on) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, { passive: true });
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
  return `<div class="muscles">${m[0].length ? '<b>Principaux</b>' : ''}${m[0].map(k => chip(k, 'p')).join('')}${m[1].length ? '<b>Secondaires</b>' : ''}${m[1].map(k => chip(k, 's')).join('')}</div>`;
}
// Glisser la fiche vers le bas (depuis la poignée, ou depuis le haut du texte) pour revenir au graphe.
(() => {
  let y0 = null, dy = 0;
  const inner = () => $('#sheet-in');
  sheet.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    const onGrab = e.target.closest('#grab'), top = (inner()?.scrollTop || 0) <= 0;
    y0 = onGrab || top ? e.touches[0].clientY : null; dy = 0;
  }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (dy > 6 && ((inner()?.scrollTop || 0) <= 0)) { e.preventDefault(); sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy}px)`; }
    else if (dy < 0) { y0 = null; sheet.style.transform = ''; }
  }, { passive: false });
  const end = () => {
    if (y0 == null) return; y0 = null; sheet.style.transition = '';
    if (dy > 90) closeSheet(); else sheet.style.transform = '';
    dy = 0;
  };
  sheet.addEventListener('touchend', end); sheet.addEventListener('touchcancel', end);
})();
let v3d = null;
async function mount3d(id) {
  const host = $('#v3d'); if (!host) { v3d?.stop(); return; }
  host.addEventListener('muscledetail', e => { $('#v3dbox')?.classList.toggle('detail', !!e.detail); });
  host.addEventListener('musclefocus', e => { document.querySelectorAll('.mus').forEach(b => b.classList.toggle('on', b.dataset.m === e.detail)); });
  document.querySelectorAll('.mus').forEach(b => { b.onclick = ev => { ev.stopPropagation(); v3d?.focusMuscle(b.dataset.m); }; });
  try { v3d ||= await import('./viewer3d.js'); await v3d.show(host, id); } catch (e) { host.hidden = true; }
}
function closeSheet() { v3d?.stop(); sheet.classList.remove('open'); sheet.style.transform = ''; document.body.classList.remove('has-stage'); selected = null; applyHighlight(); }
function refresh(id) {
  // Redessine l'écran courant en gardant la fiche ouverte.
  if (world) {
    world.update();
    pill(route.name === 'region' ? route.rid : null);
    openSheet(id);
  }
  else if (route.name === 'region') { const keep = selected; renderRegion(); selected = keep; openSheet(id); }
  else if (route.name === 'goals') { renderGoals(); openSheet(id); }
}
function goSkill(id) {
  const rid = regionOf[id];
  if (world && route.name === 'region' && rid === route.rid) { openSheet(id); return; }
  if (route.name === 'region' && map?.has(id)) { openSheet(id); map.centerOn(id, 1.05, 0.26); return; }
  go('#/r/' + rid + '/' + id);
}

// ---------- Objectifs ----------
function renderGoals() {
  title.textContent = 'Objectifs'; headRight.innerHTML = `<span class="count">${store.goals.length} / ${MAX_GOALS}</span>`;
  if (!store.goals.length) {
    view.innerHTML = `<div class="page"><div class="empty"><h2>Aucun objectif</h2><p>Ouvrez une compétence et touchez « Ajouter aux objectifs » : l'app calcule alors toutes les étapes à franchir, dans l'ordre.</p><button class="btn" id="to-hub">Explorer la carte</button></div></div>`;
    $('#to-hub').onclick = () => go('#/'); return;
  }
  view.innerHTML = `<div class="page">${store.goals.map(g => {
    const s = byId[g], r = REGION[regionOf[g]], steps = goalSteps(g);
    const total = closure(g, 'pre').size + 1, left = steps.length;
    const next = steps.filter(i => S.isUnlocked(i));
    return `<section class="goal" style="--c:${r.color}">
      <header><div><h2>${esc(s.name)}</h2><span class="sub2">${r.name} · ${TIER_NAMES[s.tier]}</span></div><button class="icon-btn" data-rm="${g}" aria-label="Retirer l'objectif">✕</button></header>
      <div class="bar"><i style="width:${Math.round(100 * (total - left) / total)}%"></i></div>
      <p class="sub2">${left ? `${left} étape${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''} sur ${total}` : 'Objectif atteint'}</p>
      ${next.length ? `<div class="sub">À travailler maintenant</div><div class="links">${next.slice(0, 6).map(i => `<button data-open="${i}" style="--c:${REGION[regionOf[i]].color}">${esc(byId[i].name)}</button>`).join('')}</div>` : ''}
      <details><summary>Toutes les étapes</summary><ol class="steps">${steps.map(i => `<li class="${S.isUnlocked(i) ? 'ready' : ''}"><button data-open="${i}" style="--c:${REGION[regionOf[i]].color}">${esc(byId[i].name)}</button><small>${regionName(i)} · ${S.isUnlocked(i) ? 'prête' : 'verrouillée'}</small></li>`).join('')}</ol></details>
      <button class="btn ghost" data-map="${g}">Voir sur la carte</button>
    </section>`;
  }).join('')}</div>`;
  view.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { toggleGoal(b.dataset.rm); renderGoals(); });
  view.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openSheet(b.dataset.open));
  view.querySelectorAll('[data-map]').forEach(b => b.onclick = () => { focusGoal = b.dataset.map; go('#/r/' + regionOf[b.dataset.map] + '/' + b.dataset.map); });
}

// ---------- Réglages ----------
function renderSettings() {
  title.textContent = 'Réglages'; headRight.innerHTML = '';
  const t = S.totalStats();
  view.innerHTML = `<div class="page">
    <section class="card"><h2>Ma progression</h2>
      <p>${t.done} compétences maîtrisées sur ${t.total}. Les données restent sur cet appareil, sans compte.</p>
      <label class="switch"><input type="checkbox" id="auto" ${store.auto ? 'checked' : ''}><span>Valider automatiquement les prérequis quand j'atteins le niveau ${UNLOCK_LEVEL}</span></label>
    </section>
    <section class="card"><h2>Disposition de la carte</h2>
      <p>Glisse les compétences où tu veux ; les contours des sous-sections suivent. Exporte ensuite la disposition pour la fixer dans l'appli.</p>
      <button class="btn" id="edit-on">Éditer la carte</button>
    </section>
    <section class="card"><h2>Debug</h2>
      <label class="switch"><input type="checkbox" id="dbg-zoom" ${localStorage.getItem('caliskills.dbg') === '1' ? 'checked' : ''}><span>Afficher le taux de zoom sur la carte</span></label>
    </section>
    <section class="card"><h2>Sauvegarde</h2>
      <div class="actions"><button class="btn" id="export">Exporter</button><label class="btn ghost file">Importer<input type="file" id="import" accept="application/json" hidden></label></div>
    </section>
    <section class="card"><h2>Crédits</h2><p>Modèle anatomique 3D : human-muscle-rig © 2026 Robin Neubauer, licence <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Adapté de BodyParts3D, © The Database Center for Life Science, licence CC BY 4.0. Rendu avec three.js (MIT).</p></section>
    <section class="card danger"><h2>Réinitialiser</h2><p>Efface tous les niveaux et objectifs de cet appareil.</p><button class="btn ghost" id="reset">Tout effacer</button></section>
  </div>`;
  $('#auto').onchange = e => S.setAuto(e.target.checked);
  $('#dbg-zoom').onchange = e => { localStorage.setItem('caliskills.dbg', e.target.checked ? '1' : '0'); world?.setDebug(e.target.checked); };
  $('#edit-on').onclick = () => { localStorage.setItem('caliskills.edit', '1'); location.hash = '#/'; world?.setEdit(true); };
  $('#export').onclick = () => {
    const blob = new Blob([JSON.stringify({ levels: store.levels, goals: store.goals }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'caliskills-progression.json'; a.click(); URL.revokeObjectURL(a.href);
  };
  $('#import').onchange = async e => {
    try { S.importData(JSON.parse(await e.target.files[0].text())); toast('Progression importée'); renderSettings(); }
    catch (err) { toast('Fichier invalide'); }
  };
  $('#reset').onclick = () => { if (confirm('Effacer toute la progression ?')) { S.resetAll(); renderSettings(); } };
}

// ---------- Recherche ----------
function openSearch() {
  const dlg = $('#search'); dlg.hidden = false;
  const input = $('#q'), out = $('#results');
  const show = () => {
    const q = input.value.trim().toLowerCase();
    const list = (q ? S.skills.filter(s => s.name.toLowerCase().includes(q)) : S.skills.filter(s => s.landmark)).slice(0, 40);
    out.innerHTML = list.map(s => `<li><button data-id="${s.id}" style="--c:${REGION[regionOf[s.id]].color}"><span class="dot" style="background:${REGION[regionOf[s.id]].color}"></span>${esc(s.name)}<small>${regionName(s.id)} · ${TIER_NAMES[s.tier]}</small></button></li>`).join('') || '<li class="none">Aucune compétence trouvée</li>';
  };
  input.value = ''; show(); input.focus(); input.oninput = show;
  out.onclick = e => { const b = e.target.closest('button'); if (!b) return; dlg.hidden = true; go('#/r/' + regionOf[b.dataset.id] + '/' + b.dataset.id); };
  $('#search-close').onclick = () => { dlg.hidden = true; };
}

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
}

// ---------- Démarrage ----------
S.loadData().then(async () => { try { const r = await fetch('./data/layout.json'); if (r.ok) loadShippedLayout(await r.json()); } catch (e) { /* pas de disposition livrée */ } render(); document.body.classList.add('ready'); }).catch(() => {
  view.innerHTML = '<div class="page"><div class="empty"><h2>Chargement impossible</h2><p>Les données n\'ont pas pu être lues. Vérifiez la connexion puis rechargez.</p></div></div>';
});
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  let reloaded = false;
  // une nouvelle version prend la main : on recharge une fois pour repartir d'un jeu de fichiers cohérent
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
