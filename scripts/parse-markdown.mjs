import { parse as parseYaml } from 'yaml';

/**
 * Splits a Markdown document with YAML frontmatter (--- ... ---) into { data, body }.
 */
export function splitFrontmatter(raw, fileLabel = 'fichier') {
  const normalized = raw.replace(/\r\n/g, '\n');
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) {
    throw new Error(`${fileLabel}: en-tête YAML (--- ... ---) manquant ou mal fermé.`);
  }
  let data;
  try {
    data = parseYaml(match[1]) ?? {};
  } catch (err) {
    throw new Error(`${fileLabel}: YAML invalide — ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`${fileLabel}: l’en-tête YAML doit être un objet clé/valeur.`);
  }
  return { data, body: match[2].trim() };
}

function parseInfobox(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .filter((r) => r && r.label && r.value)
      .map((r) => ({ label: String(r.label).trim(), value: String(r.value).trim() }));
  }
  if (typeof raw === 'object') {
    return Object.entries(raw)
      .filter(([, val]) => val !== undefined && val !== null && String(val).trim() !== '')
      .map(([label, val]) => ({ label: String(label).trim(), value: String(val).trim() }));
  }
  return [];
}

function derivePublisherFromUrl(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    if (host.includes('wikipedia.org')) return 'Wikipédia';
    if (host.includes('radio-canada.ca')) return 'Radio-Canada';
    if (host.includes('lapresse.ca')) return 'La Presse';
    if (host.includes('ledevoir.com')) return 'Le Devoir';
    if (host.includes('journaldemontreal.com')) return 'Le Journal de Montréal';
    if (host.includes('journaldequebec.com')) return 'Le Journal de Québec';
    if (host.includes('noovo.info')) return 'Noovo Info';
    return host;
  } catch {
    return 'Source';
  }
}

/**
 * Parses a Markdown bullet link line:
 *   - [Publisher — Title](https://example.com/path_(with_parens))
 *   - [Publisher — Title](https://example.com/...) · 2026-11-03
 */
export function parseSourceLine(line) {
  const trimmed = line.trim();
  if (!/^[-*]\s+\[/.test(trimmed)) return null;

  let body = trimmed.replace(/^[-*]\s+\[/, '');
  let date;

  // Optional trailing " · <date>"
  const dateMatch = body.match(/\)\s*·\s*([^·]+)$/);
  if (dateMatch) {
    date = dateMatch[1].trim();
    body = body.slice(0, body.length - dateMatch[0].length) + ')';
  }

  const splitIdx = body.lastIndexOf('](http');
  if (splitIdx < 0 || !body.endsWith(')')) return null;

  const label = body.slice(0, splitIdx).trim();
  const url = body.slice(splitIdx + 2, -1).trim();
  if (!url) return null;

  let publisher;
  let title;
  const sepMatch = label.match(/^(.+?)\s+(?:—|--)\s+(.+)$/);
  if (sepMatch) {
    publisher = sepMatch[1].trim();
    title = sepMatch[2].trim();
  } else {
    publisher = derivePublisherFromUrl(url);
    title = label;
  }

  const source = { title, url, publisher };
  if (date) source.date = date;
  return source;
}

function splitSections(body) {
  const lines = body.split('\n');
  const preamble = [];
  const sections = [];
  let current = null;

  for (const line of lines) {
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      current = { heading: h2[1].trim(), lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      preamble.push(line);
    }
  }

  return {
    preamble: preamble.join('\n').trim(),
    sections,
  };
}

export function parseEditionMarkdown(raw, fileLabel = 'edition.md') {
  const { data, body } = splitFrontmatter(raw, fileLabel);
  const { preamble, sections } = splitSections(body);

  const externalSources = [];
  for (const sec of sections) {
    if (/^liens/i.test(sec.heading)) {
      for (const line of sec.lines) {
        const parsed = parseSourceLine(line);
        if (parsed) externalSources.push(parsed);
      }
    }
  }

  return {
    slug: String(data.slug ?? '').trim(),
    title: String(data.title ?? '').trim(),
    subtitle: data.subtitle ? String(data.subtitle).trim() : undefined,
    year: typeof data.year === 'number' ? data.year : Number(data.year),
    summary: preamble,
    infoboxRows: parseInfobox(data.infobox),
    externalSources: externalSources.length > 0 ? externalSources : undefined,
  };
}

export function parseSketchMarkdown(raw, fileLabel = 'sketch.md') {
  const { data, body } = splitFrontmatter(raw, fileLabel);
  const { preamble, sections } = splitSections(body);

  const slug = String(data.slug ?? '').trim();
  const sketchReferences = [];
  const externalSources = [];

  for (const sec of sections) {
    if (/^liens$/i.test(sec.heading)) {
      for (const line of sec.lines) {
        const parsed = parseSourceLine(line);
        if (parsed) externalSources.push(parsed);
      }
      continue;
    }

    let timestamp;
    let title = sec.heading;
    const tsMatch = sec.heading.match(/^(\d{2}:\d{2})\s*(?:—|--|-|:)\s*(.+)$/);
    if (tsMatch) {
      timestamp = tsMatch[1].trim();
      title = tsMatch[2].trim();
    }

    let domain = '';
    const explanationLines = [];
    const quoteLines = [];
    const refSources = [];

    for (const line of sec.lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      const domMatch = trimmed.match(/^\*?Domaine\s*:\s*([^*]+?)\*?$/i);
      if (domMatch && !domain) {
        domain = domMatch[1].trim();
        continue;
      }

      if (trimmed.startsWith('>')) {
        quoteLines.push(trimmed.replace(/^>\s?/, '').trim());
        continue;
      }

      const src = parseSourceLine(trimmed);
      if (src) {
        refSources.push(src);
        continue;
      }

      explanationLines.push(trimmed);
    }

    const refIndex = sketchReferences.length + 1;
    const ref = {
      id: `${slug}-ref-${refIndex}`,
      title,
      domain,
      explanation: explanationLines.join(' ').trim(),
      externalSources: refSources,
    };
    if (timestamp) ref.timestamp = timestamp;
    if (quoteLines.length > 0) ref.quote = quoteLines.join(' ').trim();

    sketchReferences.push(ref);
  }

  const cast = Array.isArray(data.cast)
    ? data.cast.map((c) => {
        const entry = {
          actor: String(c?.actor ?? '').trim(),
          role: String(c?.role ?? '').trim(),
        };
        if (c?.actorUrl) entry.actorUrl = String(c.actorUrl).trim();
        if (c?.roleUrl) entry.roleUrl = String(c.roleUrl).trim();
        if (c?.cameo || c?.isCameo) entry.isCameo = true;
        return entry;
      })
    : [];

  const categories = Array.isArray(data.categories)
    ? data.categories.map((c) => String(c).trim()).filter(Boolean)
    : [];

  const sketch = {
    slug,
    title: String(data.title ?? '').trim(),
    orderInEdition:
      typeof data.order === 'number'
        ? data.order
        : typeof data.orderInEdition === 'number'
          ? data.orderInEdition
          : Number(data.order ?? data.orderInEdition),
    summary: preamble,
    infoboxRows: parseInfobox(data.infobox),
    sketchReferences,
    cast,
    categories,
  };

  if (data.duration) sketch.duration = String(data.duration).trim();
  if (externalSources.length > 0) sketch.externalSources = externalSources;

  return sketch;
}
