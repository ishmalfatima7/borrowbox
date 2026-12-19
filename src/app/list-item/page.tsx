import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-server";
import { ItemForm } from "@/components/ItemForm";
import { VerifiedBadge } from "@/components/VerifiedBadge";

export const metadata = { title: "List an Item | BorrowBox @ UVAS" };

export const dynamic = "force-dynamic";

export default async function ListItemPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/list-item");
  }
  if (user.role === "admin") {
    redirect("/admin");
  }

  if (!user.isVerifiedStudent) redirect("/verify-email");

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <VerifiedBadge department={user.department} />
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
          List Your Campus Equipment
        </h1>
        <p className="text-sm text-slate-600">
          Share cameras, projectors, camping gear, or event audio with fellow
          UVAS students. You keep 88% of every rental.
        </p>
      </div>

      <ItemForm mode="create" />
    </div>
  );
}
