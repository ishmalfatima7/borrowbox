export const UVAS_EMAIL_DOMAIN = "@uvas.edu.pk";
export const UVAS_EMAIL_ERROR =
  "Only official @uvas.edu.pk university student emails are allowed.";

export const COMMISSION_RATE = 0.12;

export const CAMPUS_PICKUP_POINTS = [
  "UVAS Business School Block",
  "Central Library",
  "Main Cafeteria",
  "Main Auditorium",
  "Main Gate (Outfall Road)",
] as const;

export type CampusPickupPoint = (typeof CAMPUS_PICKUP_POINTS)[number];

export const ITEM_CATEGORIES = [
  "Photography & Video",
  "Study & Exam Gear",
  "Hostel Essentials",
  "Presentation & Academic",
  "Outdoor",
  "Events",
] as const;

export const CAMPUS_PHOTOS = {
  camera: "/images/canon-dslr.jpeg",
  tripod: "/images/camera-tripod.jpeg",
  calculator: "/images/ti-ba2-plus.jpeg",
  steamer: "/images/garment-steamer.jpeg",
} as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const ITEM_CONDITIONS = ["Like New", "Good", "Fair"] as const;

export type ItemCondition = (typeof ITEM_CONDITIONS)[number];

export const CONDITION_HELP: Record<string, string> = {
  "Like New": "Fully functional with little or no visible wear.",
  Good: "Fully functional with light signs of use.",
  Fair: "Works as described with noticeable wear or cosmetic marks.",
};

export const PAYMENT_METHODS = [
  "Cash on Campus Handover",
  "Easypaisa",
  "JazzCash",
  "Raast / Bank Transfer",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const REVIEW_TAGS = [
  "Good condition",
  "Punctual return",
  "Smooth campus handover",
  "Great communication",
] as const;

export const BOOKING_STATUSES = [
  "requested",
  "approved",
  "active",
  "returned",
  "declined",
  "cancelled",
  "disputed",
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const DEPOSIT_STATUSES = [
  "unpaid",
  "held",
  "released",
  "deducted",
] as const;

export type DepositStatus = (typeof DEPOSIT_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "pending_handover",
  "paid_simulated",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
