import React, { useEffect, useMemo, useState } from 'react';
import { Clock, ExternalLink, Search } from 'lucide-react';
import {
  getGitHubContributingUrl,
  getGitHubContributorsUrl,
  getGitHubDirUrl,
  getGitHubLicenseUrl,
  getGitHubNewSketchUrl,
  getRemovalRequestUrl,
  getReportIssueUrl,
  withBase,
} from '../config';
import { ReferenceDomain, SpecialRoute, WikiArticle } from '../types/wiki';
import { ALL_DOMAINS, getAllSketchReferences, normalizeText, stripWikiMarkup } from '../utils/wikiUtils';
import { ExternalSourceList } from './ExternalSourceList';
import { WikiText } from './WikiText';

interface CommonNavProps {
  articles: WikiArticle[];
  articlesBySlug: Map<string, WikiArticle>;
  onNavigate: (route: SpecialRoute) => void;
}

/* ==================== INDEX DES RÉFÉRENCES ==================== */
export const ReferencesIndexView: React.FC<
  CommonNavProps & { initialDomain?: ReferenceDomain | 'Toutes' }
> = ({ articles, articlesBySlug, initialDomain = 'Toutes', onNavigate }) => {
  const [domain, setDomain] = useState<ReferenceDomain | 'Toutes'>(initialDomain);
  const [publisher, setPublisher] = useState<string>('Tous');
  const [yearFilter, setYearFilter] = useState<string>('Toutes');
  const [search, setSearch] = useState('');

  useEffect(() => {
    setDomain(initialDomain);
  }, [initialDomain]);

  const allRefs = useMemo(() => getAllSketchReferences(articles), [articles]);

  const years = useMemo(
    () =>
      Array.from(new Set(allRefs.map((r) => r.year).filter((y): y is number => Boolean(y)))).sort(
        (a, b) => b - a
      ),
    [allRefs]
  );

  const topPublishers = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of allRefs) {
      for (const s of item.reference.externalSources) {
        counts.set(s.publisher, (counts.get(s.publisher) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .filter(([, count]) => count >= 3)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr-CA'))
      .map(([name]) => name);
  }, [allRefs]);

  const filtered = useMemo(() => {
    const q = normalizeText(search.trim());
    return allRefs.filter((item) => {
      if (domain !== 'Toutes' && item.reference.domain !== domain) return false;
      if (yearFilter !== 'Toutes' && String(item.year) !== yearFilter) return false;
      if (
        publisher !== 'Tous' &&
        !item.reference.externalSources.some((s) => s.publisher === publisher)
      ) {
        return false;
      }
      if (q) {
        const hay = normalizeText(
          `${item.reference.title} ${item.reference.explanation} ${item.sketchTitle} ${item.reference.domain} ${item.year ?? ''} ${item.reference.externalSources
            .map((s) => `${s.title} ${s.publisher}`)
            .join(' ')}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allRefs, domain, publisher, yearFilter, search]);

  const onNavSketch = (slug: string) => onNavigate({ kind: 'sketch', slug });

  return (
    <div className="wiki-special-page">
      <header className="wiki-special-header">
        <div className="wiki-namespace-line">
          <a
            href={withBase('/')}
            className="wikilink"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ kind: 'home' });
            }}
          >
            Accueil
          </a>
          <span className="wiki-breadcrumb-sep">›</span>
          <span>Références</span>
        </div>
        <h1>Index des références ({filtered.length})</h1>
      </header>

      <div className="wiki-filter-bar">
        <div className="wiki-filter-search">
          <Search size={15} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer par sujet, personnalité ou média…"
          />
        </div>
        {years.length > 1 && (
          <select
            aria-label="Édition"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
          >
            <option value="Toutes">Toutes éditions</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                Bye Bye {y}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Domaine"
          value={domain}
          onChange={(e) => setDomain(e.target.value as ReferenceDomain | 'Toutes')}
        >
          <option value="Toutes">Tous domaines</option>
          {ALL_DOMAINS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          aria-label="Média"
          value={publisher}
          onChange={(e) => setPublisher(e.target.value)}
        >
          <option value="Tous">Tous médias</option>
          {topPublishers.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div className="wiki-ref-list">
        {filtered.map((item) => (
          <div key={`${item.sketchSlug}-${item.reference.id}`} className="wiki-ref-item">
            <div className="wiki-ref-meta">
              <a
                href={withBase(`/sketch/${encodeURIComponent(item.sketchSlug)}`)}
                className="wikilink wiki-ref-sketch-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavSketch(item.sketchSlug);
                }}
              >
                {years.length > 1 && item.year ? `${item.year} · ` : ''}#{item.sketchOrder}{' '}
                {item.sketchTitle}
              </a>
              {item.reference.timestamp && (
                <span className="wiki-time-badge">
                  <Clock size={11} /> {item.reference.timestamp}
                </span>
              )}
              <span className="wiki-domain-label">{item.reference.domain}</span>
            </div>
            <h3 className="wiki-ref-title">
              <WikiText
                text={item.reference.title}
                articlesBySlug={articlesBySlug}
                onNavigate={onNavigate}
              />
            </h3>
            <p className="wiki-ref-desc">
              <WikiText
                text={item.reference.explanation}
                articlesBySlug={articlesBySlug}
                onNavigate={onNavigate}
              />
            </p>
            {item.reference.externalSources.length > 0 && (
              <ExternalSourceList sources={item.reference.externalSources} compact />
            )}
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="wiki-muted">Aucune référence ne correspond à cette recherche.</p>
        )}
      </div>
    </div>
  );
};

/* ==================== THÈME ==================== */
export const CategoryView: React.FC<CommonNavProps & { category: string }> = ({
  articles,
  category,
  onNavigate,
}) => {
  const sketches = useMemo(
    () =>
      articles
        .filter((a) => a.type === 'sketch')
        .sort(
          (a, b) =>
            (b.year ?? 0) - (a.year ?? 0) || (a.orderInEdition ?? 99) - (b.orderInEdition ?? 99)
        ),
    [articles]
  );

  const multiEdition = useMemo(
    () => new Set(sketches.map((s) => s.year).filter(Boolean)).size > 1,
    [sketches]
  );

  const matching = useMemo(
    () => sketches.filter((a) => a.categories.includes(category)),
    [sketches, category]
  );

  const allCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sk of sketches) {
      for (const c of sk.categories) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr-CA')
    );
  }, [sketches]);

  return (
    <div className="wiki-special-page">
      <header className="wiki-special-header">
        <div className="wiki-namespace-line">
          <a
            href={withBase('/')}
            className="wikilink"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ kind: 'home' });
            }}
          >
            Accueil
          </a>
          <span className="wiki-breadcrumb-sep">›</span>
          <span>Thème</span>
        </div>
        <h1>{category}</h1>
        <p className="wiki-muted">
          {matching.length} sketch{matching.length > 1 ? 's' : ''}
        </p>
      </header>

      <ol className="wiki-sketch-list">
        {matching.map((sk) => (
          <li key={sk.slug} className="wiki-sketch-row">
            <span className="wiki-sketch-num">{sk.orderInEdition}</span>
            <div className="wiki-sketch-row-body">
              <div className="wiki-sketch-row-head">
                <a
                  href={withBase(`/sketch/${encodeURIComponent(sk.slug)}`)}
                  className="wikilink wiki-sketch-row-title"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ kind: 'sketch', slug: sk.slug });
                  }}
                >
                  {sk.title}
                </a>
                <span className="wiki-sketch-row-meta">
                  {multiEdition && sk.year ? `${sk.year} · ` : ''}
                  {sk.duration ? `${sk.duration} · ` : ''}
                  {sk.sketchReferences?.length ?? 0} réf.
                </span>
              </div>
              <p className="wiki-sketch-row-summary">{stripWikiMarkup(sk.summary)}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="wiki-section">
        <h2>Autres thèmes</h2>
        <div className="wiki-theme-bar">
          {allCategories.map(([cat, count]) => (
            <button
              key={cat}
              type="button"
              className={`wiki-chip-link ${cat === category ? 'is-active' : ''}`}
              onClick={() => onNavigate({ kind: 'category', category: cat })}
            >
              {cat} ({count})
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

/* ==================== CONTRIBUER ==================== */
export const ContributeView: React.FC<{
  latestYear: number;
  onNavigate: (route: SpecialRoute) => void;
}> = ({ latestYear, onNavigate }) => {
  const issueUrl = getReportIssueUrl(undefined, latestYear);
  const dirUrl = getGitHubDirUrl(latestYear);
  const newSketchUrl = getGitHubNewSketchUrl(latestYear);
  const contributingUrl = getGitHubContributingUrl();
  const contributorsUrl = getGitHubContributorsUrl();
  const licenseUrl = getGitHubLicenseUrl();

  const markdownSample = `## 00:52 — Titre de la référence
*Domaine : Pub & Mème*

Courte explication (1 à 2 phrases) du contexte.

> Citation optionnelle du sketch.

- [Wikipédia — Titre de la page](https://fr.wikipedia.org/wiki/...)
- [La Presse — Titre de l’article](https://www.lapresse.ca/...)`;

  return (
    <div className="wiki-special-page">
      <header className="wiki-special-header">
        <div className="wiki-namespace-line">
          <a
            href={withBase('/')}
            className="wikilink"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ kind: 'home' });
            }}
          >
            Accueil
          </a>
          <span className="wiki-breadcrumb-sep">›</span>
          <span>Contribuer</span>
        </div>
        <h1>Contribuer</h1>
        <p className="wiki-muted">
          Les fiches sont stockées en Markdown sur GitHub. Toute correction ou nouvelle référence
          peut être proposée par formulaire ou par Pull Request.
        </p>
      </header>

      <div className="wiki-contribute-grid">
        <section className="wiki-contribute-card">
          <h2>1. Signaler une erreur ou proposer un lien</h2>
          <p className="wiki-muted">
            Pas besoin de connaître Markdown : indiquez le sketch et le lien externe dans le
            formulaire GitHub.
          </p>
          {issueUrl && (
            <a
              href={issueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="wiki-btn wiki-btn-primary"
            >
              <span>Ouvrir le formulaire</span>
              <ExternalLink size={14} />
            </a>
          )}
        </section>

        <section className="wiki-contribute-card">
          <h2>2. Éditer directement en Markdown (PR)</h2>
          <p className="wiki-muted">
            Cliquez sur « Modifier sur GitHub » au bas de n’importe quel sketch pour ouvrir son
            fichier <code>.md</code> et créer une Pull Request dans le navigateur.
          </p>
          <div className="wiki-contribute-links">
            {dirUrl && (
              <a href={dirUrl} target="_blank" rel="noopener noreferrer" className="wiki-ext-link">
                <span>Parcourir data/{latestYear}/</span>
                <ExternalLink size={12} />
              </a>
            )}
            {newSketchUrl && (
              <a
                href={newSketchUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="wiki-ext-link"
              >
                <span>Ajouter un sketch ({latestYear})</span>
                <ExternalLink size={12} />
              </a>
            )}
            {contributingUrl && (
              <a
                href={contributingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="wiki-ext-link"
              >
                <span>Guide complet (CONTRIBUTING.md)</span>
                <ExternalLink size={12} />
              </a>
            )}
          </div>
        </section>
      </div>

      <section className="wiki-section">
        <h2>Format d’une référence</h2>
        <pre className="wiki-code-block">
          <code>{markdownSample}</code>
        </pre>
      </section>

      <section className="wiki-section">
        <h2>Ligne éditoriale, licence et droits</h2>
        <p className="wiki-muted">
          Wiki Bye Bye est un projet documentaire indépendant et non commercial, non affilié à ICI
          Radio-Canada Télé ni aux producteurs du <em>Bye Bye</em>. Les contributions doivent rester
          factuelles, neutres, appuyées sur des sources publiques fiables et ne contenir aucun
          renseignement personnel sur des particuliers.
        </p>
        <p className="wiki-muted">
          Le code source est sous licence MIT et les descriptions originales sous{' '}
          {licenseUrl ? (
            <a href={licenseUrl} target="_blank" rel="noopener noreferrer">
              CC BY-SA 4.0
            </a>
          ) : (
            'CC BY-SA 4.0'
          )}
          . Les courtes citations de l’émission et les marques mentionnées demeurent la propriété de
          leurs ayants droit respectifs et sont citées à des fins d’information et de critique.
          {contributorsUrl && (
            <>
              {' '}
              <a href={contributorsUrl} target="_blank" rel="noopener noreferrer">
                Voir les contributeurs sur GitHub
              </a>
              .
            </>
          )}
        </p>
      </section>
    </div>
  );
};

/* ==================== CONFIDENTIALITÉ ET MENTIONS LÉGALES ==================== */
export const LegalView: React.FC<{
  onNavigate: (route: SpecialRoute) => void;
}> = ({ onNavigate }) => {
  const licenseUrl = getGitHubLicenseUrl();
  const removalUrl = getRemovalRequestUrl();
  const contributorsUrl = getGitHubContributorsUrl();

  return (
    <div className="wiki-special-page">
      <header className="wiki-special-header">
        <div className="wiki-namespace-line">
          <a
            href={withBase('/')}
            className="wikilink"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ kind: 'home' });
            }}
          >
            Accueil
          </a>
          <span className="wiki-breadcrumb-sep">›</span>
          <span>Confidentialité et mentions légales</span>
        </div>
        <h1>Confidentialité et mentions légales</h1>
        <p className="wiki-muted">
          Transparence sur le fonctionnement technique de Wiki Bye Bye, la propriété intellectuelle
          et la façon de demander une correction ou un retrait.
        </p>
      </header>

      <section className="wiki-section">
        <h2>Protection des renseignements personnels</h2>
        <p className="wiki-muted">
          Wiki Bye Bye est un site documentaire statique, indépendant et non commercial. Il ne
          collecte directement aucun renseignement personnel sur ses visiteurs :
        </p>
        <ul className="wiki-legal-list">
          <li>
            <strong>Aucun cookie ni suivi :</strong> le site n’utilise aucun cookie, aucun outil
            d’analytique (statistiques de visite), aucun pixel publicitaire ni outil de profilage.
          </li>
          <li>
            <strong>Préférence d’affichage locale :</strong> seule votre préférence de thème (clair
            ou sombre) est enregistrée dans le <code>localStorage</code> de votre navigateur (clé{' '}
            <code>wiki-bye-bye-theme</code>). Cette donnée reste sur votre appareil et n’est jamais
            transmise à un serveur.
          </li>
          <li>
            <strong>Polices auto-hébergées :</strong> les polices de caractères sont hébergées
            directement avec le site, sans appel à des serveurs tiers comme Google Fonts.
          </li>
          <li>
            <strong>Hébergement (GitHub Pages) :</strong> le site est hébergé sur GitHub Pages
            (GitHub, Inc., États-Unis), qui peut consigner temporairement des journaux techniques
            standards (tels que l’adresse IP) à des fins de sécurité et de disponibilité, selon la{' '}
            <a
              href="https://docs.github.com/fr/site-policy/privacy-policies/github-general-privacy-statement"
              target="_blank"
              rel="noopener noreferrer"
            >
              déclaration de confidentialité de GitHub
            </a>
            .
          </li>
          <li>
            <strong>Contributions et liens externes :</strong> les propositions de modifications et
            signalements passent par GitHub (régis par la politique de confidentialité de GitHub).
            Les fiches renvoient également vers Wikipédia et des médias externes, qui appliquent
            leurs propres pratiques de confidentialité.
          </li>
        </ul>
      </section>

      <section className="wiki-section">
        <h2>Indépendance et propriété intellectuelle</h2>
        <p className="wiki-muted">
          Wiki Bye Bye est un projet communautaire indépendant et non commercial. Il n’est affilié
          ni à ICI Radio-Canada Télé, ni aux producteurs, auteurs ou artistes de l’émission{' '}
          <em>Bye Bye</em>.
        </p>
        <p className="wiki-muted">
          Le code source est publié sous licence <strong>MIT</strong> et les descriptions originales
          (dossier <code>data/</code>) sous licence{' '}
          {licenseUrl ? (
            <a href={licenseUrl} target="_blank" rel="noopener noreferrer">
              Creative Commons CC BY-SA 4.0
            </a>
          ) : (
            <strong>Creative Commons CC BY-SA 4.0</strong>
          )}
          . Les courtes citations de dialogues ou d’extraits de presse, ainsi que les noms, titres
          et marques mentionnés, demeurent la propriété exclusive de leurs titulaires respectifs et
          sont cités uniquement à des fins d’information, d’analyse et de critique (utilisation
          équitable), avec attribution et lien vers les sources.
        </p>
      </section>

      <section className="wiki-section">
        <h2>Contact, correction ou demande de retrait</h2>
        <p className="wiki-muted">
          Si vous constatez une erreur factuelle, un contenu portant atteinte à la vie privée d’un
          particulier ou un enjeu de droit d’auteur, vous pouvez demander une correction ou un
          retrait rapide via GitHub.
        </p>
        <div className="wiki-legal-actions">
          {removalUrl && (
            <a
              href={removalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="wiki-btn wiki-btn-primary"
            >
              <span>Soumettre une demande de retrait ou de correction</span>
              <ExternalLink size={14} />
            </a>
          )}
          <button
            type="button"
            className="wiki-btn"
            onClick={() => onNavigate({ kind: 'contribute' })}
          >
            Voir comment contribuer
          </button>
          {contributorsUrl && (
            <a
              href={contributorsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="wiki-ext-link"
            >
              <span>Contributeurs sur GitHub</span>
              <ExternalLink size={12} />
            </a>
          )}
        </div>
      </section>
    </div>
  );
};
