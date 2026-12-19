"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ImagePlus,
  Loader2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Calculator,
} from "lucide-react";
import {
  CAMPUS_PICKUP_POINTS,
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
} from "@/lib/constants";
import { calculateBookingPricing, formatPkr } from "@/lib/pricing";
import { itemFormSchema } from "@/lib/validations";

interface InitialItemValues {
  id: string;
  title: string;
  description: string;
  category: string;
  condition: string;
  dailyPricePkr: number;
  depositPkr: number;
  campusPickupPoint: string;
  imageUrls: string[];
  isAvailable: boolean;
}

interface ItemFormProps {
  mode: "create" | "edit";
  initialItem?: InitialItemValues;
}

export function ItemForm({ mode, initialItem }: ItemFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState(initialItem?.title ?? "");
  const [category, setCategory] = useState<string>(
    initialItem?.category ?? ITEM_CATEGORIES[0]
  );
  const [condition, setCondition] = useState<string>(
    initialItem?.condition ?? ITEM_CONDITIONS[0]
  );
  const [dailyPricePkr, setDailyPricePkr] = useState(
    initialItem ? String(initialItem.dailyPricePkr) : "500"
  );
  const [depositPkr, setDepositPkr] = useState(
    initialItem ? String(initialItem.depositPkr) : "2000"
  );
  const [campusPickupPoint, setCampusPickupPoint] = useState<string>(
    initialItem?.campusPickupPoint ?? CAMPUS_PICKUP_POINTS[0]
  );
  const [description, setDescription] = useState(
    initialItem?.description ?? ""
  );
  const [imageUrls, setImageUrls] = useState<string[]>(
    initialItem?.imageUrls ?? []
  );
  const [isAvailable, setIsAvailable] = useState(
    initialItem?.isAvailable ?? true
  );

  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const numericDaily = Math.max(0, Number(dailyPricePkr) || 0);
  const numericDeposit = Math.max(0, Number(depositPkr) || 0);
  const dailyPreview = calculateBookingPricing(numericDaily, numericDeposit, 1);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setUploadError(null);
    const remainingSlots = 6 - imageUrls.length;
    if (remainingSlots <= 0) {
      setUploadError("Maximum 6 photos allowed per listing.");
      e.target.value = "";
      return;
    }

    const toUpload = files.slice(0, remainingSlots);
    const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);

    for (const file of toUpload) {
      if (!allowed.has(file.type)) {
        setUploadError(
          `"${file.name}" is not a JPEG, PNG, or WebP image.`
        );
        continue;
      }
      if (file.size > 4 * 1024 * 1024) {
        setUploadError(`"${file.name}" exceeds the 4MB per-image limit.`);
        continue;
      }

      setUploadingCount((c) => c + 1);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/upload", {
          method: "POST",
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) {
          setUploadError(data.error ?? "Upload failed.");
        } else if (data.url) {
          setImageUrls((prev) => [...prev, data.url]);
        }
      } catch {
        setUploadError("Network error while uploading image.");
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }

    e.target.value = "";
  }

  function removeImage(index: number) {
    setImageUrls((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const payload = {
      title,
      description,
      category,
      condition,
      dailyPricePkr: Number(dailyPricePkr),
      depositPkr: Number(depositPkr),
      campusPickupPoint,
      imageUrls,
      isAvailable,
    };

    const parsed = itemFormSchema.safeParse(payload);
    if (!parsed.success) {
      const flattened = parsed.error.flatten().fieldErrors;
      setFieldErrors(flattened as Record<string, string[]>);
      setFormError(
        parsed.error.errors[0]?.message ??
          "Please fix the highlighted fields."
      );
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "edit" && initialItem
          ? `/api/items/${initialItem.id}`
          : "/api/items";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Could not save listing.");
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        return;
      }

      const targetId = data.item?.id ?? initialItem?.id;
      router.push(targetId ? `/items/${targetId}` : "/dashboard");
      router.refresh();
    } catch {
      setFormError("Network error while saving your listing.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <aside className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm leading-relaxed text-emerald-950">
        <h2 className="font-bold">Owner Listing Tips</h2>
        <p className="mt-1">Upload 1–6 clear owner-taken photos, note any minor scratches honestly, and set a fair refundable deposit.</p>
      </aside>
      {formError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{formError}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Photos */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Equipment Photos
                </h2>
                <p className="text-xs text-slate-500">
                  Upload 1–6 clear photos (JPEG, PNG, or WebP, max 4MB each).
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                {imageUrls.length} / 6 uploaded
              </span>
            </div>

            {uploadError && (
              <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {uploadError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {imageUrls.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                >
                  <Image
                    width={400}
                    height={300}
                    src={url}
                    alt={`Uploaded item photo ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(idx)}
                    className="absolute right-2 top-2 rounded-lg bg-slate-900/80 p-1.5 text-white transition hover:bg-rose-600"
                    title="Remove photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  {idx === 0 && (
                    <span className="absolute bottom-2 left-2 rounded-md bg-emerald-700/90 px-2 py-0.5 text-[10px] font-semibold text-white">
                      Cover
                    </span>
                  )}
                </div>
              ))}

              {imageUrls.length < 6 && (
                <label
                  htmlFor="item-photos"
                  className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center transition hover:border-emerald-500 hover:bg-emerald-50/40"
                >
                  {uploadingCount > 0 ? (
                    <>
                      <Loader2 className="h-6 w-6 animate-spin text-emerald-700" />
                      <span className="mt-2 text-xs font-medium text-emerald-700">
                        Uploading ({uploadingCount})...
                      </span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-6 w-6 text-slate-400" />
                      <span className="mt-2 text-xs font-semibold text-slate-700">
                        Add Photos
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-500">
                        Max 4MB • JPG/PNG/WebP
                      </span>
                    </>
                  )}
                  <input
                    id="item-photos"
                    name="photos"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    autoComplete="off"
                    onChange={handleFileSelect}
                    disabled={uploadingCount > 0}
                    className="sr-only"
                  />
                </label>
              )}
            </div>
            {fieldErrors.imageUrls && (
              <p className="mt-2 text-xs font-medium text-rose-600">
                {fieldErrors.imageUrls[0]}
              </p>
            )}
          </div>

          {/* Core Details */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Item Details & Campus Handoff
            </h2>

            <div>
              <label
                htmlFor="item-title"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Listing Title
              </label>
              <input
                id="item-title"
                name="title"
                type="text"
                autoComplete="off"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Canon EOS 200D DSLR + 18‑55mm Kit Lens"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              {fieldErrors.title && (
                <p className="mt-1 text-xs text-rose-600">
                  {fieldErrors.title[0]}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="item-category"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Category
                </label>
                <select
                  id="item-category"
                  name="category"
                  autoComplete="off"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                >
                  {ITEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="item-condition"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Condition
                </label>
                <select
                  id="item-condition"
                  name="condition"
                  autoComplete="off"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                >
                  {ITEM_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="item-daily-price"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Daily Rental Rate (PKR)
                </label>
                <input
                  id="item-daily-price"
                  name="dailyPricePkr"
                  type="number"
                  min={50}
                  max={50000}
                  step={50}
                  autoComplete="off"
                  required
                  value={dailyPricePkr}
                  onChange={(e) => setDailyPricePkr(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
                {fieldErrors.dailyPricePkr && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldErrors.dailyPricePkr[0]}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="item-deposit"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Refundable Security Deposit (PKR)
                </label>
                <input
                  id="item-deposit"
                  name="depositPkr"
                  type="number"
                  min={0}
                  max={200000}
                  step={100}
                  autoComplete="off"
                  required
                  value={depositPkr}
                  onChange={(e) => setDepositPkr(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
                {fieldErrors.depositPkr && (
                  <p className="mt-1 text-xs text-rose-600">
                    {fieldErrors.depositPkr[0]}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="item-pickup-point"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Preferred UVAS Campus Pickup Point
              </label>
              <select
                id="item-pickup-point"
                name="campusPickupPoint"
                autoComplete="off"
                value={campusPickupPoint}
                onChange={(e) => setCampusPickupPoint(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {CAMPUS_PICKUP_POINTS.map((point) => (
                  <option key={point} value={point}>
                    {point}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="item-description"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Description & Included Accessories
              </label>
              <textarea
                id="item-description"
                name="description"
                rows={4}
                autoComplete="off"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what's included (batteries, bag, cables, charger), usage instructions, and ideal campus events."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-rose-600">
                  {fieldErrors.description[0]}
                </p>
              )}
            </div>

            {mode === "edit" && (
              <label
                htmlFor="item-available"
                className="flex items-center gap-2.5 pt-1 text-sm font-medium text-slate-800"
              >
                <input
                  id="item-available"
                  name="isAvailable"
                  type="checkbox"
                  autoComplete="off"
                  checked={isAvailable}
                  onChange={(e) => setIsAvailable(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span>Listing is active and visible for student rentals</span>
              </label>
            )}
          </div>
        </div>

        {/* Sidebar Live Payout Preview */}
        <div className="space-y-4">
          <div className="sticky top-24 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-2 text-emerald-800">
              <Calculator className="h-5 w-5" />
              <h3 className="text-base font-bold">Owner Payout Preview</h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              BorrowBox charges a flat 12% owner commission per rental day.
            </p>

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 text-sm">
              <div className="flex items-center justify-between text-slate-700">
                <span>Daily Rate (1 day)</span>
                <span className="font-semibold">
                  {formatPkr(dailyPreview.subtotalPkr)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>12% owner commission</span>
                <span className="font-medium text-rose-600">
                  - {formatPkr(dailyPreview.commissionPkr)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-base font-bold text-emerald-800">
                <span>Your Net Payout / Day</span>
                <span>{formatPkr(dailyPreview.ownerPayoutPkr)}</span>
              </div>
              <div className="space-y-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <div className="flex items-center justify-between gap-3 font-semibold text-slate-800">
                  <span>Renter&apos;s Refundable Deposit (Set by You)</span>
                  <span className="whitespace-nowrap">{formatPkr(dailyPreview.depositPkr)}</span>
                </div>
                <p>Collected &amp; tracked per handover — returned to the renter after safe inspection.</p>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || uploadingCount > 0}
              className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === "edit" ? "Saving Changes..." : "Publishing Listing..."}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {mode === "edit" ? "Save Changes" : "Publish Listing"}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
