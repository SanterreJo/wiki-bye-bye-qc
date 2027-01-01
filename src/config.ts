export const BASE_URL = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');

export function withBase(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${BASE_URL}${normalized}` || '/';
}

export function stripBase(pathname: string): string {
  if (BASE_URL && pathname.startsWith(BASE_URL)) {
    const stripped = pathname.slice(BASE_URL.length);
    return stripped.startsWith('/') ? stripped : `/${stripped}`;
  }
  return pathname;
}

export const GITHUB_REPO_URL: string = (
  typeof __GITHUB_REPO_URL__ === 'string' && __GITHUB_REPO_URL__
    ? __GITHUB_REPO_URL__
    : import.meta.env.VITE_GITHUB_REPO ?? ''
).replace(/\/+$/, '');

export function getGitHubEditUrl(sourcePath?: string): string | null {
  if (!GITHUB_REPO_URL || !sourcePath) return null;
  return `${GITHUB_REPO_URL}/edit/main/${sourcePath}`;
}

export function getGitHubHistoryUrl(sourcePath?: string): string | null {
  if (!GITHUB_REPO_URL || !sourcePath) return null;
  return `${GITHUB_REPO_URL}/commits/main/${sourcePath}`;
}

export function getGitHubNewSketchUrl(year?: number): string | null {
  if (!GITHUB_REPO_URL || !year) return null;
  return `${GITHUB_REPO_URL}/new/main/data/${year}`;
}

export function getGitHubDirUrl(year?: number): string | null {
  if (!GITHUB_REPO_URL || !year) return null;
  return `${GITHUB_REPO_URL}/tree/main/data/${year}`;
}

export function getGitHubContributorsUrl(): string | null {
  if (!GITHUB_REPO_URL) return null;
  return `${GITHUB_REPO_URL}/graphs/contributors`;
}

export function getGitHubContributingUrl(): string | null {
  if (!GITHUB_REPO_URL) return null;
  return `${GITHUB_REPO_URL}/blob/main/CONTRIBUTING.md`;
}

export function getGitHubLicenseUrl(): string | null {
  if (!GITHUB_REPO_URL) return null;
  return `${GITHUB_REPO_URL}/blob/main/LICENSE`;
}

export function getReportIssueUrl(sketchTitle?: string, year?: number): string | null {
  if (!GITHUB_REPO_URL) return null;
  const params = new URLSearchParams({
    template: 'proposer-reference.yml',
  });
  if (sketchTitle) {
    params.set('title', `[Bye Bye ${year ?? ''}] ${sketchTitle}`.trim());
  }
  return `${GITHUB_REPO_URL}/issues/new?${params.toString()}`;
}

export function getRemovalRequestUrl(): string | null {
  if (!GITHUB_REPO_URL) return null;
  const params = new URLSearchParams({
    template: 'demande-retrait.yml',
  });
  return `${GITHUB_REPO_URL}/issues/new?${params.toString()}`;
}

export function formatFrenchDate(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.getDate();
  const month = new Intl.DateTimeFormat('fr-CA', { month: 'long' }).format(d);
  const year = d.getFullYear();
  return `${day === 1 ? '1er' : day} ${month} ${year}`;
}
