import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { ExploreFilters } from "@/components/ExploreFilters";
import { ItemCard } from "@/components/ItemCard";
import { catalogFilters } from "@/lib/catalog";
import { getKarachiToday } from "@/lib/date";
import { searchItems } from "@/lib/queries";

export const metadata = { title: "Explore Campus Gear | BorrowBox @ UVAS" };
export const dynamic = "force-dynamic";

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const filters = catalogFilters(await searchParams);
  const results = await searchItems(filters);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Explore Campus Gear
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Browse verified equipment available for on-campus pickup at UVAS.
        </p>
      </div>

      <ExploreFilters
        key={JSON.stringify(filters)}
        filters={filters}
        today={getKarachiToday()}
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
          <div className="mt-5 flex flex-wrap justify-center gap-3 text-sm font-semibold">
            <Link href="/explore" className="rounded-xl bg-emerald-700 px-5 py-3 text-white hover:bg-emerald-800">Clear filters</Link>
            <Link href="/list-item" className="rounded-xl border border-emerald-700 px-5 py-3 text-emerald-800 hover:bg-emerald-50">List an item</Link>
          </div>
        </div>
      ) : (
        <div className={`grid gap-6 sm:grid-cols-2 ${results.length <= 2 ? "mx-auto max-w-4xl lg:grid-cols-2" : "lg:grid-cols-3"}`}>
          {results.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
