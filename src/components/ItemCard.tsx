import { Avatar } from "./Avatar";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, MapPin, Star } from "lucide-react";
import { formatPkr } from "@/lib/pricing";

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
  ownerImage: string | null;
  ownerDepartment: string;
  ownerVerified: boolean;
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
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:border-emerald-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 motion-safe:hover:-translate-y-0.5"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <Image
          width={640}
          height={480}
          sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw"
          src={coverImage}
          alt={item.title}
          className="h-full w-full object-cover transition-transform duration-300 ease-out motion-safe:group-hover:scale-[1.02]"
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
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="line-clamp-2 text-balance min-h-12 break-words text-base font-bold leading-6 text-slate-900 group-hover:text-emerald-800">
          {item.title.replace(/(\d)-(?=\d+mm\b)/gi, "$1‑")}
        </h3>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <p className="text-lg font-extrabold tracking-tight text-emerald-800">
            {formatPkr(item.dailyPricePkr)} <span className="text-sm font-medium text-slate-600">/ day</span>
          </p>
          <p className="text-xs font-medium text-slate-600">Refundable Deposit: {formatPkr(item.depositPkr)}</p>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-600">
          <MapPin size={15} className="shrink-0 text-emerald-700" /> {item.campusPickupPoint}
        </p>
        <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-sm font-semibold text-slate-800">
          <Avatar name={item.ownerName} image={item.ownerImage} size={26} />
          <span className="truncate" title={item.ownerDepartment}>{item.ownerName}</span>
          {item.ownerVerified && <span title="Verified UVAS Student"><BadgeCheck aria-label="Verified UVAS Student" className="h-4 w-4 shrink-0 fill-emerald-700 text-white" /></span>}
          <span className="mx-0.5 text-slate-400">·</span>
          {item.ownerReviewCount > 0 && item.ownerRating !== null ? (
            <span className="inline-flex shrink-0 items-center gap-1">
              <Star size={15} className="fill-amber-400 text-amber-500" />
              {item.ownerRating.toFixed(1)} <span className="font-normal text-slate-500">({item.ownerReviewCount})</span>
            </span>
          ) : <span className="text-slate-500">New</span>}
        </div>
      </div>
    </Link>
  );
}
