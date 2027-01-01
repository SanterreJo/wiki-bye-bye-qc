export type ArticleType = 'edition' | 'sketch';

export type ReferenceDomain =
  | 'Politique'
  | 'Télé québécoise'
  | 'Culture pop & Web'
  | 'Société & Actualité'
  | 'Pub & Mème'
  | 'Cinéma & Musique'
  | 'Sport';

export interface ExternalSource {
  title: string;
  url: string;
  publisher: string;
  date?: string;
}

export interface InfoboxRow {
  label: string;
  value: string;
}

export interface SketchReference {
  id: string;
  title: string;
  timestamp?: string;
  domain: ReferenceDomain;
  explanation: string;
  quote?: string;
  externalSources: ExternalSource[];
}

export interface SketchCastEntry {
  actor: string;
  actorUrl?: string;
  role: string;
  roleUrl?: string;
  isCameo?: boolean;
}

export interface WikiArticle {
  slug: string;
  title: string;
  subtitle?: string;
  type: ArticleType;
  year?: number;
  editionSlug?: string;
  orderInEdition?: number;
  duration?: string;
  summary: string;
  infoboxRows: InfoboxRow[];
  sketchReferences?: SketchReference[];
  cast?: SketchCastEntry[];
  categories: string[];
  externalSources?: ExternalSource[];
  sourcePath?: string;
  lastUpdated?: string;
}

export interface EditionData {
  slug: string;
  title: string;
  subtitle?: string;
  year: number;
  summary: string;
  infoboxRows: InfoboxRow[];
  externalSources?: ExternalSource[];
  lastUpdated?: string;
}

export interface SketchData {
  slug: string;
  title: string;
  orderInEdition: number;
  duration?: string;
  summary: string;
  infoboxRows: InfoboxRow[];
  sketchReferences: SketchReference[];
  cast: SketchCastEntry[];
  categories: string[];
  externalSources?: ExternalSource[];
  lastUpdated?: string;
}

export type SpecialRoute =
  | { kind: 'home' }
  | { kind: 'edition'; slug: string }
  | { kind: 'sketch'; slug: string }
  | { kind: 'references'; domain?: ReferenceDomain | 'Toutes' }
  | { kind: 'category'; category: string }
  | { kind: 'contribute' }
  | { kind: 'legal' };
