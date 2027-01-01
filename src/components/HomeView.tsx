import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, ArrowRight } from 'lucide-react';
import {
  formatFrenchDate,
  getGitHubEditUrl,
  getGitHubHistoryUrl,
  getReportIssueUrl,
  withBase,
} from '../config';
import { SpecialRoute, WikiArticle } from '../types/wiki';
import { getAllSketchReferences, isValidHttpUrl } from '../utils/wikiUtils';
import { WikiText } from './WikiText';

interface HomeViewProps {
  edition: WikiArticle;
  editions: WikiArticle[];
  sketches: WikiArticle[];
  articlesBySlug: Map<string, WikiArticle>;
  onNavigate: (route: SpecialRoute) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  edition,
  editions,
  sketches,
  articlesBySlug,
  onNavigate,
}) => {
  const [selectedTheme, setSelectedTheme] = useState<string>('Tous');

  useEffect(() => {
    setSelectedTheme('Tous');
  }, [edition.slug]);

  const totalRefs = useMemo(() => getAllSketchReferences(sketches).length, [sketches]);

  const themes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sk of sketches) {
      for (const cat of sk.categories) {
        counts.set(cat, (counts.get(cat) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr-CA')
    );
  }, [sketches]);

  const visibleSketches = useMemo(() => {
    if (selectedTheme === 'Tous') return sketches;
    return sketches.filter((sk) => sk.categories.includes(selectedTheme));
  }, [sketches, selectedTheme]);

  const onNavSketch = (slug: string) => onNavigate({ kind: 'sketch', slug });
  const editEditionUrl = getGitHubEditUrl(edition.sourcePath);
  const historyEditionUrl = getGitHubHistoryUrl(edition.sourcePath);
  const issueUrl = getReportIssueUrl(undefined, edition.year);
  const updatedLabel = formatFrenchDate(edition.lastUpdated);

  return (
    <div className="wiki-home">
      {editions.length > 1 && (
        <div className="wiki-edition-switcher" role="navigation" aria-label="Changer d’édition">
          {editions.map((ed) => (
            <button
              key={ed.slug}
              type="button"
              className={`wiki-chip-link ${ed.slug === edition.slug ? 'is-active' : ''}`}
              onClick={() => onNavigate({ kind: 'edition', slug: ed.slug })}
            >
              {ed.year ?? ed.title}
            </button>
          ))}
        </div>
      )}

      <header className="wiki-edition-header">
        <div className="wiki-edition-header-main">
          <h1>{edition.title}</h1>
          <p className="wiki-edition-meta">
            {edition.subtitle ? `${edition.subtitle} · ` : ''}
            {sketches.length} sketch{sketches.length > 1 ? 's' : ''} · {totalRefs} références
          </p>
          <p className="wiki-edition-intro">
            {edition.summary ? (
              <WikiText
                text={edition.summary}
                articlesBySlug={articlesBySlug}
                onNavigate={onNavigate}
              />
            ) : (
              'Index des références culturelles, politiques et médiatiques de l’émission, dans l’ordre de diffusion.'
            )}
          </p>
        </div>

        {edition.externalSources && edition.externalSources.length > 0 && (
          <div className="wiki-edition-ext">
            {edition.externalSources
              .filter((s) => isValidHttpUrl(s.url))
              .map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wiki-subtle-link"
                >
                  <span>{src.publisher}</span>
                  <ExternalLink size={12} />
                </a>
              ))}
          </div>
        )}
      </header>

      {edition.infoboxRows.length > 0 && (
        <details className="wiki-cast-details">
          <summary>Repères, distribution et caméos de l’édition</summary>
          <dl className="wiki-cast-dl">
            {edition.infoboxRows.map((row) => (
              <div key={row.label} className="wiki-cast-dl-row">
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <section className="wiki-sketches-section">
        <div className="wiki-sketches-bar">
          <h2>Sketchs ({visibleSketches.length})</h2>
          <button
            type="button"
            className="wiki-btn-link"
            onClick={() => onNavigate({ kind: 'references', domain: 'Toutes' })}
          >
            Index des références <ArrowRight size={14} />
          </button>
        </div>

        <div className="wiki-theme-bar" role="group" aria-label="Filtrer par thème">
          <button
            type="button"
            className={`wiki-chip-link ${selectedTheme === 'Tous' ? 'is-active' : ''}`}
            onClick={() => setSelectedTheme('Tous')}
          >
            Tous ({sketches.length})
          </button>
          {themes.map(([theme, count]) => (
            <button
              key={theme}
              type="button"
              className={`wiki-chip-link ${selectedTheme === theme ? 'is-active' : ''}`}
              onClick={() => setSelectedTheme(theme)}
            >
              {theme} ({count})
            </button>
          ))}
        </div>

        <ol className="wiki-sketch-list">
          {visibleSketches.map((sk) => {
            const refCount = sk.sketchReferences?.length ?? 0;
            const cameos = (sk.cast ?? []).filter((c) => c.isCameo);
            return (
              <li key={sk.slug} className="wiki-sketch-row">
                <span className="wiki-sketch-num">{sk.orderInEdition}</span>
                <div className="wiki-sketch-row-body">
                  <div className="wiki-sketch-row-head">
                    <a
                      href={withBase(`/sketch/${encodeURIComponent(sk.slug)}`)}
                      className="wikilink wiki-sketch-row-title"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavSketch(sk.slug);
                      }}
                    >
                      {sk.title}
                    </a>
                    <span className="wiki-sketch-row-meta">
                      {sk.duration ? `${sk.duration} · ` : ''}
                      {refCount} réf.
                    </span>
                  </div>
                  <p className="wiki-sketch-row-summary">
                    <WikiText
                      text={sk.summary}
                      articlesBySlug={articlesBySlug}
                      onNavigate={onNavigate}
                    />
                  </p>
                  {cameos.length > 0 && (
                    <div className="wiki-sketch-row-cameos">
                      Caméo{cameos.length > 1 ? 's' : ''} :{' '}
                      {cameos.map((c) => c.actor).join(', ')}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {(updatedLabel || historyEditionUrl || editEditionUrl || issueUrl) && (
          <div className="wiki-source-meta-links">
            {updatedLabel && <span>Mis à jour le {updatedLabel}</span>}
            {updatedLabel && (historyEditionUrl || editEditionUrl || issueUrl) && <span>·</span>}
            {historyEditionUrl && (
              <a href={historyEditionUrl} target="_blank" rel="noopener noreferrer">
                Historique
              </a>
            )}
            {historyEditionUrl && (editEditionUrl || issueUrl) && <span>·</span>}
            {editEditionUrl && (
              <a href={editEditionUrl} target="_blank" rel="noopener noreferrer">
                Modifier l’édition sur GitHub
              </a>
            )}
            {editEditionUrl && issueUrl && <span>·</span>}
            {issueUrl && (
              <a href={issueUrl} target="_blank" rel="noopener noreferrer">
                Proposer une référence
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
