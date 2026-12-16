"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  PackageCheck,
  Plus,
  LayoutDashboard,
  Compass,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";

export interface NavbarUser {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  isVerifiedStudent: boolean;
}

export function Navbar({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
      setMobileOpen(false);
    }
  }

  const navLinkClass = (href: string) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
      pathname === href
        ? "bg-emerald-50 text-emerald-800"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <PackageCheck className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="text-base font-extrabold tracking-tight text-slate-900">
              BorrowBox <span className="text-emerald-700">@ UVAS</span>
            </span>
            <p className="hidden text-[10px] font-medium text-slate-500 sm:block">
              Access Without Ownership
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 md:flex">
          <Link href="/explore" className={navLinkClass("/explore")}>
            <Compass className="h-4 w-4" />
            Explore
          </Link>
          {user && (
            <Link href="/dashboard" className={navLinkClass("/dashboard")}>
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </Link>
          )}
          <Link
            href="/list-item"
            className="ml-1 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
          >
            <Plus className="h-4 w-4" />
            List an Item
          </Link>
        </nav>

        {/* Desktop Session */}
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <div className="flex items-center gap-2.5">
              <Link
                href="/dashboard"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs transition hover:bg-emerald-100/70"
              >
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                <div className="text-left leading-tight">
                  <p className="max-w-[130px] truncate font-bold text-slate-900">
                    {user.name}
                  </p>
                  <p className="max-w-[130px] truncate text-[10px] font-medium text-emerald-800">
                    {user.rollNumber || user.department}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Log In
              </Link>
              <Link
                href="/signup"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                UVAS Sign Up
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-700 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            <Link
              href="/explore"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass("/explore")}
            >
              <Compass className="h-4 w-4" />
              Explore Gear
            </Link>
            <Link
              href="/list-item"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass("/list-item")}
            >
              <Plus className="h-4 w-4" />
              List an Item
            </Link>
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass("/dashboard")}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard ({user.name})
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-center text-sm font-semibold text-slate-700"
                >
                  Log In
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-emerald-700 px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  UVAS Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
