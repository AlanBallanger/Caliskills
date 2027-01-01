// Données, régions et progression (stockée sur l'appareil, sans compte).
export const UNLOCK_LEVEL = 2;   // niveau requis sur les prérequis pour débloquer une compétence
export const MASTER_LEVEL = 3;   // niveau « maîtrisée »
export const MAX_GOALS = 5;

export const TIER_NAMES = ['', 'Fondations', 'Débutant', 'Intermédiaire', 'Avancé', 'Élite'];

// Régions de l'accueil. quatre catégories, celles des données.
export const REGIONS = [
  { id: 'push',    name: 'Push',        color: '#45b4ff', mid: '#1a76c6', dim: '#173f66' },
  { id: 'pull',    name: 'Pull',        color: '#ff7fb0', mid: '#b23e72', dim: '#54284c' },
  { id: 'core',    name: 'Core',        color: '#43d092', mid: '#1a8c60', dim: '#184a41' },
  { id: 'legs',    name: 'Legs',      color: '#ab8cff', mid: '#6c4fc8', dim: '#3a3070' },
];
export const REGION = Object.fromEntries(REGIONS.map(r => [r.id, r]));
export const FOND = { id: 'fond', name: 'Fondations', color: '#8fb4ff', mid: '#3a5a8c', dim: '#1f3556' };

import { FR, namesLang } from './names.js';
export const nameOf = (s, l = namesLang()) => (l === 'fr' && FR[s.id]) || s.en;
export const applyNames = () => { skills.forEach(s => { s.name = nameOf(s); }); REGION.legs.name = namesLang() === 'fr' ? 'Jambes' : 'Legs'; };
export let skills = [], byId = {}, kids = {}, regionOf = {}, depthOf = {};
const ancCache = new Map(), descCache = new Map();

export async function loadData() {
  const res = await fetch('./data/skills.json');
  skills = await res.json();
  // Les compétences isolées (sans prérequis ni suite : échauffements, mobilité…) sont retirées : il ne reste que quatre catégories.
  { const hasKid = new Set(skills.flatMap(s => s.prerequisites)); skills = skills.filter(s => s.prerequisites.length || hasKid.has(s.id)); }
  skills.forEach(s => { s.en = s.name; }); applyNames();
  byId = Object.fromEntries(skills.map(s => [s.id, s]));
  store.goals = store.goals.filter(g => byId[g]);   // une compétence retirée du catalogue ne reste pas en objectif
  skills.forEach(s => { kids[s.id] = []; });
  skills.forEach(s => s.prerequisites.forEach(p => kids[p].push(s.id)));
  skills.forEach(s => {
    regionOf[s.id] = s.category;
  });
  // Profondeur : longueur de la plus longue chaîne de prérequis jusqu'à la compétence (1 = point de départ).
  const dep = id => depthOf[id] || (depthOf[id] = 1 + Math.max(0, ...byId[id].prerequisites.map(dep)));
  skills.forEach(s => dep(s.id));
  return skills;
}

export const idsOf = rid => rid === 'fond'
  ? skills.filter(s => s.tier === 1).map(s => s.id)
  : skills.filter(s => regionOf[s.id] === rid).map(s => s.id);

export function closure(id, dir) {
  const cache = dir === 'pre' ? ancCache : descCache;
  if (cache.has(id)) return cache.get(id);
  const out = new Set();
  const next = dir === 'pre' ? byId[id].prerequisites : kids[id];
  next.forEach(n => { out.add(n); closure(n, dir).forEach(x => out.add(x)); });
  cache.set(id, out);
  return out;
}

// ---------- Progression ----------
const KEY = 'caliskills.v1';
export const store = { levels: {}, goals: [], auto: true };
const listeners = new Set();
export const onChange = fn => listeners.add(fn);
try {
  const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (raw) Object.assign(store, raw);
} catch (e) { /* stockage indisponible : on continue sans */ }
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ }
  listeners.forEach(f => f());
}

