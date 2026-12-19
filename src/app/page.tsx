import Image from "next/image";
import { CAMPUS_PICKUP_POINTS } from "@/lib/constants";
import { formatPkr } from "@/lib/pricing";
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
import { getCategoryCounts, getFeaturedItems, searchItems } from "@/lib/queries";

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

  const heroListing = featuredItems.find(item => item.id === "canon-eos-200d-kit")
    ?? featuredItems.find(item => item.category === "Photography & Video")
    ?? (categories.some(c => c.category === "Photography & Video" && c.count)
      ? (await searchItems({ category: "Photography & Video" }, 1))[0] : undefined);

  return (
    <div className="space-y-12 pb-14 sm:space-y-16">
      <section className="border-b border-emerald-100 bg-gradient-to-br from-white via-white to-emerald-50">
        <div className="mx-auto grid max-w-7xl items-center gap-7 px-4 py-7 sm:px-6 sm:py-12 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-16">
          <div className="min-w-0 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
              <ShieldCheck className="h-4 w-4" /> Access Without Ownership
            </span>
            <h1 className="mt-4 max-w-2xl text-balance text-[2.2rem] font-extrabold leading-[1.1] tracking-tight text-slate-950 sm:text-5xl xl:text-[3.5rem]">
              Borrow gear from <span className="text-emerald-700">fellow UVAS students.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-lg">
              Rent directly from classmates on the UVAS Lahore campus. Deposits are refundable and every campus handoff is verified with a PIN.
            </p>
            <div className="mt-6 max-w-xl">
              <SearchBar />
              <div className="mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2">
                {["Camera", "Projector", "DSLR", "HDMI"].map(term => (
                  <Link key={term} href={`/explore?q=${term}`}
                    className="inline-flex min-h-[44px] items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-emerald-500 hover:text-emerald-800 sm:px-4 sm:text-sm">
                    {term}
                  </Link>
                ))}
              </div>
            </div>
            <p className="mt-4 text-xs font-medium leading-relaxed text-slate-600 sm:text-sm">
              <span className="font-semibold text-emerald-800">✓ UVAS students only</span> · 5 campus pickup points · Deposit refunded on return
            </p>
          </div>

          <div className="relative aspect-[16/10] overflow-hidden rounded-3xl border border-emerald-950/10 bg-emerald-50 shadow-xl shadow-emerald-950/10 lg:col-span-5 lg:aspect-[5/4]">
            <Image src="/images/hero-campus.webp" priority fill sizes="(min-width:1024px) 45vw, 100vw"
              alt="Two students inspecting a DSLR camera together on the UVAS campus"
              className="object-cover object-[70%_center]" />
            {heroListing && (
              <Link href={`/items/${heroListing.id}`} aria-label={`View ${heroListing.title}`}
                className="group absolute bottom-3 left-3 w-[46%] max-w-[13rem] rounded-2xl border border-white/80 bg-white/95 p-3 shadow-lg shadow-slate-900/15 backdrop-blur-sm transition hover:bg-white sm:bottom-5 sm:left-5 sm:p-4">
                <div className="flex items-center justify-between gap-1">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900 sm:text-xs">{heroListing.condition}</span>
                  <ArrowRight className="h-4 w-4 text-emerald-700 transition group-hover:translate-x-0.5" />
                </div>
                <p className="mt-2 line-clamp-2 text-xs font-bold text-slate-900 sm:text-sm">{heroListing.title}</p>
                <p className="mt-1 text-xs font-extrabold text-emerald-800 sm:text-base">{formatPkr(heroListing.dailyPricePkr)}/day</p>
                <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-600 sm:text-xs">
                  <MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{heroListing.campusPickupPoint}</span>
                </p>
              </Link>
            )}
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
                href={count === 0 ? "/list-item" : `/explore?category=${encodeURIComponent(category)}`}
                className="group flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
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
                <span className={`shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs ${count ? "font-bold text-slate-700" : "font-medium text-slate-500"}`}>
                  {count === 0 ? "0 items · List first →" : `${count} ${count === 1 ? "item" : "items"}`}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Newly Listed on Campus */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Newly Listed on Campus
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
          <div className={`grid gap-6 sm:grid-cols-2 ${featuredItems.length > 3 ? "lg:grid-cols-4" : featuredItems.length === 3 ? "lg:grid-cols-3" : "mx-auto max-w-4xl"}`}>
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
            <p className="mt-2 text-sm text-emerald-50/90">
              Meet at one of five pickup points on the UVAS Lahore campus.
            </p>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Verify UVAS ID",
                desc: "Sign up with your roll number and enter the code sent to your @uvas.edu.pk inbox.",
                icon: ShieldCheck,
              },
              {
                step: "02",
                title: "Book & Choose Payment",
                desc: "Choose available dates, a campus pickup point and a demo payment method. Wait for owner approval.",
                icon: CalendarCheck,
              },
              {
                step: "03",
                title: "Campus Handoff",
                desc: "Inspect the gear together at pickup. Share your 4-digit Meetup PIN with the owner to start the rental.",
                icon: MapPin,
              },
              {
                step: "04",
                title: "Return & Release Deposit",
                desc: "Bring back the gear and all accessories. The owner confirms a safe return to release your deposit.",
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
                  <p className="mt-1.5 text-sm text-emerald-50/90 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <p className="mt-6 text-sm leading-relaxed text-emerald-100">
            {CAMPUS_PICKUP_POINTS.join("  ·  ")}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-emerald-800/80 pt-6">
            <div className="flex items-center gap-2 text-xs text-emerald-100">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Earn from idle gear — owners keep 88%.
            </div>
            <Link
              href="/list-item"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-emerald-950 transition hover:bg-emerald-50"
            >
              Start Lending Your Gear <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
