import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Search, Shuffle, Moon, Sun, X } from 'lucide-react';
import { GITHUB_REPO_URL, withBase } from '../config';
import { SpecialRoute, WikiArticle } from '../types/wiki';
import { searchArticles } from '../utils/wikiUtils';

interface WikiHeaderProps {
  articles: WikiArticle[];
  multiEdition: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onToggleSidebar: () => void;
  onNavigate: (route: SpecialRoute) => void;
  onRandomSketch: () => void;
  onSearchFocus?: () => void;
}

export const WikiHeader: React.FC<WikiHeaderProps> = ({
  articles,
  multiEdition,
  theme,
  onToggleTheme,
  onToggleSidebar,
  onNavigate,
  onRandomSketch,
  onSearchFocus,
}) => {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const hits = useMemo(() => searchArticles(query, articles).slice(0, 8), [query, articles]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.key === '/' &&
          document.activeElement?.tagName !== 'INPUT' &&
          document.activeElement?.tagName !== 'TEXTAREA') ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape' && focused) {
        setFocused(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focused]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleSelectHit = (slug: string) => {
    setQuery('');
    setFocused(false);
    onNavigate({ kind: 'sketch', slug });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!hits.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => (i + 1) % hits.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => (i - 1 + hits.length) % hits.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSelectHit(hits[selectedIndex].article.slug);
    }
  };

  return (
    <header className="wiki-header">
      <div className="wiki-header-inner">
        <div className="wiki-header-left">
          <button
            type="button"
            className="wiki-icon-btn wiki-menu-btn"
            aria-label="Ouvrir le menu"
            onClick={onToggleSidebar}
          >
            <Menu size={20} />
          </button>

          <a
            href={withBase('/')}
            className="wiki-brand"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ kind: 'home' });
            }}
          >
            <span className="wiki-brand-emblem" aria-hidden="true">
              <img
                src={withBase('/logo-sm.webp')}
                alt=""
                width={34}
                height={34}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = '1';
                    img.src = withBase('/icon.svg');
                  }
                }}
              />
            </span>
            <span className="wiki-brand-text">
              <span className="wiki-brand-title">Wiki Bye Bye</span>
              <span className="wiki-brand-sub">Index des références</span>
            </span>
          </a>
        </div>

        <div className="wiki-search-wrap" ref={containerRef}>
          <div className={`wiki-search-box ${focused ? 'is-focused' : ''}`}>
            <Search size={15} className="wiki-search-icon" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => {
                setFocused(true);
                onSearchFocus?.();
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder="Rechercher un sketch, une personnalité, un sujet…"
              aria-label="Rechercher dans Wiki Bye Bye"
            />
            {query ? (
              <button
                type="button"
                className="wiki-search-clear"
                aria-label="Effacer"
                onClick={() => setQuery('')}
              >
                <X size={14} />
              </button>
            ) : (
              <kbd className="wiki-kbd">/</kbd>
            )}
          </div>

          {focused && query.trim().length > 0 && (
            <div className="wiki-search-dropdown" role="listbox">
              {hits.length > 0 ? (
                hits.map((hit, idx) => (
                  <button
                    key={hit.article.slug}
                    type="button"
                    role="option"
                    aria-selected={idx === selectedIndex}
                    className={`wiki-search-hit ${idx === selectedIndex ? 'is-active' : ''}`}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={() => handleSelectHit(hit.article.slug)}
                  >
                    <div className="wiki-search-hit-top">
                      <span className="wiki-search-hit-title">
                        {multiEdition && hit.article.year ? `${hit.article.year} · ` : ''}
                        {hit.article.orderInEdition ? `#${hit.article.orderInEdition} ` : ''}
                        {hit.article.title}
                      </span>
                    </div>
                    <div className="wiki-search-hit-sub">
                      {hit.matchContext ?? hit.article.categories.join(' · ')}
                    </div>
                  </button>
                ))
              ) : (
                <div className="wiki-search-empty">
                  Aucun résultat pour « {query} ».
                </div>
              )}
            </div>
          )}
        </div>

        <div className="wiki-header-actions">
          <button
            type="button"
            className="wiki-header-btn"
            onClick={onRandomSketch}
            title="Ouvrir un sketch au hasard"
          >
            <Shuffle size={15} />
            <span className="hide-sm">Au hasard</span>
          </button>

          {GITHUB_REPO_URL && (
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="wiki-icon-btn"
              aria-label="Dépôt GitHub"
              title="Dépôt GitHub"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.69-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.04 11.04 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
            </a>
          )}

          <button
            type="button"
            className="wiki-icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
};
