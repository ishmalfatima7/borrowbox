"use client";

import { useState } from "react";

export function ItemGallery({
  title,
  imageUrls,
}: {
  title: string;
  imageUrls: string[];
}) {
  const safeImages =
    imageUrls.length > 0
      ? imageUrls
      : [
          "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=80",
        ];
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <div className="space-y-3">
      <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <img
          src={safeImages[activeIndex] ?? safeImages[0]}
          alt={`${title} photo ${activeIndex + 1}`}
          className="h-full w-full object-cover"
        />
      </div>
      {safeImages.length > 1 && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {safeImages.map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`aspect-[4/3] overflow-hidden rounded-xl border-2 transition ${
                idx === activeIndex
                  ? "border-emerald-600 ring-2 ring-emerald-600/20"
                  : "border-slate-200 opacity-75 hover:opacity-100"
              }`}
            >
              <img
                src={url}
                alt={`${title} thumbnail ${idx + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
