import Link from "next/link";
import { PackageSearch } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <PackageSearch className="h-7 w-7" />
      </div>
      <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
        Page or Listing Not Found
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        The BorrowBox listing or page you requested could not be found.
      </p>
      <div className="mt-6 flex gap-3">
        <Link
          href="/explore"
          className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
        >
          Explore Gear
        </Link>
        <Link
          href="/"
          className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
