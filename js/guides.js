import { BASES, MODS } from './guide-bases.js';
import { MOVE3D } from './muscles.js';
// Contenu pédagogique d'une fiche : technique, erreurs, critères, entraînement, matériel, vidéos.
// Le texte est écrit par famille de mouvements (reconnue à l'identifiant) ; quelques mouvements ont un texte propre.
// Provisoire : à relire et affiner mouvement par mouvement.

const FAMILIES = [
  ['handstand', /handstand/, {
    steps: ['Place les mains à la largeur des épaules, doigts écartés, et pousse le sol pour « grandir » dans les épaules.', 'Garde les bras tendus et les côtes rentrées. Le corps forme une ligne droite, légèrement creuse.', 'Serre les fessiers et les jambes, pointe les pieds, regarde entre tes mains.', 'Corrige l’équilibre avec les doigts (poids vers l’avant) et la paume (poids vers l’arrière).'],
    mistakes: ['Ne cambre pas le dos, garde les côtes rentrées.', 'Ne t’affaisse pas dans les épaules, repousse le sol.', 'Ne relève pas la tête, regarde entre tes mains.'],
    count: 'Ligne du corps droite, bras tendus, sans marcher ni sauter pour te rattraper.',
    train: ['Travaille les poignets avant chaque séance.', 'Passe plus de temps à chercher l’équilibre qu’à tenir au mur.'],
  }],
  ['planche', /planche/, {
    steps: ['Pose les mains à plat à hauteur de hanches, bras tendus, doigts vers l’avant ou légèrement vers l’extérieur.', 'Penche les épaules loin devant les mains (protraction) et arrondis légèrement le haut du dos.', 'Contracte les abdominaux et les fessiers. Le bassin reste enroulé et le corps parallèle au sol.', 'Garde les coudes verrouillés et pousse le sol sans plier les bras.'],
    mistakes: ['Le bassin doit rester à l’horizontale, ni plus haut ni plus bas.', 'Si tes coudes plient, reviens à la variante d’avant.', 'On n’avance presque jamais assez les épaules. Penche-toi plus.'],
    count: 'Bras tendus, corps parallèle au sol, sans appui des pieds ni des genoux, tenue contrôlée.',
    train: ['Alterne tenues courtes et lourdes (5 à 10 s) avec du repos long.', 'Ajoute des planche lean et des pseudo planche push-up pour les épaules.'],
  }],
  ['lever', /(?<!elbow-)lever|hefesto|victorian|dead-hang-pull|human-flag|flag-/, {
    steps: ['Prends la barre ou les anneaux, bras tendus, omoplates abaissées (« tire les épaules vers les hanches »).', 'Soulève le corps jusqu’à l’horizontale en gardant les bras tendus.', 'Contracte abdominaux, fessiers et grand dorsal pour garder le corps rigide comme une planche.', 'Tiens la position en respirant, puis redescends lentement avec contrôle.'],
    mistakes: ['Ne casse pas aux hanches, serre les fessiers.', 'Si tes bras plient, la variante est encore trop dure.', 'Ne hausse pas les épaules, tire les omoplates vers le bas.'],
    count: 'Corps aligné, bras tendus, position tenue sans balancer ni tirer avec les coudes.',
    train: ['Travaille d’abord les variantes groupées (tuck), puis allonge progressivement.', 'Fais aussi des négatives, en redescendant sur 3 à 5 s.'],
  }],
  ['muscleup', /muscle-up/, {
    steps: ['Pars d’une suspension active, la barre ou les anneaux proches de la poitrine en haut de la traction.', 'Tire explosivement en amenant la barre vers le bas des abdominaux.', 'Passe les poignets au-dessus de la barre en basculant le buste vers l’avant (transition).', 'Termine en poussant jusqu’à l’appui, bras tendus, puis redescends avec contrôle.'],
    mistakes: ['Ne tire ni trop haut ni trop bas, la barre arrive au nombril.', 'Si tu bloques à la transition, travaille les dips à la barre et le passage des poignets.', 'Ne compte pas sur l’élan, un petit balancier suffit au début.'],
    count: 'Passage complet de la suspension à l’appui, bras tendus à la fin, sans aide des jambes.',
    train: ['Combine tractions explosives (poitrine à la barre) et dips profonds.', 'Pratique la transition avec un élastique ou un saut.'],
  }],
  ['pullup', /pull-up|chin-up|pullover/, {
    steps: ['Prends la barre, bras tendus, omoplates actives, jambes légèrement devant.', 'Tire en amenant les coudes vers les hanches jusqu’à ce que le menton dépasse la barre.', 'Garde le corps gainé, sans balancer.', 'Redescends en contrôle jusqu’aux bras tendus.'],
    mistakes: ['Une demi-traction ne compte pas. Menton au-dessus de la barre, puis bras tendus.', 'Pas de coup de jambes pour finir, le ventre reste serré.', 'Baisse les épaules avant de tirer, pas pendant.'],
    count: 'Bras tendus en bas, menton au-dessus de la barre en haut, sans élan.',
    train: ['Alterne des séries propres loin de l’échec et des négatives lentes.', 'Complète avec des rowings pour le volume.'],
  }],
  ['legraise', /toes-to-bar|leg-raise|knee-raise|tuck-raise|tuck-up|pike-leg/, {
    steps: ['Suspends-toi (ou allonge-toi) en gainant le tronc.', 'Lève les jambes ou les genoux en enroulant le bassin.', 'Monte jusqu’à la hauteur demandée sans balancer.', 'Redescends lentement en gardant la tension.'],
    mistakes: ['Si tu balances, arrête-toi et repars à l’arrêt.', 'Ne laisse pas le dos se cambrer, le bassin reste enroulé.'],
    count: 'Amplitude demandée atteinte, sans élan, descente contrôlée.',
    train: ['Garde la tension en bas pour muscler vraiment le bas du ventre.', 'Complète avec des tenues en hollow.'],
  }],
  ['hang', /hang|dead-hang|skin-the-cat|german/, {
    steps: ['Suspends-toi à la barre, mains un peu plus larges que les épaules.', 'Garde les bras tendus et le corps gainé ; abaisse légèrement les omoplates.', 'Respire calmement et relâche progressivement les épaules si la variante le demande.'],
    mistakes: ['Ne pends pas comme un poids mort, garde les épaules un peu actives.', 'Ne serre pas la barre à fond dès le début, tes avant-bras lâcheront avant toi.'],
    count: 'Tenue stable, bras tendus, sans lâcher la barre ni plier les coudes.',
    train: ['Fais plusieurs tenues courtes plutôt qu’une longue.', 'Ajoute des rotations d’épaule douces après la séance.'],
  }],
  ['row', /row/, {
    steps: ['Place-toi sous la barre ou les anneaux, corps gainé en ligne droite.', 'Tire la poitrine vers les mains en serrant les omoplates.', 'Garde les hanches hautes, ne cambre pas.', 'Redescends lentement jusqu’aux bras tendus.'],
    mistakes: ['Ne laisse pas tomber les hanches, serre ventre et fessiers.', 'Tire avec le dos plutôt qu’en haussant les épaules.'],
    count: 'Poitrine à la barre, corps droit, amplitude complète sans élan.',
    train: ['Plus le corps est horizontal, plus c’est dur. Change l’angle pour progresser.'],
  }],
  ['pushup', /push-up/, {
    steps: ['Mains sous les épaules (ou selon la variante), corps gainé de la tête aux talons.', 'Descends en contrôle, coudes à environ 45° du corps, jusqu’à ce que la poitrine frôle le sol.', 'Pousse le sol pour remonter jusqu’aux bras tendus, sans cambrer.', 'Garde la nuque neutre et les fessiers serrés pendant toute la répétition.'],
    mistakes: ['Les hanches ne tombent pas et ne montent pas, le corps reste d’un bloc.', 'N’ouvre pas les coudes en croix, garde-les à environ 45°.', 'Va jusqu’en bas, la poitrine doit frôler le sol.'],
    count: 'Poitrine près du sol, bras tendus en haut, corps droit pendant toute la série.',
    train: ['Fais des séries propres, loin de l’échec, 3 fois par semaine.', 'Ajoute des tenues basses de 2 à 3 s pour travailler le bas du mouvement.'],
  }],
  ['dip', /dip|support-hold/, {
    steps: ['Pars en appui, bras tendus, épaules abaissées, poitrine fière.', 'Descends en contrôle jusqu’à ce que les épaules arrivent au niveau des coudes.', 'Garde les coudes proches du corps et ne laisse pas les épaules rouler vers l’avant.', 'Remonte en poussant jusqu’à l’appui tendu.'],
    mistakes: ['Garde les épaules loin des oreilles.', 'Ne descends pas plus bas que ce que tu contrôles.', 'Les jambes ne doivent pas balancer, serre le ventre.'],
    count: 'Appui bras tendus en haut, épaules au niveau des coudes en bas, sans élan.',
    train: ['Mélange dips lents et séries propres.', 'Prépare les coudes et les épaules avec un échauffement.'],
  }],
  ['lsit', /l-sit|v-sit|manna/, {
    steps: ['Appuie-toi sur les mains (sol, barres ou anneaux), bras tendus, épaules abaissées.', 'Pousse fort dans les mains pour « grandir » et décoller les fesses.', 'Lève les jambes tendues à l’horizontale (ou plus haut selon la variante), pointes de pieds tendues.', 'Garde le bassin en rétroversion et le haut du dos légèrement arrondi.'],
    mistakes: ['Garde les jambes tendues en serrant fort les cuisses.', 'Ne t’enfonce pas entre les épaules, repousse le support.', 'Ne cambre pas, rentre les côtes.'],
    count: 'Fesses décollées, jambes à la hauteur demandée, bras tendus, tenue sans toucher le sol.',
    train: ['Travaille des tenues courtes et nombreuses.', 'Ajoute des compressions assises (pike) pour la mobilité des hanches.'],
  }],
  ['dragon', /dragon/, {
    steps: ['Allonge-toi sur un banc, saisis-le derrière la tête, épaules plaquées.', 'Soulève le corps en ligne droite, en ne gardant que les épaules en appui.', 'Descends lentement en gardant le corps aligné, sans plier les hanches.', 'Remonte en contractant le tronc.'],
    mistakes: ['Si les hanches plient, reste sur une variante plus groupée.', 'N’appuie pas sur la nuque, le poids va sur les omoplates.'],
    count: 'Corps rigide et aligné pendant toute la répétition, aucune cassure au niveau des hanches.',
    train: ['Fais surtout des négatives de 4 à 6 s.', 'Alterne groupé, une jambe et allongé.'],
  }],
  ['plank', /plank|hollow|arch|dead-bug|flutter|russian|crunch|sit-up|bicycle|pallof|reverse-hyper|hyperext/, {
    steps: ['Trouve la position de départ, ventre gainé, respiration calme.', 'Place le bassin en légère rétroversion pour protéger le bas du dos.', 'Garde la nuque neutre et les épaules loin des oreilles.', 'Tiens ou répète le mouvement en contrôle, sans à-coups.'],
    mistakes: ['Ne creuse pas le bas du dos, rentre les côtes et serre les fessiers.', 'N’oublie pas de respirer, même quand tout est serré.'],
    count: 'Position propre tenue, bas du dos stable, sans casser la ligne du corps.',
    train: ['Privilégie la qualité de position à la durée.', 'Mélange tenues et variantes dynamiques.'],
  }],
  ['bridge', /bridge/, {
    steps: ['Allonge-toi, pieds près des fesses, mains à côté des oreilles, doigts vers les épaules.', 'Pousse dans les mains et les pieds pour monter les hanches.', 'Ouvre les épaules en poussant la poitrine vers l’arrière, bras tendus.', 'Répartis la cambrure sur tout le dos (épaules, haut du dos, hanches), pas seulement les lombaires.'],
    mistakes: ['Ne prends pas toute la cambrure dans les lombaires, pousse avec les épaules.', 'Les genoux ne s’ouvrent pas, ils restent au-dessus des pieds.'],
    count: 'Bras et jambes tendus (selon la variante), cambrure répartie, respiration régulière.',
    train: ['Mobilise épaules et poignets avant chaque séance.', 'Rapproche les mains des pieds progressivement.'],
  }],
  ['nordic', /nordic/, {
    steps: ['Mets-toi à genoux, chevilles bloquées sous un appui, corps droit des genoux à la tête.', 'Descends lentement vers l’avant en gardant les hanches ouvertes.', 'Freine la descente avec les ischio-jambiers le plus longtemps possible.', 'Remonte en t’aidant des mains si besoin.'],
    mistakes: ['Ne plie pas aux hanches, garde une ligne droite.', 'Ne te laisse pas tomber, c’est la descente qui te fait progresser.'],
    count: 'Descente contrôlée, corps droit, ischio-jambiers qui freinent.',
    train: ['Travaille à fond la phase négative.', 'Commence avec un élastique ou une plus petite amplitude.'],
  }],
  ['squat', /squat|lunge|step-up|bulgarian|cossack/, {
    steps: ['Pieds à largeur d’épaules, pointes légèrement ouvertes, poids réparti sur tout le pied.', 'Descends en poussant les genoux dans l’axe des pieds, dos droit.', 'Descends jusqu’à la profondeur demandée sans décoller les talons.', 'Pousse le sol pour remonter, hanches et épaules ensemble.'],
    mistakes: ['Si tes talons se lèvent, travaille la souplesse de tes chevilles.', 'Ne laisse pas les genoux rentrer, pousse-les vers l’extérieur.', 'Ne t’arrondis pas, garde la poitrine ouverte.'],
    count: 'Profondeur demandée, talons au sol, genoux dans l’axe, remontée contrôlée.',
    train: ['Augmente la profondeur avant la difficulté.', 'Alterne séries lentes et séries plus rapides.'],
  }],
  ['flex', /split|pancake|stretch|hindu|frog/, {
    steps: ['Échauffe-toi avec de la mobilité dynamique avant d’étirer.', 'Descends progressivement jusqu’à une tension confortable, sans douleur vive.', 'Respire lentement et relâche un peu plus à chaque expiration.', 'Reste 30 à 60 s, puis sors lentement.'],
    mistakes: ['N’étire jamais à froid.', 'Pas de rebonds, installe-toi dans la position et tiens-la.', 'Le bassin ne doit pas tourner, garde-le droit.'],
    count: 'Position atteinte et tenue sans douleur, bassin aligné.',
    train: ['Étire-toi 4 à 6 fois par semaine, courtes séances.', 'Alterne tenues passives et contractions actives (PNF).'],
  }],
  ['jump', /jump|hop|burpee|squat-thrust|mountain|bear|jack|rope|lateral/, {
    steps: ['Échauffe chevilles, genoux et hanches avant de sauter.', 'Fléchis légèrement et utilise les bras pour t’élancer.', 'Pousse fort dans le sol et amortis la réception avec les genoux fléchis.', 'Reprends de l’équilibre avant d’enchaîner.'],
    mistakes: ['N’atterris pas jambes raides, amortis avec les genoux et les hanches.', 'Les genoux ne rentrent pas à la réception.'],
    count: 'Réception contrôlée, mouvement complet, rythme régulier.',
    train: ['Fais peu de répétitions de qualité.', 'Garde des temps de repos longs pour rester explosif.'],
  }],
  ['tumble', /roll|cartwheel|roundoff|kip-up/, {
    steps: ['Choisis un sol propre et dégagé (tapis si possible).', 'Découpe le mouvement au ralenti, de la position de départ à l’élan, puis à la réception.', 'Garde le menton rentré et le dos arrondi quand tu roules.', 'Termine debout, équilibré.'],
    mistakes: ['Ne roule pas sur la nuque, garde le menton contre la poitrine.', 'Ne te presse pas, apprends d’abord le geste au ralenti.'],
    count: 'Mouvement complet et fluide, réception contrôlée.',
    train: ['Répète peu de répétitions mais très propres.', 'Travaille d’abord sur un plan incliné ou un tapis épais.'],
  }],
  ['bardyn', /kip|swing|giant|felge|tkatchev|kovacs|gienger|tornado|alley|glide|butterfly|elevator|caruso|bar-180/, {
    steps: ['Prends la barre et trouve le rythme du balancier (creux, puis cambré).', 'Garde les bras tendus et utilise les épaules pour étendre l’élan.', 'Enchaîne le mouvement dans une seule vague, sans casser le rythme.', 'Termine en contrôle et relâche la barre seulement si la réception est sûre.'],
    mistakes: ['N’essaie pas la figure avant d’avoir un balancier régulier.', 'Le bon moment pour lâcher s’apprend avec un tapis et quelqu’un à côté.'],
    count: 'Mouvement enchaîné en une fois, avec une amplitude et une réception contrôlées.',
    train: ['Apprends la progression par étapes courtes.', 'Utilise un tapis épais et un assistant pour les réceptions.'],
  }],
];

