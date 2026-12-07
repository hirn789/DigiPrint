import OpenAI from "openai";
import type {
  SearchResult,
  SourceCard,
  SourceCategory,
  Severity,
} from "./types";
import { getRemovalGuide, getAllGuides } from "./removalGuides";

export interface StructuredResults {
  cards: SourceCard[];
  overview: string;
}

/**
 * Turn raw search results into structured source cards.
 *
 * URL integrity: the AI never outputs URLs for sources. It references each
 * search result by its index, and the server joins the exact url/title back
 * in. This makes it impossible for the AI to fabricate or mix up links.
 *
 * Falls back to a heuristic card builder when DEEPSEEK_API_KEY is not set.
 */
export async function structureResults(
  searchResults: SearchResult[],
  personName: string
): Promise<StructuredResults> {
  const apiKey = (process.env.DEEPSEEK_API_KEY ?? "").trim();

  if (!apiKey) {
    return buildHeuristicResult(searchResults, personName);
  }

  try {
    const result = await callDeepSeek(searchResults, personName, apiKey);
    if (result.cards.length === 0) {
      return buildHeuristicResult(searchResults, personName);
    }
    return result;
  } catch (err) {
    console.error("DeepSeek API error, falling back to heuristic cards:", err);
    return buildHeuristicResult(searchResults, personName);
  }
}

/** Shape of a card as returned by the AI (no URLs — only the result index). */
interface AICard {
  resultIndex: number;
  sourceName?: string;
  category?: string;
  severity?: string;
  findings?: string;
  matchCaveat?: string;
  removalSteps?: string[];
  removalLinks?: { label: string; url: string }[];
}

