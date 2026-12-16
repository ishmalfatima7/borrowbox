import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { ExploreFilters } from "@/components/ExploreFilters";
import { ItemCard } from "@/components/ItemCard";
import { searchItems } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    pickupPoint?: string;
    condition?: string;
    sort?: string;
  }>;
}) {
  const params = await searchParams;
  const q = params.q ?? "";
  const category = params.category ?? "All";
  const pickupPoint = params.pickupPoint ?? "All";
  const condition = params.condition ?? "All";
  const sort = params.sort ?? "newest";

  const results = await searchItems({
    q,
    category,
    pickupPoint,
    condition,
    sort,
  });

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Explore Campus Gear
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse verified equipment available for on-campus pickup at UVAS.
        </p>
      </div>

      <ExploreFilters
        q={q}
        category={category}
        pickupPoint={pickupPoint}
        condition={condition}
        sort={sort}
        resultCount={results.length}
      />

      {results.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <PackageSearch className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900">
            No matching campus items found
          </h2>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Try clearing your search query, switching categories, or checking
            another UVAS pickup point.
          </p>
          <Link
            href="/explore"
            className="mt-5 rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Reset Filters
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
