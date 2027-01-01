// Visionneuse 3D : écorché animé (human-muscle-rig), muscles colorés par rôle, rotation au doigt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/jsm/utils/BufferGeometryUtils.js';
import { MUSCLES_OF, GROUPS_OF, MOVE3D, PROPS } from './muscles.js';
import { cellsOf } from './muscle-parts.js';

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
const pause = () => new Promise(r => setTimeout(r));
// Fibres : pour chaque muscle, un repère (long, travers, travers) tiré de son axe principal, au repos.
async function addFibres(mesh, vCell, muscles) {
  const n = vCell.length, P = new Float32Array(n * 3), F = new Float32Array(n * 4), by = new Map(), v = new THREE.Vector3();
  mesh.updateWorldMatrix(true, false); mesh.skeleton.update();
  for (let i = 0; i < n; i++) {
    if (i % 6000 === 5999) await pause();   // par petits paquets : l'écran reste fluide pendant la préparation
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

// Creux entre les muscles : occultation précalculée par sommet (ao.bin, un octet par sommet du modèle complet) ; sans fichier adapté, aucune ombre.
async function addShade(mesh) {
  const n = mesh.geometry.getAttribute('position').count; let ao = null;
  try { const b = new Uint8Array(await (await fetch('./assets/muscle/ao.bin')).arrayBuffer()); if (b.length === n) ao = b; } catch (e) { /* hors ligne */ }
  mesh.geometry.setAttribute('ao1', new THREE.BufferAttribute(ao || new Uint8Array(n).fill(255), 1, true));
}
// Fête d'un palier : un front de lumière part des appuis et traverse le corps ; pour un skill maîtrisé, la peau devient du métal poli derrière lui.
// f : rayon du front, rayon du front de retour, force de la lumière, métal ; o : point de départ ; c : couleur.
const FETE = { f: { value: new THREE.Vector4(0, 0, 0, 0) }, o: { value: new THREE.Vector3() }, c: { value: new THREE.Color(0x3df07c) } };
// Matière : fibres, vernis satiné, creux assombris dans la teinte du muscle, muscles actifs légèrement lumineux.
function bodyMaterial(map) {
  const mat = fibreMaterial(new THREE.MeshPhysicalMaterial({ map, roughness: .38, clearcoat: .5, clearcoatRoughness: .2, side: THREE.DoubleSide })), fibres = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    fibres(s); Object.assign(s.uniforms, { uF: FETE.f, uFo: FETE.o, uFc: FETE.c });
    s.vertexShader = 'attribute float ao1; varying float vAo; varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAo = ao1;').replace('#include <project_vertex>', '#include <project_vertex>\n vWp = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying float vAo; varying vec3 vWp; uniform vec4 uF; uniform vec3 uFo, uFc;\n' + s.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
 float fd = distance(vWp, uFo), gild = uF.w * (1. - smoothstep(uF.x - .1, uF.x, fd)) * smoothstep(uF.y - .1, uF.y, fd);
 diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .90, .86), gild); metalnessFactor = mix(metalnessFactor, 1., gild); roughnessFactor = mix(roughnessFactor, .24, gild);`).replace('#include <aomap_fragment>', `float A = smoothstep(.12, .92, vAo); vec3 AC = mix(diffuseColor.rgb * .55, vec3(1.), A);
 reflectedLight.indirectDiffuse *= AC; reflectedLight.indirectSpecular *= A; reflectedLight.directDiffuse *= mix(vec3(.3), vec3(1.), AC); reflectedLight.directSpecular *= A;
#ifdef USE_CLEARCOAT
 clearcoatSpecularIndirect *= A; clearcoatSpecularDirect *= A;
#endif
 float cMax = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), cMin = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
 totalEmissiveRadiance += diffuseColor.rgb * smoothstep(.85, .94, (cMax - cMin) / max(cMax, .01)) * .08 * (1. - gild);
 if (uF.z > 0.) {
  float back = uF.x - fd, band = exp(-pow(back / .055, 2.)), tail = back > 0. ? exp(-back / .3) : 0., fres = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.2);
  totalEmissiveRadiance += uF.z * (mix(uFc, vec3(1.), .65) * band * 1.5 + uFc * (tail * .2 + fres * (tail * 1.5 + gild * .5)));
 }`);
  };
  return mat;
}
// Studio reflété par la matière : grands panneaux lumineux autour du modèle, dans le noir.
function studio(renderer) {
  const e = new THREE.Scene(); e.background = new THREE.Color(.05, .065, .1);
  for (const [x, y, z, w, h, k, col] of [[-4, 3, 2.5, 3, 4, 9, 0xfff1e4], [4, 1.5, 1.5, 1.2, 5, 5, 0xcfe0ff], [2.5, 2, -4, 2, 4, 6, 0xc8d8ff], [-3, 1, -4, 1.2, 5, 7, 0xe6ecff], [0, 6, 0, 5, 5, 3.5, 0xffffff], [0, -5, 0, 8, 8, .3, 0x6f8fc8]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m);
  }
  const g = new THREE.PMREMGenerator(renderer), tex = g.fromScene(e, .03).texture; g.dispose();
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  return tex;
}
const aim = (S, yaw, tilt = 0) => { S.rigL.rotation.set(-tilt, yaw, 0, 'YXZ'); S.scene.environmentRotation.set(0, yaw, 0); };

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
    mesh.material = bodyMaterial(palette); await addShade(mesh);
    const scene = new THREE.Scene();
    // Lumière de studio qui tourne avec la caméra : clé de côté pour creuser le relief, contre-jours pour détacher la silhouette.
    const rigL = new THREE.Group(); scene.add(rigL);
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x1c2540, .14));
    for (const [col, k, x, y, z] of [[0xfff1e2, 2, -2.6, 3.4, 1.7], [0xbfd2ff, .15, 3, .6, 2.4], [0x8fb4ff, 1.2, 2.4, 1.8, -3], [0xdfe8ff, .6, -3, .8, -2.4]]) {
      const l = new THREE.DirectionalLight(col, k); l.position.set(x, y, z); rigL.add(l, l.target);
    }
    scene.add(model);
    const props = buildProps(); scene.add(props);
    const restRoot = bones.root.position.clone();
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 3));
    scene.environment = studio(renderer);
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 50);
    const uv = mesh.geometry.getAttribute('uv'), vCell = new Uint16Array(uv.count);
    for (let i = 0; i < uv.count; i++) vCell[i] = Math.min(P.cells - 1, Math.floor(uv.getX(i) * P.cells));
    await addFibres(mesh, vCell, meta.layers[0].cells);
    st = { rigL, scene, props, model, bones, meta, data, palette, renderer, camera, restRoot, mesh, vCell, yaw: 1, pan: [0, 0], panT: [0, 0], cur: null, t0: 0, raf: 0, host: null, zoom: 1, zoomT: 1, mf: null, roleCol: {} };
    return st;
  })();
  return loading;
}

// Agrès : un groupe par type, affiché selon le mouvement.
function buildProps() {
  const root = new THREE.Group(); root.userData.fade = [];
  const wood = new THREE.MeshStandardMaterial({ color: 0x34496f, roughness: .6, transparent: true });
  // mur : translucide, pour ne jamais cacher le corps quand il passe devant la caméra
  const glass = new THREE.MeshStandardMaterial({ color: 0x8fb0e6, roughness: .5, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide });
  const metal = new THREE.MeshStandardMaterial({ color: 0x93a0b8, roughness: .26, metalness: 1, transparent: true });
  const band = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: .6, transparent: true });
  const latex = new THREE.MeshStandardMaterial({ color: 0x9fd62f, roughness: .55, transparent: true });   // bande élastique
  const latexFlat = latex.clone(); latexFlat.flatShading = true; latexFlat.side = THREE.DoubleSide;
  root.userData.fade = [wood, glass, metal, band, latex, latexFlat].map(m => [m, m.opacity]);
  for (const [name, parts] of Object.entries(PROPS)) {
    const g = new THREE.Group(); g.name = name; g.visible = false;
    for (const p of parts) {
      let m;
      if (p[0] === 'hbar') { // barre fixe : p = [type, hauteur, profondeur]
        m = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.3, 20), metal); m.rotation.z = Math.PI / 2; m.userData.bar = .65; m.position.set(0, p[1], p[2]);
        for (const sx of [-.65, .65]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, p[1], 12), metal); post.position.set(sx, p[1] / 2, p[2]); g.add(post); }
      } else if (p[0] === 'pole') { // poteau vertical (drapeau) : p = [type, x, profondeur]
        m = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 2.5, 16), metal); m.userData.bar = 1.25; m.position.set(p[1], 1.25, p[2]);
      }
      else if (p[0] === 'ring') { // anneau de gymnastique : p = [type, x, hauteur du centre, profondeur, hauteur de la sangle]
        m = new THREE.Mesh(new THREE.TorusGeometry(.104, .014, 12, 40), wood); m.rotation.y = Math.PI / 2; m.position.set(p[1], p[2], p[3]);
        const strap = new THREE.Mesh(new THREE.BoxGeometry(.012, p[4] - p[2] - .104, .035), wood); strap.position.set(p[1], (p[4] + p[2] + .104) / 2, p[3]); g.add(strap);
      }
      else if (p[0] === 'ringsH') { // anneaux qui suivent les mains : un anneau et sa sangle par main
        m = new THREE.Group();
        for (const side of p[1] ? [p[1]] : ['r', 'l']) {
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
      else if (p[0] === 'link') { // élastique, corde, bâton : va d'un point à l'autre (point fixe [x, y, z] ou nom d'os) : p = [type, de, vers, rayon, couleur]
        m = new THREE.Mesh(new THREE.CylinderGeometry(p[3] || .008, p[3] || .008, 1, 10), p[4] === 'metal' ? metal : p[4] === 'wood' ? wood : band); m.userData.link = [p[1], p[2]];
      }
      else if (p[0] === 'loop') { // bande élastique fermée, nouée à une barre : p = [type, point du nœud, axe de la barre, où passe la boucle (pieds, mains, buste)]
        m = new THREE.Group(); const knot = new THREE.Group(), tie = new THREE.Mesh(new THREE.BoxGeometry(.046, .016, .02), latex); tie.position.y = -.03;
        for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.0265, .0265, .021, 24), latex); c.rotation.z = Math.PI / 2 - s * .2; c.position.x = s * .019; knot.add(c); }
        knot.add(tie); knot.position.set(...p[1]);
        const geo = new THREE.BufferGeometry(), idx = []; geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LOOP_N * 4 * 3), 3));
        for (let i = 0; i < LOOP_N - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); }
        geo.setIndex(idx); const strap = new THREE.Mesh(geo, latexFlat); strap.frustumCulled = false; m.add(knot, strap); m.userData.loop = { at: new THREE.Vector3(...p[1]), axis: new THREE.Vector3(...p[2]), to: p[3], knot, strap };
      }
      else if (p[0] === 'at') { // charge portée : p = [type, os (ou deux os : milieu), rayon, épaisseur, décalage]
        m = new THREE.Mesh(new THREE.CylinderGeometry(p[2], p[2], p[3], 28), metal); m.rotation.x = p[5] ? 0 : Math.PI / 2; m.userData.at = [p[1], p[4]];
      }
      else if (p[0] === 'cuff') { // lest de cheville : manchon serré autour du bas du tibia, il en suit l'orientation : p = [type, côté]
        m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.CylinderGeometry(.064, .056, .085, 28), band));
        for (const [y, r] of [[.043, .058], [-.043, .05]]) { const e = new THREE.Mesh(new THREE.TorusGeometry(r, .009, 10, 28), band); e.rotation.x = Math.PI / 2; e.position.y = y; m.add(e); }
        for (const y of [.018, -.018]) { const e = new THREE.Mesh(new THREE.TorusGeometry(.0615, .005, 8, 28), wood); e.rotation.x = Math.PI / 2; e.position.y = y; m.add(e); }
        m.userData.cuff = p[1];
      }
      else if (p[0] === 'jrope') { // corde à sauter : demi-ellipse tendue entre les mains, tournée par leur orientation
        const pts = []; for (let i = 0; i <= 24; i++) { const a = Math.PI * i / 24; pts.push(new THREE.Vector3(Math.cos(a) * .5, Math.sin(a), 0)); }
        m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, .008, 8), band); m.userData.jrope = p[1];
      }
      else if (p[0] === 'slab') { // caisse inclinée (rampe) : p = [type, dimensions, centre, angle]
        m = new THREE.Mesh(new THREE.BoxGeometry(...p[1]), wood); m.position.set(...p[2]); m.rotation.x = p[3];
      }
      else if (p[0] === 'box') { m = new THREE.Mesh(new THREE.BoxGeometry(...p[1]), p[1][1] > 1.4 ? glass : wood); m.position.set(...p[2]); }
      else if (p[0] === 'bar') { m = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, p[3], 20), metal); m.rotation.x = Math.PI / 2; m.position.set(p[1], p[2], 0); m.userData.bar = p[3] / 2; }
      else { m = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, p[2], 12), metal); m.position.set(p[1], p[2] / 2, p[3]); }
      g.add(m);
    }
    root.add(g);
  }
  return root;
}
const fadeProps = (S, o) => S.props.userData.fade.forEach(([m, full]) => { m.opacity = full * o; });
const showProp = (S, name, mv) => { S.grip = mv?.grip ?? 'rl'; const on = new Set(String(name || '').split('+')); S.props.children.forEach(g => { g.visible = on.has(g.name); }); };   // « a+b » : plusieurs accessoires
// anneaux « aux mains » : chaque anneau se pose autour de la main, sa sangle monte jusqu'au plafond
const _hp = new THREE.Vector3(), _hq = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// Prise fermée : les quatre doigts s'enroulent d'un côté de la barre, le pouce se referme de l'autre (rotations calculées pour la main droite, en miroir à gauche).
const FIST = { ring: {index:[[-0.514,-0.068,0.063,0.853],[-0.431,-0.057,0.053,0.899],[-0.188,-0.025,0.023,0.982]],middle:[[-0.439,-0.058,0.054,0.895],[-0.708,-0.094,0.087,0.695],[-0.103,-0.014,0.013,0.995]],ring:[[-0.416,-0.055,0.051,0.906],[-0.708,-0.094,0.087,0.695],[0,0,0,1]],little:[[-0.271,-0.036,0.033,0.961],[-0.708,-0.094,0.087,0.695],[-0.279,-0.037,0.034,0.959]],thumb:[[-0.255,0.073,-0.129,0.956],[0.063,0.036,0.106,0.992],[0.257,0.146,0.435,0.85]]},
  bar: {index:[[-0.449,-0.065,0.083,0.887],[-0.404,-0.058,0.075,0.91],[-0.042,-0.006,0.008,0.999]],middle:[[-0.38,-0.055,0.071,0.921],[-0.694,-0.1,0.129,0.701],[0,0,0,1]],ring:[[-0.365,-0.053,0.068,0.927],[-0.688,-0.099,0.128,0.707],[0,0,0,1]],little:[[-0.211,-0.03,0.039,0.976],[-0.7,-0.101,0.13,0.695],[-0.268,-0.039,0.05,0.961]],thumb:[[-0.076,0.016,-0.197,0.977],[-0.13,0.371,-0.051,0.918],[-0.173,0.493,-0.068,0.85]]},
  pole: {index:[[-0.268,-0.039,0.05,0.961],[-0.341,-0.049,0.063,0.937],[0,0,0,1]],middle:[[-0.169,-0.024,0.031,0.985],[-0.645,-0.093,0.12,0.749],[0,0,0,1]],ring:[[-0.11,-0.016,0.02,0.994],[-0.651,-0.094,0.121,0.743],[0,0,0,1]],little:[[0,0,0,1],[-0.7,-0.101,0.13,0.695],[0,0,0,1]],thumb:[[-0.29,0.193,-0.059,0.935],[-0.001,0.002,-0.002,1],[0.116,-0.275,0.17,0.939]]} };   // anneau, barre, poteau
const GRIP = [-.018, -.067, .041];   // centre de la barre dans la main droite
const _fq = new THREE.Quaternion();
function wrapHand(S, side, fist, w = 1, only) {   // w : force de la prise (0 = main du mouvement) ; only : ce seul doigt
  const m = side === 'r' ? 1 : -1;
  for (const f in fist) if (!only || f === only) fist[f].forEach((q, i) => { S.bones[`${f}_0${i + 1}_${side}`]?.quaternion.slerp(_fq.set(q[0], q[1] * m, q[2] * m, q[3]), w); });
}
const curlFingers = (S, fist = FIST.ring) => { for (const side of ['r', 'l']) wrapHand(S, side, fist); };
// Sur un anneau, le poignet reste à peu près dans le prolongement de l'avant-bras (certains mouvements viennent de leur version au sol, main à plat) ; l'orientation de la paume est gardée.
const _tw = new THREE.Quaternion(), _w0 = new THREE.Quaternion(), BEND = .42;
function straightWrist(S, side) {
  const q = S.bones['hand_' + side].quaternion; if (S.grip === 'axe') { q.identity(); return; } _tw.set(0, q.y, 0, q.w); const sure = THREE.MathUtils.smoothstep(_tw.lengthSq(), .15, .6); if (sure > 0) _tw.normalize().slerp(_w0.identity(), 1 - sure); else _tw.identity();   // main très cassée : la torsion n'y a plus de sens
  q.multiply(_w0.copy(_tw).invert()); const a = 2 * Math.acos(Math.min(1, Math.abs(q.w)));   // pli du poignet, sans la torsion
  if (a > BEND) q.slerp(_w0.identity(), 1 - BEND / a);
  q.multiply(_tw);
}
// Main posée en travers d'une barre : elle tourne autour du poignet jusqu'à ce que la barre passe dans le poing, pouce du côté où pointaient les doigts.
const GRIPS = { bar: [-.018, -.064, .039], pole: [-.018, -.064, .049] }, REACH = { bar: Math.hypot(.064, .039), pole: Math.hypot(.064, .049) };
const _ba = new THREE.Vector3(), _hx = new THREE.Vector3(), _hy = new THREE.Vector3(), _hz = new THREE.Vector3(), _hw = new THREE.Vector3(), _hm = new THREE.Matrix4(), _hr = new THREE.Quaternion();
function holdAcross(S, side, axis, at, g, thumb) {
  const b = S.bones['hand_' + side], m = side === 'r' ? 1 : -1; b.getWorldPosition(_hw);
  _hz.copy(at).sub(_hw); _hz.addScaledVector(axis, -_hz.dot(axis)).normalize();   // du poignet vers la barre
  _hx.copy(axis); const way = thumb || _hy.set(-m, -.35, 0).transformDirection(b.matrixWorld); if (_hx.dot(way) * m > 0) _hx.negate();
  // dans la main, le poing est à la fois devant les doigts (-y) et sous la paume (+z) : on tourne d'autant
  const c = -g[1] / Math.hypot(g[1], g[2]), s = g[2] / Math.hypot(g[1], g[2]); _hq.crossVectors(_hx, _hz);   // repère (x, u = vers la barre, v = x × u)
  _hy.copy(_hz).multiplyScalar(-c).addScaledVector(_hq, -s); _hz.multiplyScalar(s).addScaledVector(_hq, -c);
  _hr.setFromRotationMatrix(_hm.makeBasis(_hx, _hy, _hz)); b.parent.getWorldQuaternion(_p); b.quaternion.copy(_p.invert().multiply(_hr)); b.updateMatrixWorld(true);
}
// Amène le poignet à un point tout proche : le coude garde son côté et se plie juste ce qu'il faut.
function reachTo(S, side, to) {
  const at = n => S.bones[n + side].getWorldPosition(new THREE.Vector3()), A = at('upper_arm_'), E = at('forearm_'), W = at('hand_'), a = A.distanceTo(E), b = E.distanceTo(W);
  const n = W.clone().sub(A).normalize(), pole = E.clone().sub(A); pole.addScaledVector(n, -pole.dot(n)); pole.x += side === 'r' ? -.012 : .012;   // bras tendu : le coude part un peu vers l'extérieur
  const d = to.clone().sub(A), D = Math.min(d.length(), (a + b) * .9995); d.normalize(); pole.addScaledVector(d, -pole.dot(d)).normalize();
  const x = (a * a + D * D - b * b) / (2 * D), h = Math.sqrt(Math.max(0, a * a - x * x)), goal = to.clone();
  pointBone(S, 'upper_arm_' + side, 'forearm_' + side, A.addScaledVector(d, x).addScaledVector(pole, h)); pointBone(S, 'forearm_' + side, 'hand_' + side, goal);
}
// Barres : le pouce se referme sous la barre dans les suspensions ; sur les barres parallèles et les parallettes, la main se met en travers.
function gripBars(S) {
  const near = [];
  for (const g of S.props.children) {
    if (!g.visible || /^(ring|wall|box|pole_flag|wheel)/.test(g.name)) continue; g.position.set(0, 0, 0); g.updateMatrixWorld(true);
    if (/^bar_/.test(g.name)) {   // postures suspendues : la barre se place dans les mains
      let n = 0, y = 0, z = 0; const bar = g.children.find(o => o.userData.bar);
      for (const s of ['r', 'l']) { S.bones['hand_' + s].localToWorld(_hp.set(s === 'r' ? GRIPS.bar[0] : -GRIPS.bar[0], GRIPS.bar[1], GRIPS.bar[2])); if (bar && Math.hypot(_hp.y - bar.position.y, _hp.z - bar.position.z) < .16) { n++; y += _hp.y - bar.position.y; z += _hp.z - bar.position.z; } }
      if (n) { g.position.set(0, y / n, z / n); g.updateMatrixWorld(true); }
    }
    for (const o of g.children) if (o.userData.bar) near.push([g, o]);
  }
  if (!near.length) return;
  const sup = near.some(([g]) => g.name === 'bars' || g.name.startsWith('paral'));
  if (sup) {   // appui : la barre descend juste sous la paume
    let n = 0, y = 0;
    for (const s of S.grip) { S.bones['hand_' + s].getWorldPosition(_hw); for (const [, o] of near) { const dx = Math.abs(_hw.x - o.position.x), dy = _hw.y - o.position.y; if (dx < .09 && dy > 0 && dy < .14) { n++; y += dy - Math.sqrt(Math.max(4e-4, REACH.bar ** 2 - dx * dx)); } } }
    if (n) for (const [g] of near) { g.position.y = y / n; g.updateMatrixWorld(true); }
  }
  for (const s of ['r', 'l']) {
    S.bones['hand_' + s].localToWorld(_hp.set(s === 'r' ? GRIPS.bar[0] : -GRIPS.bar[0], GRIPS.bar[1], GRIPS.bar[2])); S.bones['hand_' + s].getWorldPosition(_hw);
    let best = null;
    for (const [, o] of near) {
      _hx.set(0, 1, 0).transformDirection(o.matrixWorld); o.getWorldPosition(_hq); const q = _hq.clone().addScaledVector(_hx, THREE.MathUtils.clamp((sup ? _hw : _hp).clone().sub(_hq).dot(_hx), -o.userData.bar, o.userData.bar)), d = q.distanceTo(sup ? _hw : _hp);
      if (!best || d < best.d) best = { d, q, a: _hx.clone(), r: o.geometry.parameters.radiusTop };
    }
    // poignet contre la barre mais barre hors du poing (passage au-dessus, appui) : la main se remet en travers, le poignet à la bonne distance
    const dw = _hw.distanceTo(_hq.copy(best.q).addScaledVector(best.a, _hw.clone().sub(best.q).dot(best.a))), R = best.r > .025 ? 'pole' : 'bar', touch = 1 - THREE.MathUtils.smoothstep(dw, .115, .16);
    const fix = !S.grip.includes(s) ? 0 : sup ? touch : touch * THREE.MathUtils.smoothstep(best.d, .014, .032);
    if (fix > 0) {
      const b = S.bones['hand_' + s], at = _hq.clone(), q0 = b.getWorldQuaternion(new THREE.Quaternion());
      reachTo(S, s, _hw.clone().sub(at).normalize().multiplyScalar(REACH[R]).add(at).lerp(_hw, 1 - fix));
      const q1 = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); b.quaternion.copy(q1.multiply(q0)); b.updateMatrixWorld(true);
      const free = b.quaternion.clone(); holdAcross(S, s, best.a, at, GRIPS[R], sup ? _k2.set(0, 0, 1) : null); b.quaternion.slerp(free, 1 - fix); b.updateMatrixWorld(true);
      wrapHand(S, s, FIST[R], fix);
    }
    if (sup) continue;
    const w = 1 - THREE.MathUtils.smoothstep(best.d, .016, .04); if (w > 0) wrapHand(S, s, best.r > .025 ? FIST.pole : FIST.bar, w, 'thumb');
  }
}
// Drapeaux : les deux bras se tendent vers le poteau, mains fermées dessus, l'une au-dessus de l'autre.
const POLE = { x: -1.71, z: .12 }, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion();
function pointBone(S, name, child, to) {   // tourne l'os pour que son enfant s'aligne vers `to`
  const b = S.bones[name]; b.getWorldPosition(_a); S.bones[child].getWorldPosition(_b);
  _q.setFromUnitVectors(_b.sub(_a).normalize(), _t.copy(to).sub(_a).normalize());
  b.parent.getWorldQuaternion(_p); b.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p)); b.updateMatrixWorld(true);
}
function gripPole(S) {
  const pole = S.props.children.find(o => o.visible && o.name.startsWith('pole_flag')); if (!pole) return;
  const at = (n, v = new THREE.Vector3()) => S.bones[n].getWorldPosition(v), top = at('upper_arm_r').y > at('upper_arm_l').y ? 'r' : 'l';
  for (const s of ['r', 'l']) {
    const A = at('upper_arm_' + s), E = at('forearm_' + s), W = at('hand_' + s), len = A.distanceTo(E) + E.distanceTo(W), dx = POLE.x - A.x, dz = POLE.z - A.z, h = Math.hypot(dx, dz), k = (h - REACH.pole) / h;
    const to = new THREE.Vector3(A.x + dx * k, A.y + (s === top ? 1 : -1) * Math.sqrt(Math.max(.02, len * len - h * h * k * k)), A.z + dz * k);
    pointBone(S, 'upper_arm_' + s, 'forearm_' + s, to); pointBone(S, 'forearm_' + s, 'hand_' + s, to);
    holdAcross(S, s, UP, _ba.set(POLE.x, 1, POLE.z), GRIPS.pole);
  }
  curlFingers(S, FIST.pole); S.model.updateMatrixWorld(true);
}
const _k = new THREE.Vector3(), _k2 = new THREE.Vector3();
const spot = (S, w, v) => { if (typeof w[0] === 'number') return v.set(...w); if (Array.isArray(w[1])) return S.bones[w[0]].getWorldPosition(v).add(_k.set(...w[1])); const n = typeof w === 'string' ? [w] : w; v.set(0, 0, 0); for (const b of n) v.add(S.bones[b].getWorldPosition(_k)); return v.divideScalar(n.length); };
// Bande élastique : un seul ruban plat part du nœud, fait le tour des pieds, des mains ou du buste et revient au nœud.
const LOOP_N = 72;
function followLoop(S, L) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), W = (b, o) => o.applyQuaternion(S.bones[b].getWorldQuaternion(_hq0)).add(S.bones[b].getWorldPosition(_k)), ax = L.axis, side = s => s < 0 ? 'r' : 'l';
  let half, hug;   // half(s) : points d'un brin, du nœud au milieu de la boucle ; hug(s) : sens de la largeur du ruban autour du corps
  if (L.to === 'pieds') {
    const nez = [['head', .13, .08], ['spine_04', .15, 0], ['spine_02', .135, 0], ['pelvis', .135, 0], ['shin_r', .08, 0], ['shin_l', .08, 0], ['foot_r', .07, .04], ['foot_l', .07, .04]].map(([b, z, y]) => S.bones[b].getWorldPosition(V()).add(V(0, y, z)));
    half = s => {
      const f = 'foot_' + side(s), out = W(f, V(s * .052, -.03, .055)), sole = W(f, V(s * .03, -.082, .055)), mid = W('foot_r', V(0, -.084, .055)).add(W('foot_l', V(0, -.084, .055))).multiplyScalar(.5), A = L.at, pts = [[A.y - .034, A.z]];
      // ruban tendu : il suit le devant du corps là où celui-ci dépasse de la ligne droite
      const line = y => A.z + (out.z - A.z) * (A.y - y) / Math.max(.01, A.y - out.y);
      for (const q of nez) if (q.y < A.y - .04 && q.y > out.y + .05) { const e = q.z - line(q.y); if (e > 0) pts.push([q.y, line(q.y) + e * THREE.MathUtils.smoothstep(A.y - q.y, .04, .22)]); }
      pts.push([out.y, out.z]); pts.sort((a, b) => b[0] - a[0]);
      const h = []; for (const q of pts) { while (h.length > 1) { const [a, b] = h.slice(-2); if ((b[1] - a[1]) * (a[0] - q[0]) <= (q[1] - a[1]) * (a[0] - b[0])) h.pop(); else break; } h.push(q); }
      return [...h.slice(0, -1).map(([y, z]) => { const k = (A.y - y) / (A.y - out.y); return V(A.x + s * .012 + (out.x - A.x - s * .012) * k * k, y, z); }), out, sole, mid];
    };
    hug = s => V(0, 0, 1).applyQuaternion(S.bones['foot_' + side(s)].getWorldQuaternion(_hq0));
  } else if (L.to === 'mains') {
    const c = spot(S, S.grip.length > 1 ? ['middle_01_l', 'middle_01_r'] : 'middle_01_r', V()), d = c.clone().sub(L.at).normalize(), n = V().copy(ax);
    half = s => [L.at.clone().addScaledVector(d, .034).addScaledVector(n, s * .012), c.clone().addScaledVector(d, -.05).addScaledVector(n, s * .03), c.clone().addScaledVector(d, .01).addScaledVector(n, s * .026), c.clone().addScaledVector(d, .03)];
    hug = () => V(0, 0, 1);
  } else {
    const w = (x, y, z) => W('spine_04', V(x, y, z)), d = w(0, 0, -.1).sub(L.at).normalize();
    half = s => [L.at.clone().addScaledVector(d, .034).addScaledVector(ax, s * .012), w(s * .13, .03, -.13), w(s * .178, .01, -.05), w(s * .175, 0, .04), w(s * .12, -.01, .125), w(0, -.015, .15)];
    hug = () => V(0, 1, 0).applyQuaternion(S.bones.spine_04.getWorldQuaternion(_hq0));
  }
  const pos = L.strap.geometry.attributes.position, H = LOOP_N / 2; let len = 0; const ds = {};
  for (const s of [-1, 1]) {
    const q = half(s), cum = [0]; for (let i = 1; i < q.length; i++) cum.push(cum[i - 1] + q[i].distanceTo(q[i - 1])); len = cum[cum.length - 1];
    const turn = cum[L.to === 'pieds' ? q.length - 3 : 1], far = len - turn; ds[s] = [];   // le long brin, puis le tour : la moitié des points chacun
    for (let i = 0; i < H; i++) { const u = i / (H - 1), x = u < .6 ? turn * u / .6 : turn + far * (u - .6) / .4; let k = 1; while (k < q.length - 1 && cum[k] < x) k++; const f = (x - cum[k - 1]) / Math.max(1e-5, cum[k] - cum[k - 1]); ds[s].push([q[k - 1].clone().lerp(q[k], Math.min(1, f)), THREE.MathUtils.smoothstep(x, turn - .3, turn - .02)]); }
    for (let n = 0; n < 2; n++) { const c = ds[s].map(a => a[0].clone()); for (let i = 1; i < H - 1; i++) ds[s][i][0].copy(c[i - 1]).add(c[i + 1]).addScaledVector(c[i], 2).multiplyScalar(.25); }   // angles adoucis
  }
  const path = [...ds[-1].map(a => [...a, -1]), ...ds[1].reverse().map(a => [...a, 1])], wide = THREE.MathUtils.clamp(.017 / Math.sqrt(len), .0095, .015), T = V(), B = V(), N = V(), old = V();   // plus la bande s'étire, plus elle est fine
  path.forEach(([c, k, s], i) => {
    T.copy(path[Math.min(LOOP_N - 1, i + 1)][0]).sub(path[Math.max(0, i - 1)][0]); if (T.lengthSq() < 1e-9) T.set(0, 1, 0); T.normalize();
    const h = hug(s); if (h.dot(ax) < 0) h.negate(); B.copy(ax).multiplyScalar(1 - k).addScaledVector(h, k); B.addScaledVector(T, -B.dot(T)); if (B.lengthSq() < 1e-6) B.copy(old); B.normalize(); old.copy(B); N.crossVectors(T, B).multiplyScalar(.0028);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([b, n], j) => pos.setXYZ(i * 4 + j, c.x + B.x * wide * b + N.x * n, c.y + B.y * wide * b + N.y * n, c.z + B.z * wide * b + N.z * n));
  });
  pos.needsUpdate = true; L.strap.geometry.computeVertexNormals();
  const y = L.at.clone().sub(path[6][0]); y.addScaledVector(ax, -y.dot(ax)).normalize(); L.knot.quaternion.setFromRotationMatrix(_hm.makeBasis(ax, y, N.crossVectors(ax, y)));
}
const _hq0 = new THREE.Quaternion();
function followLinks(S) {
  for (const g of S.props.children) if (g.visible) for (const m of g.children) {
    if (m.userData.jrope) { spot(S, 'hand_r', _hp); spot(S, 'hand_l', _hq); m.position.copy(_hp).add(_hq).multiplyScalar(.5); m.scale.set(_hp.distanceTo(_hq), m.userData.jrope, 1); spot(S, 'middle_01_r', _k2).sub(_hp).setX(0).normalize(); m.rotation.set(Math.atan2(_k2.z, _k2.y), 0, 0); }
    else if (m.userData.link) { spot(S, m.userData.link[0], _hp); spot(S, m.userData.link[1], _hq); m.position.copy(_hp).add(_hq).multiplyScalar(.5); _hq.sub(_hp); m.scale.y = Math.max(.01, _hq.length()); m.quaternion.setFromUnitVectors(UP, _hq.normalize()); }
    else if (m.userData.loop) followLoop(S, m.userData.loop);
    else if (m.userData.cuff) { S.bones['foot_' + m.userData.cuff].getWorldPosition(_hp); S.bones['shin_' + m.userData.cuff].getWorldPosition(_hw).sub(_hp).normalize(); m.quaternion.setFromUnitVectors(UP, _hw); m.position.copy(_hp).addScaledVector(_hw, .085); }
    else if (m.userData.at) { spot(S, m.userData.at[0], _hp); const o = m.userData.at[1] || [0, 0, 0]; m.position.set(_hp.x + o[0], _hp.y + o[1], _hp.z + o[2]); }
  }
}
function followHands(S, soft) {   // soft : entre deux figures, les mains ne sont pas forcées, les accessoires suivent seulement
  if (!soft) { gripPole(S); gripBars(S); } followLinks(S);
  const wg = S.props.children.find(o => o.visible && o.name === 'wheelH');
  if (wg) {   // roue à abdos : les mains tiennent l'axe, de part et d'autre de la roue
    spot(S, 'hand_r', _hp); spot(S, 'hand_l', _hq); const two = S.grip.length > 1; if (!two) _hq.copy(_hp);
    const ramp = S.props.children.some(o => o.visible && o.name === 'ramp'), hy = (_hp.y + _hq.y) / 2, hz = (_hp.z + _hq.z) / 2; let wy = .09, wz = hz;
    for (let k = 0; k < 3; k++) { wz = hz + Math.sqrt(Math.max(0, REACH.bar ** 2 - (hy - wy) ** 2)); if (ramp) wy = .09 + Math.max(0, Math.tan(.16) * (wz - .25)); }   // l'axe est devant le poignet : le bras reste tendu
    wg.position.set(0, wy, wz);
    if (!soft) for (const s of two ? ['r', 'l'] : ['r']) {
      const m = s === 'r' ? 1 : -1, at = new THREE.Vector3(-m * .092, wg.position.y, wg.position.z), e = S.bones['hand_' + s].getWorldPosition(new THREE.Vector3()).sub(at).setX(0).normalize();
      reachTo(S, s, e.multiplyScalar(REACH.bar).add(at)); holdAcross(S, s, _ba.set(1, 0, 0), at, GRIPS.bar, _k2.set(m, 0, 0)); wrapHand(S, s, FIST.ring);
    }
  }
  const g = S.props.children.find(o => o.visible && ['ringsH', 'ringsT', 'ringH1'].includes(o.name)); if (!g) return;
  if (!soft) { curlFingers(S); g.traverse(h => h.userData.side && straightWrist(S, h.userData.side)); } S.model.updateMatrixWorld(true);
  g.traverse(h => {
    if (!h.userData.side) return;
    // la barre de l'anneau passe dans le poing, le long de la ligne des articulations ; l'anneau tourne dans son plan vertical pour que ce soit bien là que la main le tienne
    const side = h.userData.side; S.bones['hand_' + side].localToWorld(_hp.set(side === 'r' ? GRIP[0] : -GRIP[0], GRIP[1], GRIP[2]));
    S.bones['index_01_' + side].getWorldPosition(_hq); S.bones['little_01_' + side].getWorldPosition(_k).sub(_hq).normalize();
    const tilt = Math.max(-.9, Math.min(.9, _k.y)), flat = Math.hypot(_k.x, _k.z) || 1, up = Math.sqrt(1 - tilt * tilt);
    const cy = _hp.y + .104 * up, top = Math.max(_hp.y + .45, 3.0);
    h.position.set(_hp.x - .104 * tilt * _k.x / flat, cy, _hp.z - .104 * tilt * _k.z / flat); h.rotation.y = Math.atan2(_k.x, _k.z);
    h.userData.strap.scale.y = top - cy - .104; h.userData.strap.position.y = (top - cy - .104) / 2 + .104;
  });
}

// Réécrit la palette : gris neutre par couche, puis les muscles du mouvement en rouge (principaux) et orange (secondaires).
const DEFAULT = { 0: [206, 218, 236], 1: [104, 130, 178], 2: [170, 190, 222], 3: [104, 130, 178] };
const PRIM = [226, 40, 34], SEC = [242, 144, 40];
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

// Entre deux images, on suit une courbe (Catmull-Rom) qui tient compte des images voisines : la vitesse ne change jamais d'un coup.
// (Le slerp de three.js, lui, se fige quand l'angle est minuscule : le corps avançait par saccades.)
const _w = [0, 0, 0, 0], _o = [0, 0, 0, 0];
function curve(out, a, b, c, d, n) {
  for (let i = 0; i < n; i++) out[i] = 0;
  [a, b, c, d].forEach((k, j) => { let s = _w[j]; if (n === 4 && k[0] * b[0] + k[1] * b[1] + k[2] * b[2] + k[3] * b[3] < 0) s = -s; for (let i = 0; i < n; i++) out[i] += k[i] * s; });
  return out;
}
function applyClip(S, clip, t) {
  const N = clip.frames, pos = Math.min(Math.max(t, 0), clip.duration) * clip.fps, f = Math.min(Math.floor(pos), N - 1), u = Math.min(1, pos - f), at = clip.loop === false ? k => Math.min(N - 1, Math.max(0, k)) : k => (k + N) % N, e = at(f - 1), n = at(f + 1), m = at(f + 2);   // la dernière image rejoint la première, sauf mouvement à sens unique
  _w[0] = ((2 - u) * u - 1) * u / 2; _w[1] = ((3 * u - 5) * u * u + 2) / 2; _w[2] = ((4 - 3 * u) * u + 1) * u / 2; _w[3] = (u - 1) * u * u / 2;
  for (const [j, qs] of Object.entries(clip.rotations)) S.bones[j]?.quaternion.fromArray(curve(_o, qs[e], qs[f], qs[n], qs[m], 4)).normalize();
  const r = clip.rootTranslation; curve(_o, r[e], r[f], r[n], r[m], 3);
  S.bones.root.position.set(S.restRoot.x + _o[0], S.restRoot.y + _o[1], S.restRoot.z + _o[2]);
}
// Négative : seule la descente est jouée (phases neg = [haut, bas] de l'animation), pause en bas, fondu, puis on repart d'en haut.
const NEG = { top: .7, down: 3.6, low: .5, fade: .28 };
// Mouvement à sens unique (once = durée en secondes) : même principe, l'animation est jouée du début à la fin, fondu, puis elle recommence.
const range = mv => mv.neg || (mv.once ? [0, .999] : null);
export const START = mv => { const r = range(mv), k = mv.at ?? .45; return r ? (r[0] + (r[1] - r[0]) * k) % 1 : k; };   // instant montré par l'icône et au départ (at)
// `begin` : on part du début du mouvement (from : début réel, si ce n'est pas la première image) plutôt que de la pose de l'icône.
function clock(mv, clip, t, begin = false) {
  const d = clip.duration, r = range(mv), k = begin && !mv.hold ? mv.from ?? 0 : mv.at ?? .45; if (!r) return { t: (t + d * k) % d, o: 1 };
  const { low, fade } = NEG, top = mv.once ? .35 : NEG.top, down = mv.once || NEG.down, T = top + down + low + fade, x = (t + (begin ? fade : top + down * k)) % T, u = Math.max(0, Math.min(1, (x - top) / down));
  return { t: (r[0] + (r[1] - r[0]) * u) % 1 * d, o: Math.max(0, Math.min(1, x / fade, (T - x) / fade)) };
}
const fadeTo = (el, o) => { const v = o < 1 ? o.toFixed(2) : ''; if (el.style.opacity !== v) el.style.opacity = v; };
function applyPose(S, pose) {
  for (const [j, q] of Object.entries(pose.rotations)) S.bones[j]?.quaternion.fromArray(q);
  S.bones.root.position.set(S.restRoot.x + pose.rootTranslation[0], S.restRoot.y + pose.rootTranslation[1], S.restRoot.z + pose.rootTranslation[2]);
}

function resize() {
  const { renderer, camera, host } = st; if (!host) return;
  const w = host.clientWidth, h = host.clientHeight;
  const c = renderer.domElement, k = renderer.getPixelRatio(); if (c.width !== Math.floor(w * k) || c.height !== Math.floor(h * k)) renderer.setSize(w, h, false);   // changer la taille efface l'image : seulement si besoin
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
// Plein écran : la toile occupe tout l'écran d'un coup, et c'est le cadrage qui glisse de la scène (`stage` px de haut) à l'écran entier.
const EXPAND = .42;
export function expand(on, stage, done) {
  const s = st; if (!s?.host) return;
  s.panT = [0, 0]; s.zoomT = 1;
  s.wide = { u: s.wide?.u ?? (on ? 0 : 1), to: on ? 1 : 0, stage, reach: s.wide?.reach, tall: s.wide?.tall, done };
  resize(); redraw();
}
export const shrink = () => { if (!st?.wide) return; st.wide = null; resize(); if (st.raf) redraw(); };   // retour immédiat (la fiche se ferme)
// Recul qui fait tenir le corps entier dans l'écran, quel que soit le côté d'où on le regarde.
function wideFit(S, r, dt) {
  const f = S.wide; f.u = f.to ? Math.min(1, f.u + dt / EXPAND) : Math.max(0, f.u - dt / EXPAND);
  if (!f.to && !f.u) { const end = f.done; S.wide = null; end?.(); resize(); return r; }
  const w = S.host.clientWidth, H = S.host.clientHeight, t = 2 * Math.tan(S.camera.fov * Math.PI / 360);
  let reach = 0, tall = 0; for (const n of [...FOCUS_BONES, 'toes_r', 'toes_l']) { const p = S.bones[n].getWorldPosition(_p2); reach = Math.max(reach, Math.hypot(p.x - S.focus.x, p.z - S.focus.z)); tall = Math.max(tall, Math.abs(p.y - S.focus.y) + (n === 'head' ? .26 : .12)); }
  // le cadre s'élargit vite et se resserre lentement : il ne suit pas chaque répétition
  const hold = (k, v) => { f[k] = f[k] ? f[k] + (v - f[k]) * (v > f[k] ? .2 : .003) : v; }; hold('reach', reach); hold('tall', tall);
  const full = Math.max(2 * (f.tall + .06) / t, 2 * (f.reach + .14) / (t * w / H)) / S.zoom;
  const e = f.u * f.u * f.u * (f.u * (f.u * 6 - 15) + 10), h = f.h = f.stage + (H - f.stage) * e, scale = (f.stage / r) ** (1 - e) * (H / full) ** e;
  S.camera.aspect = w / h; return h / scale;
}
// Scintillement : les muscles principaux respirent doucement vers le blanc ; le muscle choisi bat plus fort, sans jamais perdre sa couleur.
const WHITE = [255, 255, 255], mixc = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
function pulse(S, t) {
  if (!S.panel && !S.mf) return;
  const breath = .5 + .5 * Math.sin(t * 3), flash = .5 + .5 * Math.sin(t * 6.5);
  for (const [c, col] of Object.entries(S.roleCol)) {
    if (S.mf && S.mf.cells.has(+c)) paintCell(S, +c, mixc(col, WHITE, .5 * flash));
    else if (col === PRIM && !S.mf) paintCell(S, +c, mixc(col, WHITE, .3 * breath));
    else if (S.mf) paintCell(S, +c, mixc(col, DEFAULT[1], S.mf.whole.has(+c) ? .42 : .85));   // le reste du même muscle garde sa couleur en plus doux, les autres s'effacent
    else paintCell(S, +c, col);
  }
  S.palette.needsUpdate = true;
}
// Centre du muscle : la moyenne de ses points est ramenée une fois pour toutes à un point pondéré par os (même résultat que de
// déformer chaque point), ce qui permet de la suivre à chaque image sans saccade.
const _v = new THREE.Vector3(), _v4 = new THREE.Vector4(), _m4 = new THREE.Matrix4();
function boneCentre(S, sample) {
  const g = S.mesh.geometry.attributes, sk = S.mesh.skeleton, by = new Map();
  for (const i of sample) {
    _v.fromBufferAttribute(g.position, i).applyMatrix4(S.mesh.bindMatrix);
    for (let j = 0; j < 4; j++) {
      const w = g.skinWeight.getComponent(i, j) / sample.length; if (!w) continue; const b = g.skinIndex.getComponent(i, j);
      const q = by.get(b) || by.set(b, new THREE.Vector4(0, 0, 0, 0)).get(b); q.x += _v.x * w; q.y += _v.y * w; q.z += _v.z * w; q.w += w;
    }
  }
  return [...by].map(([b, q]) => [sk.bones[b], q.applyMatrix4(sk.boneInverses[b])]);
}
function muscleCentre(S, m) {
  m.c.set(0, 0, 0);
  for (const [bone, q] of m.by) { _v4.copy(q).applyMatrix4(bone.matrixWorld); m.c.x += _v4.x; m.c.y += _v4.y; m.c.z += _v4.z; }
  m.c.applyMatrix4(_m4.multiplyMatrices(S.mesh.matrixWorld, S.mesh.bindMatrixInverse));
}
// Angle d'où un muscle se voit le mieux, pour chaque direction possible (tout autour, du dessous au dessus) et à trois moments du
// mouvement : on additionne les facettes du muscle tournées vers la caméra et que rien du corps ne cache (profondeur sur une petite grille).
const PITCHES = [-1.25, -.85, -.45, -.1, .17, .5, .85, 1.25], YAWS = 16, GRID = 60, SPAN = 2.4;
function facets(S, cells, K = 260) {   // facettes du muscle tirées régulièrement selon leur surface
  const geo = S.mesh.geometry, ix = geo.index, pos = geo.attributes.position, n = (ix ? ix.count : pos.count) / 3, at = i => ix ? ix.getX(i) : i, all = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let sum = 0;
  for (let t = 0; t < n; t++) { const i = at(t * 3); if (cells && !cells.has(S.vCell[i])) continue; const j = at(t * 3 + 1), k = at(t * 3 + 2); a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, j).sub(a); c.fromBufferAttribute(pos, k).sub(a); sum += b.cross(c).length(); all.push([i, j, k, sum]); }
  const out = []; let q = 0; for (const f of all) if (f[3] >= (q + .5) / K * sum) { out.push(f); while (f[3] >= (q + .5) / K * sum) q++; f[4] = q; }
  let prev = 0; for (const f of out) { const w = f[4] - prev; prev = f[4]; f[4] = w; }
  return out;
}
// Le calcul est découpé (yield) et avance de quelques millisecondes par image : toucher un muscle ne fige jamais le mouvement.
function* bestView(S, cells) {
  const skin = S.skinF ||= facets(S, null, 4200), clip = S.cur.clipData, F = facets(S, cells), score = new Float64Array(YAWS * PITCHES.length), depth = new Float32Array(GRID * GRID);
  const body = [], fac = [], vp = i => S.mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(S.mesh.matrixWorld);
  for (const ph of clip ? [.08, .3, .52] : [0]) {
    const pose = () => { if (clip) { applyClip(S, clip, clip.duration * ph); S.model.updateMatrixWorld(true); } followHands(S); S.model.updateMatrixWorld(true); };   // à refaire à chaque reprise : l'image affichée a bougé le corps entre-temps
    let n = 0; pose();
    const c = new THREE.Vector3(); body.length = fac.length = 0;
    for (const [i, j, k] of skin) { if (cells.has(S.vCell[i])) continue; const v = vp(i).add(vp(j)).add(vp(k)).divideScalar(3); body.push(v); c.add(v); if (++n % 150 === 0) { yield; pose(); } }
    c.divideScalar(body.length); body.forEach(v => v.sub(c));
    for (const [i, j, k, , w] of F) { const a = vp(i), b = vp(j), d = vp(k), m = a.clone().add(b).add(d).divideScalar(3).sub(c); fac.push([m, b.sub(a).cross(d.sub(a)).normalize(), w]); if (++n % 150 === 0) { yield; pose(); } }
    for (let v = 0; v < score.length; v++) {
      if (v % 8 === 0) yield;
      const a = (v % YAWS) / YAWS * 2 * Math.PI, e = PITCHES[Math.floor(v / YAWS)], sa = Math.sin(a), ca = Math.cos(a), se = Math.sin(e), ce = Math.cos(e);
      const cell = p => { const i = Math.round(((p.x * ca - p.z * sa) / SPAN + .5) * GRID), j = Math.round(((p.y * ce - (p.x * sa + p.z * ca) * se) / SPAN + .5) * GRID); return i < 0 || j < 0 || i >= GRID || j >= GRID ? -1 : j * GRID + i; };
      const away = p => (p.x * sa + p.z * ca) * ce + p.y * se;
      depth.fill(-9);
      for (const p of body) { const g = cell(p); if (g >= 0) depth[g] = Math.max(depth[g], away(p)); }
      for (const [p, nrm, w] of fac) { const f = away(nrm); if (f < .15) continue; const g = cell(p); if (g < 0 || depth[g] > away(p) + .015) continue; score[v] += f * w; }
    }
  }
  return score;
}
function pickView(S, score) {
  // à visibilité proche, on préfère l'angle qui fait le moins tourner et le moins basculer la caméra
  let best = -1, view = { yaw: S.yaw, pitch: PITCH };
  score.forEach((s, v) => {
    const a = (v % YAWS) / YAWS * 2 * Math.PI, e = PITCHES[Math.floor(v / YAWS)], turn = Math.abs(Math.atan2(Math.sin(a - S.yaw), Math.cos(a - S.yaw)));
    const k = s * (1 - .1 * turn / Math.PI) * (1 - .12 * Math.abs(e - PITCH));
    if (k > best) { best = k; view = { yaw: a, pitch: e }; }
  });
  return view;
}
// Décalage de l'image vers la droite, en pixels : figure entière, puis gros plan sur un muscle.
export const setShift = (whole, close) => { if (st) st.shiftT = [whole, close]; };
function zones(S, key) {   // le muscle entier, et la partie qui travaille sur ce mouvement
  const whole = new Set((GROUPS_OF[key] || []).flatMap(g => S.meta.groups[g] || [])), cells = new Set(cellsOf(S.id, key) || whole);
  for (const set of [whole, cells]) for (const p of S.meta.patches) if ([p.covering, ...p.deep].some(x => set.has(x))) set.add(p.cell);
  return [whole, cells];
}
// Angles des muscles, préparés quelques millisecondes par image dès que les noms s'affichent ; celui qu'on touche passe en premier.
function findViews(S) {
  const V = S.views, want = S.mf && !S.mf.view ? S.mf.key : null; if (!V || (!want && !S.panel)) return;
  if (want && V.score[want]) { S.mf.view = pickView(S, V.score[want]); return; }
  const key = want || V.todo.find(k => !V.score[k]); if (!key) return;
  const run = V.run[key] ||= bestView(S, zones(S, key)[1]), lim = performance.now() + (want ? 8 : 3);
  do { const r = run.next(); if (r.done) { V.score[key] = r.value; delete V.run[key]; if (want) S.mf.view = pickView(S, r.value); return; } } while (performance.now() < lim);
}
// Met un muscle en avant (même touche = le relâcher) : la caméra tourne vers lui, zoome et il scintille.
export function focusMuscle(key) {
  const S = st; if (!S || !S.host) return;
  if (!key || (S.mf && S.mf.key === key)) { S.mf = null; paint(S, S.id, true); S.host.dispatchEvent(new CustomEvent('musclefocus', { detail: null })); return; }
  const [whole, cells] = zones(S, key);
  const idx = []; for (let i = 0; i < S.vCell.length; i++) if (cells.has(S.vCell[i])) idx.push(i);
  const step = Math.max(1, Math.floor(idx.length / 300)), sample = idx.filter((_, i) => i % step === 0);
  if (!S.touched) { S.yaw += Math.sin(S.time * .4) * .6; S.touched = true; }
  S.mf = { key, cells, whole, c: new THREE.Vector3(), free: false, k: 0, by: boneCentre(S, sample), view: null };
  S.pitchT = null;
  S.host.dispatchEvent(new CustomEvent('musclefocus', { detail: key }));
}
// Prépare tout avant la première fiche : modèle, textures et programmes de la carte graphique.
export async function warm() {
  const s = await init(); if (s.host) return;
  await pause(); s.model.updateMatrixWorld(true);
  await s.renderer.compileAsync(s.scene, s.camera).catch(() => {});
  await pause(); s.skinF ||= facets(s, null, 4200);
  if (!s.host) { s.renderer.setSize(8, 8, false); s.camera.position.set(0, 1, 4); s.camera.lookAt(0, 1, 0); s.renderer.render(s.scene, s.camera); }
}
export const prefetchClip = c => { loadClip(c).catch(() => {}); };
export const prefetch = id => { const c = MOVE3D[id]?.clip; if (c) loadClip(c).catch(() => {}); };
// Copie de l'image affichée, avec la place qu'y occupe la figure (en fractions) : c'est elle qui vole entre le rond et la scène.
export function snapshot() {
  if (!st?.host || !st.cur) return null;
  st.renderer.render(st.scene, st.camera);
  const src = st.renderer.domElement, c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
  const w = 96, h = Math.max(1, Math.round(96 * src.height / src.width)), m = document.createElement('canvas'); m.width = w; m.height = h;
  const x = m.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 40) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  const px = []; for (const n of [...FOCUS_BONES, 'forearm_r', 'forearm_l', 'shin_r', 'shin_l']) px.push((st.bones[n].getWorldPosition(_p2).project(st.camera).x + 1) / 2);   // le corps seul, sans l'agrès
  const b0 = Math.min(...px) - .04, b1 = Math.max(...px) + .04;
  return { canvas: c, view: src, shift: st.shift, body: [b0, 0, b1 - b0], box: x1 < 0 ? [0, 0, 1, 1] : [x0 / w, y0 / h, (x1 + 1 - x0) / w, (y1 + 1 - y0) / h] };
}
// Passage d'une figure à l'autre : le corps glisse de la pose affichée vers la première pose de la suivante, avec la caméra et les couleurs.
const GLIDE = .75;
function capture(S) {   // tout ce qui est à l'écran à cet instant
  const q = {}; for (const [n, b] of Object.entries(S.bones)) q[n] = b.quaternion.clone();
  return { q, root: S.bones.root.position.clone(), yaw: S.yaw + (S.touched ? 0 : Math.sin(S.time * .4) * .6), pitch: S.pitch, zoom: S.zoom, shift: S.shift, pan: [...S.pan], focus: S.focus?.clone(), span: S.span, prop: S.cur.mv.prop || '', ink: S.data.slice(), t: 0 };
}
function glide(S, dt) {
  const g = S.glide; g.t = Math.min(1, g.t + dt / GLIDE); const u = g.t, e = u * u * u * (u * (u * 6 - 15) + 10), same = g.prop === (S.cur.mv.prop || '');
  // pose d'arrivée, mains comprises
  Object.values(S.bones).forEach(b => b.quaternion.identity()); S.bones.root.position.copy(S.restRoot);
  if (S.cur.clipData) applyClip(S, S.cur.clipData, clock(S.cur.mv, S.cur.clipData, g.keep ? S.time : 0, S.begin).t); else applyPose(S, S.meta.poses[S.cur.mv.pose]);
  showProp(S, S.cur.mv.prop, S.cur.mv); S.model.updateMatrixWorld(true); followHands(S);
  for (const [n, b] of Object.entries(S.bones)) b.quaternion.slerpQuaternions(g.q[n], _q.copy(b.quaternion), e);
  S.bones.root.position.lerpVectors(g.root, _p2.copy(S.bones.root.position), e);
  // l'ancien agrès s'efface, puis le nouveau apparaît ; le même agrès reste en place
  if (!same) { showProp(S, u < .4 ? g.prop : S.cur.mv.prop, S.cur.mv); fadeProps(S, u < .4 ? 1 - u / .4 : (u - .4) / .6); }
  S.model.updateMatrixWorld(true); followHands(S, true);
  const turn = Math.atan2(Math.sin(g.to - g.yaw), Math.cos(g.to - g.yaw)); if (!S.touched) S.yaw = g.yaw + turn * e; if (!g.keep) S.pitch = g.pitch + (PITCH - g.pitch) * e;
  for (let i = 0; i < S.data.length; i++) S.data[i] = g.ink[i] + (g.goal[i] - g.ink[i]) * e; S.palette.needsUpdate = true;
  if (u === 1) { S.glide = null; fadeProps(S, 1); }
}
const _p2 = new THREE.Vector3();
// Lance la fête : `grand` pour un skill maîtrisé (métal poli et tour complet), `wait` le temps que la lumière monte jusqu'à la figure.
export function celebrate(grand, wait = 0) {
  const S = st; if (!S?.host || !S.cur) return;
  const low = ['foot_l', 'foot_r', 'hand_l', 'hand_r'].map(n => S.bones[n].getWorldPosition(new THREE.Vector3())).sort((a, b) => a.y - b.y)[0];
  FETE.o.value.copy(low); S.fete = { t: -wait, grand };
  S.host.querySelector('.bloom')?.remove();
  const b = document.createElement('canvas'); b.className = 'bloom'; b.setAttribute('aria-hidden', 'true'); S.host.append(b); S.fete.bloom = b; S.fete.cx = b.getContext('2d');
}
const endFete = S => { if (!S.fete) return; S.fete.bloom.remove(); S.fete = null; FETE.f.value.set(0, 0, 0, 0); };
const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
// Avance la fête ; renvoie la rotation et le rapprochement à ajouter à la caméra.
function fete(S, dt) {
  const F = S.fete; if (!F) return [0, 1];
  F.t += dt; const t = Math.max(0, F.t), T = F.grand ? 3.4 : 1.25; if (t >= T) { endFete(S); return [0, 1]; }
  const r1 = 2.7 * (F.grand ? 1 - (1 - Math.min(1, t / 1.5)) ** 1.6 : Math.min(1, t / 1.15)), back = F.grand ? 2.7 * ease((t - 2.3) / 1) : 0;
  // au retour, un second front rend sa matière au corps
  FETE.f.value.set(r1, back, F.t < 0 ? 0 : F.grand ? 1 : .85, F.grand && F.t > 0 ? 1 : 0);
  F.look = F.t < 0 ? 0 : Math.sin(Math.PI * Math.min(1, t / T)) ** .6;
  // tour complet, sauf avec un mur ou une caisse qui passerait devant la figure : simple balancement
  const turn = /wall|box/i.test(S.cur.mv.prop || '') ? .5 * Math.sin(2 * Math.PI * ease(t / 3.2)) : 2 * Math.PI * ease(t / 3.1);
  return F.grand ? [turn, 1 - .1 * F.look] : [0, 1 + .03 * F.look];
}
// Halo : l'image du corps, réduite puis floutée en CSS par-dessus, fait rayonner les parties les plus claires.
function halo(S) {
  const F = S.fete; if (!F) return; const w = 200, h = Math.round(200 * S.host.clientHeight / S.host.clientWidth);
  if (F.bloom.width !== w || F.bloom.height !== h) { F.bloom.width = w; F.bloom.height = h; }
  F.cx.clearRect(0, 0, w, h); F.cx.drawImage(S.renderer.domElement, 0, 0, w, h); F.bloom.style.opacity = (F.look * .85).toFixed(2);
}
// Le mouvement part de son début, tout de suite : l'image de l'icône se fond par-dessus (voir flyIn), le corps ne « rembobine » jamais.
export const release = () => {
  if (!st?.hold) return; st.hold = false; st.begin = true; st.time = 0; st.rate = 1; st.focus = null; redraw();
};
const redraw = () => { cancelAnimationFrame(st.raf); st.t0 = performance.now(); frame(st.t0); };
// Pendant l'ouverture, l'image vivante est posée dans la figure qui grandit ; `home` la remet à sa place dans la fiche.
export const lend = el => { el.prepend(st.renderer.domElement); };
export const home = () => { const c = st?.renderer?.domElement; if (!st?.host || !c || c.parentNode === st.host) return; st.host.appendChild(c); if (st.raf) redraw(); };
const FOCUS_BONES = ['head', 'pelvis', 'hand_r', 'hand_l', 'foot_r', 'foot_l'];
const PITCH = .17;
function frame(now) {
  if (!st.host || !st.cur) return;
  if (document.body.dataset.photos) { st.t0 = now; st.raf = requestAnimationFrame(frame); return; }   // photos à l'écran ou en préparation : la figure attend
  // horloge propre à la scène : arrêtée pendant l'ouverture, puis elle accélère jusqu'à la vitesse normale
  const dt = Math.min(.1, Math.max(0, (now - st.t0) / 1000)), gliding = !!st.glide; st.t0 = now;
  if (st.glide) glide(st, dt);
  else if (!st.hold) { st.rate = Math.min(1, st.rate + dt / .7); st.time += dt * st.rate; }
  const m = st.cur, t = st.time;
  if (!gliding) findViews(st);
  if (gliding) fadeTo(st.renderer.domElement, 1);
  else if (m.clipData) { const c = clock(m.mv, m.clipData, t, st.begin); applyClip(st, m.clipData, c.t); fadeTo(st.renderer.domElement, c.o); } else fadeTo(st.renderer.domElement, 1);   // même départ que l'icône
  if (!gliding) { st.model.updateMatrixWorld(true); followHands(st); }
  // La caméra vise le centre du corps (tête, bassin, mains, pieds) ; légèrement amortie pour ne pas trembler.
  st.model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const n of FOCUS_BONES) box.expandByPoint(st.bones[n].getWorldPosition(new THREE.Vector3()));
  // l'os de la tête est à la base du crâne : on ajoute le crâne pour ne jamais le couper
  const hd = st.bones.head.getWorldPosition(new THREE.Vector3()), up = hd.clone().sub(st.bones.neck_01.getWorldPosition(new THREE.Vector3())).normalize(); box.expandByPoint(hd.addScaledVector(up, .24));
  const pv = box.getCenter(new THREE.Vector3());
  const span = box.max.y - box.min.y + .24;   // hauteur à cadrer (debout ou couché)
  const fresh = !st.focus;
  if (fresh) { st.focus = pv.clone(); st.span = span; } else { const k = gliding ? .3 : .12; st.focus.lerp(pv, k); st.span += (span - st.span) * k; }
  const fx = st.focus.x, fy = Math.max(.3, st.focus.y), fz = st.focus.z;
  // point visé : le corps, ou le muscle choisi ; en passant de l'un à l'autre, l'écart se résorbe en douceur
  // muscle choisi, changé ou relâché : rotation, zoom et recentrage partent ensemble, une fois l'angle connu, et arrivent ensemble
  const cam = st.mf ? (st.mf.view || st.mf.free ? st.mf : st.cam) : null;
  if (cam !== (st.cam || null)) {
    st.cam = cam; st.zoomT = cam ? 1.8 : 1; st.panT = [0, 0]; const to = cam ? cam.view : { yaw: st.yaw, pitch: PITCH };
    st.fly = { t: 0, yaw: st.yaw, pitch: st.pitch, zoom: st.zoom, shift: st.shift, pan: [...st.pan], turn: to && !cam?.free ? [Math.atan2(Math.sin(to.yaw - st.yaw), Math.cos(to.yaw - st.yaw)), to.pitch - st.pitch] : null };
  }
  const F = st.fly; let fe = 0; if (F) { F.t = Math.min(1, F.t + dt / .75); fe = F.t * F.t * F.t * (F.t * (F.t * 6 - 15) + 10); if (F.turn) { st.yaw = F.yaw + F.turn[0] * fe; st.pitch = F.pitch + F.turn[1] * fe; } }
  const L = st.look ||= { key: null, off: new THREE.Vector3(), at: new THREE.Vector3() }, key = cam ? cam.key : null;
  let lx = fx, ly = fy, lz = fz;
  const aimTo = c => { lx = fx + (c.x - fx) * .85; ly = fy + (c.y - fy) * .85; lz = fz + (c.z - fz) * .85; };
  if (cam) {
    muscleCentre(st, cam); aimTo(cam.c);
  } else if (st.pitchT != null) { st.pitch += (st.pitchT - st.pitch) * .1; if (Math.abs(st.pitchT - st.pitch) < .005) st.pitchT = null; }   // muscle relâché : la caméra revient à hauteur
  if (!fresh && L.key !== key) L.off.copy(L.at).sub(_v.set(lx, ly, lz)); else if (fresh) L.off.set(0, 0, 0);
  L.key = key; if (F) { F.off ||= L.off.clone(); L.off.copy(F.off).multiplyScalar(1 - fe); } else L.off.multiplyScalar(Math.exp(-dt * 7)); lx += L.off.x; ly += L.off.y; lz += L.off.z; L.at.set(lx, ly, lz);
  if (F) st.zoom = F.zoom + (st.zoomT - F.zoom) * fe; else st.zoom += (st.zoomT - st.zoom) * .14;
  pulse(st, t);
  const [spin, near] = fete(st, dt), a = st.yaw + spin + (st.touched ? 0 : Math.sin(t * .4) * .6), r0 = 2.55 * Math.max(1, 1.15 / (st.wide ? st.host.clientWidth / st.wide.stage : st.camera.aspect), st.span / 1.26) / st.zoom / near, r = st.wide ? wideFit(st, r0, dt) : r0;
  // hauteur de la caméra : libre au doigt, de l'aplomb du dessus à l'aplomb du dessous ; seule, elle reste au-dessus du sol
  const free = st.touched || st.glide || st.mf || st.pitchT != null, el = free ? st.pitch : Math.max(st.pitch, Math.asin(Math.max(-1, Math.min(0, (.08 - ly) / r))));
  st.camera.position.set(lx + Math.sin(a) * Math.cos(el) * r, ly + Math.sin(el) * r, lz + Math.cos(a) * Math.cos(el) * r);
  st.camera.up.set(-Math.sin(a) * Math.sin(el), Math.cos(el), -Math.cos(a) * Math.sin(el));   // reste défini même à la verticale
  st.camera.lookAt(lx, ly, lz);
  const sh = st.shiftT[cam ? 1 : 0]; if (F) { st.shift = F.shift + (sh - F.shift) * fe; st.pan = F.pan.map((p, i) => p + (st.panT[i] - p) * fe); if (F.t === 1) st.fly = null; }
  else { st.shift += (sh - st.shift) * .16; st.pan = st.pan.map((p, i) => p + (st.panT[i] - p) * .16); }
  const ox = st.shift + st.pan[0], oy = st.pan[1] - (st.fete?.grand ? 24 * (st.fete.look || 0) : 0);   // pendant la fête, la figure remonte pour laisser la place au mot
 
  if (st.wide) st.camera.setViewOffset(st.host.clientWidth, st.wide.h, -ox, -oy, st.host.clientWidth, st.host.clientHeight);
  else if (Math.abs(ox) > .3 || Math.abs(oy) > .3) { const w = st.host.clientWidth, h = st.host.clientHeight; st.camera.setViewOffset(w, h, -ox, -oy, w, h); } else if (st.camera.view?.enabled) st.camera.clearViewOffset();
  aim(st, a, free ? el - PITCH : 0);   // la lumière suit, le dessous est éclairé aussi
  st.renderer.render(st.scene, st.camera); halo(st);
  st.raf = requestAnimationFrame(frame);
  adapt(now);
}
// Fluidité : si les images prennent trop de temps, on baisse la définition par paliers (3 → 2 → 1,5), puis on retire le vernis.
let last = 0, slow = 0, seen = 0;
function adapt(now) {
  const dt = now - last; last = now; if (dt > 400) { slow = seen = 0; return; }
  seen++; if (dt > 26) slow++;
  if (seen < 60) return;
  if (slow > 30) {
    const r = st.renderer.getPixelRatio();
    if (r > 1.5) { st.renderer.setPixelRatio(r > 2 ? 2 : 1.5); resize(); }
    else if (st.mesh.material.clearcoat) { st.mesh.material.clearcoat = 0; st.mesh.material.needsUpdate = true; }
  }
  slow = seen = 0;
}

export function stop() { if (st) { home(); endFete(st); cancelAnimationFrame(st.raf); st.raf = 0; } }

// Monte la visionneuse dans `host` pour la compétence `id`. Renvoie false si pas de version 3D.
// Affiche ou cache les noms des muscles : toucher sur le modèle, ou bouton « Muscles » de la fiche.
export function togglePanel() {
  const s = st; if (!s?.host || !s.cur) return;
  s.panel = !s.panel; s.host.dispatchEvent(new CustomEvent('muscledetail', { detail: s.panel }));
  if (!s.panel) { if (s.mf) focusMuscle(null); paint(s, s.id, true); }
}
export async function show(host, id, hold = false, smooth = false, alt = null, keep = false) {   // alt : variante de prise ou de matériel ; keep : la vue et le moment du mouvement restent les mêmes
  const mv = alt || MOVE3D[id]; if (!mv) return false;
  // une figure est déjà à l'écran : elle passe tout de suite dans la nouvelle fiche et continue de bouger pendant le chargement
  const on = smooth && !hold && st?.raf && st.cur && st.host, turn = st ? st.turn = (st.turn || 0) + 1 : 0;
  if (on) { host.classList.add('cont'); host.classList.remove('loading'); st.host = host; host.appendChild(st.renderer.domElement); resize(); } else host.classList.add('loading');
  let s;
  try { s = await init(); } catch (e) { console.warn('3D indisponible', e); host.hidden = true; return false; }
  const clipData = mv.clip ? await loadClip(mv.clip).catch(() => null) : null;
  if (!host.isConnected || (turn && s.turn !== turn)) return false;
  const view = keep && on ? { yaw: s.yaw, pitch: s.pitch, zoom: s.zoom, zoomT: s.zoomT, pan: [...s.pan], panT: [...s.panT], touched: s.touched, time: s.time, begin: s.begin, d: s.cur.clipData?.duration, mf: !!s.mf } : null;
  const was = on ? capture(s) : null, again = on && s.id === id && s.cur.mv === mv;
  cancelAnimationFrame(s.raf); if (!again) endFete(s); s.glide = null; fadeProps(s, 1);
  Object.values(s.bones).forEach(b => b.quaternion.identity());
  s.bones.root.position.copy(s.restRoot);
  if (mv.pose) applyPose(s, s.meta.poses[mv.pose]);
  showProp(s, mv.prop, mv);
  s.id = id; s.panel = false; s.mf = s.cam = s.fly = null; s.views = { todo: (MUSCLES_OF[id] || []).flat(), score: {}, run: {} }; s.zoom = s.zoomT = 1; paint(s, id, true);
  host.dispatchEvent(new CustomEvent('muscledetail', { detail: false }));
  s.focus = null; s.cur = { clipData, mv }; s.host = host; s.touched = false; s.yaw = mv.yaw ?? 1; s.pitch = PITCH; s.pitchT = null; s.shift = 0; s.shiftT = [0, 0]; s.pan = [0, 0]; s.panT = [0, 0]; s.camera.clearViewOffset();
  host.appendChild(s.renderer.domElement);
  s.renderer.domElement.className = 'v3d-canvas';
  resize();
  if (was) {
    Object.assign(s, { zoom: was.zoom, shift: was.shift, pan: was.pan, focus: was.focus || null, span: was.span });
    if (view) {   // même angle, même zoom, même cadrage, même instant
      const sway = t => view.touched ? 0 : Math.sin(t * .4) * .6, time = clipData && view.d ? view.time * clipData.duration / view.d : view.time;
      Object.assign(s, { pitch: view.pitch, zoomT: view.mf ? 1 : view.zoomT, pan: view.pan, panT: view.panT, touched: view.touched, time, begin: view.begin, yaw: view.yaw + sway(view.time) - sway(time) });
      s.glide = { ...was, yaw: s.yaw, to: s.yaw, keep: true, goal: s.data.slice() }; s.data.set(was.ink);
    } else if (!again) { s.glide = { ...was, to: s.yaw, goal: s.data.slice() }; s.data.set(was.ink); s.yaw = was.yaw; s.pitch = was.pitch; }
  }
  if (!host._bound) {
    host._bound = true;
    new ResizeObserver(() => resize()).observe(host);
    const ptr = new Map(); let moved = 0, pinch = 0, gesture = 0, mid = null;
    host.addEventListener('pointerdown', e => {
      ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); host.setPointerCapture(e.pointerId);
      if (ptr.size === 1) { moved = 0; gesture = 0; }
      if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); mid = [(a.x + b.x) / 2, (a.y + b.y) / 2]; gesture = 1; }
      if (!s.touched) { s.yaw += Math.sin(s.time * .4) * .6; s.touched = true; }
    });
    host.addEventListener('pointermove', e => {
      const p = ptr.get(e.pointerId); if (!p) return;
      if (ptr.size === 1 && gesture) { p.x = e.clientX; p.y = e.clientY; }   // un doigt levé avant l'autre ne fait pas tourner la figure
      else if (ptr.size === 1) { const dx = e.clientX - p.x, dy = e.clientY - p.y; moved += Math.abs(dx) + Math.abs(dy); s.yaw -= dx * .012; if (s.fly) s.fly.turn = null; s.pitchT = null; s.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, s.pitch + dy * .012)); if (s.mf && moved > 8) s.mf.free = true; p.x = e.clientX; p.y = e.clientY; }
      else if (ptr.size === 2) {
        s.fly = null; p.x = e.clientX; p.y = e.clientY; const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        const z = s.zoom; if (pinch) { s.zoomT = Math.min(3.2, Math.max(.8, s.zoomT * d / pinch)); s.zoom = s.zoomT; }
        // deux doigts : la figure suit leur milieu, et le zoom se fait autour de lui
        const r = host.getBoundingClientRect(), m = [(a.x + b.x) / 2, (a.y + b.y) / 2], k = pinch ? s.zoom / z : 1, c = [r.left + r.width / 2 + s.shift, r.top + r.height / 2], lim = [r.width * .45, r.height * .45];
        if (mid) s.pan = s.pan.map((v, i) => Math.max(-lim[i], Math.min(lim[i], m[i] - c[i] - (mid[i] - c[i] - v) * k)));
        s.panT = [...s.pan]; mid = m; pinch = d; gesture = 1;
      }
    });
    host.addEventListener('wheel', e => { e.preventDefault(); s.fly = null; s.zoomT = Math.min(3.2, Math.max(.8, s.zoomT * Math.exp(-e.deltaY * .0015))); }, { passive: false });
    const end = e => {
      const had = ptr.has(e.pointerId); ptr.delete(e.pointerId); if (ptr.size < 2) pinch = 0;
      if (had && !ptr.size && e.type === 'pointerup' && moved < 8 && !gesture) {
        togglePanel();
      }
    };
    host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
  }
  s.hold = hold; if (view) s.rate = .3; else if (!again) { s.begin = !hold; s.time = 0; s.rate = hold ? 0 : .3; } s.t0 = performance.now();
  frame(s.t0);   // première image tout de suite
  host.classList.remove('loading');
  return true;
}
// Petits modèles animés de la page Objectifs : le même modèle prend tour à tour chaque pose, et l'image est recopiée dans chaque carte.
let miniRun = 0;
function miniPose(S, m, t) {
  Object.values(S.bones).forEach(b => b.quaternion.identity()); S.bones.root.position.copy(S.restRoot);
  if (m.clip) applyClip(S, m.clip, t % m.clip.duration); else applyPose(S, S.meta.poses[m.mv.pose]);
  showProp(S, m.mv.prop, m.mv); S.model.updateMatrixWorld(true); followHands(S); S.model.updateMatrixWorld(true);
}
function miniBox(S, m) {   // place du corps vue par la caméra : centre et demi-taille
  const b = [9, -9, 9, -9, 9, -9], p = new THREE.Vector3(), add = () => m.axes.forEach((d, i) => { const v = p.dot(d); b[i * 2] = Math.min(b[i * 2], v); b[i * 2 + 1] = Math.max(b[i * 2 + 1], v); });
  S.bones.root.traverse(o => { if (o.isBone && o !== S.bones.root) { o.getWorldPosition(p); add(); } });
  const h = S.bones.head.getWorldPosition(new THREE.Vector3()); p.copy(h).sub(S.bones.neck_01.getWorldPosition(new THREE.Vector3())).normalize().multiplyScalar(.24).add(h); add();
  const at = new THREE.Vector3(); m.axes.forEach((d, i) => at.addScaledVector(d, (b[i * 2] + b[i * 2 + 1]) / 2));
  return { at, half: Math.max(b[1] - b[0], b[3] - b[2]) / 2 + .06, deep: (b[5] - b[4]) / 2 };
}
function miniFrame(S, m) {   // distance fixe, assez loin pour la pose la plus grande du mouvement
  const a = m.yaw = m.mv.yaw ?? 1.15, dir = new THREE.Vector3(Math.sin(a) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(a) * Math.cos(PITCH)), right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  m.axes = [right, dir.clone().cross(right), dir]; m.dist = 0;
  for (const ph of m.clip ? [0, .15, .3, .45, .6, .75, .9] : [0]) { miniPose(S, m, m.clip ? m.clip.duration * ph : 0); const b = miniBox(S, m); m.dist = Math.max(m.dist, b.half / Math.tan(Math.PI / 12) + b.deep); }
}
export async function minis(list) {
  const run = ++miniRun, S = await init();
  for (const m of list) { m.mv = MOVE3D[m.id]; m.clip = m.mv.clip ? await loadClip(m.mv.clip).catch(() => null) : null; }
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 50); let k = 0, idle = 0, before = 0;
  const tick = now => {
    if (run !== miniRun || !list.some(m => m.canvas.isConnected)) return;
    requestAnimationFrame(tick);
    if (S.raf) { idle = now; return; }   // une fiche est ouverte : le modèle lui est réservé
    if (now - idle < 450 || document.hidden) return;
    const seen = list.filter(m => { const r = m.canvas.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && (m.clip || !m.done); }); if (!seen.length) return;
    const quick = now - before < 24; before = now;
    for (let i = 0; i < Math.min(quick ? 2 : 1, seen.length); i++) {   // une ou deux cartes par image selon la fluidité
      const m = seen[k++ % seen.length]; if (!m.dist) miniFrame(S, m);
      const ck = m.clip ? clock(m.mv, m.clip, now / 1000) : { t: 0, o: 1 }; fadeTo(m.canvas, ck.o); miniPose(S, m, ck.t); paint(S, m.id, true);
      const css = m.canvas.clientWidth, R = S.renderer; R.setSize(css, css, false);
      const c = miniBox(S, m).at; m.at ? m.at.lerp(c, .3) : m.at = c; cam.position.copy(m.at).addScaledVector(m.axes[2], m.dist); cam.lookAt(m.at); aim(S, m.yaw); R.render(S.scene, cam);
      const src = R.domElement; if (m.canvas.width !== src.width) m.canvas.width = m.canvas.height = src.width;
      const x = m.canvas.getContext('2d'); x.clearRect(0, 0, src.width, src.width); x.drawImage(src, 0, 0);
      m.done = true; m.canvas.parentElement.classList.add('live');
    }
  };
  requestAnimationFrame(tick);
}
// Image fixe (fond transparent) d'un mouvement à l'instant t : sert d'icône. Muscles non colorés.
export async function renderStill(id, t, yaw = 1.15, size = 256) {
  const mv = MOVE3D[id], S = await init();
  const clip = mv.clip ? await loadClip(mv.clip) : null;
  Object.values(S.bones).forEach(b => b.quaternion.identity());
  S.bones.root.position.copy(S.restRoot);
  if (clip) applyClip(S, clip, t); else applyPose(S, S.meta.poses[mv.pose]);
  showProp(S, mv.prop, mv);
  paint(S, id, true);
  S.model.updateMatrixWorld(true); followHands(S);
  const box = new THREE.Box3(); S.bones.root.traverse(o => { if (o.isBone) box.expandByPoint(o.getWorldPosition(new THREE.Vector3())); });
  box.expandByScalar(.18); const c = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3()).length();
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size, false); r.setClearColor(0, 0);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 50), dist = d * 2;
  cam.position.set(c.x + Math.sin(yaw) * dist, c.y + d * .15, c.z + Math.cos(yaw) * dist); cam.lookAt(c);
  const floor = S.scene.children.filter(o => o.geometry && (o.geometry.type === 'CircleGeometry' || o.geometry.type === 'RingGeometry'));
  floor.forEach(o => { o.visible = false; });
  const env = S.scene.environment; S.scene.environment = studio(r); aim(S, yaw);
  r.render(S.scene, cam); S.scene.environment = env;
  floor.forEach(o => { o.visible = true; });
  const url = r.domElement.toDataURL('image/png'); r.dispose();
  return url;
}
export function _debug() { return st; }
