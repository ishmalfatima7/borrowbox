import { eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings, items } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { openReceipt, receiptSource } from "@/lib/receipts";

export async function GET(request: Request) {
  const viewer = await getCurrentUser();
  if (!viewer || viewer.isSuspended) return new Response(null, { status: 404 });
  const { pathname, search } = new URL(request.url);
  const path = pathname + search;
  const [booking] = await db.select({ ownerId: items.ownerId, renterId: bookings.renterId })
    .from(bookings).innerJoin(items, eq(items.id, bookings.itemId))
    .where(eq(bookings.paymentReceiptUrl, path)).limit(1);
  if (!booking || (viewer.role !== "admin" && viewer.id !== booking.ownerId && viewer.id !== booking.renterId)) {
    return new Response(null, { status: 404 });
  }
  const source = receiptSource(path, booking.renterId);
  if (!source) return new Response(null, { status: 404 });
  try {
    const response = await fetch(source.url, { redirect: "error", cache: "no-store" });
    if (!response.ok) return new Response(null, { status: 404 });
    const image = openReceipt(Buffer.from(await response.arrayBuffer()), booking.renterId);
    return new Response(new Uint8Array(image), { headers: {
      "Content-Type": source.type, "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
    } });
  } catch {
    return new Response(null, { status: 502 });
  }
}
