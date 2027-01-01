// Mes photos : choisies dans la galerie, gardées en miniature et en copie allégée sur cet appareil.
// Option « lien sans copie » : Chrome ne donne un lien durable vers l'original qu'en passant par le sélecteur Fichiers.
// Tant qu'un lien n'a pas été rouvert avec succès après un redémarrage de l'app, une copie allégée est gardée par sécurité.
import { haptic } from './haptics.js';

const WAY = 'caliskills.compare', LINK = 'caliskills.link', SID = Math.random().toString(36).slice(2);   // SID : cette ouverture de l'app
const canLink = () => 'showOpenFilePicker' in window && window.isSecureContext && window.top === window;
export const LINK_ON = 'caliskills.photolink', linkOn = () => canLink() && localStorage.getItem(LINK_ON) === '1', linkable = canLink;
const proven = () => localStorage.getItem(LINK) === 'ok';
const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, new Error('délai dépassé')))]);

// ---------- Rangement ----------
let dbp = null;
const db = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open('caliskills-photos', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('p', { keyPath: 'id' }).createIndex('skill', 'skill');
  r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); };
});
const run = async (mode, f) => { const t = (await db()).transaction('p', mode), q = f(t.objectStore('p')); return new Promise((ok, no) => { t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error || q?.error); }); };
const put = it => run('readwrite', s => s.put(it)), drop = id => run('readwrite', s => s.delete(id)), all = () => run('readonly', s => s.getAll());
const ofSkill = async id => (await run('readonly', s => s.index('skill').getAll(id))).sort((a, b) => a.date - b.date);
export const clearPhotos = () => run('readwrite', s => s.clear()).catch(() => {});

// ---------- Lecture d'un fichier ----------
// Date de prise de vue écrite dans un JPEG (EXIF 0x9003), sinon celle du fichier.
async function shotDate(file) {
  if (isVideo(file)) { const t = await filmDate(file).catch(() => 0); if (t) return t; }
  try {
    const v = new DataView(await file.slice(0, 131072).arrayBuffer()); if (v.getUint16(0) !== 0xffd8) return file.lastModified;
    for (let o = 2; o < v.byteLength - 12 && v.getUint8(o) === 0xff; o += 2 + v.getUint16(o + 2)) {
      if (v.getUint16(o) !== 0xffe1 || v.getUint32(o + 4) !== 0x45786966) continue;
      const b = o + 10, le = v.getUint16(b) === 0x4949, u2 = p => v.getUint16(b + p, le), u4 = p => v.getUint32(b + p, le);
      const find = (d, tag) => { for (let i = 0, n = u2(d); i < n; i++) if (u2(d + 2 + i * 12) === tag) return d + 2 + i * 12; return 0; };
      const sub = find(u4(4), 0x8769), e = sub && find(u4(sub + 8), 0x9003); if (!e) break;
      let s = ''; for (let i = 0, p = u4(e + 8); i < 19; i++) s += String.fromCharCode(v.getUint8(b + p + i));
      const m = s.match(/(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/), t = m && +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]); if (t) return t; break;
    }
  } catch (e) { /* pas d'EXIF lisible */ }
  return nameDate(file.name) || file.lastModified || Date.now();
}
const nameDate = n => { const m = n.match(/(20\d\d)[-_]?([01]\d)[-_]?([0-3]\d)/), t = m && +new Date(+m[1], m[2] - 1, +m[3], 12); return t && t < Date.now() + 864e5 ? t : 0; };   // VID_20260312_…
async function filmDate(file) {   // date de tournage d'un MP4 : boîte moov, puis mvhd (secondes depuis 1904)
  const at = async (o, n) => new DataView(await file.slice(o, o + n).arrayBuffer());
  for (let o = 0, end = file.size, n = 0; o < end - 8 && n < 60; n++) {
    const v = await at(o, 32), kind = v.getUint32(4), size = v.getUint32(0) === 1 ? Number(v.getBigUint64(8)) : v.getUint32(0) || end - o; if (size < 8) break;
    if (kind === 0x6d6f6f76) { o += 8; continue; }   // moov : on entre dedans
    if (kind === 0x6d766864) { const t = ((v.getUint8(8) ? Number(v.getBigUint64(12)) : v.getUint32(12)) - 2082844800) * 1000; return t > 9466848e5 && t < Date.now() + 864e5 ? t : 0; }
    o += size;
  }
  return 0;
}
const isVideo = f => f.type.startsWith('video') || /\.(mp4|mov|webm|mkv|3gp)$/i.test(f.name);
async function picture(file) {   // de quoi dessiner : image décodée, ou une image du début de la vidéo
  const url = URL.createObjectURL(file);
  try {
    if (!isVideo(file)) { const im = new Image(); im.src = url; await wait(im.decode(), 15000); return { src: im, w: im.naturalWidth, h: im.naturalHeight }; }
    const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; v.src = url;
    await wait(new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error('vidéo illisible')); }), 15000);
    if (v.duration > .6) { v.currentTime = Math.min(1, v.duration / 2); await wait(new Promise(ok => { v.onseeked = ok; }), 5000).catch(() => {}); }
    return { src: v, w: v.videoWidth, h: v.videoHeight, dur: v.duration };
  } finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
}
function shrink(p, side, q) {   // hors écran si possible : toBlob attend que la page soit au repos, ce qui n'arrive pas quand la 3D tourne
  const k = Math.min(1, side / Math.max(p.w, p.h)), w = Math.round(p.w * k), h = Math.round(p.h * k), off = 'OffscreenCanvas' in window;
  const c = off ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); c.getContext('2d').drawImage(p.src, 0, 0, w, h);
  return off ? c.convertToBlob({ type: 'image/jpeg', quality: q }) : new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
}

