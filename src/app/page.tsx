import Image from "next/image";
import { CAMPUS_PICKUP_POINTS } from "@/lib/constants";
import Link from "next/link";
import {
  Camera,
  Calculator,
  Shirt,
  Plus,
  MessageCircle,
  BadgePercent,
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
  "Study & Exam Gear": {
    icon: Calculator,
    subtitle: "Financial calculators and study tools",
  },
  "Hostel Essentials": {
    icon: Shirt,
    subtitle: "Garment steamers and daily essentials",
  },
};

const highlights = [
  { icon: BadgePercent, label: "0% Renter Fee" },
  { icon: ShieldCheck, label: "Verified @uvas.edu.pk" },
  { icon: MessageCircle, label: "Private Campus Chat" },
];

export default async function HomePage() {
  const [categories, featuredItems] = await Promise.all([
    getCategoryCounts(),
    getFeaturedItems(8),
  ]);

  const activeCategories = categories.filter(category => category.count > 0);

  return (
    <div className="mx-auto max-w-7xl space-y-9 px-4 pb-14 pt-4 sm:space-y-12 sm:px-6 sm:pt-6 lg:px-8">
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm sm:rounded-3xl">
        <h1>
          <a href="/images/uvas-banner.jpeg" target="_blank" rel="noopener"
            title="Open full-size campus banner" className="block cursor-zoom-in rounded-t-2xl focus-visible:ring-2 focus-visible:ring-emerald-700 sm:rounded-t-3xl">
            <Image
              src="/images/uvas-banner.jpeg"
              width={2986}
              height={1280}
              sizes="(min-width: 1280px) 1216px, 100vw"
              quality={90}
              priority
              fetchPriority="high"
              alt="BorrowBox @ UVAS — Student-to-Student Campus Gear Rental. Borrow cameras, tripods, audio gear, and essentials directly from fellow students right on campus. Safe, verified, 0% renter fees."
              className="block h-auto w-full rounded-t-2xl sm:rounded-t-3xl"
            />
          </a>
        </h1>
        <div className="flex flex-col items-center justify-between gap-4 p-3 sm:p-5 lg:flex-row lg:px-6">
          <div className="flex w-full gap-2 sm:w-auto sm:gap-3">
            <Link href="/explore"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-emerald-700 px-3 text-xs font-bold text-white transition hover:bg-emerald-800 sm:flex-none sm:px-5 sm:text-sm">
              Explore Campus Gear <ArrowRight size={16} aria-hidden />
            </Link>
            <Link href="/list-item"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-700 px-3 text-xs font-bold text-emerald-800 transition hover:bg-emerald-50 sm:px-5 sm:text-sm">
              <Plus size={16} aria-hidden /> List an Item
            </Link>
          </div>
          <ul className="grid w-full grid-cols-3 gap-1 text-center text-[11px] font-semibold text-slate-700 sm:flex sm:w-auto sm:gap-6 sm:text-xs xl:text-sm">
            {highlights.map(({ icon: Icon, label }) => (
              <li key={label} className="flex flex-col items-center gap-1 text-balance sm:flex-row sm:gap-2">
                <Icon size={18} className="shrink-0 text-emerald-700" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Browse by category
          </h2>
          <div className="w-full md:max-w-sm">
            <SearchBar />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {activeCategories.map(({ category, count }) => {
            const meta = categoryMeta[category] ?? {
              icon: Sparkles,
              subtitle: "Campus equipment",
            };
            const Icon = meta.icon;
            return (
              <Link
                key={category}
                href={`/explore?category=${encodeURIComponent(category)}`}
                className="group flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition motion-safe:hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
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
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                  {count} {count === 1 ? "item" : "items"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* New listings */}
      <section>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Newly Listed on Campus
            </h2>
          </div>
          <Link
            href="/explore"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-900"
          >
            Explore all <ArrowRight className="h-4 w-4" />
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
      <section>
        <div className="rounded-3xl border border-emerald-200 bg-emerald-950 px-6 py-12 text-white sm:px-10">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              How it works
            </h2>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01",
                title: "Verify your email",
                desc: "Enter the code sent to your @uvas.edu.pk inbox.",
                icon: ShieldCheck,
              },
              {
                step: "02",
                title: "Book & Choose Payment",
                desc: "Pick dates, a pickup point and a payment method, then request approval.",
                icon: CalendarCheck,
              },
              {
                step: "03",
                title: "Meet the owner",
                desc: "Check the gear together before sharing your 4-digit Meetup PIN.",
                icon: MapPin,
              },
              {
                step: "04",
                title: "Return the gear",
                desc: "Return everything on time and undamaged for a full deposit refund.",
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
            <strong>Pickup points</strong> · {CAMPUS_PICKUP_POINTS.join("  ·  ")}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-emerald-800/80 pt-6">
            <div className="flex items-center gap-2 text-xs text-emerald-100">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Owners keep 88% of each rental.
            </div>
            <Link
              href="/list-item"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-emerald-950 transition hover:bg-emerald-50"
            >
              List an Item <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
