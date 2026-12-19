import { NextResponse } from "next/server";
import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { bookings, items } from "@/db/schema";
import { getCurrentUser, getStudentMutationError } from "@/lib/auth-server";
import { itemFormSchema } from "@/lib/validations";
import { getItemDetail } from "@/lib/queries";
import { z } from "zod";

const toggleOrEditSchema = itemFormSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided to update.",
  });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const detail = await getItemDetail(id);
    if (!detail) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }
    return NextResponse.json(detail, { status: 200 });
  } catch (error) {
    console.error("GET /api/items/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch item." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const accessErr = getStudentMutationError(user);
    if (accessErr || !user) {
      return NextResponse.json(
        { error: accessErr?.error ?? "Authentication required." },
        { status: accessErr?.status ?? 401 }
      );
    }

    const { id } = await params;
    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    if (existing.ownerId !== user.id) {
      return NextResponse.json(
        { error: "You can only edit your own listings." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const isFullUpdate =
      typeof body === "object" &&
      body !== null &&
      "title" in body &&
      Object.keys(body).length > 1;

    const schema = isFullUpdate
      ? itemFormSchema
      : z.object({ isAvailable: z.boolean() }).or(toggleOrEditSchema);

    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.errors[0]?.message ?? "Invalid update data.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(items)
      .set(parsed.data)
      .where(eq(items.id, id))
      .returning();

    return NextResponse.json({ item: updated }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/items/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update listing." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const accessErr = getStudentMutationError(user);
    if (accessErr || !user) {
      return NextResponse.json(
        { error: accessErr?.error ?? "Authentication required." },
        { status: accessErr?.status ?? 401 }
      );
    }

    const { id } = await params;
    const [existing] = await db
      .select()
      .from(items)
      .where(eq(items.id, id))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ error: "Item not found." }, { status: 404 });
    }

    if (existing.ownerId !== user.id) {
      return NextResponse.json(
        { error: "You can only delete your own listings." },
        { status: 403 }
      );
    }

    const activeBookings = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.itemId, id),
          or(
            inArray(bookings.status, ["approved", "active"]),
            and(eq(bookings.status, "disputed"), eq(bookings.depositStatus, "held"))
          )
        )
      )
      .limit(1);

    if (activeBookings.length > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot delete an item with active rentals. Complete or resolve the active rental first.",
        },
        { status: 400 }
      );
    }

    await db.delete(items).where(eq(items.id, id));
    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (error) {
    console.error("DELETE /api/items/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete listing." },
      { status: 500 }
    );
  }
}
