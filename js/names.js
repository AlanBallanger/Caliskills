// Noms français des skills et des sous-catégories. L'anglais (data/skills.json) est la langue par défaut des noms ; le choix se fait dans Réglages.
// Les termes que tout le monde emploie en français (planche, front lever, muscle-up, L-sit, squat, dips…) ne sont pas traduits.
const T = `
dead-hang|Suspension passive
active-hang|Suspension active
scapular-pull|Traction scapulaire
arch-hang|Suspension cambrée
chin-up-top-hold|Maintien haut de traction
l-hang|Suspension en L
inverted-hang|Suspension renversée
one-arm-hang|Suspension à un bras
vertical-row|Tirage vertical
incline-row|Tirage incliné
row-negative|Tirage horizontal négatif
row|Tirage horizontal
wide-row|Tirage horizontal large
archer-row|Tirage horizontal archer
archer-in-row|Tirage archer rentré
straddle-one-arm-row|Tirage à un bras jambes écartées
one-arm-row|Tirage à un bras
jump-pull-up|Traction sautée
assisted-pull-up|Traction assistée
partial-chin-up|Traction supination partielle
pull-up-negative|Traction négative
chin-up|Traction supination
pull-up|Traction
mixed-grip-pull-up|Traction prise mixte
kipping-pull-up|Traction kipping
chest-to-bar-pull-up|Traction poitrine à la barre
l-sit-pull-up|Traction en L-sit
pullover|Renversement à la barre
ring-wide-pull-up|Traction large aux anneaux
ring-wide-l-pull-up|Traction large en L-sit aux anneaux
archer-pull-up|Traction archer
typewriter-pull-up|Traction machine à écrire
weighted-pull-up|Traction lestée
rope-climb|Grimper de corde
explosive-pull-up|Traction explosive
kipping-clap-pull-up|Traction claquée kipping
clap-pull-up|Traction claquée
l-clap-pull-up|Traction claquée en L-sit
kipping-behind-back-clap-pull-up|Traction claquée dos kipping
l-slap-abs-pull-up|Traction L-sit tape abdos
l-slap-thighs-pull-up|Traction L-sit tape cuisses
slap-thighs-pull-up|Traction tape cuisses
behind-back-clap-pull-up|Traction claquée dans le dos
switch-up|Traction changement de prise
one-arm-pull-up-negative|Traction supination un bras négative
one-arm-chin-up|Traction supination à un bras
one-arm-pull-up|Traction à un bras
weighted-one-arm-chin-up|Traction supination un bras lestée
high-one-arm-pull-up|Traction haute à un bras
muscle-up-negative|Muscle-up négatif
banded-muscle-up|Muscle-up avec élastique
jump-muscle-up|Muscle-up sauté
kipping-muscle-up|Muscle-up kipping
muscle-up|Muscle-up
ring-muscle-up|Muscle-up aux anneaux
wide-muscle-up|Muscle-up large
strict-bar-muscle-up|Muscle-up strict à la barre
swing-muscle-up|Muscle-up balancé
l-sit-muscle-up|Muscle-up en L-sit
straddle-front-lever-muscle-up|Muscle-up front lever écarté à planche
weighted-muscle-up|Muscle-up lesté
one-arm-muscle-up|Muscle-up à un bras
front-lever-muscle-up-to-planche|Muscle-up front lever à planche
front-lever-tuck|Front lever groupé
front-lever-advanced-tuck|Front lever groupé avancé
front-lever-straddle|Front lever écarté
front-lever-one-leg|Front lever une jambe
front-lever-half-lay|Front lever demi-tendu
front-lever|Front lever
dead-front-lever|Front lever mort
front-lever-touch|Front lever touch
one-arm-front-lever|Front lever à un bras
front-lever-raise|Montée en front lever
tuck-ice-cream-maker|Ice cream maker groupé
ice-cream-maker|Ice cream maker
front-lever-row-tuck|Tirage front lever groupé
front-lever-row-advanced-tuck|Tirage front lever groupé avancé
front-lever-row-straddle|Tirage front lever écarté
front-lever-pull-up|Traction en front lever
front-lever-to-inverted|Front lever à suspension renversée
hang-pull-to-inverted|Montée corps tendu renversée
circle-front-lever|Front lever circulaire
victorian-forearms|Victorian sur avant-bras
victorian|Victorian
caruso|Caruso
reverse-planche|Planche inversée
german-hang|Suspension dorsale
skin-the-cat-tuck|Passage dorsal groupé
skin-the-cat-advanced-tuck|Passage dorsal groupé avancé
skin-the-cat|Passage dorsal
back-lever-tuck|Back lever groupé
back-lever-advanced-tuck|Back lever groupé avancé
back-lever-straddle|Back lever écarté
back-lever-one-leg|Back lever une jambe
back-lever|Back lever
back-lever-pullout|Sortie de back lever
german-hang-pullout|Sortie de suspension dorsale
bent-arm-pull-up-to-back-lever|Traction vers back lever
handstand-lower-to-back-lever|Équilibre descendu en back lever
back-lever-touch|Back lever touch
back-lever-pull-up|Traction en back lever
one-arm-back-lever|Back lever à un bras
incline-pelican-curl|Curl pélican incliné
pelican-curl|Curl pélican
hefesto-negative|Hefesto négatif
hefesto|Hefesto
back-lever-hefesto|Hefesto en back lever
archer-hefesto|Hefesto archer
entrada-de-angel|Entrée de l'ange
flag-support-press|Appui drapeau poussé
flag-tuck|Drapeau groupé
flag-vertical|Drapeau vertical
flag-advanced-tuck|Drapeau groupé avancé
flag-straddle|Drapeau écarté
human-flag|Drapeau
human-flag-raise|Montée en drapeau
human-flag-pull-up|Traction en drapeau
iron-cross-progression|Croix de fer assistée
iron-cross|Croix de fer
iron-cross-to-back-lever|Croix de fer à back lever
l-cross|Croix en L
azaryan-cross|Croix Azarian
v-cross|Croix en V
iron-cross-pullout|Sortie de croix de fer
hang-pull-to-back-lever|Montée bras tendus en back lever
butterfly-mount|Montée papillon
support-hang-cross|Appui, suspension, croix
inverted-cross|Croix renversée
elevator|Ascenseur
felge-forward-tuck|Felge avant groupé
kip-to-support|Kip à l'appui
felge-forward-pike|Felge avant carpé
felge-backward-tuck|Felge arrière groupé
back-kip-to-support|Kip arrière à l'appui
felge-backward-pike|Felge arrière carpé
straight-arm-kip-to-l-sit|Kip bras tendus en L-sit
felge-backward-straight-body|Felge arrière tendu
felge-forward-straight|Felge avant tendu
straight-arm-back-kip|Kip arrière bras tendus
back-kip-to-handstand|Kip arrière à l'équilibre
felge-backward-to-handstand|Felge arrière à l'équilibre
bar-swing|Balancé à la barre
glide-kip|Bascule glissée
long-hang-kip|Bascule longue
drop-kip|Bascule dorsale
bar-180|180 à la barre
swing-360|360 balancé
tornado|Tornado
alley-oop|Alley oop
giant|Grand tour
forward-giant|Grand tour avant
one-arm-giant|Grand tour à un bras
gienger|Gienger
tkatchev|Tkatchev
kovacs|Kovacs
wall-push-up|Pompe au mur
incline-push-up|Pompe inclinée
knee-push-up|Pompe sur les genoux
push-up|Pompe
diamond-push-up|Pompe diamant
knuckle-push-up|Pompe sur les poings
hand-release-push-up|Pompe mains décollées
hindu-push-up|Pompe hindoue
backhanded-push-up|Pompe sur le dos des mains
ring-wide-push-up|Pompe large aux anneaux
ring-push-up|Pompe aux anneaux
rto-push-up|Pompe anneaux tournés
archer-push-up|Pompe archer
ring-archer-push-up|Pompe archer aux anneaux
rto-archer-push-up|Pompe archer anneaux tournés
bulgarian-push-up|Pompe bulgare
pseudo-planche-push-up|Pompe pseudo planche
rto-pseudo-planche-push-up|Pompe pseudo planche anneaux tournés
rto-maltese-push-up|Pompe maltaise anneaux tournés
wall-pseudo-planche-push-up|Pompe pseudo planche au mur
ring-wall-pseudo-planche-push-up|Pompe pseudo planche mur et anneaux
wall-maltese-push-up|Pompe maltaise au mur
ring-wall-maltese-push-up|Pompe maltaise mur et anneaux
clap-push-up|Pompe claquée
slap-push-up|Pompe tapée
push-up-360|Pompe 360
russian-push-up|Pompe russe
incline-one-arm-push-up|Pompe à un bras inclinée
straddle-one-arm-push-up|Pompe à un bras jambes écartées
ring-straddle-one-arm-push-up|Pompe un bras écartée aux anneaux
one-arm-push-up|Pompe à un bras
ring-one-arm-push-up|Pompe à un bras aux anneaux
support-hold|Maintien à l'appui
jump-dip|Dips sauté
dip-negative|Dips négatif
dip|Dips
tuck-l-sit-dip|Dips en L-sit groupé
l-sit-dip|Dips en L-sit
straight-bar-dip|Dips à la barre droite
weighted-dip|Dips lesté
russian-dip|Dips russe
korean-dip|Dips coréen
impossible-dip|Dips impossible
one-arm-dip|Dips à un bras
ring-support|Maintien à l'appui aux anneaux
ring-rto-support|Maintien à l'appui anneaux tournés
ring-dip-negative|Dips négatif aux anneaux
ring-dip|Dips aux anneaux
rto-dip|Dips anneaux tournés
bulgarian-dip|Dips bulgare
ring-l-sit-dip|Dips en L-sit aux anneaux
ring-wide-dip|Dips large aux anneaux
rto-45-dip|Dips anneaux tournés à 45°
rto-75-dip|Dips anneaux tournés à 75°
rto-90-dip|Dips anneaux tournés à 90°
rto-90-lean-dip|Dips anneaux à 90° penché
wall-plank|Gainage au mur
box-handstand|Équilibre pieds sur box
wall-headstand|Équilibre sur la tête au mur
headstand|Équilibre sur la tête
wall-handstand|Équilibre au mur
chest-to-wall-handstand|Équilibre ventre au mur
handstand-kick-up|Montée à l'équilibre
forearm-stand|Équilibre sur avant-bras
handstand|Équilibre
tuck-handstand|Équilibre groupé
handstand-walk|Marche en équilibre
wall-handstand-shoulder-tap|Équilibre au mur touche épaules
hollow-back-handstand|Équilibre dos creux
japanese-handstand|Équilibre japonais
ring-shoulder-stand|Appui épaules aux anneaux
ring-strap-handstand|Équilibre aux sangles
ring-handstand|Équilibre aux anneaux
straddle-one-arm-handstand|Équilibre un bras écarté
one-arm-handstand|Équilibre à un bras
one-arm-elbow-lever-press-to-one-arm-handstand|Planche coude à équilibre un bras
pike-push-up|Pompe carpée
decline-pike-push-up|Pompe carpée déclinée
wall-headstand-push-up-negative|Pompe sur la tête négative au mur
wall-headstand-push-up|Pompe sur la tête au mur
wall-handstand-push-up|Pompe en équilibre au mur
handstand-push-up|Pompe en équilibre
ring-wide-handstand-push-up|Pompe en équilibre large anneaux
ring-strap-handstand-push-up|Pompe en équilibre aux sangles
ring-handstand-push-up|Pompe en équilibre aux anneaux
tiger-bend|Tiger bend
frogstand-press|Montée depuis la grenouille
wall-press-lean|Équilibre penché au mur
wall-straddle-press-negative|Descente écartée au mur
handstand-press-negative|Descente de force
handstand-press-walk|Montée de force marchée
bent-arm-press|Montée bras et corps fléchis
tuck-press|Montée groupée bras fléchis
bent-arm-pike-press|Montée carpée bras fléchis
l-sit-bent-arm-press|Montée L-sit bras fléchis
elevated-straddle-press|Montée écartée surélevée
chest-roll-press|Montée roulée corps tendu
press-handstand|Montée de force
bent-arm-straight-body-press|Montée corps tendu bras fléchis
l-sit-straddle-press|Montée écartée depuis L-sit
l-sit-pike-press|Montée carpée depuis L-sit
dip-to-handstand|Dips à équilibre
ring-bent-arm-press|Montée bras fléchis aux anneaux
ring-dip-to-handstand|Dips à équilibre aux anneaux
ring-straight-arm-straddle-press|Montée écartée bras tendus anneaux
ring-straight-arm-pike-press|Montée carpée bras tendus anneaux
planche-lean|Planche penchée
frog-stand|Grenouille
straight-arm-frog-stand|Grenouille bras tendus
turtle-planche|Planche tortue
ring-frog-stand|Grenouille aux anneaux
ring-straight-arm-frog-stand|Grenouille bras tendus anneaux
planche-tuck|Planche groupée
planche-advanced-tuck|Planche groupée avancée
planche-straddle|Planche écartée
planche-half-lay|Planche demi-tendue
planche|Planche
ring-planche-tuck|Planche groupée aux anneaux
ring-planche-advanced-tuck|Planche groupée avancée anneaux
ring-planche-straddle|Planche écartée aux anneaux
ring-planche-half-lay|Planche demi-tendue anneaux
ring-planche|Planche aux anneaux
pseudo-planche-hold|Maintien à 90 degrés
dead-planche|Planche morte
prayer-planche|Planche prière
forearm-planche|Planche sur avant-bras
one-arm-forearm-planche|Planche sur un avant-bras
one-arm-planche|Planche à un bras
planche-push-up-tuck|Pompe planche groupée
planche-push-up-advanced-tuck|Pompe planche groupée avancée
planche-push-up-straddle|Pompe planche écartée
planche-push-up-half-lay|Pompe planche demi-tendue
planche-push-up|Pompe en planche
ring-planche-push-up-tuck|Pompe planche groupée anneaux
ring-planche-push-up-advanced-tuck|Pompe planche avancée anneaux
ring-planche-push-up-straddle|Pompe planche écartée anneaux
ring-planche-push-up-half-lay|Pompe planche demi-tendue anneaux
ring-planche-push-up|Pompe en planche aux anneaux
straddle-planche-to-handstand|Planche écartée à équilibre
ring-straddle-planche-to-handstand|Planche écartée à équilibre anneaux
planche-to-handstand|Planche complète à équilibre
ring-planche-to-handstand|Planche complète à équilibre anneaux
planche-pelican-push-up|Pompe pélican en planche
van-gelder|Van Gelder
one-arm-planche-push-up|Pompe en planche à un bras
maltese-straddle|Maltaise écartée
maltese|Maltaise
elbow-lever-straddle|Planche coude écartée
elbow-lever-one-leg|Planche coude une jambe
elbow-lever|Planche coude
ring-elbow-lever|Planche coude aux anneaux
one-arm-elbow-lever-straddle|Planche coude un bras écartée
one-arm-elbow-lever|Planche coude à un bras
wrist-prep|Préparation des poignets
shoulder-dislocate|Passage d'épaules
wall-shoulder-opener|Ouverture d'épaules au mur
seated-pike-leg-lift|Lever de jambes assis
tuck-up-crunch|Crunch groupé
l-sit-foot-supported|L-sit pieds au sol
l-sit-one-leg-supported|L-sit un pied au sol
l-sit-tuck|L-sit groupé
l-sit-one-leg-bent|L-sit une jambe pliée
l-sit|L-sit
l-sit-straddle|L-sit écarté
ring-rto-l-sit|L-sit anneaux tournés
ring-rto-straddle-l|L-sit écarté anneaux tournés
v-sit-45|V-sit à 45°
v-sit-75|V-sit à 75°
v-sit|V-sit
ring-v-sit|V-sit à 90° aux anneaux
v-sit-120|V-sit à 120°
v-sit-140|V-sit à 140°
v-sit-155|V-sit à 155°
v-sit-170|V-sit à 170°
manna|Manna
lying-tuck-raise|Lever de genoux au sol
lying-leg-raise|Lever de jambes au sol
flutter-kick|Battements de jambes
hanging-knee-raise|Relevé de genoux suspendu
hanging-leg-raise|Relevé de jambes suspendu
bent-leg-toes-to-bar|Pieds à la barre genoux pliés
toes-to-bar|Pieds à la barre
windshield-wiper|Essuie-glaces
ankle-weight-toes-to-bar|Pieds à la barre lesté
one-arm-toes-to-bar|Pieds à la barre à un bras
reverse-crunch|Crunch inversé
dragon-flag-tuck-negative|Dragon flag groupé négatif
dragon-flag-advanced-tuck|Dragon flag groupé avancé
dragon-flag-straddle|Dragon flag écarté ou une jambe
dragon-flag|Dragon flag
weighted-dragon-flag|Dragon flag lesté
one-arm-dragon-flag|Dragon flag à un bras
shoulder-flag|Drapeau sur l'épaule
dragon-press-one-leg|Dragon press une jambe
dragon-press|Dragon press
one-arm-dragon-press|Dragon press à un bras
dead-bug|Dead bug
plank|Gainage planche
side-plank|Gainage latéral
reverse-plank|Gainage dorsal
hollow-hold|Gainage creux
hollow-rock|Bascule en creux
extended-plank|Gainage bras allongés
straddle-one-arm-plank|Gainage un bras jambes écartées
one-arm-plank|Gainage à un bras
one-arm-one-leg-plank|Gainage un bras une jambe
pallof-press-band|Pallof press à l'élastique
pallof-press-ring|Pallof press aux anneaux
ab-wheel-knees|Roue abdominale à genoux
ring-ab-rollout|Déroulé abdominal aux anneaux
ab-wheel-ramp|Roue abdominale debout sur rampe
ab-wheel-negative|Roue abdominale debout négative
ab-wheel|Roue abdominale debout
weighted-ab-wheel|Roue abdominale lestée
one-arm-ab-wheel|Roue abdominale à un bras
crunch|Crunch
sit-up|Relevé de buste
bicycle-crunch|Crunch vélo
russian-twist|Rotation russe
jackknife|Couteau suisse
reverse-hyperextension|Extension lombaire inversée
hyperextension|Extension lombaire
arch-hold|Gainage cambré
shoulder-bridge|Pont sur les épaules
table-bridge|Pont en table
angled-bridge|Pont incliné
head-bridge|Pont sur la tête
bridge|Pont
bridge-push-up|Pompe en pont
decline-bridge|Pont décliné
one-leg-bridge|Pont sur une jambe
decline-one-leg-bridge|Pont décliné sur une jambe
one-arm-head-bridge|Pont sur la tête à un bras
one-arm-bridge|Pont à un bras
bridge-wall-walk|Descente en pont au mur
closing-bridge|Pont fermé
bridge-stand-to-stand|Pont debout à debout
forward-roll|Roulade avant
backward-roll|Roulade arrière
dive-roll|Roulade plongée
cartwheel|Roue
one-handed-cartwheel|Roue à une main
roundoff|Rondade
backward-roll-to-handstand|Roulade arrière à l'équilibre
kip-up|Saut carpé au sol
assisted-squat|Squat assisté
parallel-squat|Squat parallèle
squat|Squat
wall-sit|Chaise au mur
calf-raise|Extension des mollets
lunge|Fente
split-squat|Squat fendu
hindu-squat|Squat hindou
side-to-side-squat|Squat latéral
cossack-squat|Squat cosaque
bulgarian-split-squat|Squat bulgare
step-up|Montée sur box
deep-step-up|Montée profonde sur box
partial-pistol-squat|Pistol squat partiel
assisted-pistol-squat|Pistol squat assisté
pistol-squat|Pistol squat
weighted-pistol-squat|Pistol squat lesté
elevated-friction-pistol-squat|Pistol squat surélevé avec friction
dragon-squat|Dragon squat
shrimp-squat-beginner|Shrimp squat débutant
shrimp-squat-intermediate|Shrimp squat intermédiaire
airborne-squat|Airborne squat
shrimp-squat|Shrimp squat
shrimp-squat-two-hand|Shrimp squat à deux mains
shrimp-squat-elevated|Shrimp squat surélevé
shrimp-squat-elevated-two-hand|Shrimp squat surélevé deux mains
reverse-nordic|Nordic inversé
sissy-squat|Sissy squat
matrix-squat|Matrix squat
natural-one-leg-extension|Extension naturelle à une jambe
one-leg-sissy-squat|Sissy squat à une jambe
glute-bridge|Pont fessier
hip-thrust|Relevé de bassin
single-leg-glute-bridge|Pont fessier à une jambe
single-leg-hip-thrust|Relevé de bassin à une jambe
one-leg-deadlift|Soulevé de terre à une jambe
hamstring-slide|Glissé ischios
single-leg-hamstring-slide|Glissé ischios à une jambe
nordic-curl-90-hip|Nordic curl hanches à 90°
nordic-curl-45-hip|Nordic curl hanches à 45°
banded-nordic-curl|Nordic curl avec élastique
nordic-curl-negative|Nordic curl négatif
nordic-curl|Nordic curl
nordic-curl-arms-overhead|Nordic curl bras levés
nordic-curl-tuck-one-leg|Nordic curl une jambe groupé
nordic-curl-one-leg|Nordic curl à une jambe
squat-jump|Squat sauté
lateral-jump|Saut latéral
lunge-jump|Fente sautée
tuck-jump|Saut groupé
broad-jump|Saut en longueur
frog-jump|Saut de grenouille
box-jump|Saut sur box
pike-jump|Saut carpé
straddle-jump|Saut écarté
single-leg-hop|Saut à une jambe
depth-jump|Saut en contrebas
jumping-jack|Jumping jack
mountain-climber|Mountain climber
bear-crawl|Marche de l'ours
squat-thrust|Squat thrust
burpee|Burpee
burpee-broad-jump|Burpee saut en longueur
jump-rope|Corde à sauter
squat-sky-reach|Squat bras au ciel
pike-stretch|Flexion avant jambes tendues
pancake|Écart facial buste au sol
front-split|Grand écart
side-split|Grand écart facial
standing-split|Grand écart debout
suspended-split|Grand écart suspendu
oversplit|Grand écart dépassé`;
export const FR = Object.fromEntries(T.trim().split('\n').map(l => l.split('|')));
export const FAMILY_FR = { 'Dips': 'Dips', 'Planche': 'Planche', 'Push-ups': 'Pompes', 'Handstand push-ups': 'Pompes en équilibre', 'Press to handstand': 'Montées de force', 'Elbow lever': 'Planche coude', 'Headstand & frog stand': 'Équilibre tête et grenouille', 'Handstand': 'Équilibre', 'Front lever': 'Front lever', 'Back lever': 'Back lever', 'Human flag': 'Drapeau', 'Cross': 'Croix', 'Muscle-up': 'Muscle-up', 'Swings & kips': 'Balancés et kips', 'Rows': 'Tirages', 'Hangs': 'Suspensions', 'Pull-ups': 'Tractions', 'L-sit & V-sit': 'L-sit et V-sit', 'Dragon flag': 'Dragon flag', 'Leg raises': 'Relevés de jambes', 'Planks': 'Gainage', 'Abs': 'Abdominaux', 'Bridges': 'Ponts', 'Tumbling': 'Acrobatie', 'Pistol': 'Pistol', 'Shrimp & sissy': 'Shrimp et sissy', 'Nordic & hamstrings': 'Nordic et ischios', 'Lunges': 'Fentes', 'Jumps': 'Sauts', 'Flexibility': 'Souplesse', 'Squat': 'Squat' };

