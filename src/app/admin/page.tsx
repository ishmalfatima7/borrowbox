import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth-server";
import { getAdminOverviewData } from "@/lib/admin-data";
import { AdminConsole } from "@/components/admin/AdminConsole";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const admin = await requireAdmin();
  if (!admin) {
    notFound();
  }

  const initialData = await getAdminOverviewData("all");

  return (
    <AdminConsole
      admin={{
        id: admin.id,
        name: admin.name,
        email: admin.email,
      }}
      initialData={initialData}
    />
  );
}
