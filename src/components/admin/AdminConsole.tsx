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
import { HandoverChatLog } from "@/components/BookingChatDrawer";
import { BookingLedger, PaymentSummary } from "./BookingLedger";
import { OverviewCharts } from "./OverviewCharts";
import { OverlayPresence } from "@/components/OverlayPresence";
import { ConfirmAction } from "@/components/ConfirmAction";
import { bookingRef, depositLabel, formatDay } from "@/lib/booking";
import { countLabel, filterLedger, filterListings, filterUsers, type ReportName } from "@/lib/ledger";
import { authClient } from "@/lib/auth-client";
import { downloadCsv } from "@/lib/csv";
import { formatPkr } from "@/lib/pricing";
import type {
  AdminBookingRow,
  AdminOverviewPayload,
  AdminRangeKey,
} from "@/lib/admin-data";

const defaults = { status: "all", method: "all", search: "", deposit: "all" };

function openDrawer(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  dialog.showModal();
  return () => dialog.close();
}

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


  const [exporting, setExporting] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    action: "Suspend" | "Pause" | "Remove"; id: string; title: string;
  } | null>(null);

  const [bookingFilters, setBookingFilters] = useState(defaults);
  const [paymentFilters, setPaymentFilters] = useState(defaults);
  const payments = activeTab === "payments";
  const filters = payments ? paymentFilters : bookingFilters;
  const setFilters = payments ? setPaymentFilters : setBookingFilters;
  const { status: statusFilter, method: paymentFilter, search: ledgerSearch, deposit: depositFilter } = filters;
  const scoped = data.range !== "all" || Object.keys(defaults).some(key =>
    bookingFilters[key as keyof typeof defaults] !== defaults[key as keyof typeof defaults]);

  function navigate(tab: AdminTab) {
    if (tab === "bookings") setBookingFilters(prev => ({ ...prev, status: "all" }));
    if (tab === "payments") setPaymentFilters(prev => ({ ...prev, status: "all" }));
    setActiveTab(tab);
  }

  function resetFilters() {
    setFilters(defaults);
    if (range !== "all") void handleRangeChange("all");
  }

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
        setRange(next.range);
        setData(next);
        if (selectedBooking) {
          const updatedSelected = next.bookings.find(
            (b) => b.id === selectedBooking.id
          );
          if (updatedSelected) setSelectedBooking(updatedSelected);
        }
      } else {
        setBannerError("Could not refresh the console. Showing the previous data.");
      }
    } catch {
      setBannerError("Connection lost. Showing the previous data.");
    } finally {
      setLoadingRange(false);
    }
  }

  async function handleRangeChange(nextRange: AdminRangeKey) {
    await refreshOverview(nextRange);
  }

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  const filteredBookings = useMemo(() => filterLedger(data.bookings, filters), [data.bookings, filters]);
  const filteredUsers = useMemo(() => filterUsers(data.users, userSearch), [data.users, userSearch]);
  const filteredListings = useMemo(() => filterListings(data.listings, listingSearch), [data.listings, listingSearch]);

  async function exportReport(name: ReportName, search = "") {
    if (exporting || loadingRange) return;
    setExporting(true);
    setBannerError(null);
    try {
      const ledger = name === "bookings" || name === "payments";
      const response = await fetch("/api/admin/audit-export", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, ...(ledger ? { ...filters, range: data.range } : { search }) }),
      });
      if (!response.ok || !response.headers.get("Content-Type")?.includes("text/csv")) {
        setBannerError("Export unavailable. Check your admin session and try again.");
        return;
      }
      // Response.text strips the UTF-8 BOM. Restore it for spreadsheet readers.
      downloadCsv(`borrowbox-${name}_${data.todayPkt}.csv`, "\uFEFF" + await response.text());
      await refreshOverview();
    } catch {
      setBannerError("Could not complete the CSV export or refresh the audit log.");
    } finally {
      setExporting(false);
    }
  }

  const scope = [
    RANGE_OPTIONS.find(option => option.key === data.range)?.label,
    statusFilter === "all" ? "All statuses" : statusFilter,
    paymentFilter === "all" ? "All methods" : paymentFilter,
    depositFilter === "all" ? "" : depositFilter,
    ledgerSearch.trim(),
  ].filter(Boolean).join(" · ");

  const reports: { name: ReportName; title: string; description: string; count: number }[] = [
    { name: "bookings", title: "Filtered Bookings CSV", description: "Scope: " + scope, count: filteredBookings.length },
    { name: "monthly", title: "Monthly Financial Summary CSV",
      description: countLabel(data.monthlyFinancials.length, "month") + " · All request months, earned and pending commission, owner earnings and deposits.",
      count: data.monthlyFinancials.length },
    { name: "users", title: "User Accounts CSV",
      description: countLabel(data.users.length, "account") + " · Contains student PII", count: data.users.length },
    { name: "listings", title: "Campus Listings CSV",
      description: countLabel(data.listings.length, "item") + " · Prices, pickup points, owners and availability.", count: data.listings.length },
    { name: "audit", title: "Admin Audit Log CSV",
      description: "All actions through the last refresh, with PKT timestamps, admin emails and reasons.", count: data.auditLogs.length },
  ];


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

  async function moderate(action: "Suspend" | "Unsuspend" | "Pause" | "Restore" | "Remove", id: string, reason?: string) {
    const account = action === "Suspend" || action === "Unsuspend";
    const remove = action === "Remove";
    setBusyId(id);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const res = await fetch(`/api/admin/${account ? "users" : "items"}/${id}`, {
        method: remove ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(account ? { isSuspended: action === "Suspend", reason }
          : remove ? { reason } : { isAvailable: action === "Restore", reason }),
      });
      if (!res.ok) {
        const result = await res.json();
        setBannerError(result.error || "Unable to moderate this record.");
        return;
      }
      setConfirmation(null);
      setBannerSuccess(action + " completed and recorded in the audit log.");
      await refreshOverview();
    } catch {
      setBannerError("Could not complete the request. Refresh before retrying.");
    } finally {
      setBusyId(null);
    }
  }

  function requestReason(action: "Suspend" | "Pause" | "Remove", id: string, title: string) {
    setBannerError(null);
    setConfirmation({ action, id, title });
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

  function viewBookings(status: string) {
    setBookingFilters({ ...defaults, status });
    setActiveTab("bookings");
    if (range !== "all") void handleRangeChange("all");
  }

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
                  onClick={() => navigate(item.key)}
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
                        navigate(item.key);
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
                {formatDay(data.todayPkt)} PKT · Supervision &amp; moderation
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!(["users", "listings", "audit"] as AdminTab[]).includes(activeTab) && (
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
            </div>)}

            <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
              Campus Demo Data
            </span>

            <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Admin
            </span>
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-x-hidden space-y-6 p-4 sm:p-6">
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
                      viewBookings("disputed");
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
                      viewBookings("approved");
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
                      viewBookings("active");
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
                    Confirmed &amp; returned rentals (excl. deposits)
                  </p>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
                    <span>Platform Commission Earned (12%)</span>
                    <Wallet className="h-4 w-4 text-emerald-700" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums text-emerald-950">
                    {formatPkr(data.kpis.earnedPkr)}
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-700">
                    Pending commission: {formatPkr(data.kpis.pendingPkr)}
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
                    pending {data.kpis.pendingRequestsCount === 1 ? "request" : "requests"}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span>Tracked Deposits Held</span>
                    <Lock className="h-4 w-4 text-slate-600" />
                  </div>
                  <p className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
                    {formatPkr(data.kpis.depositsHeldPkr)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Simulated ledger · Cash deposits collected at handover
                  </p>
                </div>
              </div>

              {/* Marketplace Health Row */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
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
                <div className="min-w-0 rounded-2xl border bg-white p-4 shadow-sm sm:col-span-2">
                  <h2 className="text-xs font-semibold text-slate-600">Bookings by Status</h2>
                  <div className="mt-2 grid grid-cols-4 gap-1 text-center text-[10px] sm:text-xs">
                    {Object.entries(data.health.funnel).map(([status, value]) => (
                      <div key={status} className="rounded-lg bg-slate-50 py-1.5 capitalize text-slate-600">
                        {status}<strong className="block text-lg tabular-nums text-slate-900">{value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <OverviewCharts charts={data.charts} />
            </div>
          )}

          {/* BOOKINGS & PAYMENTS LEDGER */}
          {(activeTab === "bookings" || activeTab === "payments") && (
            <div className="space-y-4">
              {activeTab === "payments" && <PaymentSummary rows={filteredBookings} />}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3 [&_select]:max-w-full">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="admin-ledger-search"
                      name="ledgerSearch"
                      type="search"
                      autoComplete="off"
                      value={ledgerSearch}
                      onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                      placeholder="Item, student, roll # or reference"
                      className="w-full max-w-full rounded-xl sm:w-64 border border-slate-300 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <select
                    aria-label="Booking status" id="admin-status-filter"
                    name="statusFilter"
                    autoComplete="off"
                    value={statusFilter}
                    onChange={(e) => setFilters({ ...filters, status: e.target.value })}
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
                    aria-label="Payment method" id="admin-payment-filter"
                    name="paymentFilter"
                    autoComplete="off"
                    value={paymentFilter}
                    onChange={(e) => setFilters({ ...filters, method: e.target.value })}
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
                  {(activeTab === "payments" || depositFilter !== "all") && (
                    <select aria-label="Deposit Status" value={depositFilter}
                      onChange={e => setFilters({ ...filters, deposit: e.target.value })}
                      className="rounded-xl border bg-white px-3 py-2 text-xs font-medium">
                      <option value="all">All deposit statuses</option>
                      {["Unpaid", "Due at Handover", "Held", "Released", "Disputed", "Deducted"].map(label => (
                        <option key={label}>{label}</option>
                      ))}
                    </select>
                  )}
                </div>

                <button
                  type="button"
                  disabled={exporting || loadingRange}
                  onClick={() => exportReport(activeTab === "payments" ? "payments" : "bookings")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV ({countLabel(filteredBookings.length, "row")})
                </button>
              </div>

              <BookingLedger reset={resetFilters} rows={filteredBookings} payments={activeTab === "payments"}
                inspect={booking => { setDisputeResolutionNote(""); setSelectedBooking(booking); }} />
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
                  disabled={exporting || loadingRange} onClick={() => exportReport("users", userSearch)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV ({countLabel(filteredUsers.length, "row")})
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="w-full overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Account</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Roll # / Dept / Program</th>
                        <th className="px-4 py-3">UVAS Verification</th>
                        <th className="px-4 py-3 text-right">
                          Listings / Rentals
                        </th>
                        <th className="px-4 py-3">Account Status</th>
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
                            {u.degreeProgram && <p className="mt-1 text-[11px] text-slate-600">{u.degreeProgram}</p>}
                          </td>
                          <td className="px-4 py-3">
                            {u.role === "admin" ? "N/A (Admin)" : u.isVerifiedStudent ? (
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
                            {u.role === "student" && !u.isVerifiedStudent && (
                              <span className="mt-1 block text-[11px] text-slate-500">Verify email to list or borrow</span>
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
                                title={u.hasProtectedBooking && !u.isSuspended ? "Resolve approved or active rentals and open disputes first." : undefined}
                                disabled={busyId === u.id || (!u.isSuspended && u.hasProtectedBooking)}
                                onClick={() => u.isSuspended ? moderate("Unsuspend", u.id) : requestReason("Suspend", u.id, u.name)}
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
                  disabled={exporting || loadingRange} onClick={() => exportReport("listings", listingSearch)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV ({countLabel(filteredListings.length, "row")})
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="w-full overflow-x-auto">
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
                              {l.ownerRollNumber}
                              <span className="block">{l.ownerEmail}</span>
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
                                onClick={() => l.isAvailable ? requestReason("Pause", l.id, l.title) : moderate("Restore", l.id)}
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
                                title={l.hasProtectedBooking ? "Resolve approved or active rentals and open disputes first." : undefined}
                                disabled={busyId === l.id || l.hasProtectedBooking}
                                onClick={() => requestReason("Remove", l.id, l.title)}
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
                  Admin Activity Audit Log
                </h2>
                <p className="text-xs text-slate-500">
                  Every moderation action, dispute resolution, and CSV data export is permanently recorded.
                </p>
              </div>
              <div className="w-full overflow-x-auto">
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
                            {log.targetType}:{log.targetType === "booking" ? bookingRef(log.targetId) : log.targetId}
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

          {activeTab === "exports" && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {reports.map(report => (
                <section key={report.name} className="flex flex-col gap-3 rounded-2xl border bg-white p-5 shadow-sm">
                  <h2 className="font-bold">{report.title}</h2>
                  <p className="flex-1 break-words text-sm leading-relaxed text-slate-600">{report.description}</p>
                  {report.name === "bookings" && scoped && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 text-xs text-amber-900">
                      <strong>Filters active</strong>
                      <button type="button" onClick={resetFilters} className="min-h-11 font-bold underline">Reset filters</button>
                    </div>
                  )}
                  {report.name === "monthly" && (
                    <p className="text-xs font-semibold text-amber-800">Simulated ledger — no real money transfers</p>
                  )}
                  <p className="text-xs text-slate-500">UTF-8 CSV · Raw PKR numbers</p>
                  <button type="button" disabled={exporting || loadingRange} onClick={() => exportReport(report.name)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 text-sm font-semibold text-white disabled:opacity-50">
                    <Download size={16} /> Download CSV ({countLabel(report.count, "row")})
                  </button>
                </section>
              ))}
            </div>
          )}
          <OverlayPresence>
            {confirmation && (
              <ConfirmAction title={confirmation.action + " " + (confirmation.action === "Suspend" ? "account?" : "listing?")}
                message={confirmation.title + (confirmation.action === "Remove"
                  ? " and its booking and review history will be permanently removed." : " · This action will be logged.")}
                action={confirmation.action} needsReason busy={busyId !== null} error={bannerError}
                onCancel={() => { setConfirmation(null); setBannerError(null); }}
                onConfirm={reason => moderate(confirmation.action, confirmation.id, reason)} />
            )}
          </OverlayPresence>
        </main>
      </div>

      {/* Right-Side Booking Detail Drawer */}
      <OverlayPresence>
        {selectedBooking && (
          <dialog ref={openDrawer} aria-label="Booking details"
            onCancel={event => { event.preventDefault(); setSelectedBooking(null); }}
            onClick={event => { if (event.target === event.currentTarget) setSelectedBooking(null); }}
            className="inspect-drawer m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white p-0 text-slate-900 backdrop:bg-slate-900/40">
            <div className="relative h-full w-full max-w-md overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="whitespace-nowrap font-mono text-[11px] text-slate-500">
                    {bookingRef(selectedBooking.id)}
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

              <div className="mt-5 space-y-5 text-xs [overflow-wrap:anywhere]">
                <HandoverChatLog key={selectedBooking.id} id={selectedBooking.id} />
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
                    Deposit: {depositLabel(selectedBooking)}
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
                        4. {selectedBooking.status === "active" && selectedBooking.returnedAt ? "Handback reported" : "Returned"}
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
                        {depositLabel(selectedBooking)}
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
                    <strong>Dates:</strong> {formatDay(selectedBooking.startDate)} → {formatDay(selectedBooking.endDate)} ({countLabel(selectedBooking.daysCount, "day")})
                  </p>
                  <p>
                    <strong>Campus Pickup:</strong> {selectedBooking.pickupPoint}
                  </p>
                  <p>
                    <strong>Payment:</strong> {selectedBooking.paymentMethod} (
                    {selectedBooking.paymentStatus.replaceAll("_", " ")})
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
                    <span className="text-slate-600">12% owner commission</span>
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
          </dialog>
        )}
      </OverlayPresence>
    </div>
  );
}
