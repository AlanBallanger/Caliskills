// Aides d'affichage : échappement, icônes, retour à la ligne des noms.
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Icônes filaires 24x24, dessinées pour l'app.
export const ICONS = {
  push:    '<circle cx="18" cy="8" r="2"/><path d="M5 16l11-6M16 10v9M5 16l-3 3"/>',
  pull:    '<path d="M3 4h18M8 4l2 6M16 4l-2 6"/><circle cx="12" cy="13" r="2"/><path d="M12 15v6"/>',
  core:    '<circle cx="19" cy="9" r="2"/><path d="M3 16l14-5M17 11v7M3 16v3"/>',
  legs:    '<circle cx="12" cy="4.5" r="2"/><path d="M12 7l-2 6 5 1-1 6M10 9l8 0"/>',
  balance: '<path d="M12 21V6M8 21h8M12 6l-2.5-3M12 6l2.5-3"/>',
  prep:    '<path d="M4 12a8 8 0 0 1 14-5M20 12a8 8 0 0 1-14 5M18 3v4h-4M6 21v-4h4"/>',
  fond:    '<path d="M12 21V9M12 9c0-3 2-5 5-5 0 3-2 5-5 5zM12 13c0-3-2-5-5-5 0 3 2 5 5 5z"/>',
  fondDone:'<path d="M12 2l8 4.5v9L12 20l-8-4.5v-9z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  check:   '<path d="M5 12.5l4.5 4.5L19 7"/>',
  lock:    '<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
};
export const icon = (name, size = 24, extra = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra} aria-hidden="true">${ICONS[name] || ''}</svg>`;

// Coupe un nom en lignes courtes (au plus 3), pour les étiquettes de nœud.
export function wrap(name, max = 14) {
  const words = name.split(' '); const lines = []; let cur = '';
  words.forEach(w => {
    if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  });
  if (cur) lines.push(cur);
  if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].slice(0, max - 1) + '…'; }
  return lines;
}