async function callDeepSeek(
  searchResults: SearchResult[],
  personName: string,
  apiKey: string
): Promise<StructuredResults> {
  const client = new OpenAI({
    apiKey,
    baseURL: "https://api.deepseek.com",
  });

  const guidesReference = JSON.stringify(getAllGuides(), null, 2);

  const systemPrompt = `You are a privacy analyst helping someone inspect their public digital footprint. You will receive:
1. A person's name they are searching for.
2. A numbered list of search results (index, title, URL, snippet) found online.
3. Baseline removal guides for different source categories.

Some results carry a "foundViaHandle" field: these were discovered by pivoting on a username/handle associated with the person, not by searching their name. They often reveal exposure the person doesn't realize is linkable to them — treat them as significant and mention the handle linkage in findings.

Produce a JSON object with TWO top-level fields:

## "overview" (required)
A 2-3 sentence plain-language summary of this person's overall public exposure. Describe what types of personal information are findable and which categories of sites expose them most. If any results were found via handle pivots, note that the person's username links additional content to their identity. Be factual and specific — reference what the search results actually show. Do NOT be generic.

## "cards" (required)
An array of card objects. Each card analyzes ONE search result and must contain:

- "resultIndex": REQUIRED. The integer index of the search result this card is about. This is how the system attaches the correct URL — you never output URLs for sources.
- "sourceName": The website/platform name (e.g. "LinkedIn", "Spokeo", "Reddit")
- "category": One of: "socialMedia", "peopleSearch", "forum", "newsArticle", "searchEngine", "other"
- "severity": One of: "high", "medium", "low"
  - "high": PII exposed — addresses, phone numbers, relatives, age, background records (typical of data brokers / people-search sites)
  - "medium": Public profile with real identity visible — social media profiles, forum accounts with real name, professional pages
  - "low": Passing mention, tangential reference, or no personal details beyond the name
- "findings": 1-3 sentences describing what personal information is exposed in this result. ONLY summarize facts present in the provided title/snippet. Do NOT invent details.
- "matchCaveat": A brief honest note about match confidence. "Likely the same person" only when details clearly match the provided context. "Common name — may not be the same person" when uncertain. "Partial match — verify before acting" otherwise.
- "removalSteps": 3-6 actionable step strings tailored to this specific platform.
- "removalLinks": Array of { "label", "url" } objects for OFFICIAL help/opt-out pages only (from the baseline guides or well-known official help centers).

RULES:
- Create at most one card per search result. Skip results that are clearly irrelevant junk (login pages, generic directories with no personal info, duplicate listings) — just omit their index.
- COLLAPSE NEAR-DUPLICATES: if several results from the same platform show the same kind of exposure (e.g., multiple posts where the same handle left a comment), keep only the single most significant one and skip the rest. A user's own profile page is more significant than posts they commented on.
- SKIP WEAK MATCHES: if a result is clearly about a different person (different first name, different region with no connection to the provided context), skip it entirely rather than creating a card with a caveat.
- Only state facts present in the titles/snippets. Flag uncertainty rather than guessing.
- Tailor removal steps to the specific platform, not generic advice.
- Return valid JSON: { "overview": "...", "cards": [...] }

BASELINE REMOVAL GUIDES BY CATEGORY (use as templates to tailor per card):
${guidesReference}`;

  const numberedResults = searchResults.map((r, i) => ({
    index: i,
    title: r.title,
    url: r.url,
    snippet: r.snippet,
    ...(r.foundVia ? { foundViaHandle: r.foundVia } : {}),
  }));

  const userMessage = `Person's name: "${personName}"

Search results:
${JSON.stringify(numberedResults, null, 2)}`;

  const response = await client.chat.completions.create({
    model: "deepseek-chat",
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage },
    ],
    response_format: { type: "json_object" },
    max_tokens: 8192,
    temperature: 0.3,
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error("DeepSeek returned empty response");
  }

  const parsed = JSON.parse(content);
  const aiCards: AICard[] = Array.isArray(parsed.cards) ? parsed.cards : [];
  const overview: string = parsed.overview ?? "";

  // DEBUG logging — remove when done diagnosing false positives
  console.log(
    `[lookup] deepseek returned ${aiCards.length} cards for ${searchResults.length} results; indices:`,
    aiCards.map((c) => c.resultIndex)
  );

  // Join exact URL + title back in by index. Drop cards with invalid indices.
  const seenIndices = new Set<number>();
  const cards: SourceCard[] = [];

  for (const ai of aiCards) {
    const idx = ai.resultIndex;
    if (
      typeof idx !== "number" ||
      !Number.isInteger(idx) ||
      idx < 0 ||
      idx >= searchResults.length ||
      seenIndices.has(idx)
    ) {
      // DEBUG logging — remove when done diagnosing false positives
      console.log("[lookup] dropped AI card with invalid/duplicate index:", idx);
      continue;
    }
    seenIndices.add(idx);

    const source = searchResults[idx];
    const category = validateCategory(ai.category);
    const fallbackGuide = getRemovalGuide(category);

    cards.push({
      sourceName: ai.sourceName || extractSiteName(source.url),
      sourceUrl: source.url, // exact URL from search — never from the AI
      title: source.title, // exact title from search
      foundVia: source.foundVia, // provenance from the search layer, not the AI
      category,
      severity: validateSeverity(ai.severity),
      findings: ai.findings || source.snippet,
      matchCaveat: ai.matchCaveat || "Verify this result refers to you before acting.",
      removalSteps:
        Array.isArray(ai.removalSteps) && ai.removalSteps.length > 0
          ? ai.removalSteps
          : fallbackGuide.steps,
      removalLinks:
        Array.isArray(ai.removalLinks) && ai.removalLinks.length > 0
          ? ai.removalLinks.filter((l) => isValidHttpUrl(l?.url))
          : fallbackGuide.links,
    });
  }

  // DEBUG logging — remove when done diagnosing false positives
  const skipped = searchResults
    .map((r, i) => (seenIndices.has(i) ? null : `${i}: ${r.url}`))
    .filter(Boolean);
  if (skipped.length > 0) {
    console.log("[lookup] results skipped by AI (no card):", skipped);
  }

  return { cards, overview };
}

