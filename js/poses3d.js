// Poses 3D : un mouvement est décrit par quelques paramètres (hauteur des mains, angle du corps…),
// puis un calcul de cinématique inverse place le squelette du mannequin à chaque image.
// Repère : x = vers l'avant du pratiquant, y = vers le haut, z = son côté droit (la caméra le voit de ce côté).

const T = (THREE) => ({
  V: THREE.Vector3, Q: THREE.Quaternion, M: THREE.Matrix4,
});

export function createRig(THREE, root) {
  const { V, Q, M } = T(THREE);
  const bones = {};
  root.traverse(o => { if (o.isBone) bones[o.name] = o; });
  root.updateMatrixWorld(true);
  const wp = n => new V().setFromMatrixPosition(bones[n].matrixWorld);
  const rest = {};
  Object.keys(bones).forEach(n => { rest[n] = { q: bones[n].quaternion.clone(), p: bones[n].position.clone() }; });
  const restW = {}; Object.keys(bones).forEach(n => { restW[n] = { p: wp(n), q: bones[n].getWorldQuaternion(new Q()) }; });
  const dist = (a, b) => restW[a].p.distanceTo(restW[b].p);
  const len = {
    arm: dist('upper_armR', 'forearmR'), fore: dist('forearmR', 'handR'),
    thigh: dist('thighR', 'shinR'), shin: dist('shinR', 'footR'), toe: dist('footR', 'toeR'),
    head: dist('spine004', 'spine005'),
  };
  const hipMid = restW.thighR.p.clone().add(restW.thighL.p).multiplyScalar(.5);
  len.torso = restW.spine004.p.distanceTo(hipMid);
  len.shoulderDrop = restW.spine004.p.y - restW.upper_armR.p.y;
  const finger = bones.f_middle01R ? 'f_middle01' : null;
  const tmp = { a: new V(), b: new V(), w: new V(), q1: new Q(), q2: new Q(), q3: new Q() };

  function reset() { Object.keys(bones).forEach(n => { bones[n].quaternion.copy(rest[n].q); bones[n].position.copy(rest[n].p); }); root.updateMatrixWorld(true); }

  // Fait tourner `bone` pour que `child` pointe vers `target` (rotation minimale, dans le repère monde).
  function aim(bone, child, target) {
    bone.updateWorldMatrix(true, true);
    tmp.a.setFromMatrixPosition(bone.matrixWorld); tmp.b.setFromMatrixPosition(child.matrixWorld);
    const cur = tmp.b.clone().sub(tmp.a).normalize(), want = target.clone().sub(tmp.a).normalize();
    if (cur.lengthSq() < 1e-8 || want.lengthSq() < 1e-8) return;
    tmp.q1.setFromUnitVectors(cur, want);
    bone.getWorldQuaternion(tmp.q2).premultiply(tmp.q1);
    bone.parent.getWorldQuaternion(tmp.q3).invert();
    bone.quaternion.copy(tmp.q3.multiply(tmp.q2));
    bone.updateWorldMatrix(false, true);
  }

  // Articulation intermédiaire (coude, genou) pour une chaîne à deux os, avec un indice de direction (`pole`).
  function twoBone(rootPos, target, l1, l2, pole) {
    const d = target.clone().sub(rootPos), full = d.length(), dist = Math.min(full, l1 + l2 - 1e-4);
    const dir = d.clone().normalize();
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
    const pp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
    if (pp.lengthSq() < 1e-6) pp.set(0, 1, 0).sub(dir.clone().multiplyScalar(dir.y));
    pp.normalize();
    return { joint: rootPos.clone().add(dir.clone().multiplyScalar(a)).add(pp.multiplyScalar(h)), end: rootPos.clone().add(dir.multiplyScalar(dist)) };
  }

  // pose : { hip: V (milieu des hanches), u: V (axe du tronc, des hanches vers les épaules), headDir: V,
  //          legs: { R|L: { ankle, knee, toe } }, arms: { R|L: { wrist, elbow, fingers } } }
  function apply(pose) {
    reset();
    const u = pose.u.clone().normalize(), f = new V(u.y, -u.x, 0).normalize(), s = new V().crossVectors(f, u);
    const Qd = new Q().setFromRotationMatrix(new M().makeBasis(f, u, s));
    const root0 = bones.spine;
    const wq = restW.spine.q.clone().premultiply(Qd);
    const pw = root0.parent.getWorldQuaternion(new Q()).invert();
    root0.quaternion.copy(pw.multiply(wq));
    const offset = hipMid.clone().sub(restW.spine.p).applyQuaternion(Qd);
    root0.position.copy(root0.parent.worldToLocal(pose.hip.clone().sub(offset)));
    root0.updateWorldMatrix(false, true);

    // Colonne : points alignés entre le bassin et la base du cou, selon les distances au repos.
    const N = pose.hip.clone().add(u.clone().multiplyScalar(len.torso));
    const y0 = restW.spine.p.y, y4 = restW.spine004.p.y;
    const chain = ['spine', 'spine001', 'spine002', 'spine003', 'spine004'];
    const base = new V().setFromMatrixPosition(root0.matrixWorld);
    for (let i = 0; i < chain.length - 1; i++) {
      const t = (restW[chain[i + 1]].p.y - y0) / (y4 - y0);
      aim(bones[chain[i]], bones[chain[i + 1]], base.clone().lerp(N, t));
    }
    const hd = pose.headDir.clone().normalize();
    aim(bones.spine004, bones.spine005, new V().setFromMatrixPosition(bones.spine004.matrixWorld).add(hd.multiplyScalar(len.head)));

    const sides = ['R', 'L'];
    sides.forEach(k => {
      const a = pose.arms[k]; if (!a) return;
      const sh = new V().setFromMatrixPosition(bones['upper_arm' + k].matrixWorld);
      const r = twoBone(sh, a.wrist, len.arm, len.fore, a.elbow);
      aim(bones['upper_arm' + k], bones['forearm' + k], r.joint);
      aim(bones['forearm' + k], bones['hand' + k], r.end);
      if (finger && a.fingers) {
        const fb = bones[finger + k]; if (fb) aim(bones['hand' + k], fb, r.end.clone().add(a.fingers.clone().multiplyScalar(.12)));
      }
    });
    sides.forEach(k => {
      const l = pose.legs[k]; if (!l) return;
      const hp = new V().setFromMatrixPosition(bones['thigh' + k].matrixWorld);
      const r = twoBone(hp, l.ankle, len.thigh, len.shin, l.knee);
      aim(bones['thigh' + k], bones['shin' + k], r.joint);
      aim(bones['shin' + k], bones['foot' + k], r.end);
      if (l.toe) aim(bones['foot' + k], bones['toe' + k], r.end.clone().add(l.toe.clone().normalize().multiplyScalar(len.toe)));
    });
    root.updateMatrixWorld(true);
  }
  return { apply, len, bones, hipMid };
}

