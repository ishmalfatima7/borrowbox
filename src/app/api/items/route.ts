import { NextResponse } from "next/server";
import { db } from "@/db";
import { items } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { itemFormSchema } from "@/lib/validations";
import { searchItems } from "@/lib/queries";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const data = await searchItems({
      q: searchParams.get("q") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      pickupPoint: searchParams.get("pickupPoint") ?? undefined,
      condition: searchParams.get("condition") ?? undefined,
      sort: searchParams.get("sort") ?? undefined,
    });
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
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in with your @uvas.edu.pk account to list an item." },
        { status: 401 }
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
