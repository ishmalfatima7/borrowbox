import { maskPublicName } from "./privacy";
import { db } from "@/db";
import { bookingMessages, bookings, items, reviews, user } from "@/db/schema";
import type { CatalogFilters } from "./catalog";
import { getKarachiToday } from "./date";
import { and, asc, desc, eq, gte, ilike, inArray, lte, notExists, or, sql } from "drizzle-orm";
import { ITEM_CATEGORIES } from "./constants";
import type { ItemCardData } from "@/components/ItemCard";

export interface RatingSummary {
  average: number | null;
  count: number;
}

export async function getUserRatingsMap(
  userIds?: string[]
): Promise<Map<string, RatingSummary>> {
  const map = new Map<string, RatingSummary>();
  if (userIds && userIds.length === 0) return map;

  const rows = await db
    .select({
      revieweeId: reviews.revieweeId,
      avgRating: sql<string>`AVG(${reviews.rating})`,
      count: sql<number>`COUNT(*)::int`,
    })
    .from(reviews)
    .where(userIds ? inArray(reviews.revieweeId, userIds) : undefined)
    .groupBy(reviews.revieweeId);

  for (const row of rows) {
    map.set(row.revieweeId, {
      average: row.avgRating ? Number(row.avgRating) : null,
      count: Number(row.count) || 0,
    });
  }
  return map;
}

export async function getCategoryCounts(): Promise<
  Array<{ category: string; count: number }>
> {
  const rows = await db
    .select({
      category: items.category,
      count: sql<number>`COUNT(*)::int`,
    })
    .from(items)
    .where(eq(items.isAvailable, true))
    .groupBy(items.category);

  const countMap = new Map(rows.map((r) => [r.category, Number(r.count) || 0]));
  return ITEM_CATEGORIES.map((category) => ({
    category,
    count: countMap.get(category) ?? 0,
  }));
}

export function getFeaturedItems(limit = 8) {
  return searchItems({}, limit);
}

export async function searchItems(
  filters: Partial<CatalogFilters>,
  limit?: number
): Promise<ItemCardData[]> {
  const conditions = [eq(items.isAvailable, true)];

  if (Number(filters.maxDailyPrice) > 0) {
    conditions.push(lte(items.dailyPricePkr, Number(filters.maxDailyPrice)));
  }

  if (filters.availableFrom || filters.availableTo) {
    // From alone checks a single day. To alone means today through that date.
    const start = filters.availableFrom || getKarachiToday();
    const end = filters.availableTo || start;
    conditions.push(notExists(
      db.select({ id: bookings.id }).from(bookings).where(and(
        eq(bookings.itemId, items.id),
        inArray(bookings.status, ["approved", "active"]),
        lte(bookings.startDate, end),
        gte(bookings.endDate, start)
      ))
    ));
  }

  if (filters.q && filters.q.trim()) {
    const pattern = `%${filters.q.trim()}%`;
    const searchCond = or(
      ilike(items.title, pattern),
      ilike(items.description, pattern),
      /^cameras?$/i.test(filters.q.trim()) ? ilike(items.title, "%DSLR%") : undefined
    );
    if (searchCond) conditions.push(searchCond);
  }

  if (filters.category && filters.category !== "All") {
    conditions.push(eq(items.category, filters.category));
  }

  if (filters.pickupPoint && filters.pickupPoint !== "All") {
    conditions.push(eq(items.campusPickupPoint, filters.pickupPoint));
  }

  if (filters.condition && filters.condition !== "All") {
    conditions.push(eq(items.condition, filters.condition));
  }

  const orderByClause =
    filters.sort === "price_asc"
      ? asc(items.dailyPricePkr)
      : filters.sort === "price_desc"
      ? desc(items.dailyPricePkr)
      : desc(items.createdAt);

  const query = db
    .select({
      id: items.id,
      title: items.title,
      category: items.category,
      dailyPricePkr: items.dailyPricePkr,
      depositPkr: items.depositPkr,
      condition: items.condition,
      campusPickupPoint: items.campusPickupPoint,
      imageUrls: items.imageUrls,
      isAvailable: items.isAvailable,
      ownerId: items.ownerId,
      ownerName: user.name,
      ownerImage: user.image,
      ownerVerified: user.isVerifiedStudent,
      ownerDepartment: user.department,
    })
    .from(items)
    .innerJoin(user, eq(items.ownerId, user.id))
    .where(and(...conditions))
    .orderBy(orderByClause, asc(items.id));
  const rows = await (limit === undefined ? query : query.limit(limit));

  const ownerIds = [...new Set(rows.map((r) => r.ownerId))];
  const ratingsMap = await getUserRatingsMap(ownerIds);

  return rows.map((row) => {
    const rating = ratingsMap.get(row.ownerId);
    return {
      id: row.id,
      title: row.title,
      category: row.category,
      dailyPricePkr: row.dailyPricePkr,
      depositPkr: row.depositPkr,
      condition: row.condition,
      campusPickupPoint: row.campusPickupPoint,
      imageUrls: row.imageUrls ?? [],
      isAvailable: row.isAvailable,
      ownerName: maskPublicName(row.ownerName),
      ownerImage: row.ownerImage,
      ownerVerified: row.ownerVerified,
      ownerDepartment: row.ownerDepartment,
      ownerRating: rating?.average ?? null,
      ownerReviewCount: rating?.count ?? 0,
    };
  });
}

