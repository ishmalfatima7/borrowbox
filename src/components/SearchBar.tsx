"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function SearchBar({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const router = useRouter();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      router.push(`/explore?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/explore");
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full max-w-2xl items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg shadow-emerald-950/5 focus-within:border-emerald-500"
    >
      <div className="flex min-w-0 flex-1 items-center gap-2 px-2">
        <Search className="h-5 w-5 shrink-0 text-emerald-600" />
        <label htmlFor="hero-search" className="sr-only">
          Search campus equipment
        </label>
        <input
          id="hero-search"
          name="q"
          type="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search campus gear"
          className="min-h-[44px] w-full min-w-0 bg-transparent py-2 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
        />
      </div>
      <button
        type="submit"
        className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-700 px-4 sm:px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
      >
        Search
      </button>
    </form>
  );
}
