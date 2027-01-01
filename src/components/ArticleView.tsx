import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, ExternalLink, Quote } from 'lucide-react';
import {
  formatFrenchDate,
  getGitHubEditUrl,
  getGitHubHistoryUrl,
  getReportIssueUrl,
  withBase,
} from '../config';
import { ReferenceDomain, SpecialRoute, WikiArticle } from '../types/wiki';
import { isValidHttpUrl } from '../utils/wikiUtils';
import { ExternalSourceList } from './ExternalSourceList';
import { WikiText } from './WikiText';

interface ArticleViewProps {
  article: WikiArticle;
  edition: WikiArticle;
  sketches: WikiArticle[];
  articlesBySlug: Map<string, WikiArticle>;
  onNavigate: (route: SpecialRoute) => void;
}

export const ArticleView: React.FC<ArticleViewProps> = ({
  article,
  edition,
  sketches,
  articlesBySlug,
  onNavigate,
}) => {
  const [domainFilter, setDomainFilter] = useState<ReferenceDomain | 'Tous'>('Tous');

  useEffect(() => {
    setDomainFilter('Tous');
  }, [article.slug]);

  const refs = article.sketchReferences ?? [];

  const availableDomains = useMemo(() => {
    const set = new Set<ReferenceDomain>();
    for (const r of refs) set.add(r.domain);
    return Array.from(set);
  }, [refs]);

  const filteredRefs = useMemo(() => {
    if (domainFilter === 'Tous') return refs;
    return refs.filter((r) => r.domain === domainFilter);
  }, [refs, domainFilter]);

  const currentIdx = useMemo(
    () => sketches.findIndex((s) => s.slug === article.slug),
    [sketches, article.slug]
  );
  const prevSketch = currentIdx > 0 ? sketches[currentIdx - 1] : undefined;
  const nextSketch =
    currentIdx >= 0 && currentIdx < sketches.length - 1 ? sketches[currentIdx + 1] : undefined;

  const onNavSketch = (slug: string) => onNavigate({ kind: 'sketch', slug });

  const editUrl = getGitHubEditUrl(article.sourcePath);
  const historyUrl = getGitHubHistoryUrl(article.sourcePath);
  const issueUrl = getReportIssueUrl(article.title, article.year);
  const updatedLabel = formatFrenchDate(article.lastUpdated);

  return (
    <article className="wiki-article">
      <header className="wiki-article-header">
        <div className="wiki-namespace-line">
          <a
            href={withBase(`/edition/${encodeURIComponent(edition.slug)}`)}
            className="wikilink"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ kind: 'edition', slug: edition.slug });
            }}
          >
            {edition.title}
          </a>
          {article.orderInEdition && (
            <>
              <span className="wiki-breadcrumb-sep">›</span>
              <span>
                Segment {article.orderInEdition} sur {sketches.length}
              </span>
            </>
          )}
          {article.duration && (
            <>
              <span className="wiki-breadcrumb-sep">·</span>
              <span>{article.duration}</span>
            </>
          )}
        </div>
        <h1 className="wiki-article-title">{article.title}</h1>
      </header>

      <div className="wiki-article-body">
        <div className="wiki-article-lead-grid">
          <div className="wiki-lead-content">
            <p className="wiki-lead-paragraph">
              <WikiText
                text={article.summary}
                articlesBySlug={articlesBySlug}
                onNavigate={onNavigate}
              />
            </p>
          </div>

          {article.infoboxRows.length > 0 && (
            <aside className="wiki-infobox" aria-label="Repères">
              <table className="wiki-infobox-table">
                <tbody>
                  {article.infoboxRows.map((row, idx) => (
                    <tr key={idx}>
                      <th>{row.label}</th>
                      <td>
                        <WikiText
                          text={row.value}
                          articlesBySlug={articlesBySlug}
                          onNavigate={onNavigate}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </aside>
          )}
        </div>

        {refs.length > 0 && (
          <section id="references" className="wiki-section">
            <div className="wiki-section-head-flex">
              <h2>Références ({refs.length})</h2>
              {availableDomains.length > 1 && refs.length >= 5 && (
                <select
                  className="wiki-inline-select"
                  aria-label="Filtrer par domaine"
                  value={domainFilter}
                  onChange={(e) => setDomainFilter(e.target.value as ReferenceDomain | 'Tous')}
                >
                  <option value="Tous">Tous domaines</option>
                  {availableDomains.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="wiki-ref-list">
              {filteredRefs.map((ref) => (
                <div key={ref.id} className="wiki-ref-item">
                  <div className="wiki-ref-meta">
                    {ref.timestamp && (
                      <span className="wiki-time-badge">
                        <Clock size={11} /> {ref.timestamp}
                      </span>
                    )}
                    <span className="wiki-domain-label">{ref.domain}</span>
                  </div>

                  <h3 className="wiki-ref-title">
                    <WikiText
                      text={ref.title}
                      articlesBySlug={articlesBySlug}
                      onNavigate={onNavigate}
                    />
                  </h3>

                  <p className="wiki-ref-desc">
                    <WikiText
                      text={ref.explanation}
                      articlesBySlug={articlesBySlug}
                      onNavigate={onNavigate}
                    />
                  </p>

                  {ref.quote && (
                    <blockquote className="wiki-ref-quote">
                      <Quote size={12} />
                      <span>{ref.quote}</span>
                    </blockquote>
                  )}

                  {ref.externalSources.length > 0 && (
                    <ExternalSourceList sources={ref.externalSources} compact />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {article.cast && article.cast.length > 0 && (
          <section id="distribution" className="wiki-section">
            <h2>Distribution</h2>
            <div className="wiki-table-wrap">
              <table className="wiki-table">
                <thead>
                  <tr>
                    <th>Interprète</th>
                    <th>Rôle ou personnalité</th>
                  </tr>
                </thead>
                <tbody>
                  {article.cast.map((entry, idx) => (
                    <tr key={idx}>
                      <td>
                        {entry.actorUrl && isValidHttpUrl(entry.actorUrl) ? (
                          <a
                            href={entry.actorUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="wiki-ext-link"
                          >
                            <span>{entry.actor}</span>
                            <ExternalLink size={11} className="wiki-ext-icon" />
                          </a>
                        ) : (
                          <span>{entry.actor}</span>
                        )}
                        {entry.isCameo && <span className="wiki-cameo-tag">Caméo</span>}
                      </td>
                      <td>
                        {entry.roleUrl && isValidHttpUrl(entry.roleUrl) ? (
                          <a
                            href={entry.roleUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="wiki-ext-link"
                          >
                            <span>{entry.role}</span>
                            <ExternalLink size={11} className="wiki-ext-icon" />
                          </a>
                        ) : (
                          entry.role
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {article.externalSources && article.externalSources.length > 0 && (
          <section id="liens" className="wiki-section">
            <h2>Liens</h2>
            <ExternalSourceList sources={article.externalSources} />
          </section>
        )}

        {article.categories.length > 0 && (
          <div className="wiki-categories-box">
            <span className="wiki-categories-label">Thèmes :</span>
            <ul className="wiki-categories-list">
              {article.categories.map((cat) => (
                <li key={cat}>
                  <a
                    href={withBase(`/categorie/${encodeURIComponent(cat)}`)}
                    className="wikilink"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ kind: 'category', category: cat });
                    }}
                  >
                    {cat}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(updatedLabel || historyUrl || editUrl || issueUrl) && (
          <div className="wiki-source-meta-links">
            {updatedLabel && <span>Mis à jour le {updatedLabel}</span>}
            {updatedLabel && (historyUrl || editUrl || issueUrl) && <span>·</span>}
            {historyUrl && (
              <a href={historyUrl} target="_blank" rel="noopener noreferrer">
                Historique
              </a>
            )}
            {historyUrl && (editUrl || issueUrl) && <span>·</span>}
            {editUrl && (
              <a href={editUrl} target="_blank" rel="noopener noreferrer">
                Modifier sur GitHub
              </a>
            )}
            {editUrl && issueUrl && <span>·</span>}
            {issueUrl && (
              <a href={issueUrl} target="_blank" rel="noopener noreferrer">
                Signaler une erreur
              </a>
            )}
          </div>
        )}

        {(prevSketch || nextSketch) && (
          <nav className="wiki-pager" aria-label="Navigation entre les sketchs">
            {prevSketch ? (
              <button
                type="button"
                className="wiki-pager-btn is-prev"
                onClick={() => onNavSketch(prevSketch.slug)}
              >
                <span className="wiki-pager-dir">
                  <ArrowLeft size={13} /> Précédent
                </span>
                <span className="wiki-pager-title">
                  #{prevSketch.orderInEdition} {prevSketch.title}
                </span>
              </button>
            ) : (
              <div />
            )}
            {nextSketch && (
              <button
                type="button"
                className="wiki-pager-btn is-next"
                onClick={() => onNavSketch(nextSketch.slug)}
              >
                <span className="wiki-pager-dir">
                  Suivant <ArrowRight size={13} />
                </span>
                <span className="wiki-pager-title">
                  #{nextSketch.orderInEdition} {nextSketch.title}
                </span>
              </button>
            )}
          </nav>
        )}
      </div>
    </article>
  );
};
