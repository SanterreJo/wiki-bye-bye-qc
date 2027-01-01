import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArticleView } from './components/ArticleView';
import { HomeView } from './components/HomeView';
import { CategoryView, ContributeView, LegalView, ReferencesIndexView } from './components/SpecialPages';
import { WikiHeader } from './components/WikiHeader';
import { WikiSidebar } from './components/WikiSidebar';
import { GITHUB_REPO_URL, stripBase, withBase } from './config';
import { EDITIONS, LATEST_EDITION } from './data';
import { useEditionsData } from './hooks/useEditionsData';
import { useTheme } from './hooks/useTheme';
import { ReferenceDomain, SpecialRoute, WikiArticle } from './types/wiki';
import { stripWikiMarkup } from './utils/wikiUtils';

export function parsePathRoute(pathname: string): SpecialRoute {
  const clean = stripBase(pathname).replace(/^\/+|\/+$/g, '').trim();
  if (!clean) return { kind: 'home' };

  const parts = clean.split('/');
  const head = decodeURIComponent(parts[0] ?? '');

  if (head === 'edition' && parts[1]) {
    return { kind: 'edition', slug: decodeURIComponent(parts[1]) };
  }
  if (head === 'sketch' && parts[1]) {
    const slug = decodeURIComponent(parts[1]);
    if (EDITIONS.some((e) => e.slug === slug)) {
      return { kind: 'edition', slug };
    }
    return { kind: 'sketch', slug };
  }
  if (head === 'references') {
    const dom = parts[1] ? (decodeURIComponent(parts[1]) as ReferenceDomain) : 'Toutes';
    return { kind: 'references', domain: dom };
  }
  if (head === 'categorie' && parts[1]) {
    return { kind: 'category', category: decodeURIComponent(parts[1]) };
  }
  if (head === 'contribuer') {
    return { kind: 'contribute' };
  }
  if (head === 'confidentialite' || head === 'mentions-legales') {
    return { kind: 'legal' };
  }
  return { kind: 'home' };
}

function routeToPath(route: SpecialRoute): string {
  switch (route.kind) {
    case 'home':
      return withBase('/');
    case 'edition':
      return route.slug === LATEST_EDITION.slug
        ? withBase('/')
        : withBase(`/edition/${encodeURIComponent(route.slug)}`);
    case 'sketch':
      return withBase(`/sketch/${encodeURIComponent(route.slug)}`);
    case 'references':
      return route.domain && route.domain !== 'Toutes'
        ? withBase(`/references/${encodeURIComponent(route.domain)}`)
        : withBase('/references');
    case 'category':
      return withBase(`/categorie/${encodeURIComponent(route.category)}`);
    case 'contribute':
      return withBase('/contribuer');
    case 'legal':
      return withBase('/confidentialite');
  }
}

