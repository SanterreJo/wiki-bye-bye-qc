import fs from 'node:fs';
import path from 'node:path';
import { parseEditionMarkdown, parseSketchMarkdown } from './parse-markdown.mjs';

const ALLOWED_DOMAINS = new Set([
  'Politique',
  'Télé québécoise',
  'Culture pop & Web',
  'Société & Actualité',
  'Pub & Mème',
  'Cinéma & Musique',
  'Sport',
]);

const errors = [];
const fail = (file, msg) => errors.push(`${file}: ${msg}`);

function isValidHttpUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function validateSources(sources, file, ctx, requireAtLeastOne = false) {
  if (!Array.isArray(sources)) {
    fail(file, `${ctx}: sources externes invalides.`);
    return;
  }
  if (requireAtLeastOne && sources.length === 0) {
    fail(file, `${ctx}: au moins une source externe (- [Média — Titre](https://...)) est requise.`);
    return;
  }
  const seenUrls = new Set();
  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    if (!src.title) fail(file, `${ctx} source #${i + 1}: titre manquant.`);
    if (!src.publisher) fail(file, `${ctx} source #${i + 1}: média manquant.`);
    if (!src.url || !isValidHttpUrl(src.url)) {
      fail(file, `${ctx} source #${i + 1}: URL invalide (${src.url}).`);
    } else if (seenUrls.has(src.url)) {
      fail(file, `${ctx} source #${i + 1}: URL en double (${src.url}).`);
    } else {
      seenUrls.add(src.url);
    }
  }
}

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  console.error('Dossier data/ introuvable.');
  process.exit(1);
}

const yearDirs = fs
  .readdirSync(dataDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

if (yearDirs.length === 0) {
  console.error('Aucun dossier d’édition trouvé dans data/.');
  process.exit(1);
}

const globalSlugs = new Map();
let editionCount = 0;
let sketchCount = 0;
let refCount = 0;

for (const yearName of yearDirs) {
  const dirPath = path.join(dataDir, yearName);
  const editionFile = path.join(dirPath, 'edition.md');
  const relEdition = `data/${yearName}/edition.md`;

  if (!fs.existsSync(editionFile)) {
    fail(relEdition, 'Fichier edition.md manquant dans ce dossier.');
    continue;
  }

  let edition;
  try {
    edition = parseEditionMarkdown(fs.readFileSync(editionFile, 'utf8'), relEdition);
  } catch (err) {
    fail(relEdition, err instanceof Error ? err.message : String(err));
    continue;
  }

  editionCount++;
  if (!edition.slug || !/^bye-bye-\d{4}$/.test(edition.slug)) {
    fail(relEdition, `"slug" doit suivre le format bye-bye-AAAA (reçu : ${edition.slug}).`);
  } else if (globalSlugs.has(edition.slug)) {
    fail(relEdition, `Slug en double "${edition.slug}" (déjà dans ${globalSlugs.get(edition.slug)}).`);
  } else {
    globalSlugs.set(edition.slug, relEdition);
  }

  if (!edition.title) fail(relEdition, '"title" est obligatoire.');
  if (!Number.isInteger(edition.year) || edition.year < 1968 || edition.year > 2100) {
    fail(relEdition, `"year" invalide (${edition.year}).`);
  }
  if (!edition.summary) fail(relEdition, 'Résumé manquant après l’en-tête YAML.');
  if (edition.externalSources) {
    validateSources(edition.externalSources, relEdition, 'edition');
  }

  const sketchFiles = fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith('.md') && f !== 'edition.md')
    .sort();

  const ordersInEdition = new Map();

  for (const fileName of sketchFiles) {
    const relPath = `data/${yearName}/${fileName}`;
    let sk;
    try {
      sk = parseSketchMarkdown(fs.readFileSync(path.join(dirPath, fileName), 'utf8'), relPath);
    } catch (err) {
      fail(relPath, err instanceof Error ? err.message : String(err));
      continue;
    }

    sketchCount++;
    if (!sk.slug || !/^[a-z0-9-]+$/.test(sk.slug)) {
      fail(relPath, `"slug" invalide (minuscules, chiffres et tirets uniquement) : ${sk.slug}`);
    } else if (globalSlugs.has(sk.slug)) {
      fail(relPath, `Slug en double "${sk.slug}" (déjà dans ${globalSlugs.get(sk.slug)}).`);
    } else {
      globalSlugs.set(sk.slug, relPath);
    }

    if (!sk.title) fail(relPath, '"title" est obligatoire.');
    if (!Number.isInteger(sk.orderInEdition) || sk.orderInEdition < 1) {
      fail(relPath, '"order" doit être un entier >= 1.');
    } else if (ordersInEdition.has(sk.orderInEdition)) {
      fail(
        relPath,
        `"order" ${sk.orderInEdition} déjà utilisé par ${ordersInEdition.get(sk.orderInEdition)}.`
      );
    } else {
      ordersInEdition.set(sk.orderInEdition, relPath);
    }

    if (!sk.summary) fail(relPath, 'Résumé manquant avant la première section ##.');
    if (!Array.isArray(sk.categories) || sk.categories.length === 0) {
      fail(relPath, '"categories" doit contenir au moins un thème.');
    }
    if (sk.externalSources) {
      validateSources(sk.externalSources, relPath, '## Liens');
    }

    for (let i = 0; i < sk.cast.length; i++) {
      const c = sk.cast[i];
      if (!c.actor || !c.role) {
        fail(relPath, `cast #${i + 1}: "actor" et "role" sont obligatoires.`);
      }
      if (c.actorUrl && !isValidHttpUrl(c.actorUrl)) {
        fail(relPath, `cast #${i + 1}: actorUrl invalide (${c.actorUrl}).`);
      }
      if (c.roleUrl && !isValidHttpUrl(c.roleUrl)) {
        fail(relPath, `cast #${i + 1}: roleUrl invalide (${c.roleUrl}).`);
      }
    }

    for (let i = 0; i < sk.sketchReferences.length; i++) {
      const ref = sk.sketchReferences[i];
      refCount++;
      const ctx = `section ## #${i + 1} (« ${ref.title} »)`;
      if (!ref.title) fail(relPath, `${ctx}: titre manquant.`);
      if (!ref.explanation) fail(relPath, `${ctx}: texte d’explication manquant.`);
      if (!ALLOWED_DOMAINS.has(ref.domain)) {
        fail(
          relPath,
          `${ctx}: "*Domaine : ...*" invalide ("${ref.domain}"). Valeurs admises : ${Array.from(ALLOWED_DOMAINS).join(', ')}.`
        );
      }
      if (ref.timestamp && !/^\d{2}:\d{2}$/.test(ref.timestamp)) {
        fail(relPath, `${ctx}: repère temporel doit être au format MM:SS (reçu : ${ref.timestamp}).`);
      }
      validateSources(ref.externalSources, relPath, ctx, true);
    }
  }
}

if (errors.length > 0) {
  console.error(`\n❌ Validation échouée (${errors.length} erreur${errors.length > 1 ? 's' : ''}) :\n`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`✅ Données Markdown valides : ${editionCount} édition(s), ${sketchCount} sketchs, ${refCount} références.`);
