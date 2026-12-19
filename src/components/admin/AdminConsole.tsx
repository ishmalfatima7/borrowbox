"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  CalendarRange,
  CreditCard,
  Users,
  Package,
  ClipboardList,
  Download,
  LogOut,
  Menu,
  X,
  AlertTriangle,
  KeyRound,
  RotateCcw,
  Clock,
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  PauseCircle,
  PlayCircle,
  Trash2,
  ExternalLink,
  Loader2,
  TrendingUp,
  Wallet,
  Activity,
  Lock,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { authClient } from "@/lib/auth-client";
import { buildSafeCsv, downloadCsv } from "@/lib/csv";
import { getKarachiToday } from "@/lib/date";
import { formatPkr } from "@/lib/pricing";
import type {
  AdminBookingRow,
  AdminOverviewPayload,
  AdminRangeKey,
} from "@/lib/admin-data";

type AdminTab =
  | "overview"
  | "bookings"
  | "payments"
  | "users"
  | "listings"
  | "audit"
  | "exports";

interface AdminConsoleProps {
  admin: {
    id: string;
    name: string;
    email: string;
  };
  initialData: AdminOverviewPayload;
}

const PIE_COLORS = ["#059669", "#0f766e", "#334155", "#64748b", "#0d9488"];

const STATUS_BADGES: Record<string, string> = {
  requested: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-sky-50 text-sky-800 border-sky-200",
  active: "bg-emerald-50 text-emerald-800 border-emerald-200",
  returned: "bg-slate-100 text-slate-800 border-slate-300",
  cancelled: "bg-slate-100 text-slate-700 border-slate-300",
  declined: "bg-rose-50 text-rose-700 border-rose-200",
  disputed: "bg-rose-100 text-rose-800 border-rose-300",
};

const DEPOSIT_BADGES: Record<string, string> = {
  unpaid: "bg-slate-100 text-slate-600 border-slate-200",
  held: "bg-amber-50 text-amber-800 border-amber-200",
  released: "bg-emerald-50 text-emerald-800 border-emerald-200",
  deducted: "bg-rose-50 text-rose-800 border-rose-200",
};

const RANGE_OPTIONS: Array<{ key: AdminRangeKey; label: string }> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7d" },
  { key: "30d", label: "30d" },
  { key: "all", label: "All Time" },
];

