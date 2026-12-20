import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/db";
import { bookingMessages as messages, bookings, items, user } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { maskPublicName } from "@/lib/privacy";

type Context = { params: Promise<{ id: string }> };
const owner = alias(user, "owner");
const renter = alias(user, "renter");
const writable = ["requested", "approved", "active"];
const fail = (error: string, status: number) => Response.json({ error }, { status });
const contact = (text: string) => {
  const normalized = text.normalize("NFKC").replace(/\p{Cf}/gu, "");
  return /@|https?:|www\.|(?:wa\.me|t\.me|instagram|snapchat|facebook|tiktok|telegram|whatsapp|discord|twitter|x\.com)\b|(?:\p{Nd}[\s().+\-]*){7}/iu.test(normalized);
};
const input = z.object({
  body: z.string().trim().min(1).max(1000).refine(s => !contact(s) && !/<\/?[a-z][^>]*>/i.test(s)),
}).strict();

async function access(context: Context) {
  const viewer = await getCurrentUser();
  if (!viewer) return { error: fail("Sign in to view messages.", 401) };
  if (viewer.isSuspended) return { error: fail("Access denied.", 403) };
  const { id } = await context.params;
  const [row] = await db.select({
    status: bookings.status, owner: { id: owner.id, name: owner.name, image: owner.image },
    renter: { id: renter.id, name: renter.name, image: renter.image },
  }).from(bookings).innerJoin(items, eq(items.id, bookings.itemId))
    .innerJoin(owner, eq(owner.id, items.ownerId)).innerJoin(renter, eq(renter.id, bookings.renterId))
    .where(eq(bookings.id, id));
  const viewerId = viewer.id;
  const admin = viewer.role === "admin";
  if (!row || (!admin && row.owner.id !== viewer.id && row.renter.id !== viewer.id)) {
    return { error: fail("Booking not found.", 404) };
  }
  const canSend = !admin && writable.includes(row.status);
  function present(message: typeof messages.$inferSelect) {
    const isOwner = message.senderId === row.owner.id;
    const sender = isOwner ? row.owner : row.renter;
    return {
      id: message.id, body: contact(message.body) ? "[Contact details hidden]" : message.body,
      senderName: contact(sender.name) ? "UVAS Student" : maskPublicName(sender.name),
      avatar: sender.image?.startsWith("data:image/webp;base64,") ? sender.image : null,
      senderRole: isOwner ? "Owner" : "Renter", isSelf: viewerId === message.senderId,
      createdAt: message.createdAt,
    };
  }
  return { id, viewer, admin, canSend, present };
}

export async function GET(_request: Request, context: Context) {
  const thread = await access(context);
  if (thread.error) return thread.error;
  const rows = await db.select().from(messages).where(eq(messages.bookingId, thread.id))
    .orderBy(asc(messages.createdAt), asc(messages.id));
  // Only acknowledge messages actually returned, never a concurrent arrival or an admin preview.
  const unread = rows.filter(m => !m.readAt && m.senderId !== thread.viewer.id);
  if (!thread.admin && unread.length) {
    await db.update(messages).set({ readAt: new Date() }).where(and(
      eq(messages.bookingId, thread.id), ne(messages.senderId, thread.viewer.id),
      isNull(messages.readAt), inArray(messages.id, unread.map(m => m.id))
    ));
  }
  return Response.json({ canSend: thread.canSend, messages: rows.map(thread.present) },
    { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, context: Context) {
  const thread = await access(context);
  if (thread.error) return thread.error;
  if (!thread.canSend) return fail("This chat is read-only.", 403);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Use 1–1,000 characters of plain text without contact details or links.", 400);

  // Serialize against cancellation and handover state changes before inserting.
  const id = crypto.randomUUID();
  const result = await db.execute(sql`
    WITH permitted AS (
      SELECT b.id FROM bookings b JOIN items i ON i.id = b.item_id
      WHERE b.id = ${thread.id} AND b.status IN ('requested', 'approved', 'active')
        AND (b.renter_id = ${thread.viewer.id} OR i.owner_id = ${thread.viewer.id})
      FOR UPDATE OF b
    )
    INSERT INTO booking_messages (id, booking_id, sender_id, body)
    SELECT ${id}, id, ${thread.viewer.id}, ${parsed.data.body} FROM permitted RETURNING id
  `);
  if (!result.rows.length) return fail("This chat is read-only.", 403);
  const [created] = await db.select().from(messages).where(eq(messages.id, id));
  return Response.json({ message: thread.present(created) }, { status: 201 });
}