export const App: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { editions, sketches, articles, ensureEditionLoaded, ensureAllLoaded } = useEditionsData();

  const [route, setRoute] = useState<SpecialRoute>(() =>
    parsePathRoute(window.location.pathname)
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parsePathRoute(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: SpecialRoute) => {
    setRoute(next);
    const nextPath = routeToPath(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const articlesBySlug = useMemo(() => {
    const map = new Map<string, WikiArticle>();
    for (const a of articles) map.set(a.slug, a);
    return map;
  }, [articles]);

  const currentSketch = useMemo(() => {
    if (route.kind !== 'sketch') return undefined;
    const found = articlesBySlug.get(route.slug);
    return found?.type === 'sketch' ? found : undefined;
  }, [route, articlesBySlug]);

  const activeEdition = useMemo(() => {
    if (route.kind === 'edition') {
      return editions.find((e) => e.slug === route.slug) ?? LATEST_EDITION;
    }
    if (route.kind === 'sketch' && currentSketch?.editionSlug) {
      return editions.find((e) => e.slug === currentSketch.editionSlug) ?? LATEST_EDITION;
    }
    return LATEST_EDITION;
  }, [route, currentSketch, editions]);

  useEffect(() => {
    if (route.kind === 'edition') {
      ensureEditionLoaded(route.slug);
    } else if (route.kind === 'home') {
      ensureEditionLoaded(LATEST_EDITION.slug);
    } else if (route.kind === 'references' || route.kind === 'category') {
      ensureAllLoaded();
    } else if (route.kind === 'sketch' && !currentSketch) {
      ensureAllLoaded();
    }
  }, [route, currentSketch, ensureEditionLoaded, ensureAllLoaded]);

  const activeEditionSketches = useMemo(
    () =>
      sketches
        .filter((s) => s.editionSlug === activeEdition.slug)
        .sort((a, b) => (a.orderInEdition ?? 99) - (b.orderInEdition ?? 99)),
    [sketches, activeEdition.slug]
  );

  const handleRandomSketch = useCallback(() => {
    const pool =
      route.kind === 'sketch' ? sketches.filter((s) => s.slug !== route.slug) : sketches;
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? sketches[0];
    if (pick) navigate({ kind: 'sketch', slug: pick.slug });
  }, [sketches, route, navigate]);

  useEffect(() => {
    const metaDesc = document.querySelector('meta[name="description"]');
    if (route.kind === 'sketch' && currentSketch) {
      const edTitle = currentSketch.year ? `Bye Bye ${currentSketch.year}` : 'Wiki Bye Bye';
      document.title = `${currentSketch.title} · ${edTitle}`;
      metaDesc?.setAttribute('content', stripWikiMarkup(currentSketch.summary).slice(0, 160));
    } else if (route.kind === 'edition') {
      document.title = `${activeEdition.title} · Wiki Bye Bye`;
      metaDesc?.setAttribute('content', stripWikiMarkup(activeEdition.summary).slice(0, 160));
    } else if (route.kind === 'references') {
      document.title = 'Index des références · Wiki Bye Bye';
    } else if (route.kind === 'category') {
      document.title = `${route.category} · Wiki Bye Bye`;
    } else if (route.kind === 'contribute') {
      document.title = 'Contribuer · Wiki Bye Bye';
    } else if (route.kind === 'legal') {
      document.title = 'Confidentialité et mentions légales · Wiki Bye Bye';
      metaDesc?.setAttribute(
        'content',
        'Confidentialité, absence de cookies et de suivi, polices auto-hébergées, licences et demandes de retrait pour Wiki Bye Bye.'
      );
    } else {
      document.title = `${LATEST_EDITION.title} — Wiki Bye Bye`;
    }
  }, [route, currentSketch, activeEdition]);

  return (
    <div className="wiki-shell">
      <WikiHeader
        articles={articles}
        multiEdition={editions.length > 1}
        theme={theme}
        onToggleTheme={toggleTheme}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
        onNavigate={navigate}
        onRandomSketch={handleRandomSketch}
        onSearchFocus={ensureAllLoaded}
      />

      <div className="wiki-layout">
        <WikiSidebar
          route={route}
          editions={editions}
          activeEdition={activeEdition}
          sketches={activeEditionSketches}
          isOpenMobile={sidebarOpen}
          onCloseMobile={() => setSidebarOpen(false)}
          onNavigate={navigate}
        />

        <main className="wiki-main">
          <div className="wiki-content-container">
            {(route.kind === 'home' || route.kind === 'edition') && (
              <HomeView
                edition={activeEdition}
                editions={editions}
                sketches={activeEditionSketches}
                articlesBySlug={articlesBySlug}
                onNavigate={navigate}
              />
            )}

            {route.kind === 'references' && (
              <ReferencesIndexView
                articles={articles}
                articlesBySlug={articlesBySlug}
                initialDomain={route.domain}
                onNavigate={navigate}
              />
            )}

            {route.kind === 'category' && (
              <CategoryView
                articles={articles}
                articlesBySlug={articlesBySlug}
                category={route.category}
                onNavigate={navigate}
              />
            )}

            {route.kind === 'contribute' && (
              <ContributeView latestYear={LATEST_EDITION.year ?? 2026} onNavigate={navigate} />
            )}

            {route.kind === 'legal' && <LegalView onNavigate={navigate} />}

            {route.kind === 'sketch' &&
              (currentSketch ? (
                <ArticleView
                  article={currentSketch}
                  edition={activeEdition}
                  sketches={activeEditionSketches}
                  articlesBySlug={articlesBySlug}
                  onNavigate={navigate}
                />
              ) : (
                <div className="wiki-missing-page">
                  <h1>Sketch introuvable</h1>
                  <p className="wiki-muted">
                    Aucun sketch ne correspond à <code>{route.slug}</code>.
                  </p>
                  <button
                    type="button"
                    className="wiki-btn wiki-btn-primary"
                    onClick={() => navigate({ kind: 'home' })}
                  >
                    Retour à l’accueil
                  </button>
                </div>
              ))}
          </div>

          <footer className="wiki-footer">
            <span>Wiki Bye Bye · Projet indépendant non affilié à Radio-Canada.</span>
            <nav className="wiki-footer-links" aria-label="Pied de page">
              <button type="button" onClick={() => navigate({ kind: 'home' })}>
                {LATEST_EDITION.title}
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => navigate({ kind: 'references', domain: 'Toutes' })}
              >
                Index des références
              </button>
              <span>·</span>
              <button type="button" onClick={() => navigate({ kind: 'contribute' })}>
                Contribuer
              </button>
              <span>·</span>
              <button type="button" onClick={() => navigate({ kind: 'legal' })}>
                Confidentialité et mentions légales
              </button>
              {GITHUB_REPO_URL && (
                <>
                  <span>·</span>
                  <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer">
                    GitHub
                  </a>
                </>
              )}
            </nav>
          </footer>
        </main>
      </div>
    </div>
  );
};