export function AdminConsole({ admin, initialData }: AdminConsoleProps) {
  const router = useRouter();
  const [data, setData] = useState<AdminOverviewPayload>(initialData);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [range, setRange] = useState<AdminRangeKey>(initialData.range);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loadingRange, setLoadingRange] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Chart toggle
  const [barMode, setBarMode] = useState<"category" | "pickup">("category");

  // Ledger filters (shared across Bookings & Payments)
  const [ledgerSearch, setLedgerSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");

  // Users & Listings filters
  const [userSearch, setUserSearch] = useState("");
  const [listingSearch, setListingSearch] = useState("");

  // Booking detail drawer
  const [selectedBooking, setSelectedBooking] =
    useState<AdminBookingRow | null>(null);
  const [disputeResolutionNote, setDisputeResolutionNote] = useState("");

  async function refreshOverview(targetRange: AdminRangeKey = range) {
    setLoadingRange(true);
    try {
      const res = await fetch(`/api/admin/overview?range=${targetRange}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const next: AdminOverviewPayload = await res.json();
        setData(next);
        if (selectedBooking) {
          const updatedSelected = next.bookings.find(
            (b) => b.id === selectedBooking.id
          );
          if (updatedSelected) setSelectedBooking(updatedSelected);
        }
      }
    } finally {
      setLoadingRange(false);
    }
  }

  async function handleRangeChange(nextRange: AdminRangeKey) {
    setRange(nextRange);
    await refreshOverview(nextRange);
  }

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  // Filtered rows
  const filteredBookings = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    return data.bookings.filter((b) => {
      if (activeTab === "payments") {
        // Payments ledger focuses on financial/settled or active payment records, or shows all with payment filter
        if (statusFilter === "all" && b.status === "declined") return false;
      }
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (paymentFilter !== "all" && b.paymentMethod !== paymentFilter)
        return false;
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.itemTitle.toLowerCase().includes(q) ||
        b.renterName.toLowerCase().includes(q) ||
        b.renterRollNumber.toLowerCase().includes(q) ||
        b.ownerName.toLowerCase().includes(q) ||
        b.ownerRollNumber.toLowerCase().includes(q) ||
        (b.paymentReference ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.bookings, activeTab, ledgerSearch, statusFilter, paymentFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return data.users;
    return data.users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.rollNumber.toLowerCase().includes(q) ||
        u.department.toLowerCase().includes(q)
    );
  }, [data.users, userSearch]);

  const filteredListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase();
    if (!q) return data.listings;
    return data.listings.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q) ||
        l.ownerName.toLowerCase().includes(q) ||
        l.ownerRollNumber.toLowerCase().includes(q) ||
        l.campusPickupPoint.toLowerCase().includes(q)
    );
  }, [data.listings, listingSearch]);

  // CSV Export Builders
  function exportBookingsCsv(rows: AdminBookingRow[], prefix = "bookings") {
    const pktDate = getKarachiToday();
    const headers = [
      "Booking ID",
      "Created At (PKT)",
      "Item",
      "Category",
      "Renter Name",
      "Renter Roll No",
      "Owner Name",
      "Owner Roll No",
      "Start Date",
      "End Date",
      "Days",
      "Rental Subtotal (PKR)",
      "Platform Fee 12% (PKR)",
      "Owner Payout (PKR)",
      "Security Deposit (PKR)",
      "Pickup Point",
      "Payment Method",
      "Payment Reference",
      "Payment Status",
      "Deposit Status",
      "Booking Status",
    ];
    const body = rows.map((b) => [
      b.id,
      b.createdAtPkt,
      b.itemTitle,
      b.itemCategory,
      b.renterName,
      b.renterRollNumber,
      b.ownerName,
      b.ownerRollNumber,
      b.startDate,
      b.endDate,
      b.daysCount,
      b.subtotalPkr,
      b.commissionPkr,
      b.ownerPayoutPkr,
      b.depositPkr,
      b.pickupPoint,
      b.paymentMethod,
      b.paymentReference ?? "",
      b.paymentStatus,
      b.depositStatus,
      b.status,
    ]);
    downloadCsv(
      `borrowbox-${prefix}_${pktDate}.csv`,
      buildSafeCsv(headers, body)
    );
  }

  function exportMonthlyFinancialsCsv() {
    const pktDate = getKarachiToday();
    const headers = [
      "Month (YYYY-MM)",
      "Bookings Count",
      "Rental Volume GMV (PKR)",
      "Platform Fees 12% (PKR)",
      "Owner Payouts (PKR)",
      "Deposits Held (PKR)",
      "Deposits Released (PKR)",
    ];
    const body = data.monthlyFinancials.map((m) => [
      m.month,
      m.bookingsCount,
      m.gmvPkr,
      m.platformFeesPkr,
      m.ownerPayoutsPkr,
      m.depositsHeldPkr,
      m.depositsReleasedPkr,
    ]);
    downloadCsv(
      `borrowbox-monthly-summary_${pktDate}.csv`,
      buildSafeCsv(headers, body)
    );
  }

  function exportUsersCsv(rows = filteredUsers) {
    const pktDate = getKarachiToday();
    const headers = [
      "User ID",
      "Full Name",
      "Email",
      "Roll Number",
      "Department",
      "Role",
      "Verified Student",
      "Suspended",
      "Listings Count",
      "Rentals Count",
      "Joined (PKT)",
    ];
    const body = rows.map((u) => [
      u.id,
      u.name,
      u.email,
      u.rollNumber,
      u.department,
      u.role,
      u.isVerifiedStudent,
      u.isSuspended,
      u.listingsCount,
      u.rentalsCount,
      u.createdAtPkt,
    ]);
    downloadCsv(`borrowbox-users_${pktDate}.csv`, buildSafeCsv(headers, body));
  }

  function exportListingsCsv(rows = filteredListings) {
    const pktDate = getKarachiToday();
    const headers = [
      "Item ID",
      "Title",
      "Category",
      "Condition",
      "Daily Rate (PKR)",
      "Deposit (PKR)",
      "Pickup Point",
      "Available",
      "Owner Name",
      "Owner Roll No",
      "Bookings Count",
      "Last Booked",
      "Created (PKT)",
    ];
    const body = rows.map((l) => [
      l.id,
      l.title,
      l.category,
      l.condition,
      l.dailyPricePkr,
      l.depositPkr,
      l.campusPickupPoint,
      l.isAvailable,
      l.ownerName,
      l.ownerRollNumber,
      l.bookingsCount,
      l.lastBookedDate ?? "",
      l.createdAtPkt,
    ]);
    downloadCsv(
      `borrowbox-listings_${pktDate}.csv`,
      buildSafeCsv(headers, body)
    );
  }

  // Moderation Actions
  async function handleDisputeResolve(
    bookingId: string,
    resolution: "release" | "deduct"
  ) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyId(bookingId);
    try {
      const res = await fetch(`/api/admin/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resolution,
          note: disputeResolutionNote.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error ?? "Failed to resolve dispute.");
        return;
      }
      setDisputeResolutionNote("");
      setBannerSuccess(
        resolution === "release"
          ? "Dispute resolved: deposit released to renter."
          : "Dispute resolved: deposit deducted for owner."
      );
      await refreshOverview();
    } catch {
      setBannerError("Network error resolving dispute.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleUserSuspend(
    userId: string,
    nextSuspended: boolean
  ) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isSuspended: nextSuspended }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error ?? "Could not update user status.");
        return;
      }
      setBannerSuccess(
        nextSuspended
          ? "Student account suspended and logged."
          : "Student account unsuspended and logged."
      );
      await refreshOverview();
    } catch {
      setBannerError("Network error updating user.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleItemPause(itemId: string, nextAvailable: boolean) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyId(itemId);
    try {
      const res = await fetch(`/api/admin/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: nextAvailable }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error ?? "Could not update listing status.");
        return;
      }
      setBannerSuccess(
        nextAvailable ? "Listing restored." : "Listing paused by admin."
      );
      await refreshOverview();
    } catch {
      setBannerError("Network error updating listing.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteItem(itemId: string, title: string) {
    if (
      !window.confirm(
        `Remove listing "${title}" permanently? This action is recorded in the admin audit log.`
      )
    ) {
      return;
    }
    setBannerError(null);
    setBannerSuccess(null);
    setBusyId(itemId);
    try {
      const res = await fetch(`/api/admin/items/${itemId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerError(json.error ?? "Could not delete listing.");
        return;
      }
      setBannerSuccess(`Removed listing "${title}" and logged action.`);
      await refreshOverview();
    } catch {
      setBannerError("Network error deleting listing.");
    } finally {
      setBusyId(null);
    }
  }

  const navItems: Array<{
    key: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { key: "overview", label: "Overview", icon: LayoutDashboard },
    {
      key: "bookings",
      label: "Bookings",
      icon: CalendarRange,
      badge: data.attention.openDisputesCount || undefined,
    },
    { key: "payments", label: "Payments", icon: CreditCard },
    { key: "users", label: "Users", icon: Users },
    { key: "listings", label: "Listings", icon: Package },
    { key: "audit", label: "Audit Log", icon: ClipboardList },
    { key: "exports", label: "Exports", icon: Download },
  ];

  const barChartData =
    barMode === "category" ? data.charts.byCategory : data.charts.byPickupPoint;

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-slate-900 text-slate-100 lg:flex">
        <div className="p-5">
          <div className="flex items-center gap-2.5 border-b border-slate-800 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold tracking-tight text-white">
                BorrowBox Admin
              </p>
              <p className="text-[11px] text-emerald-300">
                UVAS Supervision Console
              </p>
            </div>
          </div>

          <nav className="mt-5 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-800 p-4">
          <div className="mb-3 rounded-xl bg-slate-800/80 px-3 py-2.5 text-xs">
            <p className="truncate font-bold text-white">{admin.name}</p>
            <p className="truncate text-[11px] text-slate-400">{admin.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-rose-600 hover:border-rose-600 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col justify-between bg-slate-900 p-5 text-slate-100">
            <div>
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <span className="text-sm font-extrabold text-white">
                  BorrowBox Admin
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  className="rounded-lg p-1 text-slate-400 hover:text-white"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-4 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.key);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold ${
                        active
                          ? "bg-emerald-600 text-white"
                          : "text-slate-300 hover:bg-slate-800"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-extrabold capitalize text-slate-900 sm:text-lg">
                {activeTab === "audit" ? "Audit Log" : activeTab}
              </h1>
              <p className="text-[11px] text-slate-500">
                PKT Date: {data.todayPkt} • Read/Moderate Supervision
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date Range Filter */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={loadingRange}
                  onClick={() => handleRangeChange(opt.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    range === opt.key
                      ? "bg-emerald-700 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
              Campus Demo Data
            </span>

            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Admin: {admin.name}
            </span>
          </div>
        </header>

        <main className="flex-1 space-y-6 p-4 sm:p-6">
          {bannerError && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              <span>{bannerError}</span>
              <button
                type="button"
                onClick={() => setBannerError(null)}
                className="font-bold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {bannerSuccess && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
              <span>{bannerSuccess}</span>
              <button
                type="button"
                onClick={() => setBannerSuccess(null)}
                className="font-bold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Needs Attention Strip */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Needs Attention
                </p>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("disputed");
                      setActiveTab("bookings");
                    }}
                    className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-left transition hover:bg-rose-100/70"
                  >
                    <div className="flex items-center gap-2.5">
                      <AlertTriangle className="h-4 w-4 text-rose-600" />
                      <span className="text-xs font-semibold text-rose-900">
                        Open Disputes
                      </span>
                    </div>
                    <span className="text-base font-extrabold tabular-nums text-rose-800">
                      {data.attention.openDisputesCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("approved");
                      setActiveTab("bookings");
                    }}
                    className="flex items-center justify-between rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-left transition hover:bg-sky-100/70"
                  >
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="h-4 w-4 text-sky-600" />
                      <span className="text-xs font-semibold text-sky-900">
                        Awaiting PIN Handover
                      </span>
                    </div>
                    <span className="text-base font-extrabold tabular-nums text-sky-800">
                      {data.attention.awaitingPinHandoverCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("active");
                      setActiveTab("bookings");
                    }}
                    className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-left transition hover:bg-emerald-100/70"
                  >
                    <div className="flex items-center gap-2.5">
                      <RotateCcw className="h-4 w-4 text-emerald-700" />
                      <span className="text-xs font-semibold text-emerald-950">
                        Active Awaiting Return
                      </span>
                    </div>
                    <span className="text-base font-extrabold tabular-nums text-emerald-800">
                      {data.attention.awaitingReturnCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("listings")}
                    className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-left transition hover:bg-amber-100/70"
                  >
                    <div className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 text-amber-600" />
                      <span className="text-xs font-semibold text-amber-900">
                        Dormant Listings (30d)
                      </span>
                    </div>
                    <span className="text-base font-extrabold tabular-nums text-amber-800">
                      {data.attention.dormantListingsCount}
                    </span>
                  </button>
                </div>
              </div>

              {/* 4 Executive KPI Cards */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Rental Volume (GMV)</span>
                    <TrendingUp className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
                    {formatPkr(data.kpis.gmvPkr)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Confirmed, active &amp; returned rentals
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
                    <span>Platform Fees Earned (12%)</span>
                    <Wallet className="h-4 w-4 text-emerald-700" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums text-emerald-950">
                    {formatPkr(data.kpis.platformFeesPkr)}
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-700">
                    Net platform commission share
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Active Rentals</span>
                    <Activity className="h-4 w-4 text-emerald-600" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
                    {data.kpis.activeRentalsCount}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    +{" "}
                    <span className="font-semibold tabular-nums text-amber-700">
                      {data.kpis.pendingRequestsCount}
                    </span>{" "}
                    pending requests
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Escrow Deposits Held</span>
                    <Lock className="h-4 w-4 text-slate-600" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
                    {formatPkr(data.kpis.escrowHeldPkr)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Currently held refundable deposits
                  </p>
                </div>
              </div>

              {/* Marketplace Health Row */}
              <div className="grid gap-4 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-medium text-slate-500">
                    Verified UVAS Students
                  </p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
                    {data.health.verifiedStudentsCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-medium text-slate-500">
                    Active Campus Listings
                  </p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums text-slate-900">
                    {data.health.activeListingsCount}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-medium text-slate-500">
                    Repeat Renter Rate
                  </p>
                  <p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-700">
                    {data.health.repeatRenterRatePct}%
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-medium text-slate-500">
                    Booking Funnel
                  </p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums text-slate-800">
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">
                      Req {data.health.funnel.requested}
                    </span>
                    →
                    <span className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-800">
                      App {data.health.funnel.approved}
                    </span>
                    →
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">
                      Act {data.health.funnel.active}
                    </span>
                    →
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">
                      Ret {data.health.funnel.returned}
                    </span>
                  </p>
                </div>
              </div>

              {/* 3 Recharts Charts */}
              <div className="grid gap-6 xl:grid-cols-3">
                {/* Chart 1: Area Chart */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-1">
                  <h2 className="text-sm font-bold text-slate-900">
                    Bookings &amp; 12% Commission by Day
                  </h2>
                  <p className="text-xs text-slate-500">
                    Daily PKT rental activity
                  </p>
                  <div className="mt-4 h-64">
                    {data.charts.byDay.length === 0 ? (
                      <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                        No bookings in this period
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data.charts.byDay}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                          />
                          <XAxis
                            dataKey="date"
                            tick={{ fontSize: 10, fill: "#64748b" }}
                          />
                          <YAxis tick={{ fontSize: 10, fill: "#64748b" }} />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="commissionPkr"
                            name="Commission (PKR)"
                            stroke="#059669"
                            fill="#a7f3d0"
                            strokeWidth={2}
                          />
                          <Area
                            type="monotone"
                            dataKey="bookings"
                            name="Bookings"
                            stroke="#334155"
                            fill="#cbd5e1"
                            strokeWidth={1.5}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                {/* Chart 2: Bar Chart (Category / Pickup Hotspot toggleable) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        {barMode === "category"
                          ? "Rentals by Category"
                          : "UVAS Pickup Hotspots"}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Volume distribution
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setBarMode("category")}
                        className={`rounded-md px-2 py-1 ${
                          barMode === "category"
                            ? "bg-emerald-700 text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Category
                      </button>
                      <button
                        type="button"
                        onClick={() => setBarMode("pickup")}
                        className={`rounded-md px-2 py-1 ${
                          barMode === "pickup"
                            ? "bg-emerald-700 text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Hotspot
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 h-64">
                    {barChartData.length === 0 ? (
                      <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                        No bookings in this period
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={barChartData}>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#e2e8f0"
                          />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 10, fill: "#64748b" }}
                            interval={0}
                            angle={-12}
                            textAnchor="end"
                            height={48}
                          />
                          <YAxis
                            allowDecimals={false}
                            tick={{ fontSize: 10, fill: "#64748b" }}
                          />
                          <Tooltip />
                          <Bar
                            dataKey="count"
                            name="Bookings"
                            fill="#059669"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                {/* Chart 3: Payment Method Donut */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-1">
                  <h2 className="text-sm font-bold text-slate-900">
                    Payment Method Mix
                  </h2>
                  <p className="text-xs text-slate-500">
                    Cash, Easypaisa, JazzCash &amp; Raast
                  </p>
                  <div className="mt-4 h-64">
                    {data.charts.paymentMix.length === 0 ? (
                      <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">
                        No bookings in this period
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={data.charts.paymentMix}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={78}
                            paddingAngle={3}
                          >
                            {data.charts.paymentMix.map((entry, idx) => (
                              <Cell
                                key={entry.name}
                                fill={PIE_COLORS[idx % PIE_COLORS.length]}
                              />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* BOOKINGS & PAYMENTS LEDGER */}
          {(activeTab === "bookings" || activeTab === "payments") && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="admin-ledger-search"
                      name="ledgerSearch"
                      type="search"
                      autoComplete="off"
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      placeholder="Search item, student, roll #, txn ref..."
                      className="w-64 rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <select
                    id="admin-status-filter"
                    name="statusFilter"
                    autoComplete="off"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    <option value="all">All Statuses</option>
                    <option value="requested">Requested</option>
                    <option value="approved">Approved</option>
                    <option value="active">Active</option>
                    <option value="returned">Returned</option>
                    <option value="declined">Declined</option>
                    <option value="cancelled">Cancelled</option>
                    <option value="disputed">Disputed</option>
                  </select>

                  <select
                    id="admin-payment-filter"
                    name="paymentFilter"
                    autoComplete="off"
                    value={paymentFilter}
                    onChange={(e) => setPaymentFilter(e.target.value)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    <option value="all">All Payment Methods</option>
                    <option value="Cash on Campus Handover">
                      Cash on Campus Handover
                    </option>
                    <option value="Easypaisa">Easypaisa</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="Raast / Bank Transfer">
                      Raast / Bank Transfer
                    </option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    exportBookingsCsv(
                      filteredBookings,
                      activeTab === "payments" ? "payments" : "bookings"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV ({filteredBookings.length} rows)
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="max-h-[600px] overflow-x-auto overflow-y-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Booking ID</th>
                        <th className="px-4 py-3">Date (PKT)</th>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Renter</th>
                        <th className="px-4 py-3">Owner</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">
                          Rental / 12% Fee / Deposit
                        </th>
                        <th className="px-4 py-3">Method &amp; Deposit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredBookings.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="px-4 py-10 text-center text-slate-500"
                          >
                            No bookings match the selected filters.
                          </td>
                        </tr>
                      ) : (
                        filteredBookings.map((b) => (
                          <tr
                            key={b.id}
                            onClick={() => {
                              setSelectedBooking(b);
                              setDisputeResolutionNote("");
                            }}
                            className="cursor-pointer transition hover:bg-emerald-50/40"
                          >
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-700">
                              {b.id.slice(0, 12)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                              {b.createdAtPkt}
                            </td>
                            <td className="max-w-[180px] truncate px-4 py-3 font-semibold text-slate-900">
                              {b.itemTitle}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-800">
                                {b.renterName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {b.renterRollNumber}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-800">
                                {b.ownerName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {b.ownerRollNumber}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                                  STATUS_BADGES[b.status] ??
                                  "bg-slate-100 text-slate-700 border-slate-200"
                                }`}
                              >
                                {b.status}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                              <p className="font-bold text-slate-900">
                                {formatPkr(b.subtotalPkr)}
                              </p>
                              <p className="text-[11px] text-emerald-700">
                                Fee {formatPkr(b.commissionPkr)} • Dep{" "}
                                {formatPkr(b.depositPkr)}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="truncate text-[11px] font-medium text-slate-700">
                                {b.paymentMethod === "Cash on Campus Handover"
                                  ? "Cash"
                                  : b.paymentMethod}
                              </p>
                              <span
                                className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                                  DEPOSIT_BADGES[b.depositStatus] ??
                                  "bg-slate-100 text-slate-600 border-slate-200"
                                }`}
                              >
                                Dep: {b.depositStatus}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* USERS TAB */}
          {activeTab === "users" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="admin-users-search"
                    name="userSearch"
                    type="search"
                    autoComplete="off"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search student name, email, roll #..."
                    className="w-72 rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => exportUsersCsv(filteredUsers)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV ({filteredUsers.length} rows)
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Roll # / Dept</th>
                        <th className="px-4 py-3">Verified</th>
                        <th className="px-4 py-3 text-right">
                          Listings / Rentals
                        </th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">{u.name}</p>
                            <p className="text-[11px] uppercase text-slate-400">
                              {u.role}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{u.email}</td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-800">
                              {u.rollNumber || "—"}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {u.department}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            {u.isVerifiedStudent ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                Unverified
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                            {u.listingsCount} / {u.rentalsCount}
                          </td>
                          <td className="px-4 py-3">
                            {u.isSuspended ? (
                              <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                                Suspended
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                Active
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {u.role === "admin" ? (
                              <span className="text-[11px] font-medium text-slate-400">
                                Protected
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() =>
                                  handleToggleUserSuspend(u.id, !u.isSuspended)
                                }
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                                  u.isSuspended
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                    : "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                }`}
                              >
                                {busyId === u.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : u.isSuspended ? (
                                  "Unsuspend"
                                ) : (
                                  "Suspend"
                                )}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* LISTINGS TAB (Supervision Only — NO Add/Create Item button) */}
          {activeTab === "listings" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="admin-listings-search"
                    name="listingSearch"
                    type="search"
                    autoComplete="off"
                    value={listingSearch}
                    onChange={(e) => setListingSearch(e.target.value)}
                    placeholder="Search title, category, owner, pickup..."
                    className="w-72 rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => exportListingsCsv(filteredListings)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV ({filteredListings.length} rows)
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Listing</th>
                        <th className="px-4 py-3">Owner</th>
                        <th className="px-4 py-3 text-right">Daily Rate</th>
                        <th className="px-4 py-3 text-right">Bookings</th>
                        <th className="px-4 py-3">Availability</th>
                        <th className="px-4 py-3 text-right">Moderation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredListings.map((l) => (
                        <tr key={l.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-bold text-slate-900">
                              {l.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {l.category} • {l.campusPickupPoint}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-800">
                              {l.ownerName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {l.ownerRollNumber} • {l.ownerEmail}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                            {formatPkr(l.dailyPricePkr)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                            {l.bookingsCount}
                            {l.isDormant30d && (
                              <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Dormant
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {l.isAvailable ? (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                Active
                              </span>
                            ) : (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                                Paused
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === l.id}
                                onClick={() =>
                                  handleToggleItemPause(l.id, !l.isAvailable)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                              >
                                {l.isAvailable ? (
                                  <>
                                    <PauseCircle className="h-3.5 w-3.5" />{" "}
                                    Pause
                                  </>
                                ) : (
                                  <>
                                    <PlayCircle className="h-3.5 w-3.5" />{" "}
                                    Restore
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === l.id}
                                onClick={() => handleDeleteItem(l.id, l.title)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* AUDIT LOG TAB */}
          {activeTab === "audit" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-4">
                <h2 className="text-sm font-bold text-slate-900">
                  Admin Moderation Audit Log
                </h2>
                <p className="text-xs text-slate-500">
                  Every user suspension, listing moderation, and dispute
                  resolution is permanently recorded.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Timestamp (PKT)</th>
                      <th className="px-4 py-3">Admin</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Target</th>
                      <th className="px-4 py-3">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.auditLogs.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-slate-500"
                        >
                          No admin moderation actions recorded yet.
                        </td>
                      </tr>
                    ) : (
                      data.auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                            {log.createdAtPkt}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-800">
                              {log.adminName}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {log.adminEmail}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                              {log.action}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                            {log.targetType}:{log.targetId.slice(0, 12)}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {log.details ?? "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* EXPORTS TAB */}
          {activeTab === "exports" && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  Filtered Bookings &amp; Payments CSV
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Downloads the currently scoped ledger ({filteredBookings.length}{" "}
                  rows) with raw PKR numbers ready for Excel SUM formulas.
                </p>
                <button
                  type="button"
                  onClick={() => exportBookingsCsv(filteredBookings, "bookings")}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-4 w-4" />
                  Download Bookings CSV ({filteredBookings.length} rows)
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  Monthly Financial Summary CSV
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Aggregated by month: GMV, 12% platform fees, owner payouts,
                  deposits held, and deposits released ({data.monthlyFinancials.length}{" "}
                  months).
                </p>
                <button
                  type="button"
                  onClick={exportMonthlyFinancialsCsv}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-4 w-4" />
                  Download Monthly Summary CSV
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  UVAS Users CSV
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Verified status, roll numbers, departments, suspension state,
                  and listing/rental counts ({data.users.length} users).
                </p>
                <button
                  type="button"
                  onClick={() => exportUsersCsv(data.users)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-4 w-4" />
                  Download UVAS Users CSV
                </button>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900">
                  Campus Listings CSV
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  All listed campus gear with rates, deposits, pickup spots,
                  owner details, and booking counts ({data.listings.length}{" "}
                  items).
                </p>
                <button
                  type="button"
                  onClick={() => exportListingsCsv(data.listings)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-4 w-4" />
                  Download Listings CSV
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Right-Side Booking Detail Drawer */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs">
          <div
            className="flex-1"
            onClick={() => setSelectedBooking(null)}
          />
          <div className="relative h-full w-full max-w-md overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-[11px] text-slate-500">
                  {selectedBooking.id}
                </p>
                <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                  {selectedBooking.itemTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-xs">
              <div className="flex flex-wrap gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-semibold capitalize ${
                    STATUS_BADGES[selectedBooking.status] ??
                    "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  Status: {selectedBooking.status}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-semibold capitalize ${
                    DEPOSIT_BADGES[selectedBooking.depositStatus] ??
                    "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  Deposit: {selectedBooking.depositStatus}
                </span>
              </div>

              {/* Lifecycle Timeline */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-2.5 font-bold text-slate-800">
                  Booking Lifecycle Timeline
                </p>
                <ol className="space-y-2 text-[11px]">
                  <li className="flex justify-between">
                    <span className="font-semibold text-slate-700">
                      1. Requested
                    </span>
                    <span className="text-slate-500">
                      {selectedBooking.createdAtPkt}
                    </span>
                  </li>
                  <li className="flex justify-between">
                    <span className="font-semibold text-slate-700">
                      2. Approved / PIN
                    </span>
                    <span className="text-slate-500">
                      {selectedBooking.pickupPin
                        ? `PIN ${selectedBooking.pickupPin}`
                        : selectedBooking.status === "requested" ||
                          ["declined", "cancelled"].includes(selectedBooking.status)
                        ? "Pending / N/A"
                        : "Confirmed"}
                    </span>
                  </li>
                  <li className="flex justify-between">
                    <span className="font-semibold text-slate-700">
                      3. Handed Over
                    </span>
                    <span className="text-slate-500">
                      {selectedBooking.handedOverAt ??
                        (selectedBooking.status === "active" ||
                        selectedBooking.status === "returned"
                          ? "Active on campus"
                          : "—")}
                    </span>
                  </li>
                  <li className="flex justify-between">
                    <span className="font-semibold text-slate-700">
                      4. Returned
                    </span>
                    <span className="text-slate-500">
                      {selectedBooking.returnedAt ??
                        (selectedBooking.status === "returned"
                          ? "Confirmed"
                          : "—")}
                    </span>
                  </li>
                  <li className="flex justify-between border-t border-slate-200 pt-2">
                    <span className="font-bold text-slate-800">
                      5. Deposit Status
                    </span>
                    <span className="font-bold capitalize text-emerald-700">
                      {selectedBooking.depositStatus}
                    </span>
                  </li>
                </ol>
              </div>

              {/* Parties & Pickup */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                <p>
                  <strong>Renter:</strong> {selectedBooking.renterName} (
                  {selectedBooking.renterRollNumber})
                </p>
                <p>
                  <strong>Owner:</strong> {selectedBooking.ownerName} (
                  {selectedBooking.ownerRollNumber})
                </p>
                <p>
                  <strong>Dates:</strong> {selectedBooking.startDate} →{" "}
                  {selectedBooking.endDate} ({selectedBooking.daysCount} days)
                </p>
                <p>
                  <strong>Campus Pickup:</strong> {selectedBooking.pickupPoint}
                </p>
                <p>
                  <strong>Payment:</strong> {selectedBooking.paymentMethod} (
                  {selectedBooking.paymentStatus})
                  {selectedBooking.paymentReference
                    ? ` • Ref: ${selectedBooking.paymentReference}`
                    : ""}
                </p>
              </div>

              {/* Financials */}
              <div className="space-y-1.5 rounded-xl border border-slate-200 p-4 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-600">Rental Subtotal</span>
                  <span className="font-bold">
                    {formatPkr(selectedBooking.subtotalPkr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Platform Fee (12%)</span>
                  <span className="font-semibold text-emerald-700">
                    {formatPkr(selectedBooking.commissionPkr)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Owner Payout (88%)</span>
                  <span className="font-semibold">
                    {formatPkr(selectedBooking.ownerPayoutPkr)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1.5">
                  <span className="text-slate-600">Security Deposit</span>
                  <span className="font-bold">
                    {formatPkr(selectedBooking.depositPkr)}
                  </span>
                </div>
              </div>

              {/* Receipt Preview */}
              {selectedBooking.paymentReceiptUrl && (
                <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      Payment Receipt
                    </span>
                    <a
                      href={selectedBooking.paymentReceiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                    >
                      Open Full <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <a
                    href={selectedBooking.paymentReceiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-xl border border-slate-200"
                  >
                    <Image
                      src={selectedBooking.paymentReceiptUrl}
                      alt="Payment receipt upload"
                      width={400}
                      height={240}
                      className="h-40 w-full object-cover"
                    />
                  </a>
                </div>
              )}

              {/* Dispute Note & Resolution */}
              {selectedBooking.disputeNote && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900">
                  <p className="font-bold">Dispute Note</p>
                  <p className="mt-1">{selectedBooking.disputeNote}</p>
                </div>
              )}

              {selectedBooking.status === "disputed" && selectedBooking.depositStatus === "held" && (
                <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
                  <p className="font-bold text-rose-900">
                    Admin Dispute Resolution
                  </p>
                  <textarea
                    id="admin-dispute-resolution-note"
                    name="disputeResolutionNote"
                    rows={2}
                    autoComplete="off"
                    value={disputeResolutionNote}
                    onChange={(e) => setDisputeResolutionNote(e.target.value)}
                    placeholder="Optional admin resolution note..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={busyId === selectedBooking.id}
                      onClick={() =>
                        handleDisputeResolve(selectedBooking.id, "release")
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Release Deposit to Renter
                    </button>
                    <button
                      type="button"
                      disabled={busyId === selectedBooking.id}
                      onClick={() =>
                        handleDisputeResolve(selectedBooking.id, "deduct")
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Deduct Deposit for Owner
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
