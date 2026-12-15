// Familles de mouvements par région : les compétences d'une même famille se tiennent côte à côte sur la carte (un secteur par famille).
// La première règle qui correspond l'emporte ; l'ordre des familles est celui des secteurs autour du centre.
export const FAMILIES = {
  push: [
    ['Dips', /^(?!.*handstand).*(dip|support-hold|ring-support|ring-rto-support)/],
    ['Planche', /^(?!.*handstand).*(planche|maltese|van-gelder|turtle)/],
    ['Pompes', /^(?!.*(handstand|headstand|press|stand)).*(push-up|plank)|pike-push-up|hindu-push-up|tiger-bend/],
    ['Pompes en équilibre', /(handstand|headstand)-push-up/],
    ['Presses', /press|-to-handstand|handstand-lower|kip-to-handstand/],
    ['Elbow lever', /elbow-lever/],
    ['Appuis sur la tête et frog stand', /headstand|forearm-stand|frog/],
    ['Handstand', /./],
  ],
  pull: [
    ['Front lever', /front-lever|ice-cream|pelican|circle-front|hang-pull-to-inverted/],
    ['Back lever', /back-lever|skin-the-cat|german-hang|hefesto|entrada|victorian|caruso|reverse-planche|hang-pull-to-back/],
    ['Drapeau', /flag/],
    ['Croix', /cross|support-hang/],
    ['Muscle-up', /muscle-up/],
    ['Balancés et kips', /elevator|giant|gienger|tkatchev|kovacs|tornado|alley|swing-360|bar-swing|bar-180|-kip|kip-to-support|felge|butterfly/],
    ['Rows', /row/],
    ['Suspensions', /hang$|^dead-hang|active-hang|scapular|arch-hang|l-hang|chin-up-top-hold/],
    ['Tractions', /./],
  ],
  core: [
    ['L-sit et V-sit', /l-sit|v-sit|manna|seated-pike/],
    ['Dragon flag', /dragon|shoulder-flag/],
    ['Relevés de jambes', /leg-raise|knee-raise|toes-to-bar|windshield|lying-tuck|flutter|reverse-crunch|jackknife/],
    ['Gainage', /plank|hollow|dead-bug|pallof|ab-wheel|ab-rollout/],
    ['Abdominaux', /crunch|sit-up|bicycle|russian/],
    ['Ponts', /bridge/],
    ['Acrobatie', /./],
  ],
  legs: [
    ['Pistol', /pistol|dragon-squat|airborne/],
    ['Shrimp et sissy', /shrimp|sissy|matrix|reverse-nordic|natural-one-leg/],
    ['Nordic et ischios', /nordic|hamstring-slide|glute|hip-thrust/],
    ['Fentes', /lunge|split-squat|step-up/],
    ['Sauts', /jump|hop|burpee|squat-thrust/],
    ['Souplesse', /stretch|pancake|split|oversplit/],
    ['Squat', /./],
  ],
};
export const familyIndex = (rid, id) => { const L = FAMILIES[rid] || []; const i = L.findIndex(([, re]) => re.test(id)); return i < 0 ? L.length - 1 : i; };
export const familyName = (rid, id) => (FAMILIES[rid] || [])[familyIndex(rid, id)]?.[0] || '';
