import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { parseEditionMarkdown, parseSketchMarkdown } from './scripts/parse-markdown.mjs';

function detectGitHubRepoUrl(): string {
  const envUrl = (process.env.VITE_GITHUB_REPO || '').trim().replace(/\/+$/, '');
  if (envUrl) return envUrl;
  try {
    const remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    const sshMatch = remote.match(/^git@github\.com:([^/]+\/[^/]+?)(?:\.git)?$/);
    if (sshMatch) return `https://github.com/${sshMatch[1]}`;
    const httpsMatch = remote.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/);
    if (httpsMatch) return `https://github.com/${httpsMatch[1]}`;
  } catch {
    // ignore if git is unavailable
  }
  return '';
}

function getGitLastUpdated(absFilePath: string): string {
  try {
    const iso = execFileSync('git', ['log', '-1', '--format=%cI', '--', absFilePath], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (iso) return iso;
  } catch {
    // fallback to file mtime
  }
  try {
    return fs.statSync(absFilePath).mtime.toISOString();
  } catch {
    return '';
  }
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripMarkup(input: string): string {
  return input
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1');
}

function truncateAtWord(input: string, maxLen = 165): string {
  const clean = stripMarkup(input).trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[,;:\s]+$/, '')}…`;
}

function byeByeMarkdownPlugin(): Plugin {
  return {
    name: 'bye-bye-markdown',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/data\/[^/]+\/[^/]+\.md$/.test(id)) return null;
      const isEdition = id.endsWith('/edition.md');
      const parsed = isEdition
        ? parseEditionMarkdown(code, id)
        : parseSketchMarkdown(code, id);
      const lastUpdated = getGitLastUpdated(id);
      return {
        code: `export default ${JSON.stringify({ ...parsed, lastUpdated })};`,
        map: null,
      };
    },
  };
}

interface PageMeta {
  routePath: string;
  title: string;
  description: string;
  ogType?: 'website' | 'article';
  noscriptHtml?: string;
}

function renderStaticPage(
  templateHtml: string,
  meta: PageMeta,
  siteOrigin: string
): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDesc = escapeHtml(truncateAtWord(meta.description, 165));
  const cleanRoute = meta.routePath.replace(/^\/+|\/+$/g, '');
  const canonicalUrl = siteOrigin
    ? cleanRoute
      ? `${siteOrigin}/${cleanRoute}/`
      : `${siteOrigin}/`
    : '';

  let html = templateHtml
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      () => `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/,
      () => `<meta property="og:type" content="${meta.ogType ?? 'website'}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
      () => `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      () => `<meta property="og:description" content="${safeDesc}" />`
    );

  if (siteOrigin) {
    html = html.replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
      () => `<meta property="og:image" content="${escapeHtml(`${siteOrigin}/logo.png`)}" />`
    );
  }

  const extraHead: string[] = [];
  if (canonicalUrl) {
    extraHead.push(`<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`);
    extraHead.push(`<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`);
  }
  if (extraHead.length > 0) {
    html = html.replace('</head>', () => `    ${extraHead.join('\n    ')}\n  </head>`);
  }

  if (meta.noscriptHtml) {
    html = html.replace(
      '<div id="root"></div>',
      () => `<div id="root"></div>\n    <noscript>${meta.noscriptHtml}</noscript>`
    );
  }

  return html;
}

function writeRouteHtml(distDir: string, routePath: string, html: string) {
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  if (!clean) {
    fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
    return;
  }
  const decodedSegments = clean
    .split('/')
    .map((seg) => decodeURIComponent(seg))
    .filter(
      (seg) => seg && seg !== '.' && seg !== '..' && !seg.includes('/') && !seg.includes('\\')
    );
  const targetDir = path.join(distDir, ...decodedSegments);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
}

