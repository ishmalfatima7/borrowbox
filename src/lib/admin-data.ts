import { desc } from "drizzle-orm";
import { db } from "@/db";
import { adminAuditLogs, bookings, items, user } from "@/db/schema";
import {
  formatKarachiIso,
  getKarachiToday,
} from "@/lib/date";
import { addDaysIsoDate } from "@/lib/pricing";

export type AdminRangeKey = "today" | "7d" | "30d" | "all";

export interface AdminBookingRow {
  id: string;
  itemId: string;
  itemTitle: string;
  itemCategory: string;
  renterId: string;
  renterName: string;
  renterEmail: string;
  renterRollNumber: string;
  renterDepartment: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  ownerRollNumber: string;
  ownerDepartment: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  subtotalPkr: number;
  commissionPkr: number;
  ownerPayoutPkr: number;
  depositPkr: number;
  pickupPoint: string;
  paymentMethod: string;
  paymentReference: string | null;
  paymentReceiptUrl: string | null;
  paymentStatus: string;
  depositStatus: string;
  status: string;
  conditionConfirmed: boolean;
  disputeNote: string | null;
  pickupPin: string | null;
  handedOverAt: string | null;
  returnedAt: string | null;
  createdAtIso: string;
  createdAtPkt: string;
  createdAtDatePkt: string;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  role: string;
  isVerifiedStudent: boolean;
  isSuspended: boolean;
  listingsCount: number;
  rentalsCount: number;
  createdAtPkt: string;
}

export interface AdminListingRow {
  id: string;
  title: string;
  category: string;
  condition: string;
  dailyPricePkr: number;
  depositPkr: number;
  campusPickupPoint: string;
  isAvailable: boolean;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  ownerRollNumber: string;
  bookingsCount: number;
  lastBookedDate: string | null;
  isDormant30d: boolean;
  createdAtPkt: string;
}

export interface AdminAuditRow {
  id: string;
  adminId: string;
  adminName: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string | null;
  createdAtPkt: string;
}

export interface AdminOverviewPayload {
  range: AdminRangeKey;
  todayPkt: string;
  kpis: {
    gmvPkr: number;
    platformFeesPkr: number;
    activeRentalsCount: number;
    pendingRequestsCount: number;
    escrowHeldPkr: number;
  };
  attention: {
    openDisputesCount: number;
    awaitingPinHandoverCount: number;
    awaitingReturnCount: number;
    dormantListingsCount: number;
  };
  health: {
    verifiedStudentsCount: number;
    activeListingsCount: number;
    repeatRenterRatePct: number;
    funnel: {
      requested: number;
      approved: number;
      active: number;
      returned: number;
    };
  };
  charts: {
    byDay: Array<{ date: string; bookings: number; commissionPkr: number }>;
    byCategory: Array<{ name: string; count: number }>;
    byPickupPoint: Array<{ name: string; count: number }>;
    paymentMix: Array<{ name: string; value: number }>;
  };
  monthlyFinancials: Array<{
    month: string;
    bookingsCount: number;
    gmvPkr: number;
    platformFeesPkr: number;
    ownerPayoutsPkr: number;
    depositsHeldPkr: number;
    depositsReleasedPkr: number;
  }>;
  bookings: AdminBookingRow[];
  users: AdminUserRow[];
  listings: AdminListingRow[];
  auditLogs: AdminAuditRow[];
}