// ---------- Ajout ----------
const TYPES = [{ description: 'Photos et vidéos', accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.avif'], 'video/*': ['.mp4', '.mov', '.webm', '.3gp'] } }];
async function choose(multiple, link = linkOn()) {   // → [{ file, handle? }]
  if (link) {
    try { const hs = await window.showOpenFilePicker({ multiple, types: TYPES, excludeAcceptAllOption: true }); return await Promise.all(hs.map(async handle => ({ handle, file: await handle.getFile() }))); }
    catch (e) { if (e.name === 'AbortError') return []; if (e.name === 'SecurityError') throw e; }
  }
  return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,video/*'; i.multiple = multiple; i.onchange = () => ok([...i.files].map(file => ({ file }))); i.oncancel = () => ok([]); i.click(); });
}
async function fill(it, { file, handle, shot }) {   // shot : moment choisi dans une vidéo, rangé comme une photo
  const p = shot || await picture(file), video = !shot && isVideo(file);
  Object.assign(it, { name: file.name, video, w: p.w, h: p.h, dur: p.dur || 0, thumb: await shrink(p, 420, .78), sid: SID });
  it.handle = handle || null; it.linked = !!handle; it.copy = handle && (video || proven()) ? null : video ? file : await shrink(p, 2000, .8);   // une vidéo gardée l'est entièrement, pour se lire tout de suite
  try { await put(it); } catch (e) { if (!it.handle) throw e; it.handle = null; it.copy = video ? file : await shrink(p, 2000, .8); await put(it); }   // lien impossible à garder ici
  return it;
}
const why = e => e.name === 'QuotaExceededError' ? 'Plus assez de place' : 'Fichier illisible';
async function add(skill, toast, each) {
  const picked = await choose(true); let bad = 0, skip = 0, full = false; if (!picked.length) return 0;
  navigator.storage?.persist?.();
  rest(1);
  for (const x of picked) try { if (isVideo(x.file)) { const m = await moment(x.file, x.handle ? 'lien' : 'copie'); if (!m) { skip++; continue; } if (m.shot) { x.shot = m.shot; x.handle = null; } } await fill({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), skill, date: await shotDate(x.file) }, x); await each(); } catch (e) { if (e.name === 'QuotaExceededError') full = true; bad++; }
  rest(-1);
  if (bad) toast(full ? 'Plus assez de place' : bad > 1 ? `${bad} fichiers illisibles` : 'Fichier illisible');
  return picked.length - bad - skip;
}
// L'original, ou null s'il n'est pas accessible. `ask` : on peut montrer la demande d'Android (il faut un toucher).
async function original(it, ask) {
  if (!it.handle) return it.video && it.copy ? { file: it.copy } : { why: 'copie' };
  try {
    let p = await it.handle.queryPermission({ mode: 'read' }); if (p !== 'granted' && ask) p = await it.handle.requestPermission({ mode: 'read' });
    if (p !== 'granted') return { why: 'accord' };
    const file = await it.handle.getFile(); await file.slice(0, 1).arrayBuffer();
    if (it.sid !== SID && !proven()) { localStorage.setItem(LINK, 'ok'); all().then(l => l.forEach(x => { if (x.handle && x.copy) { x.copy = null; put(x); } })); }   // le lien a survécu : les copies ne servent plus
    return { file };
  } catch (e) { return { why: 'perdu' }; }
}

let busy = 0; const rest = d => { busy += d; if (busy > 0) document.body.dataset.photos = 1; else delete document.body.dataset.photos; };   // met la 3D en pause

// ---------- Rangée dans la fiche ----------
const ico = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PLUS = ico('<path d="M12 5v14M5 12h14"/>'), CAM = ico('<path d="M8.500 6l1.300-2h4.400l1.300 2H19a2 2 0 0 1 2 2v9.500a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><circle cx="12" cy="12.700" r="3.600"/>');
const day = (d, long) => new Date(d).toLocaleDateString('fr-FR', long ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', ...(new Date(d).getFullYear() === new Date().getFullYear() ? {} : { year: '2-digit' }) });
const time = s => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
const urls = new WeakMap(), url = b => { if (!urls.has(b)) urls.set(b, URL.createObjectURL(b)); return urls.get(b); };
const mini = it => `<img src="${url(it.thumb)}" alt="">${it.video ? `<em>${time(it.dur)}</em>` : ''}`;
export async function paintPhotos(host, skill, toast) {
  let list; try { list = await ofSkill(skill); } catch (e) { host.innerHTML = ''; return; }   // pas de stockage (navigation privée)
  if (!host.isConnected) return;
  const again = () => paintPhotos(host, skill, toast);
  host.innerHTML = list.length ? `<div class="ph-h"><b>Mes photos</b>${list.length > 1 ? '<button class="ph-cmp">Comparer</button>' : ''}</div>
    <div class="ph-row"><button class="ph-add" aria-label="Ajouter des photos ou des vidéos">${PLUS}</button>${list.map((it, i) => `<button class="ph" data-i="${i}" aria-label="${it.video ? 'Vidéo' : 'Photo'} du ${day(it.date, true)}">${mini(it)}<small>${day(it.date)}</small></button>`).reverse().join('')}</div>`
    : `<button class="ph-none ph-add">${CAM}<span>Ajouter mes photos et vidéos</span>${PLUS}</button>`;
  host.querySelector('.ph-add').onclick = async e => { const b = e.currentTarget; haptic('tap'); b.classList.add('busy'); try { if (await add(skill, toast, async () => { await again(); host.querySelector('.ph-add')?.classList.add('busy'); })) haptic('done'); } catch (err) { toast('Ajout impossible'); } again(); };
  host.querySelectorAll('.ph').forEach(b => b.onclick = () => view(list, +b.dataset.i, toast, again));
  if (list.length > 1) host.querySelector('.ph-cmp').onclick = () => view(list, list.length - 1, toast, again, true);
}

// ---------- Visionneuse ----------
let close = null;
export const closePhoto = () => { if (!close) return false; close(); return true; };
// Choisir un moment d'une vidéo → { shot } (image), { video: true } (garder la vidéo) ou null (rien).
const weight = n => n < 1e6 ? 'moins de 1 Mo' : `${Math.round(n / 1e6)} Mo`;
function moment(file, whole) {
  closePhoto();
  return new Promise((done, fail) => {
    const src = URL.createObjectURL(file), el = document.createElement('div'); el.className = 'pv pick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Choisir un moment');
    el.innerHTML = `<div class="pv-top"><b>Choisis le moment</b><button class="pv-x" aria-label="Annuler">${ico('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
      <div class="pv-stage"><video muted playsinline preload="auto"></video></div>
      <div class="mo-row"><button data-s="-1" aria-label="Image précédente">${ico('<path d="M15 5l-7 7 7 7"/>')}</button><div class="mo-strip"><canvas width="640" height="96"></canvas><i></i><input type="range" min="0" max="1" step="any" value="0" aria-label="Moment dans la vidéo"></div><button data-s="1" aria-label="Image suivante">${ico('<path d="M9 5l7 7-7 7"/>')}</button></div>
      <p class="mo-t"></p><div class="mo-bar">${whole ? `<button data-v>Garder la vidéo${whole === 'lien' ? '' : `<small>${weight(file.size)}</small>`}</button>` : ''}<button data-p>Garder la photo</button></div>`;
    document.body.append(el); rest(1);
    const q = s => el.querySelector(s), v = q('video'), bar = q('input'), strip = q('canvas'); let want = null, over = false;
    const end = (r, err) => { if (over) return; over = true; close = null; rest(-1); el.remove(); setTimeout(() => URL.revokeObjectURL(src), 1000); err ? fail(err) : done(r); };
    close = () => end(null);
    const last = () => Math.max(0, v.duration - .04), mark = t => { const k = last() ? t / last() : 0; bar.value = k; q('.mo-strip').style.setProperty('--k', k); q('.mo-t').textContent = `${time(Math.floor(t))},${Math.floor(t * 10 % 10)}`; };
    const seek = t => { t = Math.max(0, Math.min(last(), t)); mark(t); if (v.seeking) want = t; else v.currentTime = t; };   // une seule recherche à la fois, puis la dernière demandée
    v.onseeked = () => { if (want != null) { const t = want; want = null; v.currentTime = t; } };
    const tooSlow = setTimeout(() => end(null, new Error('vidéo illisible')), 20000);
    v.onerror = () => end(null, new Error('vidéo illisible'));
    v.onloadeddata = async () => {
      clearTimeout(tooSlow); v.onloadeddata = null; if (!v.videoWidth) return end(null, new Error('vidéo illisible')); el.classList.add('ready'); seek(v.duration / 2);
      const u = document.createElement('video'), n = 8, x = strip.getContext('2d'), w = strip.width / n, h = strip.height; u.muted = u.playsInline = true; u.preload = 'auto'; u.src = src;   // bande d'aperçus
      try { await wait(new Promise(ok => { u.onloadeddata = ok; }), 8000); for (let i = 0; i < n && !over; i++) { await wait(new Promise(ok => { u.onseeked = ok; u.currentTime = last() * (i + .5) / n; }), 4000); const k = Math.max(w / u.videoWidth, h / u.videoHeight), a = w / k, b = h / k; x.drawImage(u, (u.videoWidth - a) / 2, (u.videoHeight - b) / 2, a, b, i * w, 0, w, h); } } catch (e) { /* la bande reste unie */ }
      u.removeAttribute('src'); u.load();
    };
    v.src = src;
    let tick = -1; bar.oninput = () => { seek(bar.value * last()); const k = Math.round(bar.value * 24); if (k !== tick) { tick = k; haptic('tick'); } };
    el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { haptic('tick'); seek((want ?? v.currentTime) + b.dataset.s / 30); });
    q('.pv-x').onclick = () => end(null); if (whole) q('[data-v]').onclick = () => end({ video: true });
    q('[data-p]').onclick = async e => { const b = e.currentTarget; if (b.disabled || !el.classList.contains('ready')) return; b.disabled = true;
      try { while (v.seeking || want != null) await new Promise(r => setTimeout(r, 30)); const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); end({ shot: { src: c, w: c.width, h: c.height } }); } catch (err) { end(null, err); } };
  });
}
function view(list, i, toast, again, duo = false) {
  haptic('tap'); closePhoto();
  const el = document.createElement('div'); el.className = 'pv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Mes photos'); document.body.append(el);
  rest(1); let left = 0, live = [], file = null, turn = 0, changed = false;
  close = () => { close = null; rest(-1); turn++; live.forEach(u => URL.revokeObjectURL(u)); el.remove(); if (changed) again(); };
  el.innerHTML = `<div class="pv-top"><label class="pv-date"><span></span><input type="date" aria-label="Changer la date"></label><div class="sg pv-way" role="radiogroup" aria-label="Sens de la comparaison"><button role="radio" data-w="x" aria-label="Gauche et droite">${ico('<rect x="3.500" y="4.500" width="7" height="15" rx="2"/><rect x="13.500" y="4.500" width="7" height="15" rx="2"/>')}</button><button role="radio" data-w="y" aria-label="Haut et bas">${ico('<rect x="4.500" y="3.500" width="15" height="7" rx="2"/><rect x="4.500" y="13.500" width="15" height="7" rx="2"/>')}</button></div><button class="pv-x" aria-label="Fermer">${ico('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
    <div class="pv-stage"></div><p class="pv-note"></p><div class="pv-film"></div>
    <div class="pv-bar"><button data-a="duo">${ico('<rect x="3.500" y="5" width="7" height="14" rx="2"/><rect x="13.500" y="5" width="7" height="14" rx="2"/>')}Comparer</button><button data-a="cut" hidden>${ico('<path d="M4 9V6a2 2 0 0 1 2-2h3M15 4h3a2 2 0 0 1 2 2v3M20 15v3a2 2 0 0 1-2 2h-3M9 20H6a2 2 0 0 1-2-2v-3"/><circle cx="12" cy="12" r="3"/>')}Moment</button><button data-a="share">${ico('<path d="M12 15V4M8 7.500L12 3.500l4 4M5 13v6.500h14V13"/>')}Partager</button><button data-a="rm">${ico('<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13"/>')}Retirer</button></div>`;
  const q = s => el.querySelector(s), stage = q('.pv-stage'), note = q('.pv-note'), film = q('.pv-film');
  const still = (it, file) => { let u; if (file) { u = URL.createObjectURL(file); live.push(u); } else u = url((!it.video && it.copy) || it.thumb); return u; };
  const draw = (it, f) => { const src = still(it, f); return it.video && f ? `<video src="${src}" controls playsinline autoplay loop muted></video>` : `<img src="${src}" alt="" draggable="false">`; };
  async function show(ask) {
    const me = ++turn; live.forEach(u => URL.revokeObjectURL(u)); live = []; file = null; q('[data-a=cut]').hidden = true; zoom.reset();
    const it = list[i]; el.classList.toggle('duo', duo); q('[data-a=duo]').hidden = list.length < 2; q('[data-a=duo]').setAttribute('aria-pressed', duo); note.innerHTML = '';
    film.innerHTML = list.length > 1 ? list.map((x, k) => `<button data-k="${k}" class="${k === i || (duo && k === left) ? 'on' : ''}" aria-label="${day(x.date, true)}">${mini(x)}</button>`).join('') : '';
    const on = film.querySelector(`[data-k="${i}"]`); if (on) film.scrollLeft = on.offsetLeft - film.clientWidth / 2 + 24;
    film.querySelectorAll('button').forEach(b => b.onclick = () => { i = +b.dataset.k; if (duo && i === left) left = i ? 0 : 1; haptic('tick'); show(true); });
    if (duo) {
      const two = [list[left], it]; stage.innerHTML = two.map(x => `<figure>${draw(x)}<figcaption>${day(x.date, true)}</figcaption></figure>`).join(''); setWay(localStorage.getItem(WAY) || (two.every(x => x.w > x.h) ? 'y' : 'x'));
      two.forEach(async (x, k) => { if (x.video) return; const o = await original(x, false); if (me === turn && o.file) swap(stage.querySelectorAll('img')[k], still(x, o.file)); }); return;
    }
    q('.pv-date span').textContent = day(it.date, true); const d = new Date(it.date); q('.pv-date input').value = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    stage.innerHTML = draw(it);
    const o = await original(it, ask); if (me !== turn) return;
    if (o.file) { file = o.file; if (it.video) { stage.innerHTML = draw(it, file); q('[data-a=cut]').hidden = false; } else swap(stage.querySelector('img'), still(it, file)); return; }
    if (o.why === 'accord') { note.innerHTML = '<button>Voir l\'original</button>'; note.firstChild.onclick = () => show(true); }
    else if (o.why === 'perdu' || it.video) { note.innerHTML = `<span>${it.linked ? 'Original introuvable' : 'Seul l\'aperçu est gardé'}</span><button>${it.video ? 'Choisir la vidéo' : 'Choisir la photo'}</button>`; note.lastChild.onclick = async () => { const [x] = await choose(false).catch(() => []); if (!x) return; try { if (it.video && !it.linked && !it.copy) { it.date = await shotDate(x.file); list.sort((a, b) => a.date - b.date); i = list.indexOf(it); } await fill(it, x); changed = true; if (me === turn) show(false); } catch (e) { toast(why(e)); } }; }
  }
  const setWay = w => { stage.classList.toggle('tall', w === 'y'); el.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-checked', b.dataset.w === w)); zoom.cover(); };   // sans choix enregistré, deux photos en largeur se placent l'une sous l'autre
  el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { localStorage.setItem(WAY, b.dataset.w); haptic('tick'); setWay(b.dataset.w); });
  const swap = async (im, src) => { const n = new Image(); n.src = src; try { await n.decode(); im.src = src; } catch (e) { /* la copie reste affichée */ } };   // l'original remplace l'aperçu une fois prêt
  // Pincer pour zoomer, glisser pour se déplacer, passer à la suivante ou fermer.
  const zoom = (() => {
    let k = 1, x = 0, y = 0, pts = new Map(), s0 = null, tap = 0, mv = 0, cur = null;   // cur : la photo sous le doigt ; en comparaison chacune garde son cadrage
    const im = () => cur?.isConnected ? cur : duo ? null : stage.querySelector('img'), pane = () => (duo ? im()?.parentElement : stage).getBoundingClientRect(), frames = new WeakMap();
    const drawn = (n, r) => { const f = Math.min(r.width / n.naturalWidth, r.height / n.naturalHeight) || 1; return [n.naturalWidth * f, n.naturalHeight * f]; };
    const full = () => { const r = pane(), [w, h] = drawn(im(), r); return Math.max(r.width / w, r.height / h); };   // zoom qui remplit tout le cadre
    const take = n => { cur = n; [k, x, y] = frames.get(n) || [1, 0, 0]; };
    const cover = async () => { for (const n of stage.querySelectorAll('figure img')) { try { await n.decode(); } catch (e) { /* cadre vide */ } if (!n.isConnected) return; cur = n; k = full(); x = y = 0; set(); } };
    const set = (smooth) => { const n = im(); if (n) { frames.set(n, [k, x, y]); n.style.transition = smooth ? 'transform .22s ease-out' : 'none'; n.style.transform = `translate(${x}px,${y}px) scale(${k})`; } };
    const mid = () => { const p = [...pts.values()]; return p.length > 1 ? { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) } : { ...p[0], d: 0 }; };
    const begin = () => { const m = mid(); s0 = { ...m, k, ox: x, oy: y }; };
    const at = (nk, m, f = s0) => { const r = pane(), cx = f.x - r.left - r.width / 2, cy = f.y - r.top - r.height / 2; x = m.x - f.x + cx - (cx - f.ox) * nk / f.k; y = m.y - f.y + cy - (cy - f.oy) * nk / f.k; k = nk; };
    const keep = () => { const r = pane(), [w, h] = drawn(im(), r), mx = Math.max(0, w * k - r.width) / 2, my = Math.max(0, h * k - r.height) / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); };
    stage.onpointerdown = e => { const n = e.target.closest('figure')?.querySelector('img') || (duo ? null : stage.querySelector('img')); if (!n) return; if (!pts.size && (duo || cur !== n)) take(n); stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) mv = 0; begin(); };
    stage.onpointermove = e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = mid(); mv = Math.max(mv, Math.hypot(m.x - s0.x, m.y - s0.y), pts.size > 1 ? 99 : 0);
      if (pts.size > 1) at(Math.max(1, Math.min(6, s0.k * m.d / s0.d)), m); else { x = s0.ox + m.x - s0.x; y = s0.oy + (duo || k > 1 ? m.y - s0.y : Math.max(0, m.y - s0.y)); if (!duo && k === 1) { if (Math.abs(x) > Math.abs(y)) y = 0; else x = 0; el.style.background = y ? `rgb(6 11 20 / ${Math.max(.3, 1 - y / 500)})` : ''; } } set(); };
    stage.onpointerup = stage.onpointercancel = e => { if (!pts.delete(e.pointerId)) return; if (pts.size) return begin(); el.style.background = '';
      if (!duo && k === 1 && e.type === 'pointerup') { if (y > 110) return closePhoto(); const n = i + (x < -60 ? 1 : x > 60 ? -1 : 0); if (n !== i && list[n]) { i = n; haptic('tick'); return show(false); } x = y = 0; }
      if (mv < 8) { const t = performance.now(); if (t - tap < 320) { if (duo) { const f = full(); k = Math.abs(k - f) < .02 ? 1 : f; x = y = 0; } else if (k > 1) { k = 1; x = y = 0; } else at(2.6, { x: e.clientX, y: e.clientY }, { x: e.clientX, y: e.clientY, k: 1, ox: 0, oy: 0 }); tap = 0; } else tap = t; }
      keep(); set(true); };
    return { cover, reset: () => { k = 1; x = y = 0; cur = null; pts.clear(); } };
  })();
  el.addEventListener('touchmove', e => { if (e.cancelable && !e.target.closest('.pv-film, video')) e.preventDefault(); }, { passive: false });   // sinon le navigateur croit à un défilement lancé et avale l'appui suivant
  q('.pv-x').onclick = closePhoto;
  q('.pv-date input').onchange = async e => { if (!e.target.value) return; const it = list[i]; it.date = +new Date(e.target.value + 'T12:00'); await put(it); changed = true; list.sort((a, b) => a.date - b.date); i = list.indexOf(it); show(false); };
  q('[data-a=duo]').onclick = () => { duo = !duo; if (duo) { if (i === 0) i = list.length - 1; left = 0; } haptic('tick'); show(false); };
  q('[data-a=share]').onclick = async () => { const it = list[i], f = file || new File([it.copy || it.thumb], (it.name || 'photo').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }); try { if (!navigator.canShare?.({ files: [f] })) return toast('Partage indisponible ici'); await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'AbortError') toast('Partage impossible'); } };
  q('[data-a=cut]').onclick = async () => { const it = list[i], f = file; haptic('tap'); try { const m = await moment(f, false); if (!m) return; await fill({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), skill: it.skill, date: it.date }, { file: f, shot: m.shot }); haptic('done'); again(); } catch (e) { toast('Vidéo illisible'); } };
  q('[data-a=rm]').onclick = async () => {
    const it = list[i]; await drop(it.id); list.splice(i, 1); changed = true; haptic('snap');
    toast('Retirée, toujours dans ta galerie', { name: 'Annuler', run: async () => { await put(it); haptic('tick'); if (!el.isConnected) return again(); list.push(it); list.sort((a, b) => a.date - b.date); i = list.indexOf(it); show(false); } });
    if (!list.length) return closePhoto(); i = Math.min(i, list.length - 1); left = 0; if (list.length < 2) duo = false; show(false);
  };
  show(true);
}
