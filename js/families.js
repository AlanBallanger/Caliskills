// Familles de mouvements par région : les compétences d'une même famille se tiennent côte à côte sur la carte (un secteur par famille).
// La première règle qui correspond l'emporte ; l'ordre des familles est celui des secteurs autour du centre.
export const FAMILIES = {
  push: [
    ['Dips', /^(?!.*handstand).*(dip|support-hold|ring-support|ring-rto-support)/],
    ['Planche', /^(?!.*handstand).*(planche|maltese|van-gelder|turtle)/],
    ['Push-ups', /^(?!.*(handstand|headstand|press|stand)).*(push-up|plank)|pike-push-up|hindu-push-up|tiger-bend/],
    ['Handstand push-ups', /(handstand|headstand)-push-up/],
    ['Press to handstand', /press|-to-handstand|handstand-lower|kip-to-handstand/],
    ['Elbow lever', /elbow-lever/],
    ['Headstand & frog stand', /headstand|forearm-stand|frog/],
    ['Handstand', /./],
  ],
  pull: [
    ['Front lever', /front-lever|ice-cream|pelican|circle-front|hang-pull-to-inverted/],
    ['Back lever', /back-lever|skin-the-cat|german-hang|hefesto|entrada|victorian|caruso|reverse-planche|hang-pull-to-back/],
    ['Human flag', /flag/],
    ['Cross', /cross|support-hang/],
    ['Muscle-up', /muscle-up/],
    ['Swings & kips', /elevator|giant|gienger|tkatchev|kovacs|tornado|alley|swing-360|bar-swing|bar-180|-kip|kip-to-support|felge|butterfly/],
    ['Rows', /row/],
    ['Hangs', /hang$|^dead-hang|active-hang|scapular|arch-hang|l-hang|chin-up-top-hold/],
    ['Pull-ups', /./],
  ],
  core: [
    ['L-sit & V-sit', /l-sit|v-sit|manna|seated-pike/],
    ['Dragon flag', /dragon|shoulder-flag/],
    ['Leg raises', /leg-raise|knee-raise|toes-to-bar|windshield|lying-tuck|flutter|reverse-crunch|jackknife/],
    ['Planks', /plank|hollow|dead-bug|pallof|ab-wheel|ab-rollout/],
    ['Abs', /crunch|sit-up|bicycle|russian/],
    ['Bridges', /bridge/],
    ['Tumbling', /./],
  ],
  legs: [
    ['Pistol', /pistol|dragon-squat|airborne/],
    ['Shrimp & sissy', /shrimp|sissy|matrix|reverse-nordic|natural-one-leg/],
    ['Nordic & hamstrings', /nordic|hamstring-slide|glute|hip-thrust/],
    ['Lunges', /lunge|split-squat|step-up/],
    ['Jumps', /jump|hop|burpee|squat-thrust/],
    ['Flexibility', /stretch|pancake|split|oversplit/],
    ['Squat', /./],
  ],
};
export const familyIndex = (rid, id) => { const L = FAMILIES[rid] || []; const i = L.findIndex(([, re]) => re.test(id)); return i < 0 ? L.length - 1 : i; };
export const familyName = (rid, id) => (FAMILIES[rid] || [])[familyIndex(rid, id)]?.[0] || '';
