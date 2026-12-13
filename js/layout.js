// Disposition d'une région : un rang par profondeur de chaîne (le départ en bas, le sommet en haut),
// ordre horizontal obtenu par barycentre pour limiter les croisements.
import { byId, kids, depthOf } from './state.js';

export const SP = 84;     // espacement horizontal minimal
export const ROW = 128;   // espacement vertical entre paliers

function layoutComponent(ids) {
  const set = new Set(ids);
  const par = id => byId[id].prerequisites.filter(p => set.has(p));
  const chi = id => kids[id].filter(c => set.has(c));
  const cmp = (a, b) => depthOf[a] - depthOf[b] || byId[a].name.localeCompare(byId[b].name);

  // Ordre de départ : parcours en profondeur depuis les racines, pour garder les chaînes voisines.
  const key = {}; let k = 0;
  const dfs = id => { if (key[id] != null) return; key[id] = k++; chi(id).sort(cmp).forEach(dfs); };
  ids.filter(i => !par(i).length).sort(cmp).forEach(dfs);
  ids.forEach(dfs);

  const tiers = [...new Set(ids.map(i => depthOf[i]))].sort((a, b) => a - b);
  const rows = {};
  tiers.forEach(t => { rows[t] = ids.filter(i => depthOf[i] === t).sort((a, b) => key[a] - key[b]); });
  const x = {};
  tiers.forEach(t => rows[t].forEach((id, i) => { x[id] = i * SP; }));

  const mean = (arr, id) => arr.length ? arr.reduce((s, p) => s + x[p], 0) / arr.length : x[id];
  // Place un rang : positions voulues d[i], écart minimal SP, déplacement total minimal (régression isotone).
  const place = (row, want) => {
    const y = row.map((id, i) => want[id] - i * SP);
    const blocks = [];
    y.forEach((v, i) => {
      blocks.push({ sum: v, n: 1, start: i });
      while (blocks.length > 1) {
        const b2 = blocks[blocks.length - 1], b1 = blocks[blocks.length - 2];
        if (b1.sum / b1.n <= b2.sum / b2.n) break;
        b1.sum += b2.sum; b1.n += b2.n; blocks.pop();
      }
    });
    blocks.forEach(bl => { for (let j = 0; j < bl.n; j++) x[row[bl.start + j]] = bl.sum / bl.n + (bl.start + j) * SP; });
  };
  const sweep = (order, getNb) => order.forEach(t => {
    const row = rows[t];
    const want = Object.fromEntries(row.map(id => [id, mean(getNb(id), id)]));
    row.sort((p, q) => want[p] - want[q] || key[p] - key[q]);
    place(row, want);
  });
  for (let it = 0; it < 10; it++) {
    sweep(tiers.slice(1), par);
    sweep(tiers.slice(0, -1).reverse(), chi);
  }
  // Dernière passe : chaque nœud vise la moyenne de tous ses voisins.
  tiers.forEach(t => {
    const row = rows[t];
    const want = Object.fromEntries(row.map(id => [id, mean([...par(id), ...chi(id)], id)]));
    row.sort((p, q) => want[p] - want[q] || key[p] - key[q]);
    place(row, want);
  });

  const minX = Math.min(...ids.map(i => x[i]));
  ids.forEach(i => { x[i] -= minX; });
  return { x, width: Math.max(...ids.map(i => x[i])) };
}

// Découpe la région en îlots reliés, les place côte à côte (le plus gros à gauche).
export function layoutRegion(ids) {
  const set = new Set(ids), seen = new Set(), comps = [];
  ids.forEach(id => {
    if (seen.has(id)) return;
    const comp = [], st = [id]; seen.add(id);
    while (st.length) {
      const y = st.pop(); comp.push(y);
      [...byId[y].prerequisites, ...kids[y]].forEach(n => { if (set.has(n) && !seen.has(n)) { seen.add(n); st.push(n); } });
    }
    comps.push(comp);
  });
  comps.sort((a, b) => b.length - a.length);
  const pos = {}; let off = 0;
  const maxDepth = Math.max(...ids.map(i => depthOf[i])), minDepth = Math.min(...ids.map(i => depthOf[i]));
  comps.forEach(c => {
    const r = layoutComponent(c);
    c.forEach(i => { pos[i] = { x: off + r.x[i], y: (maxDepth - depthOf[i]) * ROW }; });
    off += r.width + SP * 1.6;
  });
  const width = Math.max(...ids.map(i => pos[i].x));
  return { pos, width, height: (maxDepth - minDepth) * ROW, maxTier: maxDepth, minTier: minDepth };
}
