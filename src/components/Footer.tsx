import Link from "next/link";
import { PackageCheck, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
                <PackageCheck className="h-4 w-4" />
              </div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                BorrowBox <span className="text-emerald-700">@ UVAS</span>
              </span>
            </div>
            <p className="max-w-md text-sm text-slate-600">
              Access Without Ownership — Why buy it when you can borrow it?
              Peer-to-peer campus equipment sharing strictly for verified UVAS students.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <Link href="/explore" className="hover:text-emerald-700">
              Explore Gear
            </Link>
            <Link href="/list-item" className="hover:text-emerald-700">
              List an Item
            </Link>
            <Link href="/dashboard" className="hover:text-emerald-700">
              Dashboard
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              @uvas.edu.pk Only
            </span>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-100 pt-6 text-xs text-slate-500 flex flex-col sm:flex-row justify-between gap-2">
          <p>© {new Date().getFullYear()} BorrowBox @ UVAS. Built for UVAS Lahore Campus.</p>
          <p>On-campus handoffs only • 12% platform fee • 100% refundable deposits</p>
        </div>
      </div>
    </footer>
  );
}
