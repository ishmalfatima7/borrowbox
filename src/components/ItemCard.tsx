import Link from "next/link";
import { MapPin, Star, Shield } from "lucide-react";
import { formatPkr } from "@/lib/pricing";
import { VerifiedBadge } from "./VerifiedBadge";

export interface ItemCardData {
  id: string;
  title: string;
  category: string;
  dailyPricePkr: number;
  depositPkr: number;
  condition: string;
  campusPickupPoint: string;
  imageUrls: string[];
  isAvailable: boolean;
  ownerName: string;
  ownerDepartment: string;
  ownerRating: number | null;
  ownerReviewCount: number;
}

const conditionColors: Record<string, string> = {
  "Like New": "bg-emerald-50 text-emerald-700 border-emerald-200",
  Good: "bg-sky-50 text-sky-700 border-sky-200",
  Fair: "bg-amber-50 text-amber-700 border-amber-200",
};

export function ItemCard({ item }: { item: ItemCardData }) {
  const coverImage =
    item.imageUrls?.[0] ||
    "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80";

  return (
    <Link
      href={`/items/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <img
          src={coverImage}
          alt={item.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm ${
              conditionColors[item.condition] ??
              "bg-slate-50 text-slate-700 border-slate-200"
            }`}
          >
            {item.condition}
          </span>
          {!item.isAvailable && (
            <span className="rounded-full bg-slate-900/85 px-2.5 py-0.5 text-xs font-semibold text-white">
              Unavailable
            </span>
          )}
        </div>
        <div className="absolute bottom-3 right-3 rounded-xl bg-slate-950/85 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm">
          {formatPkr(item.dailyPricePkr)} <span className="font-normal text-slate-300">/ day</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {item.category}
            </span>
            {item.ownerRating !== null ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {item.ownerRating.toFixed(1)}
                <span className="font-normal text-slate-400">
                  ({item.ownerReviewCount})
                </span>
              </span>
            ) : (
              <span className="shrink-0 text-xs text-slate-400">New lender</span>
            )}
          </div>

          <h3 className="line-clamp-2 text-base font-bold text-slate-900 group-hover:text-emerald-800">
            {item.title}
          </h3>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span className="truncate">{item.campusPickupPoint}</span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0 text-slate-500">
              <Shield className="h-3.5 w-3.5 text-slate-400" />
              Deposit {formatPkr(item.depositPkr)}
            </span>
          </div>
        </div>

        <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-medium text-slate-700">
              {item.ownerName}
            </span>
          </div>
          <div className="mt-1.5">
            <VerifiedBadge department={item.ownerDepartment} compact />
          </div>
        </div>
      </div>
    </Link>
  );
}