function getDatePktOnly(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function isInRange(datePkt: string, range: AdminRangeKey, todayPkt: string): boolean {
  if (range === "all") return true;
  if (range === "today") return datePkt === todayPkt;
  const days = range === "7d" ? 6 : 29;
  const cutoff = addDaysIsoDate(todayPkt, -days);
  return datePkt >= cutoff && datePkt <= todayPkt;
}

export async function getAdminOverviewData(
  range: AdminRangeKey = "all"
): Promise<AdminOverviewPayload> {
  const todayPkt = getKarachiToday();
  const thirtyDaysAgoPkt = addDaysIsoDate(todayPkt, -30);

  const [allUsers, allItems, allBookings, allLogs] = await Promise.all([
    db.select().from(user).orderBy(desc(user.createdAt)),
    db.select().from(items).orderBy(desc(items.createdAt)),
    db.select().from(bookings).orderBy(desc(bookings.createdAt)),
    db
      .select()
      .from(adminAuditLogs)
      .orderBy(desc(adminAuditLogs.createdAt))
      .limit(150),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, u]));
  const itemMap = new Map(allItems.map((i) => [i.id, i]));

  const listingsPerUser = new Map<string, number>();
  for (const it of allItems) {
    listingsPerUser.set(it.ownerId, (listingsPerUser.get(it.ownerId) ?? 0) + 1);
  }

  const bookingsPerUser = new Map<string, number>();
  const bookingsPerItem = new Map<string, number>();
  const lastBookedPerItem = new Map<string, string>();
  for (const b of allBookings) {
    bookingsPerUser.set(b.renterId, (bookingsPerUser.get(b.renterId) ?? 0) + 1);
    bookingsPerItem.set(b.itemId, (bookingsPerItem.get(b.itemId) ?? 0) + 1);
    const bDate = getDatePktOnly(b.createdAt);
    const prev = lastBookedPerItem.get(b.itemId);
    if (!prev || bDate > prev) {
      lastBookedPerItem.set(b.itemId, bDate);
    }
  }

  const mappedBookings: AdminBookingRow[] = allBookings.map((b) => {
    const item = itemMap.get(b.itemId);
    const renter = userMap.get(b.renterId);
    const owner = item ? userMap.get(item.ownerId) : undefined;
    const createdAtDatePkt = getDatePktOnly(b.createdAt);

    return {
      id: b.id,
      itemId: b.itemId,
      itemTitle: item?.title ?? "Deleted Item",
      itemCategory: item?.category ?? "Unknown",
      renterId: b.renterId,
      renterName: renter?.name ?? "Unknown Student",
      renterEmail: renter?.email ?? "",
      renterRollNumber: renter?.rollNumber ?? "",
      renterDepartment: renter?.department ?? "",
      ownerId: item?.ownerId ?? "",
      ownerName: owner?.name ?? "Unknown Owner",
      ownerEmail: owner?.email ?? "",
      ownerRollNumber: owner?.rollNumber ?? "",
      ownerDepartment: owner?.department ?? "",
      startDate: b.startDate,
      endDate: b.endDate,
      daysCount: b.daysCount,
      subtotalPkr: b.subtotalPkr,
      commissionPkr: b.commissionPkr,
      ownerPayoutPkr: b.ownerPayoutPkr,
      depositPkr: b.depositPkr,
      pickupPoint: b.pickupPoint,
      paymentMethod: b.paymentMethod,
      paymentReference: b.paymentReference,
      paymentReceiptUrl: b.paymentReceiptUrl ?? null,
      paymentStatus: b.paymentStatus,
      depositStatus: b.depositStatus,
      status: b.status,
      conditionConfirmed: b.conditionConfirmed,
      disputeNote: b.disputeNote,
      pickupPin: b.pickupPin ?? null,
      handedOverAt: b.handedOverAt ? formatKarachiIso(b.handedOverAt) : null,
      returnedAt: b.returnedAt ? formatKarachiIso(b.returnedAt) : null,
      createdAtIso: b.createdAt.toISOString(),
      createdAtPkt: formatKarachiIso(b.createdAt),
      createdAtDatePkt,
    };
  });

  const scopedBookings = mappedBookings.filter((b) =>
    isInRange(b.createdAtDatePkt, range, todayPkt)
  );

  // Financial KPIs consider confirmed/active/returned/disputed volume (exclude requested/declined from GMV/Fees)
  const revenueBookings = scopedBookings.filter((b) =>
    ["approved", "active", "returned", "disputed"].includes(b.status)
  );

  const gmvPkr = revenueBookings.reduce((s, b) => s + b.subtotalPkr, 0);
  const platformFeesPkr = revenueBookings.reduce(
    (s, b) => s + b.commissionPkr,
    0
  );
  const activeRentalsCount = scopedBookings.filter(
    (b) => b.status === "active"
  ).length;
  const pendingRequestsCount = scopedBookings.filter(
    (b) => b.status === "requested"
  ).length;
  const escrowHeldPkr = scopedBookings
    .filter((b) => b.depositStatus === "held")
    .reduce((s, b) => s + b.depositPkr, 0);

  // Listings mapped
  const mappedListings: AdminListingRow[] = allItems.map((it) => {
    const owner = userMap.get(it.ownerId);
    const lastBooked = lastBookedPerItem.get(it.id) ?? null;
    const itemCreatedDate = getDatePktOnly(it.createdAt);
    const isDormant30d =
      it.isAvailable &&
      ((lastBooked !== null && lastBooked < thirtyDaysAgoPkt) ||
        (lastBooked === null && itemCreatedDate <= thirtyDaysAgoPkt));

    return {
      id: it.id,
      title: it.title,
      category: it.category,
      condition: it.condition,
      dailyPricePkr: it.dailyPricePkr,
      depositPkr: it.depositPkr,
      campusPickupPoint: it.campusPickupPoint,
      isAvailable: it.isAvailable,
      ownerId: it.ownerId,
      ownerName: owner?.name ?? "Unknown",
      ownerEmail: owner?.email ?? "",
      ownerRollNumber: owner?.rollNumber ?? "",
      bookingsCount: bookingsPerItem.get(it.id) ?? 0,
      lastBookedDate: lastBooked,
      isDormant30d,
      createdAtPkt: formatKarachiIso(it.createdAt),
    };
  });

  // Attention counts (across live marketplace state)
  const openDisputesCount = mappedBookings.filter(
    (b) => b.status === "disputed" && b.depositStatus === "held"
  ).length;
  const awaitingPinHandoverCount = mappedBookings.filter(
    (b) => b.status === "approved"
  ).length;
  const awaitingReturnCount = mappedBookings.filter(
    (b) => b.status === "active"
  ).length;
  const dormantListingsCount = mappedListings.filter(
    (l) => l.isDormant30d
  ).length;

  // Marketplace health
  const studentUsers = allUsers.filter((u) => u.role === "student");
  const verifiedStudentsCount = studentUsers.filter(
    (u) => u.isVerifiedStudent
  ).length;
  const activeListingsCount = allItems.filter((i) => i.isAvailable).length;

  const renterCounts = new Map<string, number>();
  for (const b of scopedBookings) {
    if (b.status !== "declined") {
      renterCounts.set(b.renterId, (renterCounts.get(b.renterId) ?? 0) + 1);
    }
  }
  const uniqueRenters = renterCounts.size;
  const repeatRenters = Array.from(renterCounts.values()).filter(
    (c) => c >= 2
  ).length;
  const repeatRenterRatePct =
    uniqueRenters > 0 ? Math.round((repeatRenters / uniqueRenters) * 100) : 0;

  const funnel = {
    requested: scopedBookings.filter((b) => b.status === "requested").length,
    approved: scopedBookings.filter((b) => b.status === "approved").length,
    active: scopedBookings.filter((b) => b.status === "active").length,
    returned: scopedBookings.filter((b) => b.status === "returned").length,
  };

  // Chart 1: By Day
  const dayMap = new Map<
    string,
    { date: string; bookings: number; commissionPkr: number }
  >();
  for (const b of scopedBookings) {
    const existing = dayMap.get(b.createdAtDatePkt) ?? {
      date: b.createdAtDatePkt,
      bookings: 0,
      commissionPkr: 0,
    };
    existing.bookings += 1;
    if (["approved", "active", "returned", "disputed"].includes(b.status)) {
      existing.commissionPkr += b.commissionPkr;
    }
    dayMap.set(b.createdAtDatePkt, existing);
  }
  const byDay = Array.from(dayMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Chart 2: By Category & By Pickup Point
  const catMap = new Map<string, number>();
  const pickupMap = new Map<string, number>();
  const payMap = new Map<string, number>();
  for (const b of scopedBookings) {
    catMap.set(b.itemCategory, (catMap.get(b.itemCategory) ?? 0) + 1);
    pickupMap.set(b.pickupPoint, (pickupMap.get(b.pickupPoint) ?? 0) + 1);
    const shortPay =
      b.paymentMethod === "Cash on Campus Handover"
        ? "Cash"
        : b.paymentMethod === "Raast / Bank Transfer"
        ? "Raast"
        : b.paymentMethod;
    payMap.set(shortPay, (payMap.get(shortPay) ?? 0) + 1);
  }

  const byCategory = Array.from(catMap.entries()).map(([name, count]) => ({
    name,
    count,
  }));
  const byPickupPoint = Array.from(pickupMap.entries()).map(
    ([name, count]) => ({
      name,
      count,
    })
  );
  const paymentMix = Array.from(payMap.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  // Monthly Financial Summary (always across all bookings for full ledger export)
  const monthMap = new Map<
    string,
    {
      month: string;
      bookingsCount: number;
      gmvPkr: number;
      platformFeesPkr: number;
      ownerPayoutsPkr: number;
      depositsHeldPkr: number;
      depositsReleasedPkr: number;
    }
  >();
  for (const b of mappedBookings) {
    const month = b.createdAtDatePkt.slice(0, 7); // YYYY-MM
    const row = monthMap.get(month) ?? {
      month,
      bookingsCount: 0,
      gmvPkr: 0,
      platformFeesPkr: 0,
      ownerPayoutsPkr: 0,
      depositsHeldPkr: 0,
      depositsReleasedPkr: 0,
    };
    row.bookingsCount += 1;
    if (["approved", "active", "returned", "disputed"].includes(b.status)) {
      row.gmvPkr += b.subtotalPkr;
      row.platformFeesPkr += b.commissionPkr;
      row.ownerPayoutsPkr += b.ownerPayoutPkr;
    }
    if (b.depositStatus === "held") row.depositsHeldPkr += b.depositPkr;
    if (b.depositStatus === "released") row.depositsReleasedPkr += b.depositPkr;
    monthMap.set(month, row);
  }
  const monthlyFinancials = Array.from(monthMap.values()).sort((a, b) =>
    b.month.localeCompare(a.month)
  );

  // Users mapped
  const mappedUsers: AdminUserRow[] = allUsers.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    rollNumber: u.rollNumber,
    department: u.department,
    role: u.role,
    isVerifiedStudent: u.isVerifiedStudent,
    isSuspended: u.isSuspended,
    listingsCount: listingsPerUser.get(u.id) ?? 0,
    rentalsCount: bookingsPerUser.get(u.id) ?? 0,
    createdAtPkt: formatKarachiIso(u.createdAt),
  }));

  // Audit logs mapped
  const mappedLogs: AdminAuditRow[] = allLogs.map((log) => {
    const adm = userMap.get(log.adminId);
    return {
      id: log.id,
      adminId: log.adminId,
      adminName: adm?.name ?? "Admin",
      adminEmail: adm?.email ?? "",
      action: log.action,
      targetType: log.targetType,
      targetId: log.targetId,
      details: log.details,
      createdAtPkt: formatKarachiIso(log.createdAt),
    };
  });

  return {
    range,
    todayPkt,
    kpis: {
      gmvPkr,
      platformFeesPkr,
      activeRentalsCount,
      pendingRequestsCount,
      escrowHeldPkr,
    },
    attention: {
      openDisputesCount,
      awaitingPinHandoverCount,
      awaitingReturnCount,
      dormantListingsCount,
    },
    health: {
      verifiedStudentsCount,
      activeListingsCount,
      repeatRenterRatePct,
      funnel,
    },
    charts: {
      byDay,
      byCategory,
      byPickupPoint,
      paymentMix,
    },
    monthlyFinancials,
    bookings: scopedBookings,
    users: mappedUsers,
    listings: mappedListings,
    auditLogs: mappedLogs,
  };
}
