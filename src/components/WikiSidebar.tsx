import React from 'react';
import { Calendar, List, X } from 'lucide-react';
import { SpecialRoute, WikiArticle } from '../types/wiki';

interface WikiSidebarProps {
  route: SpecialRoute;
  editions: WikiArticle[];
  activeEdition: WikiArticle;
  sketches: WikiArticle[];
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onNavigate: (route: SpecialRoute) => void;
}

export const WikiSidebar: React.FC<WikiSidebarProps> = ({
  route,
  editions,
  activeEdition,
  sketches,
  isOpenMobile,
  onCloseMobile,
  onNavigate,
}) => {
  const go = (next: SpecialRoute) => {
    onNavigate(next);
    onCloseMobile();
  };

  const isEditionActive = (ed: WikiArticle) =>
    (route.kind === 'home' && ed.slug === activeEdition.slug) ||
    (route.kind === 'edition' && route.slug === ed.slug);

  return (
    <>
      {isOpenMobile && <div className="wiki-sidebar-backdrop" onClick={onCloseMobile} />}
      <aside className={`wiki-sidebar ${isOpenMobile ? 'is-open' : ''}`} aria-label="Sommaire">
        <div className="wiki-sidebar-mobile-head">
          <span>Navigation</span>
          <button
            type="button"
            className="wiki-icon-btn"
            onClick={onCloseMobile}
            aria-label="Fermer le menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="wiki-nav-group">
          <div className="wiki-nav-title">Éditions</div>
          <ul>
            {editions.map((ed) => (
              <li key={ed.slug}>
                <button
                  type="button"
                  className={isEditionActive(ed) ? 'is-active' : ''}
                  onClick={() => go({ kind: 'edition', slug: ed.slug })}
                >
                  <Calendar size={14} />
                  <span>{ed.title}</span>
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className={route.kind === 'references' ? 'is-active' : ''}
                onClick={() => go({ kind: 'references', domain: 'Toutes' })}
              >
                <List size={14} />
                <span>Index des références</span>
              </button>
            </li>
          </ul>
        </nav>

        <nav className="wiki-nav-group wiki-nav-sketches">
          <div className="wiki-nav-title">
            Sketchs · {activeEdition.year ?? activeEdition.title} ({sketches.length})
          </div>
          <ol className="wiki-sidebar-sketch-list">
            {sketches.map((sk) => {
              const active = route.kind === 'sketch' && route.slug === sk.slug;
              return (
                <li key={sk.slug}>
                  <button
                    type="button"
                    className={active ? 'is-active' : ''}
                    onClick={() => go({ kind: 'sketch', slug: sk.slug })}
                  >
                    <span className="wiki-nav-num">{sk.orderInEdition}</span>
                    <span className="wiki-nav-label">{sk.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </aside>
    </>
  );
};
