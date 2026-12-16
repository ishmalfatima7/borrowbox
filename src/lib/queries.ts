import { db } from "@/db";
import { bookings, items, reviews, user } from "@/db/schema";
import { and, asc, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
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

export async function getFeaturedItems(limit = 8): Promise<ItemCardData[]> {
  const rows = await db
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
      ownerDepartment: user.department,
    })
    .from(items)
    .innerJoin(user, eq(items.ownerId, user.id))
    .where(eq(items.isAvailable, true))
    .orderBy(desc(items.createdAt))
    .limit(limit);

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
      ownerName: row.ownerName,
      ownerDepartment: row.ownerDepartment,
      ownerRating: rating?.average ?? null,
      ownerReviewCount: rating?.count ?? 0,
    };
  });
}

export interface ExploreFilters {
  q?: string;
  category?: string;
  pickupPoint?: string;
  condition?: string;
  sort?: string;
}

export async function searchItems(
  filters: ExploreFilters
): Promise<ItemCardData[]> {
  const conditions = [eq(items.isAvailable, true)];

  if (filters.q && filters.q.trim()) {
    const pattern = `%${filters.q.trim()}%`;
    const searchCond = or(
      ilike(items.title, pattern),
      ilike(items.description, pattern)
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

  const rows = await db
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
      ownerDepartment: user.department,
    })
    .from(items)
    .innerJoin(user, eq(items.ownerId, user.id))
    .where(and(...conditions))
    .orderBy(orderByClause);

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
      ownerName: row.ownerName,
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
      ownerRollNumber: user.rollNumber,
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
        id: bookings.id,
        startDate: bookings.startDate,
        endDate: bookings.endDate,
        status: bookings.status,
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
        reviewerDepartment: user.department,
        reviewerRollNumber: user.rollNumber,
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
    item: row,
    blockedBookings,
    ownerRating,
    reviews: itemReviews,
  };
}

export async function getDashboardData(userId: string) {
  const [myListings, incomingRows, rentalRows, userReviews, ratingsMap] =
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
          itemImageUrls: items.imageUrls,
          itemDailyPricePkr: items.dailyPricePkr,
          renterName: user.name,
          renterRollNumber: user.rollNumber,
          renterDepartment: user.department,
          renterEmail: user.email,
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
          itemImageUrls: items.imageUrls,
          itemDailyPricePkr: items.dailyPricePkr,
          ownerId: items.ownerId,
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
    ]);

  const reviewedBookingIds = new Set(userReviews.map((r) => r.bookingId));

  const incomingBookings = incomingRows.map((r) => ({
    ...r.booking,
    itemTitle: r.itemTitle,
    itemCoverUrl: r.itemImageUrls?.[0] ?? "",
    renterName: r.renterName,
    renterRollNumber: r.renterRollNumber,
    renterDepartment: r.renterDepartment,
    renterEmail: r.renterEmail,
    hasReviewed: reviewedBookingIds.has(r.booking.id),
  }));

  const myRentals = rentalRows.map((r) => ({
    ...r.booking,
    itemTitle: r.itemTitle,
    itemCoverUrl: r.itemImageUrls?.[0] ?? "",
    ownerId: r.ownerId,
    ownerName: r.ownerName,
    ownerRollNumber: r.ownerRollNumber,
    ownerDepartment: r.ownerDepartment,
    hasReviewed: reviewedBookingIds.has(r.booking.id),
  }));

  const settledOrActiveIncoming = incomingBookings.filter(
    (b) => b.status === "active" || b.status === "returned"
  );

  const stats = {
    activeListingsCount: myListings.filter((i) => i.isAvailable).length,
    totalListingsCount: myListings.length,
    pendingRequestsCount: incomingBookings.filter(
      (b) => b.status === "requested"
    ).length,
    netEarningsPkr: settledOrActiveIncoming.reduce(
      (sum, b) => sum + b.ownerPayoutPkr,
      0
    ),
    grossVolumePkr: settledOrActiveIncoming.reduce(
      (sum, b) => sum + b.subtotalPkr,
      0
    ),
    platformFeePkr: settledOrActiveIncoming.reduce(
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
