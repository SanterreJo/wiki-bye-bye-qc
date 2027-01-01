/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GITHUB_REPO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare const __GITHUB_REPO_URL__: string;

declare module '*.md' {
  const content: Record<string, unknown>;
  export default content;
}