// ---------- Constructeurs de mouvements ----------
const ease = p => .5 - .5 * Math.cos(Math.PI * p);
// Va-et-vient avec une courte pause en haut et en bas : renvoie 0 (haut) -> 1 (bas) -> 0.
function cycle(t, period) {
  const x = (t % period) / period;
  if (x < .12) return 0;
  if (x < .5) return ease((x - .12) / .38);
  if (x < .62) return 1;
  return 1 - ease((x - .62) / .38);
}

export function makeMovements(THREE, rig) {
  const V = THREE.Vector3, L = rig.len;
  const REACH = (L.arm + L.fore) * .985;
  const BODY = L.thigh + L.shin + L.torso - L.shoulderDrop;     // cheville -> épaule le long du corps
  const v = (x, y, z = 0) => new V(x, y, z);

  // Gainage sur les mains : corps rigide pivotant sur les pieds.
  function plank({ handY = 0, handZ = .21, ankleY = .12, spread = .1, bottom = .2, elbow = v(-.2, 1, .6), lean = 0, off = false }) {
    const wristY = handY + .05;
    const sTop = wristY + Math.sqrt(Math.max(REACH * REACH - lean * lean, .01));
    const sinTop = Math.min(.999, (sTop - ankleY) / BODY);
    const xh = BODY * Math.cos(Math.asin(sinTop)) - lean;
    return p => {
      const sY = sTop + (wristY + bottom - sTop) * p;
      const th = Math.asin(Math.max(-.2, Math.min(.999, (sY - ankleY) / BODY)));
      const d = v(Math.cos(th), Math.sin(th));
      const A = v(0, ankleY);
      const hip = A.clone().add(d.clone().multiplyScalar(L.thigh + L.shin));
      const up = d.clone();
      const mk = z => ({ wrist: v(xh, wristY, z), elbow: v(elbow.x, elbow.y, elbow.z * Math.sign(z)), fingers: v(1, 0, 0) });
      const lg = z => ({ ankle: v(0, ankleY, z), knee: v(0, 1, 0), toe: off ? d : v(.35, -.94) });
      return {
        hip, u: up, headDir: d.clone().add(v(0, .35)),
        arms: { R: mk(handZ), L: mk(-handZ) }, legs: { R: lg(spread), L: lg(-spread) },
      };
    };
  }

  // Appui debout contre un mur.
  function wallPush() {
    const W = 1.2, wristY = 1.28;
    return p => {
      const reach = .56 - .33 * p;
      const sx = W - .03 - reach, sinp = Math.min(.95, sx / BODY), phi = Math.asin(sinp);
      const d = v(Math.sin(phi), Math.cos(phi));
      const A = v(0, .09);
      const hip = A.clone().add(d.clone().multiplyScalar(L.thigh + L.shin));
      const mk = z => ({ wrist: v(W - .03, wristY, z), elbow: v(-.3, .5, Math.sign(z) * .6), fingers: v(0, 1, 0) });
      const lg = z => ({ ankle: v(0, .09, z), knee: v(1, .2, 0), toe: v(1, -.35) });
      return { hip, u: d, headDir: d, arms: { R: mk(.2), L: mk(-.2) }, legs: { R: lg(.1), L: lg(-.1) } };
    };
  }

  // Pike push-up : mains et pieds au sol, bassin haut, tête qui descend entre les mains.
  function pike() {
    const xh = .88, wristY = .05;
    const circle = (c0, r0, c1, r1) => {                         // intersection de deux cercles, solution du haut
      const d = c1.clone().sub(c0), dd = d.length(), a = (r0 * r0 - r1 * r1 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(r0 * r0 - a * a, 0));
      const m = c0.clone().add(d.clone().multiplyScalar(a / dd));
      return m.add(v(-d.y / dd, d.x / dd).multiplyScalar(h));
    };
    return p => {
      const S = v(xh + .05 + .22 * p, wristY + REACH * .93 - (REACH * .93 - .3) * p);
      const A = v(0, .09);
      let H = circle(A, L.thigh + L.shin, S, L.torso - L.shoulderDrop);
      if (H.y < S.y) H = circle(S, L.torso - L.shoulderDrop, A, L.thigh + L.shin);
      const u = S.clone().sub(H).normalize();
      const mk = z => ({ wrist: v(xh, wristY, z), elbow: v(-.1, 1, Math.sign(z) * .7), fingers: v(1, 0, 0) });
      const lg = z => ({ ankle: v(0, .09, z), knee: v(.4, 1, 0), toe: v(1, -.3) });
      return { hip: H, u, headDir: u.clone().add(v(.3, -.5)), arms: { R: mk(.2), L: mk(-.2) }, legs: { R: lg(.1), L: lg(-.1) } };
    };
  }

  // Dips sur barres parallèles.
  function dip({ static: hold = false }) {
    const yb = 1.25, wristY = yb + .045;
    return p => {
      const reach = hold ? REACH : REACH - (REACH - .2) * p;
      const S = v(0, wristY + reach);
      const u = v(.1, 1).normalize();
      const N = S.clone().add(u.clone().multiplyScalar(L.shoulderDrop));
      const hip = N.clone().sub(u.clone().multiplyScalar(L.torso));
      const mk = z => ({ wrist: v(0, wristY, z), elbow: v(-1, .15, Math.sign(z) * .4), fingers: v(1, 0, 0) });
      const lg = z => ({ ankle: hip.clone().add(v(-.38, -.76, z * .3)), knee: v(1, .3, 0), toe: v(.3, -1) });
      return { hip, u, headDir: u.clone().add(v(.4, -.2)), arms: { R: mk(.22), L: mk(-.22) }, legs: { R: lg(1), L: lg(-1) } };
    };
  }

  // Planche : corps horizontal, bras tendus, pieds en l'air.
  function planche() {
    return (p, t) => {
      const wristY = .05, lean = .1 + .02 * Math.sin(t * 9), sY = wristY + Math.sqrt(REACH * REACH - lean * lean);
      const th = .03 + .01 * Math.sin(t * 7);
      const d = v(Math.cos(th), Math.sin(th));
      const S = v(lean, sY);
      const N = S.clone().add(d.clone().multiplyScalar(L.shoulderDrop * 0));
      const hip = N.clone().sub(d.clone().multiplyScalar(L.torso - L.shoulderDrop));
      const ankleA = hip.clone().sub(d.clone().multiplyScalar(L.thigh + L.shin));
      const mk = z => ({ wrist: v(0, wristY, z), elbow: v(-.2, 1, Math.sign(z) * .5), fingers: v(1, 0, 0) });
      const lg = z => ({ ankle: ankleA.clone().add(v(0, 0, z)), knee: v(0, 1, 0), toe: d.clone().multiplyScalar(-1).add(v(.3, 0)).multiplyScalar(-1) });
      return { hip, u: d, headDir: d.clone().add(v(0, .2)), arms: { R: mk(.21), L: mk(-.21) }, legs: { R: lg(.09), L: lg(-.09) } };
    };
  }

  return {
    'push-up': { fn: plank({}), period: 2.8, cam: { target: v(.75, .5), dist: 3.3 } },
    'incline-push-up': { fn: plank({ handY: .5, ankleY: .1, bottom: .2 }), period: 2.8, cam: { target: v(.7, .8), dist: 3.4 }, props: ['box'] },
    'diamond-push-up': { fn: plank({ handZ: .045, elbow: v(-.3, .6, 1.2) }), period: 2.8, cam: { target: v(.75, .5), dist: 3.3 } },
    'wall-push-up': { fn: wallPush(), period: 2.8, yaw: -.55, cam: { target: v(.6, .9), dist: 3.6 }, props: ['wall'] },
    'pike-push-up': { fn: pike(), period: 3, cam: { target: v(.5, .7), dist: 3.2 } },
    'dip': { fn: dip({}), period: 2.8, cam: { target: v(0, 1.2), dist: 4 }, props: ['bars'] },
    'support-hold': { fn: dip({ static: true }), period: 4, cam: { target: v(0, 1.2), dist: 4 }, props: ['bars'] },
    'planche': { fn: planche(), period: 4, cam: { target: v(.7, .5), dist: 3.4 }, hold: true },
    'planche-lean': { fn: plank({ ankleY: .12, bottom: .0, lean: .22, elbow: v(-.2, 1, .5) }), period: 3.2, cam: { target: v(.75, .5), dist: 3.3 } },
  };
}
export const HAS_3D = new Set(['push-up', 'incline-push-up', 'diamond-push-up', 'wall-push-up', 'pike-push-up', 'dip', 'support-hold', 'planche', 'planche-lean']);
export { cycle };
