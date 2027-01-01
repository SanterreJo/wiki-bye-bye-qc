import fs from 'node:fs';
import path from 'node:path';
import { parseEditionMarkdown, parseSketchMarkdown } from './parse-markdown.mjs';

const args = process.argv.slice(2);
let maxUrls = Infinity;
let targetFiles = [];

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--max-urls' && args[i + 1]) {
    const parsed = Number.parseInt(args[i + 1], 10);
    if (Number.isFinite(parsed) && parsed > 0) maxUrls = parsed;
    i++;
  } else if (args[i] === '--files') {
    targetFiles = args
      .slice(i + 1)
      .filter((f) => f.endsWith('.md') && fs.existsSync(f));
    break;
  }
}

if (!args.includes('--files')) {
  const dataDir = path.resolve(process.cwd(), 'data');
  for (const entry of fs.readdirSync(dataDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const yearDir = path.join(dataDir, entry.name);
    for (const file of fs.readdirSync(yearDir).filter((f) => f.endsWith('.md')).sort()) {
      targetFiles.push(path.join('data', entry.name, file));
    }
  }
}

if (targetFiles.length === 0) {
  console.log('Aucun fichier Markdown à vérifier.');
  process.exit(0);
}

const urls = new Map();
for (const file of targetFiles) {
  const raw = fs.readFileSync(file, 'utf8');
  const data = file.endsWith('edition.md')
    ? parseEditionMarkdown(raw, file)
    : parseSketchMarkdown(raw, file);

  const addUrl = (url, where) => {
    if (!url) return;
    if (!urls.has(url)) urls.set(url, []);
    urls.get(url).push(where);
  };

  for (const s of data.externalSources ?? []) {
    addUrl(s.url, file);
  }
  for (const ref of data.sketchReferences ?? []) {
    for (const s of ref.externalSources ?? []) {
      addUrl(s.url, `${file} (${ref.title})`);
    }
  }
  for (const c of data.cast ?? []) {
    if (c.actorUrl) addUrl(c.actorUrl, `${file} (cast)`);
    if (c.roleUrl) addUrl(c.roleUrl, `${file} (cast)`);
  }
}

function isSafePublicHttpUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === '::1' ||
      host === '[::1]' ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^0\./.test(host) ||
      /^\[?(fc|fd|fe80)/i.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const allEntries = Array.from(urls.entries());
const entries = Number.isFinite(maxUrls) ? allEntries.slice(0, maxUrls) : allEntries;
if (allEntries.length > entries.length) {
  console.warn(
    `Limitation appliquée : vérification des ${entries.length} premières URL sur ${allEntries.length} (--max-urls ${maxUrls}).`
  );
}
console.log(`Checking ${entries.length} unique URL(s) across ${targetFiles.length} file(s)...`);

const CONCURRENCY = 8;
const broken = [];
const warnings = [];
let cursor = 0;

async function checkOne(url) {
  if (!isSafePublicHttpUrl(url)) {
    return { status: 0, ok: false, error: 'Blocked non-public or invalid URL' };
  }
  const headers = { 'User-Agent': 'WikiByeByeLinkChecker/1.0 (+https://github.com)' };
  try {
    let res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      headers,
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        headers,
        signal: AbortSignal.timeout(12000),
      });
      await res.body?.cancel();
    }
    return { status: res.status, ok: res.ok };
  } catch (err) {
    return { status: 0, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function worker() {
  while (cursor < entries.length) {
    const [url, refs] = entries[cursor++];
    const result = await checkOne(url);
    if (result.status === 404 || result.status === 410) {
      broken.push({ url, status: result.status, refs });
    } else if (!result.ok) {
      warnings.push({ url, status: result.status, error: result.error, refs });
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

console.log(`Checked: ${entries.length} | Broken (404/410): ${broken.length} | Warnings: ${warnings.length}`);
for (const b of broken) {
  console.error(`BROKEN [${b.status}] ${b.url} -> ${b.refs.join(', ')}`);
}
for (const w of warnings.slice(0, 20)) {
  console.warn(`WARN [${w.status || w.error}] ${w.url}`);
}

if (broken.length > 0) {
  process.exit(1);
}
