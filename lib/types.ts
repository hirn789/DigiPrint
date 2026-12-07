export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  /** Set when the result was discovered via a handle pivot, e.g. "quinten.tamasy" */
  foundVia?: string;
}

export type SourceCategory =
  | "socialMedia"
  | "peopleSearch"
  | "forum"
  | "newsArticle"
  | "searchEngine"
  | "other";

export type Severity = "high" | "medium" | "low";

export interface RemovalLink {
  label: string;
  url: string;
}

export interface SourceCard {
  sourceName: string;
  sourceUrl: string;
  title: string;
  category: SourceCategory;
  severity: Severity;
  findings: string;
  matchCaveat: string;
  removalSteps: string[];
  removalLinks: RemovalLink[];
  /** Set when the result was discovered via a handle pivot */
  foundVia?: string;
}

export interface LookupRequest {
  name: string;
  city?: string;
  school?: string;
  username?: string;
}

export interface LookupResponse {
  cards: SourceCard[];
  overview: string;
  categoryCounts: Record<string, number>;
  configured: boolean;
  /** Handles that were discovered/derived and searched in the pivot round */
  handlesChecked: string[];
  error?: string;
}

export interface RemovalGuide {
  steps: string[];
  links: RemovalLink[];
}
