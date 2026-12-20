"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { CatalogFilters } from "@/lib/catalog";
import { CAMPUS_PICKUP_POINTS, ITEM_CATEGORIES, ITEM_CONDITIONS } from "@/lib/constants";
import { formatPkr } from "@/lib/pricing";

const field = "mt-1.5 block min-h-[44px] w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:outline-emerald-700";
const apply = "inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60";

function catalogUrl(values: CatalogFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value.trim()) params.set(key, value.trim());
  }
  return params.size ? "/explore?" + params.toString() : "/explore";
}

function chipLabel(key: keyof CatalogFilters, value: string) {
  switch (key) {
    case "q": return "“" + value + "”";
    case "availableFrom": return "From " + value;
    case "availableTo": return "To " + value;
    case "maxDailyPrice": return "Up to " + formatPkr(Number(value)) + "/day";
    case "sort": return value === "price_asc" ? "Lowest price first" : "Highest price first";
    default: return value;
  }
}

export function ExploreFilters({ filters, today, resultCount, children }: {
  children: React.ReactNode;
  filters: CatalogFilters;
  today: string;
  resultCount: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);
  const active = (Object.keys(filters) as (keyof CatalogFilters)[]).filter(key => filters[key]);

  function search(values: CatalogFilters) {
    setOpen(false);
    startTransition(() => router.push(catalogUrl(values), { scroll: false }));
  }

  return (
    <>
    <div className="space-y-3">
      <form aria-label="Filter catalog" onSubmit={event => {
        event.preventDefault();
        search(draft);
      }} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative min-w-0 flex-1">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-emerald-700" />
            <input name="q" type="search" value={draft.q} aria-label="Search title or description"
              onChange={e => setDraft({ ...draft, q: e.target.value })}
              placeholder="Search gear" className="min-h-[44px] w-full rounded-xl border border-slate-300 pl-10 pr-2 text-sm focus:outline-emerald-700" />
          </div>
          <button type="submit" disabled={pending} className={apply}>Search</button>
          <button type="button" aria-controls="catalog-filters" aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold text-slate-700 md:hidden">
            <SlidersHorizontal size={15} /> Filters
          </button>
          <select name="sort" aria-label="Sort listings" value={draft.sort}
            onChange={e => {
              const next = { ...draft, sort: e.target.value as CatalogFilters["sort"] };
              setDraft(next);
              search(next);
            }} className="hidden min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm md:block">
            <option value="">Newest first</option>
            <option value="price_asc">Lowest price first</option>
            <option value="price_desc">Highest price first</option>
          </select>
        </div>
        <div id="catalog-filters"
          className={`${open ? "grid" : "hidden"} mt-4 grid-cols-2 gap-3 text-xs font-semibold text-slate-700 md:grid md:grid-cols-3 xl:grid-cols-6`}>
          <label className="col-span-2 min-w-0 md:col-span-1">Category
            <select name="category" className={field} value={draft.category}
              onChange={e => setDraft({ ...draft, category: e.target.value as CatalogFilters["category"] })}>
              <option value="">All categories</option>
              {ITEM_CATEGORIES.map(option => <option key={option}>{option}</option>)}
            </select>
          </label>
          <label className="col-span-2 min-w-0 md:col-span-1">Pickup point
            <select name="pickupPoint" className={field} value={draft.pickupPoint}
              onChange={e => setDraft({ ...draft, pickupPoint: e.target.value as CatalogFilters["pickupPoint"] })}>
              <option value="">All pickup points</option>
              {CAMPUS_PICKUP_POINTS.map(point => <option key={point}>{point}</option>)}
            </select>
          </label>
          <label className="min-w-0">Condition
            <select name="condition" className={field} value={draft.condition}
              onChange={e => setDraft({ ...draft, condition: e.target.value as CatalogFilters["condition"] })}>
              <option value="">Any condition</option>
              {ITEM_CONDITIONS.map(condition => <option key={condition}>{condition}</option>)}
            </select>
          </label>
          <label className="min-w-0 md:hidden">Sort
            <select className={field} value={draft.sort}
              onChange={e => setDraft({ ...draft, sort: e.target.value as CatalogFilters["sort"] })}>
              <option value="">Newest first</option>
              <option value="price_asc">Lowest price first</option>
              <option value="price_desc">Highest price first</option>
            </select>
          </label>
          <label className="min-w-0">Available From
            <input name="availableFrom" type="date" min={today} value={draft.availableFrom}
              className={field} onChange={e => {
                const from = e.target.value;
                setDraft({ ...draft, availableFrom: from, availableTo: draft.availableTo < from ? "" : draft.availableTo });
              }} />
          </label>
          <label className="min-w-0">Available To
            <input name="availableTo" type="date" min={draft.availableFrom || today} value={draft.availableTo}
              className={field} onChange={e => setDraft({ ...draft, availableTo: e.target.value })} />
          </label>
          <label className="col-span-2 min-w-0 md:col-span-1">Max Daily Price (PKR)
            <input name="maxDailyPrice" type="number" min="100" step="100" max={999999999}
              inputMode="numeric" placeholder="Any price" className={field} value={draft.maxDailyPrice}
              onChange={e => setDraft({ ...draft, maxDailyPrice: e.target.value })} />
          </label>
          <button className={apply + " col-span-2 md:hidden"} disabled={pending} type="submit">Apply filters</button>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <p aria-live="polite" className="mr-2 text-sm font-bold text-slate-800">
          {`${resultCount} ${resultCount === 1 ? "item" : "items"}`}
        </p>
        {active.map(key => {
          const label = chipLabel(key, filters[key]);
          return (
            <Link key={key} scroll={false} href={catalogUrl({ ...filters, [key]: "" })}
              aria-label={"Remove " + label}
              className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100">
              <span className="truncate">{label}</span><X size={14} className="shrink-0" />
            </Link>
          );
        })}
        {active.length > 0 && (
          <Link href="/explore" scroll={false} className="inline-flex min-h-[44px] items-center px-2 text-sm font-semibold text-emerald-800 underline underline-offset-4">
            Clear all
          </Link>
        )}
      </div>
    </div>
    <div aria-busy={pending} className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
      {children}
    </div>
    </>
  );
}
