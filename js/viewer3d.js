// Visionneuse 3D : écorché animé (human-muscle-rig), muscles colorés par rôle, rotation au doigt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/jsm/utils/BufferGeometryUtils.js';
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

// Modèle complet (169 000 triangles) ; le modèle allégé (40 000) reste pour les appareils à peu de mémoire ou en secours.
async function loadBody() {
  const get = f => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./assets/muscle/' + f);
  if (navigator.deviceMemory && navigator.deviceMemory <= 2) return get('body.glb');
  try { return await get('body-full.glb'); } catch (e) { return get('body.glb'); }
}
// Le modèle complet a un maillage par couche (muscles, os, tendons, enveloppe) : on n'en garde qu'un.
function oneMesh(model) {
  const all = []; model.traverse(o => { if (o.isSkinnedMesh) all.push(o); });
  const mesh = all[0];
  if (all.length > 1) { mesh.geometry = mergeGeometries(all.map(m => m.geometry)); all.slice(1).forEach(m => m.removeFromParent()); }
  mesh.frustumCulled = false;
  return mesh;
}
// Fibres : pour chaque muscle, un repère (long, travers, travers) tiré de son axe principal, au repos.
function addFibres(mesh, vCell, muscles) {
  const n = vCell.length, P = new Float32Array(n * 3), F = new Float32Array(n * 4), by = new Map(), v = new THREE.Vector3();
  mesh.updateWorldMatrix(true, false); mesh.skeleton.update();
  for (let i = 0; i < n; i++) {
    if (vCell[i] < muscles[0] || vCell[i] > muscles[1]) continue;
    mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld).toArray(P, i * 3);
    if (!by.has(vCell[i])) by.set(vCell[i], []); by.get(vCell[i]).push(i);
  }
  for (const ids of by.values()) {
    const c = [0, 0, 0], C = [0, 0, 0, 0, 0, 0];
    for (const i of ids) for (let k = 0; k < 3; k++) c[k] += P[i * 3 + k] / ids.length;
    for (const i of ids) { const x = P[i * 3] - c[0], y = P[i * 3 + 1] - c[1], z = P[i * 3 + 2] - c[2]; C[0] += x * x; C[1] += x * y; C[2] += x * z; C[3] += y * y; C[4] += y * z; C[5] += z * z; }
    const ax = new THREE.Vector3(.31, .9, .27);
    for (let k = 0; k < 24; k++) ax.set(C[0] * ax.x + C[1] * ax.y + C[2] * ax.z, C[1] * ax.x + C[3] * ax.y + C[4] * ax.z, C[2] * ax.x + C[4] * ax.y + C[5] * ax.z).normalize();
    const u = new THREE.Vector3(Math.abs(ax.x) < .8 ? 1 : 0, Math.abs(ax.x) < .8 ? 0 : 1, 0).cross(ax).normalize(), w = ax.clone().cross(u);
    for (const i of ids) { v.fromArray(P, i * 3); v.x -= c[0]; v.y -= c[1]; v.z -= c[2]; F.set([v.dot(ax), v.dot(u), v.dot(w), 1], i * 4); }
  }
  mesh.geometry.setAttribute('fib', new THREE.BufferAttribute(F, 4));
}
// Relief des fibres : stries fines le long du muscle, qui s'effacent quand elles deviennent plus petites qu'un pixel.
function fibreMaterial(mat) {
  mat.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 fib; varying vec4 vFib;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFib = fib;');
    s.fragmentShader = `varying vec4 vFib;
float fh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float fn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
 return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fibre(vec3 p){ return fn(vec3(p.x*14., p.yz*230.))*.65 + fn(vec3(p.x*22.+9., p.yz*480.))*.35; }
` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 float fpx = max(length(dFdx(vFib.xyz)), length(dFdy(vFib.xyz)));
 float fk = step(.99, vFib.w) * (1. - smoothstep(.0012, .0042, fpx));
 float fhgt = fibre(vFib.xyz + 7.);
 if (fk > 0.) {
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  vec2 dh = vec2(dFdx(fhgt), dFdy(fhgt)) * FIBRE_H * fk;
  normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
 }
 diffuseColor.rgb *= mix(1., .80 + .4 * fhgt, fk);`).replaceAll('FIBRE_H', '.0016');
  };
  return mat;
}

async function init() {
  if (st) return st;
  if (loading) return loading;
  loading = (async () => {
    const [gltf, meta] = await Promise.all([loadBody(), fetch('./assets/muscle/meta.json').then(r => r.json())]);
    const model = gltf.scene, bones = {};
    model.traverse(o => { if (o.isBone) bones[o.name] = o; });
    const mesh = oneMesh(model);
    const P = meta.palette, data = new Uint8Array(P.width * P.height * 4);
    const palette = new THREE.DataTexture(data, P.width, P.height, THREE.RGBAFormat);
    palette.colorSpace = THREE.SRGBColorSpace; palette.flipY = false;
    palette.minFilter = palette.magFilter = THREE.LinearFilter; palette.generateMipmaps = false;
    mesh.material = fibreMaterial(new THREE.MeshStandardMaterial({ map: palette, roughness: .52, metalness: 0, side: THREE.DoubleSide }));
    const scene = new THREE.Scene();
    // Lumière de studio qui tourne avec la caméra : clé de côté pour creuser le relief, contre-jours pour détacher la silhouette.
    const rigL = new THREE.Group(); scene.add(rigL);
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1c2540, .75));
    for (const [col, k, x, y, z] of [[0xfff1e2, 2.9, -2.6, 3.4, 1.7], [0xbfd2ff, .55, 3, .6, 2.4], [0x8fb4ff, 2.6, 2.4, 1.8, -3], [0xffc9a0, 1.1, -3, .8, -2.4]]) {
      const l = new THREE.DirectionalLight(col, k); l.position.set(x, y, z); rigL.add(l, l.target);
    }
    scene.add(model);
    const props = buildProps(); scene.add(props);
    const restRoot = bones.root.position.clone();
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 50);
    const uv = mesh.geometry.getAttribute('uv'), vCell = new Uint16Array(uv.count);
    for (let i = 0; i < uv.count; i++) vCell[i] = Math.min(P.cells - 1, Math.floor(uv.getX(i) * P.cells));
    addFibres(mesh, vCell, meta.layers[0].cells);
    st = { rigL, scene, props, model, bones, meta, data, palette, renderer, camera, restRoot, mesh, vCell, yaw: 1, cur: null, t0: 0, raf: 0, host: null, zoom: 1, zoomT: 1, mf: null, roleCol: {} };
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
// Mains fermées sur les anneaux : les doigts se replient en poing (les os des doigts reviennent à zéro à chaque image).
const CURL = [['index', 1.25, 1.55, 1.2], ['middle', 1.3, 1.6, 1.2], ['ring', 1.35, 1.6, 1.2]], _ax = new THREE.Vector3();
function curlFingers(S) {
  for (const side of ['r', 'l']) {
    _ax.set(0, 0, side === 'r' ? -1 : 1);
    for (const [f, a, b, c] of CURL) [a, b, c].forEach((ang, i) => { const bone = S.bones[`${f}_0${i + 1}_${side}`]; if (bone) bone.quaternion.setFromAxisAngle(_ax, ang); });
    const th = S.bones['thumb_01_' + side]; if (th) th.quaternion.setFromAxisAngle(_ax, .45);
  }
}
function followHands(S) {
  const wg = S.props.children.find(o => o.visible && o.name === 'wheelH');
  if (wg) { S.bones.hand_r.getWorldPosition(_hp); S.bones.hand_l.getWorldPosition(_hq); wg.position.set((_hp.x + _hq.x) / 2, .09, (_hp.z + _hq.z) / 2); }
  const g = S.props.children.find(o => o.visible && o.name === 'ringsH'); if (!g) return;
  curlFingers(S); S.model.updateMatrixWorld(true);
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
  for (const p of M.patches) { const c = [p.covering, ...p.deep].map(x => role[x]).find(Boolean); if (c) { paintCell(S, p.cell, c); role[p.cell] = c; } }
  S.roleCol = role;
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
// Scintillement : les muscles principaux respirent doucement vers le blanc ; le muscle choisi passe nettement du rouge (ou orange) au blanc.
const WHITE = [255, 255, 255], mixc = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
function pulse(S, t) {
  if (!S.panel && !S.mf) return;
  const breath = .5 + .5 * Math.sin(t * 3), flash = .5 + .5 * Math.sin(t * 6.5);
  for (const [c, col] of Object.entries(S.roleCol)) {
    if (S.mf && S.mf.cells.has(+c)) paintCell(S, +c, mixc(col, WHITE, .88 * flash));
    else if (col === PRIM && !S.mf) paintCell(S, +c, mixc(col, WHITE, .3 * breath));
    else if (S.mf) paintCell(S, +c, mixc(col, [70, 66, 100], .55));   // les autres s'effacent pendant la mise en avant
    else paintCell(S, +c, col);
  }
  S.palette.needsUpdate = true;
}
const _v = new THREE.Vector3();
function muscleCentre(S) {
  const m = S.mf; if (!m) return;
  m.c.set(0, 0, 0);
  for (const i of m.sample) { S.mesh.getVertexPosition(i, _v); _v.applyMatrix4(S.mesh.matrixWorld); m.c.add(_v); }
  m.c.divideScalar(m.sample.length || 1);
}
// Met un muscle en avant (même touche = le relâcher) : la caméra tourne vers lui, zoome et il scintille.
export function focusMuscle(key) {
  const S = st; if (!S || !S.host) return;
  if (!key || (S.mf && S.mf.key === key)) { S.mf = null; S.zoomT = 1; paint(S, S.id, true); S.host.dispatchEvent(new CustomEvent('musclefocus', { detail: null })); return; }
  const cells = new Set();
  for (const g of GROUPS_OF[key] || []) for (const c of S.meta.groups[g] || []) cells.add(c);
  for (const p of S.meta.patches) if ([p.covering, ...p.deep].some(x => cells.has(x))) cells.add(p.cell);
  const idx = []; for (let i = 0; i < S.vCell.length; i++) if (cells.has(S.vCell[i])) idx.push(i);
  const step = Math.max(1, Math.floor(idx.length / 300)), sample = idx.filter((_, i) => i % step === 0);
  S.mf = { key, cells, sample, c: new THREE.Vector3(), free: false, n: 0 };
  S.touched = true; S.zoomT = 1.8;
  S.host.dispatchEvent(new CustomEvent('musclefocus', { detail: key }));
}
const FOCUS_BONES = ['head', 'pelvis', 'hand_r', 'hand_l', 'foot_r', 'foot_l'];
const PITCH = .17;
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
  let lx = fx, ly = fy, lz = fz;
  if (st.mf) {
    if (st.mf.n++ % 3 === 0) muscleCentre(st);
    const c = st.mf.c, dx = c.x - fx, dz = c.z - fz;
    if (!st.mf.free && Math.hypot(dx, dz) > .06) { let d = Math.atan2(dx, dz) - st.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); st.yaw += d * .09; }
    lx = fx + (c.x - fx) * .6; ly = fy + (c.y - fy) * .75; lz = fz + (c.z - fz) * .6;
  }
  st.zoom += (st.zoomT - st.zoom) * .14;
  pulse(st, t);
  const a = st.yaw + (st.touched ? 0 : Math.sin(t * .4) * .6), r = 2.55 * Math.max(1, 1.15 / st.camera.aspect, st.span / 1.26) / st.zoom;
  // hauteur de la caméra : réglable au doigt, sans passer sous le sol
  const el = Math.max(st.pitch, Math.asin(Math.max(-1, Math.min(0, (.08 - ly) / r))));
  st.camera.position.set(lx + Math.sin(a) * Math.cos(el) * r, ly + Math.sin(el) * r, lz + Math.cos(a) * Math.cos(el) * r);
  st.camera.lookAt(lx, ly, lz);
  st.rigL.rotation.y = a;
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
  s.id = id; s.panel = false; s.mf = null; s.zoom = s.zoomT = 1; paint(s, id, true);
  host.dispatchEvent(new CustomEvent('muscledetail', { detail: false }));
  s.focus = null; s.cur = { clipData }; s.host = host; s.touched = false; s.yaw = mv.yaw ?? 1; s.pitch = PITCH;
  host.appendChild(s.renderer.domElement);
  s.renderer.domElement.className = 'v3d-canvas';
  host.classList.remove('loading');
  resize();
  if (!host._bound) {
    host._bound = true;
    new ResizeObserver(() => resize()).observe(host);
    const ptr = new Map(); let moved = 0, pinch = 0, gesture = 0;
    host.addEventListener('pointerdown', e => {
      ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); host.setPointerCapture(e.pointerId);
      if (ptr.size === 1) { moved = 0; gesture = 0; }
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); gesture = 1; }
      if (!s.touched) { s.yaw += Math.sin((performance.now() - s.t0) / 1000 * .4) * .6; s.touched = true; }
    });
    host.addEventListener('pointermove', e => {
      const p = ptr.get(e.pointerId); if (!p) return;
      if (ptr.size === 1) { const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); s.yaw -= dx * .012; s.pitch = Math.max(-.5, Math.min(1.35, s.pitch + dy * .009)); if (s.mf && moved > 8) s.mf.free = true; p.x = e.clientX; p.y = e.clientY; }
      else if (ptr.size === 2) {
        p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) { s.zoomT = Math.min(3.2, Math.max(.8, s.zoomT * d / pinch)); s.zoom = s.zoomT; }
        pinch = d; gesture = 1;
      }
    });
    host.addEventListener('wheel', e => { e.preventDefault(); s.zoomT = Math.min(3.2, Math.max(.8, s.zoomT * Math.exp(-e.deltaY * .0015))); }, { passive: false });
    const end = e => {
      const had = ptr.has(e.pointerId); ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0;
      if (had && !ptr.size && e.type === 'pointerup' && moved < 8 && !gesture) {
        s.panel = !s.panel; host.dispatchEvent(new CustomEvent('muscledetail', { detail: s.panel }));
        if (!s.panel && s.mf) focusMuscle(null);
        if (!s.panel) paint(s, s.id, true);
      }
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
  S.rigL.rotation.y = yaw;
  r.render(S.scene, cam);
  floor.forEach(o => { o.visible = true; });
  const url = r.domElement.toDataURL('image/png'); r.dispose();
  return url;
}
export function _debug() { return st; }