export const level = id => store.levels[id] || 0;
export const isUnlocked = id => byId[id].prerequisites.every(p => level(p) >= UNLOCK_LEVEL);
export function status(id) {
  const l = level(id);
  if (l >= MASTER_LEVEL) return 'mastered';
  if (l > 0) return 'progress';
  return isUnlocked(id) ? 'open' : 'locked';
}

// Prochain palier à proposer : d'abord les objectifs, puis ce qui est commencé, puis un mouvement ouvert qui mène loin.
export function nextSkill() {
  const open = id => level(id) < MASTER_LEVEL && isUnlocked(id);
  for (const g of store.goals) { const s = goalSteps(g).find(open); if (s) return s; }
  const best = (list, score) => list.reduce((a, s) => { const v = score(s); return !a || v > a.v ? { id: s.id, v } : a; }, null)?.id || null;
  const lead = s => closure(s.id, 'next').size - 60 * (s.tier - 1);
  return best(skills.filter(s => level(s.id) > 0 && open(s.id)), s => level(s.id) * 1000 + lead(s)) || best(skills.filter(s => open(s.id)), lead);
}

export function setLevel(id, l) {
  l = Math.max(0, Math.min(3, l));
  if (l) store.levels[id] = l; else delete store.levels[id];
  if (l >= UNLOCK_LEVEL && store.auto) {
    closure(id, 'pre').forEach(a => { if (level(a) < MASTER_LEVEL) store.levels[a] = MASTER_LEVEL; });
  }
  persist();
}

// « Je sais déjà le faire » : tout ce qui précède est au moins au niveau qui débloque la suite.
export function openPath(id) { closure(id, 'pre').forEach(a => { if (level(a) < UNLOCK_LEVEL) store.levels[a] = UNLOCK_LEVEL; }); persist(); }

export function toggleGoal(id) {
  const i = store.goals.indexOf(id);
  if (i >= 0) store.goals.splice(i, 1);
  else if (store.goals.length < MAX_GOALS) store.goals.push(id);
  else return false;
  persist();
  return true;
}
export function setAuto(v) { store.auto = !!v; persist(); }
export function resetAll() { store.levels = {}; store.goals = []; persist(); }
export function importData(obj) {
  if (!obj || typeof obj.levels !== 'object') throw new Error('Fichier invalide');
  store.levels = {};
  Object.entries(obj.levels).forEach(([k, v]) => { if (byId[k] && v >= 1 && v <= 3) store.levels[k] = v | 0; });
  store.goals = (obj.goals || []).filter(g => byId[g]).slice(0, MAX_GOALS);
  persist();
}

// ---------- Calculs ----------
export function regionStats(rid) {
  const ids = idsOf(rid);
  const done = ids.filter(i => level(i) >= MASTER_LEVEL).length;
  return { done, total: ids.length };
}
export const totalStats = () => ({ done: skills.filter(s => level(s.id) >= MASTER_LEVEL).length, total: skills.length });

// Étapes restantes pour un objectif : prérequis sous le niveau de déblocage, puis l'objectif au niveau maître.
export function goalSteps(goal) {
  const steps = [...closure(goal, 'pre')].filter(i => level(i) < UNLOCK_LEVEL);
  if (level(goal) < MASTER_LEVEL) steps.push(goal);
  return steps.sort((a, b) => byId[a].tier - byId[b].tier || byId[a].name.localeCompare(byId[b].name));
}

// Prochaines compétences à travailler dans une région : débloquées et non maîtrisées, repères d'abord.
export function nextUp(rid, n = 3, only = null) {
  const keep = only ? new Set(only) : null;
  const ids = idsOf(rid).filter(i => !keep || keep.has(i)).filter(i => status(i) === 'open' || status(i) === 'progress');
  ids.sort((a, b) => (status(b) === 'progress') - (status(a) === 'progress') || byId[b].landmark - byId[a].landmark || byId[a].tier - byId[b].tier);
  return ids.slice(0, n);
}
