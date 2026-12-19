import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Supervision Console | BorrowBox @ UVAS",
  description: "Isolated BorrowBox @ UVAS marketplace supervision and ledger console.",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();
  if (!admin) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">{children}</div>
  );
}