// Textes propres à quelques mouvements.
const OWN = {
  'push-up': { steps: ['Mains sous les épaules, doigts vers l’avant, corps gainé de la tête aux talons.', 'Descends en contrôle, coudes à environ 45°, jusqu’à ce que la poitrine frôle le sol.', 'Pousse le sol pour remonter jusqu’aux bras tendus.', 'Garde les fessiers et le ventre serrés pendant toute la répétition.'] },
  'pull-up': { steps: ['Prends la barre un peu plus large que les épaules, paumes vers l’avant, bras tendus.', 'Abaisse les omoplates, puis tire les coudes vers les hanches.', 'Passe le menton au-dessus de la barre sans balancer.', 'Redescends en contrôle jusqu’aux bras tendus.'] },
  'squat': { steps: ['Pieds à largeur d’épaules, pointes légèrement ouvertes.', 'Assieds-toi vers l’arrière et le bas, genoux dans l’axe des pieds, talons au sol.', 'Descends jusqu’à ce que les hanches passent sous les genoux.', 'Remonte en poussant dans les talons et le milieu du pied.'] },
};

// Le matériel affiché est celui que l'on voit dans la 3D (accessoires `prop` de MOVE3D) ; sinon, le mouvement se fait au sol.
const FROM_PROP = [
  [/^ring|^strapP/, 'Anneaux'], [/^bars$/, 'Barres parallèles'], [/^paralN?$/, 'Parallettes ou barres parallèles'],
  [/^(pbar|bar_|barJ|barM)/, 'Barre de traction'], [/^(lowbar|barI|barV|barD|barS|dbar)$/, 'Barre basse'], [/^pole/, 'Barre verticale'],
  [/^wall/, 'Mur'], [/^(box|steps)/, 'Box ou marche stable'], [/^(bnch|bench)/, 'Banc'], [/^ghd$/, 'Banc à lombaires'],
  [/^wheel/, 'Roue abdominale'], [/^ramp$/, 'Plan incliné'], [/^(belt|ankles|plate)/, 'Lest'], [/^band/, 'Élastique'],
  [/^ankB$/, 'Appui pour les chevilles'], [/^rope$/, 'Corde lisse'], [/^jr$/, 'Corde à sauter'], [/^stick$/, 'Bâton'],
];
// Fiches sans 3D : d'après le nom.
const FROM_NAME = [[/ring|rto/, 'Anneaux'], [/pull|chin|hang|lever|muscle-up|bar-|row/, 'Barre de traction'], [/dip/, 'Barres parallèles'], [/wall/, 'Mur'], [/box/, 'Box ou marche stable']];

