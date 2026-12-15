// Données, régions et progression (stockée sur l'appareil, sans compte).
export const UNLOCK_LEVEL = 2;   // niveau requis sur les prérequis pour débloquer une compétence
export const MASTER_LEVEL = 3;   // niveau « maîtrisée »
export const MAX_GOALS = 5;

export const TIER_NAMES = ['', 'Fondations', 'Débutant', 'Intermédiaire', 'Avancé', 'Élite'];

// Régions de l'accueil. « balance » et « prep » sont dérivées des données (voir regionOf).
export const REGIONS = [
  { id: 'push',    name: 'Push',        color: '#4aa8ff', deep: '#1c5fbf' },
  { id: 'pull',    name: 'Pull',        color: '#ff9b3d', deep: '#b8540f' },
  { id: 'core',    name: 'Core',        color: '#4fd67f', deep: '#1f8a4a' },
  { id: 'legs',    name: 'Jambes',      color: '#a97bff', deep: '#5d33b8' },
  { id: 'balance', name: 'Équilibre',   color: '#ff62ac', deep: '#a3256b' },
  { id: 'prep',    name: 'Préparation', color: '#5fd0d0', deep: '#1f7a7a' },
];
export const REGION = Object.fromEntries(REGIONS.map(r => [r.id, r]));
export const FOND = { id: 'fond', name: 'Fondations', color: '#f28c3c', deep: '#b8600f' };

export let skills = [], byId = {}, kids = {}, regionOf = {}, depthOf = {};
const ancCache = new Map(), descCache = new Map();

export async function loadData() {
  const res = await fetch('./data/skills.json');
  skills = await res.json();
  byId = Object.fromEntries(skills.map(s => [s.id, s]));
  skills.forEach(s => { kids[s.id] = []; });
  skills.forEach(s => s.prerequisites.forEach(p => kids[p].push(s.id)));
  skills.forEach(s => {
    const isolated = !s.prerequisites.length && !kids[s.id].length;
    regionOf[s.id] = isolated ? 'prep'
      : /handstand/i.test(s.id) || (s.category === 'push' && /headstand|forearm-stand|shoulder-stand|frog-?stand|elbow-lever|press/.test(s.id)) ? 'balance'   // l'équilibre : appuis renversés, presses, frog stand, elbow lever
      : s.category;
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

export function setLevel(id, l) {
  l = Math.max(0, Math.min(3, l));
  if (l) store.levels[id] = l; else delete store.levels[id];
  if (l >= UNLOCK_LEVEL && store.auto) {
    closure(id, 'pre').forEach(a => { if (level(a) < MASTER_LEVEL) store.levels[a] = MASTER_LEVEL; });
  }
  persist();
}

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
