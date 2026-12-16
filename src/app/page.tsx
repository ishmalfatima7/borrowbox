import Link from "next/link";
import {
  Camera,
  Presentation,
  Tent,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  CalendarCheck,
  MapPin,
  RotateCcw,
} from "lucide-react";
import { SearchBar } from "@/components/SearchBar";
import { ItemCard } from "@/components/ItemCard";
import { getCategoryCounts, getFeaturedItems } from "@/lib/queries";

export const dynamic = "force-dynamic";

const categoryMeta: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; subtitle: string }
> = {
  "Photography & Video": {
    icon: Camera,
    subtitle: "DSLRs, tripods, ring lights",
  },
  "Presentation & Academic": {
    icon: Presentation,
    subtitle: "Projectors, calculators, boards",
  },
  Outdoor: {
    icon: Tent,
    subtitle: "Tents, sleeping bags, stoves",
  },
  Events: {
    icon: Sparkles,
    subtitle: "Speakers, mics, décor packs",
  },
};

export default async function HomePage() {
  const [categories, featuredItems] = await Promise.all([
    getCategoryCounts(),
    getFeaturedItems(8),
  ]);

  return (
    <div className="space-y-16 pb-16">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-1.5 text-xs font-semibold text-emerald-800 shadow-sm">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              UVAS Campus-Verified • @uvas.edu.pk Students Only
            </div>

            <h1 className="text-balance text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Access Without Ownership
            </h1>
            <p className="mt-4 text-lg font-medium text-emerald-800 sm:text-xl">
              Why buy it when you can borrow it?
            </p>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Rent cameras, projectors, camping gear, and event speakers from
              fellow UVAS students with safe on-campus handoffs and 100%
              refundable security deposits.
            </p>

            <div className="mt-8 flex justify-center">
              <SearchBar />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
              <span>5 UVAS Pickup Points</span>
              <span>•</span>
              <span>Transparent 12% Platform Fee</span>
              <span>•</span>
              <span>Cash, Easypaisa, JazzCash &amp; Raast</span>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Browse by Campus Category
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Find gear shared across UVAS departments for projects, trips, and
              society events.
            </p>
          </div>
          <Link
            href="/explore"
            className="hidden items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-900 sm:inline-flex"
          >
            View all gear <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map(({ category, count }) => {
            const meta = categoryMeta[category] ?? {
              icon: Sparkles,
              subtitle: "Campus equipment",
            };
            const Icon = meta.icon;
            return (
              <Link
                key={category}
                href={`/explore?category=${encodeURIComponent(category)}`}
                className="group flex items-start justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
              >
                <div className="space-y-2">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-700 group-hover:text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-emerald-800">
                      {category}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {meta.subtitle}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                  {count}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Campus Listings */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Featured Campus Listings
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Latest verified student equipment ready for pickup on campus.
            </p>
          </div>
          <Link
            href="/explore"
            className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
          >
            Explore catalog <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {featuredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No equipment listed yet.
            </p>
            <Link
              href="/list-item"
              className="mt-3 inline-flex rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              List the First Item
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* How BorrowBox Works */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-emerald-200 bg-emerald-950 px-6 py-12 text-white sm:px-10">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              How BorrowBox @ UVAS Works
            </h2>
            <p className="mt-2 text-sm text-emerald-100/80">
              Safe, student-to-student sharing built around UVAS campus life.
            </p>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Verify UVAS ID",
                desc: "Sign up exclusively with your @uvas.edu.pk university email and roll number.",
                icon: ShieldCheck,
              },
              {
                step: "02",
                title: "Book & Pick Payment",
                desc: "Pick open dates and pay via Cash on Handover, Easypaisa, JazzCash, or Raast.",
                icon: CalendarCheck,
              },
              {
                step: "03",
                title: "Campus Handoff",
                desc: "Meet at Central Library, Business School Block, Cafeteria, Auditorium, or Main Gate.",
                icon: MapPin,
              },
              {
                step: "04",
                title: "Return & Release Deposit",
                desc: "Owner confirms before & after condition to release your 100% refundable deposit.",
                icon: RotateCcw,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-emerald-800 bg-emerald-900/50 p-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-emerald-100">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="text-xs font-bold text-emerald-400">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/80">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-emerald-800/80 pt-6">
            <div className="flex items-center gap-2 text-xs text-emerald-100">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Earn extra income from idle gear — owners keep 88% of every rental.
            </div>
            <Link
              href="/list-item"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-emerald-950 transition hover:bg-emerald-50"
            >
              Start Lending Your Gear <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
