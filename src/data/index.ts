import { EditionData, SketchData, WikiArticle } from '../types/wiki';

const editionModules = import.meta.glob<EditionData>('../../data/*/edition.md', {
  eager: true,
  import: 'default',
});

const sketchLoaders = import.meta.glob<SketchData>(
  ['../../data/*/*.md', '!../../data/*/edition.md'],
  {
    import: 'default',
  }
);

function toRepoPath(globPath: string): string {
  return globPath.replace(/^\.\.\/\.\.\//, '');
}

function getFolderKey(globPath: string): string {
  const match = globPath.match(/data\/([^/]+)\//);
  return match ? match[1] : '';
}

const editionsByFolder = new Map<string, WikiArticle>();
const folderByEditionSlug = new Map<string, string>();
const loadersByFolder = new Map<string, Array<{ globPath: string; load: () => Promise<SketchData> }>>();

for (const [globPath, edition] of Object.entries(editionModules)) {
  const folder = getFolderKey(globPath);
  const article: WikiArticle = {
    slug: edition.slug,
    title: edition.title,
    subtitle: edition.subtitle,
    type: 'edition',
    year: edition.year,
    summary: edition.summary,
    infoboxRows: edition.infoboxRows ?? [],
    categories: [],
    externalSources: edition.externalSources,
    sourcePath: toRepoPath(globPath),
    lastUpdated: edition.lastUpdated,
  };
  editionsByFolder.set(folder, article);
  folderByEditionSlug.set(edition.slug, folder);
}

for (const [globPath, load] of Object.entries(sketchLoaders)) {
  if (globPath.endsWith('/edition.md')) continue;
  const folder = getFolderKey(globPath);
  if (!editionsByFolder.has(folder)) continue;
  const list = loadersByFolder.get(folder) ?? [];
  list.push({ globPath, load });
  loadersByFolder.set(folder, list);
}

export const EDITIONS: WikiArticle[] = Array.from(editionsByFolder.values()).sort(
  (a, b) => (b.year ?? 0) - (a.year ?? 0)
);

export const LATEST_EDITION: WikiArticle = EDITIONS[0];

const loadedSketchesByEdition = new Map<string, WikiArticle[]>();
const pendingByEdition = new Map<string, Promise<WikiArticle[]>>();
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export function subscribeData(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function loadEditionSketches(editionSlug: string): Promise<WikiArticle[]> {
  const cached = loadedSketchesByEdition.get(editionSlug);
  if (cached) return cached;

  const pending = pendingByEdition.get(editionSlug);
  if (pending) return pending;

  const folder = folderByEditionSlug.get(editionSlug);
  const parentEdition = folder ? editionsByFolder.get(folder) : undefined;
  if (!folder || !parentEdition) return [];

  const entries = loadersByFolder.get(folder) ?? [];
  const promise = Promise.all(
    entries.map(async ({ globPath, load }) => {
      const sketch = await load();
      return {
        slug: sketch.slug,
        title: sketch.title,
        type: 'sketch' as const,
        year: parentEdition.year,
        editionSlug: parentEdition.slug,
        orderInEdition: sketch.orderInEdition,
        duration: sketch.duration,
        summary: sketch.summary,
        infoboxRows: sketch.infoboxRows ?? [],
        sketchReferences: sketch.sketchReferences ?? [],
        cast: sketch.cast ?? [],
        categories: sketch.categories ?? [],
        externalSources: sketch.externalSources,
        sourcePath: toRepoPath(globPath),
        lastUpdated: sketch.lastUpdated,
      };
    })
  ).then((items) => {
    const sorted = items.sort((a, b) => (a.orderInEdition ?? 99) - (b.orderInEdition ?? 99));
    loadedSketchesByEdition.set(editionSlug, sorted);
    pendingByEdition.delete(editionSlug);
    notify();
    return sorted;
  });

  pendingByEdition.set(editionSlug, promise);
  return promise;
}

export async function loadAllEditions(): Promise<WikiArticle[]> {
  await Promise.all(EDITIONS.map((ed) => loadEditionSketches(ed.slug)));
  return getLoadedArticles();
}

export async function preloadInitialData(pathname: string): Promise<void> {
  // Always load latest edition immediately
  const tasks: Promise<unknown>[] = [];
  if (LATEST_EDITION) {
    tasks.push(loadEditionSketches(LATEST_EDITION.slug));
  }

  // If landing directly on a specific older edition, sketch, references, or category, load all needed editions
  const matchEdition = pathname.match(/\/edition\/([^/]+)/);
  if (matchEdition) {
    tasks.push(loadEditionSketches(decodeURIComponent(matchEdition[1])));
  } else if (/\/(sketch|references|categorie)\b/.test(pathname)) {
    tasks.push(loadAllEditions());
  }

  await Promise.all(tasks);
}

export function isEditionLoaded(editionSlug: string): boolean {
  return loadedSketchesByEdition.has(editionSlug);
}

export function areAllEditionsLoaded(): boolean {
  return EDITIONS.every((ed) => loadedSketchesByEdition.has(ed.slug));
}

export function getLoadedSketches(): WikiArticle[] {
  const all: WikiArticle[] = [];
  for (const ed of EDITIONS) {
    const list = loadedSketchesByEdition.get(ed.slug);
    if (list) all.push(...list);
  }
  return all;
}

export function getLoadedArticles(): WikiArticle[] {
  return [...EDITIONS, ...getLoadedSketches()];
}
