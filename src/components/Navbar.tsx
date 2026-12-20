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
  ChevronDown,
} from "lucide-react";
import { Avatar } from "./Avatar";
import { authClient } from "@/lib/auth-client";

export interface NavbarUser {
  name: string;
  department: string;
  image: string | null;
  role?: "student" | "admin";
}

export function Navbar({ user }: { user: NavbarUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [accountOpen, setAccountOpen] = useState(false);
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
      setAccountOpen(false);
    }
  }

  const base = "inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition";
  const primary = base + " bg-emerald-700 text-white hover:bg-emerald-800";
  const ghost = base + " text-slate-700 hover:bg-slate-100";
  const admin = user?.role === "admin";

  const navLink = ghost + " aria-[current=page]:bg-emerald-50 aria-[current=page]:text-emerald-800";
  const links = (
    <>
      <Link href="/explore" aria-current={pathname === "/explore" ? "page" : undefined}
        className={navLink}>
        <Compass size={16} /> Explore
      </Link>
      {user && (
        <Link href={admin ? "/admin" : "/dashboard"} aria-current={pathname === "/dashboard" ? "page" : undefined} className={navLink}>
          <LayoutDashboard size={16} /> {admin ? "Admin Console" : "Dashboard"}
        </Link>
      )}
      <Link href="/policy" aria-current={pathname === "/policy" ? "page" : undefined} className={navLink}>Policies</Link>
      {!admin && (
        <Link href="/list-item" className={user ? primary : base + " border border-emerald-700 text-emerald-800 hover:bg-emerald-50"}>
          <Plus size={16} /> List an Item
        </Link>
      )}
      {!user && (
        <>
          <Link href="/login" className={ghost}>Log in</Link>
          <Link href="/signup" className={primary}>Sign up</Link>
        </>
      )}
    </>
  );
  const editProfile = user && !admin && (
    <Link href="/dashboard?editProfile=1" onClick={() => setAccountOpen(false)} className={ghost + " w-full"}>
      Edit Profile
    </Link>
  );
  const signOut = (
    <button type="button" onClick={handleSignOut} disabled={signingOut}
      className={ghost + " w-full disabled:opacity-50"}>
      <LogOut size={16} /> {signingOut ? "Signing out…" : "Sign Out"}
    </button>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md"
      onKeyDown={e => {
        if (e.key === "Escape") {
          setAccountOpen(false);
          setMobileOpen(false);
        }
      }}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link href="/" onClick={() => setMobileOpen(false)} className="flex min-h-[44px] shrink-0 items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <PackageCheck size={21} />
          </span>
          <span className="font-extrabold tracking-tight text-slate-900 sm:text-lg">
            BorrowBox <span className="text-emerald-700">@ UVAS</span>
          </span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 min-[900px]:flex lg:gap-2">
          {links}
          {user && (
            <div className="relative" onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setAccountOpen(false);
            }}>
              <button type="button" aria-expanded={accountOpen} aria-controls="account-options"
                onClick={() => setAccountOpen(open => !open)} className={ghost + " bg-slate-50"}>
                <Avatar name={user.name} image={user.image} size={28} />
                <span className="max-w-24 truncate">{user.name}</span>
                <ChevronDown size={15} />
              </button>
              <div hidden={!accountOpen} id="account-options"
                className="absolute right-0 top-full mt-2 w-40 rounded-xl border bg-white p-1 shadow-lg">
                {editProfile}
                {signOut}
              </div>
            </div>
          )}
        </nav>
        <button type="button" aria-label="Toggle navigation menu" aria-expanded={mobileOpen}
          aria-controls="mobile-nav" onClick={() => setMobileOpen(open => !open)}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 min-[900px]:hidden">
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      <nav id="mobile-nav" aria-label="Mobile" onClick={() => setMobileOpen(false)}
        className={mobileOpen ? "flex max-h-[75vh] flex-col gap-2 overflow-y-auto border-t bg-white p-4 min-[900px]:hidden" : "hidden"}>
        {links}
        {user && (
          <div className="flex items-center justify-between border-t pt-2">
            <span className="flex min-w-0 items-center gap-2 px-3 text-sm font-semibold">
              <Avatar name={user.name} image={user.image} size={28} />
              <span className="truncate">{user.name}</span>
            </span>
            <div>{editProfile}{signOut}</div>
          </div>
        )}
      </nav>
    </header>
  );
}