export function equipmentOf(s) {
  const mv = MOVE3D[s.id], out = new Set();
  if (mv) (mv.prop || '').split('+').forEach(p => { const hit = FROM_PROP.find(([re]) => re.test(p)); if (hit) out.add(hit[1]); });
  else FROM_NAME.forEach(([re, label]) => { if (re.test(s.id)) out.add(label); });
  if (/slide/.test(s.id)) out.add('Serviette qui glisse');
  if (!out.size && /planche/.test(s.id) && !/forearm|turtle|prayer/.test(s.id)) return ['Aucun matériel', 'Parallettes ou barres parallèles'];   // au sol, ou mains sur des barres
  return out.size ? [...out] : ['Aucun matériel', 'Tapis ou sol propre'];
}

export function guideOf(s) {
  const hit = BASES.find(([re]) => re.test(s.id));
  const fam = FAMILIES.find(([, re]) => re.test(s.id))?.[2];
  const base = hit ? hit[1] : fam ? { s: fam.steps, e: fam.mistakes, c: fam.count, t: fam.train[0] } : {
    s: ['Mets-toi en position de départ et gaine ton corps.', 'Réalise le mouvement lentement, en gardant le contrôle.', 'Respire régulièrement et ne force pas sur la douleur.'],
    e: ['Ne va pas trop vite, chaque phase doit rester contrôlée.', 'Si une autre partie du corps compense, reviens une variante en arrière.'],
    c: 'Mouvement complet, propre et contrôlé.', t: 'Fais peu de séries, mais propres.',
  };
  const mods = MODS.filter(([re]) => re.test(s.id) && !(hit && re.source === 'one-arm' && hit[0].source.includes('one-arm'))).slice(0, 2).map(m => m[1]);
  return {
    steps: [base.s[0], ...mods.map(m => m.s), ...base.s.slice(1)],
    mistakes: [...new Set([...base.e, ...mods.map(m => m.e)])],
    count: mods.length && mods[0].c ? `${base.c.replace(/\.$/, '')}. ${mods[0].c}` : base.c,
    train: [base.t, ...(fam && !hit ? fam.train.slice(1) : [])],
  };
}

