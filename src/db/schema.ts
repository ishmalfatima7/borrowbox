import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  rollNumber: text("roll_number").default("").notNull(),
  degreeProgram: text("degree_program"),
  department: text("department").default("BBA / Business School").notNull(),
  isVerifiedStudent: boolean("is_verified_student").default(false).notNull(),
  role: text("role").default("student").notNull(),
  isSuspended: boolean("is_suspended").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .$onUpdate(() => new Date())
    .notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .$onUpdate(() => new Date())
    .notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
});

export const items = pgTable("items", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  dailyPricePkr: integer("daily_price_pkr").notNull(),
  depositPkr: integer("deposit_pkr").notNull(),
  condition: text("condition").notNull(),
  campusPickupPoint: text("campus_pickup_point").notNull(),
  imageUrls: jsonb("image_urls").$type<string[]>().notNull(),
  isAvailable: boolean("is_available").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const bookings = pgTable("bookings", {
  id: text("id").primaryKey(),
  itemId: text("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "cascade" }),
  renterId: text("renter_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  startDate: text("start_date").notNull(),
  endDate: text("end_date").notNull(),
  daysCount: integer("days_count").notNull(),
  subtotalPkr: integer("subtotal_pkr").notNull(),
  commissionPkr: integer("commission_pkr").notNull(),
  ownerPayoutPkr: integer("owner_payout_pkr").notNull(),
  depositPkr: integer("deposit_pkr").notNull(),
  pickupPoint: text("pickup_point").notNull(),
  paymentMethod: text("payment_method").notNull(),
  paymentReference: text("payment_reference"),
  paymentStatus: text("payment_status").notNull(),
  depositStatus: text("deposit_status").notNull(),
  status: text("status").notNull(),
  conditionConfirmed: boolean("condition_confirmed").default(false).notNull(),
  disputeNote: text("dispute_note"),
  pickupPin: text("pickup_pin"),
  handedOverAt: timestamp("handed_over_at"),
  returnedAt: timestamp("returned_at"),
  paymentReceiptUrl: text("payment_receipt_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const bookingMessages = pgTable("booking_messages", {
  id: text("id").primaryKey(),
  bookingId: text("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
  senderId: text("sender_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, table => [index("booking_messages_thread_idx").on(table.bookingId, table.createdAt)]);

export const reviews = pgTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    bookingId: text("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    reviewerId: text("reviewer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    revieweeId: text("reviewee_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull(),
    tags: jsonb("tags").$type<string[]>().default([]).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("reviews_booking_reviewer_idx").on(
      table.bookingId,
      table.reviewerId
    ),
  ]
);

export const adminAuditLogs = pgTable("admin_audit_logs", {
  id: text("id").primaryKey(),
  adminId: text("admin_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  details: text("details"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type UserRecord = typeof user.$inferSelect;
export type ItemRecord = typeof items.$inferSelect;
export type BookingRecord = typeof bookings.$inferSelect;
export type ReviewRecord = typeof reviews.$inferSelect;
export type AdminAuditLogRecord = typeof adminAuditLogs.$inferSelect;
