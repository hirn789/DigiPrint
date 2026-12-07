import type { SourceCard as SourceCardType } from "@/lib/types";

function displayUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.length > 1 ? u.pathname : "";
    const full = u.hostname.replace(/^www\./, "") + path;
    return full.length > 48 ? full.slice(0, 48) + "…" : full;
  } catch {
    return url;
  }
}

interface Props {
  card: SourceCardType;
  onRemove: (card: SourceCardType) => void;
}

export default function SourceCard({ card, onRemove }: Props) {
  return (
    <div className="border border-gray-800 p-3 flex flex-col">
      <a
        href={card.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm text-gray-100 hover:underline"
      >
        {card.sourceName}
      </a>
      <p className="text-xs font-mono text-gray-600 mt-0.5 break-all">
        {displayUrl(card.sourceUrl)}
      </p>

      <p className="text-sm text-gray-400 mt-2 leading-relaxed flex-1">
        {card.findings}
      </p>

      {(card.foundVia || card.matchCaveat) && (
        <p className="text-xs text-gray-600 mt-1.5">
          {[
            card.foundVia ? `via ${card.foundVia}` : null,
            card.matchCaveat || null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}

      <button
        onClick={() => onRemove(card)}
        className="mt-3 self-start text-xs text-gray-500 hover:text-gray-300"
      >
        Remove
      </button>
    </div>
  );
}
