import { z } from "zod";
import {
  CAMPUS_PICKUP_POINTS,
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
  PAYMENT_METHODS,
  REVIEW_TAGS,
  UVAS_DEPARTMENTS,
  UVAS_EMAIL_DOMAIN,
  UVAS_EMAIL_ERROR,
} from "./constants";

export const isUvasEmail = (email: string): boolean =>
  email.trim().toLowerCase().endsWith(UVAS_EMAIL_DOMAIN);

export const uvasEmailSchema = z
  .string()
  .trim()
  .email("Please enter a valid email address.")
  .refine(isUvasEmail, { message: UVAS_EMAIL_ERROR });

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name is too long."),
  email: uvasEmailSchema,
  rollNumber: z
    .string()
    .trim()
    .min(4, "Enter your UVAS roll number (e.g. 2024-BBAE-035).")
    .max(32, "Roll number is too long."),
  department: z.enum(UVAS_DEPARTMENTS, {
    errorMap: () => ({ message: "Please select your UVAS department." }),
  }),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(100, "Password is too long."),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const itemFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(120, "Title must be under 120 characters."),
  description: z
    .string()
    .trim()
    .min(15, "Please describe the item, accessories included, and usage notes (min 15 chars).")
    .max(2000, "Description must be under 2000 characters."),
  category: z.enum(ITEM_CATEGORIES, {
    errorMap: () => ({ message: "Select a valid category." }),
  }),
  condition: z.enum(ITEM_CONDITIONS, {
    errorMap: () => ({ message: "Select a valid condition." }),
  }),
  dailyPricePkr: z.coerce
    .number()
    .int("Daily price must be a whole number in PKR.")
    .min(50, "Minimum daily price is PKR 50.")
    .max(50000, "Maximum daily price is PKR 50,000."),
  depositPkr: z.coerce
    .number()
    .int("Security deposit must be a whole number in PKR.")
    .min(0, "Deposit cannot be negative.")
    .max(200000, "Maximum deposit is PKR 200,000."),
  campusPickupPoint: z.enum(CAMPUS_PICKUP_POINTS, {
    errorMap: () => ({ message: "Select an official UVAS campus pickup point." }),
  }),
  imageUrls: z
    .array(z.union([
      z.enum(["/images/canon-200d.webp", "/images/epson-projector.webp"]),
      z.string().url("Invalid image URL.").startsWith("https://"),
    ]))
    .min(1, "Please upload at least 1 photo of your item.")
    .max(6, "Maximum 6 photos per listing."),
  isAvailable: z.boolean().optional().default(true),
});

const isoDate = z.string().date("Enter a valid calendar date.");

export const createBookingSchema = z
  .object({
    itemId: z.string().min(1, "Item ID is required."),
    startDate: isoDate,
    endDate: isoDate,
    pickupPoint: z.enum(CAMPUS_PICKUP_POINTS, {
      errorMap: () => ({ message: "Please select an official UVAS pickup point." }),
    }),
    paymentMethod: z.enum(PAYMENT_METHODS, {
      errorMap: () => ({ message: "Please select a payment method." }),
    }),
    rulesAccepted: z.literal(true, {
      errorMap: () => ({ message: "Please agree to the rental, cancellation & deposit rules." }),
    }),
    paymentReceiptUrl: z.string().max(512).nullish(),
    paymentReference: z
      .string()
      .trim()
      .max(80, "Reference ID must be under 80 characters.")
      .optional()
      .nullable(),
  })
  .refine((data) => data.paymentMethod === "Cash on Campus Handover" || !!data.paymentReference, {
    message: "Enter the transaction reference ID.",
    path: ["paymentReference"],
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "Return date must be on or after the pickup date.",
    path: ["endDate"],
  });

export const bookingActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("report-return") }),
  z.object({ action: z.literal("escalate-return") }),
  z.object({ action: z.literal("approve") }),
  z.object({
    action: z.literal("handover"),
    pickupPin: z.string().regex(/^\d{4}$/, "Enter the four-digit Meetup PIN."),
  }),
  z.object({ action: z.literal("decline") }),
  z.object({
    action: z.literal("return"),
    conditionConfirmed: z.literal(true, {
      errorMap: () => ({
        message: "You must confirm before & after item condition before releasing the deposit.",
      }),
    }),
  }),
  z.object({
    action: z.literal("dispute"),
    disputeNote: z
      .string()
      .trim()
      .min(10, "Please provide a clear damage or dispute note (min 10 characters).")
      .max(1000, "Dispute note must be under 1000 characters."),
  }),
]);

export const createReviewSchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required."),
  tags: z.array(z.enum(REVIEW_TAGS)).max(REVIEW_TAGS.length).default([]).transform(tags => [...new Set(tags)]),
  rating: z.coerce
    .number()
    .int()
    .min(1, "Rating must be between 1 and 5.")
    .max(5, "Rating must be between 1 and 5."),
  comment: z
    .string()
    .trim()
    .min(3, "Please leave a short review comment (min 3 characters).")
    .max(600, "Review comment must be under 600 characters."),
});
