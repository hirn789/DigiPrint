"use client";

import { useState } from "react";
import type {
  LookupResponse,
  SourceCard as SourceCardType,
  Severity,
} from "@/lib/types";
import SourceCard from "./SourceCard";
import RemovalModal from "./RemovalModal";

const severityOrder: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

export default function SearchForm() {
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [school, setSchool] = useState("");
  const [username, setUsername] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedCard, setSelectedCard] = useState<SourceCardType | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setHasSearched(true);

    try {
      const res = await fetch("/api/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          city: city.trim() || undefined,
          school: school.trim() || undefined,
          username: username.trim() || undefined,
        }),
      });

      const data: LookupResponse = await res.json();

      if (data.error && data.cards.length === 0) {
        setError(data.error);
        setResult(data);
      } else {
        setResult(data);
        if (data.error) setError(data.error);
      }
    } catch {
      setError("Failed to connect.");
    } finally {
      setLoading(false);
    }
  }

  const cards = result?.cards ?? [];
  const sortedCards = [...cards].sort((a, b) => {
    const aPartial = /may not be|common name|partial match/i.test(a.matchCaveat)
      ? 1
      : 0;
    const bPartial = /may not be|common name|partial match/i.test(b.matchCaveat)
      ? 1
      : 0;
    if (aPartial !== bPartial) return aPartial - bPartial;
    return (severityOrder[a.severity] ?? 2) - (severityOrder[b.severity] ?? 2);
  });

  const notConfigured = result?.configured === false;
  const inputClass =
    "w-full bg-transparent border-b border-gray-800 px-0 py-2 text-sm text-gray-100 placeholder-gray-600 focus:outline-none focus:border-gray-500";

  return (
    <div>
      <form onSubmit={handleSubmit} className="mb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            className={inputClass}
          />
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="City"
            className={inputClass}
          />
          <input
            type="text"
            value={school}
            onChange={(e) => setSchool(e.target.value)}
            placeholder="School / workplace"
            className={inputClass}
          />
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
            className={inputClass}
          />
        </div>
        <button
          type="submit"
          disabled={loading || !name.trim()}
          className="mt-5 text-sm text-gray-100 border border-gray-700 px-4 py-1.5 hover:border-gray-500 disabled:opacity-40"
        >
          {loading ? "Scanning…" : "Scan"}
        </button>
      </form>

      {loading && <p className="text-sm text-gray-500">Scanning…</p>}

      {notConfigured && !loading && (
        <p className="text-sm text-gray-500">
          Add <code className="font-mono text-gray-400">SERPAPI_KEY</code> to
          enable search.
        </p>
      )}

      {error && !notConfigured && !loading && (
        <p className="text-sm text-red-400">{error}</p>
      )}

      {sortedCards.length > 0 && !loading && result && (
        <div>
          {result.overview && (
            <p className="text-sm text-gray-400 mb-6">{result.overview}</p>
          )}
          {result.handlesChecked?.length > 0 && (
            <p className="text-xs text-gray-600 mb-4 font-mono">
              Handles: {result.handlesChecked.join(", ")}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {sortedCards.map((card, i) => (
              <SourceCard key={i} card={card} onRemove={setSelectedCard} />
            ))}
          </div>
        </div>
      )}

      {hasSearched &&
        !loading &&
        cards.length === 0 &&
        !error &&
        !notConfigured && (
          <p className="text-sm text-gray-500">No results.</p>
        )}

      {selectedCard && (
        <RemovalModal
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
        />
      )}
    </div>
  );
}
