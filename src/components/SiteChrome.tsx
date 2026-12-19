"use client";

import { usePathname } from "next/navigation";
import { Navbar, type NavbarUser } from "./Navbar";
import { Footer } from "./Footer";

export function SiteChrome({
  user,
  children,
}: {
  user: NavbarUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) {
    return <>{children}</>;
  }

  const publicPage = pathname === "/" || ["/dashboard", "/explore", "/policy", "/login", "/signup"].includes(pathname)
    || /^\/items\/[^/]+$/.test(pathname);

  return (
    <>
      {publicPage && (
        <div className="bg-emerald-950 px-4 py-1.5 text-center text-[11px] leading-relaxed text-emerald-50 sm:text-xs">
          <strong>Campus Demo Mode</strong> — Simulated local payments only; no real money moves.
        </div>
      )}
      <Navbar user={user} />
      <main className="flex-1">{children}</main>
      <Footer role={user?.role} />
    </>
  );
}