function isValidHttpUrl(url: unknown): boolean {
  if (typeof url !== "string") return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function validateSeverity(s: unknown): Severity {
  if (s === "high" || s === "medium" || s === "low") return s;
  return "medium";
}

function validateCategory(c: unknown): SourceCategory {
  const valid: SourceCategory[] = [
    "socialMedia",
    "peopleSearch",
    "forum",
    "newsArticle",
    "searchEngine",
    "other",
  ];
  return valid.includes(c as SourceCategory) ? (c as SourceCategory) : "other";
}

/**
 * Heuristic fallback: build cards without AI.
 * Assigns severity by source category and generates a basic overview.
 */
function buildHeuristicResult(
  results: SearchResult[],
  personName: string
): StructuredResults {
  const cards = results.map((result) => {
    const category = categorizeUrl(result.url);
    const severity = severityForCategory(category);
    const guide = getRemovalGuide(category);

    return {
      sourceName: extractSiteName(result.url),
      sourceUrl: result.url,
      title: result.title,
      foundVia: result.foundVia,
      category,
      severity,
      findings: result.snippet,
      matchCaveat:
        "Automated match — verify this result refers to you before taking action.",
      removalSteps: guide.steps,
      removalLinks: guide.links,
    };
  });

  const counts: Record<string, number> = {};
  for (const card of cards) {
    const label = categoryLabel(card.category);
    counts[label] = (counts[label] ?? 0) + 1;
  }
  const parts = Object.entries(counts).map(([k, v]) => `${v} ${k}`);
  const overview = `A search for "${personName}" returned ${results.length} public result${results.length !== 1 ? "s" : ""} across ${parts.join(", ")}. Review each source below to determine if it refers to you and whether action is needed.`;

  return { cards, overview };
}

function severityForCategory(category: SourceCategory): Severity {
  switch (category) {
    case "peopleSearch":
      return "high";
    case "socialMedia":
    case "forum":
      return "medium";
    case "newsArticle":
    case "searchEngine":
    case "other":
    default:
      return "low";
  }
}

function categoryLabel(category: SourceCategory): string {
  const labels: Record<SourceCategory, string> = {
    socialMedia: "social media",
    peopleSearch: "data broker / people-search",
    forum: "forum / community",
    newsArticle: "news",
    searchEngine: "search engine",
    other: "other",
  };
  return labels[category] ?? "other";
}

function extractSiteName(url: string): string {
  try {
    const hostname = new URL(url).hostname.replace("www.", "");
    const domainMap: Record<string, string> = {
      "linkedin.com": "LinkedIn",
      "facebook.com": "Facebook",
      "instagram.com": "Instagram",
      "twitter.com": "X (Twitter)",
      "x.com": "X (Twitter)",
      "reddit.com": "Reddit",
      "spokeo.com": "Spokeo",
      "whitepages.com": "WhitePages",
      "beenverified.com": "BeenVerified",
      "peoplefinder.com": "PeopleFinder",
      "intelius.com": "Intelius",
      "tiktok.com": "TikTok",
      "youtube.com": "YouTube",
      "github.com": "GitHub",
      "mylife.com": "MyLife",
      "truepeoplesearch.com": "TruePeopleSearch",
      "fastpeoplesearch.com": "FastPeopleSearch",
      "radaris.com": "Radaris",
      "usphonebook.com": "USPhonebook",
    };
    return domainMap[hostname] ?? hostname;
  } catch {
    return "Unknown Source";
  }
}

function categorizeUrl(url: string): SourceCategory {
  try {
    const hostname = new URL(url).hostname.replace("www.", "");

    const socialDomains = [
      "linkedin.com",
      "facebook.com",
      "instagram.com",
      "twitter.com",
      "x.com",
      "tiktok.com",
      "youtube.com",
      "github.com",
    ];
    const peopleDomains = [
      "spokeo.com",
      "whitepages.com",
      "beenverified.com",
      "peoplefinder.com",
      "intelius.com",
      "pipl.com",
      "truepeoplesearch.com",
      "fastpeoplesearch.com",
      "mylife.com",
      "radaris.com",
      "usphonebook.com",
      "zabasearch.com",
      "411.com",
    ];
    const forumDomains = [
      "reddit.com",
      "quora.com",
      "stackexchange.com",
      "stackoverflow.com",
      "discourse.org",
    ];
    const newsDomains = [
      "nytimes.com",
      "washingtonpost.com",
      "bbc.com",
      "cnn.com",
      "reuters.com",
      "apnews.com",
    ];

    if (socialDomains.some((d) => hostname.includes(d))) return "socialMedia";
    if (peopleDomains.some((d) => hostname.includes(d))) return "peopleSearch";
    if (forumDomains.some((d) => hostname.includes(d))) return "forum";
    if (newsDomains.some((d) => hostname.includes(d))) return "newsArticle";

    if (hostname.includes("news") || hostname.includes("press"))
      return "newsArticle";

    return "other";
  } catch {
    return "other";
  }
}
