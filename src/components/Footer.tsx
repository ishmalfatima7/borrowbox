import Link from "next/link";
import { PackageCheck } from "lucide-react";

export function Footer({ role }: { role?: "admin" | "student" }) {
  const link = "inline-flex min-h-[44px] items-center text-sm text-slate-600 hover:text-emerald-800 hover:underline";
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-9 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <Link href="/" className="inline-flex min-h-[44px] items-center gap-2 font-extrabold tracking-tight">
              <PackageCheck size={23} className="text-emerald-700" />
              BorrowBox <span className="text-emerald-700">@ UVAS</span>
            </Link>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600">
              Student-run campus marketplace project — not an official UVAS administrative service.
            </p>
          </div>
          <nav aria-label="Marketplace" className="flex flex-col items-start">
            <h2 className="mb-1 text-sm font-bold">Marketplace</h2>
            <Link href="/explore" className={link}>Explore</Link>
            {role !== "admin" && <Link href="/list-item" className={link}>List an Item</Link>}
            {role === "student" && <Link href="/dashboard" className={link}>Dashboard</Link>}
          </nav>
          <nav aria-label="Rental policies" className="flex flex-col items-start">
            <h2 className="mb-1 text-sm font-bold">Campus rules</h2>
            <Link href="/policy#deposit" className={link}>Rental &amp; Deposit Policy</Link>
            <Link href="/policy#cancellations" className={link}>Cancellations &amp; Late Returns</Link>
            <Link href="/policy#meetup" className={link}>Campus Meetup Rules</Link>
          </nav>
        </div>
        <p className="mt-6 border-t pt-5 text-xs text-slate-500">© {new Date().getFullYear()} BorrowBox @ UVAS · Lahore Campus</p>
      </div>
    </footer>
  );
}
