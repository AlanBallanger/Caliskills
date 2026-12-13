// Visionneuse 3D du mouvement : mannequin mat (non métallique) animé en boucle, rotation au doigt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/jsm/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/jsm/utils/BufferGeometryUtils.js';
import { computeZones, BULGE, ZONES, MUSCLES_OF } from './muscles.js';
import { createRig, makeMovements, HAS_3D, cycle } from './poses3d.js';

export { HAS_3D };
let st = null, loading = null;

async function init() {
  if (st) return st;
  if (loading) return loading;
  loading = (async () => {
    const st0 = {};
    const gltf = await new GLTFLoader().loadAsync('./assets/models/male_base_mesh.glb');
    const model = gltf.scene;
    model.traverse(o => {
      if (o.isSkinnedMesh) {
        // Normales lissées, volume musculaire léger, peinture par zones ; matière mate.
        const g = o.geometry; g.deleteAttribute('normal');
        const m = mergeVertices(g, 1e-4); m.computeVertexNormals();
        const names = o.skeleton.bones.map(b => b.name);
        const Z = computeZones(m, names);
        const P = m.attributes.position, N = m.attributes.normal;
        for (let i = 0; i < P.count; i++) {
          let d = 0; for (const k of ZONES) d += Z[k][i] * BULGE[k];
          P.setXYZ(i, P.getX(i) + N.getX(i) * d, P.getY(i) + N.getY(i) * d, P.getZ(i) + N.getZ(i) * d);
        }
        m.computeVertexNormals();
        m.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P.count * 3).fill(1), 3));
        o.geometry = m; o.userData.zones = Z;
        o.material = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .85, metalness: 0 });
        o.frustumCulled = false; st0.mesh = o;
      }
    });
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x4a3f7a, 1.15));
    const sun = new THREE.DirectionalLight(0xfff2e0, 1.7); sun.position.set(2.5, 4, 3); scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9aa6ff, .8); rim.position.set(-3, 2, -2); scene.add(rim);
    const holder = new THREE.Group(); scene.add(holder); holder.add(model);
    const props = new THREE.Group(); scene.add(props);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshStandardMaterial({ color: 0x2a2450, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -.001; scene.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.6, 64), new THREE.MeshBasicMaterial({ color: 0x6f63d8 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0; scene.add(ring);
    // Le modèle regarde +x, mesuré pieds à y≈-1 : on le pose au sol. Les poses sont exprimées au sol (y=0).
    model.position.y = 0;
    const rig = createRig(THREE, model);
    const moves = makeMovements(THREE, rig);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const camera = new THREE.PerspectiveCamera(32, 1, .1, 50);
    st = { scene, holder, props, rig, moves, renderer, camera, floor, ring, yaw: .3, cur: null, t0: performance.now(), raf: 0, host: null, mesh: st0.mesh };
    return st;
  })();
  return loading;
}

const BASE = [.64, .62, .80], PRIM = [1, .2, .16], SEC = [1, .62, .18];
function paint(id, t = 0) {
  const mesh = st.mesh, Z = mesh.userData.zones, col = mesh.geometry.attributes.color, mm = MUSCLES_OF[id];
  const pulse = .9 + .1 * Math.sin(t * 4);
  const n = col.count;
  for (let i = 0; i < n; i++) {
    let r = BASE[0], g = BASE[1], b = BASE[2];
    if (mm) {
      for (let pass = 0; pass < 2; pass++) for (const k of mm[pass]) {
        const w = Math.min(1, Math.pow(Z[k][i], .55) * 1.15) * (pass ? .8 : pulse), c = pass ? SEC : PRIM;
        r += (c[0] - r) * w; g += (c[1] - g) * w; b += (c[2] - b) * w;
      }
    }
    col.setXYZ(i, r, g, b);
  }
  col.needsUpdate = true;
}
function mat(c) { return new THREE.MeshStandardMaterial({ color: c, roughness: .9, metalness: 0 }); }
function buildProps(list = []) {
  const g = st.props; while (g.children.length) g.remove(g.children[0]);
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  if (list.includes('wall')) add(new THREE.BoxGeometry(.1, 2.2, 1.8), mat(0x5a4fa8), 1.28, 1.1, 0);
  if (list.includes('box')) add(new THREE.BoxGeometry(.7, .5, .9), mat(0x5a4fa8), .95, .25, 0);
  if (list.includes('bars')) for (const z of [.25, -.25]) {
    add(new THREE.CylinderGeometry(.03, .03, 1.1, 16), mat(0x8c84e0), 0, 1.25, z).rotation.z = Math.PI / 2;
    for (const x of [-.55, .55]) add(new THREE.CylinderGeometry(.03, .04, 1.25, 12), mat(0x5a4fa8), x, .62, z);
  }
}

function resize() {
  const { renderer, camera, host } = st; if (!host) return;
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}

function frame(now) {
  if (!st.host || !st.cur) return;
  const m = st.cur, t = (now - st.t0) / 1000;
  const p = m.hold ? .5 : cycle(t, m.period);
  st.rig.apply(m.fn(p, t));
  if (!st.painted || now - st.painted > 60) { paint(st.id, t); st.painted = now; }
  const c = m.cam, a = st.yaw + (st.touched ? 0 : Math.sin(t * .45) * .75);
  const r = c.dist * .95;
  st.camera.position.set(c.target.x + Math.sin(a) * 0 + Math.sin(a) * r * .0, 0, 0);
  // Caméra orbitale centrée sur la cible, avec yaw ; yaw 0 = vue de profil côté droit (z+).
  st.camera.position.set(c.target.x + Math.sin(a) * r, c.target.y + .55, c.target.z + Math.cos(a) * r);
  st.camera.lookAt(c.target.x, c.target.y, c.target.z);
  st.renderer.render(st.scene, st.camera);
  st.raf = requestAnimationFrame(frame);
}

export function stop() { if (st) { cancelAnimationFrame(st.raf); st.raf = 0; } }

// Monte la visionneuse dans `host` pour la compétence `id`. Renvoie false si pas de version 3D.
export async function show(host, id) {
  if (!HAS_3D.has(id)) return false;
  host.classList.add('loading');
  let s;
  try { s = await init(); } catch (e) { console.warn('3D indisponible', e); host.hidden = true; return false; }
  if (!host.isConnected) return false;
  const m = s.moves[id];
  cancelAnimationFrame(s.raf);
  s.cur = m; s.host = host; s.id = id; s.painted = 0; s.touched = false; s.yaw = m.yaw ?? .3; buildProps(m.props);
  host.appendChild(s.renderer.domElement);
  s.renderer.domElement.className = 'v3d-canvas';
  host.classList.remove('loading');
  resize();
  if (!host._bound) {
    host._bound = true;
    let x0 = null;
    host.addEventListener('pointerdown', e => { if (!s.touched) { s.yaw += Math.sin((performance.now() - s.t0) / 1000 * .45) * .75; s.touched = true; } x0 = e.clientX; host.setPointerCapture(e.pointerId); });
    host.addEventListener('pointermove', e => { if (x0 != null) { s.yaw -= (e.clientX - x0) * .012; x0 = e.clientX; } });
    const end = () => { x0 = null; };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
  }
  s.t0 = performance.now();
  s.raf = requestAnimationFrame(frame);
  return true;
}
export function _debug() { return st; }
