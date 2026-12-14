// Visionneuse 3D : écorché animé (human-muscle-rig), muscles colorés par rôle, rotation au doigt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/jsm/libs/meshopt_decoder.module.js';
import { MUSCLES_OF, GROUPS_OF, MOVE3D, PROPS } from './muscles.js';

export const HAS_3D = new Set(Object.keys(MOVE3D));
let st = null, loading = null;
const clips = {};

async function loadClip(name) {
  if (clips[name]) return clips[name];
  const res = await fetch(`./assets/muscle/${name}.deflate`);
  const stream = res.body.pipeThrough(new DecompressionStream('deflate-raw'));
  return (clips[name] = await new Response(stream).json());
}

async function init() {
  if (st) return st;
  if (loading) return loading;
  loading = (async () => {
    const [gltf, meta] = await Promise.all([new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/muscle/body.glb'), fetch('./assets/muscle/meta.json').then(r => r.json())]);
    const model = gltf.scene, bones = {};
    let mesh = null;
    model.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) { mesh = o; o.frustumCulled = false; } });
    const P = meta.palette, data = new Uint8Array(P.width * P.height * 4);
    const palette = new THREE.DataTexture(data, P.width, P.height, THREE.RGBAFormat);
    palette.colorSpace = THREE.SRGBColorSpace; palette.flipY = false;
    palette.minFilter = palette.magFilter = THREE.LinearFilter; palette.generateMipmaps = false;
    mesh.material = new THREE.MeshStandardMaterial({ map: palette, roughness: .8, metalness: 0, side: THREE.DoubleSide });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x4a3f7a, 1.25));
    const sun = new THREE.DirectionalLight(0xfff2e0, 1.8); sun.position.set(2.5, 4, 3); scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9aa6ff, .9); rim.position.set(-3, 2, -2); scene.add(rim);
    scene.add(model);
    const props = buildProps(); scene.add(props);
    const restRoot = bones.root.position.clone();
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 50);
    st = { scene, props, model, bones, meta, data, palette, renderer, camera, restRoot, yaw: 1, cur: null, t0: 0, raf: 0, host: null };
    return st;
  })();
  return loading;
}

// Agrès : un groupe par type, affiché selon le mouvement.
function buildProps() {
  const root = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a4294, roughness: .85, transparent: true, opacity: .92 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9b6d8, roughness: .35, metalness: .6 });
  for (const [name, parts] of Object.entries(PROPS)) {
    const g = new THREE.Group(); g.name = name; g.visible = false;
    for (const p of parts) {
      let m;
      if (p[0] === 'hbar') { // barre fixe : p = [type, hauteur, profondeur]
        m = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.3, 20), metal); m.rotation.z = Math.PI / 2; m.position.set(0, p[1], p[2]);
        for (const sx of [-.65, .65]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, p[1], 12), metal); post.position.set(sx, p[1] / 2, p[2]); g.add(post); }
      } else if (p[0] === 'pole') { // poteau vertical (drapeau) : p = [type, x, profondeur]
        m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.5, 16), metal); m.position.set(p[1], 1.25, p[2]);
      }
      else if (p[0] === 'ring') { // anneau de gymnastique : p = [type, x, hauteur du centre, profondeur, hauteur de la sangle]
        m = new THREE.Mesh(new THREE.TorusGeometry(.104, .014, 12, 40), wood); m.rotation.y = Math.PI / 2; m.position.set(p[1], p[2], p[3]);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(.012, p[4] - p[2] - .104, .035), wood); strap.position.set(p[1], (p[4] + p[2] + .104) / 2, p[3]); g.add(strap);
      }
      else if (p[0] === 'ringsH') { // anneaux qui suivent les mains : un anneau et sa sangle par main
        m = new THREE.Group();
        for (const side of ['r', 'l']) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(.104, .014, 12, 40), wood); ring.rotation.y = Math.PI / 2;
          const strap = new THREE.Mesh(new THREE.BoxGeometry(.012, 1, .035), wood);
          const h = new THREE.Group(); h.userData.side = side; h.add(ring, strap); h.userData.ring = ring; h.userData.strap = strap; m.add(h);
        }
        m.userData.hands = true;
      }
      else if (p[0] === 'wheelH') { // roue à abdos : suit le milieu des mains, posée au sol
        m = new THREE.Group();
        const w = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .07, 28), metal); w.rotation.z = Math.PI / 2;
        const ax = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .3, 10), metal); ax.rotation.z = Math.PI / 2;
        m.add(w, ax); m.userData.wheel = true;
      }
      else if (p[0] === 'box') { m = new THREE.Mesh(new THREE.BoxGeometry(...p[1]), wood); m.position.set(...p[2]); }
      else if (p[0] === 'bar') { m = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, p[3], 20), metal); m.rotation.x = Math.PI / 2; m.position.set(p[1], p[2], 0); }
      else { m = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, p[2], 12), metal); m.position.set(p[1], p[2] / 2, p[3]); }
      g.add(m);
    }
    root.add(g);
  }
  return root;
}
const showProp = (S, name) => { const on = new Set(String(name || '').split('+')); S.props.children.forEach(g => { g.visible = on.has(g.name); }); };   // « a+b » : plusieurs accessoires
// anneaux « aux mains » : chaque anneau se pose autour de la main, sa sangle monte jusqu'au plafond
const _hp = new THREE.Vector3(), _hq = new THREE.Vector3();
function followHands(S) {
  const wg = S.props.children.find(o => o.visible && o.name === 'wheelH');
  if (wg) { S.bones.hand_r.getWorldPosition(_hp); S.bones.hand_l.getWorldPosition(_hq); wg.position.set((_hp.x + _hq.x) / 2, .09, (_hp.z + _hq.z) / 2); }
  const g = S.props.children.find(o => o.visible && o.name === 'ringsH'); if (!g) return;
  g.traverse(h => {
    if (!h.userData.side) return;
    // point de prise : entre le poignet et les articulations des doigts
    S.bones['hand_' + h.userData.side].getWorldPosition(_hp); S.bones['middle_01_' + h.userData.side].getWorldPosition(_hq); _hp.lerp(_hq, .75);
    const top = Math.max(_hp.y + .45, 3.0), cy = _hp.y + .07;
    h.position.set(_hp.x, cy, _hp.z);
    h.userData.strap.scale.y = top - cy - .104; h.userData.strap.position.y = (top - cy - .104) / 2 + .104;
  });
}

