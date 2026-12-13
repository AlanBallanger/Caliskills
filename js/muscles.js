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
};
// Mouvement 3D d'une compétence : un clip enregistré (boucle) ou une pose tenue.
export const MOVE3D = {
  'push-up': { clip: 'push_up', yaw: 1.15 },
  'pike-push-up': { clip: 'pike_push_up', yaw: 1.15 },
  'planche': { pose: 'planche_hollow', yaw: 1.15, hold: true },
  'planche-lean': { pose: 'planche_lean', yaw: 1.15, hold: true },
  'planche-straddle': { pose: 'planche_straddle', yaw: 1.15, hold: true },
};