export async function getItemDetail(id: string) {
  const [row] = await db
    .select({
      id: items.id,
      ownerId: items.ownerId,
      title: items.title,
      description: items.description,
      category: items.category,
      dailyPricePkr: items.dailyPricePkr,
      depositPkr: items.depositPkr,
      condition: items.condition,
      campusPickupPoint: items.campusPickupPoint,
      imageUrls: items.imageUrls,
      isAvailable: items.isAvailable,
      createdAt: items.createdAt,
      ownerName: user.name,
      ownerImage: user.image,
      ownerSince: user.createdAt,
      ownerDepartment: user.department,
      ownerVerified: user.isVerifiedStudent,
    })
    .from(items)
    .innerJoin(user, eq(items.ownerId, user.id))
    .where(eq(items.id, id))
    .limit(1);

  if (!row) return null;

  const [blockedBookings, ownerRatingsMap, itemReviews] = await Promise.all([
    db
      .select({
        startDate: bookings.startDate,
        endDate: bookings.endDate,
      })
      .from(bookings)
      .where(
        and(
          eq(bookings.itemId, id),
          inArray(bookings.status, ["approved", "active"])
        )
      )
      .orderBy(asc(bookings.startDate)),
    getUserRatingsMap([row.ownerId]),
    db
      .select({
        id: reviews.id,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
        reviewerName: user.name,
        reviewerImage: user.image,
        reviewerDepartment: user.department,
        tags: reviews.tags,
        revieweeRole: sql<string>`case when ${items.ownerId} = ${reviews.revieweeId} then 'owner' else 'renter' end`,
        itemId: items.id,
        itemTitle: items.title,
      })
      .from(reviews)
      .innerJoin(bookings, eq(reviews.bookingId, bookings.id))
      .innerJoin(items, eq(bookings.itemId, items.id))
      .innerJoin(user, eq(reviews.reviewerId, user.id))
      .where(eq(reviews.revieweeId, row.ownerId))
      .orderBy(desc(reviews.createdAt))
      .limit(10),
  ]);

  const ownerRating = ownerRatingsMap.get(row.ownerId) ?? {
    average: null,
    count: 0,
  };

  return {
    item: { ...row, ownerName: maskPublicName(row.ownerName) },
    blockedBookings,
    ownerRating,
    reviews: itemReviews.map(review => ({ ...review, reviewerName: maskPublicName(review.reviewerName) })),
  };
}

