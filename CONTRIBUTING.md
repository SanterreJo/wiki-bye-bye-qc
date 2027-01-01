# Contribuer à Wiki Bye Bye

Les corrections et ajouts se font par **Pull Request** directement sur les fichiers **Markdown** dans `data/` (un dossier par édition, un fichier `.md` par sketch).

## 1. Corriger ou enrichir un sketch (directement dans GitHub)

1. Ouvrez la fiche du sketch sur le site et cliquez sur **Modifier sur GitHub** en bas de page — ou ouvrez le fichier dans `data/<année>/` (ex. `data/2026/04-maneman-2026.md`).
2. Cliquez sur l’icône crayon (*Edit this file*).
3. Ajoutez ou corrigez votre texte et proposez les changements : GitHub crée la Pull Request automatiquement.

### Exemple d’une référence en Markdown

```markdown
## 00:52 — Titre de l’élément référencé
*Domaine : Pub & Mème*

Courte explication claire (1 à 2 phrases) du contexte.

> Citation optionnelle du sketch.

- [Wikipédia — Titre de la page](https://fr.wikipedia.org/wiki/...)
- [La Presse — Titre de l’article](https://www.lapresse.ca/...) · 15 novembre 2026
```

### Domaines acceptés
- `Politique`
- `Télé québécoise`
- `Culture pop & Web`
- `Société & Actualité`
- `Pub & Mème`
- `Cinéma & Musique`
- `Sport`

## 2. Ajouter un nouveau sketch

Créez un fichier `data/<année>/<numero>-<slug>.md` (ex. `data/2026/27-mon-sketch.md`) en vous inspirant d’un fichier existant. Il est compilé et intégré automatiquement au build.

## 3. Ajouter une nouvelle édition

1. Créez un dossier `data/<année>/` (ex. `data/2025/`).
2. Ajoutez `data/<année>/edition.md`.
3. Ajoutez les sketchs dans le même dossier (`01-....md`, `02-....md`, etc.).

## 4. Règles éditoriales et juridiques

- **Neutralité et exactitude** : rédigez des explications courtes, factuelles et neutres, appuyées sur des sources publiques fiables (Wikipédia, médias établis, sites institutionnels).
- **Vie privée** : ne publiez aucun renseignement personnel sur des particuliers non publics.
- **Citations courtes uniquement** : limitez les blocs `>` à de brefs extraits utiles à la compréhension de la référence ; les dialogues et marques de tiers demeurent la propriété de leurs ayants droit (voir [LICENSE](LICENSE)).
- **Projet indépendant** : Wiki Bye Bye n’est pas affilié à Radio-Canada ni aux producteurs du *Bye Bye*.

## 5. Vérification locale (facultatif)

```bash
npm run validate:data
npm test
```

Chaque Pull Request exécute automatiquement la validation Markdown/YAML, les tests et une vérification anti-`404` sur les liens externes des fichiers modifiés.
