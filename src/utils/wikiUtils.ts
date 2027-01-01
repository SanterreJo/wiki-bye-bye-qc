import { ReferenceDomain, SketchReference, WikiArticle } from '../types/wiki';

export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export interface SearchHit {
  article: WikiArticle;
  score: number;
  matchContext?: string;
}

export function searchArticles(query: string, articles: WikiArticle[]): SearchHit[] {
  const q = normalizeText(query.trim());
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);

  const hits: SearchHit[] = [];

  for (const article of articles) {
    if (article.type !== 'sketch') continue;

    const titleNorm = normalizeText(article.title);
    const summaryNorm = normalizeText(article.summary);
    const categoriesNorm = normalizeText(article.categories.join(' '));
    const castNorm = normalizeText(
      (article.cast ?? []).map((c) => `${c.actor} ${c.role}`).join(' ')
    );
    const refsNorm = normalizeText(
      (article.sketchReferences ?? [])
        .map(
          (r) =>
            `${r.title} ${r.explanation} ${r.domain} ${r.externalSources
              .map((s) => `${s.title} ${s.publisher}`)
              .join(' ')}`
        )
        .join(' ')
    );
    const extNorm = normalizeText(
      (article.externalSources ?? []).map((s) => `${s.title} ${s.publisher}`).join(' ')
    );
    const yearNorm = article.year ? String(article.year) : '';

    const combined = `${titleNorm} ${yearNorm} ${summaryNorm} ${categoriesNorm} ${castNorm} ${refsNorm} ${extNorm}`;
    if (!tokens.every((t) => combined.includes(t))) continue;

    let score = 0;
    let matchContext: string | undefined;

    if (titleNorm === q) score += 120;
    else if (titleNorm.startsWith(q)) score += 90;
    else if (titleNorm.includes(q)) score += 70;

    if (categoriesNorm.includes(q)) score += 20;
    if (castNorm.includes(q)) {
      score += 25;
      const castMatch = (article.cast ?? []).find((c) =>
        normalizeText(`${c.actor} ${c.role}`).includes(q)
      );
      if (castMatch) matchContext = `${castMatch.actor} (${castMatch.role})`;
    }
    if (refsNorm.includes(q)) {
      score += 35;
      const refMatch = (article.sketchReferences ?? []).find((r) =>
        normalizeText(
          `${r.title} ${r.explanation} ${r.externalSources.map((s) => s.publisher).join(' ')}`
        ).includes(q)
      );
      if (refMatch) matchContext = refMatch.title;
    }
    if (summaryNorm.includes(q)) score += 15;

    hits.push({ article, score, matchContext });
  }

  return hits.sort(
    (a, b) =>
      b.score - a.score ||
      (b.article.year ?? 0) - (a.article.year ?? 0) ||
      (a.article.orderInEdition ?? 99) - (b.article.orderInEdition ?? 99)
  );
}

export interface FlattenedReference {
  reference: SketchReference;
  sketchSlug: string;
  sketchTitle: string;
  sketchOrder?: number;
  editionSlug?: string;
  year?: number;
}

export function getAllSketchReferences(articles: WikiArticle[]): FlattenedReference[] {
  const sketches = articles
    .filter((a) => a.type === 'sketch')
    .sort(
      (a, b) =>
        (b.year ?? 0) - (a.year ?? 0) || (a.orderInEdition ?? 99) - (b.orderInEdition ?? 99)
    );

  const list: FlattenedReference[] = [];
  for (const art of sketches) {
    for (const ref of art.sketchReferences ?? []) {
      list.push({
        reference: ref,
        sketchSlug: art.slug,
        sketchTitle: art.title,
        sketchOrder: art.orderInEdition,
        editionSlug: art.editionSlug,
        year: art.year,
      });
    }
  }
  return list;
}

export const ALL_DOMAINS: ReferenceDomain[] = [
  'Politique',
  'Télé québécoise',
  'Culture pop & Web',
  'Société & Actualité',
  'Cinéma & Musique',
  'Pub & Mème',
  'Sport',
];

export function stripWikiMarkup(text: string): string {
  return text
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1');
}

export function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
