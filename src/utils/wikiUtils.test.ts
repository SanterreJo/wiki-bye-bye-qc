import { beforeAll, describe, expect, it } from 'vitest';
import { parsePathRoute } from '../App';
import { EDITIONS, getLoadedSketches, loadAllEditions } from '../data';
import { WikiArticle } from '../types/wiki';
import {
  getAllSketchReferences,
  isValidHttpUrl,
  searchArticles,
  stripWikiMarkup,
} from './wikiUtils';

describe('wikiUtils & Markdown dataset', () => {
  let articles: WikiArticle[] = [];

  beforeAll(async () => {
    articles = await loadAllEditions();
  });

  it('validates only safe HTTP(S) external URLs', () => {
    expect(isValidHttpUrl('https://fr.wikipedia.org/wiki/Bye_Bye')).toBe(true);
    expect(isValidHttpUrl('http://localhost:5173/')).toBe(true);
    expect(isValidHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isValidHttpUrl('data:text/html,<h1>x</h1>')).toBe(false);
    expect(isValidHttpUrl('not a url')).toBe(false);
  });

  it('strips wikilinks and emphasis cleanly', () => {
    expect(
      stripWikiMarkup('Voir [[bye-bye-2026|Bye Bye 2026]] et **gras** *italique*.')
    ).toBe('Voir Bye Bye 2026 et gras italique.');
  });

  it('parses clean routes with and without trailing slashes', () => {
    expect(parsePathRoute('/')).toEqual({ kind: 'home' });
    expect(parsePathRoute('/sketch/sketch-maneman-2026/')).toEqual({
      kind: 'sketch',
      slug: 'sketch-maneman-2026',
    });
    expect(parsePathRoute('/edition/bye-bye-2026/')).toEqual({
      kind: 'edition',
      slug: 'bye-bye-2026',
    });
    expect(parsePathRoute('/references/')).toEqual({
      kind: 'references',
      domain: 'Toutes',
    });
    expect(parsePathRoute('/categorie/Politique/')).toEqual({
      kind: 'category',
      category: 'Politique',
    });
    expect(parsePathRoute('/contribuer/')).toEqual({
      kind: 'contribute',
    });
    expect(parsePathRoute('/confidentialite/')).toEqual({
      kind: 'legal',
    });
    expect(parsePathRoute('/mentions-legales')).toEqual({
      kind: 'legal',
    });
  });

  it('loads editions lazily from data/<year>/*.md with valid schemas and URLs', () => {
    const sketches = getLoadedSketches();
    expect(EDITIONS.length).toBeGreaterThanOrEqual(1);
    const editionSlugs = new Set(EDITIONS.map((e) => e.slug));
    const allSlugs = new Set(articles.map((a) => a.slug));
    expect(allSlugs.size).toBe(articles.length);

    const uniqueUrls = new Set<string>();
    for (const ed of EDITIONS) {
      expect(ed.year).toBeGreaterThanOrEqual(1968);
      expect(ed.sourcePath).toMatch(/^data\/\d{4}\/edition\.md$/);
      for (const s of ed.externalSources ?? []) {
        expect(isValidHttpUrl(s.url)).toBe(true);
        uniqueUrls.add(s.url);
      }
    }

    for (const sk of sketches) {
      expect(sk.editionSlug && editionSlugs.has(sk.editionSlug)).toBe(true);
      expect(sk.sourcePath).toMatch(/^data\/\d{4}\/.+\.md$/);
      expect(sk.categories.length).toBeGreaterThan(0);
      for (const s of sk.externalSources ?? []) {
        expect(isValidHttpUrl(s.url)).toBe(true);
        uniqueUrls.add(s.url);
      }
      for (const ref of sk.sketchReferences ?? []) {
        expect(ref.externalSources.length).toBeGreaterThan(0);
        for (const s of ref.externalSources) {
          expect(isValidHttpUrl(s.url)).toBe(true);
          uniqueUrls.add(s.url);
        }
      }
      for (const c of sk.cast ?? []) {
        if (c.actorUrl) expect(isValidHttpUrl(c.actorUrl)).toBe(true);
        if (c.roleUrl) expect(isValidHttpUrl(c.roleUrl)).toBe(true);
      }
    }

    expect(getAllSketchReferences(articles).length).toBeGreaterThanOrEqual(150);
    expect(uniqueUrls.size).toBeGreaterThan(200);
  });

  it('performs accent-insensitive search across sketches, references, cast, and media', () => {
    const hits = searchArticles('celine', articles);
    expect(hits.some((h) => h.article.slug === 'sketch-ouverture-2026-brule')).toBe(true);

    const mediaHits = searchArticles('noovo', articles);
    expect(mediaHits.length).toBeGreaterThan(0);

    const bunnyHits = searchArticles('bad bunny', articles);
    expect(bunnyHits.some((h) => h.article.slug === 'sketch-ouverture-2026-brule')).toBe(true);
  });
});