export async function getDashboardData(userId: string) {
  const [myListings, incomingRows, rentalRows, userReviews, ratingsMap, counts] =
    await Promise.all([
      db
        .select()
        .from(items)
        .where(eq(items.ownerId, userId))
        .orderBy(desc(items.createdAt)),
      db
        .select({
          booking: bookings,
          itemTitle: items.title,
          peerEmail: user.email,
          peerImage: user.image,
          peerVerified: user.isVerifiedStudent,
          renterName: user.name,
          renterRollNumber: user.rollNumber,
          renterDepartment: user.department,
        })
        .from(bookings)
        .innerJoin(items, eq(bookings.itemId, items.id))
        .innerJoin(user, eq(bookings.renterId, user.id))
        .where(eq(items.ownerId, userId))
        .orderBy(desc(bookings.createdAt)),
      db
        .select({
          booking: bookings,
          itemTitle: items.title,
          peerEmail: user.email,
          peerImage: user.image,
          peerVerified: user.isVerifiedStudent,
          ownerName: user.name,
          ownerRollNumber: user.rollNumber,
          ownerDepartment: user.department,
        })
        .from(bookings)
        .innerJoin(items, eq(bookings.itemId, items.id))
        .innerJoin(user, eq(items.ownerId, user.id))
        .where(eq(bookings.renterId, userId))
        .orderBy(desc(bookings.createdAt)),
      db
        .select({
          bookingId: reviews.bookingId,
          reviewerId: reviews.reviewerId,
          rating: reviews.rating,
        })
        .from(reviews)
        .where(eq(reviews.reviewerId, userId)),
      getUserRatingsMap([userId]),
      db.select({
        id: bookingMessages.bookingId,
        messageCount: sql<number>`count(*)::int`,
        unreadMessageCount: sql<number>`(count(*) filter (where ${bookingMessages.readAt} is null
          and ${bookingMessages.senderId} <> ${userId}))::int`,
      }).from(bookingMessages)
        .innerJoin(bookings, eq(bookings.id, bookingMessages.bookingId))
        .innerJoin(items, eq(items.id, bookings.itemId))
        .where(or(eq(items.ownerId, userId), eq(bookings.renterId, userId)))
        .groupBy(bookingMessages.bookingId),
    ]);

  const messageCounts = new Map(counts.map(row => [row.id, row]));
  const ratingsGiven = new Map(userReviews.map(r => [r.bookingId, r.rating]));

  // Project each card explicitly before crossing the Server Component boundary.
  function card(booking: typeof bookings.$inferSelect, name: string, rollNumber: string, email: string) {
    const reveal = ["approved", "active", "returned", "disputed"].includes(booking.status);
    return {
      messageCount: messageCounts.get(booking.id)?.messageCount ?? 0,
      unreadMessageCount: messageCounts.get(booking.id)?.unreadMessageCount ?? 0,
      chatName: maskPublicName(name),
      id: booking.id, itemId: booking.itemId,
      startDate: booking.startDate, endDate: booking.endDate, daysCount: booking.daysCount,
      subtotalPkr: booking.subtotalPkr, depositPkr: booking.depositPkr,
      pickupPoint: booking.pickupPoint, paymentMethod: booking.paymentMethod,
      paymentReference: booking.paymentReference, paymentReceiptUrl: booking.paymentReceiptUrl,
      depositStatus: booking.depositStatus, status: booking.status, disputeNote: booking.disputeNote,
      hasReviewed: ratingsGiven.has(booking.id),
      ratingGiven: ratingsGiven.get(booking.id),
      peerEmail: reveal ? email : null,
      paymentStatus: booking.paymentStatus,
      returnReportedAt: booking.status === "active" ? booking.returnedAt?.getTime() ?? null : null,
      peerName: reveal ? name : maskPublicName(name),
      peerRollNumber: reveal ? rollNumber : null,
    };
  }

  const incomingBookings = incomingRows.map(r => ({
    ...card(r.booking, r.renterName, r.renterRollNumber, r.peerEmail),
    itemTitle: r.itemTitle,
    peerImage: r.peerImage,
    peerVerified: r.peerVerified,
    renterDepartment: r.renterDepartment,
    commissionPkr: r.booking.commissionPkr,
    ownerPayoutPkr: r.booking.ownerPayoutPkr,
  }));

  const myRentals = rentalRows.map(r => ({
    ...card(r.booking, r.ownerName, r.ownerRollNumber, r.peerEmail),
    itemTitle: r.itemTitle,
    peerImage: r.peerImage,
    peerVerified: r.peerVerified,
    ownerDepartment: r.ownerDepartment,
    pickupPin: r.booking.status === "approved" ? r.booking.pickupPin : null,
  }));

  const settledIncoming = incomingBookings.filter(
    (b) => b.status === "returned"
  );

  const stats = {
    activeListingsCount: myListings.filter((i) => i.isAvailable).length,
    totalListingsCount: myListings.length,
    pendingRequestsCount: incomingBookings.filter(
      (b) => b.status === "requested"
    ).length,
    netEarningsPkr: settledIncoming.reduce(
      (sum, b) => sum + b.ownerPayoutPkr,
      0
    ),
    grossVolumePkr: settledIncoming.reduce(
      (sum, b) => sum + b.subtotalPkr,
      0
    ),
    platformFeePkr: settledIncoming.reduce(
      (sum, b) => sum + b.commissionPkr,
      0
    ),
    peerRating: ratingsMap.get(userId) ?? { average: null, count: 0 },
  };

  return {
    myListings,
    incomingBookings,
    myRentals,
    stats,
  };
}