function githubPagesPostBuild(): Plugin {
  return {
    name: 'github-pages-post-build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const indexPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;

      const templateHtml = fs.readFileSync(indexPath, 'utf8');
      const siteOrigin = (process.env.SITE_URL || '').replace(/\/+$/, '');
      const fallbackHtml = siteOrigin
        ? templateHtml.replace(
            /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
            () => `<meta property="og:image" content="${escapeHtml(`${siteOrigin}/logo.png`)}" />`
          )
        : templateHtml;
      fs.writeFileSync(path.join(distDir, '404.html'), fallbackHtml, 'utf8');
      const dataDir = path.resolve(process.cwd(), 'data');
      if (!fs.existsSync(dataDir)) return;

      const editions: Array<{
        slug: string;
        title: string;
        year: number;
        summary: string;
        sketches: Array<{
          slug: string;
          title: string;
          orderInEdition: number;
          summary: string;
          categories?: string[];
          sketchReferences?: Array<{
            title: string;
            explanation: string;
            externalSources?: Array<{ title: string; url: string; publisher: string }>;
          }>;
        }>;
      }> = [];

      for (const entry of fs.readdirSync(dataDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const yearDir = path.join(dataDir, entry.name);
        const edPath = path.join(yearDir, 'edition.md');
        if (!fs.existsSync(edPath)) continue;
        const edition = parseEditionMarkdown(fs.readFileSync(edPath, 'utf8'), edPath);
        const sketches = fs
          .readdirSync(yearDir)
          .filter((f) => f.endsWith('.md') && f !== 'edition.md')
          .map((f) => {
            const p = path.join(yearDir, f);
            return parseSketchMarkdown(fs.readFileSync(p, 'utf8'), p);
          })
          .sort((a, b) => (a.orderInEdition ?? 99) - (b.orderInEdition ?? 99));
        editions.push({ ...edition, sketches });
      }

      editions.sort((a, b) => b.year - a.year);
      const sitemapRoutes = new Set<string>(['', 'references', 'contribuer', 'confidentialite']);
      const allCategories = new Set<string>();

      writeRouteHtml(
        distDir,
        'references',
        renderStaticPage(
          templateHtml,
          {
            routePath: 'references',
            title: 'Index des références · Wiki Bye Bye',
            description:
              'Toutes les références culturelles, politiques et médiatiques recensées dans les sketchs du Bye Bye.',
          },
          siteOrigin
        )
      );

      writeRouteHtml(
        distDir,
        'contribuer',
        renderStaticPage(
          templateHtml,
          {
            routePath: 'contribuer',
            title: 'Contribuer · Wiki Bye Bye',
            description:
              'Comment corriger une fiche, ajouter une référence ou proposer un sketch du Bye Bye sur GitHub.',
          },
          siteOrigin
        )
      );

      writeRouteHtml(
        distDir,
        'confidentialite',
        renderStaticPage(
          templateHtml,
          {
            routePath: 'confidentialite',
            title: 'Confidentialité et mentions légales · Wiki Bye Bye',
            description:
              'Confidentialité, absence de cookies et de suivi, polices auto-hébergées, licences et demandes de retrait pour Wiki Bye Bye.',
            noscriptHtml:
              '<main><h1>Confidentialité et mentions légales</h1><p>Wiki Bye Bye est un site statique indépendant et non commercial, sans cookie ni outil d’analytique. Seule la préférence de thème clair ou sombre est conservée localement dans votre navigateur. Le site est hébergé sur GitHub Pages.</p></main>',
          },
          siteOrigin
        )
      );

      if (editions[0]) {
        const latest = editions[0];
        const totalRefs = latest.sketches.reduce(
          (sum, s) => sum + (s.sketchReferences?.length ?? 0),
          0
        );
        const noscriptList = latest.sketches
          .map(
            (s) =>
              `<li><a href="./sketch/${encodeURIComponent(s.slug)}/">${escapeHtml(s.title)}</a> — ${escapeHtml(stripMarkup(s.summary))}</li>`
          )
          .join('');
        writeRouteHtml(
          distDir,
          '',
          renderStaticPage(
            templateHtml,
            {
              routePath: '',
              title: `${latest.title} — Wiki Bye Bye`,
              description: `${latest.sketches.length} sketchs et ${totalRefs} références du ${latest.title} avec liens vers Wikipédia et la presse québécoise.`,
              noscriptHtml: `<main><h1>${escapeHtml(latest.title)}</h1><p>${escapeHtml(stripMarkup(latest.summary))}</p><ol>${noscriptList}</ol></main>`,
            },
            siteOrigin
          )
        );
      }

      for (const ed of editions) {
        const edRoute = `edition/${encodeURIComponent(ed.slug)}`;
        sitemapRoutes.add(edRoute);
        writeRouteHtml(
          distDir,
          edRoute,
          renderStaticPage(
            templateHtml,
            {
              routePath: edRoute,
              title: `${ed.title} · Wiki Bye Bye`,
              description: `${ed.sketches.length} sketchs du ${ed.title} : ${stripMarkup(ed.summary)}`,
            },
            siteOrigin
          )
        );

        for (const sk of ed.sketches) {
          for (const c of sk.categories ?? []) allCategories.add(c);
          const skRoute = `sketch/${encodeURIComponent(sk.slug)}`;
          sitemapRoutes.add(skRoute);

          const refsHtml = (sk.sketchReferences ?? [])
            .map((r) => {
              const links = (r.externalSources ?? [])
                .map(
                  (s) =>
                    `<a href="${escapeHtml(s.url)}">${escapeHtml(s.publisher)}: ${escapeHtml(s.title)}</a>`
                )
                .join(' · ');
              return `<li><strong>${escapeHtml(r.title)}</strong> : ${escapeHtml(stripMarkup(r.explanation))} ${links}</li>`;
            })
            .join('');

          writeRouteHtml(
            distDir,
            skRoute,
            renderStaticPage(
              templateHtml,
              {
                routePath: skRoute,
                title: `${sk.title} · ${ed.title}`,
                description: stripMarkup(sk.summary),
                ogType: 'article',
                noscriptHtml: `<main><h1>${escapeHtml(sk.title)}</h1><p>${escapeHtml(stripMarkup(sk.summary))}</p><ul>${refsHtml}</ul></main>`,
              },
              siteOrigin
            )
          );
        }
      }

      for (const cat of allCategories) {
        const catRoute = `categorie/${encodeURIComponent(cat)}`;
        sitemapRoutes.add(catRoute);
        writeRouteHtml(
          distDir,
          catRoute,
          renderStaticPage(
            templateHtml,
            {
              routePath: catRoute,
              title: `${cat} · Wiki Bye Bye`,
              description: `Sketchs du Bye Bye liés au thème ${cat}.`,
            },
            siteOrigin
          )
        );
      }

      if (siteOrigin) {
        const today = new Date().toISOString().slice(0, 10);
        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...Array.from(sitemapRoutes).map((r) => {
            const loc = r ? `${siteOrigin}/${r}/` : `${siteOrigin}/`;
            return `  <url><loc>${loc}</loc><lastmod>${today}</lastmod></url>`;
          }),
          '</urlset>',
          '',
        ].join('\n');
        fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');
        const robotsTxt = [
          'User-agent: *',
          'Allow: /',
          `Sitemap: ${siteOrigin}/sitemap.xml`,
          '',
        ].join('\n');
        fs.writeFileSync(path.join(distDir, 'robots.txt'), robotsTxt, 'utf8');
      }
    },
  };
}

const githubRepoUrl = detectGitHubRepoUrl();

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  define: {
    __GITHUB_REPO_URL__: JSON.stringify(githubRepoUrl),
  },
  plugins: [byeByeMarkdownPlugin(), react(), githubPagesPostBuild()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              debugName: 'editions',
              name(moduleId) {
                const match = moduleId.match(/\/data\/(\d{4})\/(?!edition\.md)[^/]+\.md$/);
                return match ? `edition-${match[1]}` : null;
              },
            },
          ],
        },
      },
    },
  },
});
