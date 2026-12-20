import "dotenv/config";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { and, eq, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "./index";
import { account, bookings, items, reviews, user, bookingMessages } from "./schema";
import { CAMPUS_PHOTOS } from "../lib/constants";
import { bookingRef } from "../lib/booking";
import { getKarachiToday } from "../lib/date";
import { addDaysIsoDate, calculateBookingPricing } from "../lib/pricing";

const profiles = [
  {
    name: "BorrowBox Admin", email: "admin@uvas.edu.pk", role: "admin",
    rollNumber: "ADMIN-001", department: "Administration",
  },
  {
    name: "Sara Tariq", email: "sara.student@uvas.edu.pk", role: "student",
    rollNumber: "2024-BBAE-035", department: "Economics & Business Management (DEBM)",
    degreeProgram: "BBA (Bachelor of Business Administration)",
  },
  {
    name: "Ali Raza", email: "ali.peer@uvas.edu.pk", role: "student",
    rollNumber: "2023-DVM-082", department: "DVM",
    degreeProgram: "Doctor of Veterinary Medicine (DVM)",
  },
];
const passwordFor = (role: string) =>
  role === "admin" ? "Admin123" : "Student123";

async function main() {
  const emails = profiles.map(p => p.email);
  const existing = await db.select({ id: user.id, email: user.email })
    .from(user).where(inArray(user.email, emails));
  const users = profiles.map(profile => ({
    ...profile,
    degreeProgram: profile.degreeProgram ?? null,
    id: existing.find(u => u.email === profile.email)?.id ?? crypto.randomUUID(),
    isVerifiedStudent: true, emailVerified: true, isSuspended: false,
  }));
  const existingCredentials = await db.select({ userId: account.userId }).from(account)
    .where(and(inArray(account.userId, users.map(u => u.id)), eq(account.providerId, "credential")));
  const missing = users.filter(u => !existingCredentials.some(c => c.userId === u.id));
  const credentials = await Promise.all(missing.map(async u => ({
    id: "credential-" + u.id, userId: u.id, accountId: u.id,
    providerId: "credential", password: await hashPassword(passwordFor(u.role)),
  })));
  const [, sara, ali] = users;
  const today = getKarachiToday();
  const day = (offset: number) => addDaysIsoDate(today, offset);
  const at = (offset: number, hour: number) =>
    new Date(day(offset) + "T" + hour + ":00:00+05:00");

  const camera = {
    id: "canon-eos-200d-kit", ownerId: sara.id,
    title: "Canon EOS DSLR Camera",
    description: "Film a student documentary, cover a society event or take photos around campus. This Canon EOS 200D comes with an 18‑55mm lens, a charged spare battery and a padded bag.",
    category: "Photography & Video", dailyPricePkr: 1500, depositPkr: 5000,
    condition: "Like New", campusPickupPoint: "Central Library",
    imageUrls: [CAMPUS_PHOTOS.camera], isAvailable: true, createdAt: at(-9, 10),
  };
  const tripod = {
    // Keep the original listing key so saved URLs and booking history still work.
    id: "epson-portable-projector", ownerId: ali.id,
    title: "Heavy-Duty Aluminum Camera Tripod",
    description: "Sturdy, adjustable aluminum tripod with a 3-way pan-tilt head, quick-release plate and zip carry bag. Pair it with a DSLR or a smartphone in a phone mount for documentaries, class interviews and society shoots.",
    category: "Photography & Video", dailyPricePkr: 400, depositPkr: 4000,
    condition: "Like New", campusPickupPoint: "UVAS Business School Block",
    imageUrls: [CAMPUS_PHOTOS.tripod], isAvailable: true, createdAt: at(-8, 10),
  };
  const calculator = {
    id: "ti-ba-ii-plus", ownerId: sara.id,
    title: "Texas Instruments BA II Plus Financial Calculator",
    description: "Authentic Texas Instruments BA II Plus Business Analyst with a slide-on cover. Practice TVM, NPV, IRR and amortization for BBA, Accounting, Financial Management and CFA prep. Borrow it for exam week instead of spending PKR 14,000–20,000 for one semester. Check your exam’s approved calculator list before booking.",
    category: "Study & Exam Gear", dailyPricePkr: 350, depositPkr: 4000,
    condition: "Like New", campusPickupPoint: "UVAS Business School Block",
    imageUrls: [CAMPUS_PHOTOS.calculator], isAvailable: true, createdAt: at(-7, 10),
  };
  const steamer = {
    id: "handheld-garment-steamer", ownerId: ali.id,
    title: "Handheld Garment Steamer",
    description: "This portable steamer heats up quickly in a hostel room. Smooth wrinkles out of formal shirts, kurtas and suits before a viva, job interview or campus event.",
    category: "Hostel Essentials", dailyPricePkr: 250, depositPkr: 2000,
    condition: "Good", campusPickupPoint: "Main Cafeteria",
    imageUrls: [CAMPUS_PHOTOS.steamer], isAvailable: true, createdAt: at(-6, 10),
  };
  const catalog = [camera, tripod, calculator, steamer];

  function rental(item: typeof catalog[number], renterId: string, start: number, days: number) {
    const pricing = calculateBookingPricing(item.dailyPricePkr, item.depositPkr, days);
    return {
      itemId: item.id, renterId, pickupPoint: item.campusPickupPoint,
      startDate: day(start), endDate: day(start + days - 1), daysCount: pricing.daysCount,
      subtotalPkr: pricing.subtotalPkr, depositPkr: pricing.depositPkr,
      commissionPkr: pricing.commissionPkr, ownerPayoutPkr: pricing.ownerPayoutPkr,
    };
  }

  const tripodRental = rental(tripod, sara.id, 1, 6);
  const tripodReply = "Yes, by the entrance. I’ll bring the tripod in its bag with the quick-release plate.";

  // Retain existing credentials, sessions, reviews and chat threads across runs.
  const saveUser = (u: typeof users[number]) => db.insert(user).values(u).onConflictDoUpdate({
    target: user.email,
    set: {
      degreeProgram: u.degreeProgram, department: u.department,
      ...(u.id === ali.id ? { name: ali.name } : {}),
    },
    // Skip unchanged profiles so Drizzle leaves their updatedAt timestamps intact.
    setWhere: or(
      sql`${user.degreeProgram} IS DISTINCT FROM ${u.degreeProgram}`,
      ne(user.department, u.department),
      u.id === ali.id ? ne(user.name, ali.name) : undefined,
    ),
  });
  await db.batch([
    saveUser(users[0]), ...users.slice(1).map(saveUser),
    ...credentials.map(c => db.insert(account).values(c).onConflictDoNothing()),
    ...catalog.map(item => db.insert(items).values(item).onConflictDoUpdate({
      target: items.id, set: { ...item, createdAt: items.createdAt },
    })),
    db.insert(bookings).values([
      {
        ...rental(camera, ali.id, -4, 2), id: "booking-uvas-001", status: "returned",
        paymentMethod: "Easypaisa", paymentReference: "EP-UVAS-001",
        paymentStatus: "paid_simulated", depositStatus: "released", conditionConfirmed: true,
        createdAt: at(-5, 12), handedOverAt: at(-4, 10), returnedAt: at(-3, 15),
      },
      {
        ...tripodRental, id: "booking-uvas-002", status: "approved",
        paymentMethod: "Cash on Campus Handover", paymentStatus: "pending_handover",
        depositStatus: "unpaid", pickupPin: "4829", createdAt: at(-1, 12),
      },
    ]).onConflictDoUpdate({
      target: bookings.id,
      set: tripodRental,
      setWhere: and(eq(bookings.id, "booking-uvas-002"), eq(bookings.status, "approved")),
    }),
    db.insert(reviews).values([
      {
        id: "review-uvas-001", bookingId: "booking-uvas-001",
        reviewerId: ali.id, revieweeId: sara.id, rating: 5, createdAt: at(-3, 16),
        comment: "The camera was in great shape and both batteries were fully charged.",
        tags: ["Good condition", "Smooth campus handover"],
      },
      {
        id: "review-uvas-002", bookingId: "booking-uvas-001",
        reviewerId: sara.id, revieweeId: ali.id, rating: 5, createdAt: at(-3, 17),
        comment: "Returned the kit on time at the library with every accessory packed.",
        tags: ["Punctual return", "Great communication"],
      },
    ]).onConflictDoNothing(),
    db.update(bookingMessages).set({ body: tripodReply }).where(and(
      eq(bookingMessages.id, "demo-chat-002"),
      eq(bookingMessages.bookingId, "booking-uvas-002"),
      eq(bookingMessages.senderId, ali.id),
      sql`${bookingMessages.body} LIKE '%HDMI%'`,
    )),
    db.execute(sql`
      INSERT INTO booking_messages (id, booking_id, sender_id, body, created_at, read_at)
      SELECT m.id, 'booking-uvas-002', m.sender, m.body, m.sent, m.seen
      FROM (VALUES
        ('demo-chat-001', ${sara.id}::text, 'Can we meet at the UVAS Business School Block at noon?', now() - interval '12 minutes', now() - interval '10 minutes'),
        ('demo-chat-002', ${ali.id}::text, ${tripodReply}::text, now() - interval '9 minutes', NULL)
      ) AS m(id, sender, body, sent, seen)
      WHERE NOT EXISTS (SELECT 1 FROM booking_messages WHERE booking_id = 'booking-uvas-002')
      ON CONFLICT DO NOTHING
    `),
  ]);

  const listings = await db.select({ id: items.id }).from(items);
  const saved = await db.select({ password: account.password, role: user.role, email: user.email })
    .from(account).innerJoin(user, eq(account.userId, user.id))
    .where(and(inArray(user.email, emails), eq(account.providerId, "credential"),
      eq(user.isVerifiedStudent, true), eq(user.emailVerified, true)));
  for (const profile of profiles) {
    const login = saved.find(u => u.email === profile.email && u.role === profile.role);
    if (!login?.password || !await verifyPassword({ hash: login.password, password: passwordFor(profile.role) })) {
      throw new Error("Credential check failed");
    }
  }
  console.log("Verified three handover accounts. Listing count:", listings.length);
  if (listings.length !== catalog.length || !catalog.every(i => listings.some(l => l.id === i.id))) {
    throw new Error("Unexpected listings");
  }
  const [people, rentals, ratings] = await db.batch([
    db.select({ id: user.id }).from(user),
    db.select().from(bookings).orderBy(bookings.id),
    db.select({ id: reviews.id }).from(reviews),
  ]);
  const references = rentals.map(b => bookingRef(b.id));
  if (people.length !== 3 || ratings.length !== 2 ||
      references.join(",") !== "DEMO-UVAS-001,DEMO-UVAS-002" ||
      rentals[0].status !== "returned" || rentals[1].status !== "approved" ||
      rentals[1].pickupPin !== "4829" || rentals[1].startDate !== day(1) ||
      rentals[1].endDate !== day(6) || rentals[1].daysCount !== 6 ||
      rentals[1].itemId !== tripod.id || rentals[1].depositPkr !== 4000 ||
      rentals[1].subtotalPkr !== 2400 || rentals[1].commissionPkr !== 288 ||
      rentals[1].ownerPayoutPkr !== 2112 || rentals[0].daysCount !== 2 ||
      rentals[0].subtotalPkr !== 3000 || rentals[0].commissionPkr !== 360 ||
      rentals[0].ownerPayoutPkr !== 2640) {
    throw new Error("Unexpected handover records");
  }
  console.log("3 users, 4 listings, 2 bookings, 2 reviews.", references.join(", "));
  const thread = await db.select({ id: bookingMessages.id }).from(bookingMessages)
    .where(eq(bookingMessages.bookingId, "booking-uvas-002"));
  console.log("Handover messages:", thread.length);
  console.log("Tripod pickup:", day(1), "PKT");
}

main().catch(() => {
  console.error("Handover seed or verification failed. Check database connectivity and sample record counts.");
  process.exitCode = 1;
});