// Langue des noms : 'en' (défaut) ou 'fr'.
const KEY = 'caliskills.names';
let cur = 'en'; try { if (localStorage.getItem(KEY) === 'fr') cur = 'fr'; } catch (e) { /* stockage indisponible */ }
export const namesLang = () => cur;
export const setNamesLang = l => { cur = l === 'fr' ? 'fr' : 'en'; try { localStorage.setItem(KEY, cur); } catch (e) { /* stockage indisponible */ } };
export const familyLabel = n => (cur === 'fr' && FAMILY_FR[n]) || n;

// Recherche dans les deux langues, quel que soit l'affichage : sans accents, tirets ni pluriels, mots dans n'importe quel ordre.
const ALSO = [[/push-up/, 'pompe'], [/pull-up/, 'traction'], [/chin-up/, 'traction chin up'], [/(^|-)dips?(-|$)/, 'dips repulsion'], [/handstand/, 'equilibre poirier atr appui tendu renverse'], [/headstand/, 'poirier trepied'], [/forearm-stand/, 'equilibre'], [/elbow-lever/, 'planche coude'], [/(^|-)row/, 'tirage rowing australienne'], [/hang/, 'suspension'], [/planche/, 'planche'], [/plank|hollow/, 'gainage planche'], [/flag/, 'drapeau'], [/cross/, 'croix'], [/lunge/, 'fente'], [/bridge/, 'pont'], [/jump|hop/, 'saut'], [/leg-raise|knee-raise|toes-to-bar/, 'releve jambes genoux'], [/ab-wheel|rollout/, 'roue abdominale'], [/press/, 'montee force developpe'], [/split/, 'grand ecart'], [/skin-the-cat|german-hang/, 'passage dorsal'], [/ring|rto/, 'anneaux rings'], [/wall/, 'mur'], [/one-arm/, 'un bras unilateral'], [/tuck/, 'groupe'], [/straddle/, 'ecarte'], [/pike/, 'carpe'], [/crunch|sit-up/, 'abdos abdominaux'], [/frog/, 'grenouille'], [/squat/, 'squat flexion'], [/muscle-up/, 'traction dips']];
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const stem = w => (w.length > 2 && !/ss$/.test(w) ? w.replace(/[sx]$/, '') : w);
const INDEX = new Map();
const entry = s => { if (!INDEX.has(s.id)) { const w = t => fold(t).split(' ').map(stem); INDEX.set(s.id, { names: [s.en, FR[s.id] || ''].map(t => w(t).join(' ')), words: [...new Set(w([s.en, s.id, FR[s.id] || '', ...ALSO.filter(([re]) => re.test(s.id)).map(a => a[1])].join(' ')))] }); } return INDEX.get(s.id); };
export function searchSkills(skills, q) {
  const words = fold(q).split(' ').filter(Boolean).map(stem); if (!words.length) return null;
  const full = words.join(' '), glued = words.join('');
  return skills.map(s => {
    const e = entry(s); let c = 0;
    if (e.names.includes(full)) c = 1000; else if (e.names.some(n => n.startsWith(full))) c = 600; else if (e.names.some(n => (' ' + n).includes(' ' + full))) c = 500;
    else if (words.every(w => e.words.some(x => x.startsWith(w)))) c = 200 + (words.every(w => e.names.some(n => (' ' + n).includes(' ' + w))) ? 100 : 0);
    else if (glued.length > 3 && e.names.some(n => n.replace(/ /g, '').includes(glued))) c = 150;   // « pushup », « pullup »
    return { s, c: c && c + (s.landmark ? 30 : 0) - s.tier * 3 - Math.min(...e.names.filter(Boolean).map(n => n.length)) * .3 };
  }).filter(o => o.c > 0).sort((a, b) => b.c - a.c).map(o => o.s);
}
