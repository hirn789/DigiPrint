import { NextResponse } from "next/server";
import type { LookupRequest, LookupResponse } from "@/lib/types";
import { searchPublicFootprint } from "@/lib/search";
import { structureResults } from "@/lib/deepseek";

export const maxDuration = 60;

const categoryLabels: Record<string, string> = {
  socialMedia: "Social Media",
  peopleSearch: "Data Broker",
  forum: "Forum",
  newsArticle: "News",
  searchEngine: "Search Engine",
  other: "Other",
};

function emptyResponse(
  overrides: Partial<LookupResponse>
): LookupResponse {
  return {
    cards: [],
    overview: "",
    categoryCounts: {},
    configured: true,
    handlesChecked: [],
    ...overrides,
  };
}

export async function POST(request: Request) {
  try {
    const body: LookupRequest = await request.json();

    if (!body.name || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        emptyResponse({ error: "Name is required." }),
        { status: 400 }
      );
    }

    const {
      results: searchResults,
      configured,
      handlesChecked,
    } = await searchPublicFootprint({
      name: body.name,
      city: body.city,
      school: body.school,
      username: body.username,
    });

    if (!configured) {
      return NextResponse.json(
        emptyResponse({
          configured: false,
          error:
            "Search API not configured. Add a SERPAPI_KEY environment variable to enable real search results.",
        })
      );
    }

    if (searchResults.length === 0) {
      return NextResponse.json(
        emptyResponse({
          handlesChecked,
          error: "No public results found for this name.",
        })
      );
    }

    // URL integrity is guaranteed inside structureResults: the AI references
    // results by index and the server attaches exact URLs. No swapping.
    const { cards, overview } = await structureResults(
      searchResults,
      body.name.trim()
    );

    const categoryCounts: Record<string, number> = {};
    for (const card of cards) {
      const label = categoryLabels[card.category] ?? "Other";
      categoryCounts[label] = (categoryCounts[label] ?? 0) + 1;
    }

    const response: LookupResponse = {
      cards,
      overview,
      categoryCounts,
      configured: true,
      handlesChecked,
    };
    return NextResponse.json(response);
  } catch (err) {
    console.error("Lookup API error:", err);
    const message =
      err instanceof Error ? err.message : "An unexpected error occurred.";
    return NextResponse.json(emptyResponse({ error: message }), {
      status: 500,
    });
  }
}