// Plan d'entraînement selon l'unité et les paliers de la compétence.
export function trainingOf(s) {
  const [a, b, c] = s.levels;
  const side = s.per_side ? ' de chaque côté' : '';
  const g = guideOf(s);
  const plan = s.unit === 'seconds'
    ? [`Fais 3 à 5 tenues de ${a} s${side}, avec 90 s à 2 min de repos.`, `Ajoute quelques secondes par semaine pour viser ${b} s, puis ${c} s.`, 'Arrête la tenue dès que la position se dégrade.']
    : [`Fais 3 à 5 séries de ${a} à ${b} répétitions${side}, avec 2 min de repos.`, `Passe au palier suivant dès que tu enchaînes ${b} répétitions propres ; vise ${c}.`, 'Garde toujours 1 ou 2 répétitions en réserve.'];
  return [...plan, ...g.train, 'Fais 2 à 3 séances par semaine, avec au moins un jour de repos entre deux.'];
}

export const LEVEL_TEXT = ['Au premier palier, la position est propre.', 'Au deuxième palier, tu la tiens sans effort visible.', 'Au troisième palier, tu la maîtrises et tu es prêt pour la suite.'];

// Faux liens (provisoires) : titre, durée.
export function videosOf(s) {
  return [
    { t: `Tutoriel ${s.name}`, d: '4:12' },
    { t: 'Les erreurs à éviter', d: '3:05' },
  ];
}
