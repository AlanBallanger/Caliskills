// Groupes musculaires : zones douces peintes sur le mannequin (d'après les os qui influencent chaque sommet
// et la position au repos), léger gonflement pour donner du volume, et mise en valeur par mouvement.
// Repère au repos : x = avant, y = haut, z = côtés (bras en T le long de z).
export const MUSCLE_LABEL = {
  chest: 'Pectoraux', shoulders: 'Épaules', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Avant-bras',
  abs: 'Abdominaux', back: 'Dos', glutes: 'Fessiers', quads: 'Quadriceps', hamstrings: 'Ischio-jambiers', calves: 'Mollets',
};
// [muscles principaux, muscles secondaires]
export const MUSCLES_OF = {
  'push-up': [['chest', 'triceps', 'shoulders'], ['abs']],
  'incline-push-up': [['chest', 'triceps'], ['shoulders', 'abs']],
  'diamond-push-up': [['triceps', 'chest'], ['shoulders', 'abs']],
  'wall-push-up': [['chest', 'triceps'], ['shoulders']],
  'pike-push-up': [['shoulders', 'triceps'], ['chest', 'abs']],
  'dip': [['triceps', 'chest'], ['shoulders']],
  'support-hold': [['triceps', 'shoulders'], ['chest', 'abs']],
  'planche': [['shoulders', 'chest', 'abs'], ['triceps', 'forearms', 'glutes']],
  'planche-lean': [['shoulders', 'chest'], ['abs', 'triceps', 'forearms']],
};
export const ZONES = Object.keys(MUSCLE_LABEL);

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const band = (a, b, c, d, x) => Math.min(sm(a, b, x), 1 - sm(c, d, x));

// Renvoie { zone: Float32Array(n) } (0..1) et la quantité de gonflement par sommet.
export function computeZones(geo, boneNames) {
  const pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, n = pos.count;
  const Z = {}; ZONES.forEach(k => Z[k] = new Float32Array(n));
  const g = (name, i) => { let w = 0; for (let k = 0; k < 4; k++) if (boneNames[si.getComponent(i, k)] === name) w += sw.getComponent(i, k); return w; };
  const grp = (re, i) => { let w = 0; for (let k = 0; k < 4; k++) if (re.test(boneNames[si.getComponent(i, k)])) w += sw.getComponent(i, k); return w; };
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = Math.abs(pos.getZ(i));
    const torso = grp(/^spine(00[0-4])?$/, i), arm = grp(/^(upper_arm)/, i), sho = grp(/^shoulder/, i), fore = grp(/^forearm/, i),
      thigh = grp(/^thigh/, i), shin = grp(/^shin/, i), pel = grp(/^pelvis/, i);
    const front = sm(.0, .1, x), back = sm(.0, .1, -x + .02);
    // Pectoraux : devant du torse, à hauteur de poitrine.
    Z.chest[i] = Math.min(1, (torso + sho * .6) * front * band(.3, .42, .66, .74, y) * (1 - sm(.2, .3, z)));
    // Abdominaux : devant, sous la poitrine.
    Z.abs[i] = Math.min(1, torso * front * band(-.12, -.0, .3, .4, y) * (1 - sm(.14, .22, z)));
    // Dos : arrière du torse.
    Z.back[i] = Math.min(1, torso * back * band(.1, .25, .68, .74, y));
    // Épaules : haut du bras / épaule.
    Z.shoulders[i] = Math.min(1, (sho * .8 + arm * sm(.35, .5, y) ) * sm(.1, .2, z) * (1 - sm(.3, .42, z)) + sho * .3 * (1 - sm(.1, .2, z)) * 0);
    const armMid = arm * band(.12, .2, .5, .6, z) * (1 - sm(.46, .6, z));
    Z.biceps[i] = Math.min(1, arm * front * sm(.02, .1, x + .02) * band(.2, .3, .5, .6, z) );
    Z.triceps[i] = Math.min(1, arm * (1 - sm(-.04, .02, x)) * band(.2, .3, .5, .6, z));
    Z.forearms[i] = Math.min(1, fore * band(.3, .38, .62, .75, z));
    // Jambes
    Z.glutes[i] = Math.min(1, (pel + torso * .5 + thigh * .6) * back * band(-.34, -.22, -.02, .08, y));
    Z.quads[i] = Math.min(1, thigh * front * band(-.4, -.28, -.1, -.03, y) * 1);
    Z.hamstrings[i] = Math.min(1, thigh * back * band(-.4, -.28, -.1, -.03, y) * 1);
    Z.calves[i] = Math.min(1, shin * back * band(-.78, -.62, -.5, -.42, y));
  }
  return Z;
}
// Gonflement (en unités du modèle) appliqué le long des normales pour donner du volume.
export const BULGE = { chest: .028, shoulders: .03, biceps: .02, triceps: .02, forearms: .016, abs: .014, back: .02, glutes: .03, quads: .028, hamstrings: .02, calves: .024 };
