// Nom exact d'un muscle, affiché sous son nom courant quand on le touche dans la fiche, et la partie du modèle à montrer. Une partie = [racine, précision, cellules du modèle (droite et gauche)].
const PART = {
  da: ['Deltoïde', 'antérieur', [180, 181]], dl: ['Deltoïde', 'latéral', [182, 183]], dp: ['Deltoïde', 'postérieur', [184, 185]], rc: ['Coiffe des rotateurs', '', [186, 187, 188, 189, 190, 191, 192, 193]],
  ps: ['Pectoral', 'supérieur', [142, 143]], pm: ['Pectoral', 'moyen', [144, 145]], pi: ['Pectoral', 'inférieur', [144, 145, 146, 147]],
  ts: ['Trapèze', 'supérieur', [178, 179]], tm: ['Trapèze', 'moyen', [150, 151]], ti: ['Trapèze', 'inférieur', [152, 153]],
  rh: ['Rhomboïdes', '', [154, 155]], gr: ['Grand rond', '', [156, 157]], lo: ['Lombaires', '', [158, 159, 160, 161, 162, 163]],
  gf: ['Grand fessier', '', [240, 241]], mf: ['Moyen fessier', '', [242, 243, 244, 245]],
  ga: ['Gastrocnémiens', '', [284, 285, 286, 287]], so: ['Soléaire', '', [288, 289]],
  bi: ['Biceps', '', [194, 195, 196, 197]], br: ['Brachial', '', [200, 201]],
};
// Pour chaque muscle, la première ligne qui reconnaît le mouvement donne la ou les parties qui travaillent le plus ; la dernière vaut pour tous les autres.
const RULES = {
  shoulders: [
    [/^front-lever-muscle-up-to-planche$|^skin-the-cat/, 'dp da'],
    [/^inverted-cross$/, 'da dl'],
    [/^handstand-lower-to-back-lever$|pelican|back-lever|german-hang|hefesto|entrada|caruso/, 'da'],
    [/cross|^(dead|active|l)-hang$|one-arm-hang|scapular-pull|shoulder-dislocate|shoulder-opener/, 'rc'],
    [/flag|^side-plank$|jumping-jack|jump-rope/, 'dl'],
    [/front-lever|ice-cream|victorian|reverse-plan|^(ring-rto-)?(ring-)?l-sit(-tuck|-straddle|-foot-supported|-one-leg-supported|-one-leg-bent)?$|straddle-l$|v-sit|manna|leg-lift|^(shoulder|table)-bridge$|glute-bridge|hip-thrust/, 'dp'],
    [/^(kip-to-support|back-kip|felge|butterfly)/, 'da'],
    [/arch-hang|straight-arm-back-kip|kip-to-l-sit|swing-360|bar-(swing|180)|glide-kip|long-hang-kip|drop-kip|giant|gienger|kovacs|tkatchev|elevator|pullover|inverted|tornado|alley-oop/, 'dp'],
    [/handstand|headstand|forearm-stand|shoulder-stand|tiger|pike-push-up|press|bridge|roll|cartwheel|roundoff|^kip-up$/, 'da dl'],
    [/./, 'da'],
  ],
  chest: [
    [/maltese|van-gelder/, 'ps pm'],
    [/^inverted-cross$|planche|pike-push|handstand-push|tiger|bent-arm-press|backhanded/, 'ps'],
    [/dip|muscle-up|support|butterfly|felge|back-kip|bar-180|swing-360|cross|incline-|^wall-push-up$/, 'pi'],
    [/./, 'pm'],
  ],
  traps: [
    [/hyperextension|arch-hold/, 'tm'],
    [/^(dip|ring-dip)-to-handstand$/, 'ts'],
    [/dip|support|pull|chin|hang|switch-up|kip-to-l-sit|giant|rope|dislocate|opener/, 'ti'],
    [/./, 'ts'],
  ],
  back: [
    [/row/, 'rh gr'],
    [/pull-up|chin-up|switch-up|rope-climb/, 'gr rh'],
    [/./, 'lo'],
  ],
  glutes: [
    [/^(side-plank|side-split|oversplit|pancake|jumping-jack|straddle-jump)$/, 'mf'],
    [/pistol|shrimp|airborne|dragon-squat|lunge|split-squat|step-up|cossack|side-to-side|lateral|single-leg|one-leg-(bridge|deadlift)|one-arm-one-leg/, 'gf mf'],
    [/./, 'gf'],
  ],
  calves: [
    [/nordic-curl|hamstring|deadlift|leg-extension/, 'ga'],
    [/jump|hop|calf-raise|mountain|crawl|thrust|burpee/, 'ga so'],
    [/./, 'so ga'],
  ],
  biceps: [
    [/chin-up|pelican/, 'bi'],
    [/pull-up|switch-up|row|rope|muscle-up/, 'bi br'],
    [/./, 'bi'],
  ],
};
const partsOf = (id, key) => (RULES[key]?.find(([re]) => re.test(id))?.[1].split(' ') || []).map(k => PART[k]);
// Cellules du modèle à mettre en avant, ou null si le muscle se montre en entier.
export const cellsOf = (id, key) => { const p = partsOf(id, key); return p.length ? p.flatMap(x => x[2]) : null; };
// « Deltoïde antérieur et latéral », « Grand rond et rhomboïdes »… ou rien quand le nom courant est déjà exact.
export const preciseName = (id, key) => {
  const [a, b] = partsOf(id, key); if (!a) return '';
  if (a === PART.gf && b === PART.mf) return 'Grand et moyen fessier';
  return [a[0], a[1], b && 'et', b && (b[0] === a[0] ? b[1] : b[0].toLowerCase() + ' ' + b[1])].filter(Boolean).join(' ').trim();
};
