import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-server";
import {
  getAdminOverviewData,
  type AdminRangeKey,
} from "@/lib/admin-data";

const VALID_RANGES = new Set<AdminRangeKey>(["today", "7d", "30d", "all"]);

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawRange = searchParams.get("range") ?? "all";
    const range: AdminRangeKey = VALID_RANGES.has(rawRange as AdminRangeKey)
      ? (rawRange as AdminRangeKey)
      : "all";

    const data = await getAdminOverviewData(range);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json(
      { error: "Failed to load admin overview." },
      { status: 500 }
    );
  }
}
