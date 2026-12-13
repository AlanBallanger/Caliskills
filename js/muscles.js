// Muscles mis en valeur par mouvement (groupes du modèle human-muscle-rig) et mouvements 3D disponibles.
export const MUSCLE_LABEL = {
  chest: 'Pectoraux', shoulders: 'Épaules', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Avant-bras',
  abs: 'Abdominaux', obliques: 'Obliques', serratus: 'Dentelés', traps: 'Trapèzes', lats: 'Dorsaux', back: 'Dos',
  glutes: 'Fessiers', quads: 'Quadriceps', hamstrings: 'Ischio-jambiers', calves: 'Mollets', hip_flexors: 'Fléchisseurs de hanche',
};
// Étiquette -> groupes du modèle.
export const GROUPS_OF = {
  chest: ['chest'], shoulders: ['shoulders', 'rotator_cuff'], biceps: ['biceps'], triceps: ['triceps'],
  forearms: ['forearm_flexors', 'forearm_extensors'], abs: ['abs'], obliques: ['obliques'], serratus: ['serratus'], traps: ['traps'],
  lats: ['lats'], back: ['upper_back', 'lower_back'], glutes: ['glutes'], quads: ['quads'], hamstrings: ['hamstrings'],
  calves: ['calves'], hip_flexors: ['hip_flexors'],
};
// [muscles principaux, muscles secondaires]
export const MUSCLES_OF = {
  'push-up': [['chest', 'triceps', 'shoulders'], ['abs', 'serratus']],
  'pike-push-up': [['shoulders', 'triceps'], ['chest', 'traps', 'abs']],
  'planche': [['shoulders', 'chest', 'abs'], ['serratus', 'triceps', 'forearms', 'glutes']],
  'planche-lean': [['shoulders', 'chest', 'serratus'], ['abs', 'triceps', 'forearms']],
  'planche-straddle': [['shoulders', 'chest', 'abs'], ['serratus', 'triceps', 'forearms', 'glutes', 'hip_flexors']],
  'wall-push-up': [['chest', 'triceps', 'shoulders'], ['serratus']],
  'incline-push-up': [['chest', 'triceps', 'shoulders'], ['abs', 'serratus']],
  'diamond-push-up': [['triceps', 'chest'], ['shoulders', 'abs']],
  'archer-push-up': [['chest', 'triceps', 'shoulders'], ['abs', 'obliques', 'serratus']],
  'one-arm-push-up': [['chest', 'triceps', 'shoulders'], ['obliques', 'abs', 'serratus', 'glutes']],
  'elbow-lever': [['forearms', 'abs', 'shoulders'], ['triceps', 'back', 'glutes']],
  'pseudo-planche-push-up': [['shoulders', 'chest', 'triceps'], ['biceps', 'forearms', 'abs', 'serratus']],
  'planche-tuck': [['shoulders', 'serratus', 'abs'], ['chest', 'triceps', 'forearms', 'hip_flexors']],
  'planche-advanced-tuck': [['shoulders', 'serratus', 'abs'], ['chest', 'triceps', 'forearms', 'back']],
  'planche-push-up': [['shoulders', 'chest', 'triceps'], ['serratus', 'abs', 'forearms', 'glutes']],
  'support-hold': [['triceps', 'shoulders'], ['chest', 'traps', 'abs']],
  'dip-negative': [['triceps', 'chest', 'shoulders'], ['traps', 'abs']],
  'dip': [['triceps', 'chest', 'shoulders'], ['traps', 'abs', 'serratus']],
  'l-sit-dip': [['triceps', 'chest', 'abs'], ['shoulders', 'hip_flexors', 'quads']],
};
// Mouvement 3D d'une compétence : un clip enregistré (boucle) ou une pose tenue ; prop : agrès autour du corps.
export const MOVE3D = {
  'push-up': { clip: 'push_up', yaw: 1.15 },
  'pike-push-up': { clip: 'pike_push_up', yaw: 1.15 },
  'planche': { pose: 'planche_hollow', yaw: 1.15, hold: true },
  'planche-lean': { pose: 'planche_lean', yaw: 1.15, hold: true },
  'planche-straddle': { pose: 'planche_straddle', yaw: 1.15, hold: true },
  'wall-push-up': { clip: 'wall_push_up', yaw: 1.75, prop: 'wall' },
  'incline-push-up': { clip: 'incline_push_up', yaw: 1.15, prop: 'box' },
  'diamond-push-up': { clip: 'diamond_push_up', yaw: .75 },
  'archer-push-up': { clip: 'archer_push_up', yaw: .45 },
  'one-arm-push-up': { clip: 'one_arm_push_up', yaw: .8 },
  'elbow-lever': { clip: 'elbow_lever', yaw: 1.15, hold: true },
  'pseudo-planche-push-up': { clip: 'pseudo_planche_push_up', yaw: 1.15 },
  'planche-tuck': { clip: 'planche_tuck', yaw: 1.15, hold: true },
  'planche-advanced-tuck': { clip: 'planche_advanced_tuck', yaw: 1.15, hold: true },
  'planche-push-up': { clip: 'planche_push_up', yaw: 1.15 },
  'support-hold': { clip: 'support_hold', yaw: .7, prop: 'bars', hold: true },
  'dip-negative': { clip: 'dip_negative', yaw: .9, prop: 'bars' },
  'dip': { clip: 'dip', yaw: .9, prop: 'bars' },
  'l-sit-dip': { clip: 'l_sit_dip', yaw: 1.1, prop: 'bars' },
};
// Agrès (mêmes cotes que les clips) : mur devant les mains, banc, barres parallèles.
export const PROPS = {
  wall: [['box', [.9, 1.9, .05], [0, .95, .765]]],
  box: [['box', [.75, .45, .45], [0, .225, 1.15]]],
  bars: [['bar', .25, 1.15, 1.3], ['bar', -.25, 1.15, 1.3], ['post', .25, 1.15, -.42], ['post', .25, 1.15, .42], ['post', -.25, 1.15, -.42], ['post', -.25, 1.15, .42]],
};
