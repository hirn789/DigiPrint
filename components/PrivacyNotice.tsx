"use client";

import { useState } from "react";

export default function PrivacyNotice() {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-16">
      <button
        onClick={() => setOpen(!open)}
        className="text-xs text-gray-600 hover:text-gray-400"
      >
        Privacy
      </button>
      {open && (
        <p className="mt-2 text-xs text-gray-600 max-w-xl">
          Nothing is stored. Queries go to DeepSeek for analysis. Use for your
          own name only.
        </p>
      )}
    </div>
  );
}
