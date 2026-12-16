import "dotenv/config";
import { eq } from "drizzle-orm";
import { db } from "./index";
import { bookings, items, reviews, user } from "./schema";
import { auth } from "../lib/auth";
import { addDaysIsoDate, getTodayIsoDate } from "../lib/pricing";
import { calculateBookingPricing } from "../lib/pricing";

async function ensureDemoUser(params: {
  name: string;
  email: string;
  password: string;
  rollNumber: string;
  department: string;
}) {
  const [existing] = await db
    .select()
    .from(user)
    .where(eq(user.email, params.email.toLowerCase()))
    .limit(1);

  if (existing) {
    return existing;
  }

  try {
    await auth.api.signUpEmail({
      body: {
        name: params.name,
        email: params.email.toLowerCase(),
        password: params.password,
        rollNumber: params.rollNumber,
        department: params.department,
        isVerifiedStudent: true,
      },
    });
  } catch (err) {
    console.log(`Note while creating ${params.email}:`, (err as Error).message);
  }

  const [created] = await db
    .select()
    .from(user)
    .where(eq(user.email, params.email.toLowerCase()))
    .limit(1);

  if (!created) {
    throw new Error(`Failed to ensure demo user ${params.email}`);
  }
  return created;
}

async function main() {
  console.log("Seeding BorrowBox @ UVAS database...");

  const owner = await ensureDemoUser({
    name: "Sara Tariq",
    email: "sara.owner@uvas.edu.pk",
    password: "BorrowBox123!",
    rollNumber: "2023-BBAE-014",
    department: "BBA / Business School",
  });

  const renter = await ensureDemoUser({
    name: "Ali Hassan",
    email: "ali.renter@uvas.edu.pk",
    password: "BorrowBox123!",
    rollNumber: "2024-BBAE-035",
    department: "BBA / Business School",
  });

  console.log(`Demo users ready: ${owner.email}, ${renter.email}`);

  const seedItems = [
    // Photography & Video (3)
    {
      id: "seed-item-1",
      ownerId: owner.id,
      title: "Canon EOS 200D DSLR + 18-55mm Kit Lens",
      description:
        "Lightweight Canon EOS 200D DSLR ideal for UVAS society coverage, media projects, and campus events. Includes 18-55mm IS STM lens, 32GB SD card, 2 batteries, charger, and padded shoulder bag.",
      category: "Photography & Video",
      dailyPricePkr: 1500,
      depositPkr: 5000,
      condition: "Like New",
      campusPickupPoint: "UVAS Business School Block",
      imageUrls: [
        "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1000&q=80",
        "https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    {
      id: "seed-item-2",
      ownerId: owner.id,
      title: "Carbon Fiber Travel Tripod (165cm)",
      description:
        "Sturdy carbon fiber tripod with 360° ball head, quick-release plate, and smartphone mount. Ultra-lightweight for field shoots and video presentations.",
      category: "Photography & Video",
      dailyPricePkr: 300,
      depositPkr: 1500,
      condition: "Like New",
      campusPickupPoint: "Central Library",
      imageUrls: [
        "https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    {
      id: "seed-item-3",
      ownerId: owner.id,
      title: "18-inch LED Ring Light & Studio Stand Kit",
      description:
        "Dimmable bi-color 18-inch LED ring light with 2m tripod stand, dual phone clips, and Bluetooth shutter remote. Great for video assignments and interviews.",
      category: "Photography & Video",
      dailyPricePkr: 450,
      depositPkr: 1500,
      condition: "Good",
      campusPickupPoint: "Main Auditorium",
      imageUrls: [
        "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    // Presentation & Academic (3)
    {
      id: "seed-item-4",
      ownerId: owner.id,
      title: "Epson Portable HD Projector (HDMI + Carry Case)",
      description:
        "Bright 3400-lumen Epson portable projector for FYP defenses, seminar rehearsals, and society movie nights. Includes HDMI cable, VGA adapter, and remote.",
      category: "Presentation & Academic",
      dailyPricePkr: 1200,
      depositPkr: 5000,
      condition: "Like New",
      campusPickupPoint: "UVAS Business School Block",
      imageUrls: [
        "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    {
      id: "seed-item-5",
      ownerId: owner.id,
      title: "Casio fx-991EX & Graphing Calculator Set",
      description:
        "Official Casio ClassWiz scientific & graphing calculator bundle ideal for Business Analytics, Statistics, and Finance exams or quizzes.",
      category: "Presentation & Academic",
      dailyPricePkr: 250,
      depositPkr: 1000,
      condition: "Good",
      campusPickupPoint: "Central Library",
      imageUrls: [
        "https://images.unsplash.com/photo-1587145820266-a5951ee6f620?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    {
      id: "seed-item-6",
      ownerId: owner.id,
      title: "Portable Magnetic Whiteboard & Marker Pack",
      description:
        "3ft × 2ft aluminum-frame magnetic whiteboard with folding easel stand, 4 dry-erase markers, and duster. Handy for group study sessions and stalls.",
      category: "Presentation & Academic",
      dailyPricePkr: 350,
      depositPkr: 1200,
      condition: "Good",
      campusPickupPoint: "Main Cafeteria",
      imageUrls: [
        "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    // Outdoor (3)
    {
      id: "seed-item-7",
      ownerId: owner.id,
      title: "4-Person Waterproof Dome Camping Tent",
      description:
        "Double-layer waterproof camping tent with fiberglass poles, rainfly, pegs, and compact carry bag. Built for UVAS Adventure Club northern trips.",
      category: "Outdoor",
      dailyPricePkr: 1000,
      depositPkr: 4000,
      condition: "Good",
      campusPickupPoint: "Main Gate (Outfall Road)",
      imageUrls: [
        "https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    {
      id: "seed-item-8",
      ownerId: owner.id,
      title: "Sub-Zero Thermal Sleeping Bag (-5°C)",
      description:
        "Clean, freshly sanitized hollow-fiber sleeping bag with compression sack. Comfortable for Swat, Naran, and Skardu student tours.",
      category: "Outdoor",
      dailyPricePkr: 400,
      depositPkr: 1500,
      condition: "Like New",
      campusPickupPoint: "Main Gate (Outfall Road)",
      imageUrls: [
        "https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    {
      id: "seed-item-9",
      ownerId: owner.id,
      title: "Portable Camping Gas Stove & Wind Shield",
      description:
        "Compact folding camp stove with piezo ignition and wind shield. Works with standard camping butane canisters for chai and quick meals outdoors.",
      category: "Outdoor",
      dailyPricePkr: 350,
      depositPkr: 1200,
      condition: "Fair",
      campusPickupPoint: "Main Cafeteria",
      imageUrls: [
        "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    // Events (3)
    {
      id: "seed-item-10",
      ownerId: owner.id,
      title: "JBL PartyBox Portable Bluetooth Speaker",
      description:
        "High-output portable party speaker with deep bass, 12-hour battery, mic input, and dynamic LED light ring. Perfect for UVAS welcome & farewell events.",
      category: "Events",
      dailyPricePkr: 900,
      depositPkr: 4000,
      condition: "Like New",
      campusPickupPoint: "Main Auditorium",
      imageUrls: [
        "https://images.unsplash.com/photo-1545454675-3531b543be5d?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    {
      id: "seed-item-11",
      ownerId: owner.id,
      title: "UHF Wireless Dual Microphone Set",
      description:
        "Two handheld UHF wireless microphones with rechargeable receiver box (6.35mm & 3.5mm jack). Clear vocals for panel talks, debates, and hosting.",
      category: "Events",
      dailyPricePkr: 600,
      depositPkr: 2500,
      condition: "Good",
      campusPickupPoint: "Main Auditorium",
      imageUrls: [
        "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
    {
      id: "seed-item-12",
      ownerId: owner.id,
      title: "Warm LED Fairy Lights & Event Décor Pack",
      description:
        "60 meters of warm-white copper LED string lights, extension reel, and photo-clip pins for society stalls, bake sales, and campus nights.",
      category: "Events",
      dailyPricePkr: 500,
      depositPkr: 1500,
      condition: "Like New",
      campusPickupPoint: "Main Cafeteria",
      imageUrls: [
        "https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=1000&q=80",
      ],
      isAvailable: true,
    },
  ];

  for (const item of seedItems) {
    await db.insert(items).values(item).onConflictDoNothing();
  }
  console.log(`Seeded ${seedItems.length} UVAS campus items.`);

  const today = getTodayIsoDate();

  // Booking 1: Requested (future)
  const b1Pricing = calculateBookingPricing(1200, 5000, 2);
  // Booking 2: Active (today -> +1 day)
  const b2Pricing = calculateBookingPricing(900, 4000, 2);
  // Booking 3: Returned (past -7 -> -6 days)
  const b3Pricing = calculateBookingPricing(1500, 5000, 2);

  const seedBookings = [
    {
      id: "seed-booking-1",
      itemId: "seed-item-4",
      renterId: renter.id,
      startDate: addDaysIsoDate(today, 5),
      endDate: addDaysIsoDate(today, 6),
      daysCount: b1Pricing.daysCount,
      subtotalPkr: b1Pricing.subtotalPkr,
      commissionPkr: b1Pricing.commissionPkr,
      ownerPayoutPkr: b1Pricing.ownerPayoutPkr,
      depositPkr: b1Pricing.depositPkr,
      pickupPoint: "UVAS Business School Block",
      paymentMethod: "Cash on Campus Handover",
      paymentReference: null,
      paymentStatus: "pending_handover",
      depositStatus: "unpaid",
      status: "requested",
      conditionConfirmed: false,
      disputeNote: null,
    },
    {
      id: "seed-booking-2",
      itemId: "seed-item-10",
      renterId: renter.id,
      startDate: today,
      endDate: addDaysIsoDate(today, 1),
      daysCount: b2Pricing.daysCount,
      subtotalPkr: b2Pricing.subtotalPkr,
      commissionPkr: b2Pricing.commissionPkr,
      ownerPayoutPkr: b2Pricing.ownerPayoutPkr,
      depositPkr: b2Pricing.depositPkr,
      pickupPoint: "Main Auditorium",
      paymentMethod: "Easypaisa",
      paymentReference: "EP-4489201",
      paymentStatus: "paid_simulated",
      depositStatus: "held",
      status: "active",
      conditionConfirmed: false,
      disputeNote: null,
    },
    {
      id: "seed-booking-3",
      itemId: "seed-item-1",
      renterId: renter.id,
      startDate: addDaysIsoDate(today, -7),
      endDate: addDaysIsoDate(today, -6),
      daysCount: b3Pricing.daysCount,
      subtotalPkr: b3Pricing.subtotalPkr,
      commissionPkr: b3Pricing.commissionPkr,
      ownerPayoutPkr: b3Pricing.ownerPayoutPkr,
      depositPkr: b3Pricing.depositPkr,
      pickupPoint: "UVAS Business School Block",
      paymentMethod: "JazzCash",
      paymentReference: "JC-991042",
      paymentStatus: "paid_simulated",
      depositStatus: "released",
      status: "returned",
      conditionConfirmed: true,
      disputeNote: null,
    },
  ];

  for (const booking of seedBookings) {
    await db.insert(bookings).values(booking).onConflictDoNothing();
  }
  console.log(`Seeded ${seedBookings.length} sample bookings.`);

  const seedReviews = [
    {
      id: "seed-review-1",
      bookingId: "seed-booking-3",
      reviewerId: renter.id,
      revieweeId: owner.id,
      rating: 5,
      comment:
        "Canon DSLR was super clean with both batteries fully charged. Sara handed it over right outside UVAS Business School Block!",
    },
    {
      id: "seed-review-2",
      bookingId: "seed-booking-3",
      reviewerId: owner.id,
      revieweeId: renter.id,
      rating: 5,
      comment:
        "Ali took great care of the camera and returned everything on time in like-new condition. Highly recommended UVAS borrower!",
    },
  ];

  for (const rev of seedReviews) {
    await db.insert(reviews).values(rev).onConflictDoNothing();
  }
  console.log(`Seeded ${seedReviews.length} two-way peer reviews.`);
  console.log("Seed completed successfully!");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
