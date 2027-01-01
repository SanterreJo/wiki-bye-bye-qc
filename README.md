# Wiki Bye Bye

Index statique des sketchs du *Bye Bye* et de leurs références, avec liens directs vers Wikipédia et la presse québécoise.

**Site en ligne :** <https://santerrejo.github.io/wiki-bye-bye-qc/>

## Structure des données (Markdown dans Git)

Chaque édition a son dossier sous `data/<année>/`, avec un fichier `edition.md` et un fichier Markdown par sketch :

```text
data/
  2026/
    edition.md
    01-ouverture-2026-brule.md
    ...
    26-tarifs-douaniers-chanson-2026.md
```

Les fichiers `.md` sont compilés au build par Vite. Pour proposer une correction, ajouter un lien ou documenter une autre édition, consultez [CONTRIBUTING.md](CONTRIBUTING.md).

## Développement local

```bash
npm install
npm run dev
```

## Vérification

```bash
npm run validate:data
npm run typecheck
npm test
npm run build
npm run check:links
```

## Déploiement sur GitHub Pages

- `.github/workflows/ci.yml` — validation Markdown (`validate:data`), TypeScript, tests, build, export de l’artefact `dist/` et vérification anti-`404` sur les liens des fichiers modifiés en PR.
- `.github/workflows/deploy.yml` — déploiement automatique sur **GitHub Pages** à chaque push sur `main` (avec pré-rendu HTML/SEO par route, `404.html` et `sitemap.xml`).
- `.github/workflows/check-links.yml` — vérification hebdomadaire de l’ensemble des liens externes.

## Licence

Code source sous licence **MIT**, contenu éditorial (`data/`) sous **CC BY-SA 4.0** — voir [LICENSE](LICENSE).
