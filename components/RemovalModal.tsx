"use client";

import type { SourceCard } from "@/lib/types";

interface Props {
  card: SourceCard;
  onClose: () => void;
}

export default function RemovalModal({ card, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />

      <div className="relative w-full max-w-md bg-gray-950 border border-gray-800 p-5 max-h-[80vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-4">
          <h3 className="text-sm text-gray-100">{card.sourceName}</h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-300 text-lg leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <ol className="list-decimal list-inside text-sm text-gray-400 space-y-1.5">
          {card.removalSteps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>

        {card.removalLinks.length > 0 && (
          <div className="mt-4 space-y-1">
            {card.removalLinks.map((link, i) => (
              <a
                key={i}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-sm text-gray-300 hover:underline"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