// Réécrit la palette : gris neutre par couche, puis les muscles du mouvement en rouge (principaux) et orange (secondaires).
const DEFAULT = { 0: [232, 226, 205], 1: [168, 164, 208], 2: [214, 219, 228], 3: [168, 164, 208] };
const PRIM = [226, 62, 50], SEC = [240, 160, 50];
function paintCell(S, cell, [r, g, b], shadeMin = S.meta.palette.shadeMin) {
  const { cellPixels, rows, width } = S.meta.palette;
  for (let row = 0; row < rows; row++) {
    const f = shadeMin + (1 - shadeMin) * row / (rows - 1);
    for (let p = 0; p < cellPixels; p++) S.data.set([Math.round(r * f), Math.round(g * f), Math.round(b * f), 255], (row * width + cell * cellPixels + p) * 4);
  }
}
// Sans détail : une seule teinte lisse. Avec détail : chaque muscle avec ses ombres, ceux du mouvement colorés.
function paint(S, id, detail) {
  const M = S.meta, SMOOTH = [196, 192, 226];
  if (!detail) {
    for (let i = 0; i < M.palette.cells; i++) paintCell(S, i, SMOOTH, .86);
    S.palette.needsUpdate = true; return;
  }
  const base = new Array(M.palette.cells);
  M.layers.forEach(l => { const c = l.color.join() === '232,226,205' ? DEFAULT[0] : l.color.join() === '214,219,228' ? DEFAULT[2] : DEFAULT[1]; for (let i = l.cells[0]; i <= l.cells[1]; i++) base[i] = c; });
  for (let i = 0; i < base.length; i++) paintCell(S, i, base[i] || DEFAULT[1]);
  const role = {};
  const mm = MUSCLES_OF[id] || [[], []];
  [mm[1], mm[0]].forEach((list, pass) => list.forEach(k => (GROUPS_OF[k] || []).forEach(g => (M.groups[g] || []).forEach(c => { role[c] = pass ? PRIM : SEC; }))));
  for (const [c, col] of Object.entries(role)) paintCell(S, +c, col);
  for (const p of M.patches) { const c = [p.covering, ...p.deep].map(x => role[x]).find(Boolean); if (c) paintCell(S, p.cell, c); }
  S.palette.needsUpdate = true;
}

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
function applyClip(S, clip, t) {
  const pos = Math.min(Math.max(t, 0), clip.duration) * clip.fps, f = Math.min(Math.floor(pos), clip.frames - 1), n = Math.min(f + 1, clip.frames - 1), u = pos - f;
  for (const [j, qs] of Object.entries(clip.rotations)) {
    const b = S.bones[j]; if (!b) continue;
    q1.fromArray(qs[f]); q2.fromArray(qs[n]); b.quaternion.copy(q1.slerp(q2, u));
  }
  const a = clip.rootTranslation[f], c = clip.rootTranslation[n];
  S.bones.root.position.set(S.restRoot.x + a[0] + (c[0] - a[0]) * u, S.restRoot.y + a[1] + (c[1] - a[1]) * u, S.restRoot.z + a[2] + (c[2] - a[2]) * u);
}
function applyPose(S, pose) {
  for (const [j, q] of Object.entries(pose.rotations)) S.bones[j]?.quaternion.fromArray(q);
  S.bones.root.position.set(S.restRoot.x + pose.rootTranslation[0], S.restRoot.y + pose.rootTranslation[1], S.restRoot.z + pose.rootTranslation[2]);
}

