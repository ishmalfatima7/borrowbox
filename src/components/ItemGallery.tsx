"use client";

import Image from "next/image";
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
        <Image
          priority
          sizes="(min-width: 1280px) 760px, (min-width: 1024px) 60vw, 100vw"
          width={960}
          height={720}
          src={safeImages[activeIndex] ?? safeImages[0]}
          alt={`${title} photo ${activeIndex + 1}`}
          className="h-full w-full object-cover"
        />
      </div>
      {safeImages.length > 1 && (
        <div className="flex snap-x gap-2 overflow-x-auto pb-2 sm:grid sm:grid-cols-6 sm:overflow-visible">
          {safeImages.map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              aria-pressed={idx === activeIndex}
              onClick={() => setActiveIndex(idx)}
              className={`aspect-[4/3] w-24 shrink-0 snap-start overflow-hidden rounded-xl border-2 sm:w-full transition ${
                idx === activeIndex
                  ? "border-emerald-600 ring-2 ring-emerald-600/20"
                  : "border-slate-200 opacity-75 hover:opacity-100"
              }`}
            >
              <Image
                width={160}
                height={120}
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
