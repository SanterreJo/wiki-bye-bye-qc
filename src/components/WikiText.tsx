import React from 'react';
import { withBase } from '../config';
import { SpecialRoute, WikiArticle } from '../types/wiki';
import { stripWikiMarkup } from '../utils/wikiUtils';

interface WikiTextProps {
  text: string;
  articlesBySlug: Map<string, WikiArticle>;
  onNavigate: (route: SpecialRoute) => void;
}

export const WikiText: React.FC<WikiTextProps> = ({
  text,
  articlesBySlug,
  onNavigate,
}) => {
  const tokenRegex = /(\[\[[^\]|]+(?:\|[^\]]+)?\]\]|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;

        if (part.startsWith('[[') && part.endsWith(']]')) {
          const inner = part.slice(2, -2);
          const pipeIdx = inner.indexOf('|');
          const slug = (pipeIdx >= 0 ? inner.slice(0, pipeIdx) : inner).trim();
          const label = (pipeIdx >= 0 ? inner.slice(pipeIdx + 1) : inner).trim();
          const target = articlesBySlug.get(slug);

          if (target) {
            const nextRoute: SpecialRoute =
              target.type === 'edition' ? { kind: 'edition', slug } : { kind: 'sketch', slug };
            const href =
              target.type === 'edition'
                ? withBase(`/edition/${encodeURIComponent(slug)}`)
                : withBase(`/sketch/${encodeURIComponent(slug)}`);
            const preview = stripWikiMarkup(target.summary).slice(0, 140);
            return (
              <a
                key={idx}
                href={href}
                className="wikilink"
                title={`${target.title} · ${preview}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(nextRoute);
                }}
              >
                {label}
              </a>
            );
          }

          return <span key={idx}>{label}</span>;
        }

        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={idx}>{part.slice(2, -2)}</strong>;
        }

        if (part.startsWith('*') && part.endsWith('*')) {
          return <em key={idx}>{part.slice(1, -1)}</em>;
        }

        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};
