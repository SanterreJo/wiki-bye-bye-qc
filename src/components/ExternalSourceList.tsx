import React from 'react';
import { ExternalLink } from 'lucide-react';
import { ExternalSource } from '../types/wiki';
import { isValidHttpUrl } from '../utils/wikiUtils';

interface ExternalSourceListProps {
  sources: ExternalSource[];
  compact?: boolean;
}

export const ExternalSourceList: React.FC<ExternalSourceListProps> = ({
  sources,
  compact = false,
}) => {
  const safeSources = (sources ?? []).filter((s) => isValidHttpUrl(s.url));
  if (safeSources.length === 0) return null;

  if (compact) {
    return (
      <ul className="wiki-ext-inline" aria-label="Sources">
        {safeSources.map((src, idx) => (
          <li key={`${src.url}-${idx}`}>
            <a
              href={src.url}
              target="_blank"
              rel="noopener noreferrer"
              className="wiki-ext-source-link"
            >
              <span className="wiki-ext-pub">{src.publisher}</span>
              <span className="wiki-ext-sep">·</span>
              <span className="wiki-ext-title">{src.title}</span>
              {src.date && <span className="wiki-ext-date">({src.date})</span>}
              <ExternalLink size={11} className="wiki-ext-icon" />
            </a>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="wiki-ext-list">
      {safeSources.map((src, idx) => (
        <li key={`${src.url}-${idx}`} className="wiki-ext-item">
          <a
            href={src.url}
            target="_blank"
            rel="noopener noreferrer"
            className="wiki-ext-link"
          >
            <span>{src.title}</span>
            <ExternalLink size={12} className="wiki-ext-icon" />
          </a>
          <span className="wiki-ext-meta">
            {src.publisher}
            {src.date ? ` (${src.date})` : ''}
          </span>
        </li>
      ))}
    </ul>
  );
};
