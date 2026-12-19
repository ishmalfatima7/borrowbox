import { notFound, redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth-server";
import { ItemForm } from "@/components/ItemForm";

export const dynamic = "force-dynamic";

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  const { id } = await params;

  if (!user) {
    redirect(`/login?redirect=/items/${id}/edit`);
  }
  if (user.role === "admin") {
    redirect("/admin");
  }

  const [item] = await db
    .select()
    .from(items)
    .where(eq(items.id, id))
    .limit(1);

  if (!item) {
    notFound();
  }

  if (item.ownerId !== user.id) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          Edit Listing
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Update photos, pricing, pickup point, or availability for{" "}
          <strong>{item.title}</strong>.
        </p>
      </div>

      <ItemForm
        mode="edit"
        initialItem={{
          id: item.id,
          title: item.title,
          description: item.description,
          category: item.category,
          condition: item.condition,
          dailyPricePkr: item.dailyPricePkr,
          depositPkr: item.depositPkr,
          campusPickupPoint: item.campusPickupPoint,
          imageUrls: item.imageUrls ?? [],
          isAvailable: item.isAvailable,
        }}
      />
    </div>
  );
}
