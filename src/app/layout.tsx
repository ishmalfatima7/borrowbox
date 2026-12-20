import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { maskPublicName } from "@/lib/privacy";
import { SiteChrome } from "@/components/SiteChrome";
import { getCurrentUser } from "@/lib/auth-server";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "BorrowBox @ UVAS — Campus Peer-to-Peer Equipment Rental",
  description:
    "Access Without Ownership — Why buy it when you can borrow it? Peer-to-peer equipment rental marketplace exclusively for UVAS students.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();

  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="flex min-h-screen flex-col bg-slate-50 font-sans text-slate-900 antialiased">
        <SiteChrome user={user && { name: maskPublicName(user.name), image: user.image, role: user.role, department: user.department }}>{children}</SiteChrome>
      </body>
    </html>
  );
}
