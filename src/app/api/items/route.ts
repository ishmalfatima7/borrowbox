import { NextResponse } from "next/server";
import { db } from "@/db";
import { items } from "@/db/schema";
import { getCurrentUser, getStudentMutationError } from "@/lib/auth-server";
import { itemFormSchema } from "@/lib/validations";
import { catalogFilters } from "@/lib/catalog";
import { searchItems } from "@/lib/queries";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const data = await searchItems(catalogFilters(Object.fromEntries(searchParams)));
    return NextResponse.json({ items: data }, { status: 200 });
  } catch (error) {
    console.error("GET /api/items error:", error);
    return NextResponse.json(
      { error: "Failed to load marketplace items." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    const accessErr = getStudentMutationError(
      user,
      "Please sign in with your @uvas.edu.pk account to list an item."
    );
    if (accessErr || !user) {
      return NextResponse.json(
        { error: accessErr?.error ?? "Authentication required." },
        { status: accessErr?.status ?? 401 }
      );
    }

    const body = await request.json();
    const parsed = itemFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.errors[0]?.message ?? "Invalid listing details.",
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    const [created] = await db
      .insert(items)
      .values({
        id,
        ownerId: user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        condition: parsed.data.condition,
        dailyPricePkr: parsed.data.dailyPricePkr,
        depositPkr: parsed.data.depositPkr,
        campusPickupPoint: parsed.data.campusPickupPoint,
        imageUrls: parsed.data.imageUrls,
        isAvailable: parsed.data.isAvailable ?? true,
      })
      .returning();

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (error) {
    console.error("POST /api/items error:", error);
    return NextResponse.json(
      { error: "Failed to create listing." },
      { status: 500 }
    );
  }
}
