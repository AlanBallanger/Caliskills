# Caliskills

Arbre de compétences de callisthénie, en PWA (installable, hors ligne, sans compte).
472 compétences, 580 liens de dépendance, progression en 3 niveaux par compétence, stockée sur l'appareil.

## Lancer en local

Aucune étape de build : des fichiers statiques et des modules JS.

```bash
python3 -m http.server 8000   # puis http://localhost:8000
```

Le service worker n'est actif qu'en `localhost` ou en HTTPS.

## Publier

Déploiement par GitHub Actions (`.github/workflows/pages.yml`) à chaque push sur `main` ; réglage : Settings, Pages, Source « GitHub Actions ». Tous les chemins sont relatifs.
Changer `VERSION` dans `sw.js` à chaque livraison pour renouveler le cache hors ligne.

## Organisation

| Fichier | Rôle |
|---|---|
| `js/state.js` | Données, régions, progression (localStorage), calculs d'objectifs |
| `js/layout.js` | Disposition d'une région : rangs par profondeur de chaîne, ordre par barycentre |
| `js/hub.js` | Accueil : centre, Fondations, régions, prochaines compétences |
| `js/region.js` | Carte d'une région : déplacement, zoom, pincement, mise en évidence |
| `js/app.js` | Routeur, fiche de compétence, objectifs, réglages, recherche |
| `data/` | `skills.json`, `dependencies.json`, `categories.json`, `validation.json` |

## Règles de progression (provisoires)

- Une compétence est **débloquée** quand tous ses prérequis sont au niveau 2 (`UNLOCK_LEVEL`).
- Elle est **maîtrisée** au niveau 3 (`MASTER_LEVEL`).
- Atteindre le niveau 2 valide les prérequis (réglable).
- Au plus 5 objectifs ; les étapes restantes sont calculées sur tous les prérequis.

## Régions

Les catégories de la source (Pull, Push, Core, Legs) sont complétées par :
**Équilibre** (les 33 compétences de handstand, tirées de Push) et **Préparation** (les 14 compétences sans aucun lien).
**Fondations** regroupe les 80 compétences de palier 1 (vue transversale).

## Données

`data/` provient d'une extraction du catalogue public de l'app de référence (Calisthenics Skill Tree & Map).
`validation.json` détaille les contrôles : totaux, absence de cycle, prérequis introuvables, liens entre familles.
C'est un jeu de travail pour concevoir la structure : avant toute publication, vérifier les conditions
de réutilisation et remplacer noms, seuils et textes par du contenu propre au projet.
