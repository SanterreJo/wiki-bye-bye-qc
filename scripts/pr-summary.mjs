import fs from 'node:fs';
import { parseEditionMarkdown, parseSketchMarkdown } from './parse-markdown.mjs';

const files = process.argv
  .slice(2)
  .filter((f) => f.endsWith('.md') && fs.existsSync(f));

if (files.length === 0) {
  process.exit(0);
}

const lines = [
  '### Aperçu des modifications de données',
  '',
  '| Fichier | Titre | Références | Liens externes |',
  '| :--- | :--- | :---: | :---: |',
];

function escapeMarkdownCell(input) {
  return String(input ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/`/g, '\\`')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .trim();
}

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  const parsed = file.endsWith('edition.md')
    ? parseEditionMarkdown(raw, file)
    : parseSketchMarkdown(raw, file);
  const title = escapeMarkdownCell(parsed.title || parsed.slug || file);
  const safeFile = escapeMarkdownCell(file);
  const refs = Array.isArray(parsed.sketchReferences) ? parsed.sketchReferences.length : '—';
  const extCount =
    (parsed.externalSources?.length ?? 0) +
    (parsed.sketchReferences ?? []).reduce(
      (sum, r) => sum + (r.externalSources?.length ?? 0),
      0
    );
  lines.push(`| \`${safeFile}\` | ${title} | ${refs} | ${extCount} |`);
}

lines.push('', 'Validation Markdown et vérification des liens externes terminées.');
console.log(lines.join('\n'));
