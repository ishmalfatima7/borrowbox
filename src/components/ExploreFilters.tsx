"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, RotateCcw } from "lucide-react";
import {
  CAMPUS_PICKUP_POINTS,
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
} from "@/lib/constants";

interface ExploreFiltersProps {
  q: string;
  category: string;
  pickupPoint: string;
  condition: string;
  sort: string;
  resultCount: number;
}

export function ExploreFilters({
  q,
  category,
  pickupPoint,
  condition,
  sort,
  resultCount,
}: ExploreFiltersProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(q);

  function updateParams(overrides: Partial<ExploreFiltersProps>) {
    const next = {
      q: overrides.q ?? searchInput,
      category: overrides.category ?? category,
      pickupPoint: overrides.pickupPoint ?? pickupPoint,
      condition: overrides.condition ?? condition,
      sort: overrides.sort ?? sort,
    };

    const params = new URLSearchParams();
    if (next.q.trim()) params.set("q", next.q.trim());
    if (next.category && next.category !== "All")
      params.set("category", next.category);
    if (next.pickupPoint && next.pickupPoint !== "All")
      params.set("pickupPoint", next.pickupPoint);
    if (next.condition && next.condition !== "All")
      params.set("condition", next.condition);
    if (next.sort && next.sort !== "newest") params.set("sort", next.sort);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/explore?${qs}` : "/explore");
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateParams({ q: searchInput });
  }

  function handleReset() {
    setSearchInput("");
    startTransition(() => {
      router.push("/explore");
    });
  }

  const hasActiveFilters =
    Boolean(q) ||
    category !== "All" ||
    pickupPoint !== "All" ||
    condition !== "All" ||
    sort !== "newest";

  return (
    <div className="space-y-4">
      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {["All", ...ITEM_CATEGORIES].map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => updateParams({ category: cat })}
              className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition sm:text-sm ${
                active
                  ? "border-emerald-700 bg-emerald-700 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:border-emerald-300 hover:text-emerald-800"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Search + Select Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-12">
          <form
            onSubmit={handleSearchSubmit}
            className="flex gap-2 md:col-span-5"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <label htmlFor="explore-search" className="sr-only">
                Search title or description
              </label>
              <input
                id="explore-search"
                name="q"
                type="search"
                autoComplete="off"
                value={searchInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchInput(val);
                  if (val === "" && q !== "") {
                    updateParams({ q: "" });
                  }
                }}
                placeholder="Search title or description..."
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Search
            </button>
          </form>

          <div className="md:col-span-3">
            <label htmlFor="explore-pickup" className="sr-only">
              UVAS Pickup Point
            </label>
            <select
              id="explore-pickup"
              name="pickupPoint"
              autoComplete="off"
              value={pickupPoint}
              onChange={(e) => updateParams({ pickupPoint: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
            >
              <option value="All">All UVAS Pickup Points</option>
              {CAMPUS_PICKUP_POINTS.map((point) => (
                <option key={point} value={point}>
                  {point}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="explore-condition" className="sr-only">
              Condition
            </label>
            <select
              id="explore-condition"
              name="condition"
              autoComplete="off"
              value={condition}
              onChange={(e) => updateParams({ condition: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
            >
              <option value="All">All Conditions</option>
              {ITEM_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {cond}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="explore-sort" className="sr-only">
              Sort order
            </label>
            <select
              id="explore-sort"
              name="sort"
              autoComplete="off"
              value={sort}
              onChange={(e) => updateParams({ sort: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-600 focus:outline-none"
            >
              <option value="newest">Sort: Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-600" />
            {isPending ? (
              "Updating catalog..."
            ) : (
              <>
                Showing <strong>{resultCount}</strong> campus{" "}
                {resultCount === 1 ? "item" : "items"}
              </>
            )}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-900"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