function resize() {
  const { renderer, camera, host } = st; if (!host) return;
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
const FOCUS_BONES = ['head', 'pelvis', 'hand_r', 'hand_l', 'foot_r', 'foot_l'];
function frame(now) {
  if (!st.host || !st.cur) return;
  const m = st.cur, t = (now - st.t0) / 1000;
  if (m.clipData) applyClip(st, m.clipData, t % m.clipData.duration);
  st.model.updateMatrixWorld(true); followHands(st);
  // La caméra vise le centre du corps (tête, bassin, mains, pieds) ; légèrement amortie pour ne pas trembler.
  st.model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const n of FOCUS_BONES) box.expandByPoint(st.bones[n].getWorldPosition(new THREE.Vector3()));
  const pv = box.getCenter(new THREE.Vector3());
  const span = box.max.y - box.min.y + .4;   // hauteur à cadrer (debout ou couché)
  if (!st.focus) { st.focus = pv.clone(); st.span = span; } else { st.focus.lerp(pv, .12); st.span += (span - st.span) * .12; }
  const fx = st.focus.x, fy = Math.max(.3, st.focus.y), fz = st.focus.z;
  const a = st.yaw + (st.touched ? 0 : Math.sin(t * .4) * .6), r = 2.55 * Math.max(1, 1.15 / st.camera.aspect, st.span / 1.55);
  st.camera.position.set(fx + Math.sin(a) * r, fy + .45, fz + Math.cos(a) * r);
  st.camera.lookAt(fx, fy, fz);
  st.renderer.render(st.scene, st.camera);
  st.raf = requestAnimationFrame(frame);
}

export function stop() { if (st) { cancelAnimationFrame(st.raf); st.raf = 0; } }

// Monte la visionneuse dans `host` pour la compétence `id`. Renvoie false si pas de version 3D.
export async function show(host, id) {
  const mv = MOVE3D[id]; if (!mv) return false;
  host.classList.add('loading');
  let s;
  try { s = await init(); } catch (e) { console.warn('3D indisponible', e); host.hidden = true; return false; }
  const clipData = mv.clip ? await loadClip(mv.clip).catch(() => null) : null;
  if (!host.isConnected) return false;
  cancelAnimationFrame(s.raf);
  Object.values(s.bones).forEach(b => b.quaternion.identity());
  s.bones.root.position.copy(s.restRoot);
  if (mv.pose) applyPose(s, s.meta.poses[mv.pose]);
  showProp(s, mv.prop);
  s.id = id; s.panel = false; paint(s, id, true);
  host.dispatchEvent(new CustomEvent('muscledetail', { detail: false }));
  s.focus = null; s.cur = { clipData }; s.host = host; s.touched = false; s.yaw = mv.yaw ?? 1;
  host.appendChild(s.renderer.domElement);
  s.renderer.domElement.className = 'v3d-canvas';
  host.classList.remove('loading');
  resize();
  if (!host._bound) {
    host._bound = true;
    new ResizeObserver(() => resize()).observe(host);
    let x0 = null, xs = 0, moved = 0;
    host.addEventListener('pointerdown', e => { xs = e.clientX; moved = 0; if (!s.touched) { s.yaw += Math.sin((performance.now() - s.t0) / 1000 * .4) * .6; s.touched = true; } x0 = e.clientX; host.setPointerCapture(e.pointerId); });
    host.addEventListener('pointermove', e => { if (x0 != null) { moved += Math.abs(e.clientX - x0); s.yaw -= (e.clientX - x0) * .012; x0 = e.clientX; } });
    const end = e => {
      if (x0 != null && e.type === 'pointerup' && moved < 8) { s.panel = !s.panel; host.dispatchEvent(new CustomEvent('muscledetail', { detail: s.panel })); }
      x0 = null;
    };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
  }
  s.t0 = performance.now();
  s.raf = requestAnimationFrame(frame);
  return true;
}
// Image fixe (fond transparent) d'un mouvement à l'instant t : sert d'icône. Muscles non colorés.
export async function renderStill(id, t, yaw = 1.15, size = 256) {
  const mv = MOVE3D[id], S = await init();
  const clip = mv.clip ? await loadClip(mv.clip) : null;
  Object.values(S.bones).forEach(b => b.quaternion.identity());
  S.bones.root.position.copy(S.restRoot);
  if (clip) applyClip(S, clip, t); else applyPose(S, S.meta.poses[mv.pose]);
  showProp(S, mv.prop);
  paint(S, 'none', false);
  S.model.updateMatrixWorld(true); followHands(S);
  const box = new THREE.Box3(); S.bones.root.traverse(o => { if (o.isBone) box.expandByPoint(o.getWorldPosition(new THREE.Vector3())); });
  box.expandByScalar(.18); const c = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3()).length();
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size, false); r.setClearColor(0, 0);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 50), dist = d * 1.55;
  cam.position.set(c.x + Math.sin(yaw) * dist, c.y + d * .15, c.z + Math.cos(yaw) * dist); cam.lookAt(c);
  const floor = S.scene.children.filter(o => o.geometry && (o.geometry.type === 'CircleGeometry' || o.geometry.type === 'RingGeometry'));
  floor.forEach(o => { o.visible = false; });
  r.render(S.scene, cam);
  floor.forEach(o => { o.visible = true; });
  const url = r.domElement.toDataURL('image/png'); r.dispose();
  return url;
}
export function _debug() { return st; }
