import { COMMISSION_RATE } from "./constants";

export function formatPkr(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString("en-PK")}`;
}

export function parseIsoDateUtc(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return NaN;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return Date.UTC(year, month - 1, day);
}

export function calculateDaysCount(startDate: string, endDate: string): number {
  const startMs = parseIsoDateUtc(startDate);
  const endMs = parseIsoDateUtc(endDate);
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return 1;
  }
  const diffDays = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays + 1);
}

export interface BookingPricingBreakdown {
  daysCount: number;
  subtotalPkr: number;
  commissionPkr: number;
  ownerPayoutPkr: number;
  depositPkr: number;
  totalDuePkr: number;
}

export function calculateBookingPricing(
  dailyPricePkr: number,
  depositPkr: number,
  daysCount: number
): BookingPricingBreakdown {
  const safeDays = Math.max(1, Math.round(daysCount));
  const safeDaily = Math.max(0, Math.round(dailyPricePkr));
  const safeDeposit = Math.max(0, Math.round(depositPkr));
  const subtotalPkr = safeDaily * safeDays;
  const commissionPkr = Math.round(subtotalPkr * COMMISSION_RATE);
  const ownerPayoutPkr = subtotalPkr - commissionPkr;
  const totalDuePkr = subtotalPkr + safeDeposit;

  return {
    daysCount: safeDays,
    subtotalPkr,
    commissionPkr,
    ownerPayoutPkr,
    depositPkr: safeDeposit,
    totalDuePkr,
  };
}

export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA <= endB && endA >= startB;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIsoDate(dateStr: string, days: number): string {
  const ms = parseIsoDateUtc(dateStr);
  if (Number.isNaN(ms)) return dateStr;
  const next = new Date(ms + days * 24 * 60 * 60 * 1000);
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
