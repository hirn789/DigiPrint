import type { SearchResult } from "./types";

export interface SearchQueryInput {
  name: string;
  city?: string;
  school?: string;
  username?: string;
}

export interface SearchResponse {
  results: SearchResult[];
  configured: boolean;
  /** Handles searched in the pivot round (derived + extracted from round 1) */
  handlesChecked: string[];
}

const MAX_PER_DOMAIN = 3;
const MAX_RESULTS = 20;
const MAX_HANDLES = 3;

/**
 * Two-round footprint search:
 *
 * Round 1 — targeted name queries in parallel (general web, social platforms,
 * professional/forums, people-search sites), merged and deduped with a
 * per-domain cap.
 *
 * Round 2 — handle pivot. Handles are derived from the name (first.last,
 * firstlast, first_last) and extracted from round-1 results (@-mentions,
 * profile-style URL slugs). Only name-derived handles are used, so a random
 * commenter's handle never triggers a pivot. This finds exposure where the
 * full name never appears — something a plain name search can't do.
 */
export async function searchPublicFootprint(
  input: SearchQueryInput
): Promise<SearchResponse> {
  const apiKey = (process.env.SERPAPI_KEY ?? "").trim();

  if (!apiKey) {
    return { results: [], configured: false, handlesChecked: [] };
  }

  const name = input.name.trim();
  const quotedName = `"${name}"`;
  const context = [input.city?.trim(), input.school?.trim()]
    .filter(Boolean)
    .join(" ");

  const queries: string[] = [
    `${quotedName} ${context}`.trim(),
    `${quotedName} (site:instagram.com OR site:facebook.com OR site:tiktok.com OR site:youtube.com)`,
    `${quotedName} (site:linkedin.com OR site:x.com OR site:twitter.com OR site:reddit.com OR site:github.com)`,
    `${quotedName} (site:spokeo.com OR site:whitepages.com OR site:truepeoplesearch.com OR site:beenverified.com OR site:fastpeoplesearch.com OR site:radaris.com)`,
  ];

  if (input.username?.trim()) {
    queries.push(`"${input.username.trim()}"`);
  }

  // DEBUG logging — remove when done diagnosing false positives
  console.log("[lookup] queries:", queries);

  const settled = await Promise.allSettled(
    queries.map((q) => fetchSerpApi(q, apiKey))
  );

  const seen = new Set<string>();
  const domainCounts = new Map<string, number>();
  const merged: SearchResult[] = [];
  let anySucceeded = false;

  const addResult = (r: SearchResult): boolean => {
    if (!r.url || seen.has(r.url)) return false;
    let domain = "";
    try {
      domain = new URL(r.url).hostname.replace(/^www\./, "");
    } catch {
      return false;
    }
    const count = domainCounts.get(domain) ?? 0;
    if (count >= MAX_PER_DOMAIN) {
      // DEBUG logging — remove when done diagnosing false positives
      console.log(`[lookup] dropped (domain cap ${domain}):`, r.url);
      return false;
    }
    domainCounts.set(domain, count + 1);
    seen.add(r.url);
    merged.push(r);
    return true;
  };

  settled.forEach((outcome, i) => {
    if (outcome.status === "fulfilled") {
      anySucceeded = true;
      // DEBUG logging — remove when done diagnosing false positives
      console.log(
        `[lookup] query ${i} returned ${outcome.value.length} results:`,
        outcome.value.map((r) => r.url)
      );
      for (const r of outcome.value) addResult(r);
    } else {
      console.error(`[lookup] query ${i} failed:`, outcome.reason);
    }
  });

  if (!anySucceeded) {
    throw new Error("All search queries failed. Check your SerpAPI key and quota.");
  }

  // ---- Round 2: handle pivot ----
  const handleSet = new Set<string>([
    ...deriveHandleCandidates(name),
    ...extractHandlesFromResults(merged, name),
  ]);
  // Don't re-search a username the user already provided (round 1 covered it)
  if (input.username?.trim()) {
    handleSet.delete(input.username.trim().toLowerCase());
  }
  const handles = [...handleSet].slice(0, MAX_HANDLES);

  // DEBUG logging — remove when done diagnosing false positives
  console.log("[lookup] pivot handles:", handles);

  if (handles.length > 0) {
    const pivotQuery = handles.map((h) => `"${h}"`).join(" OR ");
    try {
      const pivotResults = await fetchSerpApi(pivotQuery, apiKey);
      // DEBUG logging — remove when done diagnosing false positives
      console.log(
        `[lookup] pivot query returned ${pivotResults.length} results:`,
        pivotResults.map((r) => r.url)
      );
      for (const r of pivotResults) {
        const text = `${r.url} ${r.title} ${r.snippet}`.toLowerCase();
        const matched = handles.find((h) => text.includes(h)) ?? handles[0];
        addResult({ ...r, foundVia: matched });
      }
    } catch (err) {
      console.error("[lookup] pivot query failed:", err);
    }
  }

  // DEBUG logging — remove when done diagnosing false positives
  console.log(`[lookup] merged ${merged.length} results after pivot + dedupe + domain cap`);

  return {
    results: merged.slice(0, MAX_RESULTS),
    configured: true,
    handlesChecked: handles,
  };
}

/** Likely username patterns derived from a full name. */
export function deriveHandleCandidates(name: string): string[] {
  const parts = name.toLowerCase().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return [];
  const first = parts[0];
  const last = parts[parts.length - 1];
  return [`${first}.${last}`, `${first}${last}`, `${first}_${last}`];
}

/**
 * Extract handles from round-1 results: @-mentions in titles/snippets and
 * single-segment profile-style URL paths (e.g. devpost.com/quintentamasy).
 * Only returns handles that contain part of the person's name, so unrelated
 * commenters' handles never trigger a pivot.
 */
export function extractHandlesFromResults(
  results: SearchResult[],
  name: string
): string[] {
  const nameParts = name
    .toLowerCase()
    .split(/\s+/)
    .filter((p) => p.length >= 4);
  if (nameParts.length === 0) return [];

  const found = new Set<string>();
  const atMention = /@([a-z0-9._]{3,30})/gi;

  for (const r of results) {
    const text = `${r.title} ${r.snippet}`;
    for (const m of text.matchAll(atMention)) {
      found.add(m[1].toLowerCase().replace(/\.+$/, ""));
    }
    try {
      const u = new URL(r.url);
      const segments = u.pathname.split("/").filter(Boolean);
      if (
        segments.length === 1 &&
        segments[0].length >= 3 &&
        segments[0].length <= 30 &&
        /^[a-z0-9._-]+$/i.test(segments[0])
      ) {
        found.add(segments[0].toLowerCase());
      }
    } catch {
      // ignore malformed URLs
    }
  }

  return [...found].filter((h) => nameParts.some((p) => h.includes(p)));
}

async function fetchSerpApi(
  query: string,
  apiKey: string
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    api_key: apiKey,
    engine: "google",
    num: "10",
  });

  const res = await fetch(
    `https://serpapi.com/search.json?${params.toString()}`,
    { signal: AbortSignal.timeout(8000) }
  );

  if (!res.ok) {
    throw new Error(`SerpAPI returned ${res.status}: ${res.statusText}`);
  }

  const data = await res.json();

  const organic: SearchResult[] = (data.organic_results ?? []).map(
    (r: { title?: string; link?: string; snippet?: string }) => ({
      title: r.title ?? "",
      url: r.link ?? "",
      snippet: r.snippet ?? "",
    })
  );

  return organic;
}
